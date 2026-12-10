import type { Metadata } from 'next'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import { CONTACT_EMAIL } from '@/config/site'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: 'Terms',
  description: 'The terms for reading PointsMax: free information, checked against sources on the dates shown, not financial advice.',
  alternates: { canonical: '/terms' },
}

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      updated="2026-12-10"
      intro="PointsMax is a free, independent guide to where Indian credit card points can be transferred. By reading it you agree to the terms below."
    >
      <LegalSection title="Information, not advice">
        <p>
          Everything here is general information. It is not financial, tax or legal advice, and it does not know your own situation.
          Decisions about your cards and points are yours.
        </p>
      </LegalSection>

      <LegalSection title="Check with your bank before you transfer">
        <p>
          We check every transfer against the source named next to it, on the date shown. Banks, airlines and hotel programmes change
          their terms, sometimes without notice, so a rate or rule may have changed since we looked. Points transfers usually cannot be
          reversed. Before you move points, confirm the current terms with your bank. We are not responsible for losses that come from
          relying on information here.
        </p>
      </LegalSection>

      <LegalSection title="Independent">
        <p>
          No bank, card issuer, airline or hotel pays us. There are no affiliate links and no sponsored placements. We are not
          affiliated with any of them; card and programme names belong to their owners and are used only to describe them.
        </p>
      </LegalSection>

      <LegalSection title="Other websites">
        <p>
          We link to bank pages and other sources so you can check them yourself. We don&apos;t control those sites and are not
          responsible for what they say.
        </p>
      </LegalSection>

      <LegalSection title="Our content">
        <p>
          You are welcome to read, share and link to any page. Please don&apos;t copy the site wholesale. Photographs are used under
          their own licences, credited in the footer.
        </p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>
          We may update these terms; the date at the top shows the latest version. Questions: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
