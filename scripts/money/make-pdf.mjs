// Draws small text-only PDFs, optionally locked with a password (AES-128, the
// way banks lock statements), so tests can read made-up statements without
// any real one in the repository. Used by src/lib/money/*.test.ts and
// scripts/e2e/journey.mjs.
import { createCipheriv, createHash, randomBytes } from 'node:crypto'

const PAD = Buffer.from('28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A', 'hex')
const md5 = (...parts) => createHash('md5').update(Buffer.concat(parts)).digest()
const padded = (password) => Buffer.concat([Buffer.from(password, 'latin1'), PAD]).subarray(0, 32)

function rc4(key, data) {
  const s = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 255
    ;[s[i], s[j]] = [s[j], s[i]]
  }
  const out = Buffer.alloc(data.length)
  for (let n = 0, i = 0, j = 0; n < data.length; n++) {
    i = (i + 1) & 255
    j = (j + s[i]) & 255
    ;[s[i], s[j]] = [s[j], s[i]]
    out[n] = data[n] ^ s[(s[i] + s[j]) & 255]
  }
  return out
}

/** The standard security handler, revision 4 (PDF 1.6, AESV2). */
function lock(password) {
  const id = randomBytes(16)
  const xor = (key, n) => Buffer.from(key.map((b) => b ^ n))
  let ownerKey = md5(padded(`${password}-owner`))
  for (let i = 0; i < 50; i++) ownerKey = md5(ownerKey)
  let O = padded(password)
  for (let i = 0; i < 20; i++) O = rc4(xor(ownerKey, i), O)
  const P = -1340
  const p = Buffer.alloc(4)
  p.writeInt32LE(P)
  let key = md5(padded(password), O, p, id)
  for (let i = 0; i < 50; i++) key = md5(key)
  let U = md5(PAD, id)
  for (let i = 0; i < 20; i++) U = rc4(xor(key, i), U)
  U = Buffer.concat([U, Buffer.alloc(16)])
  const hex = (b) => `<${b.toString('hex')}>`
  return {
    id: hex(id),
    dict: `<< /Filter /Standard /V 4 /R 4 /Length 128 /P ${P} /O ${hex(O)} /U ${hex(U)} /CF << /StdCF << /CFM /AESV2 /AuthEvent /DocOpen /Length 16 >> >> /StmF /StdCF /StrF /StdCF >>`,
    stream(n, data) {
      const salt = Buffer.from([n & 255, (n >> 8) & 255, (n >> 16) & 255, 0, 0, 0x73, 0x41, 0x6c, 0x54])
      const iv = randomBytes(16)
      const aes = createCipheriv('aes-128-cbc', md5(key, salt), iv)
      return Buffer.concat([iv, aes.update(data), aes.final()])
    },
  }
}

const escape = (t) => t.replace(/[\\()]/g, '\\$&')

/**
 * @param {{ x: number, y: number, text: string, size?: number, right?: boolean }[][]} pages
 *   Text on each page. x and y in points from the top left; `right`: x is the text's right edge.
 * @param {{ password?: string }} [options]
 * @returns {Uint8Array}
 */
export function makePdf(pages, { password } = {}) {
  const security = password ? lock(password) : null
  const objects = []
  const add = (body) => objects.push(body)
  const kids = pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')
  add('<< /Type /Catalog /Pages 2 0 R >>')
  add(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`)
  // Courier: every letter is 0.6 em wide, so right edges can be placed exactly.
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>')
  pages.forEach((texts, i) => {
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`)
    const draw = texts
      .map(({ x, y, text, size = 7, right }) => `BT /F1 ${size} Tf ${(right ? x - text.length * 0.6 * size : x).toFixed(2)} ${(842 - y).toFixed(2)} Td (${escape(text)}) Tj ET`)
      .join('\n')
    const data = Buffer.from(draw, 'latin1')
    const body = security ? security.stream(5 + i * 2, data) : data
    add(Buffer.concat([Buffer.from(`<< /Length ${body.length} >>\nstream\n`), body, Buffer.from('\nendstream')]))
  })
  if (security) add(security.dict)

  const parts = [Buffer.from('%PDF-1.6\n%\xe2\xe3\xcf\xd3\n', 'latin1')]
  let at = parts[0].length
  const offsets = objects.map((body, i) => {
    const start = at
    const chunk = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), Buffer.isBuffer(body) ? body : Buffer.from(body, 'latin1'), Buffer.from('\nendobj\n')])
    parts.push(chunk)
    at += chunk.length
    return start
  })
  const xref = offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  const extra = security ? ` /Encrypt ${objects.length} 0 R /ID [${security.id}${security.id}]` : ''
  parts.push(Buffer.from(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R${extra} >>\nstartxref\n${at}\n%%EOF\n`))
  return new Uint8Array(Buffer.concat(parts))
}

/**
 * A made-up statement table: a heading block, column names, rows, page breaks.
 * @param {{
 *   head: string[],
 *   columns: { name: string | string[], x: number, right?: boolean }[],
 *   rows: (string | string[])[][],
 *   foot?: string[],
 *   perPage?: number,
 *   centred?: boolean,
 *   repeatHead?: boolean,
 *   password?: string,
 * }} s  A cell with several lines is a list; `centred` puts the row's other cells beside the middle line.
 */
export function makeStatement({ head, columns, rows, foot = [], perPage = 30, centred = false, repeatHead = true, password }) {
  const pages = []
  for (let from = 0; from < rows.length || from === 0; from += perPage) {
    const texts = []
    let y = 40
    if (from === 0) {
      for (const line of head) {
        texts.push({ x: 30, y, text: line })
        y += 12
      }
    }
    y += 14
    if (from === 0 || repeatHead) {
      for (const c of columns) (Array.isArray(c.name) ? c.name : [c.name]).forEach((text, i) => texts.push({ x: c.x, y: y + i * 9, text, right: c.right }))
      y += 30
    }
    for (const row of rows.slice(from, from + perPage)) {
      const tall = Math.max(...row.map((c) => (Array.isArray(c) ? c.length : 1)))
      row.forEach((cell, i) => {
        const lines = Array.isArray(cell) ? cell : [cell]
        const top = centred && !Array.isArray(cell) ? Math.floor((tall - 1) / 2) : 0
        lines.forEach((text, n) => text && texts.push({ x: columns[i].x, y: y + (top + n) * 9, text, right: columns[i].right }))
      })
      y += tall * 9 + 7
    }
    if (from + perPage >= rows.length) for (const line of foot) texts.push({ x: 30, y: (y += 14), text: line })
    texts.push({ x: 380, y: 815, text: `Page ${pages.length + 1}` })
    pages.push(texts)
  }
  return makePdf(pages, { password })
}
