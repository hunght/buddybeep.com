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
    host_permissions: [
      'https://gemini.google.com/',
      'https://*.anthropic.com/',
      'https://*.claude.ai/',
    ],
    optional_host_permissions: [
      'https://grok.com/*',
      'https://chatgpt.com/*',
      'http://localhost/*',
      'http://127.0.0.1/*',
      'https://*.duckduckgo.com/*',
    ],
    permissions: [
      ...(process.env.BUDDY_LOCAL_KEY ? ['nativeMessaging'] : []),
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
    content_scripts: [
      {
        matches: ['https://www.youtube.com/*'],
        js: ['src/content-script/youtube-caption/index.tsx'],
      },
    ],
    commands: {
      'open-app': {
        suggested_key: {
          default: 'Alt+B',
          windows: 'Alt+B',
          linux: 'Alt+B',
          mac: 'Command+B',
        },
        description: 'Open BuddyBeep app',
      },
    },
  }
})
