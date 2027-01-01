// What Americans hold that no downloaded file covers. Plain data.

import type { OwnKind } from '../own'

export const US_OWN_KINDS: { id: OwnKind; name: string }[] = [
  { id: '401k', name: '401(k) or 403(b)' },
  { id: 'ira', name: 'IRA' },
  { id: 'hsa', name: 'HSA' },
  { id: '529', name: '529 plan' },
  { id: 'savings', name: 'Savings account' },
  { id: 'cd', name: 'CD' },
  { id: 'home', name: 'Home' },
  { id: 'gold', name: 'Gold' },
  { id: 'other', name: 'Something else' },
  { id: 'mortgage', name: 'Mortgage' },
  { id: 'loan', name: 'Other loan' },
]
