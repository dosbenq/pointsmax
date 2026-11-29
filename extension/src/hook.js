// Runs in the page (MAIN world) on www.airindia.com only. Copies the JSON
// responses the page itself receives, so we can see what Air India's award
// search returns. It never makes requests of its own and never reads cookies
// or headers. Entries go to relay.js, then the extension's background, which
// redacts personal fields before storing anything.
(() => {
  if (window.__pmxCaptureInstalled) return
  window.__pmxCaptureInstalled = true

  const MAX_BODY_CHARS = 2_000_000

  const post = (entry) => {
    try {
      window.postMessage({ source: 'pmx-capture', entry }, window.location.origin)
    } catch {
      // Never break the page.
    }
  }

  const isJson = (contentType) => typeof contentType === 'string' && contentType.toLowerCase().includes('json')

  const record = (method, url, requestBody, status, contentType, text) => {
    if (!isJson(contentType) || typeof text !== 'string' || text.length === 0) return
    post({
      at: new Date().toISOString(),
      page: window.location.pathname,
      method,
      url: String(url),
      status,
      request_body: typeof requestBody === 'string' ? requestBody.slice(0, 20_000) : null,
      body: text.length > MAX_BODY_CHARS ? text.slice(0, MAX_BODY_CHARS) : text,
      truncated: text.length > MAX_BODY_CHARS,
    })
  }

  const originalFetch = window.fetch
  window.fetch = async function (input, init) {
    const response = await originalFetch.apply(this, arguments)
    try {
      const url = typeof input === 'string' ? input : input && input.url
      const method = (init && init.method) || (input && input.method) || 'GET'
      const body = init && typeof init.body === 'string' ? init.body : null
      const contentType = response.headers.get('content-type')
      if (isJson(contentType)) {
        response.clone().text().then((text) => record(method, url, body, response.status, contentType, text)).catch(() => {})
      }
    } catch {
      // Never break the page.
    }
    return response
  }

  const OriginalXHR = window.XMLHttpRequest
  const open = OriginalXHR.prototype.open
  const send = OriginalXHR.prototype.send
  OriginalXHR.prototype.open = function (method, url) {
    this.__pmx = { method, url }
    return open.apply(this, arguments)
  }
  OriginalXHR.prototype.send = function (body) {
    try {
      const meta = this.__pmx || {}
      this.addEventListener('load', () => {
        try {
          const contentType = this.getResponseHeader('content-type')
          const text = this.responseType === '' || this.responseType === 'text' ? this.responseText : null
          record(meta.method, meta.url, typeof body === 'string' ? body : null, this.status, contentType, text)
        } catch {
          // Never break the page.
        }
      })
    } catch {
      // Never break the page.
    }
    return send.apply(this, arguments)
  }
})()
