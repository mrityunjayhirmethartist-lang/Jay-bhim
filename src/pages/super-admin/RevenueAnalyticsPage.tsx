import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import { IndianRupee, DollarSign, CheckCircle2, Clock, XCircle, RotateCcw } from 'lucide-react';
import { ExecutiveReportsPanel } from '../../components/admin/CommandCenterViews';
import { computeRevenueAnalytics } from '../../components/admin/superAdminAnalytics';

interface RevenueAnalyticsPageProps {
  token: string | null;
  includeTest: boolean;
  orders: any[];
  subscriptions: any[];
  paymentSummary: Record<string, any> | null;
  financialGovernance: Record<string, any> | null;
  dataUnavailable: boolean;
  showToast: (type: 'ok' | 'err', text: string) => void;
}

export const RevenueAnalyticsPage: React.FC<RevenueAnalyticsPageProps> = ({
  token,
  includeTest,
  orders,
  subscriptions,
  paymentSummary,
  financialGovernance,
  dataUnavailable,
  showToast
}) => {
  const [trendCurrency, setTrendCurrency] = useState<'INR' | 'USD'>('INR');

  const summary = useMemo(
    () => computeRevenueAnalytics(orders, subscriptions, paymentSummary, financialGovernance),
    [orders, subscriptions, paymentSummary, financialGovernance]
  );

  const hasTrendData = summary.monthlyTrend.some(p =>
    trendCurrency === 'INR' ? p.revenueINR > 0 : p.revenueUSD > 0
  );

  return (
    <div className="space-y-6" data-testid="super-admin-revenue-analytics">
      <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#d4af37]">Verified Financial Telemetry</p>
          <h1 className="text-xl font-bold text-white mt-0.5">Revenue Analytics</h1>
          <p className="text-xs text-slate-400 mt-1">
            INR and USD verified revenue, order status distribution, subscription cadence, payment gateways, and royalty payout governance.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090a0e] border border-white/[0.08] shrink-0">
          {(['INR', 'USD'] as const).map(cur => (
            <button
              key={cur}
              type="button"
              onClick={() => setTrendCurrency(cur)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                trendCurrency === cur
                  ? 'bg-[#d4af37] text-[#090a0e] font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {cur === 'INR' ? 'INR (₹)' : 'USD ($)'}
            </button>
          ))}
        </div>
      </div>

      {/* Separated INR / USD Revenue & Order KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-2xl bg-[#111319] border border-[#d4af37]/35">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-400">Verified Revenue (INR)</p>
            <IndianRupee className="w-3.5 h-3.5 text-[#d4af37]" />
          </div>
          <p className="text-xl font-bold tabular-nums text-[#f0cf65] mt-1.5">
            {dataUnavailable ? '—' : `₹${summary.totalRevenueINR.toLocaleString('en-IN')}`}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#111319] border border-[#d4af37]/35">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-400">Verified Revenue (USD)</p>
            <DollarSign className="w-3.5 h-3.5 text-[#d4af37]" />
          </div>
          <p className="text-xl font-bold tabular-nums text-[#f0cf65] mt-1.5">
            {dataUnavailable ? '—' : `$${summary.totalRevenueUSD.toFixed(2)}`}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-400">Paid Orders</p>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <p className="text-xl font-bold tabular-nums text-white mt-1.5">
            {dataUnavailable ? '—' : summary.paidOrders.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-400">Pending Payments</p>
            <Clock className="w-3.5 h-3.5 text-amber-300" />
          </div>
          <p className="text-xl font-bold tabular-nums text-white mt-1.5">
            {dataUnavailable ? '—' : summary.pendingPayments.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-400">Failed / Cancelled</p>
            <XCircle className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <p className="text-xl font-bold tabular-nums text-white mt-1.5">
            {dataUnavailable ? '—' : summary.failedPayments.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-400">Refunds &amp; Disputes</p>
            <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="text-xl font-bold tabular-nums text-white mt-1.5">
            {dataUnavailable
              ? '—'
              : `${summary.refundedOrders.toLocaleString('en-IN')} / ${summary.disputedOrders.toLocaleString('en-IN')}`}
          </p>
        </div>
      </div>

      {/* Monthly Revenue Trend & Purchase Cadence Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-white">
              Monthly Verified Revenue ({trendCurrency}) · Last 6 Months
            </h2>
            <span className="text-xs text-slate-400">Strict currency separation</span>
          </div>
          {!hasTrendData ? (
            <div className="h-64 flex items-center justify-center rounded-xl bg-[#090a0e] border border-white/[0.06] text-xs text-slate-500">
              No verified {trendCurrency} payments recorded in the last 6 months.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    formatter={(val: any) =>
                      trendCurrency === 'INR'
                        ? `₹${Number(val || 0).toLocaleString('en-IN')}`
                        : `$${Number(val || 0).toFixed(2)}`
                    }
                    contentStyle={{
                      backgroundColor: '#111319',
                      borderColor: 'rgba(212,175,55,0.4)',
                      borderRadius: '12px',
                      fontSize: 12
                    }}
                  />
                  <Bar
                    dataKey={trendCurrency === 'INR' ? 'revenueINR' : 'revenueUSD'}
                    fill="#d4af37"
                    radius={[4, 4, 0, 0]}
                    name={`Revenue (${trendCurrency})`}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="text-sm font-semibold text-white">Plan &amp; Billing Cadence Breakdown</h2>
            <span className="text-slate-400 tabular-nums">
              {summary.activeSubscriptionsCount.toLocaleString('en-IN')} active subscriptions
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                title: 'One-Time Purchases',
                count: summary.oneTimePurchasesCount,
                inr: summary.oneTimeRevenueINR,
                usd: summary.oneTimeRevenueUSD
              },
              {
                title: 'Monthly Plans',
                count: summary.monthlySubscriptionsCount,
                inr: summary.monthlyRevenueINR,
                usd: summary.monthlyRevenueUSD
              },
              {
                title: 'Yearly Plans',
                count: summary.yearlySubscriptionsCount,
                inr: summary.yearlyRevenueINR,
                usd: summary.yearlyRevenueUSD
              }
            ].map(item => (
              <div key={item.title} className="p-4 rounded-xl bg-[#090a0e] border border-white/[0.06] space-y-1.5">
                <p className="text-slate-400">{item.title}</p>
                <p className="text-lg font-bold tabular-nums text-white">{item.count} paid</p>
                <p className="text-[#f0cf65] tabular-nums font-medium">
                  ₹{item.inr.toLocaleString('en-IN')}
                </p>
                <p className="text-slate-300 tabular-nums">
                  ${item.usd.toFixed(2)} USD
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="p-4 rounded-xl bg-[#090a0e] border border-white/[0.06] space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-white">Razorpay (INR)</span>
                <span className="text-[#f0cf65] font-bold tabular-nums">
                  ₹{summary.razorpayStats.revenueINR.toLocaleString('en-IN')}
                </span>
              </div>
              <p className="text-slate-400 tabular-nums">
                {summary.razorpayStats.paidOrders} paid · {summary.razorpayStats.pendingOrders} pending · {summary.razorpayStats.failedOrders} failed · {summary.razorpayStats.refundedOrders} refunded
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#090a0e] border border-white/[0.06] space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-white">PayPal (USD)</span>
                <span className="text-[#f0cf65] font-bold tabular-nums">
                  ${summary.paypalStats.revenueUSD.toFixed(2)}
                </span>
              </div>
              <p className="text-slate-400 tabular-nums">
                {summary.paypalStats.paidOrders} paid · {summary.paypalStats.pendingOrders} pending · {summary.paypalStats.failedOrders} failed · {summary.paypalStats.refundedOrders} refunded
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Artist Payouts & Royalty Ledger Summary */}
      <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Artist Royalties &amp; Payouts Overview</h2>
            <p className="text-slate-400 mt-0.5">
              Verified DSP statement clearing and artist settlement balances.
            </p>
          </div>
          <span className="text-slate-400 tabular-nums">
            {summary.royaltySummary.statementsCount.toLocaleString('en-IN')} DSP statements · {summary.royaltySummary.verifiedStreams.toLocaleString('en-IN')} verified streams
          </span>
        </div>

        {!summary.royaltySummary.hasData ? (
          <p className="text-slate-500">Loading artist royalty governance telemetry...</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Cleared Royalty Balance', value: `₹${summary.royaltySummary.totalClearedINR.toLocaleString('en-IN')}` },
              { label: 'Pending Clearance', value: `₹${summary.royaltySummary.totalInClearanceINR.toLocaleString('en-IN')}` },
              { label: 'Completed Artist Payouts', value: `₹${summary.royaltySummary.totalPaidOutINR.toLocaleString('en-IN')}` },
              {
                label: 'Pending Settlement Queue',
                value: `${summary.royaltySummary.pendingPayoutsCount} (₹${summary.royaltySummary.pendingPayoutsINR.toLocaleString('en-IN')})`
              }
            ].map(r => (
              <div key={r.label} className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.06]">
                <p className="text-slate-400">{r.label}</p>
                <p className="text-base font-bold tabular-nums text-[#f0cf65] mt-1">{r.value}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Revenue Report Export Only */}
      <ExecutiveReportsPanel
        token={token}
        includeTest={includeTest}
        showToast={showToast}
        allowedTypes={['revenue', 'royalties', 'payments', 'orders']}
        defaultType="revenue"
        title="Financial, Royalty, Payment & Order Reports"
      />
    </div>
  );
};
