import Browser from 'webextension-polyfill'
import { ALL_IN_ONE_PAGE_ID } from '~app/consts'
import { getUserConfig } from '~services/user-config'
import { trackInstallSource } from './source'
import contentTest from './contentTest?script'
import logger from '~utils/logger'
import { SidePanelMessageType } from '~app/types/sidePanel'

function isTrustedExtensionSender(sender: Browser.Runtime.MessageSender): boolean {
  return sender.id === Browser.runtime.id && (!sender.tab || Boolean(sender.url?.startsWith(Browser.runtime.getURL(''))))
}

function isSafeHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function isSafeRouteSegment(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value)
}

async function openAppPage({ agentId, botId }: { agentId?: string; botId?: string } = {}) {
  const tabs = await Browser.tabs.query({})
  const url = Browser.runtime.getURL('app.html') + (agentId ? `#/chat-agent/${agentId}/${botId}` : '')
  const tab = tabs.find((tab) => tab.url?.startsWith(url))
  if (tab) {
    await Browser.tabs.update(tab.id, { active: true })
    return
  }
  if (agentId && botId) {
    await Browser.tabs.create({ url })
    return
  }
  const { startupPage } = await getUserConfig()
  const hash = startupPage === ALL_IN_ONE_PAGE_ID ? '' : `#/chat/${startupPage}`
  await Browser.tabs.create({ url: `app.html${hash}` })
}

async function openSettingPage() {
  const tabs = await Browser.tabs.query({})
  const url = Browser.runtime.getURL('app.html#/setting')
  const tab = tabs.find((tab) => tab.url?.startsWith(url))
  if (tab) {
    await Browser.tabs.update(tab.id, { active: true })
    return
  }
  await Browser.tabs.create({ url })
}

Browser.action.onClicked.addListener(async (tab) => {
  openSidePanel()
  executeContentScript(tab)
})

async function executeContentScript(tab: Browser.Tabs.Tab) {
  if (!tab.id || !isSafeHttpUrl(tab.url)) {
    return
  }
  try {
    // Try toggling the existing overlay first (script already injected)
    await chrome.tabs.sendMessage(tab.id, { type: 'mountApp' })
  } catch {
    // Script not yet injected — inject it (mount() runs automatically)
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: [contentTest],
    })
  }
}

Browser.contextMenus.onClicked.addListener(async (info, tab) => {
  const message = {
    content: info.selectionText ?? '',
    link: isSafeHttpUrl(info.pageUrl) ? info.pageUrl : '',
    title: '',
  }

  switch (info.menuItemId) {
    case 'composeThis': {
      await chrome.sidePanel.open({ tabId: tab?.id })
      const composeMessage: SidePanelMessageType = {
        ...message,
        subType: 'compose',
        type: 'writing-assistant',
        postData: null,
        format: 'comment',
      }
      Browser.storage.local.set({ sidePanelSummaryAtom: composeMessage })
      break
    }
    case 'replyToThis': {
      await chrome.sidePanel.open({ tabId: tab?.id })
      const composeMessage: SidePanelMessageType = {
        ...message,
        subType: 'reply',
        type: 'writing-assistant',
        postData: null,
        format: 'comment',
      }
      Browser.storage.local.set({ sidePanelSummaryAtom: composeMessage })
      break
    }
    case 'explainThis': {
      await chrome.sidePanel.open({ tabId: tab?.id })
      const composeMessage: SidePanelMessageType = {
        ...message,
        subType: null,
        type: 'explain-a-concept',
        postData: null,
        format: 'comment',
      }
      Browser.storage.local.set({ sidePanelSummaryAtom: composeMessage })
      break
    }
  }
})

Browser.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    Browser.tabs.create({ url: 'app.html#' })
    trackInstallSource()
  }
  chrome.contextMenus.create({
    id: 'buddyBeep',
    title: 'BuddyBeep',
    contexts: ['selection'],
  })
  chrome.contextMenus.create({
    id: 'composeThis',
    parentId: 'buddyBeep',
    title: 'Compose this',
    contexts: ['selection'],
  })
  chrome.contextMenus.create({
    id: 'replyToThis',
    parentId: 'buddyBeep',
    title: 'Reply to this',
    contexts: ['selection'],
  })
  chrome.contextMenus.create({
    id: 'explainThis',
    parentId: 'buddyBeep',
    title: 'Explain this',
    contexts: ['selection'],
  })
})

Browser.commands.onCommand.addListener(async (command) => {
  if (command === 'open-app') {
    logger.debug(`Command: ${command}`)
    openSidePanel()
    chrome.tabs.query({ active: true, currentWindow: true }, async ([tab]) => {
      executeContentScript(tab)
    })
  }
})

Browser.runtime.onMessage.addListener(async (message, sender) => {
  if (sender.id !== Browser.runtime.id) {
    return
  }
  logger.debug('onMessage', message, sender)

  switch (message.action) {
    case 'openSidePanel': {
      await openSidePanelWithTabId(sender.tab?.id)
      const safeLink = isSafeHttpUrl(message.link) ? message.link : ''
      const prompt = `Get key points from content: Title:${message.title},Link:${safeLink} content:${message.content}`
      await Browser.storage.local.set({
        sidePanelSummaryAtom: { ...message, link: safeLink, content: prompt },
      })
      return { ok: true }
    }

    case 'openSidePanelOnly': {
      if (!isTrustedExtensionSender(sender)) return
      const tabId = sender.tab?.id
      if (tabId) {
        chrome.tabs.remove(tabId)
      }
      await openSidePanelWithTabId(tabId)
      break
    }

    case 'openMainApp': {
      if (
        isTrustedExtensionSender(sender) &&
        isSafeRouteSegment(message.agentId) &&
        isSafeRouteSegment(message.botId)
      ) {
        openAppPage({ agentId: message.agentId, botId: message.botId })
      } else {
        openAppPage()
      }
      await chrome.sidePanel.setOptions({
        path: 'sidepanel.html',
        enabled: false,
      })
      break
    }

    case 'openSettingPage': {
      openSettingPage()
      break
    }

    case 'version': {
      return { version: '1.0' }
    }
  }
})

async function openSidePanelWithTabId(tabId: number | undefined) {
  if (tabId) {
    chrome.sidePanel.setOptions({
      path: 'sidepanel.html',
      enabled: true,
    })
    await chrome.sidePanel.open({ tabId })
    await chrome.sidePanel.setOptions({
      path: 'sidepanel.html',
      enabled: true,
    })
  }
}

function openSidePanel() {
  chrome.tabs.query({ active: true, currentWindow: true }, async ([tab]) => {
    if (!tab?.id) return
    chrome.sidePanel.setOptions({
      path: 'sidepanel.html',
      enabled: true,
    })
    await chrome.sidePanel.open({ tabId: tab.id })
    await chrome.sidePanel.setOptions({
      path: 'sidepanel.html',
      enabled: true,
    })
  })
}
