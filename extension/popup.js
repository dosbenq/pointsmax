import { redactString } from './src/redact.js'

const countEl = document.getElementById('count')
const statusEl = document.querySelector('#status small')

async function refresh() {
  const { entries = [], snapshots = [] } = await chrome.storage.local.get(['entries', 'snapshots'])
  countEl.textContent = String(entries.length)
  statusEl.textContent = snapshots.length ? `${snapshots.length} page snapshot(s) added` : ''
}

document.getElementById('snapshot').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.url?.startsWith('https://www.airindia.com/')) {
    statusEl.textContent = 'Open the Air India results page first.'
    return
  }
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => ({ path: location.pathname, text: document.body.innerText.slice(0, 400_000) }),
  })
  const { snapshots = [] } = await chrome.storage.local.get('snapshots')
  snapshots.push({ at: new Date().toISOString(), path: result.path, text: redactString(result.text) })
  await chrome.storage.local.set({ snapshots: snapshots.slice(-10) })
  await refresh()
})

document.getElementById('save').addEventListener('click', async () => {
  const { entries = [], snapshots = [] } = await chrome.storage.local.get(['entries', 'snapshots'])
  const file = { format: 'pointsmax-capture/1', airline: 'air-india', saved_at: new Date().toISOString(), extension_version: chrome.runtime.getManifest().version, entries, snapshots }
  const blob = new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `pointsmax-airindia-capture-${Date.now()}.json`
  link.click()
  statusEl.textContent = 'Saved to your Downloads folder.'
})

document.getElementById('clear').addEventListener('click', async () => {
  await chrome.storage.local.set({ entries: [], snapshots: [] })
  await chrome.action.setBadgeText({ text: '' })
  await refresh()
})

void refresh()
