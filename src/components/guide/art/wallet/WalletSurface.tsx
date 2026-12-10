'use client'

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { walletLayouts, type Rect, type SlotGeometry } from './geometry'
import { sceneParts, walletMaterials, WALLET_MATERIAL_IDS, type ScenePart, type WalletMaterialId } from './materials'
import './wallet.css'

export interface WalletSlot {
  /** 0-based index of the card. */
  index: number
  /** Geometry at each breakpoint (percent of the scene). */
  wide: SlotGeometry
  narrow: SlotGeometry
}

export interface WalletSurfaceProps {
  /** Which material to show. Changing it cross-fades the scene; the cards stay put. */
  material: WalletMaterialId
  /** How many cards (0 to 8). 0 draws the empty wallet: a row of debossed ghost slots. */
  count: number
  /**
   * Renders the card for each slot. The returned node fills the slot box (a card-shaped box, ISO
   * ratio, same size for every card); its lower quarter is tucked behind the row's lip.
   */
  children?: (slot: WalletSlot) => ReactNode
  /**
   * Optional name per card, shown as a tab above the card on hover and on keyboard focus inside
   * the slot. The scene keeps room above the top row, so the tab is never clipped.
   */
  names?: string[]
  /** Accessible name for the group. Default 'Wallet'. */
  label?: string
  /** Disable the material cross-fade. Reduced motion disables it too. */
  instant?: boolean
  /**
   * Fix the wallet's aspect ratio (width / height), e.g. 1200 / 630 for a share image. The scene
   * keeps its own proportions, centred, and the backdrop fills the rest. Default: fit the rows.
   */
  frame?: number
  className?: string
  style?: CSSProperties
}

type Phase = 'idle' | 'in' | 'out'
const FADE_MS = 420

/** CSS variables that place an element at both breakpoints (see .pma-wb in wallet.css). */
export function placeVars(wide: Rect | null, narrow: Rect | null, extra?: { rot?: { wide: number; narrow: number }; z?: { wide: number; narrow: number } }): CSSProperties {
  const v: Record<string, string | number> = {}
  const set = (p: 'w' | 'n', r: Rect | null) => {
    if (!r) {
      v[`--${p}d`] = 'none'
      return
    }
    v[`--${p}x`] = `${r.x}%`
    v[`--${p}y`] = `${r.y}%`
    v[`--${p}w`] = `${r.w}%`
    v[`--${p}h`] = `${r.h}%`
  }
  set('w', wide)
  set('n', narrow)
  if (extra?.rot) {
    v['--wr'] = `${extra.rot.wide}deg`
    v['--nr'] = `${extra.rot.narrow}deg`
  }
  if (extra?.z) {
    v['--wz'] = extra.z.wide
    v['--nz'] = extra.z.narrow
  }
  return v as CSSProperties
}

function Part({ m, p, phase }: { m: WalletMaterialId; p: ScenePart; phase: Phase }) {
  return <div aria-hidden className={`pma-wb pma-wpart pma-wpart--${p.part}`} data-m={m} data-phase={phase} style={placeVars(p.wide, p.narrow, { z: p.z })} />
}

/**
 * The physical wallet that holds a person's cards, in one of five materials. Built like a shelf:
 * a baked backdrop per material carries the light; CSS draws the object (an organiser panel, a
 * tray) and a lip across each row (a stitched pocket edge, a wood ledge, a brass rail) that tucks
 * the lower quarter of every card; each card gets a tinted cast shadow and a contact shadow. You
 * draw the cards through `children`. Responsive by container query: up to 4 per row from 560px of
 * its own width, 2 per row below.
 */
export function WalletSurface({ material, count, children, names, label = 'Wallet', instant, frame, className, style }: WalletSurfaceProps) {
  const [layers, setLayers] = useState<{ id: WalletMaterialId; phase: Phase }[]>([{ id: material, phase: 'idle' }])
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const current = layers[layers.length - 1].id

  // Cross-fade when the material changes: the new scene fades in over the old, then the old goes.
  // This is React's "adjust state while rendering" pattern, so the new layer paints at once.
  if (material !== current) {
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    setLayers(instant || reduce ? [{ id: material, phase: 'idle' }] : [{ id: current, phase: 'out' }, { id: material, phase: 'in' }])
  }
  useEffect(() => {
    if (!layers.some((l) => l.phase !== 'idle')) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setLayers((ls) => [{ id: ls[ls.length - 1].id, phase: 'idle' }]), FADE_MS + 160)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [layers])

  const n = Math.max(0, Math.min(8, count))
  const layouts = useMemo(() => walletLayouts(n), [n])
  const parts = useMemo(() => Object.fromEntries(WALLET_MATERIAL_IDS.map((id) => [id, sceneParts(id, n)])) as Record<WalletMaterialId, ScenePart[]>, [n])
  const aspect = useMemo(() => {
    const w = n === 0 ? walletLayouts(4).wide.aspect : layouts.wide.aspect
    const nn = n === 0 ? walletLayouts(2).narrow.aspect : layouts.narrow.aspect
    return { '--pma-arw': w, '--pma-arn': nn, ...(frame ? { '--pma-frame': frame } : {}) } as CSSProperties
  }, [n, layouts, frame])

  return (
    <div className={['pma-wallet', className].filter(Boolean).join(' ')} data-m={material} data-count={n} role="group" aria-label={label} style={{ ...aspect, ...style }}>
      <div className="pma-wallet__stage">
        {layers.map((l) => (
          <div key={`g-${l.id}`} aria-hidden className="pma-wground" data-m={l.id} data-phase={l.phase} />
        ))}
        <div className="pma-wallet__scene">
        {layers.flatMap((l) => parts[l.id].map((p) => <Part key={`${l.id}-${p.key}`} m={l.id} p={p} phase={l.phase} />))}
        {layouts.wide.slots.map((wide, i) => {
          const narrow = layouts.narrow.slots[i]
          const slot: WalletSlot = { index: i, wide, narrow }
          return (
            <div key={`s-${i}`} className="pma-wb pma-wslot" data-i={i} style={placeVars(wide, narrow, { rot: { wide: wide.rot, narrow: narrow.rot }, z: { wide: wide.z, narrow: narrow.z } })}>
              <span aria-hidden className="pma-wslot__shadow" />
              <div className="pma-wslot__card">{children?.(slot)}</div>
            </div>
          )
        })}
        {names
          ? layouts.wide.slots.map((wide, i) =>
              names[i] ? (
                <div key={`t-${i}`} aria-hidden className="pma-wb pma-wtab" data-i={i} style={placeVars(wide, layouts.narrow.slots[i])}>
                  <span>{names[i]}</span>
                </div>
              ) : null,
            )
          : null}
        </div>
      </div>
    </div>
  )
}

export interface WalletSwatchProps {
  material: WalletMaterialId
  /** Size in px. Default 28. */
  size?: number
  className?: string
}

/** A small round sample of a material, for the material switcher. Decorative. */
export function WalletSwatch({ material, size = 28, className }: WalletSwatchProps) {
  return <span aria-hidden className={['pma-wswatch', className].filter(Boolean).join(' ')} data-m={material} style={{ width: size, height: size }} />
}

export interface WalletMaterialSwitchProps {
  value: WalletMaterialId
  onChange: (id: WalletMaterialId) => void
  /** Surface the switcher sits on. Default 'paper'. */
  tone?: 'paper' | 'night'
  className?: string
}

/**
 * A ready-made material switcher: a radio group of swatch chips. Arrow keys move between
 * materials (native radio behaviour); the selected chip is marked by more than colour.
 */
export function WalletMaterialSwitch({ value, onChange, tone = 'paper', className }: WalletMaterialSwitchProps) {
  const name = `pma-wmat-${useId()}`
  return (
    <fieldset className={['pma-wswitch', className].filter(Boolean).join(' ')} data-tone={tone}>
      <legend className="pma-wswitch__legend">Wallet material</legend>
      {WALLET_MATERIAL_IDS.map((id) => (
        <label key={id} className="pma-wswitch__chip" title={walletMaterials[id].description}>
          <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} />
          <WalletSwatch material={id} size={22} />
          <span>{walletMaterials[id].name}</span>
        </label>
      ))}
    </fieldset>
  )
}
