import { defineManifest } from '@crxjs/vite-plugin'
import keyJson from './key.json'

export default defineManifest(async () => {
  return {
    ...keyJson,
    ...(process.env.BUDDY_LOCAL_KEY && { key: process.env.BUDDY_LOCAL_KEY }),
    manifest_version: 3,
    name: '__MSG_appName__',
    description: '__MSG_appDesc__',
    default_locale: 'en',
    icons: {
      '16': 'src/assets/logo-64.png',
      '32': 'src/assets/logo-64.png',
      '48': 'src/assets/logo-48.png',
      '128': 'src/assets/logo-128.png',
    },
    background: {
      service_worker: 'src/background/index.ts',
      type: 'module',
    },
    action: {},
    host_permissions: [],
    optional_host_permissions: [
      'https://gemini.google.com/*',
      'https://claude.ai/*',
      'https://*.claude.ai/*',
      'https://grok.com/*',
      'https://chatgpt.com/*',
      'https://*.duckduckgo.com/*',
      'http://localhost/*',
      'http://127.0.0.1/*',
    ],
    permissions: [
      ...(process.env.BUDDY_LOCAL_KEY ? ['nativeMessaging'] : []),
      'alarms',
      'contextMenus',
      'storage',
      'unlimitedStorage',
      'sidePanel',
      'scripting',
      'activeTab',
    ],
    side_panel: {
      default_path: 'sidepanel.html',
    },
    commands: {
      'open-side-panel': {
        suggested_key: {
          default: 'Alt+B',
          mac: 'Command+Shift+Y',
        },
        description: 'Toggle BuddyBeep Side Panel',
      },
    },
  }
})
