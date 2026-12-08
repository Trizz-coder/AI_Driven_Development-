import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FilePlus2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { SIGNOFF_GATE_SOURCE } from '../lib/stackTemplates';
import { triggerTextDownload } from '../lib/download';

type GateStatus = 'PENDING_REVIEW' | 'APPROVED_FINAL' | 'REJECTED_CHANGES_REQUESTED';
type CliSubcommand = 'create' | 'approve' | 'reject' | 'status' | 'verify';

interface SignoffArtifact {
  path: string;
  bytes: number;
  sha256: string;
}

interface SignoffHistoryEntry {
  status: 'APPROVED_FINAL' | 'REJECTED_CHANGES_REQUESTED';
  approver: string;
  notes: string;
  recordedBy: string;
  timestamp_utc: string;
  approved_bundle_sha256?: string;
}

interface SignoffProjectState {
  project_dir: string;
  status: GateStatus;
  created_at: string;
  summary: string;
  bundle_sha256: string;
  artifact_count: number;
  artifacts: SignoffArtifact[];
  approval: SignoffHistoryEntry | null;
  history: SignoffHistoryEntry[];
  review_md: string;
}

interface VerifyResponse {
  verified: boolean;
  status: string;
  project_dir: string;
  bundle_sha256?: string;
  approved_bundle_sha256?: string | null;
  reason: string;
}

interface SignoffGateViewProps {
  ownerToken: string | null;
  ownerEmail: string | null;
  onNavigateOwner: () => void;
}

const STATUS_LABELS: Record<GateStatus, { label: string; colorClass: string }> = {
  PENDING_REVIEW: { label: 'Pending Review', colorClass: 'text-amber-700' },
  APPROVED_FINAL: { label: 'Approved Final', colorClass: 'text-emerald-700' },
  REJECTED_CHANGES_REQUESTED: { label: 'Changes Requested', colorClass: 'text-red-700' },
};

export function SignoffGateView({
  ownerToken,
  ownerEmail,
  onNavigateOwner,
}: SignoffGateViewProps) {
  const [projectDir, setProjectDir] = useState('/workspace/invoicepulse');
  const [summary, setSummary] = useState(
    'Compiled build, ran smoke tests, and verified Playwright UI render checks.'
  );
  const [approver, setApprover] = useState('Jane Doe');
  const [notes, setNotes] = useState('Verified artifact manifest and release checks.');
  const [cliMode, setCliMode] = useState<CliSubcommand>('create');
  const [previewTab, setPreviewTab] = useState<'record' | 'review'>('record');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [records, setRecords] = useState<SignoffProjectState[]>([]);
  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanDir = projectDir.trim() || '/workspace/project';
  const cleanSummary = summary.trim() || 'Build verified and packaged for final human sign-off.';
  const cleanApprover = approver.trim() || '<Your Full Name>';
  const cleanNotes =
    notes.trim() || (cliMode === 'reject' ? '<Requested changes>' : 'Approved for deployment.');

  const cliCommand = useMemo(() => {
    const escapedDir = cleanDir.replace(/"/g, '\\"');
    const escapedSummary = cleanSummary.replace(/"/g, '\\"');
    const escapedApprover = cleanApprover.replace(/"/g, '\\"');
    const escapedNotes = cleanNotes.replace(/"/g, '\\"');

    if (cliMode === 'create') {
      return `python3 /workspace/signoff_gate.py create \\\n  --project-dir "${escapedDir}" \\\n  --summary "${escapedSummary}"`;
    }
    if (cliMode === 'approve' || cliMode === 'reject') {
      return `python3 /workspace/signoff_gate.py ${cliMode} \\\n  --project-dir "${escapedDir}" \\\n  --approver "${escapedApprover}" \\\n  --notes "${escapedNotes}"`;
    }
    return `python3 /workspace/signoff_gate.py ${cliMode} \\\n  --project-dir "${escapedDir}"`;
  }, [cliMode, cleanDir, cleanSummary, cleanApprover, cleanNotes]);

  const activeServerRecord = records.find((r) => r.project_dir === cleanDir) ?? null;

  const previewJson = useMemo(() => {
    if (activeServerRecord) {
      const { review_md: _omitted, ...recordOnly } = activeServerRecord;
      return JSON.stringify(recordOnly, null, 2);
    }
    const simulated = {
      project_dir: cleanDir,
      status:
        cliMode === 'approve'
          ? 'APPROVED_FINAL'
          : cliMode === 'reject'
            ? 'REJECTED_CHANGES_REQUESTED'
            : 'PENDING_REVIEW',
      created_at: new Date().toISOString(),
      summary: cleanSummary,
      bundle_sha256: 'pending-server-manifest',
      artifact_count: 4,
      approval:
        cliMode === 'approve' || cliMode === 'reject'
          ? {
              status: cliMode === 'approve' ? 'APPROVED_FINAL' : 'REJECTED_CHANGES_REQUESTED',
              approver: cleanApprover,
              notes: cleanNotes,
              recordedBy: ownerEmail ?? 'pending-owner-session',
              timestamp_utc: new Date().toISOString(),
            }
          : null,
    };
    return JSON.stringify(simulated, null, 2);
  }, [activeServerRecord, cleanDir, cliMode, cleanSummary, cleanApprover, cleanNotes, ownerEmail]);

  const previewReviewMd = useMemo(() => {
    if (activeServerRecord) {
      return activeServerRecord.review_md;
    }
    return `# Final Review & Human Sign-Off Required
- **Project Directory:** \`${cleanDir}\`
- **Gate Status:** \`PENDING_REVIEW\`
- **Bundle SHA-256:** \`<computed on create>\`

## Build & Verification Summary
${cleanSummary}

## Next Step (Explicit Human Approval Required)
\`\`\`bash
python3 /workspace/signoff_gate.py approve \\
  --project-dir "${cleanDir}" \\
  --approver "${cleanApprover}" \\
  --notes "${cleanNotes}"
\`\`\`
`;
  }, [activeServerRecord, cleanDir, cleanSummary, cleanApprover, cleanNotes]);

  const loadDecisions = async () => {
    if (!ownerToken) {
      setRecords([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/signoff', {
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Failed to load sign-off records');
      setRecords(body.projects ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load sign-off history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDecisions();
  }, [ownerToken]);

  const handleCreateGate = async () => {
    if (!ownerToken) return;
    setSubmitting(true);
    setError(null);
    setVerifyResult(null);
    try {
      const res = await fetch('/api/signoff/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          projectDir: cleanDir,
          summary: cleanSummary,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Failed to create sign-off gate');
      await loadDecisions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create sign-off gate');
    } finally {
      setSubmitting(false);
    }
  };

  const submitDecision = async (decision: 'approve' | 'reject') => {
    if (!ownerToken) return;
    setSubmitting(true);
    setError(null);
    setVerifyResult(null);
    try {
      const res = await fetch('/api/signoff/decision', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({
          decision,
          projectDir: cleanDir,
          approver: approver.trim(),
          notes: notes.trim(),
          expectedBundleSha256: activeServerRecord?.bundle_sha256,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Failed to record sign-off decision');
      setCliMode(decision);
      await loadDecisions();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit sign-off decision');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyGate = async () => {
    if (!ownerToken) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/signoff/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ projectDir: cleanDir }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Verification request failed');
      setVerifyResult(body as VerifyResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify gate');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const activePreviewText = previewTab === 'record' ? previewJson : previewReviewMd;
  const activePreviewFilename =
    previewTab === 'record'
      ? `${cleanDir}/SIGNOFF_RECORD.json`
      : `${cleanDir}/REVIEW_AND_SIGNOFF.md`;

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-slate-500">
          workspace/signoff_gate.py · SIGNOFF_RECORD.json · REVIEW_AND_SIGNOFF.md
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Explicit Human Sign-Off Gate
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Create SHA-256 artifact manifests in PENDING_REVIEW, generate REVIEW_AND_SIGNOFF.md checklists, and verify owner-signed release approvals.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {verifyResult && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between ${
            verifyResult.verified
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          <span className="font-medium">{verifyResult.reason}</span>
          <span className="font-mono text-[11px] tabular-nums">
            Status: {verifyResult.status}
            {verifyResult.bundle_sha256 ? ` · SHA-256 ${verifyResult.bundle_sha256.slice(0, 12)}...` : ''}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left: Subcommand & Gate Parameters */}
        <section className="xl:col-span-5 rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4 space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Release Gate Subcommand</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Blocks approval if project artifacts change after review creation.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {(['create', 'approve', 'reject', 'status', 'verify'] as CliSubcommand[]).map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => setCliMode(cmd)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cliMode === cmd
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cmd}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 space-y-4">
            <div>
              <label htmlFor="signoff-dir" className="block text-xs font-medium text-slate-700">
                Project Directory (--project-dir)
              </label>
              <input
                id="signoff-dir"
                type="text"
                value={projectDir}
                onChange={(e) => setProjectDir(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {cliMode === 'create' && (
              <div>
                <label htmlFor="signoff-summary" className="block text-xs font-medium text-slate-700">
                  Build & Verification Summary (--summary)
                </label>
                <textarea
                  id="signoff-summary"
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            )}

            {(cliMode === 'approve' || cliMode === 'reject') && (
              <>
                <div>
                  <label htmlFor="signoff-approver" className="block text-xs font-medium text-slate-700">
                    Approver Full Name (--approver)
                  </label>
                  <input
                    id="signoff-approver"
                    type="text"
                    value={approver}
                    onChange={(e) => setApprover(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="signoff-notes" className="block text-xs font-medium text-slate-700">
                    Notes / Requested Changes (--notes)
                  </label>
                  <textarea
                    id="signoff-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </>
            )}

            {/* Live CLI Command */}
            <div className="rounded-md border border-slate-200 overflow-hidden">
              <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600">CLI Command</span>
                <button
                  type="button"
                  onClick={() => handleCopy(cliCommand, 'cli')}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                >
                  {copiedId === 'cli' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copiedId === 'cli' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-100 overflow-x-auto">
                <code>{cliCommand}</code>
              </pre>
            </div>

            {/* Owner-protected Live Gate Actions */}
            {!ownerToken ? (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between gap-3">
                <span className="text-xs text-slate-600">
                  Sign in via Owner Access to create, sign, and verify SHA-256 gates on the server.
                </span>
                <button
                  type="button"
                  onClick={onNavigateOwner}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Owner Access
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleCreateGate}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    Create Manifest
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleVerifyGate}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verify SHA-256
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={submitting || !approver.trim() || !notes.trim()}
                    onClick={() => submitDecision('reject')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject Release
                  </button>
                  <button
                    type="button"
                    disabled={submitting || !approver.trim()}
                    onClick={() => submitDecision('approve')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve Release
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right: SIGNOFF_RECORD.json / REVIEW_AND_SIGNOFF.md Inspector + Gate Ledger */}
        <div className="xl:col-span-7 space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <ClipboardCheck className="h-4 w-4 text-slate-600 shrink-0" />
                <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                  {activePreviewFilename}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => setPreviewTab('record')}
                    className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      previewTab === 'record' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    SIGNOFF_RECORD.json
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('review')}
                    className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      previewTab === 'review' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    REVIEW_AND_SIGNOFF.md
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(activePreviewText, 'preview')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  {copiedId === 'preview' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === 'preview' ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerTextDownload('signoff_gate.py', SIGNOFF_GATE_SOURCE, 'text/x-python')
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Save signoff_gate.py
                </button>
              </div>
            </div>
            <pre className="bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 overflow-auto max-h-72">
              <code>{activePreviewText}</code>
            </pre>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">SHA-256 Sign-Off Ledger</h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {records.length} project{records.length === 1 ? '' : 's'}
              </span>
            </div>

            {!ownerToken ? (
              <div className="p-5 text-xs text-slate-500">
                Authenticate in Owner Access to create manifests and track SHA-256 sign-off decisions.
              </div>
            ) : loading ? (
              <div className="p-5 text-xs text-slate-500">Loading sign-off gates...</div>
            ) : records.length === 0 ? (
              <div className="p-5 text-xs text-slate-500">
                No sign-off manifests created in this session yet. Click Create Manifest or run /build-venture in Command Deck.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                      <th className="py-2.5 px-4">Project Directory</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Bundle SHA-256</th>
                      <th className="py-2.5 px-4 text-right">Files</th>
                      <th className="py-2.5 px-4">Approver</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.map((rec) => {
                      const statusMeta = STATUS_LABELS[rec.status];
                      return (
                        <tr
                          key={rec.project_dir}
                          onClick={() => {
                            setProjectDir(rec.project_dir);
                            setSummary(rec.summary);
                            setVerifyResult(null);
                          }}
                          className="hover:bg-slate-50/80 cursor-pointer"
                        >
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-900 whitespace-nowrap">
                            {rec.project_dir}
                          </td>
                          <td className={`py-3 px-4 font-semibold whitespace-nowrap ${statusMeta.colorClass}`}>
                            {statusMeta.label}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
                            {rec.bundle_sha256.slice(0, 12)}...
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                            {rec.artifact_count}
                          </td>
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            {rec.approval?.approver ?? 'Pending'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
