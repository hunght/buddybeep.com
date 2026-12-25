export interface SlashPrompt {
  id: string
  command: string
  name: string
  prompt: string
  builtIn?: boolean
}

export const BUILT_IN_SLASH_PROMPTS: SlashPrompt[] = [
  {
    id: 'builtin-tldr',
    command: 'tldr',
    name: 'Summarize key takeaways',
    prompt: 'Summarize the key takeaways concisely in bullet points:\n\n{{page}}',
    builtIn: true,
  },
  {
    id: 'builtin-explain',
    command: 'explain',
    name: 'Explain simply with example',
    prompt: 'Explain this clearly in plain language with one concrete example:\n\n{{page}}',
    builtIn: true,
  },
  {
    id: 'builtin-rewrite',
    command: 'rewrite',
    name: 'Rewrite clearer & tighter',
    prompt: 'Rewrite this to be clearer, tighter, and more direct:\n\n{{page}}',
    builtIn: true,
  },
]

export function toSlashCommand(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24) || 'prompt'
}

export function filterSlashPrompts(query: string, prompts: SlashPrompt[]): SlashPrompt[] {
  const needle = query.replace(/^\/+/, '').trim().toLowerCase()
  if (!needle) return prompts
  return prompts.filter(
    (p) => p.command.toLowerCase().includes(needle) || p.name.toLowerCase().includes(needle),
  )
}

export function needsPageContext(template: string): boolean {
  return template.includes('{{page}}')
}

export function applyPromptTemplate(template: string, pageContext?: string): string {
  if (!needsPageContext(template)) return template
  if (pageContext && pageContext.trim()) {
    return template.replaceAll('{{page}}', pageContext.trim())
  }
  return template.replace(/\s*\{\{page\}\}\s*/g, '\n\n').trim()
}
