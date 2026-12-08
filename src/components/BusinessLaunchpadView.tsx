import { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Globe, ShieldCheck } from 'lucide-react';
import {
  DomainStatus,
  VentureInput,
  buildVentureArtifacts,
  sanitizeSlug,
} from '../lib/stackTemplates';
import { triggerTextDownload } from '../lib/download';

interface BusinessLaunchpadViewProps {
  venture: VentureInput;
  onChange: (next: VentureInput) => void;
}

type ArtifactTab = 'plan' | 'profile' | 'registration';

export function BusinessLaunchpadView({ venture, onChange }: BusinessLaunchpadViewProps) {
  const [domains, setDomains] = useState<DomainStatus[]>([]);
  const [dnsLoading, setDnsLoading] = useState(false);
  const [dnsError, setDnsError] = useState<string | null>(null);
  const [lastCheckedSlug, setLastCheckedSlug] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ArtifactTab>('plan');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [checkpointState, setCheckpointState] = useState({
    reviewedPrefill: false,
    confirmedGstThreshold: false,
    sinDirectOnly: false,
  });

  const currentSlug = sanitizeSlug(venture.businessName);
  const artifacts = useMemo(() => buildVentureArtifacts(venture, domains), [venture, domains]);

  const handleCheckDomains = async () => {
    setDnsLoading(true);
    setDnsError(null);
    try {
      const res = await fetch('/api/check-domains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: currentSlug }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || 'Domain DNS lookup failed');
      }
      const data: { slug: string; domains: DomainStatus[] } = await res.json();
      setDomains(data.domains);
      setLastCheckedSlug(data.slug);
    } catch (err) {
      setDnsError(err instanceof Error ? err.message : 'Unable to check domains');
    } finally {
      setDnsLoading(false);
    }
  };

  const tabContentMap: Record<ArtifactTab, { filename: string; text: string; mime: string }> = {
    plan: {
      filename: 'BUSINESS_PLAN.md',
      text: artifacts.businessPlanMd,
      mime: 'text/markdown',
    },
    profile: {
      filename: 'PROFILE_PACK.json',
      text: JSON.stringify(artifacts.profilePack, null, 2),
      mime: 'application/json',
    },
    registration: {
      filename: 'REGISTRATION_PACKET.json',
      text: JSON.stringify(artifacts.registrationPacket, null, 2),
      mime: 'application/json',
    },
  };

  const currentDoc = tabContentMap[activeTab];

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard fallback
    }
  };

  const allCheckpointsConfirmed =
    checkpointState.reviewedPrefill &&
    checkpointState.confirmedGstThreshold &&
    checkpointState.sinDirectOnly;

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-slate-500">
          workspace/business_launchpad.py · Live DNS Check · CRA BRO Prefill & Guardrail
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Business Launchpad & Registration Copilot
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Generate a tailored business plan, verify domain DNS availability in real time, and prepare a CRA Business Number / GST-HST prefill packet with strict human-approval checkpoints.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left: Venture Parameters & Real DNS Checker */}
        <div className="xl:col-span-5 space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Venture Profile Inputs</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Updates BUSINESS_PLAN.md, PROFILE_PACK.json, REGISTRATION_PACKET.json, and workspace/business_launchpad.py.
              </p>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label htmlFor="biz-name" className="block text-xs font-medium text-slate-700">
                  Operating Business Name
                </label>
                <input
                  id="biz-name"
                  type="text"
                  value={venture.businessName}
                  onChange={(e) => onChange({ ...venture, businessName: e.target.value })}
                  className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <p className="mt-1 font-mono text-[11px] text-slate-500">
                  Generated handle slug: @{currentSlug}
                </p>
              </div>

              <div>
                <label htmlFor="biz-niche" className="block text-xs font-medium text-slate-700">
                  Primary Sector / Niche
                </label>
                <input
                  id="biz-niche"
                  type="text"
                  value={venture.niche}
                  onChange={(e) => onChange({ ...venture, niche: e.target.value })}
                  className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="biz-country" className="block text-xs font-medium text-slate-700">
                    Country
                  </label>
                  <select
                    id="biz-country"
                    value={venture.country}
                    onChange={(e) =>
                      onChange({
                        ...venture,
                        country: e.target.value as VentureInput['country'],
                      })
                    }
                    className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="Canada">Canada</option>
                    <option value="United States">United States</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="biz-province" className="block text-xs font-medium text-slate-700">
                    Province / State
                  </label>
                  <input
                    id="biz-province"
                    type="text"
                    value={venture.provinceOrState}
                    onChange={(e) => onChange({ ...venture, provinceOrState: e.target.value })}
                    className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="biz-structure" className="block text-xs font-medium text-slate-700">
                    Legal Structure
                  </label>
                  <select
                    id="biz-structure"
                    value={venture.structure}
                    onChange={(e) =>
                      onChange({
                        ...venture,
                        structure: e.target.value as VentureInput['structure'],
                      })
                    }
                    className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="Sole Proprietorship">Sole Proprietorship</option>
                    <option value="Corporation">Corporation</option>
                    <option value="Partnership">Partnership</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="biz-rev" className="block text-xs font-medium text-slate-700">
                    Year-1 Revenue ({venture.country === 'Canada' ? 'CAD' : 'USD'})
                  </label>
                  <input
                    id="biz-rev"
                    type="number"
                    min={0}
                    step={1000}
                    value={venture.expectedAnnualRevenue}
                    onChange={(e) =>
                      onChange({
                        ...venture,
                        expectedAnnualRevenue: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div className="font-semibold text-slate-900">
                  {artifacts.gstMandatory
                    ? 'GST/HST Registration: Mandatory (> $30,000 CAD)'
                    : 'GST/HST Registration: Voluntary (≤ $30,000 CAD)'}
                </div>
                <p className="mt-1 text-slate-600 leading-relaxed">{artifacts.gstNote}</p>
              </div>
            </div>
          </div>

          {/* Real DNS Domain Checker */}
          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Live Domain DNS Check</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Queries DNS A and NS records for {currentSlug}.*
                </p>
              </div>
              <button
                type="button"
                onClick={handleCheckDomains}
                disabled={dnsLoading || currentSlug.length < 2}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe className="h-3.5 w-3.5" />
                {dnsLoading ? 'Checking...' : 'Check DNS'}
              </button>
            </div>

            <div className="p-5">
              {dnsError && (
                <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {dnsError}
                </div>
              )}

              {domains.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Click Check DNS to query live domain resolution for .com, .ca, .io, .dev, and .ai.
                </p>
              ) : (
                <div className="space-y-2">
                  {lastCheckedSlug && lastCheckedSlug !== currentSlug && (
                    <p className="text-[11px] text-amber-700 mb-2">
                      Showing results for @{lastCheckedSlug}. Run Check DNS again for @{currentSlug}.
                    </p>
                  )}
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-md overflow-hidden">
                    {domains.map((item) => (
                      <div
                        key={item.domain}
                        className="px-3.5 py-2.5 flex items-center justify-between text-xs bg-white"
                      >
                        <span className="font-mono font-medium text-slate-900">{item.domain}</span>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-[11px] tabular-nums text-slate-400">
                            {item.latencyMs}ms
                          </span>
                          <span
                            className={
                              item.status === 'unregistered_in_dns'
                                ? 'font-medium text-emerald-700'
                                : 'font-medium text-slate-600'
                            }
                          >
                            {item.status === 'unregistered_in_dns'
                              ? 'Unregistered in DNS'
                              : `Active (${item.recordType || 'DNS'})`}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Generated Packet Inspector + Human Approval Checkpoint */}
        <div className="xl:col-span-7 space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    { id: 'plan', label: 'BUSINESS_PLAN.md' },
                    { id: 'profile', label: 'PROFILE_PACK.json' },
                    { id: 'registration', label: 'REGISTRATION_PACKET.json' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(currentDoc.text, activeTab)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedId === activeTab ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedId === activeTab ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => triggerTextDownload(currentDoc.filename, currentDoc.text, currentDoc.mime)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              </div>
            </div>

            <div className="max-h-[420px] overflow-auto bg-slate-950 p-4 text-slate-100">
              <pre className="font-mono text-xs leading-relaxed">
                <code>{currentDoc.text}</code>
              </pre>
            </div>
          </div>

          {/* Human Approval Security & Legal Checkpoint */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Human-Approval Registration Checkpoint
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    Automation prepares your prefill answers and checks domain DNS, then stops before any government credential or Social Insurance Number (SIN) entry. Complete legal submission directly on official .gc.ca portals.
                  </p>
                </div>
              </div>
              <span
                className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                  allCheckpointsConfirmed ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {allCheckpointsConfirmed ? 'Ready for Portal Entry' : 'Review Required'}
              </span>
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-2.5">
              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkpointState.reviewedPrefill}
                  onChange={(e) =>
                    setCheckpointState((prev) => ({ ...prev, reviewedPrefill: e.target.checked }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <span>
                  I verified the operating name ({venture.businessName}), structure ({venture.structure}), and fiscal year-end (December 31) in REGISTRATION_PACKET.json.
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkpointState.confirmedGstThreshold}
                  onChange={(e) =>
                    setCheckpointState((prev) => ({
                      ...prev,
                      confirmedGstThreshold: e.target.checked,
                    }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <span>
                  I reviewed the CRA $30,000 CAD small-supplier threshold status ({artifacts.gstMandatory ? 'Mandatory' : 'Voluntary'}).
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkpointState.sinDirectOnly}
                  onChange={(e) =>
                    setCheckpointState((prev) => ({ ...prev, sinDirectOnly: e.target.checked }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <span>
                  I will enter my personal SIN and legal confirmation directly inside canada.ca and never store them in plaintext config files.
                </span>
              </label>
            </div>

            <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center gap-3">
              <a
                href="https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/registering-your-business/bro-register.html"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                Open CRA BRO ($0 CAD)
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={artifacts.registrationPacket.official_portals.provincial_registry_info.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                {venture.provinceOrState} Registry Guide
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
