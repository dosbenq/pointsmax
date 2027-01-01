'use client'

import { useRef } from 'react'
import { useRegion } from './region'

/** Opens the file chooser: statement PDFs, the table files a bank's site gives, and a broker's trade file. The field itself stays out of sight, so the button can look like every other button. */
export function ChoosePdfs({ onChoose, className, children }: { onChoose(files: FileList): void; className: string; children: React.ReactNode }) {
  const us = useRegion().id === 'us'
  const field = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" className={className} onClick={() => field.current?.click()}>{children}</button>
      <input
        ref={field}
        type="file"
        accept={us ? '.csv,.qfx,.qbo,.ofx,.txt,.tsv,text/csv' : 'application/pdf,.pdf,.csv,.txt,.tsv,.xls,.xlsx,text/csv'}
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
