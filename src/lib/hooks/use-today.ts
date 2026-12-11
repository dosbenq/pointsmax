'use client'

import { todayISO } from '@/lib/guide/calc/format'
import { RATES_CHECKED } from '@/lib/guide/client-data'
import { useHydrated } from './use-hydrated'

/**
 * Today's date as the page should read it: the rates-checked date on the
 * server and during hydration (both render the same frame), the reader's own
 * date after. A page built before a change and read after it is right by
 * itself, with no rebuild.
 */
export function useToday(): string {
  return useHydrated() ? todayISO() : RATES_CHECKED
}
