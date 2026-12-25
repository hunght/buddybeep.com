export function getYouTubeVideoId(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl)
    if (url.hostname === 'youtube.com' || url.hostname.endsWith('.youtube.com')) {
      if (url.pathname === '/watch') return url.searchParams.get('v')
      const shorts = url.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{6,})/)
      if (shorts) return shorts[1]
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

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
}

export function parseCaptionXml(xml: string): string {
  const parts: string[] = []
  const regex = /<text\b[^>]*>([\s\S]*?)<\/text>/gi
  let match: RegExpExecArray | null
  while ((match = regex.exec(xml)) !== null) {
    const cleaned = decodeHtmlEntities(match[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
    if (cleaned) parts.push(cleaned)
  }
  return parts.join(' ').trim()
}
