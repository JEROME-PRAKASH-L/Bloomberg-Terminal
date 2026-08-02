import type { Metadata } from 'next';
import { LegalPage } from '@/components/layout/LegalPage';
import { DISCLAIMER_TEXT } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How FinSphere Pro collects, stores and protects your data.',
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="2 August 2026"
      intro="This policy explains what data FinSphere Pro collects, where it is stored, who can access it and what control you have over it. We have written it to be read rather than skimmed past."
      sections={[
        {
          heading: 'Summary',
          paragraphs: [
            'FinSphere Pro operates in one of two modes. In Demo Mode — the default, and what you get without configuring a backend — all of your data is stored in your own browser and never transmitted to any server. In Connected Mode, data is stored in a Supabase Postgres database protected by row-level security policies.',
            'We do not sell personal data. We do not use third-party advertising trackers. Market data on this platform is simulated, so nothing you view reveals a real trading interest to anybody.',
          ],
        },
        {
          heading: 'Data we collect',
          paragraphs: ['The categories of data the platform handles depend on how you use it:'],
          list: [
            'Account data: your name, email address, chosen role and profile preferences, when you register.',
            'Workspace data: watchlists, portfolios and their transaction ledgers, alerts, saved screens, saved articles, generated report configurations and dashboard layouts.',
            'Assistant data: conversations with FinSphere AI, retained so your history persists between sessions.',
            'Preference data: theme, language, display currency, number format, notification settings and refresh interval.',
            'Technical data: in Connected Mode, standard server logs including IP address and user agent, retained for security and abuse prevention.',
          ],
        },
        {
          heading: 'Demo Mode storage',
          paragraphs: [
            'When Supabase credentials are not configured, the platform runs entirely in your browser. Watchlists, portfolios, alerts, conversations and preferences persist to localStorage under keys prefixed with "finsphere.". No network request carries this data anywhere.',
            'Clearing your browser storage removes it permanently. You can export a complete JSON archive of your workspace at any time from Settings → Data.',
          ],
        },
        {
          heading: 'Connected Mode storage',
          paragraphs: [
            'When Supabase is configured, your data is stored in Postgres. Every table carrying user data has row-level security enabled with policies that restrict reads and writes to rows whose user identifier matches the authenticated session. This is enforced by the database itself, not by application code, so a bug in the application cannot expose another user\'s records.',
            'Authentication is handled by Supabase Auth. Passwords are hashed using industry-standard algorithms and are never visible to the application or to us.',
          ],
        },
        {
          heading: 'How we use your data',
          list: [
            'To provide the service: rendering your watchlists, valuing your portfolio, evaluating your alerts and answering your assistant queries.',
            'To maintain your session and apply your preferences across devices in Connected Mode.',
            'To protect the platform against abuse, including rate limiting and detecting anomalous access patterns.',
            'To respond to support enquiries you submit through the contact form.',
          ],
        },
        {
          heading: 'Third parties',
          paragraphs: [
            'In Connected Mode, Supabase acts as our data processor for authentication and database hosting. If you sign in with Google, Google receives the fact that you authenticated with our application; we receive your email address, name and profile picture from them.',
            'When deployed on Vercel, standard hosting logs are processed by Vercel. We do not run advertising or cross-site tracking scripts of any kind.',
          ],
        },
        {
          heading: 'Data retention',
          paragraphs: [
            'Workspace data is retained for as long as your account exists. Deleting your account from Settings → Security removes your profile and associated records. In Demo Mode, deletion is immediate and irreversible because the data only ever existed on your device.',
            'Server logs in Connected Mode are retained for 30 days and then discarded.',
          ],
        },
        {
          heading: 'Your rights',
          paragraphs: ['Depending on where you live, you may have some or all of the following rights. We honour them regardless of jurisdiction:'],
          list: [
            'Access: export a complete archive of your data at any time from Settings → Data.',
            'Rectification: edit your profile and workspace data directly in the application.',
            'Erasure: delete your account and all associated data from Settings → Security.',
            'Portability: the export is machine-readable JSON, suitable for import elsewhere.',
            'Objection: contact us at privacy@finspherepro.io with any concern about how your data is handled.',
          ],
        },
        {
          heading: 'Cookies and local storage',
          paragraphs: [
            'In Demo Mode the platform uses localStorage only, for the purposes described above. No cookies are set.',
            'In Connected Mode, Supabase Auth sets a session cookie required to keep you signed in. It is strictly necessary for the service to function and is not used for tracking or analytics.',
          ],
        },
        {
          heading: 'Children',
          paragraphs: [
            'This platform is not directed at children under 16 and we do not knowingly collect their data. If you believe a child has provided us with personal data, contact us and we will delete it.',
          ],
        },
        {
          heading: 'Changes to this policy',
          paragraphs: [
            'We will update the "last updated" date at the top of this page whenever this policy changes. Material changes will be surfaced in the application before they take effect.',
          ],
        },
        {
          heading: 'Contact',
          paragraphs: [
            'For any question about this policy or about how your data is handled, write to privacy@finspherepro.io or use the contact form. We aim to respond within one business day.',
          ],
        },
      ]}
      footer={
        <p className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-4 text-[11px] leading-relaxed text-[var(--text-tertiary)]">
          {DISCLAIMER_TEXT}
        </p>
      }
    />
  );
}
