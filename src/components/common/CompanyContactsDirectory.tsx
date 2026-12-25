import React, { useState } from 'react';
import {
  Mail,
  Copy,
  Check,
  Headphones,
  Disc3,
  Scale,
  Briefcase,
  CreditCard,
  Building2,
  Clock
} from 'lucide-react';
import {
  EMAIL_DEPARTMENTS,
  ALL_DEPARTMENT_EMAILS,
  type EmailDepartmentId
} from '../../data/emailDirectory';

interface CompanyContactsDirectoryProps {
  variant: 'public' | 'admin';
  id?: string;
}

const DEPARTMENT_ICONS: Record<EmailDepartmentId, React.ReactNode> = {
  'artist-support': <Headphones className="w-4 h-4 shrink-0" />,
  'music-distribution': <Disc3 className="w-4 h-4 shrink-0" />,
  'copyright-legal': <Scale className="w-4 h-4 shrink-0" />,
  'business-partnerships': <Briefcase className="w-4 h-4 shrink-0" />,
  'finance-payments': <CreditCard className="w-4 h-4 shrink-0" />,
  'company-administration': <Building2 className="w-4 h-4 shrink-0" />
};

export const CompanyContactsDirectory: React.FC<CompanyContactsDirectoryProps> = ({
  variant,
  id = 'email-directory'
}) => {
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const isAdmin = variant === 'admin';

  const handleCopy = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(email);
      window.setTimeout(() => {
        setCopiedEmail((prev) => (prev === email ? null : prev));
      }, 1800);
    } catch {
      // Fallback copy for restricted clipboard environments
      const textarea = document.createElement('textarea');
      textarea.value = email;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopiedEmail(email);
        window.setTimeout(() => {
          setCopiedEmail((prev) => (prev === email ? null : prev));
        }, 1800);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const pendingCount = ALL_DEPARTMENT_EMAILS.filter(
    (entry) => entry.routingStatus !== 'verified'
  ).length;

  return (
    <section id={id} className={isAdmin ? 'space-y-6' : 'mt-16 pt-12 border-t border-slate-900 space-y-8'}>
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <span
            className={
              isAdmin
                ? 'text-xs font-mono uppercase tracking-wider text-[#d4af37]'
                : 'text-xs font-mono uppercase tracking-widest text-blue-400'
            }
          >
            Official Email Directory
          </span>
          <h2
            className={
              isAdmin
                ? 'text-xl font-bold text-white font-display'
                : 'text-2xl sm:text-3xl font-bold text-white font-display tracking-tight'
            }
          >
            {isAdmin ? 'Company Contacts (21 Department Aliases)' : 'Department Email Directory'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            {isAdmin
              ? 'All 21 naadferry.online departmental email aliases grouped by department for quick reference and copy access.'
              : 'Reach the right Naadferry Music Distribution team directly using the departmental addresses below.'}
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111319] border border-white/[0.08] text-slate-300 font-mono tabular-nums">
              Total: {ALL_DEPARTMENT_EMAILS.length}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 font-medium">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              Pending Verification: {pendingCount}
            </span>
          </div>
        )}
      </div>

      {isAdmin && (
        <div className="p-4 rounded-xl bg-[#111319] border border-amber-500/25 text-xs text-slate-300 leading-relaxed space-y-1">
          <div className="font-semibold text-amber-300">
            Routing &amp; Verification Note
          </div>
          <p>
            These departmental addresses are domain aliases under <span className="font-mono text-white">naadferry.online</span> configured for inbound forwarding via Cloudflare Email Routing. Each alias is marked <span className="text-amber-300 font-medium">Pending Verification</span> until its individual routing rule is verified in Cloudflare. Outbound sending from these aliases has not been tested or confirmed here.
          </p>
        </div>
      )}

      {/* Department Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {EMAIL_DEPARTMENTS.map((dept) => (
          <div
            key={dept.id}
            className={
              isAdmin
                ? 'rounded-2xl bg-[#111319] border border-white/[0.08] p-5 space-y-4'
                : 'rounded-2xl bg-[#090e1a] border border-slate-800/90 p-5 sm:p-6 space-y-4'
            }
          >
            {/* Department Header */}
            <div className="flex items-start gap-3 pb-3 border-b border-slate-800/80">
              <div
                className={
                  isAdmin
                    ? 'w-9 h-9 rounded-xl bg-[#d4af37]/15 border border-[#d4af37]/30 text-[#d4af37] flex items-center justify-center shrink-0'
                    : 'w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/25 text-blue-400 flex items-center justify-center shrink-0'
                }
              >
                {DEPARTMENT_ICONS[dept.id]}
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="text-base font-bold text-white font-display">
                  {dept.label}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {dept.description}
                </p>
              </div>
            </div>

            {/* Department Email Rows */}
            <ul className="divide-y divide-slate-800/70">
              {dept.emails.map((entry) => {
                const isCopied = copiedEmail === entry.email;
                return (
                  <li
                    key={entry.id}
                    className="py-3 first:pt-0 last:pb-0 flex flex-col gap-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail
                          className={
                            isAdmin
                              ? 'w-3.5 h-3.5 text-[#d4af37] shrink-0'
                              : 'w-3.5 h-3.5 text-blue-400 shrink-0'
                          }
                        />
                        <a
                          href={`mailto:${entry.email}`}
                          className={
                            isAdmin
                              ? 'text-xs sm:text-[13px] font-mono font-medium text-white hover:text-[#f0cf65] transition-colors break-all'
                              : 'text-xs sm:text-[13px] font-mono font-medium text-white hover:text-blue-400 transition-colors break-all'
                          }
                        >
                          {entry.email}
                        </a>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isAdmin && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/10 border border-amber-500/25 text-amber-300 whitespace-nowrap">
                            Pending Verification
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(entry.email)}
                          aria-label={`Copy ${entry.email}`}
                          className={
                            isAdmin
                              ? 'inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#090a0e] border border-white/[0.1] hover:border-[#d4af37]/50 text-[11px] font-medium text-slate-300 hover:text-white transition-colors'
                              : 'inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-[11px] font-medium text-slate-300 hover:text-white transition-colors'
                          }
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="pl-5 text-xs text-slate-400 leading-relaxed">
                      <span className="text-slate-300 font-medium">{entry.label}:</span>{' '}
                      {entry.purpose}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {!isAdmin && (
        <p className="text-[11px] text-slate-400 leading-relaxed">
          All departmental addresses above are official aliases under <span className="font-mono text-slate-300">naadferry.online</span>. For fastest assistance with an active release, registered artists may also open a ticket from the Artist Dashboard Support Desk.
        </p>
      )}
    </section>
  );
};
