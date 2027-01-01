import type { Metadata } from 'next'
import { LegalPage, LegalSection } from '@/components/LegalPage'
import { GOOGLE_PERMISSIONS_URL, GOOGLE_USER_DATA_POLICY_URL } from '@/config/google'
import { MICROSOFT_PERMISSIONS_URL } from '@/config/microsoft'
import { CONTACT_EMAIL } from '@/config/site'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What PointsMax keeps and collects: your wallet and your statements stay in your browser; anonymous analytics from PostHog and error reports from Sentry. No accounts, no payments.',
  alternates: { canonical: '/privacy' },
}

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      updated="2026-12-31"
      intro="PointsMax has no accounts and nothing to buy, so we never ask for your name, email address or card details. Your wallet and your bank statements stay in your browser. Two services help us run the site, and this page says what each one sees."
    >
      <LegalSection title="Your wallet">
        <p>
          The cards and points you add are saved in your browser&apos;s local storage, on this device only. They are never sent to us.
          If you copy a share link, the cards and points are written into the link itself; whoever you send it to can see them, and
          so can any service the link passes through.
        </p>
      </LegalSection>

      <LegalSection title="Your money page and your email">
        <p>
          The money pages read bank, card and holdings statements inside your browser. We have no server that receives them, so we never see your
          emails, your statements, your passwords or your payments.
        </p>
        <ul>
          <li>
            If you connect Gmail, Google asks whether PointsMax may read your email. Your browser then searches the last 13 months
            (five years for NSDL and CDSL) for statement PDFs from the senders listed on that page, and downloads those from Google. It cannot send, change or delete
            an email. The access is held in memory, is never saved, and ends within an hour.
          </li>
          <li>
            If you connect Outlook, Microsoft asks the same, for personal accounts such as Outlook.com and Hotmail. Your browser goes through
            the list of emails that have a file attached (who sent each one, its subject and its day) from the last five years, opens only those from the same senders
            and for the same periods, and downloads the statement PDFs from Microsoft. It cannot send, change or delete an email. The access is held
            in memory, is never saved, and ends after about an hour.
          </li>
          <li>The details you type to unlock a file (such as your date of birth) are used in the page and forgotten when you leave it.</li>
          <li>
            What is saved, in your browser&apos;s local storage on this device only: each payment&apos;s date, amount, balance and the
            bank&apos;s description of it, the last four digits of each account, what you held in each month, trades from files you add, anything
            you type in (such as EPF or a goal), and your own choices.
            Anyone who can use this browser can open the page and see it.
          </li>
          <li>A backup you save is a file on your device, locked with a password only you know.</li>
          <li>&quot;Remove everything&quot; on the page deletes all of it. You can also take back access in your <a href={GOOGLE_PERMISSIONS_URL}>Google account</a> or your <a href={MICROSOFT_PERMISSIONS_URL}>Microsoft account</a>.</li>
        </ul>
        <p>
          PointsMax&apos;s use of information received from Google APIs follows
          the <a href={GOOGLE_USER_DATA_POLICY_URL}>Google API Services User Data Policy</a>, including the Limited Use requirements.
          Analytics records that the page was opened and for how long, never what you click, type or see on it. Error reports carry no clicks from it.
        </p>
      </LegalSection>

      <LegalSection title="Analytics: PostHog">
        <p>
          We use PostHog to learn which pages people read and what they click, so we know what to improve. When you visit, PostHog
          records:
        </p>
        <ul>
          <li>the pages you view, how long you stay and the links and buttons you click;</li>
          <li>the site that sent you here, if any;</li>
          <li>your browser, device type and screen size;</li>
          <li>your approximate location (country and city), which PostHog works out from your IP address.</li>
        </ul>
        <p>
          PostHog keeps a random identifier in a cookie and in your browser&apos;s local storage so that repeat visits count as one
          visitor. It is not linked to your name or email, because we never have them. Session recording is switched off: we do
          not record your screen. Analytics requests go through our own domain and on to PostHog&apos;s servers in the United States.
        </p>
      </LegalSection>

      <LegalSection title="Error reports: Sentry">
        <p>
          If a page breaks, Sentry sends us a report so we can fix it. A report holds the error message, the page address, your
          browser and operating system, and the clicks, page changes and network requests just before the error. We send nothing else:
          no page timings and no session recordings. We have not turned on Sentry&apos;s option to send personal data such as IP addresses.
        </p>
      </LegalSection>

      <LegalSection title="Hosting">
        <p>
          The site is hosted on Vercel. Like any web host, Vercel keeps short-lived request logs (IP address, browser and the page
          asked for) to run and protect the service.
        </p>
      </LegalSection>

      <LegalSection title="What we don’t do">
        <ul>
          <li>We don&apos;t sell or share data with banks, card issuers, airlines or hotels.</li>
          <li>We don&apos;t show ads, use affiliate links or run sponsored placements.</li>
          <li>We don&apos;t build profiles of individual readers.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Your choices">
        <p>
          The site works the same with cookies blocked or with a tracker blocker turned on. To ask a question about your data or ask
          us to delete analytics linked to your browser&apos;s identifier, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>If we change what we collect, we will update this page and the date at the top.</p>
      </LegalSection>
    </LegalPage>
  )
}
