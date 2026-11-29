'use client'

import * as React from 'react'
import { Building2, Check, ChevronsUpDown, PlaneTakeoff, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { findPlace, loadAirports, searchPlaces, type AirportRow, type PlaceOption } from '@/lib/airports'

interface AirportAutocompleteProps {
  /** IATA airport code, or a city code such as NYC for all New York airports. */
  value: string
  onChange: (code: string) => void
  placeholder?: string
  className?: string
  id?: string
}

// The airport list (~4,000 rows) loads the first time any field opens.
let airportsPromise: Promise<AirportRow[]> | null = null
function useAirports(enabled: boolean): AirportRow[] | null {
  const [airports, setAirports] = React.useState<AirportRow[] | null>(null)
  React.useEffect(() => {
    if (!enabled || airports) return
    airportsPromise ??= loadAirports()
    let cancelled = false
    airportsPromise.then((rows) => { if (!cancelled) setAirports(rows) }).catch(() => { airportsPromise = null })
    return () => { cancelled = true }
  }, [enabled, airports])
  return airports
}

export function AirportAutocomplete({ value, onChange, placeholder = 'City or airport', className, id }: AirportAutocompleteProps) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const airports = useAirports(open || Boolean(value))

  const selected = React.useMemo(() => (value && airports ? findPlace(value, airports) : null), [value, airports])
  const options = React.useMemo(() => (airports ? searchPlaces(query, airports) : []), [query, airports])

  const choose = (option: PlaceOption) => {
    onChange(option.code)
    setQuery('')
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            'h-auto w-full justify-between border-pm-border bg-pm-surface px-4 py-3 text-left font-medium text-pm-ink-900 transition-all hover:bg-pm-surface-soft',
            !value && 'text-pm-ink-500',
            className,
          )}
        >
          <div className="flex w-full items-center gap-3 truncate text-left">
            {value ? (
              <>
                <span className="w-10 shrink-0 font-bold text-pm-accent">{value.toUpperCase()}</span>
                <span className="w-full truncate">{selected?.title ?? value.toUpperCase()}</span>
              </>
            ) : (
              <>
                <Search className="h-4 w-4 shrink-0 opacity-50" />
                <span>{placeholder}</span>
              </>
            )}
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(24rem,calc(100vw-2rem))] min-w-[var(--radix-popover-trigger-width)] rounded-xl border border-pm-border bg-pm-surface p-0 shadow-xl" sideOffset={8}>
        <Command shouldFilter={false}>
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="City, airport or code (e.g. Mumbai, NYC, LHR)"
            className="h-12 border-none ring-0 focus:ring-0"
          />
          <CommandList className="max-h-[320px] overflow-y-auto p-1">
            {!airports ? (
              <p className="py-6 text-center text-sm text-pm-ink-500">Loading airports…</p>
            ) : query.trim() === '' ? (
              <p className="px-4 py-6 text-center text-sm text-pm-ink-500">Type a city, an airport or a code.</p>
            ) : (
              <CommandEmpty className="py-6 text-center text-sm">
                <p className="mb-1 font-medium text-pm-ink-900">No airports found.</p>
                <p className="text-xs text-pm-ink-500">Try a city name or a 3-letter code, such as &quot;Delhi&quot; or &quot;LHR&quot;.</p>
              </CommandEmpty>
            )}
            {options.length > 0 && (
              <CommandGroup>
                {options.map((option) => {
                  const Icon = option.kind === 'city' ? Building2 : PlaneTakeoff
                  const isSelected = value.toUpperCase() === option.code
                  return (
                    <CommandItem
                      key={`${option.kind}-${option.code}`}
                      value={`${option.kind}-${option.code}`}
                      onSelect={() => choose(option)}
                      className={cn(
                        'flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 aria-selected:bg-pm-surface-soft aria-selected:text-pm-ink-900',
                        isSelected && 'bg-pm-accent-soft text-pm-accent',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0 text-pm-ink-500" aria-hidden />
                      <span className="w-10 shrink-0 font-bold">{option.code}</span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-[15px] font-semibold leading-tight">{option.title}</span>
                        <span className="truncate text-xs text-pm-ink-500">{option.subtitle}</span>
                      </span>
                      {isSelected && <Check className="ml-auto h-4 w-4 shrink-0 text-pm-accent" />}
                    </CommandItem>
                  )
                })}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
