import {
  ClipboardEventHandler,
  DragEventHandler,
  FC,
  KeyboardEventHandler,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { FiCamera, FiFileText, FiPlus, FiVideo, FiX } from 'react-icons/fi'
import { GoImage } from 'react-icons/go'
import useSWR from 'swr'
import { GrabbedTabContext } from '~app/utils/tab-context'
import { loadLocalPrompts } from '~services/prompts'
import {
  applyPromptTemplate,
  BUILT_IN_SLASH_PROMPTS,
  filterSlashPrompts,
  needsPageContext,
  SlashPrompt,
  toSlashCommand,
} from '~utils/slash-prompts'
import { cx } from '~/utils'
import Button from '../Button'
import TextInput from './TextInput'

interface Props {
  mode: 'full' | 'compact'
  onSubmit: (value: string, image?: File) => void
  className?: string
  disabled?: boolean
  placeholder?: string
  actionButton?: React.ReactNode | null
  autoFocus?: boolean
  supportImageInput?: boolean
  context?: GrabbedTabContext | null
  onClearContext?: () => void
  screenshot?: File | null
  onClearScreenshot?: () => void
  onGrabContext?: (kind?: 'page' | 'youtube') => Promise<GrabbedTabContext | null>
  onCaptureScreenshot?: () => Promise<File | null>
  slashTriggerNonce?: number
  draftPrompt?: { text: string; nonce: number } | null
  extraTools?: React.ReactNode
}

const ChatMessageInput: FC<Props> = (props) => {
  const { t } = useTranslation()
  const { placeholder = props.mode === 'compact' ? 'Ask, type / for prompts, or @ for context…' : t('Shift+Enter to add new line') } = props

  const [value, setValue] = useState('')
  const [image, setImage] = useState<File | undefined>(undefined)
  const [imagePreviewUrl, setImagePreviewUrl] = useState('')
  const [dragging, setDragging] = useState(false)
  const [menuMode, setMenuMode] = useState<'slash' | 'context' | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [busyContext, setBusyContext] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const attachedImage = image ?? props.screenshot ?? undefined
  useEffect(() => {
    if (!attachedImage) {
      setImagePreviewUrl('')
      return
    }
    const url = URL.createObjectURL(attachedImage)
    setImagePreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [attachedImage])

  const { data: localPrompts } = useSWR('user-prompts', loadLocalPrompts)

  const allSlashPrompts: SlashPrompt[] = useMemo(() => {
    const custom: SlashPrompt[] = (localPrompts ?? []).map((p) => ({
      id: p.agentId,
      command: toSlashCommand(p.name),
      name: p.name,
      prompt: p.prompt,
    }))
    return [...BUILT_IN_SLASH_PROMPTS, ...custom]
  }, [localPrompts])

  const filteredPrompts = useMemo(() => {
    const query = value.startsWith('/') ? value.slice(1) : ''
    return filterSlashPrompts(query, allSlashPrompts)
  }, [allSlashPrompts, value])

  const contextOptions = useMemo(
    () => [
      { id: 'page' as const, label: '@page', detail: 'Grab active article text', icon: FiFileText },
      { id: 'youtube' as const, label: '@youtube', detail: 'Grab YouTube transcript', icon: FiVideo },
      { id: 'screenshot' as const, label: '@screenshot', detail: 'Capture visible tab', icon: FiCamera },
    ],
    [],
  )

  useEffect(() => {
    if (!props.slashTriggerNonce) return
    setMenuMode('slash')
    setActiveIndex(0)
    inputRef.current?.focus()
  }, [props.slashTriggerNonce])

  useEffect(() => {
    if (!props.draftPrompt) return
    setValue(props.draftPrompt.text)
    setMenuMode(null)
    inputRef.current?.focus()
  }, [props.draftPrompt?.nonce]) // eslint-disable-line react-hooks/exhaustive-deps

  const selectSlashPrompt = useCallback(
    async (item: SlashPrompt) => {
      setMenuMode(null)
      let pageText = props.context?.text
      if (needsPageContext(item.prompt) && !pageText && props.onGrabContext) {
        setBusyContext(true)
        try {
          const grabbed = await props.onGrabContext()
          pageText = grabbed?.text
        } finally {
          setBusyContext(false)
        }
      }
      setValue(applyPromptTemplate(item.prompt, pageText))
      inputRef.current?.focus()
    },
    [props],
  )

  const selectContextOption = useCallback(
    async (id: 'page' | 'youtube' | 'screenshot') => {
      setMenuMode(null)
      setBusyContext(true)
      try {
        if (id === 'screenshot') {
          await props.onCaptureScreenshot?.()
        } else {
          await props.onGrabContext?.(id)
        }
      } finally {
        setBusyContext(false)
      }
      setValue((prev) => prev.replace(/(^|\s)@\w*$/, '$1').trimStart())
      inputRef.current?.focus()
    },
    [props],
  )

  const onValueChange = useCallback((v: string) => {
    setValue(v)
    if (v.startsWith('/')) {
      setMenuMode('slash')
      setActiveIndex(0)
    } else if (
      /(^|\s)@(\w*)$/.test(v) &&
      (props.onGrabContext || props.onCaptureScreenshot) &&
      (() => {
        const token = v.match(/(?:^|\s)@(\w*)$/)?.[1]?.toLowerCase() ?? ''
        return token === '' || ['page', 'youtube', 'screenshot'].some((opt) => opt.startsWith(token))
      })()
    ) {
      setMenuMode('context')
      setActiveIndex(0)
    } else {
      setMenuMode(null)
    }
  }, [props.onCaptureScreenshot, props.onGrabContext])

  const onKeyDown: KeyboardEventHandler<HTMLTextAreaElement> = useCallback(
    (e) => {
      if (!menuMode) return
      const count = menuMode === 'slash' ? filteredPrompts.length : contextOptions.length
      if (!count) {
        if (e.key === 'Escape') setMenuMode(null)
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIndex((idx) => (idx + 1) % count)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIndex((idx) => (idx - 1 + count) % count)
      } else if (e.key === 'Escape') {
        e.preventDefault()
        setMenuMode(null)
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        if (menuMode === 'slash') {
          void selectSlashPrompt(filteredPrompts[activeIndex] ?? filteredPrompts[0])
        } else {
          void selectContextOption(contextOptions[activeIndex]?.id ?? 'page')
        }
      }
    },
    [activeIndex, contextOptions, filteredPrompts, menuMode, selectContextOption, selectSlashPrompt],
  )

  const onFormSubmit = useCallback(
    (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      const file = image ?? props.screenshot ?? undefined
      if (value.trim() || file) {
        props.onSubmit(value, file)
      }
      setValue('')
      setImage(undefined)
      setMenuMode(null)
    },
    [image, props, value],
  )

  const selectImage = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const onFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type.startsWith('image/')) {
      setImage(file)
      inputRef.current?.focus()
    }
    e.target.value = ''
  }, [])

  const onDragOver: DragEventHandler<HTMLFormElement> = useCallback(
    (event) => {
      if (!props.supportImageInput) return
      if (Array.from(event.dataTransfer.items).some((item) => item.kind === 'file')) {
        event.preventDefault()
        setDragging(true)
      }
    },
    [props.supportImageInput],
  )

  const onDragLeave: DragEventHandler<HTMLFormElement> = useCallback(() => {
    setDragging(false)
  }, [])

  const onDrop: DragEventHandler<HTMLFormElement> = useCallback(
    (event) => {
      setDragging(false)
      if (!props.supportImageInput) return
      const file = Array.from(event.dataTransfer.files).find((f) => f.type.startsWith('image/'))
      if (file) {
        event.preventDefault()
        setImage(file)
        inputRef.current?.focus()
      }
    },
    [props.supportImageInput],
  )

  const onPaste: ClipboardEventHandler<HTMLTextAreaElement> = useCallback((event) => {
    const files = event.clipboardData.files
    if (!files.length) return
    const imageFile = Array.from(files).find((file) => file.type.startsWith('image/'))
    if (imageFile) {
      event.preventDefault()
      setImage(imageFile)
      inputRef.current?.focus()
    }
  }, [])

  const hasChips = Boolean(props.context || props.screenshot || image)
  const canAttachContext = Boolean(props.onGrabContext || props.onCaptureScreenshot)

  return (
    <form
      className={cx('relative flex flex-col gap-1.5 w-full', props.className)}
      onSubmit={onFormSubmit}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      ref={formRef}
    >
      {menuMode === 'slash' && (
        <div
          role="listbox"
          aria-label="Slash prompts"
          className="absolute bottom-full left-0 right-0 mb-1.5 z-30 rounded-xl border border-primary-border bg-primary-background shadow-lg overflow-hidden max-h-[220px] overflow-y-auto"
        >
          {filteredPrompts.length ? (
            filteredPrompts.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                onClick={() => void selectSlashPrompt(item)}
                className={cx(
                  'w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs',
                  idx === activeIndex ? 'bg-secondary text-primary-text' : 'text-primary-text hover:bg-secondary/60',
                )}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <code className="font-semibold text-[11px] px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 shrink-0">
                    /{item.command}
                  </code>
                  <span className="truncate">{item.name}</span>
                </span>
                {needsPageContext(item.prompt) && (
                  <span className="text-[10px] text-secondary-text shrink-0">@page</span>
                )}
              </button>
            ))
          ) : (
            <div className="px-3 py-2 text-xs text-secondary-text">No matching prompts</div>
          )}
        </div>
      )}

      {menuMode === 'context' && canAttachContext && (
        <div
          role="listbox"
          aria-label="Attach context"
          className="absolute bottom-full left-0 mb-1.5 z-30 w-64 rounded-xl border border-primary-border bg-primary-background shadow-lg overflow-hidden"
        >
          {contextOptions.map((opt, idx) => {
            const Icon = opt.icon
            return (
              <button
                key={opt.id}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                onClick={() => void selectContextOption(opt.id)}
                className={cx(
                  'w-full px-3 py-2 text-left flex items-center gap-2.5 text-xs',
                  idx === activeIndex ? 'bg-secondary text-primary-text' : 'text-primary-text hover:bg-secondary/60',
                )}
              >
                <Icon size={14} className="shrink-0 opacity-75" />
                <span className="min-w-0">
                  <span className="block font-medium">{opt.label}</span>
                  <span className="block text-[11px] text-secondary-text">{opt.detail}</span>
                </span>
              </button>
            )
          })}
        </div>
      )}

      {hasChips && (
        <div className="flex flex-wrap gap-1.5">
          {props.context && (
            <span className="inline-flex items-center gap-1.5 max-w-full rounded-full bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20 px-2.5 py-0.5 text-[11px]">
              {props.context.kind === 'youtube' ? <FiVideo size={11} /> : <FiFileText size={11} />}
              <span className="truncate max-w-[180px]">{props.context.title}</span>
              <span className="opacity-70 shrink-0">~{Math.max(1, Math.round(props.context.text.length / 4))}t</span>
              <button type="button" aria-label="Remove context" onClick={props.onClearContext}>
                <FiX size={11} />
              </button>
            </span>
          )}
          {(props.screenshot || image) && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 text-blue-800 dark:text-blue-300 border border-blue-500/20 pl-1 pr-2.5 py-0.5 text-[11px]">
              {imagePreviewUrl ? (
                <img src={imagePreviewUrl} alt="Attached preview" className="w-5 h-5 rounded-full object-cover shrink-0" />
              ) : (
                <FiCamera size={11} className="ml-1" />
              )}
              <span className="max-w-[160px] truncate">{(image ?? props.screenshot)?.name}</span>
              <button
                type="button"
                aria-label="Remove image"
                onClick={() => {
                  if (image) setImage(undefined)
                  else props.onClearScreenshot?.()
                }}
              >
                <FiX size={11} />
              </button>
            </span>
          )}
        </div>
      )}

      <div
        className={cx(
          'rounded-xl border bg-white/90 dark:bg-white/[0.04] px-2.5 py-2 flex flex-col gap-1.5 focus-within:border-primary-blue/60 focus-within:ring-2 focus-within:ring-primary-blue/15 transition-shadow',
          dragging ? 'border-primary-blue ring-2 ring-primary-blue/25 border-dashed' : 'border-primary-border',
        )}
      >
        <TextInput
          ref={inputRef}
          formref={formRef}
          name="input"
          className="!bg-transparent !border-0 !ring-0 !outline-none focus:!ring-0 focus:!border-0 shadow-none"
          disabled={props.disabled}
          placeholder={placeholder}
          value={value}
          onValueChange={onValueChange}
          onKeyDown={onKeyDown}
          autoFocus={props.autoFocus}
          onPaste={props.supportImageInput ? onPaste : undefined}
        />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            {canAttachContext && (
              <button
                type="button"
                disabled={busyContext || props.disabled}
                onClick={() => {
                  setMenuMode((m) => (m === 'context' ? null : 'context'))
                  setActiveIndex(0)
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-secondary-text hover:text-primary-text hover:bg-secondary disabled:opacity-40 whitespace-nowrap"
                title="Attach active tab context (@)"
              >
                <FiPlus size={12} />
                {busyContext ? 'Grabbing…' : 'Context'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMenuMode((m) => (m === 'slash' ? null : 'slash'))
                setActiveIndex(0)
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-secondary-text hover:text-primary-text hover:bg-secondary whitespace-nowrap"
              title="Slash prompts (/)"
            >
              <span className="font-mono font-bold text-xs leading-none">/</span>
              Prompts
            </button>
            {props.extraTools}
            {props.supportImageInput && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  aria-label="Upload image file"
                  onChange={onFileChange}
                />
                <button
                  type="button"
                  onClick={selectImage}
                  disabled={props.disabled}
                  className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg text-[11px] font-medium text-secondary-text hover:text-primary-text hover:bg-secondary disabled:opacity-40 whitespace-nowrap"
                  title="Attach image (click, paste, or drag & drop)"
                  aria-label="Attach image"
                >
                  <GoImage size={14} />
                  {props.mode === 'compact' && <span className="sr-only">Image</span>}
                </button>
              </>
            )}
          </div>
          <div className="shrink-0">
            {props.actionButton || (
              <Button text="-" className="invisible" size={props.mode === 'full' ? 'normal' : 'tiny'} />
            )}
          </div>
        </div>
      </div>
    </form>
  )
}

export default memo(ChatMessageInput)
