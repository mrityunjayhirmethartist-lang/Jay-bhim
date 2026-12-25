import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from '../../context/RouterContext';
import { Menu, X, ArrowRight } from 'lucide-react';
import { BrandLogo } from '../common/BrandLogo';

export const PublicHeader: React.FC = () => {
  const { path, navigate } = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'Our Services', href: '/services' },
    { label: 'Pricing', href: '/pricing' },
    { label: 'Blogs', href: '/blogs' },
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' }
  ];

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        isOpen &&
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleNav = (href: string) => {
    navigate(href);
    setIsOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#070b14]/90 backdrop-blur-md border-b border-slate-800/80 transition-colors overflow-x-clip">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          {/* Brand Zone */}
          <div className="flex items-center min-w-0 shrink">
            <button
              type="button"
              onClick={() => handleNav('/')}
              className="flex items-center gap-2 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg p-0.5 sm:p-1 min-w-0"
              aria-label="Naadferry Music Distribution Home"
            >
              <span className="sm:hidden inline-flex items-center min-w-0">
                <BrandLogo size="xs" showSubtitle={false} />
              </span>
              <span className="hidden sm:inline-flex items-center">
                <BrandLogo size="md" />
              </span>
            </button>
          </div>

          {/* Nav Links Desktop */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-300" aria-label="Main navigation">
            <a
              href="/"
              onClick={(e) => { e.preventDefault(); handleNav('/'); }}
              className={`hover:text-white transition-colors focus:outline-none ${path === '/' ? 'text-blue-400 font-semibold' : ''}`}
            >
              Home
            </a>
            <a
              href="/services"
              onClick={(e) => { e.preventDefault(); handleNav('/services'); }}
              className={`hover:text-white transition-colors focus:outline-none ${path === '/services' ? 'text-blue-400 font-semibold' : ''}`}
            >
              Our Services
            </a>
            <a
              href="/pricing"
              onClick={(e) => { e.preventDefault(); handleNav('/pricing'); }}
              className={`hover:text-white transition-colors focus:outline-none ${path === '/pricing' ? 'text-blue-400 font-semibold' : ''}`}
            >
              Pricing
            </a>
            <a
              href="/blogs"
              onClick={(e) => { e.preventDefault(); handleNav('/blogs'); }}
              className={`hover:text-white transition-colors focus:outline-none ${path === '/blogs' ? 'text-blue-400 font-semibold' : ''}`}
            >
              Blogs
            </a>
            <a
              href="/about"
              onClick={(e) => { e.preventDefault(); handleNav('/about'); }}
              className={`hover:text-white transition-colors focus:outline-none ${path === '/about' ? 'text-blue-400 font-semibold' : ''}`}
            >
              About
            </a>
            <a
              href="/contact"
              onClick={(e) => { e.preventDefault(); handleNav('/contact'); }}
              className={`hover:text-white transition-colors focus:outline-none ${path === '/contact' ? 'text-blue-400 font-semibold' : ''}`}
            >
              Contact
            </a>
          </nav>

          {/* Action Zone + Hamburger Trigger (Strictly Public: Login & Sign Up only) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('/login')}
              className="inline-flex items-center justify-center whitespace-nowrap shrink-0 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-slate-100 bg-slate-900/80 hover:bg-slate-800 border border-slate-600/80 hover:border-slate-500 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => handleNav('/signup')}
              className="inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 px-2.5 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 border border-blue-500/80 rounded-lg shadow-sm shadow-blue-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <span>Sign Up</span>
              <ArrowRight className="hidden sm:block w-3.5 h-3.5" />
            </button>

            {/* Three-Line Hamburger Trigger */}
            <button
              ref={buttonRef}
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              className="shrink-0 p-1.5 sm:p-2 text-slate-300 hover:text-white bg-slate-900/80 hover:bg-slate-800 border border-slate-700/60 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label={isOpen ? 'Close menu' : 'Open navigation menu'}
              aria-expanded={isOpen}
            >
              {isOpen ? <X className="w-5 h-5 text-blue-400" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Out Drawer / Dropdown Panel */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <div
            ref={menuRef}
            className="relative w-full max-w-sm sm:max-w-md bg-[#0b1120] border-l border-slate-800 h-full p-6 shadow-2xl flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200"
          >
            <div>
              {/* Drawer Header */}
              <div className="flex items-center justify-between pb-6 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <BrandLogo size="sm" />
                </div>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Prominent Account Actions */}
              <div className="mt-6 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleNav('/login')}
                  className="inline-flex items-center justify-center whitespace-nowrap px-4 py-2.5 text-sm font-semibold text-slate-100 bg-slate-900 hover:bg-slate-800 border border-slate-600/80 hover:border-slate-500 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('/signup')}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 border border-blue-500/80 rounded-lg shadow-sm shadow-blue-500/20 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <span>Sign Up</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Primary Public Navigation */}
              <div className="mt-6 space-y-1">
                <div className="text-xs uppercase tracking-wider text-slate-400 font-mono px-3 mb-2">
                  Navigation
                </div>
                {navLinks.map((item) => {
                  const isActive = path === item.href;
                  return (
                    <button
                      key={item.href}
                      onClick={() => handleNav(item.href)}
                      className={`w-full flex items-center justify-between px-3.5 py-3 rounded-lg text-sm font-medium transition-all text-left focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        isActive
                          ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30 font-semibold'
                          : 'text-slate-200 hover:bg-slate-800/80 hover:text-white'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className="text-xs font-mono text-slate-400">{item.href}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Drawer Bottom Details */}
            <div className="pt-6 border-t border-slate-800 text-xs text-slate-400">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span>Artist Support</span>
                <a
                  href="mailto:support@naadferry.online"
                  className="text-slate-300 hover:text-white font-mono truncate"
                >
                  support@naadferry.online
                </a>
              </div>
              <div className="text-[11px] text-slate-400">
                © 2026 Naadferry Music Distribution. All Rights Reserved.
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
