import { FC, memo, useEffect, useMemo, useState } from 'react'
import { CopyToClipboard } from 'react-copy-to-clipboard'
import { FiArrowRight, FiCheck, FiCopy, FiDownload } from 'react-icons/fi'
import { BeatLoader } from 'react-spinners'
import { BotId } from '~app/bots'
import { ChatMessageModel } from '~/types'
import { cx } from '~/utils'
import logger from '~utils/logger'
import { sanitizeImageSrc } from '~utils/security'
import Markdown from '../Markdown'
import ErrorAction from './ErrorAction'

interface Props {
  message: ChatMessageModel
  className?: string
  avatar: string | null | React.ReactElement
  nextReadyBot?: { botId: BotId; name: string }
  onContinueIn?: (botId: BotId) => void
  onExportMarkdown?: () => void
  hasContext?: boolean
}

const ChatMessageCard: FC<Props> = ({
  message,
  className,
  avatar,
  nextReadyBot,
  onContinueIn,
  onExportMarkdown,
  hasContext,
}) => {
  const [copied, setCopied] = useState(false)

  const imageUrl = useMemo(() => {
    try {
      return message.image ? URL.createObjectURL(message.image) : ''
    } catch (error) {
      logger.warn('[Failed to create object URL for image]', error)
      return ''
    }
  }, [message.image])

  const copyText = useMemo(() => {
    if (message.text) return message.text
    if (message.error) return message.error.message
    return ''
  }, [message.error, message.text])

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1200)
    return () => clearTimeout(timer)
  }, [copied])

  const isUser = message.author === 'user'

  if (isUser) {
    return (
      <div className={cx('group flex justify-end w-full', className)}>
        <div className="max-w-[88%] rounded-2xl bg-[#eeeeea] dark:bg-[#2a2a30] px-3.5 py-2.5 text-[14px] leading-[1.55] text-primary-text">
          {!!imageUrl && <img src={imageUrl} alt="Attached screenshot" className="max-w-full rounded-lg mb-2" />}
          {message.text && <div className="whitespace-pre-wrap break-words">{message.text}</div>}
        </div>
      </div>
    )
  }

  return (
    <div className={cx('group flex flex-col gap-1.5 w-full border-b border-black/5 dark:border-white/5 pb-3', className)}>
      <div className="flex items-start gap-2.5 w-full min-w-0">
        {avatar && (
          <div className="shrink-0 mt-0.5">
            {typeof avatar === 'string' ? (
              avatar.length === 2 ? (
                <div className="w-6 h-6 bg-secondary rounded-full flex justify-center items-center">
                  <span className="text-primary-text text-[10px] font-bold">{avatar}</span>
                </div>
              ) : (
                <img src={avatar} alt="Model" className="w-6 h-6 rounded-full object-contain" />
              )
            ) : (
              <div className="w-6 h-6 text-sm flex items-center justify-center bg-secondary rounded-full">{avatar}</div>
            )}
          </div>
        )}
        <div className="flex-1 min-w-0 text-[14px] leading-[1.55] text-primary-text">
          {message.outputImages && message.outputImages.length > 0 && (
            <div
              className={cx(
                'grid gap-2 mb-2',
                message.outputImages.length === 1 ? 'grid-cols-1 max-w-md' : 'grid-cols-2',
              )}
            >
              {message.outputImages.map((img, idx) => {
                const safeSrc = sanitizeImageSrc(img.src)
                if (!safeSrc) return null
                return (
                  <div
                    key={`${idx}-${safeSrc.slice(0, 32)}`}
                    className="relative group/img rounded-xl overflow-hidden border border-primary-border bg-black/[0.03] dark:bg-white/[0.04]"
                  >
                    <img
                      src={safeSrc}
                      alt={img.alt || 'Generated image'}
                      className="w-full max-h-[380px] object-contain"
                    />
                    <a
                      href={safeSrc}
                      download={`buddybeep-image-${idx + 1}.png`}
                      aria-label="Download image"
                      title="Download image"
                      className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 text-white opacity-0 group-hover/img:opacity-100 focus:opacity-100 transition-opacity"
                    >
                      <FiDownload size={13} />
                    </a>
                  </div>
                )
              })}
            </div>
          )}
          {message.text ? (
            <Markdown>{message.text}</Markdown>
          ) : (
            !message.error &&
            !message.outputImages?.length &&
            (message.text?.length === 0 ? (
              <Markdown>{'...'}</Markdown>
            ) : (
              <div className="py-1">
                <BeatLoader size={7} color="rgb(var(--primary-text))" />
              </div>
            ))
          )}
          {!!message.error && (
            <p className="text-sm text-red-700 dark:text-red-400 break-words">{message.error.message}</p>
          )}
        </div>
      </div>

      {!!message.error && (
        <div className={avatar ? 'pl-8' : ''}>
          <ErrorAction
            error={message.error}
            nextReadyBot={nextReadyBot}
            onContinueIn={onContinueIn}
            hasContext={hasContext}
          />
        </div>
      )}

      {!!copyText && !message.error && (
        <div
          className={cx(
            'flex items-center gap-1 pt-0.5 text-[11px] text-secondary-text opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity',
            avatar && 'pl-8',
          )}
        >
          <CopyToClipboard text={copyText} onCopy={() => setCopied(true)}>
            <button
              type="button"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-secondary text-secondary-text hover:text-primary-text"
              title="Copy reply"
            >
              {copied ? <FiCheck size={12} /> : <FiCopy size={12} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </CopyToClipboard>
          {onExportMarkdown && (
            <button
              type="button"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-secondary text-secondary-text hover:text-primary-text"
              onClick={onExportMarkdown}
              title="Export Markdown (.md)"
            >
              <FiDownload size={12} />
              .md
            </button>
          )}
          {nextReadyBot && onContinueIn && (
            <button
              type="button"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-secondary text-secondary-text hover:text-primary-text"
              onClick={() => onContinueIn(nextReadyBot.botId)}
              title={`Continue in ${nextReadyBot.name}`}
            >
              <FiArrowRight size={12} />
              Continue in {nextReadyBot.name}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default memo(ChatMessageCard)
