import { createHash } from 'node:crypto'
import { relative } from 'node:path'
import { readFileSync } from 'node:fs'

function finding(file, line, code, message) {
  const source = readFileSync(file, 'utf8').split('\n')[line - 1]?.trim()
  const signature = createHash('sha256')
    .update(message + '\n' + source)
    .digest('hex')
    .slice(0, 16)
  return { id: [file, code, signature].join(' '), location: file + ':' + line + ' ' + code }
}

export function parseDiagnostics(tool, output) {
  if (tool === 'eslint') {
    return JSON.parse(output).flatMap((f) =>
      f.messages
        .filter((m) => m.severity === 2)
        .map((m) => finding(relative(process.cwd(), f.filePath), m.line, m.ruleId || 'parse', m.message)),
    )
  }
  return output
    .split('\n')
    .filter((s) => /error TS\d+:/.test(s))
    .map((s) => {
      const match = s.match(/^(.+?)\((\d+),\d+\): error (TS\d+): (.+)$/)
      if (!match) throw Error('Unrecognized compiler error')
      return finding(match[1], Number(match[2]), match[3], match[4])
    })
}

export function compare(findings, baseline) {
  const remaining = [...baseline]
  const added = []
  for (const issue of findings) {
    const i = remaining.indexOf(issue.id)
    if (i < 0) added.push(issue.location)
    else remaining.splice(i, 1)
  }
  return { added, existing: findings.length - added.length, resolved: remaining.length }
}
