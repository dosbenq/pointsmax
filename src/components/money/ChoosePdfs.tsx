'use client'

import { useRef } from 'react'

/** Opens the file chooser: statement PDFs, and a broker's trade file. The field itself stays out of sight, so the button can look like every other button. */
export function ChoosePdfs({ onChoose, className, children }: { onChoose(files: FileList): void; className: string; children: React.ReactNode }) {
  const field = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className={className} onClick={() => field.current?.click()}>{children}</button>
      <input
        ref={field}
        type="file"
        accept="application/pdf,.pdf,.csv,text/csv"
        multiple
        hidden
        aria-label="Statement files"
        onChange={(e) => {
          if (e.target.files?.length) onChoose(e.target.files)
          e.target.value = ''
        }}
      />
    </>
  )
}
