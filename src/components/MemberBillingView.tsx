import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  UserPlus,
  XCircle,
} from 'lucide-react';

export interface BillingEventRecord {
  id: string;
  type: string;
  provider: 'stripe' | 'simulated' | 'system';
  summary: string;
  amountUsd: number;
  createdAt: string;
}

export interface MemberProfile {
  id: string;
  email: string;
  role: 'member';
  plan: 'free' | 'pro_monthly';
  subscriptionStatus: 'inactive' | 'active' | 'past_due' | 'canceled';
  billingProvider: 'stripe' | 'simulated';
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
  events: BillingEventRecord[];
}

interface BillingConfig {
  stripeConfigured: boolean;
  simulatedBillingAllowed: boolean;
  planName: string;
  monthlyPriceUsd: number;
  monthlyPriceDisplay: string;
  currency: string;
}

interface MemberBillingViewProps {
  memberToken: string | null;
  memberEmail: string | null;
  onAuthenticated: (token: string, email: string) => void;
  onSignOut: () => void;
}

const PLAN_TIERS = [
  {
    id: 'free',
    name: 'Free Explorer',
    audience: 'For evaluating single builds',
    price: '$0.00 / mo',
    limits: [
      { metric: 'Daily Manifests', value: '3 builds / day' },
      { metric: 'Quantum Workbench', value: '1,024 shots · Classical baseline' },
      { metric: 'Export & Sandbox', value: 'Single-file bundle preview' },
    ],
  },
  {
    id: 'pro_monthly',
    name: 'Pro Builder — Monthly',
    audience: 'For autonomous full-stack production',
    price: '$29.00 / mo',
    limits: [
      { metric: 'Daily Manifests', value: 'Unlimited full-stack & mobile builds' },
      { metric: 'Quantum Workbench', value: 'Up to 16,384 shots · 5D Hyper-Phase' },
      { metric: 'Export & Sandbox', value: 'Full Docker + Stripe + CRA packet export' },
    ],
  },
] as const;

export function MemberBillingView({
  memberToken,
  memberEmail,
  onAuthenticated,
  onSignOut,
}: MemberBillingViewProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [config, setConfig] = useState<BillingConfig | null>(null);
  const [member, setMember] = useState<MemberProfile | null>(null);
  const [loadingMember, setLoadingMember] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [stripeCheckoutUrl, setStripeCheckoutUrl] = useState<string | null>(null);

  const [eventFilter, setEventFilter] = useState<'all' | 'checkout' | 'lifecycle'>('all');
  const [eventQuery, setEventQuery] = useState('');

  const loadConfig = async () => {
    try {
      const res = await fetch('/api/members/config');
      if (!res.ok) return;
      const body = (await res.json()) as BillingConfig;
      setConfig(body);
    } catch {
      // Ignore transient billing config failures
    }
  };

  const loadMemberProfile = async (token: string) => {
    setLoadingMember(true);
    try {
      const res = await fetch('/api/members/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setMember(null);
        onSignOut();
        return;
      }
      if (!res.ok) throw new Error('Unable to load member billing profile.');
      const body = (await res.json()) as { member: MemberProfile };
      setMember(body.member);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load member profile.');
    } finally {
      setLoadingMember(false);
    }
  };

  useEffect(() => {
    void loadConfig();
    const params = new URLSearchParams(window.location.search);
    const billingParam = params.get('billing');
    if (billingParam === 'success') {
      setNotice('Stripe Checkout returned successfully. Refresh your session to confirm webhook activation.');
    } else if (billingParam === 'canceled') {
      setNotice('Checkout was canceled before completion. Your current plan remains unchanged.');
    }
  }, []);

  useEffect(() => {
    if (memberToken) {
      void loadMemberProfile(memberToken);
    } else {
      setMember(null);
    }
  }, [memberToken]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setError(null);
    setNotice(null);
    try {
      const endpoint = authTab === 'register' ? '/api/members/register' : '/api/members/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput, password: passwordInput }),
      });
      const body = (await res.json()) as {
        token?: string;
        member?: MemberProfile;
        error?: string;
      };
      if (!res.ok || !body.token || !body.member) {
        throw new Error(body.error || 'Authentication failed.');
      }
      setMember(body.member);
      setPasswordInput('');
      onAuthenticated(body.token, body.member.email);
      setNotice(
        authTab === 'register'
          ? 'Member account created on Free Explorer tier.'
          : 'Signed in to Member Billing portal.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Member authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleStartCheckout = async (mode: 'auto' | 'simulated' = 'auto') => {
    if (!memberToken) return;
    setActionLoading(true);
    setError(null);
    setNotice(null);
    setStripeCheckoutUrl(null);
    try {
      const res = await fetch('/api/members/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${memberToken}`,
        },
        body: JSON.stringify({ mode }),
      });
      const body = (await res.json()) as {
        provider?: 'stripe' | 'simulated';
        checkoutUrl?: string;
        member?: MemberProfile;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error || 'Unable to start subscription checkout.');
      }
      if (body.member) {
        setMember(body.member);
      }
      if (body.provider === 'stripe' && body.checkoutUrl) {
        const safeUrl = /^https:\/\//i.test(body.checkoutUrl) ? body.checkoutUrl : null;
        setStripeCheckoutUrl(safeUrl);
        setNotice('Stripe Checkout session created. Open the verified checkout link below to complete payment.');
      } else {
        setNotice('Pro Builder Monthly ($29.00 / mo) activated in simulated billing mode.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Subscription checkout failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelSubscription = async (immediate: boolean) => {
    if (!memberToken) return;
    setActionLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/members/cancel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${memberToken}`,
        },
        body: JSON.stringify({ immediate }),
      });
      const body = (await res.json()) as { member?: MemberProfile; error?: string };
      if (!res.ok || !body.member) {
        throw new Error(body.error || 'Unable to cancel subscription.');
      }
      setMember(body.member);
      setNotice(
        immediate
          ? 'Subscription canceled immediately and reverted to Free Explorer.'
          : 'Cancellation scheduled for the end of the current billing period.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Subscription cancellation failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReactivate = async () => {
    if (!memberToken) return;
    setActionLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/members/reactivate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${memberToken}`,
        },
      });
      const body = (await res.json()) as { member?: MemberProfile; error?: string };
      if (!res.ok || !body.member) {
        throw new Error(body.error || 'Unable to reactivate subscription.');
      }
      setMember(body.member);
      setNotice('Pro Builder Monthly subscription is active.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reactivate subscription.');
    } finally {
      setActionLoading(false);
    }
  };

  const filteredEvents = useMemo(() => {
    const all = member?.events ?? [];
    const q = eventQuery.trim().toLowerCase();
    return all.filter((ev) => {
      if (eventFilter === 'checkout' && !ev.type.includes('checkout') && !ev.type.includes('payment')) {
        return false;
      }
      if (eventFilter === 'lifecycle' && !ev.type.includes('subscription') && !ev.type.includes('account')) {
        return false;
      }
      if (q && !ev.type.toLowerCase().includes(q) && !ev.summary.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [member, eventFilter, eventQuery]);

  const statusText = useMemo(() => {
    if (!member) return 'Signed Out';
    if (member.subscriptionStatus === 'active' && member.cancelAtPeriodEnd) {
      return 'Active · Cancels at period end';
    }
    if (member.subscriptionStatus === 'active') return 'Active · Pro Monthly';
    if (member.subscriptionStatus === 'past_due') return 'Past Due';
    if (member.subscriptionStatus === 'canceled') return 'Canceled';
    return 'Free Explorer';
  }, [member]);

  const statusTone = useMemo(() => {
    if (!member || member.subscriptionStatus === 'inactive') return 'text-slate-700';
    if (member.subscriptionStatus === 'active' && !member.cancelAtPeriodEnd) return 'text-emerald-700';
    if (member.subscriptionStatus === 'active' && member.cancelAtPeriodEnd) return 'text-amber-700';
    return 'text-red-700';
  }, [member]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Member Billing Portal · Port 8090 Export Parity · PBKDF2-HMAC-SHA256
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Member Accounts &amp; Monthly Subscriptions
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Register or sign in as a subscriber to manage Pro Builder Monthly access via Stripe Checkout or simulated development billing.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {memberToken && (
            <button
              type="button"
              onClick={() => void loadMemberProfile(memberToken)}
              disabled={loadingMember}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Status
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800">
          {notice}
        </div>
      )}

      {/* Top Flat Status Strip */}
      <div className="rounded-lg border border-slate-200 bg-white px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <CreditCard className="h-5 w-5 text-blue-700 shrink-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-900 truncate">
                {memberToken && memberEmail ? memberEmail : 'No Active Member Session'}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className={`font-medium ${statusTone}`}>{statusText}</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {config
                ? config.stripeConfigured
                  ? `Live Stripe Checkout active (${config.monthlyPriceDisplay})${config.simulatedBillingAllowed ? ' · Simulated fallback available' : ''}`
                  : `Simulated billing mode active (${config.monthlyPriceDisplay}) — add Stripe keys on server for live charges.`
                : 'Checking billing gateway mode...'}
            </p>
          </div>
        </div>

        {memberToken && (
          <button
            type="button"
            onClick={() => {
              onSignOut();
              setMember(null);
              setStripeCheckoutUrl(null);
              setNotice('Signed out of member session.');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        )}
      </div>

      {!memberToken ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
          {/* Left: Sign In / Create Account */}
          <section className="xl:col-span-5 rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900">Member Access</h2>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setError(null);
                  }}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setError(null);
                  }}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create Account
                </button>
              </div>
            </div>

            <form onSubmit={handleAuthSubmit} className="p-5 space-y-4">
              <div>
                <label htmlFor="member-email" className="block text-xs font-medium text-slate-700">
                  Member Email
                </label>
                <input
                  id="member-email"
                  type="email"
                  required
                  placeholder="member@company.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="member-password" className="block text-xs font-medium text-slate-700">
                  Password {authTab === 'register' ? '(8+ characters)' : ''}
                </label>
                <input
                  id="member-password"
                  type="password"
                  required
                  minLength={authTab === 'register' ? 8 : 1}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {authLoading
                  ? 'Submitting...'
                  : authTab === 'register'
                    ? 'Create Member Account'
                    : 'Sign In to Billing Portal'}
              </button>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Member credentials are stored on the server using salted PBKDF2 hashes, separate from the sole-owner admin registry. Session tokens stay in memory only.
              </p>
            </form>
          </section>

          {/* Right: Concrete Two-Tier Plan Matrix */}
          <section className="xl:col-span-7 rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Membership Tiers &amp; Limits</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Sign in or create an account on the left to upgrade to Pro Builder Monthly.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {PLAN_TIERS.map((tier) => (
                <div key={tier.id} className="p-5 space-y-4">
                  <div>
                    <div className="text-xs font-medium text-slate-500">{tier.audience}</div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-900">{tier.name}</h3>
                      <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                        {tier.price}
                      </span>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 border-t border-slate-100 text-xs">
                    {tier.limits.map((row) => (
                      <div key={row.metric} className="py-2.5 flex items-center justify-between gap-3">
                        <span className="text-slate-500">{row.metric}</span>
                        <span className="font-medium text-slate-900 text-right tabular-nums">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
          {/* Left: Active Subscription Management */}
          <section className="xl:col-span-5 rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Subscription Details</h2>
                <p className="text-xs text-slate-500">
                  Member ID <span className="font-mono">{member?.id ?? '...'}</span>
                </p>
              </div>
              <span className={`text-xs font-semibold ${statusTone}`}>{statusText}</span>
            </div>

            {loadingMember && !member ? (
              <div className="space-y-3 py-2">
                <div className="h-8 rounded bg-slate-100" />
                <div className="h-8 rounded bg-slate-100" />
                <div className="h-8 rounded bg-slate-100" />
              </div>
            ) : (
              <>
                <div className="divide-y divide-slate-100 text-xs">
                  <div className="py-2 flex items-center justify-between gap-3">
                    <span className="text-slate-500">Active Plan</span>
                    <span className="font-semibold text-slate-900">
                      {member?.plan === 'pro_monthly' ? 'Pro Builder — Monthly ($29.00/mo)' : 'Free Explorer ($0.00/mo)'}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-3">
                    <span className="text-slate-500">Billing Provider</span>
                    <span className="font-mono font-medium text-slate-900 uppercase">
                      {member?.billingProvider ?? 'simulated'}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-3">
                    <span className="text-slate-500">Current Period Ends</span>
                    <span className="font-mono text-slate-900 tabular-nums">
                      {member?.currentPeriodEnd
                        ? new Date(member.currentPeriodEnd).toLocaleDateString('en-CA')
                        : '—'}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-3">
                    <span className="text-slate-500">Auto-Renewal</span>
                    <span className="font-medium text-slate-900">
                      {member?.subscriptionStatus === 'active'
                        ? member.cancelAtPeriodEnd
                          ? 'Scheduled to cancel'
                          : 'Enabled'
                        : 'Inactive'}
                    </span>
                  </div>
                </div>

                {stripeCheckoutUrl && (
                  <div className="rounded-md border border-blue-200 bg-blue-50 p-3.5 space-y-2">
                    <div className="text-xs font-semibold text-blue-900">
                      Stripe Checkout Session Ready
                    </div>
                    <p className="text-[11px] text-blue-800">
                      Complete payment in Stripe Checkout, then return here and click Refresh Status.
                    </p>
                    <a
                      href={stripeCheckoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Stripe Checkout
                    </a>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2">
                  {member?.subscriptionStatus !== 'active' && (
                    <>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void handleStartCheckout('auto')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {config?.stripeConfigured ? 'Subscribe via Stripe ($29/mo)' : 'Activate Pro Monthly ($29/mo)'}
                      </button>
                      {config?.stripeConfigured && config?.simulatedBillingAllowed && (
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => void handleStartCheckout('simulated')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Simulate Checkout
                        </button>
                      )}
                    </>
                  )}

                  {member?.subscriptionStatus === 'active' && !member.cancelAtPeriodEnd && (
                    <>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void handleCancelSubscription(false)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Schedule Cancellation
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void handleCancelSubscription(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Cancel Immediately
                      </button>
                    </>
                  )}

                  {member?.subscriptionStatus === 'active' && member.cancelAtPeriodEnd && (
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => void handleReactivate()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Resume Auto-Renewal
                    </button>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Right: Billing Activity Ledger */}
          <section className="xl:col-span-7 rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Billing Activity Ledger</h2>
                <p className="text-xs text-slate-500">
                  Account events, simulated checkouts, and Stripe webhook updates
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={eventQuery}
                    onChange={(e) => setEventQuery(e.target.value)}
                    placeholder="Filter events..."
                    className="pl-8 pr-3 py-1.5 w-40 rounded-md border border-slate-200 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'checkout', label: 'Checkout' },
                      { id: 'lifecycle', label: 'Lifecycle' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setEventFilter(tab.id)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        eventFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredEvents.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No billing events match the current filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Event</th>
                      <th className="px-4 py-2.5">Provider</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                      <th className="px-4 py-2.5 text-right">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEvents.map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="font-mono text-[11px] font-semibold text-slate-900">{ev.type}</div>
                          <div className="text-xs text-slate-600 mt-0.5">{ev.summary}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600 uppercase whitespace-nowrap">
                          {ev.provider}
                        </td>
                        <td className="px-4 py-3 font-mono text-right text-slate-900 tabular-nums whitespace-nowrap">
                          ${ev.amountUsd.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 font-mono text-right text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                          {new Date(ev.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
