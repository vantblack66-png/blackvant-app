import React, { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useSeo } from '../hooks/useSeo';

type Kind = 'privacy' | 'terms';

interface Section {
  heading: string;
  body: string[];
}

interface Doc {
  title: string;
  updated: string;
  intro: string;
  sections: Section[];
}

const CONTACT = 'support@blackvant.space';

const DOCS: Record<Kind, Doc> = {
  privacy: {
      title: 'Privacy Policy',
      updated: 'Last updated: 19 October 2026',
      intro:
        'BlackVant ("we", "us") provides a market analysis dashboard for gold, silver and crypto. This policy explains what we collect, why, and the choices you have.',
      sections: [
        {
          heading: '1. Information we collect',
          body: [
            'Account data: your email address, password (stored only as a hash by our authentication provider — we never see it), and the date you signed up.',
            'Usage data: referral codes, credit balances, AI chat messages you send, and alerts you configure.',
            'Technical data: IP address, browser type, device type and pages visited, collected by our hosting and analytics provider for security and performance.',
            'Payment data: if you buy credits, our payment processor handles the transaction. We receive only the status, amount and reference of the payment — never card or wallet keys.',
          ],
        },
        {
          heading: '2. How we use it',
          body: [
            'To create and secure your account, deliver the dashboard, AI analysis and alerts, process credit purchases, prevent abuse, and respond to support requests.',
            'We do not sell your personal data, and we do not use your messages to train third-party models beyond what is needed to answer your request.',
          ],
        },
        {
          heading: '3. Service providers',
          body: [
            'Supabase (authentication and database), Cloudflare (hosting, security, analytics), the payment processor (crypto payments), and an AI inference provider (processing chat prompts). Market data comes from public exchanges and is not linked to your identity.',
            'Each provider processes data only as needed to deliver its part of the service.',
          ],
        },
        {
          heading: '4. Cookies and local storage',
          body: [
            'We store a session token so you stay signed in, your language choice, and an invite code if you arrived through a referral link. We do not use advertising cookies.',
          ],
        },
        {
          heading: '5. Retention and your rights',
          body: [
            'Account data is kept while your account is active. You may request access, correction, export or deletion of your data at any time by emailing us.',
            'Deleting your account removes your profile and chat history; payment records may be retained where required by law.',
          ],
        },
        {
          heading: '6. Security and age limit',
          body: [
            'Data is transmitted over HTTPS and access is restricted by row-level security rules. No system is perfectly secure, but we take these measures seriously.',
            'The service is intended for adults aged 18 and over.',
          ],
        },
        {
          heading: '7. Contact',
          body: [`Questions about this policy: ${CONTACT}.`],
        },
      ],
  },
  terms: {
      title: 'Terms of Service',
      updated: 'Last updated: 19 October 2026',
      intro:
        'By creating a BlackVant account you agree to these terms. If you do not agree, please do not use the service.',
      sections: [
        {
          heading: '1. What BlackVant is',
          body: [
            'BlackVant is an analysis and information tool. It shows market data, technical indicators, pattern alerts and AI-generated commentary.',
            'BlackVant is not a broker, exchange, fund manager or financial adviser. Nothing in the app is financial, investment or tax advice, and no output should be treated as a recommendation to buy or sell any asset.',
          ],
        },
        {
          heading: '2. Eligibility and your account',
          body: [
            'You must be 18 or older and able to enter a binding agreement. Keep your password private; you are responsible for activity under your account.',
            'Provide accurate information and do not create accounts to abuse free credits, referrals or automated systems.',
          ],
        },
        {
          heading: '3. Data, delays and accuracy',
          body: [
            'Market data is sourced from public third-party feeds and may be delayed, incomplete or temporarily unavailable. Indicators are calculated from that data and can be wrong.',
            'You are solely responsible for your trading decisions and their outcomes.',
          ],
        },
        {
          heading: '4. Credits and payments',
          body: [
            'Free credits and paid credits are a licence to use AI features inside BlackVant. They have no cash value, are non-transferable, and are consumed when you use the service.',
            'Crypto payments are final. Refunds are given only where required by law or where we fail to deliver the purchased credits.',
          ],
        },
        {
          heading: '5. Acceptable use',
          body: [
            'Do not scrape, resell or redistribute the service or its data, attempt to bypass credit limits or authentication, or use the service for unlawful activity.',
            'We may suspend or terminate accounts that break these rules.',
          ],
        },
        {
          heading: '6. Availability and changes',
          body: [
            'The service is provided “as is” and may change, pause or stop, including features marked beta or early access. We aim for high availability but do not guarantee uninterrupted service.',
            'We may update these terms; material changes will be announced in the app. Continued use means you accept the updated terms.',
          ],
        },
        {
          heading: '7. Liability',
          body: [
            'To the maximum extent permitted by law, BlackVant is not liable for trading losses, lost profits, or indirect damages arising from use of the service. Our total liability is limited to the amount you paid us in the previous three months.',
          ],
        },
        {
          heading: '8. Contact',
          body: [`Questions about these terms: ${CONTACT}.`],
        },
      ],
  },
};

interface LegalPageProps {
  kind: Kind;
}

export const LegalPage: React.FC<LegalPageProps> = ({ kind }) => {
  const { t } = useLangStore();
  const doc = DOCS[kind];

  useSeo({
    title: `BlackVant — ${doc.title}`,
    description:
      kind === 'privacy'
        ? 'How BlackVant collects, uses and protects your account data.'
        : 'The terms that apply when you use the BlackVant market analysis dashboard.',
    path: kind === 'privacy' ? '/privacy' : '/terms',
  });

  // Dokumen undang-undang sentiasa bermula di atas
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [kind]);

  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        <a
          href="/"
          className="inline-flex items-center gap-2 text-xs text-text-secondary transition-colors hover:text-text-primary"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          {t('notFound.cta')}
        </a>

        <h1 className="mt-6 font-display text-3xl text-text-primary sm:text-4xl">{doc.title}</h1>
        <p className="mt-2 text-[11px] uppercase tracking-wider text-text-tertiary">{doc.updated}</p>
        <p className="mt-6 text-sm leading-relaxed text-text-secondary">{doc.intro}</p>

        <div className="mt-10 space-y-8">
          {doc.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-base font-semibold text-text-primary">{section.heading}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph} className="mt-2 text-sm leading-relaxed text-text-secondary">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        <div className="mt-12 border-t border-white/5 pt-6 text-xs text-text-tertiary">
          <p className="text-[11px] leading-relaxed text-white/50">
            {t('landing.footer.independence')}
          </p>
          <p className="mt-4 leading-relaxed">{t('landing.footer.disclaimer')}</p>
        </div>
      </div>
    </div>
  );
};

export default LegalPage;
