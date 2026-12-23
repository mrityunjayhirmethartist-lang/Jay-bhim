import React, { useState } from 'react';

interface BrandLogoProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'icon' | 'full';
  showSubtitle?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = '',
  size = 'md',
  variant = 'full',
  showSubtitle = true
}) => {
  const [imgError, setImgError] = useState(false);

  const iconSizes = {
    xs: 'w-7 h-7',
    sm: 'w-9 h-9',
    md: 'w-10 h-10',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16'
  };

  const textSizes = {
    xs: { title: 'text-sm', sub: 'text-[8px]' },
    sm: { title: 'text-base', sub: 'text-[9px]' },
    md: { title: 'text-lg', sub: 'text-[10px]' },
    lg: { title: 'text-xl', sub: 'text-[11px]' },
    xl: { title: 'text-2xl', sub: 'text-[12px]' }
  };

  const currentText = textSizes[size];

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      {/* Icon squircle emblem */}
      <div className={`relative ${iconSizes[size]} shrink-0 rounded-xl overflow-hidden bg-[#0b1224] border border-blue-500/40 shadow-md group-hover:border-sky-400/70 transition-all flex items-center justify-center`}>
        {!imgError ? (
          <img
            src="/icon-192.png"
            alt="Naadferry Music Distribution Logo"
            width={64}
            height={64}
            decoding="async"
            className="w-full h-full object-contain"
            onError={() => setImgError(true)}
          />
        ) : (
          /* Vector Fallback matching the Naadferry N soundwave mark */
          <svg viewBox="0 0 512 512" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="512" height="512" fill="#0b1224" />
            <line x1="155" y1="148" x2="357" y2="364" stroke="#38bdf8" strokeWidth="58" strokeLinecap="round" />
            <line x1="155" y1="148" x2="357" y2="364" stroke="#0ea5e9" strokeWidth="29" strokeLinecap="round" />
            <rect x="123" y="116" width="64" height="280" rx="32" fill="#f8fafc" />
            <rect x="325" y="116" width="64" height="280" rx="32" fill="#f8fafc" />
          </svg>
        )}
      </div>

      {variant === 'full' && (
        <div className="flex flex-col select-none">
          <span className={`${currentText.title} font-bold tracking-tight text-white font-display leading-tight flex items-center gap-1`}>
            <span>Naadferry</span>
          </span>
          {showSubtitle && (
            <span className={`${currentText.sub} font-semibold uppercase tracking-[0.2em] text-sky-400 font-mono -mt-0.5`}>
              Music Distribution
            </span>
          )}
        </div>
      )}
    </div>
  );
};
