import React from 'react';
import { useRouter } from '../context/RouterContext';
import { PublicHeader } from '../components/layout/PublicHeader';
import { PublicFooter } from '../components/layout/PublicFooter';
import labVisualPath from '../assets/images/modern_artist_audio_lab_1791846330662.jpg';
import { CheckCircle2, Mail } from 'lucide-react';

export const AboutPage: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col font-sans">
      <PublicHeader />

      <main className="flex-1">
        {/* Banner */}
        <section className="py-16 sm:py-20 border-b border-slate-900 bg-gradient-to-b from-[#090e1a] to-[#070b14]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl space-y-4">
              <span className="text-xs font-mono uppercase tracking-widest text-blue-400">
                About Us
              </span>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white font-display">
                Welcome to RUDRAATMAA Music Distribution
              </h1>
              <p className="text-base text-slate-300 leading-relaxed">
                RUDRAATMAA Music Distribution is an independent music-focused platform dedicated to music lovers and audiences who enjoy discovering and exploring music.
              </p>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Our goal is to provide visitors with a simple, informative, and user-friendly experience while sharing music-related content and updates.
              </p>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                We believe music connects people, emotions, and cultures. Through RUDRAATMAA Music Distribution, we aim to build a platform where visitors can explore music and stay connected with musical content.
              </p>
            </div>
          </div>
        </section>

        {/* Content Section */}
        <section className="py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-7 space-y-7 text-sm text-slate-300 leading-relaxed">
                <div>
                  <h2 className="text-xl font-bold text-white font-display mb-2">
                    Our Mission
                  </h2>
                  <p>
                    Our mission is to support music discovery, provide useful music-related information, and create a reliable online experience for our visitors.
                  </p>
                </div>

                <div>
                  <h2 className="text-xl font-bold text-white font-display mb-2">
                    Music Distribution
                  </h2>
                  <p>
                    RUDRAATMAA Music Distribution manages its music distribution activities. Information about individual releases, artists, and distribution arrangements should be verified through the relevant release details.
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-800 space-y-3">
                  <h2 className="text-xl font-bold text-white font-display">
                    Our Commitment
                  </h2>
                  <p className="text-sm text-slate-300">We aim to:</p>
                  <div className="space-y-2.5">
                    {[
                      'Provide useful and relevant information.',
                      'Respect intellectual property and copyright.',
                      'Maintain transparent communication.',
                      'Improve our website and visitor experience.'
                    ].map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2.5 text-sm text-slate-200">
                        <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800 space-y-2">
                  <h2 className="text-xl font-bold text-white font-display">
                    Contact Us
                  </h2>
                  <p>
                    For general questions, feedback, business inquiries, or other assistance, contact us at:
                  </p>
                  <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#090e1a] border border-slate-800 text-sm">
                    <Mail className="w-4 h-4 text-blue-400 shrink-0" />
                    <span className="text-slate-400">Email:</span>
                    <a
                      href="mailto:rudraatmaa@gmail.com"
                      className="text-white font-medium hover:text-blue-400 transition-colors"
                    >
                      rudraatmaa@gmail.com
                    </a>
                  </div>
                  <p className="pt-2 text-slate-300">Thank you for visiting RUDRAATMAA Music Distribution.</p>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 shadow-xl">
                  <img
                    src={labVisualPath}
                    alt="Music Producer Audio Lab Workstation at RUDRAATMAA Music Distribution"
                    width={800}
                    height={600}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto aspect-4/3 object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div className="p-5 bg-[#090e1a] border-t border-slate-800 text-xs">
                    <span className="font-bold text-white font-display">RUDRAATMAA Music Distribution</span>
                    <p className="text-slate-400 mt-1">
                      Independent music discovery, distribution updates, and transparent visitor support.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-14 border-t border-slate-900 bg-[#060912]">
          <div className="max-w-3xl mx-auto px-4 text-center space-y-4">
            <h2 className="text-2xl font-bold text-white font-display">
              Explore RUDRAATMAA Music Distribution
            </h2>
            <p className="text-xs text-slate-300">
              Browse our music distribution services, transparent pricing, and contact options.
            </p>
            <div className="flex flex-wrap justify-center gap-4 pt-2">
              <button
                onClick={() => navigate('/signup')}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
              >
                Create Account
              </button>
              <a
                href="/services"
                onClick={(e) => { e.preventDefault(); navigate('/services'); }}
                className="px-5 py-2.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-900 border border-slate-800 rounded-lg transition-colors"
              >
                Explore Services
              </a>
              <a
                href="/pricing"
                onClick={(e) => { e.preventDefault(); navigate('/pricing'); }}
                className="px-5 py-2.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-900 border border-slate-800 rounded-lg transition-colors"
              >
                View Pricing
              </a>
              <a
                href="/contact"
                onClick={(e) => { e.preventDefault(); navigate('/contact'); }}
                className="px-5 py-2.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-900 border border-slate-800 rounded-lg transition-colors"
              >
                Contact Us
              </a>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
};
