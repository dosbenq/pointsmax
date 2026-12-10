import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { WalletPrepaint } from '@/lib/guide/store/prepaint'
import { frameAspects, frameCss, walletViewScript } from './Prepaint'

describe('wallet prepaint', () => {
  it('reads the saved wallet under its real key (not a client reference)', () => {
    expect(walletViewScript()).toContain('"pm.wallet"')
    expect(renderToStaticMarkup(<WalletPrepaint />)).toContain('pm.wallet')
    expect(renderToStaticMarkup(<WalletPrepaint />)).not.toContain('getItem(undefined)')
  })

  it('sets the view and card count the page will show', () => {
    const run = (search: string, saved: string | null) => {
      const html = { dataset: {} as Record<string, string> }
      const fn = new Function('document', 'location', 'localStorage', walletViewScript())
      fn({ documentElement: html }, { search }, { getItem: () => saved })
      return html.dataset
    }
    expect(run('', null)).toEqual({ walletView: 'none' })
    expect(run('', JSON.stringify({ cards: [{ card: 'a' }, { card: 'b' }] }))).toEqual({ walletView: 'own', walletCards: '2' })
    expect(run('?w=1~a.100_b_c~m:marble-stand', null)).toEqual({ walletView: 'shared', walletCards: '3' })
  })

  it('gives every card count a frame a little taller than its scene', () => {
    const css = frameCss()
    for (let n = 0; n <= 8; n++) {
      expect(css).toContain(`.wl-frame[data-n='${n}']`)
      expect(css).toContain(`html[data-wallet-cards='${n}']`)
    }
    expect(frameAspects(8).narrow).toBeLessThan(frameAspects(2).narrow)
  })
})
