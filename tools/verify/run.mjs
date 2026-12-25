import { execFileSync, spawnSync } from 'node:child_process'
import { createHash, generateKeyPairSync } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { affected, providers } from './policy.mjs'
import { parseDiagnostics, compare } from './static.mjs'
import { saveReport } from './report.mjs'

process.umask(0o077)
const [mode = 'all', ...args] = process.argv.slice(2).filter((a) => a !== '--')
if (
  !['all', 'live', 'ui', 'unit', 'visual'].includes(mode) ||
  args.some((a) => mode !== 'live' || !providers.includes(a))
) {
  console.error('Use pnpm verify or pnpm verify:live [chatgptWeb claudeWeb grok]')
  process.exit(1)
}
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
const files = git('ls-files', '-z', '--others', '--exclude-standard').split('\0').filter(Boolean)
const changed = git('diff', '--name-only', '-z', 'HEAD').split('\0').filter(Boolean).concat(files)
const info = {
  mode,
  started: new Date().toISOString(),
  version: JSON.parse(readFileSync('key.json')).version,
  revision: git('rev-parse', '--short', 'HEAD').trim() + (changed.length ? ' (working tree)' : ''),
}
const dir = resolve('.verification', info.started.replaceAll(':', '-') + '-' + mode)
mkdirSync(dir, { recursive: true })
const build = join(dir, 'build')
const all = mode === 'all'
const ui = all || mode === 'ui'
const visual = all || mode === 'visual'
const live = mode === 'live' ? [...new Set(args.length ? args : providers)] : all ? affected(changed) : []
const rows = []
function record(level, name, status, detail, image, required = true) {
  rows.push({ level, name, status, detail, image, required })
  console.log(level, status, name, detail)
}
function run(exe, args, env = process.env) {
  return spawnSync(exe, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 240000, env })
}
function staticChecks() {
  const baseline = JSON.parse(readFileSync('tools/verify/static-baseline.json'))
  for (const [tool, options] of [
    ['tsc', ['--noEmit', '--pretty', 'false']],
    ['eslint', ['src', '--ext', '.ts,.tsx', '--format', 'json']],
  ]) {
    const result = run('node_modules/.bin/' + tool, options)
    try {
      const diagnostics = parseDiagnostics(tool, result.stdout)
      if (
        ![0, 1, 2].includes(result.status) ||
        (result.status && !diagnostics.length) ||
        (tool === 'eslint' && result.status === 2)
      )
        throw Error()
      const { added, existing, resolved } = compare(diagnostics, baseline[tool])
      const detail = [
        existing + ' existing errors, ' + resolved + ' resolved, ' + added.length + ' new',
        ...added,
      ].join('\n')
      record('L1', tool + ' regression check', added.length ? 'FAIL' : 'PASS', detail)
    } catch {
      record('L1', tool, 'FAIL', 'Could not collect findings. Run ' + tool + ' locally.')
    }
  }
}
function units() {
  const tests = ['src', 'native', 'tools/verify'].flatMap((base) =>
    readdirSync(base, { recursive: true })
      .filter((file) => file.endsWith('.test.mjs'))
      .map((file) => join(base, file)),
  )
  const result = run(process.execPath, ['--experimental-strip-types', '--test', '--test-reporter=tap', ...tests])
  const passed = Number(result.stdout?.match(/^# pass (\d+)/m)?.[1] || 0)
  const failed =
    result.stdout
      ?.split('\n')
      .filter((line) => line.startsWith('not ok '))
      .map((line) => line.slice(0, 150)) || []
  record(
    'L2',
    'Node tests',
    !result.status && !result.error && passed ? 'PASS' : 'FAIL',
    [passed + ' passed across ' + tests.length + ' files', ...failed].join('\n'),
  )
}
function bundle() {
  const key = generateKeyPairSync('rsa', { modulusLength: 2048 })
    .publicKey.export({ type: 'spki', format: 'der' })
    .toString('base64')
  const result = run('node_modules/.bin/vite', ['build', '--outDir', build], { ...process.env, NODE_ENV: 'production', BUDDY_LOCAL_KEY: key })
  if (result.status !== 0) throw Error('Build failed')
  const manifest = JSON.parse(readFileSync(join(build, 'manifest.json')))
  if (manifest.key !== key || manifest.version !== info.version) throw Error('Unexpected manifest')
  const hash = createHash('sha256')
  for (const file of readdirSync(build, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name))
    .sort()) {
    hash.update(file.slice(build.length)).update(readFileSync(file))
  }
  info.buildId = hash.digest('hex').slice(0, 16)
  record('L1', 'Isolated build', 'PASS', 'Build ' + info.buildId)
}
try {
  if (all || mode === 'unit') units()
  if (all) staticChecks()
  if (ui || visual) {
    try {
      bundle()
    } catch {
      record('L1', 'Isolated build', 'FAIL', 'Vite build or manifest check failed')
    }
    if (info.buildId) {
      try {
        const { browserChecks } = await import('./ui.mjs')
        await browserChecks({ build, dir, ui, visual, record })
      } catch (e) {
        for (const l of [...(ui ? ['L3'] : []), ...(visual ? ['L5'] : [])])
          record(l, 'Chromium', 'BLOCKED', 'Check Playwright installation and browser availability')
      }
    } else {
      if (ui) record('L3', 'Interaction tests', 'BLOCKED', 'Build unavailable')
      if (visual) record('L5', 'Screenshots', 'BLOCKED', 'Build unavailable')
    }
  }
  const localFailure = rows.some((r) => r.status === 'FAIL')
  for (const provider of providers) {
    if (!live.includes(provider)) continue
    if (localFailure) {
      record('L4', provider, 'BLOCKED', 'Resolve local regressions before using provider quota')
      continue
    }
    try {
      const { liveCheck } = await import('./live.mjs')
      const [status, detail] = await liveCheck(provider)
      record('L4', provider, status, detail)
    } catch {
      record('L4', provider, 'BLOCKED', 'Live runner unavailable')
    }
  }
} catch {
  record('L1', 'Verification runner', 'FAIL', 'Unexpected error in the selected checks')
}
for (const [level, name] of Object.entries({
  L1: 'Build and static checks',
  L2: 'Node tests',
  L3: 'Offline UI',
  L4: 'Live adapters',
  L5: 'Visual regression',
})) {
  if (!rows.some((r) => r.level === level))
    record(level, name, 'NOT RUN', all ? 'No affected providers' : 'Outside selected scope', undefined, false)
}
const status = saveReport(dir, info, rows)
writeFileSync('.verification/latest.txt', dir + '\n')
console.log(status, join(dir, 'report.html'))
process.exitCode = { PASS: 0, FAIL: 1, BLOCKED: 2 }[status]
