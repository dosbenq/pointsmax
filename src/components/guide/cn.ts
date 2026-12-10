import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// tailwind-merge does not know the guide's custom font sizes (text-g-h1 and
// friends) and would treat them as colours, dropping the size whenever a
// colour class is merged in. Register them as font sizes.
const merge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['g-display', 'g-h1', 'g-h2', 'g-h3', 'g-figure', 'g-lead', 'g-body', 'g-small', 'g-eyebrow', 'num-hero', 'num-xl', 'num-lg', 'num-md', 'num-sm', 'label'] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return merge(clsx(inputs))
}
