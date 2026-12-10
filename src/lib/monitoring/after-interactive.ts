/**
 * Runs `task` once the page has loaded and the browser is idle, so
 * third-party code (analytics, error reporting) never competes with the
 * first paint or with hydration, and never touches <body> before React has
 * hydrated it (an element added there first makes React throw #418).
 */
export function afterInteractive(task: () => void, { timeout = 4000 }: { timeout?: number } = {}): void {
  if (typeof window === 'undefined') return
  const idle = () => (typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(task, { timeout }) : window.setTimeout(task, 1500))
  if (document.readyState === 'complete') idle()
  else window.addEventListener('load', idle, { once: true })
}
