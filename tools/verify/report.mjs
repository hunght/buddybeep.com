import { writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { verdict } from './policy.mjs'

const html = (value) =>
  String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export function saveReport(dir, info, rows) {
  const status = verdict(rows)
  const results = rows.toSorted((a, b) => a.level.localeCompare(b.level))
  const report = { ...info, status, results }
  writeFileSync(join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  const body = results
    .map(({ level, name, status, detail, image }) => {
      const diff = image?.replace('.png', '-diff.png')
      const links = image
        ? ` <a href="${html(image)}">Screenshot</a>` +
          (existsSync(join(dir, diff)) ? ` <a href="${html(diff)}">Difference</a>` : '')
        : ''
      return `<tr><td>${level}</td><th>${html(name)}</th><td class="${status.split(' ')[0]}">${status}</td><td>${html(detail)}${links}</td></tr>`
    })
    .join('')
  writeFileSync(
    join(dir, 'report.html'),
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>BuddyBeep verification</title>
<style>body{font:16px/1.55 system-ui;color:#172237;max-width:1060px;margin:5vw auto;padding:0 20px}h1{letter-spacing:-.04em;margin-bottom:0}p{color:#52617a}table{border-collapse:collapse;width:100%;text-align:left}td,th{padding:12px;border-bottom:1px solid #dce3ee;vertical-align:top}thead{background:#f2f5fa}a{color:#6536ac}.PASS,.FAIL,.BLOCKED{font-weight:650}.PASS{color:#076947}.FAIL{color:#ae2737}.BLOCKED{color:#915400}td:last-child{white-space:pre-wrap;overflow-wrap:anywhere}</style>
<h1>BuddyBeep · ${html(info.mode)} · <span class="${status}">${status}</span></h1>
<p>Version ${html(info.version)} · ${html(info.revision)} · ${info.started}</p>
<table><thead><tr><th>Level</th><th>Check</th><th>Result</th><th>Evidence</th></tr></thead><tbody>${body}</tbody></table>
<p>Results apply to the selected checks. Offline interactions use synthetic data. Live checks cover the provider adapter in a dedicated session. Installed Chrome permissions are outside this suite.</p></html>`,
  )
  return status
}
