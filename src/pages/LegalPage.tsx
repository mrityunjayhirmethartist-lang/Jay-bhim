import React from 'react';
import { useRouter } from '../context/RouterContext';
import { PublicHeader } from '../components/layout/PublicHeader';
import { PublicFooter } from '../components/layout/PublicFooter';
import { LEGAL_CONTACTS } from '../data/emailDirectory';

interface PolicySection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  text?: string;
}

interface PolicyDocument {
  title: string;
  updated: string;
  intro?: string[];
  sections: PolicySection[];
}

export const LegalPage: React.FC = () => {
  const { path, navigate } = useRouter();

  const getPolicyDetails = (): PolicyDocument => {
    switch (path) {
      case '/privacy':
        return {
          title: 'Privacy Policy',
          updated: 'December 13, 2026',
          intro: [
            'At Naadferry Music Distribution, accessible through our website, we respect the privacy of our visitors. This Privacy Policy explains what information may be collected, how it may be used, and what choices visitors may have.'
          ],
          sections: [
            {
              heading: '1. Information We Collect',
              paragraphs: [
                'We may collect information that visitors voluntarily provide, such as their email address or other details when contacting us.',
                'Certain technical information may also be collected automatically, including browser type, device information, IP address, pages visited, and general usage data.'
              ]
            },
            {
              heading: '2. How We Use Information',
              paragraphs: ['We may use collected information to:'],
              bullets: [
                'Respond to inquiries and messages.',
                'Maintain and improve our website.',
                'Understand website traffic and visitor behavior.',
                'Protect our website against spam, fraud, and misuse.',
                'Comply with applicable legal requirements.'
              ]
            },
            {
              heading: '3. Cookies',
              paragraphs: [
                'Our website or third-party services may use cookies and similar technologies to improve functionality, understand visitor activity, and provide relevant services.',
                'Visitors can manage cookies through their browser settings.'
              ]
            },
            {
              heading: '4. Google AdSense and Advertising',
              paragraphs: [
                'We may use third-party advertising services, including Google AdSense, to display advertisements.',
                'Third-party advertising providers may use cookies or similar technologies to serve advertisements based on visits to this and other websites, subject to their applicable policies and user choices.',
                "Visitors can learn more about Google's advertising practices and manage advertising settings through Google's advertising privacy resources."
              ]
            },
            {
              heading: '5. Third-Party Services',
              paragraphs: [
                'Our website may use third-party services for analytics, advertising, embedded media, or other website functionality.',
                'These services may collect information according to their own privacy policies. We encourage visitors to review the relevant third-party policies.'
              ]
            },
            {
              heading: '6. Data Security',
              paragraphs: [
                'We take reasonable steps to protect information. However, no internet transmission or electronic storage method can be guaranteed to be completely secure.'
              ]
            },
            {
              heading: "7. Children's Privacy",
              paragraphs: [
                'Our website is not intended to knowingly collect personal information from children in violation of applicable laws. If you believe a child has provided personal information improperly, contact us.'
              ]
            },
            {
              heading: '8. Your Privacy Choices',
              paragraphs: [
                'Depending on applicable law, you may have rights to request access, correction, or deletion of personal information.',
                'To submit a privacy-related request, contact us.'
              ]
            },
            {
              heading: '9. Changes to This Privacy Policy',
              paragraphs: [
                'We may update this Privacy Policy when necessary. Any changes will be published on this page with an updated revision date.'
              ]
            },
            {
              heading: '10. Contact Us',
              paragraphs: [
                'For privacy-related questions or requests, contact:',
                'Email: privacy@naadferry.online',
                'Website: Naadferry Music Distribution'
              ]
            }
          ]
        };
      case '/refund-policy':
        return {
          title: 'Refund Policy',
          updated: 'January 2026',
          sections: [
            {
              heading: '1. One-Time Releases',
              text: 'One-time submission fees (Single Track ₹20, EP/Album ₹50) are non-refundable once technical quality inspection has commenced or metadata has been dispatched to streaming platform endpoints. If a release is rejected by our desk prior to review completion and cannot be rectified, you are entitled to a full re-submission credit or refund.'
            },
            {
              heading: '2. Subscriptions',
              text: 'Recurring subscription plans (Starter, Growth, Unlimited) may be cancelled anytime through your dashboard. Charges already processed for the active billing cycle are non-refundable, and your quota remains usable until the period concludes.'
            }
          ]
        };
      case '/cancellation-policy':
        return {
          title: 'Subscription & Cancellation Policy',
          updated: 'January 2026',
          sections: [
            {
              heading: '1. Cancellation Procedure',
              text: 'You may cancel recurring monthly or annual subscriptions anytime from the "Subscription Plan" section in your Artist Dashboard. Cancellation stops future recurring billings immediately.'
            },
            {
              heading: '2. Catalog Preservation Post-Cancellation',
              text: 'Titles uploaded under an active subscription remain active through the end of the paid cycle. To maintain legacy releases permanently without an ongoing subscription, titles may be migrated to one-time maintenance status as specified in our distribution schedule.'
            }
          ]
        };
      case '/distribution-agreement':
        return {
          title: 'Music Distribution Agreement',
          updated: 'January 2026',
          sections: [
            {
              heading: '1. Grant of Non-Exclusive License',
              text: 'You grant Naadferry Music Distribution a non-exclusive, worldwide license to ingest, transcode, deliver, and authorize the public streaming and digital download of your submitted sound recordings and associated artwork across digital service providers.'
            },
            {
              heading: '2. 100% Artist Ownership Retention',
              text: 'You retain full and unrestricted ownership of all master copyrights, sound recordings, artwork, and underlying musical works. Naadferry Music Distribution claims zero ownership equity in your creative works.'
            },
            {
              heading: '3. Artist Representations & Warranties',
              text: 'You represent that you own 100% of the master rights, have secured written clearance for all samples, have properly accredited songwriters and lyricists, and that submitted recordings do not infringe third-party copyrights or trademark laws.'
            }
          ]
        };
      case '/terms':
      default:
        return {
          title: 'Terms and Conditions',
          updated: 'December 13, 2026',
          intro: [
            'Welcome to Naadferry Music Distribution. By accessing or using our website, you agree to these Terms and Conditions. If you do not agree, please discontinue using the website.'
          ],
          sections: [
            {
              heading: '1. Website Use',
              paragraphs: [
                'Visitors agree to use this website only for lawful purposes and in a way that does not interfere with the rights or experience of others.'
              ]
            },
            {
              heading: '2. Intellectual Property',
              paragraphs: [
                'Unless otherwise stated, website text, branding, graphics, and original materials are protected by applicable intellectual property laws.',
                'You may not reproduce, distribute, modify, or commercially exploit protected materials without appropriate permission.',
                'Music and other third-party materials remain the property of their respective rights holders.'
              ]
            },
            {
              heading: '3. Music and Distribution',
              paragraphs: [
                'Naadferry Music Distribution manages music distribution activities. Availability, ownership, licensing, and usage rights may vary by individual music release.',
                'Access to information about a release does not automatically grant permission to reproduce, download, distribute, or commercially use that music.'
              ]
            },
            {
              heading: '4. Third-Party Links',
              paragraphs: [
                'Our website may contain links to external websites or third-party services. We do not control and are not responsible for their content, policies, or practices.'
              ]
            },
            {
              heading: '5. User Conduct',
              paragraphs: ['You agree not to:'],
              bullets: [
                'Use the website for unlawful activities.',
                'Attempt unauthorized access to the website.',
                'Distribute harmful software or malicious content.',
                'Misuse website forms or communication channels.',
                'Violate copyright or intellectual property rights.'
              ]
            },
            {
              heading: '6. Disclaimer',
              paragraphs: [
                'Website information is provided for general informational purposes. We do not guarantee that all information will always be complete, accurate, or available.'
              ]
            },
            {
              heading: '7. Limitation of Liability',
              paragraphs: [
                'To the extent permitted by applicable law, Naadferry Music Distribution shall not be liable for losses arising from the use of or inability to use the website.',
                'Nothing in these terms excludes liability that cannot legally be excluded.'
              ]
            },
            {
              heading: '8. Changes to These Terms',
              paragraphs: [
                'We may update these Terms and Conditions when necessary. Updated terms will be published on this page.'
              ]
            },
            {
              heading: '9. Governing Law',
              paragraphs: [
                'These Terms and Conditions are subject to applicable laws. Any legal matters will be handled in accordance with applicable jurisdictional requirements.'
              ]
            },
            {
              heading: '10. Contact',
              paragraphs: [
                'For questions about these Terms and Conditions, contact:',
                'legal@naadferry.online'
              ]
            }
          ]
        };
    }
  };

  const policy = getPolicyDetails();

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col font-sans">
      <PublicHeader />

      <main className="flex-1 py-12 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          {/* Subnav between policies */}
          <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 border-b border-slate-900 text-xs">
            {[
              { path: '/terms', label: 'Terms and Conditions' },
              { path: '/privacy-policy', label: 'Privacy Policy', newTab: true },
              { path: '/refund-policy', label: 'Refund Policy' },
              { path: '/cancellation-policy', label: 'Subscription Cancellation' },
              { path: '/distribution-agreement', label: 'Distribution Agreement' }
            ].map((p) =>
              p.newTab ? (
                <a
                  key={p.path}
                  href={p.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors font-medium text-slate-400 hover:text-white bg-slate-900"
                >
                  {p.label}
                </a>
              ) : (
                <button
                  key={p.path}
                  onClick={() => navigate(p.path)}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors font-medium ${
                    path === p.path
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white bg-slate-900'
                  }`}
                >
                  {p.label}
                </button>
              )
            )}
          </div>

          <div className="p-6 sm:p-10 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-6">
            <div className="pb-4 border-b border-slate-800">
              <span className="text-xs font-mono uppercase tracking-widest text-blue-400">
                Official Policy
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-white font-display mt-1">
                {policy.title}
              </h1>
              <div className="text-xs text-slate-400 font-mono mt-1">
                Last Updated: {policy.updated} · Naadferry Music Distribution
              </div>
            </div>

            <div className="space-y-6 text-xs sm:text-sm text-slate-300 leading-relaxed font-sans">
              {policy.intro?.map((paragraph, idx) => (
                <p key={`intro-${idx}`}>{paragraph}</p>
              ))}

              {policy.sections.map((sec, idx) => (
                <div key={idx} className="space-y-2.5">
                  <h2 className="text-base font-bold text-white font-display">
                    {sec.heading}
                  </h2>
                  {sec.text && <p>{sec.text}</p>}
                  {sec.paragraphs?.map((pText, pIdx) => (
                    <p key={pIdx}>
                      {pText === 'Email: privacy@naadferry.online' ? (
                        <>
                          Email:{' '}
                          <a
                            href="mailto:privacy@naadferry.online"
                            className="text-blue-400 hover:underline font-mono font-medium"
                          >
                            privacy@naadferry.online
                          </a>
                        </>
                      ) : pText === 'legal@naadferry.online' ? (
                        <a
                          href="mailto:legal@naadferry.online"
                          className="text-blue-400 hover:underline font-mono font-medium"
                        >
                          legal@naadferry.online
                        </a>
                      ) : (
                        pText
                      )}
                    </p>
                  ))}
                  {sec.bullets && sec.bullets.length > 0 && (
                    <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
                      {sec.bullets.map((bullet, bIdx) => (
                        <li key={bIdx}>{bullet}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>

            {/* Official Legal & Copyright Email Contacts */}
            <div className="pt-6 border-t border-slate-800 space-y-3">
              <h2 className="text-sm font-bold text-white font-display">
                Legal, Copyright, DMCA &amp; Privacy Contacts
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {LEGAL_CONTACTS.map((item) => (
                  <div
                    key={item.email}
                    className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/90 space-y-1"
                  >
                    <div className="font-semibold text-white">{item.label}</div>
                    <a
                      href={`mailto:${item.email}`}
                      className="text-blue-400 hover:text-blue-300 hover:underline font-mono break-all block"
                    >
                      {item.email}
                    </a>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>Questions or legal enquiries?</span>
              <button
                onClick={() => navigate('/contact')}
                className="text-blue-400 hover:underline"
              >
                View Complete Contact Directory
              </button>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
};
