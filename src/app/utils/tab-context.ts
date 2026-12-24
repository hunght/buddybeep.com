import { getLangOptionsWithLink, getRawTranscript } from '~content-script/youtube-caption/helper/transcript'

export interface GrabbedTabContext {
  kind: 'page' | 'youtube'
  title: string
  url: string
  text: string
}

const MAX_PAGE_CHARS = 12000
const MAX_TRANSCRIPT_CHARS = 16000

function getYouTubeVideoId(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl)
    if (url.hostname === 'youtube.com' || url.hostname.endsWith('.youtube.com')) {
      if (url.pathname === '/watch') return url.searchParams.get('v')
    }
    if (url.hostname === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0]
      return id || null
    }
  } catch {
    return null
  }
  return null
}

export async function grabActiveTabContext(): Promise<GrabbedTabContext | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id || !tab.url || !/^https?:\/\//i.test(tab.url)) {
    return null
  }

  const videoId = getYouTubeVideoId(tab.url)
  if (videoId) {
    const options = await getLangOptionsWithLink(videoId)
    if (options?.length) {
      const items = await getRawTranscript(options[0].link)
      const transcript = items.map((item) => item.text).join(' ').trim()
      if (transcript) {
        return {
          kind: 'youtube',
          title: tab.title || 'YouTube Video',
          url: tab.url,
          text: transcript.slice(0, MAX_TRANSCRIPT_CHARS),
        }
      }
    }
  }

  const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (limit: number) => {
      const target =
        document.querySelector('article') ||
        document.querySelector('main') ||
        document.body
      return (target?.innerText || '').trim().slice(0, limit)
    },
    args: [MAX_PAGE_CHARS],
  })

  const text = results?.[0]?.result
  if (!text) return null
  return {
    kind: 'page',
    title: tab.title || tab.url,
    url: tab.url,
    text,
  }
}

export async function captureActiveTabScreenshot(): Promise<File> {
  const dataUrl = await chrome.tabs.captureVisibleTab({ format: 'png' })
  const response = await fetch(dataUrl)
  const blob = await response.blob()
  return new File([blob], `tab-screenshot-${Date.now()}.png`, { type: 'image/png' })
}
