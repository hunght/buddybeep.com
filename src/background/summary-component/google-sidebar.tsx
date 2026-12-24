import { useEffect, useRef, useState } from 'react'

import { getDocumentDescription, getDocumentTextFromDOM } from '~content-script/helper/dom'
import { useTranslation } from 'react-i18next'
import logger from '~utils/logger'
import LoadingOverlay from './loading-overlay'

interface TooltipProps {
  children: React.ReactNode
  text: string
}

const Tooltip: React.FC<TooltipProps> = ({ children, text }) => {
  const [isVisible, setIsVisible] = useState(false)

  return (
    <div className="tooltip-wrapper">
      <div onMouseEnter={() => setIsVisible(true)} onMouseLeave={() => setIsVisible(false)}>
        {children}
      </div>
      {isVisible && <div className="tooltip-bubble">{text}</div>}
    </div>
  )
}

function useOverlayPosition(node: HTMLElement | null, overlayId: string) {
  useEffect(() => {
    if (!node) return

    const shadowHost = document.getElementById('buddy-beep-google-sidebar')?.shadowRoot
    const overlay = shadowHost?.getElementById(overlayId) ?? null

    function update() {
      if (!overlay || !node) return
      const rect = node.getBoundingClientRect()
      overlay.style.top = `${rect.top}px`
      overlay.style.left = `${rect.left}px`
      overlay.style.width = `${rect.width}px`
      overlay.style.height = `${rect.height}px`
    }

    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update)
    }
  }, [node, overlayId])
}

const GoogleSidebar: React.FC = () => {
  const [isOpen, setIsOpen] = useState(true)
  const [loading, setLoading] = useState(false)
  const [currentNode, setCurrentNode] = useState<HTMLElement | null>(null)
  const [currentNodeSelected, setCurrentNodeSelected] = useState<HTMLElement | null>(null)
  const { t } = useTranslation()
  const isPrintLayout = document.body.id === 'print-layout'
  const [selectedOption, setSelectedOption] = useState('article')
  const [copied, setCopied] = useState(false)
  const [buttonsDisabled, setButtonsDisabled] = useState(false)
  const debouncedMouseoverRef = useRef<((event: MouseEvent) => void) | null>(null)

  // Listen for re-open event from contentTest.tsx mount()
  useEffect(() => {
    const shadowRoot = document.getElementById('buddy-beep-google-sidebar')?.shadowRoot
    if (!shadowRoot) return
    const handleReopen = () => setIsOpen(true)
    shadowRoot.addEventListener('buddy-beep-reopen', handleReopen)
    return () => shadowRoot.removeEventListener('buddy-beep-reopen', handleReopen)
  }, [])

  useEffect(() => {
    function highlightTextSelection(event: { target: any }) {
      const selection = window.getSelection()
      if (!selection || selection.toString().trim() === '') {
        const hoveredElement = event.target
        if (hoveredElement) {
          setCurrentNodeSelected(hoveredElement)
        }
        return
      }

      const range = selection.getRangeAt(0)
      if (range && range.commonAncestorContainer) {
        const commonAncestorContainer = range.commonAncestorContainer
        const selectedElement =
          commonAncestorContainer.nodeType === 3 ? commonAncestorContainer.parentNode : range.commonAncestorContainer

        setCurrentNodeSelected(selectedElement)
      }
    }
    document.addEventListener('mouseup', highlightTextSelection)
    return () => {
      document.removeEventListener('mouseup', highlightTextSelection)
    }
  }, [])

  useEffect(() => {
    // Clean up old listener with the persisted reference
    if (debouncedMouseoverRef.current) {
      document.removeEventListener('mouseover', debouncedMouseoverRef.current)
      debouncedMouseoverRef.current = null
    }

    if (selectedOption !== 'selection') return

    let timeoutId: number | null = null
    const handler = (event: MouseEvent) => {
      if (timeoutId) clearTimeout(timeoutId)
      timeoutId = window.setTimeout(() => {
        const hoveredElement = event.target as HTMLElement
        if (hoveredElement) {
          setCurrentNode(hoveredElement)
        }
      }, 300) as unknown as number
    }

    debouncedMouseoverRef.current = handler
    document.addEventListener('mouseover', handler)
    return () => {
      if (timeoutId) clearTimeout(timeoutId)
      document.removeEventListener('mouseover', handler)
      debouncedMouseoverRef.current = null
    }
  }, [selectedOption])

  useOverlayPosition(currentNode, 'buddy-beep-overlay-hole')
  useOverlayPosition(currentNodeSelected, 'buddy-beep-overlay-hole-selected')

  useEffect(() => {
    if (selectedOption === 'selection') return
    if (selectedOption === 'article') {
      const article = document.querySelector('article')
      if (article) {
        setCurrentNodeSelected(article)
        return
      }
      const main = document.querySelector('main')
      if (main) {
        setCurrentNodeSelected(main)
        return
      }
      setCurrentNodeSelected(document.querySelector('body'))
    }
    if (selectedOption === 'full-page') {
      setCurrentNodeSelected(document.querySelector('body'))
    }
  }, [selectedOption])

  useEffect(() => {
    const existingElement = document.getElementById('buddy-beep-google-sidebar')
    if (existingElement) {
      existingElement.style.display = isOpen ? 'block' : 'none'
    }
  }, [isOpen])

  if (isPrintLayout) {
    return <div />
  }

  const onClickCopyMarkdown = async () => {
    if (buttonsDisabled) return
    try {
      setButtonsDisabled(true)
      const content = getDocumentTextFromDOM(currentNodeSelected)
      const md = `# ${document.title}\n\nSource: ${window.location.href}\n\n${content}`
      await navigator.clipboard.writeText(md)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch (error) {
      logger.error(error)
    } finally {
      setButtonsDisabled(false)
    }
  }

  const onClickSaveAndAsk = async () => {
    if (buttonsDisabled) return
    try {
      setButtonsDisabled(true)
      setLoading(true)
      const content = getDocumentTextFromDOM(currentNodeSelected)

      await chrome.runtime.sendMessage({
        action: 'openSidePanel',
        content,
        link: window.location.href,
        title: document.title,
        type: 'summary-web-content',
        description: getDocumentDescription(),
      })

      setIsOpen(false)
      setLoading(false)
    } catch (error) {
      logger.error(error)
    } finally {
      setLoading(false)
      setButtonsDisabled(false)
    }
  }

  const onClickExpandElement = () => {
    const parent = currentNodeSelected?.parentElement
    if (parent) {
      setCurrentNodeSelected(parent)
    }
  }

  const onClickCollapseElement = () => {
    const child = currentNodeSelected?.children[0]
    if (child) {
      setCurrentNodeSelected(child as HTMLElement)
    }
  }

  const handleMouseUpButton = (event: React.MouseEvent) => {
    event.stopPropagation()
  }

  return (
    <div onMouseUp={handleMouseUpButton} className="z-[9999] relative bg-red-500">
      <div className="flex absolute top-0 left-0">
        <div id="buddy-beep-overlay-container">
          {currentNodeSelected && (
            <div id="buddy-beep-overlay">
              {selectedOption === 'selection' && <div id="buddy-beep-overlay-hole"></div>}
              <div id="buddy-beep-overlay-hole-selected">
                {selectedOption === 'article' && (
                  <div className="w-10 mx-auto pointer-events-auto flex justify-between">
                    <button
                      className="w-5 h-5 bg-gray-500 font-bold text-white text-center cursor-pointer"
                      onClick={onClickExpandElement}
                    >
                      +
                    </button>
                    <button
                      className="w-5 h-5 bg-gray-500 font-bold text-white text-center p-0 cursor-pointer"
                      onClick={onClickCollapseElement}
                    >
                      -
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <div id="sidebar">
          <div className="sidebar-toggle text-xl">
            <button className="close-btn" onClick={() => setIsOpen(false)} type="button">
              X
            </button>

            <div className="button-row">
              <Tooltip text="Copy the selected section as Markdown to your clipboard">
                <button
                  className={`btn-save${buttonsDisabled ? ' btn-disabled' : ''}`}
                  onClick={onClickCopyMarkdown}
                  disabled={buttonsDisabled}
                >
                  {copied ? 'Copied!' : 'Copy MD'}
                </button>
              </Tooltip>

              <Tooltip
                text={chrome.i18n.getMessage('askTooltip') || 'Open AI chat with the selected content'}
              >
                <button
                  className={`btn-ask${buttonsDisabled ? ' btn-disabled' : ''}`}
                  onClick={onClickSaveAndAsk}
                  disabled={buttonsDisabled}
                >
                  {chrome.i18n.getMessage('ask')}
                </button>
              </Tooltip>
            </div>
            <ul>
              <Tooltip text="Choose a section using + and -">
                <li
                  className={selectedOption === 'article' ? 'selected' : ''}
                  onClick={() => setSelectedOption('article')}
                >
                  Article
                </li>
              </Tooltip>
              <Tooltip text="Freely choose a part on the page">
                <li
                  className={selectedOption === 'selection' ? 'selected' : ''}
                  onClick={() => setSelectedOption('selection')}
                >
                  Selection
                </li>
              </Tooltip>
              <li
                className={selectedOption === 'full-page' ? 'selected' : ''}
                onClick={() => setSelectedOption('full-page')}
              >
                Full Page
              </li>
            </ul>

            <span className="title-label">{`${t('Title')}: ` + document.title}</span>
            {selectedOption === 'selection' && !currentNodeSelected && (
              <p className="selection-hint">Hover and click to make selection.</p>
            )}
            <button className="btn-close" onClick={() => setIsOpen(false)} type="button">
              Close
            </button>
            <LoadingOverlay loading={loading} />
          </div>
        </div>
      </div>
    </div>
  )
}
export default GoogleSidebar
