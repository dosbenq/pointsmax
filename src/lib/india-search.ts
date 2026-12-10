type ProgramLike = { id: string; geography?: string | null; type: string }
type PartnerLike = { from_program_id: string; is_active: boolean }

/**
 * True when at least one active transfer partner starts from an India bank
 * program. The India search can only answer while this holds, so the page
 * decides from the data and the search returns once verified rows are added.
 */
export function hasActiveIndiaTransfers(
  programs: readonly ProgramLike[],
  partners: readonly PartnerLike[],
): boolean {
  const bankIds = new Set(
    programs.filter((p) => p.geography === 'IN' && p.type === 'transferable_points').map((p) => p.id),
  )
  return partners.some((partner) => partner.is_active && bankIds.has(partner.from_program_id))
}
