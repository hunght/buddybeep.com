import { BrowserChatBot, ChatProgress, WebProvider } from './index'

export const stages = {
  access: 'Site permission',
  tab: 'Open test tab',
  editor: 'Find the message box',
  send: 'Submit prompt',
  reply: 'Detect reply',
  complete: 'Wait for completion',
  verify: 'Verify first answer',
  followup: 'Verify follow-up',
}

export type Check = keyof typeof stages
export type Result = {
  status: 'Running' | 'Passed' | 'Failed' | 'Cancelled'
  step: Check
  elapsed: number
  detail: string
  reason?: string
}

export async function testWebChat(provider: WebProvider, signal: AbortSignal, update: (result: Result) => void) {
  const start = performance.now()
  const number = Math.floor(Math.random() * 800) + 100
  let step: Check = 'access'
  let detail = ''
  let followup = false
  function report(status: Result['status'], reason?: string) {
    update({ status, step, elapsed: Math.round(performance.now() - start), detail, reason })
  }
  function progress(stage: ChatProgress) {
    if (signal.aborted) return
    step = followup ? 'followup' : stage
    detail = followup ? `First answer matched ${number}. Follow-up · ${stages[stage]}` : ''
    report('Running')
  }
  const bot = new BrowserChatBot(provider, progress)
  try {
    for (const prompt of [
      `Reply with only the number ${number}. Use digits only.`,
      'Add one to your previous answer. Reply with digits only.',
    ]) {
      signal.throwIfAborted()
      let text = ''
      const stream = await bot.sendMessage({ prompt, signal })
      for await (const answer of stream) {
        text = answer.text.trim()
      }
      signal.throwIfAborted()
      step = followup ? 'followup' : 'verify'
      const expected = followup ? number + 1 : number
      if (text !== String(expected)) {
        detail = `Expected ${expected}. Received ${/^\d{1,6}$/.test(text) ? text : 'a different response'}.`
        report('Failed', 'Answer mismatch')
        return
      }
      followup = true
    }
    detail = `Both answers matched. Received ${number}, then ${number + 1}.`
    report('Passed')
  } catch (err) {
    if (signal.aborted) {
      detail = 'Test stopped. Any prompts already sent may remain on the site.'
      report('Cancelled')
      return
    }
    const message = err instanceof Error ? err.message : ''
    // Only include known categories in the report. Never copy site text, URLs or account details.
    const cause = /usage credits|hit your .*limit/i.test(message) ? 'Usage limit'
      : /sign in to/i.test(message) ? 'Sign-in needed'
      : /timed out/i.test(message) ? 'Timeout'
      : step === 'access' ? 'Permission unavailable' : 'Browser chat error'
    detail = message || 'Check the provider tab and try again.'
    report('Failed', cause)
  }
}

export function formatReport(results: Partial<Record<WebProvider, Result>>) {
  return ['BuddyBeep browser diagnostics', ...Object.entries(results).map(([id, result]) =>
    [id, result.status, stages[result.step], result.reason, `${result.elapsed} ms`].filter(Boolean).join(' · '),
  )].join('\n')
}
