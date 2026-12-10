'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * A polite live region that announces `text` only once it has been stable
 * for `delay` ms, so dragging a slider or typing a number is read once, as the
 * result, not on every keystroke. Put one next to the result it describes:
 *   <LiveRegion text={`${formatNumber(miles)} ${unit} arrive in ${name}`} />
 * The first render announces nothing (the page already says it).
 */
export function LiveRegion({ text, delay = 700 }: { text: string; delay?: number }) {
  const [said, setSaid] = useState('')
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const t = window.setTimeout(() => setSaid(text), delay)
    return () => window.clearTimeout(t)
  }, [text, delay])
  return (
    <span className="pm-sr" role="status" aria-live="polite" aria-atomic="true">
      {said}
    </span>
  )
}
