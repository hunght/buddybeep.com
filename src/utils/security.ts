export function isAllowedApiHost(rawHost: string): boolean {
  try {
    const url = new URL(rawHost)
    if (url.username || url.password) return false
    if (url.protocol === 'https:') return true
    if (
      url.protocol === 'http:' &&
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]')
    ) {
      return true
    }
    return false
  } catch {
    return false
  }
}

export function buildAzureOpenAIEndpoint(instanceName: string, deploymentName: string): string {
  const validInstance = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(instanceName)
  const validDeployment = /^[a-zA-Z0-9._-]{1,128}$/.test(deploymentName) && deploymentName !== '.' && deploymentName !== '..'
  if (!validInstance || !validDeployment) {
    throw new Error('Invalid Azure OpenAI instance or deployment name.')
  }
  return `https://${instanceName}.openai.azure.com/openai/deployments/${encodeURIComponent(deploymentName)}/chat/completions?api-version=2023-03-15-preview`
}

export function sanitizeHref(href?: string): string | undefined {
  if (!href) return undefined
  const trimmed = href.trim()
  if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return trimmed
  }
  try {
    const url = new URL(trimmed)
    if (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'mailto:') {
      return trimmed
    }
  } catch {
    return undefined
  }
  return undefined
}

export function sanitizeImageSrc(src?: string): string | undefined {
  if (!src) return undefined
  const trimmed = src.trim()
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml)[;,]/i.test(trimmed)) {
    return trimmed
  }
  try {
    const url = new URL(trimmed)
    if (url.protocol === 'https:') {
      return trimmed
    }
  } catch {
    return undefined
  }
  return undefined
}
