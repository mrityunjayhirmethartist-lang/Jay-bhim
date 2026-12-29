import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { labelFetch } from './labelApi';
import type { LabelPermissionKey } from './labelNavConfig';

export interface LabelContextState {
  loading: boolean;
  error: string | null;
  accessDenied: boolean;
  labelOwnerId: string | null;
  labelName: string;
  role: string;
  isOwner: boolean;
  permissions: Partial<Record<LabelPermissionKey, boolean>>;
  can: (perm?: LabelPermissionKey) => boolean;
  refresh: () => Promise<void>;
}

const LabelContext = createContext<LabelContextState>({
  loading: true,
  error: null,
  accessDenied: false,
  labelOwnerId: null,
  labelName: 'Label Dashboard',
  role: '',
  isOwner: false,
  permissions: {},
  can: () => false,
  refresh: async () => {}
});

export const LabelProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);
  const [labelOwnerId, setLabelOwnerId] = useState<string | null>(null);
  const [labelName, setLabelName] = useState('Label Dashboard');
  const [role, setRole] = useState('');
  const [isOwner, setIsOwner] = useState(false);
  const [permissions, setPermissions] = useState<Partial<Record<LabelPermissionKey, boolean>>>({});

  const refresh = useCallback(async () => {
    if (!token || !user) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    setAccessDenied(false);
    try {
      const data = await labelFetch(token, '/api/label/context');
      setLabelOwnerId(data.labelOwnerId || null);
      setLabelName(data.labelName || 'Label Dashboard');
      setRole(data.role || '');
      setIsOwner(Boolean(data.isOwner));
      setPermissions(data.permissions || {});
    } catch (err: any) {
      if (err?.status === 403) setAccessDenied(true);
      setError(err?.message || 'Unable to load Label Dashboard context.');
    } finally {
      setLoading(false);
    }
  }, [token, user]);

  useEffect(() => { refresh(); }, [refresh]);

  const can = useCallback((perm?: LabelPermissionKey) => {
    if (!perm) return true;
    if (isOwner) return true;
    return Boolean(permissions[perm]);
  }, [isOwner, permissions]);

  return (
    <LabelContext.Provider value={{ loading, error, accessDenied, labelOwnerId, labelName, role, isOwner, permissions, can, refresh }}>
      {children}
    </LabelContext.Provider>
  );
};

export function useLabelContext() {
  return useContext(LabelContext);
}
