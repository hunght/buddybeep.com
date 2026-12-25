import { FC } from 'react'
import { FiCamera, FiFileText, FiVideo } from 'react-icons/fi'
import { ActiveTabMeta } from '~app/utils/tab-context'

interface Props {
  onClick: (prompt: string) => void
  tabMeta?: ActiveTabMeta | null
  onSummarizeActiveTab?: () => void
  onScreenshotExplain?: () => void
  onOpenSlashPrompts?: () => void
}

export const NoMessage: FC<Props> = ({
  onClick,
  tabMeta,
  onSummarizeActiveTab,
  onScreenshotExplain,
  onOpenSlashPrompts,
}) => {
  const isYouTube = Boolean(tabMeta?.isYouTube)
  const summarizeLabel = isYouTube ? 'Summarize this video' : 'Summarize current page'
  const summarizeSub = tabMeta?.title
    ? tabMeta.title
    : isYouTube
      ? 'Grab transcript on demand with @youtube'
      : 'Attach article text on demand with @page'

  return (
    <div className="my-auto py-6 px-2 flex flex-col gap-3 w-full max-w-md mx-auto">
      <div className="px-1">
        <h1 className="text-[17px] font-semibold text-primary-text tracking-tight">Ready beside your tab</h1>
        <p className="text-xs text-secondary-text mt-1 leading-relaxed">
          Zero login · Local storage only · Page context is attached only when you ask.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => {
            if (onSummarizeActiveTab) onSummarizeActiveTab()
            else onClick('Summarize the key takeaways concisely in bullet points.')
          }}
          className="flex items-start gap-3 w-full text-left px-3 py-2.5 rounded-xl border border-primary-border bg-white/70 dark:bg-white/[0.03] hover:bg-secondary transition-colors"
        >
          <span className="mt-0.5 text-primary-text opacity-75 shrink-0">
            {isYouTube ? <FiVideo size={16} /> : <FiFileText size={16} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-medium text-primary-text">{summarizeLabel}</span>
            <span className="block text-[11px] text-secondary-text truncate">{summarizeSub}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onScreenshotExplain) onScreenshotExplain()
            else onClick('Explain what is shown in this screenshot concisely.')
          }}
          className="flex items-start gap-3 w-full text-left px-3 py-2.5 rounded-xl border border-primary-border bg-white/70 dark:bg-white/[0.03] hover:bg-secondary transition-colors"
        >
          <span className="mt-0.5 text-primary-text opacity-75 shrink-0">
            <FiCamera size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-medium text-primary-text">Capture &amp; explain screenshot</span>
            <span className="block text-[11px] text-secondary-text">Visible tab snapshot sent only to this model</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onOpenSlashPrompts) onOpenSlashPrompts()
            else onClick('/tldr')
          }}
          className="flex items-start gap-3 w-full text-left px-3 py-2.5 rounded-xl border border-primary-border bg-white/70 dark:bg-white/[0.03] hover:bg-secondary transition-colors"
        >
          <span className="mt-0.5 text-primary-text opacity-75 shrink-0 w-4 text-center font-mono font-bold text-sm leading-none">
            /
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-medium text-primary-text">Run a saved /prompt</span>
            <span className="block text-[11px] text-secondary-text">Try /tldr, /explain, /rewrite, or your own</span>
          </span>
        </button>
      </div>
    </div>
  )
}
