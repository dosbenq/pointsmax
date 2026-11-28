'use client'

import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import { Plus } from 'lucide-react'
import type { LabProgram } from '../_kit/types'
import { formatNumber, inkOn, programColor, type Region } from './format'
import { useRef } from 'react'
import { useElementWidth, useMediaQuery } from './hooks'

export type WalletItem = { program_id: string; amount: number }

function Card({ program, amount, region, index, total, fan, onEdit }: { program: LabProgram; amount: number; region: Region; index: number; total: number; fan: boolean; onEdit: () => void }) {
  const reduce = useReducedMotion()
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const rotateX = useSpring(rx, { stiffness: 220, damping: 18 })
  const rotateY = useSpring(ry, { stiffness: 220, damping: 18 })
  const color = programColor(program.color_hex)
  const ink = inkOn(color)
  const angle = fan && total > 1 ? (index - (total - 1) / 2) * Math.min(5, 14 / total) : 0
  const unit = program.kind === 'airline' ? 'mi' : 'pts'

  return (
    <motion.button
      type="button"
      layout={!reduce}
      className="f-card"
      data-ink={ink === '#ffffff' ? 'light' : 'dark'}
      style={{ ['--card' as string]: color, ['--card-ink' as string]: ink, rotateX, rotateY, zIndex: index + 1 }}
      initial={reduce ? false : { opacity: 0, y: 40, rotate: angle - 8, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, rotate: angle, scale: 1 }}
      exit={reduce ? undefined : { opacity: 0, y: 30, scale: 0.85, transition: { duration: 0.2 } }}
      whileHover={reduce ? undefined : { y: -16, rotate: 0, scale: 1.04, zIndex: 50 }}
      whileTap={reduce ? undefined : { scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22, delay: reduce ? 0 : index * 0.05 }}
      onPointerMove={(event) => {
        if (reduce || event.pointerType !== 'mouse') return
        const rect = event.currentTarget.getBoundingClientRect()
        ry.set(((event.clientX - rect.left) / rect.width - 0.5) * 16)
        rx.set(-((event.clientY - rect.top) / rect.height - 0.5) * 14)
      }}
      onPointerLeave={() => {
        rx.set(0)
        ry.set(0)
      }}
      onClick={onEdit}
      aria-label={`${program.name}: ${formatNumber(amount, region)} ${program.kind === 'airline' ? 'miles' : 'points'}. Edit`}
    >
      <span className="f-card-inner">
        <span className="f-card-top">
          <span className="f-card-name">{program.short_name}</span>
          <span className="f-card-kind">{program.kind === 'airline' ? 'Airline miles' : 'Card points'}</span>
        </span>
        <span className="f-card-chip" aria-hidden />
        <span className="f-card-foot">
          <span className="f-card-balance">
            {formatNumber(amount, region)}
            <span className="f-card-unit">{unit}</span>
          </span>
          <span className="f-card-edit">Edit</span>
        </span>
      </span>
    </motion.button>
  )
}

export function WalletCards({ items, programs, region, onAdd, onEdit }: { items: WalletItem[]; programs: Map<string, LabProgram>; region: Region; onAdd: () => void; onEdit: (programId: string) => void }) {
  const fan = useMediaQuery('(min-width: 1024px)')
  const reduce = useReducedMotion()
  const shown = items.filter((item) => programs.has(item.program_id))
  const total = shown.reduce((sum, item) => sum + item.amount, 0)
  const rowRef = useRef<HTMLDivElement>(null)
  const rowWidth = useElementWidth(rowRef)
  // Desktop: one fanned row. Cards overlap just enough for everything (plus "Add") to fit.
  const CARD_W = 248
  const count = shown.length + 1
  const overlap = fan && count > 1 && rowWidth > 0 ? Math.min(14, (rowWidth - 24 - CARD_W) / (count - 1) - CARD_W) : 14

  return (
    <section className="f-wallet" aria-label="Your wallet">
      <p className="f-section-label">
        <span>Your wallet</span>
        {shown.length > 0 && <b>{formatNumber(total, region)}</b>}
      </p>
      <div className="f-cards" ref={rowRef} style={{ ['--f-overlap' as string]: `${Math.round(overlap)}px` }}>
        <AnimatePresence initial={false} mode="popLayout">
          {shown.map((item, index) => (
            <Card
              key={item.program_id}
              program={programs.get(item.program_id)!}
              amount={item.amount}
              region={region}
              index={index}
              total={shown.length + 1}
              fan={fan}
              onEdit={() => onEdit(item.program_id)}
            />
          ))}
          <motion.button
            key="add"
            type="button"
            layout={!reduce}
            className="f-card f-card-ghost"
            onClick={onAdd}
            whileHover={reduce ? undefined : { y: -10, scale: 1.02 }}
            whileTap={reduce ? undefined : { scale: 0.97 }}
            style={{ rotate: fan ? Math.min(5, 14 / (shown.length + 1)) * (shown.length / 2) : 0, zIndex: shown.length + 2 }}
          >
            <span className="f-card-inner">
              <span className="f-plus" aria-hidden><Plus size={22} strokeWidth={2.5} /></span>
              <strong>{shown.length === 0 ? 'Add your first points' : 'Add points'}</strong>
              <small>{shown.length === 0 ? 'Card points or airline miles' : 'Another card or airline'}</small>
            </span>
          </motion.button>
        </AnimatePresence>
      </div>
    </section>
  )
}
