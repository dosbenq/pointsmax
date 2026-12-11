#!/usr/bin/env node
// Builds public/geo/countries.json, the country shapes the map draws.
//
//   node scripts/geo/countries.mjs [path/to/ne_10m_admin_0_countries_ind.geojson]
//
// Source: Natural Earth, Admin 0 countries, India point of view
// (ne_10m_admin_0_countries_ind), public domain. This variant draws India's
// boundary as the Government of India publishes it: all of Jammu and Kashmir,
// Ladakh with Aksai Chin, and Arunachal Pradesh are part of India. A map
// published in India must show that boundary, so never swap in the default
// (de facto) Natural Earth or world-atlas files.
//   https://www.naturalearthdata.com/about/disputed-boundaries-policy/
//   https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries_ind.geojson
//
// Steps (mapshaper, run through npx so it is not a project dependency): drop
// Antarctica, keep one property (id: the ISO 3166-1 numeric code, as the
// places' `isoN`, or Natural Earth's ADM0_A3 where there is none), simplify
// the shared borders together (topology kept, so neighbours still meet), keep
// every small island nation, and write quantised TopoJSON with one object,
// "countries". About 37 KB gzipped.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const OUT = path.join(ROOT, 'public/geo/countries.json')
const SOURCE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries_ind.geojson'
const SIMPLIFY = '2.5%'
const MAPSHAPER = 'mapshaper@0.8.21'

let input = process.argv[2]
if (!input) {
  const dir = mkdtempSync(path.join(tmpdir(), 'pm-geo-'))
  input = path.join(dir, 'ne_10m_admin_0_countries_ind.geojson')
  const res = await fetch(SOURCE)
  if (!res.ok) throw new Error(`${SOURCE}: ${res.status}`)
  writeFileSync(input, Buffer.from(await res.arrayBuffer()))
}
if (!existsSync(input)) throw new Error(`${input}: not found`)
const sha = createHash('sha256').update(readFileSync(input)).digest('hex')

execFileSync('npx', ['--yes', MAPSHAPER,
  '-i', input, 'name=countries',
  '-filter', "ADM0_A3 !== 'ATA'",
  '-each', "id = ISO_N3_EH !== '-99' ? ISO_N3_EH : ADM0_A3",
  '-filter-fields', 'id',
  '-simplify', 'weighted', SIMPLIFY, 'keep-shapes',
  '-clean',
  '-o', 'format=topojson', 'id-field=id', 'quantization=10000', OUT,
], { stdio: 'inherit' })

// src/lib/geo/countries.test.ts checks the borders: Aksai Chin, Gilgit and Tawang inside India.
const topo = JSON.parse(readFileSync(OUT, 'utf8'))
const india = topo.objects.countries.geometries.find((g) => g.id === '356')
if (!india) throw new Error('India (356) is missing from the output')
console.log(`wrote ${path.relative(ROOT, OUT)} (${readFileSync(OUT).length} bytes) from ${path.basename(input)} sha256 ${sha.slice(0, 16)}`)
