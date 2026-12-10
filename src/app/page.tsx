import { redirect } from 'next/navigation'

/** The US edition is hidden for now, so the root goes to India (middleware does the same earlier). */
export default function RootPage() {
  redirect('/in')
}
