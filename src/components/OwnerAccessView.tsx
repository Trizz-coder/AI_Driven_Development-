import { useEffect, useState } from 'react';
import { Check, Copy, Lock, LogOut, Play, Shield, ShieldAlert, ShieldCheck } from 'lucide-react';
import { OwnedAppCorePanel } from './OwnedAppCorePanel';

interface OwnerStatusResponse {
  claimed: boolean;
  source: 'unclaimed' | 'env' | 'claimed';
  emailPreview: string | null;
  authenticated: boolean;
  ownerEmail: string | null;
}

interface OwnerVerifyResponse {
  valid: boolean;
  reason?: string;
  claims?: {
    sub: string;
    role: string;
    exp: number;
  };
}

interface GuardedActionResponse {
  executed: boolean;
  action: string;
  _owner: string;
  role: string;
  activeKeysCount: number;
  runtimeSecretsCount: number;
  timestamp: number;
}

interface SubscriberRow {
  id: string;
  email: string;
  plan: 'free' | 'pro_monthly';
  subscriptionStatus: 'inactive' | 'active' | 'past_due' | 'canceled';
  billingProvider: 'stripe' | 'simulated';
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  createdAt: string;
}

interface OwnerSubscribersResponse {
  totalMembers: number;
  activeProCount: number;
  canceledCount: number;
  monthlyRecurringUsd: number;
  members: SubscriberRow[];
}

interface OwnerAccessViewProps {
  ownerToken: string | null;
  ownerEmail: string | null;
  onAuthenticated: (token: string, email: string) => void;
  onSignOut: () => void;
}

export function OwnerAccessView({
  ownerToken,
  ownerEmail,
  onAuthenticated,
  onSignOut,
}: OwnerAccessViewProps) {
  const [status, setStatus] = useState<OwnerStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Claim or login form
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Token verifier & guarded action tester
  const [tokenToVerify, setTokenToVerify] = useState(ownerToken ?? '');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState<OwnerVerifyResponse | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  const [actionName, setActionName] = useState('audit_snapshot');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionResult, setActionResult] = useState<GuardedActionResponse | null>(null);
  const [subscribers, setSubscribers] = useState<OwnerSubscribersResponse | null>(null);

  const fetchStatus = async () => {
    setLoadingStatus(true);
    try {
      const headers: Record<string, string> = {};
      if (ownerToken) {
        headers.Authorization = `Bearer ${ownerToken}`;
      }
      const res = await fetch('/api/owner/status', { headers });
      if (!res.ok) throw new Error('Unable to load owner registry status');
      const data: OwnerStatusResponse = await res.json();
      setStatus(data);

      if (ownerToken) {
        const subRes = await fetch('/api/owner/subscribers', { headers });
        if (subRes.ok) {
          setSubscribers((await subRes.json()) as OwnerSubscribersResponse);
        }
      } else {
        setSubscribers(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach owner registry');
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    void fetchStatus();
  }, [ownerToken]);

  useEffect(() => {
    if (ownerToken) {
      setTokenToVerify(ownerToken);
    }
  }, [ownerToken]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/owner/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput, password: passwordInput }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Failed to claim initial ownership');
      onAuthenticated(body.token, body.owner.email);
      setPasswordInput('');
      setTokenToVerify(body.token);
      setVerifyResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ownership claim failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/owner/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput, password: passwordInput }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Authentication failed');
      onAuthenticated(body.token, body.owner.email);
      setPasswordInput('');
      setTokenToVerify(body.token);
      setVerifyResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Owner login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyToken = async () => {
    setVerifyLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/owner/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tokenToVerify }),
      });
      const body: OwnerVerifyResponse = await res.json();
      setVerifyResult(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Token verification failed');
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleGuardedAction = async () => {
    if (!ownerToken) return;
    setActionLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/owner/guarded-action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ action: actionName }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Protected action denied');
      setActionResult(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Guarded action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCopyToken = async () => {
    if (!ownerToken) return;
    try {
      await navigator.clipboard.writeText(ownerToken);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-slate-500">
          workspace/owner_auth.py · PBKDF2-HMAC-SHA256 (310,000 Iterations) · In-Memory Bearer Session
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Sole-Owner Access & Bearer Guard
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Assign a single application owner via environment configuration or first-run claim, authenticate to obtain a signed HMAC Bearer token in memory, and verify owner-only routes.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Registry Status Strip */}
      <div className="rounded-lg border border-slate-200 bg-white px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Shield className="h-5 w-5 text-blue-700 shrink-0" />
          <div>
            <div className="text-xs font-semibold text-slate-900">
              {loadingStatus
                ? 'Checking owner registry...'
                : !status?.claimed
                  ? 'Unclaimed — First-Run Owner Setup Available'
                  : status.source === 'env'
                    ? `Environment Owner Configured (${status.emailPreview})`
                    : `Owner Claimed (${status.emailPreview})`}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {ownerToken && ownerEmail
                ? `Active in-memory Bearer session for ${ownerEmail} (not persisted to browser storage).`
                : 'Sign in or claim initial ownership to unlock Key Factory mutations and protected routes.'}
            </p>
          </div>
        </div>

        {ownerToken && (
          <button
            type="button"
            onClick={() => {
              onSignOut();
              setActionResult(null);
              setVerifyResult(null);
              setTokenToVerify('');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out Session
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left: Claim or Authenticate */}
        <section className="xl:col-span-5 rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              {!status?.claimed ? 'Claim Initial Ownership' : 'Authenticate as Sole Owner'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {!status?.claimed
                ? 'claim_initial_ownership(email, password) · minimum 12 characters'
                : 'authenticate_owner(email, password, ttl_seconds=86400)'}
            </p>
          </div>

          <form
            onSubmit={!status?.claimed ? handleClaim : handleLogin}
            className="p-5 space-y-4"
          >
            <div>
              <label htmlFor="owner-email" className="block text-xs font-medium text-slate-700">
                Owner Email
              </label>
              <input
                id="owner-email"
                type="email"
                required
                placeholder="founder@example.com"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="owner-password" className="block text-xs font-medium text-slate-700">
                Password {!status?.claimed ? '(12+ characters)' : ''}
              </label>
              <input
                id="owner-password"
                type="password"
                required
                minLength={!status?.claimed ? 12 : 1}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || loadingStatus}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              {submitting
                ? 'Processing...'
                : !status?.claimed
                  ? 'Claim Sole Ownership'
                  : 'Sign In & Issue Bearer Token'}
            </button>

            {ownerToken && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Active In-Memory Bearer Token
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyToken}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    {copiedToken ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedToken ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <div className="font-mono text-[11px] text-slate-600 break-all line-clamp-2">
                  {ownerToken}
                </div>
              </div>
            )}
          </form>
        </section>

        {/* Right: Verify Token & Execute require_owner Action */}
        <div className="xl:col-span-7 space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">
                Verify Signed Owner Token
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                verify_owner_token(token) checks HMAC signature, expiration, owner role, and active subject.
              </p>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label htmlFor="verify-owner-token" className="block text-xs font-medium text-slate-700">
                  Signed Token (payload_b64.sig)
                </label>
                <textarea
                  id="verify-owner-token"
                  rows={2}
                  placeholder="Paste signed owner token..."
                  value={tokenToVerify}
                  onChange={(e) => setTokenToVerify(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleVerifyToken}
                disabled={verifyLoading || !tokenToVerify.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {verifyLoading ? 'Verifying...' : 'Verify Token Claims'}
              </button>

              {verifyResult && (
                <div
                  className={`rounded-md border px-4 py-3 text-xs flex items-start gap-2.5 ${
                    verifyResult.valid
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-red-200 bg-red-50 text-red-900'
                  }`}
                >
                  {verifyResult.valid ? (
                    <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold">
                      {verifyResult.valid ? 'Owner Token Verified' : 'Token Rejected'}
                    </div>
                    {verifyResult.valid && verifyResult.claims ? (
                      <pre className="mt-1.5 font-mono text-[11px] text-emerald-950 overflow-x-auto">
                        {JSON.stringify(verifyResult.claims, null, 2)}
                      </pre>
                    ) : (
                      <div className="mt-0.5">{verifyResult.reason}</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Protected Owner Action Test
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  require_owner(registry, handler) rejects requests missing a valid owner Bearer token.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGuardedAction}
                disabled={!ownerToken || actionLoading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                {actionLoading ? 'Running...' : 'Execute Guarded Action'}
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label htmlFor="guarded-action-name" className="block text-xs font-medium text-slate-700">
                  Action Identifier
                </label>
                <input
                  id="guarded-action-name"
                  type="text"
                  value={actionName}
                  onChange={(e) => setActionName(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {!ownerToken ? (
                <p className="text-xs text-slate-500">
                  Authenticate as the sole owner on the left to test the protected endpoint.
                </p>
              ) : actionResult ? (
                <pre className="rounded-md bg-slate-950 p-3.5 font-mono text-[11px] text-slate-100 overflow-x-auto">
                  <code>{JSON.stringify(actionResult, null, 2)}</code>
                </pre>
              ) : (
                <p className="text-xs text-slate-500">
                  Ready to execute with your active Bearer token.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>

      {ownerToken && (
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Member &amp; Subscription Ledger
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Owner-only summary of registered member accounts and recurring monthly plans.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div>
                <span className="text-slate-500">Members: </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {subscribers?.totalMembers ?? 0}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Active Pro: </span>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {subscribers?.activeProCount ?? 0}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Projected MRR: </span>
                <span className="font-mono font-semibold text-blue-700 tabular-nums">
                  ${(subscribers?.monthlyRecurringUsd ?? 0).toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {!subscribers || subscribers.members.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              No member accounts registered yet. Create or test accounts in the Member Billing view.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Member Email</th>
                    <th className="px-4 py-2.5">Plan</th>
                    <th className="px-4 py-2.5">Provider</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Period End</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subscribers.members.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900">{m.email}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-700">
                        {m.plan === 'pro_monthly' ? 'Pro Monthly ($29)' : 'Free Explorer'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600 uppercase">
                        {m.billingProvider}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {m.subscriptionStatus}
                        {m.cancelAtPeriodEnd ? ' (ending)' : ''}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-right text-[11px] text-slate-500 tabular-nums">
                        {m.currentPeriodEnd ? new Date(m.currentPeriodEnd).toLocaleDateString('en-CA') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <OwnedAppCorePanel />
    </div>
  );
}
