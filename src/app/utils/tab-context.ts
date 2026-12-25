import { getYouTubeVideoId, parseCaptionXml } from './youtube-transcript'

export interface GrabbedTabContext {
  kind: 'page' | 'youtube'
  title: string
  url: string
  text: string
}

export interface ActiveTabMeta {
  title: string
  url: string
  isYouTube: boolean
}

const MAX_PAGE_CHARS = 12000
const MAX_TRANSCRIPT_CHARS = 16000

export async function getActiveTabMeta(): Promise<ActiveTabMeta | null> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.url || !/^https?:\/\//i.test(tab.url)) return null
    return {
      title: tab.title || tab.url,
      url: tab.url,
      isYouTube: Boolean(getYouTubeVideoId(tab.url)),
    }
  } catch {
    return null
  }
}

export async function grabActiveTabContext(preferredKind?: 'page' | 'youtube'): Promise<GrabbedTabContext | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id || !tab.url || !/^https?:\/\//i.test(tab.url)) {
    return null
  }

  const videoId = getYouTubeVideoId(tab.url)
  if (videoId && preferredKind !== 'page') {
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (async () => {
        try {
          const w = window as unknown as {
            ytInitialPlayerResponse?: {
              captions?: {
                playerCaptionsTracklistRenderer?: {
                  captionTracks?: { baseUrl?: string; languageCode?: string; name?: { simpleText?: string } }[]
                }
              }
            }
          }
          const tracks = w.ytInitialPlayerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks
          if (!tracks?.length) return ''
          const preferred =
            tracks.find((tr) => tr.languageCode === 'en') ||
            tracks.find((tr) => tr.name?.simpleText?.includes('English')) ||
            tracks[0]
          if (!preferred?.baseUrl) return ''
          const u = new URL(preferred.baseUrl)
          if (u.protocol !== 'https:' || !(u.hostname === 'youtube.com' || u.hostname.endsWith('.youtube.com'))) {
            return ''
          }
          const resp = await fetch(u.toString())
          return resp.ok ? await resp.text() : ''
        } catch {
          return ''
        }
      }) as (...args: unknown[]) => void,
    })

    const xml = frame?.result as string | undefined
    if (xml) {
      const transcript = parseCaptionXml(xml)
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

  const [frame] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: ((limit: number) => {
      const target = document.querySelector('article') || document.querySelector('main') || document.body
      return (target?.innerText || '').trim().slice(0, limit)
    }) as (...args: unknown[]) => void,
    args: [MAX_PAGE_CHARS],
  })

  const text = frame?.result as string | undefined
  if (!text) return null
  return {
    kind: 'page',
    title: tab.title || tab.url,
    url: tab.url,
    text,
  }
}

export async function captureActiveTabScreenshot(): Promise<File> {
  const dataUrl = await chrome.tabs.captureVisibleTab(chrome.windows.WINDOW_ID_CURRENT, { format: 'png' })
  const response = await fetch(dataUrl)
  const blob = await response.blob()
  return new File([blob], `tab-screenshot-${Date.now()}.png`, { type: 'image/png' })
}
