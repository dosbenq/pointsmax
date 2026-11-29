// Isolated content script: forwards entries from hook.js to the background.
window.addEventListener('message', (event) => {
  if (event.source !== window || event.origin !== window.location.origin) return
  const data = event.data
  if (!data || data.source !== 'pmx-capture' || !data.entry) return
  chrome.runtime.sendMessage({ type: 'pmx-capture-entry', entry: data.entry }).catch(() => {})
})
