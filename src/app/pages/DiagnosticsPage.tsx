import { useEffect, useRef, useState } from 'react'
import { FiCheckCircle, FiCircle, FiCopy, FiLoader, FiMinusCircle, FiXCircle } from 'react-icons/fi'
import type { WebProvider } from '~app/bots/browser-chat'
import { Check, formatReport, Result, stages, testWebChat } from '~app/bots/browser-chat/diagnostics'
import { CHATBOTS } from '~app/consts'
import PagePanel from '../components/Page'

const providers: WebProvider[] = ['gemini', 'chatgptWeb', 'claudeWeb', 'grok']
const checks = Object.keys(stages) as Check[]
const icons = { Running: FiLoader, Passed: FiCheckCircle, Failed: FiXCircle, Cancelled: FiMinusCircle }
const colors = {
  Running: 'text-primary-blue dark:text-purple-300 animate-spin',
  Passed: 'text-emerald-700 dark:text-emerald-400',
  Failed: 'text-red-700 dark:text-red-400',
  Cancelled: 'text-secondary-text',
}

function Progress({ result }: { result: Result }) {
  const current = checks.indexOf(result.step)
  return (
    <div className="mt-4">
      <ol className="grid grid-cols-1 lg:grid-cols-2 gap-x-5 gap-y-2 text-sm">
        {checks.map((key, index) => {
          const state = index < current ? 'Passed' : index === current ? result.status : null
          const Icon = state ? icons[state] : FiCircle
          return (
            <li key={key} className="flex items-center gap-2">
              <Icon aria-hidden className={state ? colors[state] : 'opacity-30'} />
              <span className="sr-only">{state || 'Pending'} </span>
              <span className={state ? '' : 'opacity-60'}>{stages[key]}</span>
            </li>
          )
        })}
      </ol>
      <p role="status" className="mt-3 break-words text-sm leading-6 bg-secondary px-3 py-2 rounded-lg">
        {result.detail || stages[result.step] + '…'}
      </p>
    </div>
  )
}

export default function DiagnosticsPage() {
  const [results, setResults] = useState<Partial<Record<WebProvider, Result>>>({})
  const [copyStatus, setCopyStatus] = useState('')
  const active = useRef<AbortController>()
  useEffect(() => () => active.current?.abort(), [])
  const running = providers.some(id => results[id]?.status === 'Running')

  async function run(id: WebProvider) {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setCopyStatus('')
    try {
      await testWebChat(id, controller.signal, result => {
        setResults(prev => ({ ...prev, [id]: result }))
      })
    } finally {
      active.current = undefined
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(formatReport(results))
      setCopyStatus('Report copied')
    } catch {
      setCopyStatus('Clipboard blocked. Select the report below to copy it.')
    }
  }

  return (
    <PagePanel title="Diagnostics">
      <div className="mx-auto max-w-3xl px-6 py-8 text-primary-text">
        <h1 className="text-xl font-semibold">Test browser chats</h1>
        <p className="text-sm leading-6 mt-2 mb-6 opacity-80">
          Each test opens a fresh tab and sends two short number prompts using your browser session.
          They count toward your usage and may appear in the provider’s history. Keep both tabs open until the test finishes.
        </p>
        {providers.map(id => {
          const result = results[id]
          const testing = result?.status === 'Running'
          const bot = CHATBOTS[id]
          return (
            <section key={id} aria-label={bot.name} className="border-t border-primary-border py-5">
              <div className="flex items-center gap-3 flex-wrap">
                <img src={bot.avatar} alt="" className="w-7 h-7 object-contain" />
                <h2 className="font-semibold">{bot.name}</h2>
                <span className="text-sm opacity-75 tabular-nums">
                  {result?.status ?? 'Not tested'}
                  {result && !testing && ' · ' + (result.elapsed / 1000).toFixed(1) + 's'}
                </span>
                <button
                  type="button"
                  aria-label={testing ? 'Cancel ' + bot.name : 'Run test for ' + bot.name}
                  className="ml-auto px-4 py-2 text-sm font-medium text-white bg-primary-blue rounded-lg hover:opacity-90 disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-offset-2"
                  disabled={running && !testing}
                  onClick={() => testing ? active.current?.abort() : run(id)}
                >
                  {testing ? 'Cancel' : result ? 'Run again' : 'Run test'}
                </button>
              </div>
              {result && <Progress result={result} />}
            </section>
          )
        })}
        {!!Object.keys(results).length && (
          <div className="border-t border-primary-border pt-5 text-sm">
            <button className="flex gap-2 items-center font-medium disabled:opacity-50 focus-visible:ring-2" disabled={running} onClick={copy}>
              <FiCopy /> Copy report
            </button>
            <p className="mt-2 opacity-75" role="status">{copyStatus || 'Includes provider, status, step, error category and timing only.'}</p>
            {copyStatus.startsWith('Clipboard') && <pre className="mt-2 whitespace-pre-wrap select-all">{formatReport(results)}</pre>}
          </div>
        )}
      </div>
    </PagePanel>
  )
}
