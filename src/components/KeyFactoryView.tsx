import { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, RefreshCw, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';

interface KeyRecordSummary {
  key_id: string;
  label: string;
  scopes: string[];
  digestPrefix: string;
  active: boolean;
  created_at: number;
  expires_at: number | null;
  revoked_at: number | null;
}

interface RuntimeSecretSummary {
  name: string;
  byteLength: number;
  fingerprint: string;
  createdAt: number;
  alreadyExisted?: boolean;
}

interface MintedKeyPayload {
  key_id: string;
  api_key: string;
  label: string;
  scopes: string[];
  expires_at: number | null;
}

interface VerifyResponse {
  valid: boolean;
  reason?: string;
  record?: {
    key_id: string;
    label: string;
    scopes: string[];
    expires_at: number | null;
  };
}

const SCOPE_OPTIONS = ['read', 'write', 'quantum', 'launch', 'admin'] as const;

function formatUnix(ts: number | null): string {
  if (!ts) return 'Never';
  return new Date(ts * 1000).toLocaleString('en-CA', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

interface KeyFactoryViewProps {
  ownerToken: string | null;
  ownerEmail: string | null;
  onNavigateOwner: () => void;
}

export function KeyFactoryView({ ownerToken, ownerEmail, onNavigateOwner }: KeyFactoryViewProps) {
  const [keys, setKeys] = useState<KeyRecordSummary[]>([]);
  const [secrets, setSecrets] = useState<RuntimeSecretSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Mint form
  const [label, setLabel] = useState('OpenHands Worker');
  const [selectedScopes, setSelectedScopes] = useState<string[]>(['read', 'write']);
  const [ttlChoice, setTtlChoice] = useState<string>('86400');
  const [minting, setMinting] = useState(false);
  const [lastMinted, setLastMinted] = useState<MintedKeyPayload | null>(null);
  const [copiedMinted, setCopiedMinted] = useState(false);

  // Verify form
  const [verifyInput, setVerifyInput] = useState('');
  const [requiredScope, setRequiredScope] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null);

  // Runtime secret form
  const [secretName, setSecretName] = useState('SESSION_SIGNING_KEY');
  const [secretBytes, setSecretBytes] = useState(32);
  const [secretLoading, setSecretLoading] = useState(false);
  const [lastSecretNotice, setLastSecretNotice] = useState<string | null>(null);

  const authHeaders = (json = false): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (json) headers['Content-Type'] = 'application/json';
    if (ownerToken) headers.Authorization = `Bearer ${ownerToken}`;
    return headers;
  };

  const loadRegistry = async () => {
    if (!ownerToken) {
      setKeys([]);
      setSecrets([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/keys', { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load key registry');
      setKeys(data.keys);
      setSecrets(data.secrets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach KeyFactory server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRegistry();
  }, [ownerToken]);

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleMint = async () => {
    if (!ownerToken) return;
    setMinting(true);
    setError(null);
    try {
      const ttlSeconds = ttlChoice === 'none' ? null : Number(ttlChoice);
      const res = await fetch('/api/keys/mint', {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({
          label,
          scopes: selectedScopes,
          ttlSeconds,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Failed to mint key');
      setLastMinted(body);
      setVerifyInput(body.api_key);
      setVerifyResult(null);
      await loadRegistry();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mint key');
    } finally {
      setMinting(false);
    }
  };

  const handleVerify = async () => {
    if (!ownerToken) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await fetch('/api/keys/verify', {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({
          plaintextKey: verifyInput,
          requiredScope: requiredScope || undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Verification request failed');
      setVerifyResult(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const handleRotate = async (keyId: string) => {
    if (!ownerToken) return;
    setError(null);
    try {
      const res = await fetch('/api/keys/rotate', {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({
          keyId,
          ttlSeconds: ttlChoice === 'none' ? null : Number(ttlChoice),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Rotation failed');
      setLastMinted(body);
      setVerifyInput(body.api_key);
      setVerifyResult(null);
      await loadRegistry();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rotation failed');
    }
  };

  const handleRevoke = async (keyId: string) => {
    if (!ownerToken) return;
    setError(null);
    try {
      const res = await fetch('/api/keys/revoke', {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({ keyId }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Revocation failed');
      await loadRegistry();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Revocation failed');
    }
  };

  const handleEnsureSecret = async () => {
    if (!ownerToken) return;
    setSecretLoading(true);
    setError(null);
    setLastSecretNotice(null);
    try {
      const res = await fetch('/api/secrets/ensure', {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify({ name: secretName, numBytes: secretBytes }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Failed to provision runtime secret');
      setLastSecretNotice(
        body.alreadyExisted
          ? `${body.name} already provisioned (fingerprint ${body.fingerprint}).`
          : `Provisioned ${body.name} (${body.byteLength} bytes, fingerprint ${body.fingerprint}).`
      );
      await loadRegistry();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Secret provisioning failed');
    } finally {
      setSecretLoading(false);
    }
  };

  const handleCopyMinted = async () => {
    if (!lastMinted) return;
    try {
      await navigator.clipboard.writeText(lastMinted.api_key);
      setCopiedMinted(true);
      setTimeout(() => setCopiedMinted(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const nowSec = Math.floor(Date.now() / 1000);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-slate-500">
          workspace/key_factory.py · Protected by OwnerRegistry Bearer Guard
          {ownerEmail ? ` · Signed in as ${ownerEmail}` : ''}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Key Factory & Token Lifecycle
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Mint scoped internal API keys (storing only HMAC-SHA256 digests on the server), verify checksums and scopes, rotate or revoke keys, and provision runtime secrets.
        </p>
      </div>

      {!ownerToken ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Owner Authentication Required</h2>
            <p className="mt-1 text-xs text-slate-600 max-w-xl leading-relaxed">
              Key Factory endpoints are protected by require_owner. Claim initial ownership or sign in with your sole-owner credentials to unlock key minting, rotation, revocation, and secret provisioning.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateOwner}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Open Owner Access
          </button>
        </div>
      ) : (
        <>
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {error}
            </div>
          )}

      {/* One-time reveal banner immediately after mint or rotate */}
      {lastMinted && (
        <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900">
              One-Time Token Issued ({lastMinted.key_id} · {lastMinted.label})
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Copy this token now. Only its HMAC-SHA256 digest is retained on the server.
            </p>
            <div className="mt-2 font-mono text-xs text-slate-900 bg-white border border-blue-200 rounded px-3 py-2 break-all">
              {lastMinted.api_key}
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyMinted}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedMinted ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedMinted ? 'Copied' : 'Copy Token'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left: Mint Key + Verify Key */}
        <div className="xl:col-span-5 space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Mint Internal API Key</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                mint_api_key(label, scopes, ttl_seconds)
              </p>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label htmlFor="key-label" className="block text-xs font-medium text-slate-700">
                  Key Label
                </label>
                <input
                  id="key-label"
                  type="text"
                  maxLength={64}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">Scopes</span>
                <div className="flex flex-wrap gap-2">
                  {SCOPE_OPTIONS.map((scope) => {
                    const active = selectedScopes.includes(scope);
                    return (
                      <button
                        key={scope}
                        type="button"
                        onClick={() => toggleScope(scope)}
                        className={`rounded-md border px-2.5 py-1.5 font-mono text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {scope}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="key-ttl" className="block text-xs font-medium text-slate-700">
                  Expiration (TTL)
                </label>
                <select
                  id="key-ttl"
                  value={ttlChoice}
                  onChange={(e) => setTtlChoice(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="3600">1 hour (3,600s)</option>
                  <option value="86400">24 hours (86,400s)</option>
                  <option value="2592000">30 days (2,592,000s)</option>
                  <option value="none">No expiration</option>
                </select>
              </div>

              <button
                type="button"
                onClick={handleMint}
                disabled={minting || !label.trim() || selectedScopes.length === 0}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {minting ? 'Minting...' : 'Mint API Key'}
              </button>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Verify Key & Scope</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Checks HMAC checksum, active state, expiry, digest, and scope.
              </p>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label htmlFor="verify-key" className="block text-xs font-medium text-slate-700">
                  Plaintext Token
                </label>
                <input
                  id="verify-key"
                  type="text"
                  placeholder="aidd_k1_kid_..."
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="verify-scope" className="block text-xs font-medium text-slate-700">
                  Required Scope (Optional)
                </label>
                <select
                  id="verify-scope"
                  value={requiredScope}
                  onChange={(e) => setRequiredScope(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Any scope</option>
                  {SCOPE_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleVerify}
                disabled={verifying || !verifyInput.trim()}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {verifying ? 'Verifying...' : 'Verify Token'}
              </button>

              {verifyResult && (
                <div
                  className={`rounded-md border px-3.5 py-2.5 text-xs flex items-start gap-2.5 ${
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
                      {verifyResult.valid ? 'Verified Valid' : 'Verification Rejected'}
                    </div>
                    {verifyResult.valid && verifyResult.record ? (
                      <div className="mt-0.5 font-mono text-[11px]">
                        {verifyResult.record.key_id} · {verifyResult.record.label} · scopes [
                        {verifyResult.record.scopes.join(', ')}]
                      </div>
                    ) : (
                      <div className="mt-0.5">{verifyResult.reason}</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right: Key Registry Table + Runtime Secrets Provisioner */}
        <div className="xl:col-span-7 space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Key Digest Registry</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {keys.length} issued key{keys.length === 1 ? '' : 's'} tracked by key_id and HMAC digest prefix.
                </p>
              </div>
              <button
                type="button"
                onClick={loadRegistry}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>

            {loading ? (
              <div className="p-6 text-xs text-slate-500">Loading key registry...</div>
            ) : keys.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                No API keys minted yet. Use Mint Internal API Key to issue your first token.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                      <th className="py-2.5 px-4">Key ID</th>
                      <th className="py-2.5 px-4">Label & Scopes</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Expires</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {keys.map((k) => {
                      const isExpired = k.expires_at !== null && nowSec >= k.expires_at;
                      const statusLabel = !k.active
                        ? 'Revoked'
                        : isExpired
                          ? 'Expired'
                          : 'Active';
                      const statusTone =
                        statusLabel === 'Active'
                          ? 'text-emerald-700'
                          : statusLabel === 'Expired'
                            ? 'text-amber-700'
                            : 'text-slate-500';

                      return (
                        <tr key={k.key_id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-800 whitespace-nowrap">
                            <div>{k.key_id}</div>
                            <div className="text-slate-400">{k.digestPrefix}...</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">{k.label}</div>
                            <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                              {k.scopes.join(', ')}
                            </div>
                          </td>
                          <td className={`py-3 px-4 font-medium whitespace-nowrap ${statusTone}`}>
                            {statusLabel}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] tabular-nums text-slate-600 whitespace-nowrap">
                            {formatUnix(k.expires_at)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleRotate(k.key_id)}
                                disabled={!k.active}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                              >
                                <RefreshCw className="h-3 w-3" />
                                Rotate
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRevoke(k.key_id)}
                                disabled={!k.active}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                Revoke
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Runtime Secrets Provisioner */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Runtime Secret Provisioner</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                ensure_runtime_secret(name, num_bytes) generates idempotent secrets on the server without exposing raw values to the browser.
              </p>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
                <div className="sm:col-span-6">
                  <label htmlFor="secret-name" className="block text-xs font-medium text-slate-700">
                    Secret Identifier
                  </label>
                  <input
                    id="secret-name"
                    type="text"
                    value={secretName}
                    onChange={(e) => setSecretName(e.target.value.toUpperCase())}
                    className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="secret-bytes" className="block text-xs font-medium text-slate-700">
                    Entropy Bytes
                  </label>
                  <select
                    id="secret-bytes"
                    value={secretBytes}
                    onChange={(e) => setSecretBytes(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value={16}>16 bytes</option>
                    <option value={32}>32 bytes</option>
                    <option value={64}>64 bytes</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="button"
                    onClick={handleEnsureSecret}
                    disabled={secretLoading || !secretName.trim()}
                    className="w-full rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
                  >
                    {secretLoading ? 'Ensuring...' : 'Ensure Secret'}
                  </button>
                </div>
              </div>

              {lastSecretNotice && (
                <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  {lastSecretNotice}
                </div>
              )}

              {secrets.length > 0 && (
                <div className="border border-slate-200 rounded-md overflow-hidden divide-y divide-slate-100">
                  {secrets.map((sec) => (
                    <div
                      key={sec.name}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-4 text-xs bg-white"
                    >
                      <div>
                        <div className="font-mono font-medium text-slate-900">{sec.name}</div>
                        <div className="text-[11px] text-slate-500">
                          Provisioned {formatUnix(sec.createdAt)}
                        </div>
                      </div>
                      <div className="text-right font-mono text-[11px] tabular-nums text-slate-600">
                        <div>{sec.byteLength} bytes (base64url)</div>
                        <div className="text-slate-400">sha256:{sec.fingerprint}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
