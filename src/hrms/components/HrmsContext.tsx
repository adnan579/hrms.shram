'use client';

import type React from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  HRMS_TRANSLATIONS,
  type HrmsDictionary,
  type HrmsLocale,
} from '../i18n/hrmsTranslations';

export type HrmsRole =
  | 'COMPANY_OWNER'
  | 'HR_PAYROLL_ADMIN'
  | 'PLANT_MANAGER'
  | 'SUPERVISOR'
  | 'EMPLOYEE';

export type HrmsSite = {
  id: string;
  site_code: string;
  name: string;
  state_code: string;
  city: string;
  address: string;
  geofence_lat: number | string;
  geofence_lng: number | string;
  geofence_radius_meters: number;
  is_active: boolean;
};

export type HrmsTenant = {
  id: string;
  slug: string;
  company_name: string;
  gstin: string | null;
  primary_state_code: string;
  plan_tier: string;
  subscription_status: string;
  included_seats: number;
  shramkart_employer_id: string | null;
};

export type HrmsSession = {
  sessionId: string;
  tenantId: string;
  membershipId: string;
  role: HrmsRole;
  assignedSiteIds: string[];
  totpVerifiedAt: string | null;
  totpEnabled: boolean;
  phone: string;
  fullName: string;
  employeeId: string | null;
};

type HrmsContextValue = {
  loading: boolean;
  authenticated: boolean;
  session: HrmsSession | null;
  tenant: HrmsTenant | null;
  sites: HrmsSite[];
  selectedSiteId: string;
  setSelectedSiteId: (siteId: string) => void;
  activeEmployeesCount: number;
  locale: HrmsLocale;
  setLocale: (loc: HrmsLocale) => void;
  t: HrmsDictionary;
  refreshAuth: () => Promise<void>;
  switchDemoRole: (role: HrmsRole) => Promise<void>;
  logout: () => Promise<void>;
};

const HrmsContext = createContext<HrmsContextValue | null>(null);

export function formatInrFromPaise(paise: number, showDecimals = false): string {
  const rupees = (Number(paise) || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(rupees);
}

export async function hrmsFetch<T = Record<string, unknown>>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('x-hrshram-client', '1');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'same-origin',
  });

  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody?.error) errMsg = errBody.error;
    } catch {
      // ignore json parse failure
    }
    throw new Error(errMsg);
  }

  return (await res.json()) as T;
}

export function HrmsProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [session, setSession] = useState<HrmsSession | null>(null);
  const [tenant, setTenant] = useState<HrmsTenant | null>(null);
  const [sites, setSites] = useState<HrmsSite[]>([]);
  const [selectedSiteId, setSelectedSiteId] = useState<string>('ALL');
  const [activeEmployeesCount, setActiveEmployeesCount] = useState<number>(0);
  const [locale, setLocale] = useState<HrmsLocale>('en');

  const refreshAuth = useCallback(async () => {
    try {
      setLoading(true);
      let data = await hrmsFetch<{
        authenticated: boolean;
        session: HrmsSession | null;
        tenant: HrmsTenant | null;
        sites?: HrmsSite[];
        activeEmployeesCount?: number;
      }>('/api/hrms/auth/me');

      if (!data.authenticated) {
        await hrmsFetch('/api/hrms/auth/demo-bootstrap', {
          method: 'POST',
          body: JSON.stringify({ role: 'COMPANY_OWNER' }),
        });
        data = await hrmsFetch('/api/hrms/auth/me');
      }

      setAuthenticated(Boolean(data.authenticated));
      setSession(data.session ?? null);
      setTenant(data.tenant ?? null);
      setSites(data.sites ?? []);
      setActiveEmployeesCount(Number(data.activeEmployeesCount ?? 0));
    } catch {
      setAuthenticated(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const switchDemoRole = useCallback(
    async (role: HrmsRole) => {
      await hrmsFetch('/api/hrms/auth/demo-bootstrap', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      await refreshAuth();
    },
    [refreshAuth],
  );

  const logout = useCallback(async () => {
    await hrmsFetch('/api/hrms/auth/logout', { method: 'POST' });
    setAuthenticated(false);
    setSession(null);
    setTenant(null);
  }, []);

  const value = useMemo<HrmsContextValue>(
    () => ({
      loading,
      authenticated,
      session,
      tenant,
      sites,
      selectedSiteId,
      setSelectedSiteId,
      activeEmployeesCount,
      locale,
      setLocale,
      t: HRMS_TRANSLATIONS[locale],
      refreshAuth,
      switchDemoRole,
      logout,
    }),
    [
      loading,
      authenticated,
      session,
      tenant,
      sites,
      selectedSiteId,
      activeEmployeesCount,
      locale,
      refreshAuth,
      switchDemoRole,
      logout,
    ],
  );

  return <HrmsContext.Provider value={value}>{children}</HrmsContext.Provider>;
}

export function useHrms(): HrmsContextValue {
  const ctx = useContext(HrmsContext);
  if (!ctx) {
    throw new Error('useHrms must be used inside HrmsProvider');
  }
  return ctx;
}
