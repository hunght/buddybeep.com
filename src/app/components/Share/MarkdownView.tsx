import { FC, useCallback, useMemo, useState } from 'react'
import { ChatMessageModel } from '~types'
import { buildExportFilename, formatChatAsMarkdown } from '~utils/export-markdown'
import Button from '../Button'

interface Props {
  botName: string
  messages: ChatMessageModel[]
}

const MarkdownView: FC<Props> = ({ botName, messages }) => {
  const [copied, setCopied] = useState(false)
  const [includeFrontmatter, setIncludeFrontmatter] = useState(true)

  const content = useMemo(() => {
    return formatChatAsMarkdown({ botName, messages, includeFrontmatter })
  }, [botName, messages, includeFrontmatter])

  const copy = useCallback(async () => {
    await navigator.clipboard.writeText(content)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }, [content])

  const download = useCallback(() => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = buildExportFilename(botName)
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, [botName, content])

  return (
    <div className="px-5 pt-3 pb-4 overflow-hidden flex flex-col h-full">
      <div className="mb-3 flex flex-row items-center gap-3 flex-wrap">
        <Button size="small" color="primary" text={copied ? 'Copied!' : 'Copy Markdown'} onClick={copy} />
        <Button size="small" text="Download .md" onClick={download} />
        <label className="flex items-center gap-1.5 text-xs text-primary-text cursor-pointer select-none ml-auto">
          <input
            type="checkbox"
            checked={includeFrontmatter}
            onChange={(e) => setIncludeFrontmatter(e.target.checked)}
          />
          Obsidian frontmatter
        </label>
      </div>
      <pre className="text-sm whitespace-pre-wrap text-primary-text p-3 rounded-md overflow-auto h-full bg-secondary">
        {content}
      </pre>
    </div>
  )
}

export default MarkdownView
