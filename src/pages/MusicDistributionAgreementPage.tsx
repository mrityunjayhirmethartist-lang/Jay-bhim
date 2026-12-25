import React, { useState } from 'react';
import { ArrowLeft, ArrowUp, ChevronDown, ChevronUp, Mail, MapPin } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { PublicHeader } from '../components/layout/PublicHeader';
import { PublicFooter } from '../components/layout/PublicFooter';
import { LEGAL_CONTACTS } from '../data/emailDirectory';
import {
  AGREEMENT_KEY_TERMS_SUMMARY,
  AGREEMENT_METADATA,
  AGREEMENT_SECTIONS
} from '../data/musicDistributionAgreementData';

export const MusicDistributionAgreementPage: React.FC = () => {
  const { navigate } = useRouter();
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  const scrollToSection = (sectionId: string, e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileTocOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
      if (window.history && window.location.hash !== `#${sectionId}`) {
        window.history.replaceState(null, '', `#${sectionId}`);
      }
    }
  };

  return (
    <div id="agreement-top" className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col font-sans overflow-x-clip">
      <PublicHeader />

      <main className="flex-1 py-8 sm:py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Top Breadcrumb / Back to Home */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-white transition-colors min-h-[40px]"
            >
              <ArrowLeft className="w-4 h-4 text-blue-400 shrink-0" />
              <span>Back to Home</span>
            </a>

            <div className="text-xs text-slate-400 font-mono">
              <span>Version {AGREEMENT_METADATA.version}</span>
              <span className="mx-2 text-slate-600" aria-hidden="true">/</span>
              <span>{AGREEMENT_METADATA.language}</span>
              <span className="mx-2 text-slate-600" aria-hidden="true">/</span>
              <span>Governing Law: {AGREEMENT_METADATA.governingLaw}</span>
            </div>
          </div>

          {/* Document Header & Metadata */}
          <header className="max-w-4xl mb-10 sm:mb-12">
            <p className="text-xs uppercase tracking-[0.18em] text-blue-400 font-mono mb-3">
              Public Legal Terms
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-bold text-white font-display tracking-tight leading-tight">
              {AGREEMENT_METADATA.documentTitle}
            </h1>
            <p className="mt-4 text-base sm:text-[17px] text-slate-300 leading-relaxed max-w-3xl">
              This Agreement sets out the official legal terms governing digital music distribution, release eligibility,
              ownership, exclusivity for covered Releases, 90/10 revenue sharing, payout rules, and dispute procedures
              for {AGREEMENT_METADATA.businessName}. It is published here as a complete public reference for artists,
              songwriters, and independent labels before registering or submitting music.
            </p>

            {/* Public Reading Notice (Clarifies no signature/acceptance form exists on this page) */}
            <div className="mt-6 p-4 sm:p-5 rounded-xl bg-[#0b1120] border border-slate-800 text-sm text-slate-300 leading-relaxed">
              <p className="font-semibold text-white mb-1">Public Reference Copy Only</p>
              <p>
                You do not need an account to read this Agreement. This public webpage does not include signature fields,
                parent/guardian consent forms, acceptance checkboxes, or &ldquo;I Agree&rdquo; buttons. Account-level acceptance
                and Minor Artist guardian consent formalities are completed separately inside the authenticated Artist Dashboard.
              </p>
            </div>
          </header>

          {/* Two-Column Institutional Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Desktop Sticky Table of Contents Sidebar */}
            <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-24">
              <nav
                aria-label="Table of Contents"
                className="rounded-xl bg-[#090e1a] border border-slate-800 p-5"
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
                  <h2 className="text-sm font-bold text-white font-display">
                    Table of Contents
                  </h2>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {AGREEMENT_SECTIONS.length} Sections
                  </span>
                </div>
                <ol className="space-y-1 max-h-[calc(100vh-14rem)] overflow-y-auto pr-2 text-xs">
                  {AGREEMENT_SECTIONS.map((sec) => (
                    <li key={sec.id}>
                      <a
                        href={`#${sec.id}`}
                        onClick={(e) => scrollToSection(sec.id, e)}
                        className="flex items-baseline gap-2.5 py-1.5 px-2 rounded-md text-slate-300 hover:text-white hover:bg-slate-800/60 transition-colors leading-snug"
                      >
                        <span className="font-mono text-[11px] text-blue-400 tabular-nums shrink-0 w-5">
                          {sec.number}.
                        </span>
                        <span className="break-words">{sec.title}</span>
                      </a>
                    </li>
                  ))}
                  <li className="pt-2 mt-2 border-t border-slate-800">
                    <a
                      href="#official-legal-contact"
                      onClick={(e) => scrollToSection('official-legal-contact', e)}
                      className="flex items-baseline gap-2.5 py-1.5 px-2 rounded-md text-slate-300 hover:text-white hover:bg-slate-800/60 transition-colors"
                    >
                      <span className="font-mono text-[11px] text-blue-400 shrink-0 w-5">·</span>
                      <span>Official Legal Contact &amp; Notices</span>
                    </a>
                  </li>
                </ol>
              </nav>
            </aside>

            {/* Primary Document Reading Column */}
            <div className="lg:col-span-8 space-y-10 min-w-0">
              {/* Document Information Block */}
              <section
                aria-labelledby="document-information-heading"
                className="rounded-xl bg-[#090e1a] border border-slate-800 p-5 sm:p-7"
              >
                <h2
                  id="document-information-heading"
                  className="text-lg font-bold text-white font-display pb-3 mb-4 border-b border-slate-800"
                >
                  Document Information
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-sm">
                  <div>
                    <dt className="text-xs font-mono uppercase tracking-wider text-slate-400">Document</dt>
                    <dd className="mt-1 text-white font-medium">{AGREEMENT_METADATA.documentTitle}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-mono uppercase tracking-wider text-slate-400">Version &amp; Last Updated</dt>
                    <dd className="mt-1 text-white font-medium tabular-nums">
                      Version {AGREEMENT_METADATA.version} · {AGREEMENT_METADATA.lastUpdated}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-mono uppercase tracking-wider text-slate-400">Language</dt>
                    <dd className="mt-1 text-white">{AGREEMENT_METADATA.language}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-mono uppercase tracking-wider text-slate-400">Governing Law</dt>
                    <dd className="mt-1 text-white">{AGREEMENT_METADATA.governingLaw}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-mono uppercase tracking-wider text-slate-400">Business &amp; Proprietor</dt>
                    <dd className="mt-1 text-white">
                      {AGREEMENT_METADATA.businessName} ({AGREEMENT_METADATA.businessType} — Proprietor:{' '}
                      {AGREEMENT_METADATA.proprietor})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-mono uppercase tracking-wider text-slate-400">Official Legal Contact</dt>
                    <dd className="mt-1">
                      <a
                        href={`mailto:${AGREEMENT_METADATA.legalEmail}`}
                        className="text-blue-400 hover:underline font-mono break-all"
                      >
                        {AGREEMENT_METADATA.legalEmail}
                      </a>
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-mono uppercase tracking-wider text-slate-400">Business Address</dt>
                    <dd className="mt-1 text-slate-200">{AGREEMENT_METADATA.businessAddress}</dd>
                  </div>
                </dl>
              </section>

              {/* Key Commercial Terms Summary */}
              <section
                aria-labelledby="key-terms-summary-heading"
                className="rounded-xl bg-[#090e1a] border border-slate-800 p-5 sm:p-7"
              >
                <h2
                  id="key-terms-summary-heading"
                  className="text-lg font-bold text-white font-display pb-3 mb-4 border-b border-slate-800"
                >
                  Summary of Confirmed Terms
                </h2>
                <dl className="divide-y divide-slate-800/80 text-sm">
                  {AGREEMENT_KEY_TERMS_SUMMARY.map((item) => (
                    <div
                      key={item.label}
                      className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4"
                    >
                      <dt className="sm:col-span-4 text-slate-400 font-medium">{item.label}</dt>
                      <dd className="sm:col-span-8 text-slate-100 break-words">{item.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              {/* Mobile & Tablet Table of Contents */}
              <section
                aria-label="Mobile Table of Contents"
                className="lg:hidden rounded-xl bg-[#090e1a] border border-slate-800 p-4 sm:p-5"
              >
                <button
                  type="button"
                  onClick={() => setMobileTocOpen((prev) => !prev)}
                  aria-expanded={mobileTocOpen}
                  className="w-full flex items-center justify-between gap-3 text-left min-h-[44px]"
                >
                  <div>
                    <h2 className="text-base font-bold text-white font-display">
                      Table of Contents
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Jump directly to any of the {AGREEMENT_SECTIONS.length} sections
                    </p>
                  </div>
                  {mobileTocOpen ? (
                    <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                  )}
                </button>

                {mobileTocOpen && (
                  <ol className="mt-4 pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                    {AGREEMENT_SECTIONS.map((sec) => (
                      <li key={`mobile-${sec.id}`}>
                        <a
                          href={`#${sec.id}`}
                          onClick={(e) => scrollToSection(sec.id, e)}
                          className="flex items-baseline gap-2 py-2 px-2.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors"
                        >
                          <span className="font-mono text-blue-400 tabular-nums shrink-0">
                            {sec.number}.
                          </span>
                          <span className="break-words">{sec.title}</span>
                        </a>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              {/* Complete 45-Section Legal Agreement Prose */}
              <article
                aria-label={AGREEMENT_METADATA.documentTitle}
                className="rounded-xl bg-[#090e1a] border border-slate-800 p-5 sm:p-8 lg:p-10"
              >
                <div className="space-y-10 max-w-[72ch]">
                  {AGREEMENT_SECTIONS.map((section, idx) => (
                    <section
                      key={section.id}
                      id={section.id}
                      aria-labelledby={`${section.id}-title`}
                      className={`scroll-mt-24 ${idx > 0 ? 'pt-8 border-t border-slate-800/80' : ''}`}
                    >
                      <h2
                        id={`${section.id}-title`}
                        className="text-xl sm:text-2xl font-bold text-white font-display tracking-tight mb-5"
                      >
                        <span className="text-blue-400 font-mono mr-2 tabular-nums">
                          {section.number}.
                        </span>
                        {section.title}
                      </h2>

                      <div className="space-y-6">
                        {section.subsections.map((sub) => (
                          <div key={sub.id} id={sub.id} className="scroll-mt-24 space-y-2.5">
                            <h3 className="text-base font-semibold text-slate-100 font-display">
                              {sub.heading}
                            </h3>
                            {sub.paragraphs.map((paragraph, pIdx) => (
                              <p
                                key={`${sub.id}-p-${pIdx}`}
                                className="text-[15px] sm:text-base text-slate-300 leading-[1.75] break-words"
                              >
                                {paragraph}
                              </p>
                            ))}
                            {sub.bullets && sub.bullets.length > 0 && (
                              <ul className="mt-2 pl-5 list-disc space-y-2 text-[15px] text-slate-300 leading-[1.7]">
                                {sub.bullets.map((bullet, bIdx) => (
                                  <li key={`${sub.id}-b-${bIdx}`} className="break-words">
                                    {bullet}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>

                {/* Official Legal Contact Block */}
                <section
                  id="official-legal-contact"
                  aria-labelledby="official-legal-contact-heading"
                  className="mt-12 pt-8 border-t border-slate-800 scroll-mt-24 space-y-5"
                >
                  <div>
                    <h2
                      id="official-legal-contact-heading"
                      className="text-xl font-bold text-white font-display"
                    >
                      Official Legal Contact &amp; Registered Business Details
                    </h2>
                    <p className="mt-2 text-sm text-slate-300 leading-relaxed max-w-2xl">
                      Please direct formal notices, non-renewal requests, minor guardian questions, copyright
                      complaints, and DMCA notices to the official channels below.
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-xl bg-[#070b14] border border-slate-800 space-y-2 text-sm">
                    <div className="font-semibold text-white">
                      {AGREEMENT_METADATA.businessName} ({AGREEMENT_METADATA.businessType} — Proprietor:{' '}
                      {AGREEMENT_METADATA.proprietor})
                    </div>
                    <div className="flex items-start gap-2.5 text-slate-300">
                      <MapPin className="w-4 h-4 text-blue-400 shrink-0 mt-1" />
                      <span>{AGREEMENT_METADATA.businessAddress}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-300">
                      <Mail className="w-4 h-4 text-blue-400 shrink-0" />
                      <a
                        href={`mailto:${AGREEMENT_METADATA.legalEmail}`}
                        className="font-mono text-blue-400 hover:underline break-all"
                      >
                        {AGREEMENT_METADATA.legalEmail}
                      </a>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {LEGAL_CONTACTS.map((item) => (
                      <div
                        key={item.email}
                        className="p-4 rounded-xl bg-[#070b14] border border-slate-800 space-y-1"
                      >
                        <div className="font-semibold text-white text-sm">{item.label}</div>
                        <a
                          href={`mailto:${item.email}`}
                          className="text-blue-400 hover:underline font-mono break-all block"
                        >
                          {item.email}
                        </a>
                        <p className="text-slate-400 leading-relaxed">{item.description}</p>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
                    <span>
                      Version {AGREEMENT_METADATA.version} · Last Updated: {AGREEMENT_METADATA.lastUpdated}
                    </span>
                    <a
                      href="#agreement-top"
                      onClick={(e) => scrollToSection('agreement-top', e)}
                      className="inline-flex items-center gap-1.5 text-blue-400 hover:text-blue-300 font-medium min-h-[40px]"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                      <span>Back to Top</span>
                    </a>
                  </div>
                </section>
              </article>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
};
