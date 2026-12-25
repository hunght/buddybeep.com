import Browser from 'webextension-polyfill'
import { ALL_IN_ONE_PAGE_ID } from '~app/consts'
import { BrowserChatBot, WebProvider } from '~app/bots/browser-chat'
import { PROVIDER_PERMISSION_INFO } from '~app/utils/permissions'
import { loadBotHubStore, mutateBotHubStore, syncRoutineAlarms } from '~services/bot-hub'
import { getUserConfig } from '~services/user-config'
import { uuid } from '~utils'
import {
  appendBotMessage,
  canConsumeAutoRun,
  computeNextRoutineRunAt,
  consumeAutoRun,
  markMissedRoutines,
  parseRoutineAlarmName,
  upsertBotRoutine,
} from '~utils/bot-hub-engine'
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

async function openAppPage({ agentId, botId, path }: { agentId?: string; botId?: string; path?: string } = {}) {
  const tabs = await Browser.tabs.query({})
  let hash = ''
  if (path && /^\/[A-Za-z0-9/_-]{0,128}$/.test(path)) {
    hash = `#${path}`
  } else if (agentId && botId) {
    hash = `#/chat-agent/${agentId}/${botId}`
  } else {
    const { startupPage } = await getUserConfig()
    hash = startupPage === ALL_IN_ONE_PAGE_ID ? '' : `#/chat/${startupPage}`
  }
  const url = Browser.runtime.getURL('app.html') + hash
  const tab = tabs.find((item) => item.url?.startsWith(url))
  if (tab?.id) {
    await Browser.tabs.update(tab.id, { active: true })
    return
  }
  await Browser.tabs.create({ url })
}

async function openSettingPage() {
  await openAppPage({ path: '/setting' })
}

Browser.action.onClicked.addListener(async (tab) => {
  await openSidePanelWithTabId(tab.id)
})

Browser.contextMenus.onClicked.addListener(async (info, tab) => {
  const message = {
    content: info.selectionText ?? '',
    link: isSafeHttpUrl(info.pageUrl) ? info.pageUrl : '',
    title: '',
  }

  switch (info.menuItemId) {
    case 'composeThis': {
      await openSidePanelWithTabId(tab?.id)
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
      await openSidePanelWithTabId(tab?.id)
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
      await openSidePanelWithTabId(tab?.id)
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
  }
  void loadBotHubStore().then(async (store) => {
    const { store: updated, changed } = markMissedRoutines(store)
    if (changed) await mutateBotHubStore(() => updated)
    await syncRoutineAlarms(updated)
  })
  chrome.contextMenus.removeAll(() => {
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
})

Browser.commands.onCommand.addListener(async (command) => {
  if (command === 'open-side-panel') {
    logger.debug(`Command: ${command}`)
    openSidePanel()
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
      if (isTrustedExtensionSender(sender) && isSafeRouteSegment(message.agentId) && isSafeRouteSegment(message.botId)) {
        openAppPage({ agentId: message.agentId, botId: message.botId })
      } else if (isTrustedExtensionSender(sender) && typeof message.path === 'string') {
        openAppPage({ path: message.path })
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
  if (!tabId) return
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

function openSidePanel() {
  chrome.tabs.query({ active: true, currentWindow: true }, async ([tab]) => {
    if (!tab?.id) return
    await openSidePanelWithTabId(tab.id)
  })
}

async function handleRoutineAlarm(alarmName: string) {
  const parsed = parseRoutineAlarmName(alarmName)
  if (!parsed) return
  const store = await loadBotHubStore()
  const bot = store.bots.find((b) => b.id === parsed.botId)
  const routine = bot?.routines.find((r) => r.id === parsed.routineId)
  if (!bot || !routine || !routine.enabled) return

  const nextRunAt = new Date(computeNextRoutineRunAt(routine)).toISOString()
  if (routine.mode === 'remind' || !canConsumeAutoRun(store)) {
    await mutateBotHubStore((cur) =>
      upsertBotRoutine(cur, bot.id, {
        ...routine,
        missedRun: true,
        lastStatus: 'missed',
        nextRunAt,
      }),
    )
    return
  }

  const permInfo = PROVIDER_PERMISSION_INFO[bot.modelBotId]
  const hasPerm = permInfo
    ? await chrome.permissions.contains({ origins: [permInfo.origin] }).catch(() => false)
    : false
  if (!hasPerm) {
    await mutateBotHubStore((cur) =>
      upsertBotRoutine(cur, bot.id, {
        ...routine,
        missedRun: true,
        lastStatus: 'skipped_permission',
        nextRunAt,
      }),
    )
    return
  }

  const provider = bot.modelBotId as WebProvider
  let replyText = ''
  let replyError = ''
  try {
    const runner = new BrowserChatBot(provider)
    const prompt = bot.about.trim()
      ? `You are "${bot.name}". ${bot.about.trim()}\n\nScheduled routine "${routine.title}":\n${routine.prompt}`
      : `Scheduled routine "${routine.title}":\n${routine.prompt}`
    const stream = await runner.sendMessage({ prompt })
    for await (const payload of stream) {
      if (payload.text) replyText = payload.text
    }
  } catch (err: unknown) {
    replyError = (err as Error)?.message || 'Scheduled routine failed.'
  }

  const nowIso = new Date().toISOString()
  await mutateBotHubStore((cur) => {
    let next = consumeAutoRun(cur)
    next = upsertBotRoutine(next, bot.id, {
      ...routine,
      lastRunAt: nowIso,
      nextRunAt,
      missedRun: false,
      lastStatus: replyError ? 'error' : 'ok',
    })
    next = appendBotMessage(next, bot.id, {
      id: uuid(),
      timestamp: nowIso,
      sender: 'bot',
      text: replyText || (replyError ? '' : '(no output)'),
      ...(replyError ? { error: replyError } : {}),
      routineTitle: routine.title,
    })
    const primary = next.bots.find((b) => b.isPrimary)
    if (primary && primary.id !== bot.id) {
      const snippet = (replyText || replyError).slice(0, 600)
      next = appendBotMessage(next, primary.id, {
        id: uuid(),
        timestamp: nowIso,
        sender: 'report',
        sourceBotId: bot.id,
        sourceBotName: bot.name,
        sourceBotColor: bot.color,
        sourceBotShape: bot.shape,
        routineTitle: routine.title,
        text: replyError
          ? `**${bot.name}** routine **${routine.title}** failed: ${replyError}`
          : `**${bot.name}** finished routine **${routine.title}**:\n\n${snippet}`,
      })
    }
    return next
  })
}

if (typeof chrome !== 'undefined' && chrome.alarms?.onAlarm) {
  chrome.alarms.onAlarm.addListener((alarm) => {
    void handleRoutineAlarm(alarm.name)
  })
}

if (typeof chrome !== 'undefined' && chrome.runtime?.onStartup) {
  chrome.runtime.onStartup.addListener(() => {
    void loadBotHubStore().then(async (store) => {
      const { store: updated, changed } = markMissedRoutines(store)
      if (changed) await mutateBotHubStore(() => updated)
      await syncRoutineAlarms(updated)
    })
  })
}
