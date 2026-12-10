import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { GUIDE_IMAGE_KEYS } from './images'
import { buildModel, GuideDataError, parseBankFile, parseGuideFile } from './model'
import type { GuideModel } from './types'

const DATA_DIR = path.join(process.cwd(), 'src', 'data', 'guide')
const CARD_ART_DIR = path.join(process.cwd(), 'public', 'card-art')

function readJsonDir(dir: string): { file: string; data: unknown }[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => {
      const file = path.join(path.basename(path.dirname(dir)), path.basename(dir), name)
      try {
        return { file, data: JSON.parse(readFileSync(path.join(dir, name), 'utf8')) as unknown }
      } catch (error) {
        throw new GuideDataError(`${file}: not valid JSON (${(error as Error).message})`)
      }
    })
}

/** Reads every bank and guide file under src/data/guide. Pages are static, so this runs at build time. */
export function loadGuideModel(dataDir = DATA_DIR, cardArtDir = CARD_ART_DIR): GuideModel {
  const bankFiles = readJsonDir(path.join(dataDir, 'banks')).map(({ file, data }) => ({ file, data: parseBankFile(file, data) }))
  const guideFiles = readJsonDir(path.join(dataDir, 'guides'))
    .map(({ file, data }) => ({ file, data: parseGuideFile(file, data, GUIDE_IMAGE_KEYS) }))
  return buildModel({
    bankFiles,
    guideFiles,
    hasArt: (slug) => existsSync(path.join(cardArtDir, `${slug}.svg`)),
  })
}

let cached: GuideModel | null = null

export function getGuideModel(): GuideModel {
  cached ??= loadGuideModel()
  return cached
}
