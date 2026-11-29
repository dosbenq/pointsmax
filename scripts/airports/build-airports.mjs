#!/usr/bin/env node
// Builds src/data/airports.json from OurAirports (public domain:
// https://ourairports.com/data/). Keeps airports with an IATA code and
// scheduled passenger service.
//
//   node scripts/airports/build-airports.mjs            # download the latest
//   node scripts/airports/build-airports.mjs file.csv   # use a local copy
import fs from 'node:fs'
import path from 'node:path'

const SOURCE = 'https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv'
const OUTPUT = path.join(process.cwd(), 'src', 'data', 'airports.json')
const TYPES = new Set(['large_airport', 'medium_airport', 'small_airport'])

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i += 1 }
      else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(field); field = '' }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = '' }
    else if (ch !== '\r') field += ch
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  const [header, ...body] = rows
  return body.filter((r) => r.length === header.length).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])))
}

const local = process.argv[2]
const text = local ? fs.readFileSync(local, 'utf8') : await (await fetch(SOURCE)).text()
const airports = parseCsv(text)
  .filter((a) => /^[A-Z]{3}$/.test(a.iata_code) && a.scheduled_service === 'yes' && TYPES.has(a.type))
  .map((a) => [a.iata_code, a.name.trim(), a.municipality.trim(), a.iso_country, a.type === 'large_airport' ? 1 : 0])
  .sort((x, y) => x[0].localeCompare(y[0]))

const out = {
  source: 'OurAirports (public domain), https://ourairports.com/data/',
  generated: new Date().toISOString().slice(0, 10),
  columns: ['iata', 'name', 'city', 'country', 'large'],
  airports,
}
fs.writeFileSync(OUTPUT, JSON.stringify(out).replace(/\],\[/g, '],\n['))
console.log(`Wrote ${airports.length} airports to ${path.relative(process.cwd(), OUTPUT)}`)
