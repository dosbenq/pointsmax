import { redactEntry } from './redact.js'

// Keeps the most recent captures in local extension storage (this computer
// only). Nothing is sent anywhere: the popup saves a file you can share.
const MAX_ENTRIES = 150
const MAX_TOTAL_CHARS = 25_000_000

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== 'pmx-capture-entry') return
  if (!sender.url?.startsWith('https://www.airindia.com/')) return
  void store(redactEntry(message.entry))
})

async function store(entry) {
  const { entries = [] } = await chrome.storage.local.get('entries')
  entries.push(entry)
  while (entries.length > MAX_ENTRIES || JSON.stringify(entries).length > MAX_TOTAL_CHARS) entries.shift()
  await chrome.storage.local.set({ entries })
  await chrome.action.setBadgeText({ text: String(entries.length) })
  await chrome.action.setBadgeBackgroundColor({ color: '#b3261e' })
}
