import React, { useState } from 'react';
import { Clock, Lock, CheckCircle2, FileText, RefreshCw, LogOut, LifeBuoy } from 'lucide-react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';

export const ApprovalPendingPage: React.FC = () => {
  const { user, refreshSession, logout } = useAuth();
  const { navigate } = useRouter();
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const access = user?.artistAccess;
  const submittedAt = access?.submittedAt
    ? new Date(access.submittedAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : null;

  const handleCheckStatus = async () => {
    setChecking(true);
    setNotice(null);
    try {
      const updated = await refreshSession();
      const state = updated?.accessState || updated?.artistAccess?.state;
      if (state === 'APPROVED' || updated?.isProfileApproved) {
        navigate('/dashboard', { replace: true });
        return;
      }
      if (state === 'REJECTED') {
        navigate('/dashboard/profile', { replace: true });
        return;
      }
      setNotice('Your profile is still awaiting Super Admin approval. You will receive an email once reviewed.');
    } finally {
      setChecking(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <DashboardLayout title="Approval Pending">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="p-7 sm:p-9 rounded-2xl bg-[#090e1a] border border-blue-500/30 shadow-2xl space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-blue-500/15 border border-blue-500/40 flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6 text-blue-400" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white font-display">
                  Artist Profile Awaiting Approval
                </h1>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed max-w-xl">
                  Thank you for completing your Artist Profile. Our Super Admin team is reviewing your
                  identity details before unlocking uploads, distribution plans, and payments.
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-lg bg-blue-950/60 border border-blue-500/40 text-xs font-semibold text-blue-300 whitespace-nowrap">
              {access?.displayStatus === 'Under Review' ? 'Under Review' : 'Pending Approval'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-slate-400">Account Email</div>
              <div className="text-white font-semibold mt-1 truncate">{user?.email || '—'}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-slate-400">Profile Completion</div>
              <div className="text-emerald-400 font-bold font-mono mt-1 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {access?.completionPercent ?? user?.profileCompletion ?? 100}% Complete
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-slate-400">
                {access?.isResubmission ? `Resubmitted (#${access.resubmissionCount})` : 'Submitted Date'}
              </div>
              <div className="text-white font-medium mt-1 tabular-nums">
                {submittedAt || 'Recently submitted'}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5">
            <div className="text-xs font-semibold text-amber-300 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5" />
              Actions Locked Until Super Admin Approval
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-400">
              <li>• Uploading audio masters &amp; cover artwork</li>
              <li>• Creating or submitting music releases</li>
              <li>• Purchasing distribution plans &amp; payments</li>
              <li>• Activating monthly subscriptions</li>
              <li>• Paid distribution services &amp; smart links</li>
              <li>• Royalty exports &amp; payout requests</li>
            </ul>
          </div>

          {notice && (
            <div className="p-3.5 rounded-xl bg-blue-950/40 border border-blue-800/70 text-xs text-blue-200">
              {notice}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCheckStatus}
                disabled={checking}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                {checking ? 'Checking...' : 'Check Approval Status'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard/profile')}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-2"
              >
                <FileText className="w-3.5 h-3.5" />
                View Submitted Profile
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard/support')}
                className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 text-xs font-medium inline-flex items-center gap-2"
              >
                <LifeBuoy className="w-3.5 h-3.5" />
                Support
              </button>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2.5 rounded-xl text-rose-400 hover:bg-rose-950/30 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log Out
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
