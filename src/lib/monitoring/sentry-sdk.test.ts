import { describe, expect, it } from 'vitest'
import { keepBreadcrumb } from './sentry-sdk'

describe('what an error report may carry', () => {
  const click = { category: 'ui.click', message: 'button[aria-label="What Swiggy is"]' }

  it('keeps nothing from the money page', () => {
    expect(keepBreadcrumb(click, undefined, '/money')).toBeNull()
    expect(keepBreadcrumb(click, undefined, '/cards')).toBe(click)
  })

  it('keeps nothing about Gmail from anywhere', () => {
    expect(keepBreadcrumb({ category: 'fetch', data: { url: 'https://gmail.googleapis.com/gmail/v1/users/me/messages/1' } }, undefined, '/')).toBeNull()
  })
})
