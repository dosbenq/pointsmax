// View-transition names, usable from server and client components alike.
// See view-transitions.tsx for how shared-element transitions work.

export type TransitionKind = 'card' | 'programme' | 'pass' | 'hero'

/** The shared name for an element: vtName('card', 'axis-atlas') -> "card-axis-atlas". */
export function vtName(kind: TransitionKind, slug: string): string {
  return `${kind}-${slug.replace(/[^a-z0-9-]/gi, '-')}`
}

/** A style object that names an element for a transition. */
export function vtStyle(kind: TransitionKind, slug: string): { viewTransitionName: string } {
  return { viewTransitionName: vtName(kind, slug) }
}
