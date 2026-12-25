import Browser from 'webextension-polyfill'

export interface ProviderPermissionInfo {
  origin: string
  domain: string
  note: string
}

export const PROVIDER_PERMISSION_INFO: Partial<Record<string, ProviderPermissionInfo>> = {
  chatgptWeb: {
    origin: 'https://chatgpt.com/*',
    domain: 'chatgpt.com',
    note: 'Connects directly to chatgpt.com using your active Chrome session. Zero data passes through third-party servers.',
  },
  claudeWeb: {
    origin: 'https://claude.ai/*',
    domain: 'claude.ai',
    note: 'Connects directly to claude.ai using your active Chrome session. Zero data passes through third-party servers.',
  },
  grok: {
    origin: 'https://grok.com/*',
    domain: 'grok.com',
    note: 'Connects directly to grok.com using your active Chrome session. Zero data passes through third-party servers.',
  },
  gemini: {
    origin: 'https://gemini.google.com/*',
    domain: 'gemini.google.com',
    note: 'Connects directly to gemini.google.com using your active Chrome session. Zero data passes through third-party servers.',
  },
}

export async function hasHostPermission(origin: string): Promise<boolean> {
  try {
    return await Browser.permissions.contains({ origins: [origin] })
  } catch {
    return true
  }
}

export async function requestHostPermissions(hosts: string[]) {
  const permissions: Browser.Permissions.Permissions = { origins: hosts }
  if (await Browser.permissions.contains(permissions)) {
    return true
  }
  return Browser.permissions.request(permissions)
}

export async function requestHostPermission(host: string) {
  return requestHostPermissions([host])
}

export async function getGrantedOrigins(): Promise<string[]> {
  try {
    const perms = await Browser.permissions.getAll?.()
    return perms?.origins ?? []
  } catch {
    return []
  }
}

export async function revokeOriginPermission(origin: string): Promise<boolean> {
  try {
    return (await Browser.permissions.remove?.({ origins: [origin] })) ?? false
  } catch {
    return false
  }
}
