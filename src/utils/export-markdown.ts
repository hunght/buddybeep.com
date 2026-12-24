export interface ExportableMessage {
  author: string
  text?: string | null
  error?: { message: string } | null
}

export function buildExportFilename(botName: string, date = new Date()): string {
  const slug = botName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'chat'
  const day = date.toISOString().slice(0, 10)
  return `buddybeep-${slug}-${day}.md`
}

export function formatChatAsMarkdown({
  botName,
  messages,
  date = new Date(),
  includeFrontmatter = true,
}: {
  botName: string
  messages: ExportableMessage[]
  date?: Date
  includeFrontmatter?: boolean
}): string {
  const body = messages
    .filter((m) => typeof m.text === 'string' && m.text.trim().length > 0 && !m.error)
    .map((m) => `### ${m.author === 'user' ? 'User' : botName}\n\n${m.text!.trim()}`)
    .join('\n\n---\n\n')

  if (!includeFrontmatter) {
    return body
  }

  const safeTitle = JSON.stringify(`${botName} chat`)
  const safeModel = JSON.stringify(botName)
  const frontmatter = [
    '---',
    `title: ${safeTitle}`,
    `model: ${safeModel}`,
    `date: ${date.toISOString()}`,
    'source: buddybeep',
    '---',
  ].join('\n')

  return body ? `${frontmatter}\n\n${body}` : frontmatter
}
