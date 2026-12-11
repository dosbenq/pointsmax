// The programme profiles (the airline or hotel group, flights from India, award
// prices), checked once. Server code only: pages pass one programme's tables, or
// the prices for each place, to an island, so the browser never loads the file.
// Display fields only (research/programme_profiles.py); the evidence stays in research/.
import raw from '@/data/guide/programme-profiles.json'
import { parseProfiles, profileFor, type ProfilesFile, type ProgrammeProfile } from './calc'
import { clientData } from './client-data'

export const profilesFile: ProfilesFile = parseProfiles(raw, clientData.programmes.map((p) => p.slug))

/** One programme's profile, or null. */
export function programmeProfile(slug: string): ProgrammeProfile | null {
  return profileFor(profilesFile, slug)
}
