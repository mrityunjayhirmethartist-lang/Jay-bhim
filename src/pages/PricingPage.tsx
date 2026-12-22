import React, { useState, useEffect } from 'react';
import { useRouter } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';
import { PublicHeader } from '../components/layout/PublicHeader';
import { PublicFooter } from '../components/layout/PublicFooter';
import {
  PRICING_PLANS,
  INTERNATIONAL_PRICING_PLANS,
  formatCurrencyAmount,
  getRegionForCountry
} from '../data/pricingData';
import { PricingPlan } from '../types';
import { CheckCircle2, ArrowRight, Globe2, ShieldCheck, Lock } from 'lucide-react';
import { apiUrl } from '../utils/api';
import { isArtistApproved, isPrivilegedUser } from '../utils/artistAccess';

export const PricingPage: React.FC = () => {
  const { navigate } = useRouter();
  const { user, token, setSelectedPlanId } = useAuth();
  const [indianPlans, setIndianPlans] = useState<PricingPlan[]>(PRICING_PLANS);
  const [internationalPlans, setInternationalPlans] = useState<PricingPlan[]>(INTERNATIONAL_PRICING_PLANS);
  const [selectedRegion, setSelectedRegion] = useState<'INDIA' | 'INTERNATIONAL'>('INDIA');
  const [regionLocked, setRegionLocked] = useState<boolean>(false);
  const [lockedCountry, setLockedCountry] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'all' | 'one-time' | 'monthly' | 'annual'>('all');

  useEffect(() => {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    fetch(apiUrl('/api/plans'), { headers })
      .then((res) => res.json())
      .then((d) => {
        if (Array.isArray(d.indianPlans) && d.indianPlans.length > 0) {
          setIndianPlans(d.indianPlans);
        }
        if (Array.isArray(d.internationalPlans) && d.internationalPlans.length > 0) {
          setInternationalPlans(d.internationalPlans);
        }
        if (d.pricingContext?.region) {
          setSelectedRegion(d.pricingContext.region);
          setLockedCountry(d.pricingContext.country || '');
          setRegionLocked(Boolean(user && token));
        } else if (user) {
          const r = getRegionForCountry(user.artistProfile?.country || user.country);
          setSelectedRegion(r);
          setLockedCountry(user.artistProfile?.country || user.country || '');
          setRegionLocked(true);
        }
      })
      .catch(() => {
        if (user) {
          const r = getRegionForCountry(user.artistProfile?.country || user.country);
          setSelectedRegion(r);
          setLockedCountry(user.artistProfile?.country || user.country || '');
          setRegionLocked(true);
        }
      });
  }, [token, user]);

  const activePlans = selectedRegion === 'INDIA' ? indianPlans : internationalPlans;
  const currency = selectedRegion === 'INDIA' ? 'INR' : 'USD';
  const gatewayLabel = selectedRegion === 'INDIA' ? 'Razorpay' : 'PayPal';

  const filteredPlans = activePlans.filter((plan) => {
    if (activeTab === 'all') return true;
    return plan.type === activeTab;
  });

  const isApproved = !user || isArtistApproved(user) || isPrivilegedUser(user);

  const handleGetStarted = (planId: string) => {
    setSelectedPlanId(planId);
    if (!user) {
      navigate(
        `/login?planId=${planId}&redirect=${encodeURIComponent(`/checkout?planId=${planId}`)}&notice=${encodeURIComponent('Please Login or Create an Account First to Continue.')}`
      );
      return;
    }
    if (!isApproved) {
      navigate('/dashboard/profile');
      return;
    }
    navigate(`/checkout?planId=${planId}`);
  };

  const getDisplayPrice = (plan: PricingPlan) => {
    if (selectedRegion === 'INTERNATIONAL') {
      return formatCurrencyAmount(plan.priceUSD ?? 0, 'USD');
    }
    return formatCurrencyAmount(plan.priceINR, 'INR');
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col font-sans">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero Banner */}
        <section className="py-16 sm:py-20 border-b border-slate-900 bg-gradient-to-b from-[#090e1a] to-[#070b14]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center max-w-3xl">
            <span className="text-xs font-mono uppercase tracking-widest text-blue-400">
              Clear &amp; Transparent Global Pricing
            </span>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white font-display mt-2 text-balance">
              RUDRAATMAA Music Distribution Plans for Artists &amp; Labels
            </h1>
            <p className="text-sm sm:text-base text-slate-300 mt-4 leading-relaxed">
              {selectedRegion === 'INDIA'
                ? 'Indian artists receive our standard INR pricing via Razorpay (UPI, cards, net banking). Free ISRC & UPC barcodes and 100% copyright retention included.'
                : 'International artists outside India receive exact USD pricing via PayPal Checkout. Free ISRC & UPC barcodes and 100% copyright retention included.'}
            </p>

            {/* Region Selector (Locked to saved profile country when signed in) */}
            <div className="mt-7 flex flex-col items-center gap-3">
              {!regionLocked ? (
                <div className="inline-flex items-center p-1 bg-slate-900 border border-slate-800 rounded-xl">
                  <button
                    onClick={() => {
                      setSelectedRegion('INDIA');
                      setActiveTab('all');
                    }}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                      selectedRegion === 'INDIA'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    India (INR · Razorpay)
                  </button>
                  <button
                    onClick={() => {
                      setSelectedRegion('INTERNATIONAL');
                      setActiveTab('all');
                    }}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                      selectedRegion === 'INTERNATIONAL'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Globe2 className="w-3.5 h-3.5" />
                    International (USD · PayPal)
                  </button>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    Pricing locked to your profile country:{' '}
                    <strong className="text-white">{lockedCountry || selectedRegion}</strong> · {currency} via{' '}
                    <strong className="text-blue-400">{gatewayLabel}</strong>
                  </span>
                </div>
              )}

              {/* Segmented Filter Control */}
              <div className="inline-flex flex-wrap justify-center items-center p-1 bg-slate-900 border border-slate-800 rounded-xl">
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                    activeTab === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All Plans ({activePlans.length})
                </button>
                <button
                  onClick={() => setActiveTab('one-time')}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                    activeTab === 'one-time' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  One-Time
                </button>
                <button
                  onClick={() => setActiveTab('monthly')}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                    activeTab === 'monthly' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Monthly
                </button>
                <button
                  onClick={() => setActiveTab('annual')}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                    activeTab === 'annual' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {selectedRegion === 'INDIA' ? 'Annual (Save ₹100)' : 'Yearly ($15.99)'}
                </button>
              </div>

              {user && !isApproved && (
                <div className="mt-2 max-w-xl p-3 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    Complete your Artist Profile and receive Super Admin approval before purchasing any distribution plan.
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Pricing Cards Grid */}
        <section className="py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredPlans.map((plan) => (
                <div
                  key={plan.id}
                  className={`p-6 rounded-2xl bg-[#090e1a] border flex flex-col justify-between transition-all ${
                    plan.popular
                      ? 'border-blue-500/70 shadow-xl shadow-blue-500/10'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        {plan.type}
                      </span>
                      <span className="text-[10px] font-semibold text-blue-300 bg-blue-950/80 px-2 py-0.5 rounded border border-blue-800/80 font-mono">
                        {plan.badge || `${currency} · ${gatewayLabel}`}
                      </span>
                    </div>

                    <h2 className="text-xl font-bold text-white font-display mt-2">{plan.name}</h2>

                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-3xl sm:text-4xl font-bold font-mono text-white tabular-nums">
                        {getDisplayPrice(plan)}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">{plan.billingText}</span>
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-slate-400">
                      Currency: {currency} · Gateway: {gatewayLabel}
                    </div>

                    {plan.annualCalculation && (
                      <div className="mt-1 text-[11px] text-emerald-400 font-mono">
                        {plan.annualCalculation}
                      </div>
                    )}

                    <div className="mt-3 p-2.5 rounded-lg bg-slate-950/70 border border-slate-800/60 text-xs text-blue-300 font-medium">
                      {plan.allowance}
                    </div>

                    <p className="text-xs text-slate-300 mt-3 leading-relaxed">{plan.description}</p>

                    <div className="mt-6 pt-5 border-t border-slate-800">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                        Plan Inclusions
                      </div>
                      <ul className="space-y-2 text-xs text-slate-300">
                        {plan.features.map((feat, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-4 p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[11px] text-slate-400 space-y-1">
                      <div>
                        <strong className="text-slate-300">Renewal:</strong>{' '}
                        {plan.renewalNote ||
                          (plan.type === 'one-time'
                            ? 'One-time payment. No automatic renewal.'
                            : selectedRegion === 'INTERNATIONAL'
                              ? 'Manual renewal before expiry unless PayPal recurring billing is enabled.'
                              : 'Renews only with explicit authorization. Cancel anytime.')}
                      </div>
                      <div>
                        <strong className="text-slate-300">Taxes:</strong>{' '}
                        {plan.taxNote ||
                          (selectedRegion === 'INDIA'
                            ? 'Standard platform & barcode fees included.'
                            : 'Applicable local taxes may apply at PayPal checkout.')}
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-800">
                    <button
                      onClick={() => handleGetStarted(plan.id)}
                      className={`w-full py-3 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                        plan.popular
                          ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/25'
                          : 'bg-slate-800 hover:bg-slate-700 text-white'
                      }`}
                    >
                      <span>{!isApproved ? 'Complete Profile to Unlock' : 'Get Started'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <div className="text-center text-[10px] text-slate-400 mt-2">
                      Final payable: {getDisplayPrice(plan)} {currency} via {gatewayLabel}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Transparency Terms */}
        <section className="py-12 border-t border-slate-900 bg-[#060912]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-xs text-slate-400 leading-relaxed space-y-4">
            <h2 className="text-sm font-bold text-white font-display">
              Global Pricing, Gateway &amp; Renewal Policy
            </h2>
            <p>
              • <strong className="text-slate-300">Country-Based Pricing:</strong> Pricing and payment gateways are assigned strictly using your approved Artist Profile country. Artists in India are billed in INR via Razorpay. Artists outside India are billed exact USD rates via PayPal Checkout ($3.99 One-Time, $7.00 Basic Monthly, $8.99 Premium Monthly, $15.99 Premium Yearly).
            </p>
            <p>
              • <strong className="text-slate-300">India One-Time &amp; Annual Terms:</strong> ₹20 Single Track and ₹50 EP/Album (up to 15 tracks) are one-time purchases. Annual Indian plans discount ₹100 compared to 12 monthly payments (Starter ₹1,688/yr, Growth ₹2,300/yr, Unlimited ₹3,500/yr).
            </p>
            <p>
              • <strong className="text-slate-300">Approval Requirement:</strong> All artists must complete their mandatory Artist Profile and receive explicit Super Admin approval before purchasing any plan or uploading music. Any change of profile country requires re-approval.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4 text-xs">
              <a
                href="/services"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/services');
                }}
                className="text-blue-400 hover:text-blue-300 font-semibold transition-colors"
              >
                Explore Included Distribution Services →
              </a>
              <a
                href="/refund-policy"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/refund-policy');
                }}
                className="text-slate-400 hover:text-white underline underline-offset-4 transition-colors"
              >
                Refund Policy
              </a>
              <a
                href="/cancellation-policy"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/cancellation-policy');
                }}
                className="text-slate-400 hover:text-white underline underline-offset-4 transition-colors"
              >
                Cancellation Policy
              </a>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
};
