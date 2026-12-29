import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { LabelLayout } from '../../components/label/LabelLayout';
import { useLabelContext } from '../../components/label/LabelContext';
import {
  EmptyState,
  ErrorBanner,
  LabelCard,
  LoadingBlock,
  PageHeader,
  StatTile,
  StatusBadge,
  SuccessBanner,
  formatShortDate,
  labelFetch
} from '../../components/label/labelApi';
import { KeyRound, Lock, Save, ShieldCheck, UserCheck, UserPlus, Users } from 'lucide-react';

const ROLE_OPTIONS = [
  { value: 'MANAGER', label: 'Manager', desc: 'Manages artists, catalogue, royalties, rights & transfers (no payout settlement or role editing).' },
  { value: 'CATALOGUE_MANAGER', label: 'Catalogue Manager', desc: 'Handles catalogue, bulk release uploads, metadata updates, and transfer requests.' },
  { value: 'FINANCE_MANAGER', label: 'Finance Manager', desc: 'Manages royalty splits, reports, and artist payout settlements.' },
  { value: 'VIEWER', label: 'Viewer (Read-Only)', desc: 'Read-only access to roster, catalogue, royalties, team, analytics & audit logs.' }
] as const;

const PERMISSION_LABELS: Record<string, string> = {
  'artists:read': 'View Artists & Invitations',
  'artists:invite': 'Invite / Cancel Artist Invitations',
  'artists:manage': 'Manage Artist Profiles & Status',
  'catalogue:read': 'View Label Catalogue',
  'catalogue:bulk': 'Bulk Upload & Bulk Metadata Edit',
  'royalties:read': 'View Royalties & Reports',
  'royalties:manage': 'Create / Edit Revenue Splits',
  'payouts:manage': 'Record & Settle Artist Payouts',
  'team:read': 'View Team & Roles',
  'team:manage': 'Invite / Manage Team Members',
  'roles:manage': 'Edit Role Permissions (Owner Only)',
  'analytics:read': 'View Reports & Analytics',
  'rights:read': 'View Rights Records',
  'rights:manage': 'Create / Update Rights Records',
  'agreements:read': 'View Artist Agreements',
  'agreements:manage': 'Create / Update Agreements',
  'transfers:read': 'View Transfer Requests',
  'transfers:create': 'Submit Transfer Requests',
  'audit:read': 'View Activity & Change History'
};

export const LabelTeamMembersPage: React.FC = () => {
  const { token } = useAuth();
  const { navigate } = useRouter();
  const { can, isOwner } = useLabelContext();
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await labelFetch(token, '/api/label/team');
      setMembers(data.members || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load team members.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpdateMember = async (member: any, patch: { role?: string; status?: string }) => {
    if (!token || member.role === 'OWNER') return;
    setUpdatingId(member.id);
    setError(null);
    setSuccess(null);
    try {
      await labelFetch(token, `/api/label/team/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch)
      });
      setSuccess(`Updated ${member.fullName}.`);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to update team member.');
    } finally {
      setUpdatingId(null);
    }
  };

  const activeCount = members.filter((m) => m.status === 'ACTIVE').length;
  const suspendedCount = members.filter((m) => m.status === 'SUSPENDED').length;

  return (
    <LabelLayout title="Team Members">
      <PageHeader
        title="Team Members"
        subtitle="Manage label staff access, assigned roles, and account statuses."
        actions={
          can('team:manage') ? (
            <button
              type="button"
              onClick={() => navigate('/label/team/invite')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              <UserPlus className="w-4 h-4" />
              <span>Invite Team Member</span>
            </button>
          ) : undefined
        }
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatTile label="Total Members" value={members.length} icon={Users} tone="blue" />
        <StatTile label="Active Access" value={activeCount} icon={UserCheck} tone="emerald" />
        <StatTile label="Suspended" value={suspendedCount} icon={ShieldCheck} tone="rose" />
      </div>

      <LabelCard>
        {loading ? (
          <LoadingBlock label="Loading team roster..." />
        ) : members.length === 0 ? (
          <EmptyState
            title="No team members yet"
            description="Invite managers, catalogue staff, finance leads, or read-only viewers to collaborate on your label."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                  <th className="pb-3 pr-4">Member</th>
                  <th className="pb-3 pr-4">Role</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Invited / Joined</th>
                  {(can('team:manage') || isOwner) && <th className="pb-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-white">{m.fullName}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{m.email}</div>
                    </td>
                    <td className="py-3 pr-4">
                      {m.role === 'OWNER' || !can('team:manage') ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-950/60 border border-blue-800/60 text-blue-300 font-mono text-[10px] font-semibold">
                          {m.role === 'OWNER' && <Lock className="w-3 h-3" />}
                          {String(m.role).replace(/_/g, ' ')}
                        </span>
                      ) : (
                        <select
                          value={m.role}
                          disabled={updatingId === m.id}
                          onChange={(e) => handleUpdateMember(m, { role: e.target.value })}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                        >
                          {ROLE_OPTIONS.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={m.status} />
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-slate-400">
                      {formatShortDate(m.joinedAt || m.invitedAt)}
                    </td>
                    {(can('team:manage') || isOwner) && (
                      <td className="py-3 text-right whitespace-nowrap space-x-2">
                        {m.role === 'OWNER' ? (
                          <span className="text-[11px] text-slate-500 font-mono">Primary Owner</span>
                        ) : (
                          <>
                            {m.status === 'ACTIVE' ? (
                              <button
                                type="button"
                                disabled={updatingId === m.id}
                                onClick={() => handleUpdateMember(m, { status: 'SUSPENDED' })}
                                className="px-2.5 py-1 rounded-lg bg-amber-950/50 border border-amber-800/70 text-amber-300 text-[11px] font-semibold hover:bg-amber-900/50 disabled:opacity-50"
                              >
                                Suspend
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={updatingId === m.id}
                                onClick={() => handleUpdateMember(m, { status: 'ACTIVE' })}
                                className="px-2.5 py-1 rounded-lg bg-emerald-950/50 border border-emerald-800/70 text-emerald-300 text-[11px] font-semibold hover:bg-emerald-900/50 disabled:opacity-50"
                              >
                                Activate
                              </button>
                            )}
                            {m.status !== 'REMOVED' && (
                              <button
                                type="button"
                                disabled={updatingId === m.id}
                                onClick={() => handleUpdateMember(m, { status: 'REMOVED' })}
                                className="px-2.5 py-1 rounded-lg bg-rose-950/50 border border-rose-800/70 text-rose-300 text-[11px] font-semibold hover:bg-rose-900/50 disabled:opacity-50"
                              >
                                Remove
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};

export const LabelInviteTeamMemberPage: React.FC = () => {
  const { token } = useAuth();
  const { navigate } = useRouter();
  const { can } = useLabelContext();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<string>('CATALOGUE_MANAGER');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await labelFetch(token, '/api/label/team/invite', {
        method: 'POST',
        body: JSON.stringify({ fullName: fullName.trim(), email: email.trim(), role })
      });
      setSuccess(`Team member ${fullName.trim()} added with ${role.replace(/_/g, ' ')} access.`);
      setFullName('');
      setEmail('');
    } catch (err: any) {
      setError(err?.message || 'Failed to invite team member.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LabelLayout title="Invite Team Member">
      <PageHeader
        title="Invite Team Member"
        subtitle="Grant scoped, role-based access to collaborate inside your Label Dashboard."
        actions={
          <button
            type="button"
            onClick={() => navigate('/label/team/members')}
            className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold"
          >
            Back to Team Members
          </button>
        }
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      {!can('team:manage') ? (
        <LabelCard>
          <EmptyState
            title="Permission Required"
            description="Only the Label Owner or a role with team management access can invite new team members."
          />
        </LabelCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <LabelCard className="lg:col-span-2">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rohan Mehta"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Work Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="member@yourlabel.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Assigned Role *</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting || !fullName.trim() || !email.trim()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{submitting ? 'Adding Member...' : 'Add Team Member'}</span>
                </button>
              </div>
            </form>
          </LabelCard>

          <LabelCard>
            <h2 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-400" />
              Role Guide
            </h2>
            <div className="space-y-3">
              {ROLE_OPTIONS.map((r) => (
                <div
                  key={r.value}
                  className={`p-3 rounded-xl border text-xs ${
                    role === r.value ? 'bg-blue-950/40 border-blue-700/60' : 'bg-slate-900/50 border-slate-800'
                  }`}
                >
                  <div className="font-semibold text-white">{r.label}</div>
                  <p className="text-[11px] text-slate-400 mt-1">{r.desc}</p>
                </div>
              ))}
            </div>
          </LabelCard>
        </div>
      )}
    </LabelLayout>
  );
};

export const LabelRolesPermissionsPage: React.FC = () => {
  const { token } = useAuth();
  const [allPermissions, setAllPermissions] = useState<string[]>([]);
  const [roles, setRoles] = useState<Array<{ role: string; permissions: Record<string, boolean>; updatedByEmail?: string | null; updatedAt?: string | null }>>([]);
  const [canEditRoles, setCanEditRoles] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingRole, setSavingRole] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await labelFetch(token, '/api/label/roles');
      setAllPermissions(data.allPermissions || []);
      setRoles(data.roles || []);
      setCanEditRoles(Boolean(data.canEditRoles));
    } catch (err: any) {
      setError(err?.message || 'Unable to load role permissions.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const togglePerm = (roleName: string, permKey: string) => {
    if (!canEditRoles || permKey === 'roles:manage') return;
    setRoles((prev) =>
      prev.map((r) =>
        r.role === roleName ? { ...r, permissions: { ...r.permissions, [permKey]: !r.permissions[permKey] } } : r
      )
    );
  };

  const handleSaveRole = async (roleObj: { role: string; permissions: Record<string, boolean> }) => {
    if (!token || !canEditRoles) return;
    setSavingRole(roleObj.role);
    setError(null);
    setSuccess(null);
    try {
      await labelFetch(token, `/api/label/roles/${roleObj.role}`, {
        method: 'PUT',
        body: JSON.stringify({ permissions: roleObj.permissions })
      });
      setSuccess(`Saved permissions for ${roleObj.role.replace(/_/g, ' ')}.`);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to save role permissions.');
    } finally {
      setSavingRole(null);
    }
  };

  return (
    <LabelLayout title="Roles & Permissions">
      <PageHeader
        title="Roles & Permissions Matrix"
        subtitle="Control granular backend-enforced permissions per role. Only the Label Owner can modify this matrix."
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      {!canEditRoles && !loading && (
        <div className="mb-4 p-3.5 rounded-xl bg-amber-950/35 border border-amber-800/60 text-amber-200 text-xs flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0 text-amber-400" />
          <span>Read-only view: Only the Label Owner can update role permissions.</span>
        </div>
      )}

      <LabelCard>
        {loading ? (
          <LoadingBlock label="Loading permission matrix..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                  <th className="pb-3 pr-4 min-w-[240px]">Permission</th>
                  {roles.map((r) => (
                    <th key={r.role} className="pb-3 px-3 text-center whitespace-nowrap">
                      <div className="text-white font-semibold">{r.role.replace(/_/g, ' ')}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {allPermissions.map((permKey) => (
                  <tr key={permKey} className="hover:bg-slate-900/40">
                    <td className="py-2.5 pr-4">
                      <div className="text-slate-200 font-medium">{PERMISSION_LABELS[permKey] || permKey}</div>
                      <div className="text-[10px] font-mono text-slate-500">{permKey}</div>
                    </td>
                    {roles.map((r) => {
                      const locked = permKey === 'roles:manage';
                      const checked = Boolean(r.permissions?.[permKey]);
                      return (
                        <td key={`${r.role}_${permKey}`} className="py-2.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!canEditRoles || locked}
                            onChange={() => togglePerm(r.role, permKey)}
                            className="w-4 h-4 accent-blue-500 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              {canEditRoles && (
                <tfoot>
                  <tr className="border-t border-slate-800">
                    <td className="pt-4 text-[11px] text-slate-400">Save changes per role</td>
                    {roles.map((r) => (
                      <td key={`save_${r.role}`} className="pt-4 px-2 text-center">
                        <button
                          type="button"
                          disabled={savingRole === r.role}
                          onClick={() => handleSaveRole(r)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold disabled:opacity-50"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{savingRole === r.role ? 'Saving...' : 'Save'}</span>
                        </button>
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};
