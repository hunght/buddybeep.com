import React from 'react'

import { createRoot } from 'react-dom/client'

import injectedStyle from './summary-component/google-sidebar.css?inline'
import GoogleSidebar from './summary-component/google-sidebar'

function mount() {
  const existing = document.getElementById('buddy-beep-google-sidebar')
  if (existing) {
    existing.style.display = 'block'
    // Tell the React component to re-open
    existing.shadowRoot?.dispatchEvent(new CustomEvent('buddy-beep-reopen'))
    return
  }

  const root = document.createElement('div')
  root.id = 'buddy-beep-google-sidebar'
  // Apply host element positioning inline to avoid leaking a global stylesheet
  root.style.position = 'fixed'
  root.style.zIndex = '2147483645'
  root.style.top = '0px'
  root.style.right = '0px'

  document.body.append(root)

  const rootIntoShadow = document.createElement('div')
  rootIntoShadow.id = 'shadow-root'

  const shadowRoot = root.attachShadow({ mode: 'open' })
  shadowRoot.appendChild(rootIntoShadow)

  /** Inject styles into shadow dom */
  const styleElement = document.createElement('style')
  styleElement.textContent = injectedStyle
  shadowRoot.appendChild(styleElement)

  createRoot(rootIntoShadow).render(<GoogleSidebar />)
}

mount()

chrome.runtime.onMessage.addListener((msg, sender, response) => {
  if (sender.id !== chrome.runtime.id) return
  if (msg.type === 'mountApp') {
    mount()
    return response({ type: 'mounted' })
  }
})
