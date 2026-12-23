export interface DrawnText {
  x: number
  y: number
  text: string
  size?: number
  right?: boolean
}
export function makePdf(pages: DrawnText[][], options?: { password?: string }): Uint8Array
export function makeStatement(s: {
  head: string[]
  columns: { name: string | string[]; x: number; right?: boolean }[]
  rows: (string | string[])[][]
  foot?: string[]
  perPage?: number
  centred?: boolean
  repeatHead?: boolean
  password?: string
}): Uint8Array
