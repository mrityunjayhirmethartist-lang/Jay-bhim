import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';
import { PublicHeader } from '../components/layout/PublicHeader';
import { PublicFooter } from '../components/layout/PublicFooter';
import {
  PRICING_PLANS,
  INTERNATIONAL_PRICING_PLANS,
  ALL_PRICING_PLANS,
  formatCurrencyAmount,
  getRegionForCountry
} from '../data/pricingData';
import { PricingPlan } from '../types';
import { apiUrl } from '../utils/api';
import {
  deriveArtistAccessState,
  isApprovalPendingRouteState,
  isArtistApproved,
  isPrivilegedUser
} from '../utils/artistAccess';
import {
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Lock,
  AlertCircle,
  CreditCard,
  RotateCcw,
  XCircle,
  FileText,
  BadgeCheck,
  ArrowLeft,
  Globe2,
  Clock
} from 'lucide-react';

interface PaymentSuccessData {
  orderId: string;
  paymentId: string;
  amount: number;
  currency: 'INR' | 'USD';
  gateway: 'RAZORPAY' | 'PAYPAL';
  planName: string;
  planType: string;
  date: string;
  isSubscription: boolean;
  autoRenew: boolean;
  isTestMode?: boolean;
}

interface PaymentFailureData {
  orderId: string;
  code?: string;
  description: string;
  paymentId?: string;
}

interface PaymentsContextResponse {
  pricingContext: {
    country: string;
    region: 'INDIA' | 'INTERNATIONAL';
    currency: 'INR' | 'USD';
    gateway: 'RAZORPAY' | 'PAYPAL';
    isIndia: boolean;
    isApproved: boolean;
  };
  plans: PricingPlan[];
  gateways: {
    razorpay: {
      keyId: string;
      isConfigured: boolean;
      isLive: boolean;
      mode: 'live' | 'test';
      currency: 'INR';
    };
    paypal: {
      clientId: string;
      isConfigured: boolean;
      isLive: boolean;
      mode: 'live' | 'sandbox' | 'unconfigured';
      merchantEligibilityStatus: string;
      eligibilityNotice: string;
      recurringBillingSupported: boolean;
      renewalMode: string;
      currency: 'USD';
    };
  };
  taxDisclosure?: string;
  renewalDisclosure?: string;
}

export const CheckoutPage: React.FC = () => {
  const { queryParam, navigate } = useRouter();
  const { user, token, selectedPlanId, setSelectedPlanId } = useAuth();

  const planIdFromQuery = queryParam('planId') || selectedPlanId || '';

  const [ctx, setCtx] = useState<PaymentsContextResponse | null>(null);
  const [ctxLoading, setCtxLoading] = useState<boolean>(false);
  const [autoRenewConsent, setAutoRenewConsent] = useState<boolean>(true);
  const [processing, setProcessing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);

  const [successData, setSuccessData] = useState<PaymentSuccessData | null>(null);
  const [failureData, setFailureData] = useState<PaymentFailureData | null>(null);
  const [cancelledData, setCancelledData] = useState<{ orderId: string; planName: string } | null>(null);
  const ppReturnHandledRef = useRef<string | null>(null);

  // Test simulation modal (for sandbox mode when credentials aren't configured)
  const [testModalOpen, setTestModalOpen] = useState<boolean>(false);
  const [pendingSimOrder, setPendingSimOrder] = useState<any>(null);

  // Redirect unauthenticated or unapproved artists
  useEffect(() => {
    if (!user) {
      navigate(
        `/login?planId=${planIdFromQuery || 'growth-monthly'}&redirect=${encodeURIComponent(
          `/checkout?planId=${planIdFromQuery || 'growth-monthly'}`
        )}&notice=${encodeURIComponent('Please Login or Create an Account First to Continue.')}`
      );
      return;
    }
    if (!isArtistApproved(user) && !isPrivilegedUser(user)) {
      const state = deriveArtistAccessState(user);
      navigate(isApprovalPendingRouteState(state) ? '/dashboard/approval-pending' : '/dashboard/profile', {
        replace: true
      });
    }
  }, [user, planIdFromQuery]);

  // Fetch authoritative country-based payment context from backend
  useEffect(() => {
    if (!token || !user) return;
    setCtxLoading(true);
    fetch(apiUrl('/api/payments/context'), {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && data.pricingContext) {
          setCtx(data);
        }
      })
      .catch(() => {})
      .finally(() => setCtxLoading(false));
  }, [token, user?.id]);

  // Resolve region strictly from backend context (fallback to saved profile country only before load)
  const activeRegion: 'INDIA' | 'INTERNATIONAL' =
    ctx?.pricingContext?.region || getRegionForCountry(user?.artistProfile?.country || user?.country);
  const activeCurrency: 'INR' | 'USD' = activeRegion === 'INDIA' ? 'INR' : 'USD';
  const activeGateway: 'RAZORPAY' | 'PAYPAL' = activeRegion === 'INDIA' ? 'RAZORPAY' : 'PAYPAL';
  const availablePlans: PricingPlan[] =
    ctx?.plans && ctx.plans.length > 0
      ? ctx.plans
      : activeRegion === 'INDIA'
        ? PRICING_PLANS
        : INTERNATIONAL_PRICING_PLANS;

  const selectedPlan: PricingPlan =
    availablePlans.find((p) => p.id === planIdFromQuery) ||
    (activeRegion === 'INDIA'
      ? availablePlans.find((p) => p.id === 'growth-monthly') || availablePlans[0]
      : availablePlans.find((p) => p.id === 'intl-premium-monthly') || availablePlans[0]);

  const queryPlanMismatch =
    Boolean(planIdFromQuery) &&
    !availablePlans.some((p) => p.id === planIdFromQuery) &&
    ALL_PRICING_PLANS.some((p) => p.id === planIdFromQuery);

  const planPrice = activeCurrency === 'USD' ? Number(selectedPlan.priceUSD ?? 0) : Number(selectedPlan.priceINR ?? 0);
  const formattedPrice = formatCurrencyAmount(planPrice, activeCurrency);
  const isSubscription = selectedPlan.type !== 'one-time';
  const requiresConsentCheckbox = isSubscription && activeGateway === 'RAZORPAY';

  useEffect(() => {
    if (selectedPlan?.id) {
      setSelectedPlanId(selectedPlan.id);
    }
  }, [selectedPlan?.id]);

  // Handle PayPal redirect return (?paypal=return&token=ORDER_ID or ?paypal=cancel&token=ORDER_ID)
  useEffect(() => {
    const ppReturn = queryParam('paypal');
    const ppOrderToken = queryParam('token');
    if (!ppReturn || !ppOrderToken || !token || activeGateway !== 'PAYPAL') return;
    const actionKey = `${ppReturn}:${ppOrderToken}`;
    if (ppReturnHandledRef.current === actionKey) return;

    if (ppReturn === 'return' && !successData && !processing) {
      ppReturnHandledRef.current = actionKey;
      capturePayPalOrderOnServer(ppOrderToken, selectedPlan.id);
    } else if (ppReturn === 'cancel') {
      ppReturnHandledRef.current = actionKey;
      setPendingMessage(null);
      setErrorMessage(null);
      setCancelledData({ orderId: ppOrderToken, planName: selectedPlan.name });
      fetch(apiUrl('/api/paypal/record-cancellation'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ orderId: ppOrderToken })
      }).catch(() => {});
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        const cleanUrl = `/checkout?planId=${encodeURIComponent(selectedPlan.id)}`;
        window.history.replaceState({}, '', cleanUrl);
      }
    }
  }, [token, activeGateway]);

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if ((window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const verifyRazorpayPaymentOnServer = async (
    orderId: string,
    paymentId: string,
    signature: string,
    planId: string
  ) => {
    try {
      const res = await fetch(apiUrl('/api/razorpay/verify-payment'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ orderId, paymentId, signature, planId })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessData({
          orderId: data.order.orderId,
          paymentId: data.order.paymentId || paymentId,
          amount: Number(data.plan.priceINR),
          currency: 'INR',
          gateway: 'RAZORPAY',
          planName: data.plan.name,
          planType: data.plan.type,
          date: new Date().toLocaleString('en-IN'),
          isSubscription: data.plan.type !== 'one-time',
          autoRenew: Boolean(data.order.autoRenew),
          isTestMode: Boolean(data.order.isTestMode)
        });
        setFailureData(null);
        setCancelledData(null);
      } else {
        setFailureData({
          orderId,
          description: data.error || 'Server payment signature verification failed.'
        });
      }
    } catch {
      setFailureData({
        orderId,
        description: 'Network communication failure during payment signature verification.'
      });
    } finally {
      setProcessing(false);
    }
  };

  const capturePayPalOrderOnServer = async (orderId: string, planId: string) => {
    setProcessing(true);
    setErrorMessage(null);
    setPendingMessage(null);
    try {
      const res = await fetch(apiUrl('/api/paypal/capture-order'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ orderId, planId })
      });
      const data = await res.json();
      if (res.status === 202 || data.status === 'PENDING') {
        setPendingMessage(
          data.message ||
            'Your PayPal payment is pending confirmation. Your plan will activate automatically once PayPal completes verification.'
        );
        setFailureData(null);
        setCancelledData(null);
        if (typeof window !== 'undefined' && window.history?.replaceState) {
          window.history.replaceState({}, '', `/checkout?planId=${encodeURIComponent(planId)}`);
        }
        return;
      }
      if (res.ok && data.success) {
        setSuccessData({
          orderId: data.order.orderId,
          paymentId: data.order.paymentId || orderId,
          amount: Number(data.plan.priceUSD ?? data.order.amount),
          currency: 'USD',
          gateway: 'PAYPAL',
          planName: data.plan.name,
          planType: data.plan.type,
          date: new Date().toLocaleString('en-US'),
          isSubscription: data.plan.type !== 'one-time',
          autoRenew: false,
          isTestMode: Boolean(data.isTestMode || data.order?.isTestMode)
        });
        setFailureData(null);
        setCancelledData(null);
        setPendingMessage(null);
        if (typeof window !== 'undefined' && window.history?.replaceState) {
          window.history.replaceState({}, '', `/checkout?planId=${encodeURIComponent(planId)}`);
        }
      } else {
        setFailureData({
          orderId,
          description: data.error || 'PayPal capture verification failed.'
        });
      }
    } catch {
      setFailureData({
        orderId,
        description: 'Network error while verifying PayPal capture.'
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleInitiatePayment = async () => {
    if (!user || !token) {
      navigate(`/login?redirect=${encodeURIComponent(`/checkout?planId=${selectedPlan.id}`)}`);
      return;
    }

    if (requiresConsentCheckbox && !autoRenewConsent) {
      setErrorMessage('Please accept the recurring billing terms or select a one-time release product.');
      return;
    }

    setProcessing(true);
    setErrorMessage(null);
    setPendingMessage(null);
    setFailureData(null);
    setCancelledData(null);

    try {
      if (activeGateway === 'PAYPAL') {
        const res = await fetch(apiUrl('/api/paypal/create-order'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ planId: selectedPlan.id })
        });
        const orderData = await res.json();
        if (!res.ok || !orderData.success) {
          setErrorMessage(orderData.error || 'Failed to initialize PayPal checkout order.');
          setProcessing(false);
          return;
        }
        if (orderData.approveUrl && !orderData.configPending) {
          window.location.assign(orderData.approveUrl);
          return;
        }
        setPendingSimOrder(orderData);
        setTestModalOpen(true);
        setProcessing(false);
        return;
      }

      // Razorpay (India · INR)
      const res = await fetch(apiUrl('/api/razorpay/create-order'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          planId: selectedPlan.id,
          autoRenewConsent: isSubscription ? autoRenewConsent : false
        })
      });
      const orderData = await res.json();
      if (!res.ok || !orderData.success) {
        setErrorMessage(orderData.error || 'Failed to initialize Razorpay order on server.');
        setProcessing(false);
        return;
      }

      const scriptReady = await loadRazorpayScript();
      const hasRealKeys =
        ctx?.gateways?.razorpay?.isConfigured &&
        orderData.keyId &&
        orderData.keyId !== 'rzp_test_placeholder' &&
        (orderData.keyId.startsWith('rzp_test_') || orderData.keyId.startsWith('rzp_live_'));

      if (scriptReady && hasRealKeys && (window as any).Razorpay) {
        const options = {
          key: orderData.keyId,
          amount: orderData.amountPaise,
          currency: 'INR',
          name: 'Naadferry Music Distribution',
          description: `${selectedPlan.name} – ${selectedPlan.type === 'one-time' ? 'One-time Release' : 'Music Distribution'}`,
          image: '/logo.png',
          order_id: orderData.orderId,
          prefill: { name: user.fullName, email: user.email, contact: '' },
          notes: { planId: selectedPlan.id, planName: selectedPlan.name, userId: user.id },
          theme: { color: '#2563eb' },
          handler: (response: any) => {
            verifyRazorpayPaymentOnServer(
              orderData.orderId,
              response.razorpay_payment_id,
              response.razorpay_signature,
              selectedPlan.id
            );
          },
          modal: {
            ondismiss: () => {
              setProcessing(false);
              setCancelledData({ orderId: orderData.orderId, planName: selectedPlan.name });
              fetch(apiUrl('/api/razorpay/record-cancellation'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ orderId: orderData.orderId })
              });
            }
          }
        };
        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', (resp: any) => {
          setProcessing(false);
          setFailureData({
            orderId: orderData.orderId,
            code: resp.error?.code,
            description: resp.error?.description || 'Your payment was declined by the issuer or cancelled.',
            paymentId: resp.error?.metadata?.payment_id
          });
          fetch(apiUrl('/api/razorpay/record-failure'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({
              orderId: orderData.orderId,
              errorReason: resp.error?.description,
              paymentId: resp.error?.metadata?.payment_id
            })
          });
        });
        rzp.open();
      } else {
        setPendingSimOrder(orderData);
        setTestModalOpen(true);
        setProcessing(false);
      }
    } catch {
      setErrorMessage('Network connection error contacting billing gateway.');
      setProcessing(false);
    }
  };

  const handleCompleteSimulation = async (outcome: 'success' | 'failure' | 'cancel') => {
    if (!pendingSimOrder) return;
    setTestModalOpen(false);
    const isPP = activeGateway === 'PAYPAL' || pendingSimOrder.gateway === 'PAYPAL';

    if (outcome === 'cancel') {
      setCancelledData({ orderId: pendingSimOrder.orderId, planName: selectedPlan.name });
      await fetch(apiUrl(isPP ? '/api/paypal/record-cancellation' : '/api/razorpay/record-cancellation'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ orderId: pendingSimOrder.orderId })
      });
      return;
    }

    if (outcome === 'failure') {
      setFailureData({
        orderId: pendingSimOrder.orderId,
        code: 'PAYMENT_DECLINED',
        description: `Payment authorization declined (${isPP ? 'PayPal' : 'Razorpay'} Sandbox Mode).`
      });
      await fetch(apiUrl(isPP ? '/api/paypal/record-failure' : '/api/razorpay/record-failure'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          orderId: pendingSimOrder.orderId,
          reason: `Payment declined (${isPP ? 'PayPal' : 'Razorpay'} Sandbox Mode).`
        })
      });
      return;
    }

    if (isPP) {
      await capturePayPalOrderOnServer(pendingSimOrder.orderId, selectedPlan.id);
    } else {
      setProcessing(true);
      await verifyRazorpayPaymentOnServer(
        pendingSimOrder.orderId,
        `pay_rzp_test_${Date.now().toString().slice(-8)}`,
        `sig_test_${Date.now()}`,
        selectedPlan.id
      );
    }
  };

  const paypalDiag = ctx?.gateways?.paypal;
  const rzpDiag = ctx?.gateways?.razorpay;

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white">
      <PublicHeader />

      <main className="flex-1 py-12 sm:py-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => navigate('/pricing')}
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors group"
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
              <span>Cancel &amp; Return to Pricing</span>
            </button>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-[11px] font-mono">
              {activeGateway === 'PAYPAL' ? (
                <>
                  <Globe2 className="w-3.5 h-3.5 text-sky-400" />
                  <span className="text-slate-300">PayPal · USD</span>
                  <span
                    className={
                      paypalDiag?.isLive
                        ? 'text-emerald-400 font-semibold'
                        : 'text-amber-400 font-semibold'
                    }
                  >
                    {paypalDiag?.isLive
                      ? 'Live'
                      : paypalDiag?.isConfigured
                        ? 'Sandbox'
                        : 'Config Pending'}
                  </span>
                </>
              ) : (
                <>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${rzpDiag?.isLive ? 'bg-emerald-400' : 'bg-amber-400'}`}
                  />
                  <span className="text-slate-300">Razorpay · INR</span>
                  <span className={rzpDiag?.isLive ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                    {rzpDiag?.isLive ? 'Live' : 'Test Sandbox'}
                  </span>
                </>
              )}
            </div>
          </div>

          {ctxLoading ? (
            <div className="py-16 text-center text-xs font-mono text-slate-400">
              Loading authoritative country pricing &amp; gateway configuration...
            </div>
          ) : successData ? (
            <div className="max-w-2xl mx-auto p-8 sm:p-10 rounded-3xl bg-[#090e1a] border border-emerald-500/40 shadow-2xl shadow-emerald-500/10 text-center">
              <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-5 border border-emerald-500/30">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <span className="text-xs font-mono uppercase tracking-widest text-emerald-400 font-semibold">
                {successData.isTestMode ? 'Sandbox Payment Verified' : 'Payment Authorized & Verified'}
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-white font-display mt-1">
                Payment Successful!
              </h1>
              <p className="text-sm text-slate-300 mt-2 max-w-md mx-auto">
                Your {successData.gateway === 'PAYPAL' ? 'PayPal' : 'Razorpay'} payment for{' '}
                <strong className="text-white">{successData.planName}</strong> has been verified server-side and your plan is now active.
              </p>

              <div className="mt-8 p-6 rounded-2xl bg-slate-900/80 border border-slate-800 text-left space-y-3 text-xs">
                <div className="flex justify-between pb-3 border-b border-slate-800">
                  <span className="text-slate-400">Plan</span>
                  <span className="font-semibold text-white">{successData.planName}</span>
                </div>
                <div className="flex justify-between pb-3 border-b border-slate-800">
                  <span className="text-slate-400">Amount Paid</span>
                  <span className="font-mono text-base font-bold text-emerald-400 tabular-nums">
                    {formatCurrencyAmount(successData.amount, successData.currency)} {successData.currency}
                  </span>
                </div>
                <div className="flex justify-between pb-3 border-b border-slate-800">
                  <span className="text-slate-400">Payment Gateway</span>
                  <span className="font-mono text-slate-200">{successData.gateway}</span>
                </div>
                <div className="flex justify-between pb-3 border-b border-slate-800">
                  <span className="text-slate-400">Transaction / Payment ID</span>
                  <span className="font-mono text-blue-400 break-all">{successData.paymentId}</span>
                </div>
                <div className="flex justify-between pb-3 border-b border-slate-800">
                  <span className="text-slate-400">Order Reference</span>
                  <span className="font-mono text-slate-300 break-all">{successData.orderId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Verified At</span>
                  <span className="font-mono text-slate-300">{successData.date}</span>
                </div>
              </div>

              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  onClick={() => navigate('/dashboard/subscription')}
                  className="w-full sm:w-auto px-6 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>View Subscription &amp; History</span>
                </button>
                <button
                  onClick={() => navigate('/dashboard')}
                  className="w-full sm:w-auto px-6 py-3.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <span>Go to Artist Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : failureData ? (
            <div className="max-w-2xl mx-auto p-8 sm:p-10 rounded-3xl bg-[#090e1a] border border-rose-800/80 shadow-2xl text-center">
              <div className="w-16 h-16 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto mb-5 border border-rose-500/30">
                <XCircle className="w-9 h-9" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white font-display">
                Payment Failed or Declined
              </h1>
              <p className="text-sm text-slate-300 mt-2 max-w-md mx-auto">
                {failureData.description || 'The transaction could not be completed. No plan was activated.'}
              </p>
              <div className="mt-6 p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs text-left max-w-md mx-auto space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-400">Order ID</span>
                  <span className="font-mono text-slate-300">{failureData.orderId}</span>
                </div>
              </div>
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  onClick={handleInitiatePayment}
                  disabled={processing}
                  className="w-full sm:w-auto px-6 py-3.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Retry Payment</span>
                </button>
                <button
                  onClick={() => navigate('/pricing')}
                  className="w-full sm:w-auto px-5 py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold border border-slate-700"
                >
                  Back to Plans
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-8">
                <span className="text-xs font-mono uppercase tracking-widest text-blue-400">
                  Secure {activeGateway === 'PAYPAL' ? 'PayPal International' : 'Razorpay India'} Checkout
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-white font-display mt-1">
                  Review &amp; Authorize Order
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Country from approved Artist Profile:{' '}
                  <strong className="text-white">
                    {ctx?.pricingContext?.country || user?.artistProfile?.country || user?.country}
                  </strong>{' '}
                  · Billed in <strong className="text-white">{activeCurrency}</strong> via{' '}
                  <strong className="text-blue-400">{activeGateway === 'PAYPAL' ? 'PayPal' : 'Razorpay'}</strong>.
                </p>
              </div>

              {queryPlanMismatch && (
                <div className="mb-6 p-4 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    The requested plan does not belong to your approved profile country ({activeRegion}). Showing your eligible {activeCurrency} plan instead.
                  </span>
                </div>
              )}

              {activeGateway === 'PAYPAL' && paypalDiag && !paypalDiag.isLive && (
                <div className="mb-6 p-4 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{paypalDiag.eligibilityNotice}</span>
                </div>
              )}

              {cancelledData && (
                <div className="mb-6 p-4 rounded-xl bg-slate-900 border border-amber-800/60 text-xs text-amber-300 flex items-center justify-between">
                  <span>
                    Checkout for <strong>{cancelledData.planName}</strong> was cancelled. You can resume whenever ready.
                  </span>
                  <button onClick={() => setCancelledData(null)} className="underline text-slate-400 hover:text-white">
                    Dismiss
                  </button>
                </div>
              )}

              {pendingMessage && (
                <div className="mb-6 p-4 rounded-xl bg-sky-950/35 border border-sky-500/50 text-xs text-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-sky-300">Payment Pending Confirmation</div>
                      <p className="text-sky-100/90 mt-0.5 leading-relaxed">{pendingMessage}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => navigate('/dashboard/subscription')}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-sky-600/30 hover:bg-sky-600/50 border border-sky-400/40 text-sky-100 font-semibold transition-colors"
                  >
                    View Subscription
                  </button>
                </div>
              )}

              {errorMessage && (
                <div className="mb-6 p-4 rounded-xl bg-rose-950/40 border border-rose-800/80 text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-7 space-y-6">
                  <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
                    <div className="flex items-start justify-between pb-4 border-b border-slate-800">
                      <div>
                        <span className="text-xs font-mono uppercase tracking-wider text-blue-400 font-semibold">
                          {selectedPlan.type === 'one-time' ? 'One-Time Release' : `${selectedPlan.type} Subscription`}
                        </span>
                        <h2 className="text-xl font-bold text-white font-display mt-1">{selectedPlan.name}</h2>
                        <p className="text-xs text-slate-400 mt-1">{selectedPlan.allowance}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-2xl font-bold font-mono text-white tabular-nums">{formattedPrice}</span>
                        <div className="text-[11px] text-slate-400">
                          {activeCurrency} · {selectedPlan.billingText}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{selectedPlan.description}</p>

                    <div className="pt-3 border-t border-slate-800">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 block mb-2">
                        Included Features
                      </span>
                      <ul className="space-y-2 text-xs text-slate-300">
                        {selectedPlan.features.slice(0, 6).map((feat, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {isSubscription ? (
                      activeGateway === 'PAYPAL' ? (
                        <div className="mt-4 p-4 rounded-xl bg-sky-950/20 border border-sky-800/50 text-xs text-slate-300 space-y-1.5">
                          <div className="font-semibold text-sky-300 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5" />
                            <span>Manual Renewal Policy</span>
                          </div>
                          <p className="text-[11px] leading-relaxed">
                            International USD subscriptions use <strong>manual renewal</strong> before the expiry date ({selectedPlan.type === 'annual' ? '12 months' : '30 days'}). Your PayPal account will <strong>not</strong> be charged automatically.
                          </p>
                        </div>
                      ) : (
                        <div className="mt-4 p-4 rounded-xl bg-blue-950/20 border border-blue-900/60 space-y-3">
                          <span className="text-xs font-semibold text-blue-300 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5" />
                            <span>Subscription &amp; Renewal Authorization</span>
                          </span>
                          <p className="text-[11px] text-slate-300 leading-relaxed">
                            Your selected plan bills at <strong className="text-white">{formattedPrice} {selectedPlan.billingText}</strong>. Cancel anytime from your artist dashboard with zero penalty.
                          </p>
                          <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                            <input
                              type="checkbox"
                              checked={autoRenewConsent}
                              onChange={(e) => setAutoRenewConsent(e.target.checked)}
                              className="mt-0.5 rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-blue-500 h-4 w-4"
                            />
                            <span className="text-xs text-slate-200 select-none">
                              I authorize Naadferry Music Distribution to bill {formattedPrice} {selectedPlan.billingText} until cancelled.
                            </span>
                          </label>
                        </div>
                      )
                    ) : (
                      <div className="mt-4 p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 flex items-center gap-2">
                        <BadgeCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>
                          <strong>One-Time Payment:</strong> Billed once at {formattedPrice} {activeCurrency}. No automatic renewal.
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-6">
                  <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono">
                      Pricing Summary
                    </h3>
                    <div className="space-y-3 text-xs text-slate-300">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Plan Rate</span>
                        <span className="font-mono text-white tabular-nums">
                          {formattedPrice} {activeCurrency}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Payment Gateway</span>
                        <span className="font-mono text-blue-300">
                          {activeGateway === 'PAYPAL' ? 'PayPal Checkout' : 'Razorpay Checkout'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Taxes &amp; Barcode Fees</span>
                        <span className="font-mono text-slate-300 text-right">
                          {activeGateway === 'PAYPAL' ? 'Applicable at checkout' : 'Included'}
                        </span>
                      </div>
                      <div className="pt-3 border-t border-slate-800 flex justify-between text-sm font-bold text-white">
                        <span>Final Payable</span>
                        <span className="font-mono text-xl text-blue-400 tabular-nums">
                          {formattedPrice}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={handleInitiatePayment}
                      disabled={processing || (requiresConsentCheckbox && !autoRenewConsent)}
                      className={`w-full py-4 rounded-xl text-sm font-semibold text-white transition-all flex items-center justify-center gap-2 disabled:opacity-50 ${
                        activeGateway === 'PAYPAL'
                          ? 'bg-sky-600 hover:bg-sky-500 shadow-lg shadow-sky-600/25'
                          : 'bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/25'
                      }`}
                    >
                      <Lock className="w-4 h-4" />
                      <span>
                        {processing
                          ? 'Contacting Gateway...'
                          : activeGateway === 'PAYPAL'
                            ? `Pay ${formattedPrice} USD with PayPal`
                            : `Pay ${formattedPrice} INR with Razorpay`}
                      </span>
                    </button>

                    <div className="pt-4 border-t border-slate-800/80 space-y-2 text-[11px] text-slate-400">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>
                          {activeGateway === 'PAYPAL'
                            ? 'Server-verified PayPal capture & webhook signature checks'
                            : 'Server-side HMAC-SHA256 signature verification'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CreditCard className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <span>
                          {activeGateway === 'PAYPAL'
                            ? 'International cards & PayPal balance (USD)'
                            : 'UPI, Credit/Debit Cards, Net Banking & Wallets (INR)'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {testModalOpen && pendingSimOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" onClick={() => handleCompleteSimulation('cancel')} />
          <div className="relative w-full max-w-md bg-[#0b1120] border border-blue-500/50 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white font-display">
                {activeGateway === 'PAYPAL' ? 'PayPal Sandbox Simulator' : 'Razorpay Test Simulator'}
              </h3>
              <span className="text-[10px] font-mono uppercase bg-amber-950 text-amber-300 px-2 py-0.5 rounded border border-amber-800">
                {activeGateway === 'PAYPAL' && paypalDiag && !paypalDiag.isConfigured ? 'Config Pending' : 'Sandbox'}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Test the complete server-side order verification lifecycle without charging real funds:
            </p>
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400">Order ID:</span>
                <span className="text-blue-400 truncate max-w-[200px]">{pendingSimOrder.orderId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Plan:</span>
                <span className="text-white">{selectedPlan.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Payable:</span>
                <span className="text-emerald-400 font-bold">
                  {formattedPrice} {activeCurrency}
                </span>
              </div>
            </div>
            <div className="space-y-2 pt-2">
              <button
                onClick={() => handleCompleteSimulation('success')}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Simulate Verified Payment</span>
              </button>
              <button
                onClick={() => handleCompleteSimulation('failure')}
                className="w-full py-2 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-800/60 rounded-xl text-xs font-semibold"
              >
                Simulate Payment Decline
              </button>
              <button
                onClick={() => handleCompleteSimulation('cancel')}
                className="w-full py-2 text-slate-400 hover:text-white text-xs"
              >
                Cancel Checkout
              </button>
            </div>
          </div>
        </div>
      )}

      <PublicFooter />
    </div>
  );
};
