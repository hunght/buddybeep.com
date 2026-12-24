export interface HandoffMessage {
  author: string
  text?: string | null
  error?: { message: string } | null
}

export function buildHandoffPrompt(
  sourceBotName: string,
  messages: HandoffMessage[],
  maxTurns = 6,
): string {
  const valid = messages.filter(
    (m) => typeof m.text === 'string' && m.text.trim().length > 0 && !m.error,
  )
  if (!valid.length) return ''

  const slice = valid.slice(-maxTurns * 2)
  const transcript = slice
    .map((m) => `${m.author === 'user' ? 'User' : sourceBotName}: ${m.text!.trim()}`)
    .join('\n\n')

  return [
    `I am continuing a conversation originally started with ${sourceBotName}.`,
    'Here is the recent context:',
    '',
    transcript,
    '',
    'Please acknowledge briefly and continue helping from where we left off.',
  ].join('\n')
}
