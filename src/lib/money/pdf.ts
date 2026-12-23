// Opens a PDF in the browser with pdf.js (its own chunk and worker, loaded
// only when a statement is read) and hands back its lines.

import type { TextItem } from 'pdfjs-dist/types/src/display/api'
import { toLines, type Line } from './lines'

type Pdfjs = typeof import('pdfjs-dist/legacy/build/pdf.mjs')

let library: Promise<Pdfjs> | null = null

function pdfjs(): Promise<Pdfjs> {
  // The legacy build: phones that are a few years old read statements too.
  library ??= import('pdfjs-dist/legacy/build/pdf.mjs').then((lib) => {
    if (typeof Worker !== 'undefined') lib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/legacy/build/pdf.worker.min.mjs', import.meta.url).toString()
    return lib
  })
  library.catch(() => {
    library = null
  })
  return library
}

export type OpenedPdf =
  | { ok: true; lines: Line[] }
  /** `locked`: none of the passwords opened it. `broken`: not a PDF we can read. */
  | { ok: false; why: 'locked' | 'broken' }

/** Opens a PDF, trying each password in turn when it is locked. */
export async function openPdf(bytes: Uint8Array, passwords: string[] = []): Promise<OpenedPdf> {
  const lib = await pdfjs()
  // pdf.js takes the buffer over, so it gets its own copy.
  const task = lib.getDocument({ data: bytes.slice(), useWasm: false, stopAtErrors: false, verbosity: lib.VerbosityLevel.ERRORS })
  let locked = false
  const left = [...passwords]
  const gaveUp = new Promise<'gave-up'>((resolve) => {
    task.onPassword = (tryOne: (password: string) => void) => {
      const next = left.shift()
      if (next === undefined) {
        locked = true
        resolve('gave-up')
      } else tryOne(next)
    }
  })
  try {
    const doc = await Promise.race([task.promise, gaveUp])
    if (doc === 'gave-up') return { ok: false, why: 'locked' }
    const lines: Line[] = []
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const content = await page.getTextContent()
      const runs = content.items
        .filter((i): i is TextItem => 'str' in i)
        // Slanted text is a watermark.
        .filter((i) => Math.abs(i.transform[1]) < 0.01 && Math.abs(i.transform[2]) < 0.01)
        .map((i) => ({ text: i.str, x: i.transform[4], y: i.transform[5], width: i.width, height: i.height || Math.abs(i.transform[3]) || 8 }))
      lines.push(...toLines(runs, n))
      page.cleanup()
    }
    return { ok: true, lines }
  } catch {
    return { ok: false, why: locked ? 'locked' : 'broken' }
  } finally {
    void task.destroy()
  }
}
