import type { CSSProperties } from 'react'
import * as P from './paths'
import { ICON_PATHS, type IconName } from './paths'

export interface IconProps {
  /** Size in px. Default 20. */
  size?: number
  /** Stroke width in grid units. Default 1.5 (keeps 1px+ lines down to 16px). */
  strokeWidth?: number
  /** Accessible name. Omit for decorative icons next to text (aria-hidden). */
  label?: string
  className?: string
  style?: CSSProperties
}

function render(markup: string, { size = 20, strokeWidth = 1.5, label, className, style }: IconProps) {
  return (
    <svg
      className={['pma-icon', className].filter(Boolean).join(' ')}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      style={style}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  )
}

/** Any icon by name. Pulls in the whole set (about 4 KB); import the named components to tree-shake. */
export function Icon({ name, ...props }: IconProps & { name: IconName }) {
  return render(ICON_PATHS[name], props)
}

const make = (name: IconName, markup: string) => {
  const C = (props: IconProps) => render(markup, props)
  C.displayName = `Icon(${name})`
  return C
}

export const IconCard = /* @__PURE__ */ make('card', P.pCard)
export const IconWallet = /* @__PURE__ */ make('wallet', P.pWallet)
export const IconPoints = /* @__PURE__ */ make('points', P.pPoints)
export const IconMiles = /* @__PURE__ */ make('miles', P.pMiles)
export const IconAirline = /* @__PURE__ */ make('airline', P.pAirline)
export const IconHotel = /* @__PURE__ */ make('hotel', P.pHotel)
export const IconTransfer = /* @__PURE__ */ make('transfer', P.pTransfer)
export const IconCap = /* @__PURE__ */ make('cap', P.pCap)
export const IconShared = /* @__PURE__ */ make('shared', P.pShared)
export const IconCalendar = /* @__PURE__ */ make('calendar', P.pCalendar)
export const IconChange = /* @__PURE__ */ make('change', P.pChange)
export const IconWarning = /* @__PURE__ */ make('warning', P.pWarning)
export const IconToday = /* @__PURE__ */ make('today', P.pToday)
export const IconFuture = /* @__PURE__ */ make('future', P.pFuture)
export const IconCompare = /* @__PURE__ */ make('compare', P.pCompare)
export const IconTarget = /* @__PURE__ */ make('target', P.pTarget)
export const IconRoute = /* @__PURE__ */ make('route', P.pRoute)
export const IconSearch = /* @__PURE__ */ make('search', P.pSearch)
export const IconFilter = /* @__PURE__ */ make('filter', P.pFilter)
export const IconSort = /* @__PURE__ */ make('sort', P.pSort)
export const IconAdd = /* @__PURE__ */ make('add', P.pAdd)
export const IconRemove = /* @__PURE__ */ make('remove', P.pRemove)
export const IconShare = /* @__PURE__ */ make('share', P.pShare)
export const IconLink = /* @__PURE__ */ make('link', P.pLink)
export const IconInfo = /* @__PURE__ */ make('info', P.pInfo)
export const IconCheck = /* @__PURE__ */ make('check', P.pCheck)
export const IconReported = /* @__PURE__ */ make('reported', P.pReported)
export const IconUnconfirmed = /* @__PURE__ */ make('unconfirmed', P.pUnconfirmed)
export const IconBank = /* @__PURE__ */ make('bank', P.pBank)
export const IconArrowRight = /* @__PURE__ */ make('arrow-right', P.pArrowRight)
export const IconArrowLeft = /* @__PURE__ */ make('arrow-left', P.pArrowLeft)
export const IconArrowUp = /* @__PURE__ */ make('arrow-up', P.pArrowUp)
export const IconArrowDown = /* @__PURE__ */ make('arrow-down', P.pArrowDown)
export const IconArrowUpRight = /* @__PURE__ */ make('arrow-up-right', P.pArrowUpRight)
export const IconChevronRight = /* @__PURE__ */ make('chevron-right', P.pChevronRight)
export const IconChevronDown = /* @__PURE__ */ make('chevron-down', P.pChevronDown)
export const IconMenu = /* @__PURE__ */ make('menu', P.pMenu)
export const IconClose = /* @__PURE__ */ make('close', P.pClose)

export { ICON_NAMES, type IconName } from './paths'
