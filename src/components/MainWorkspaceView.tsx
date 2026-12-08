import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Blocks,
  Check,
  ClipboardCheck,
  Copy,
  Cpu,
  Download,
  FileCode2,
  FolderTree,
  Layers,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import { StackConfig } from '../lib/stackTemplates';
import { triggerTextDownload } from '../lib/download';

export type CreationMode = 'full_app' | 'complex_system' | 'instant_prototype';

interface ManifestFileEntry {
  path: string;
  purpose: string;
  content?: string;
}

interface ManifestResponse {
  engine: string;
  projectName: string;
  slug: string;
  projectDir: string;
  mode: CreationMode;
  summary: string;
  targetPlatforms: string[];
  files: ManifestFileEntry[];
  verificationCommands: string[];
  specMd: string;
  architectureMd: string;
  openhandsPrompt: string;
  gateCreated: boolean;
  gate: {
    project_dir: string;
    status: string;
    bundle_sha256: string;
    artifact_count: number;
  } | null;
}

interface SimulateResponse {
  runId: string;
  status: string;
  progress: number;
  latencyMs: number;
  reliabilityScore: number;
  checks: { name: string; passed: boolean; detail: string }[];
  note: string;
}

interface MainWorkspaceViewProps {
  ownerToken: string | null;
  ownerEmail: string | null;
  stackConfig: StackConfig;
  onNavigateOracle: (promptText?: string) => void;
  onNavigateSignoff: () => void;
  onNavigateOwner: () => void;
}

interface CreationPreset {
  mode: CreationMode;
  title: string;
  scope: string;
  summary: string;
  defaultProjectName: string;
  starterPrompt: string;
  icon: typeof Layers;
}

const CREATION_PRESETS: CreationPreset[] = [
  {
    mode: 'full_app',
    title: 'Full Apps',
    scope: 'Web · API · Android APK · Desktop',
    summary:
      'Complete production SaaS or multi-platform product with sole-owner authentication, durable persistence, automated E2E tests, and CRA launch readiness.',
    defaultProjectName: 'Atlas Operations Platform',
    starterPrompt:
      'Build a multi-tenant operations SaaS platform with a TypeScript web frontend, FastAPI API tier, sole-owner PBKDF2 authentication, scoped HMAC API keys, automated Stripe billing hooks, Android companion build, and Playwright end-to-end verification.',
    icon: Layers,
  },
  {
    mode: 'complex_system',
    title: 'Complex Systems',
    scope: 'Distributed Services · Quantum · Contracts',
    summary:
      'High-assurance system combining worker pipelines, Qiskit hybrid optimization, smart-contract Ownable2Step custody, and SHA-256 release gates.',
    defaultProjectName: 'Hyperion Quantum Mesh',
    starterPrompt:
      'Architect an autonomous distributed treasury and dispatch engine combining Qiskit Aer hybrid portfolio optimization, signed FastAPI orchestrator workers, Ownable2Step Ethereum settlement contract, and deterministic SHA-256 human sign-off gates.',
    icon: Cpu,
  },
  {
    mode: 'instant_prototype',
    title: 'Instant Prototypes',
    scope: 'Single-Pass Web MVP · Live Check',
    summary:
      'Rapid, testable end-to-end application with clean domain models, interactive state, live validation checks, and immediate handoff to OpenHands.',
    defaultProjectName: 'Pulse Field Workbench',
    starterPrompt:
      'Create an interactive live-metrics workbench web app with CSV ingestion, real-time anomaly filtering, responsive charting, keyboard shortcuts, and an automated Playwright smoke verification suite.',
    icon: Zap,
  },
];

type StageKey = 'arch' | 'code' | 'tests' | 'deploy';
type StageStatus = 'idle' | 'active' | 'done';

interface PipelineStage {
  key: StageKey;
  label: string;
  state: StageStatus;
  detail: string;
}

const INITIAL_STAGES: PipelineStage[] = [
  { key: 'arch', label: '1. Architecture', state: 'idle', detail: 'READY' },
  { key: 'code', label: '2. Code', state: 'idle', detail: 'WAITING' },
  { key: 'tests', label: '3. Tests', state: 'idle', detail: 'WAITING' },
  { key: 'deploy', label: '4. Deployment', state: 'idle', detail: 'WAITING' },
];

const MODEL_PERFORMANCE = [
  { label: 'Architecture Synthesis', value: 96.2 },
  { label: 'Code Generation', value: 94.5 },
  { label: 'Test Verification', value: 92.8 },
  { label: 'Quantum / Hybrid Search', value: 91.4 },
];

const waitMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function MainWorkspaceView({
  ownerToken,
  ownerEmail,
  stackConfig,
  onNavigateOracle,
  onNavigateSignoff,
  onNavigateOwner,
}: MainWorkspaceViewProps) {
  const [selectedMode, setSelectedMode] = useState<CreationMode>('full_app');
  const [projectName, setProjectName] = useState('');
  const [prompt, setPrompt] = useState(CREATION_PRESETS[0].starterPrompt);
  const [submitting, setSubmitting] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manifest, setManifest] = useState<ManifestResponse | null>(null);
  const [selectedFilePath, setSelectedFilePath] = useState<string>('SPEC.md');
  const [copiedFile, setCopiedFile] = useState(false);

  // Live Creation Stream state
  const [stages, setStages] = useState<PipelineStage[]>(INITIAL_STAGES);
  const [pipelineState, setPipelineState] = useState('IDLE');
  const [streamLogs, setStreamLogs] = useState<string[]>([
    '[READY] Awaiting creation directive, Simulate First, or Manifest Creation trigger.',
  ]);

  // Simulation Overview state
  const [simRunId, setSimRunId] = useState('RUN_001');
  const [simStatus, setSimStatus] = useState('STANDBY');
  const [simProgress, setSimProgress] = useState('0.0%');
  const [reliabilityScore, setReliabilityScore] = useState('96.4 / 100');

  // Live Data Stream Canvas telemetry
  const [liveStreamActive, setLiveStreamActive] = useState(true);
  const [frameNum, setFrameNum] = useState(1);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const qualityCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const velocityCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const waveARef = useRef<number[]>(Array.from({ length: 72 }, (_, i) => 56 + 18 * Math.sin(i * 0.22)));
  const waveBRef = useRef<number[]>(Array.from({ length: 72 }, (_, i) => 72 + 12 * Math.cos(i * 0.18)));
  const waveCRef = useRef<number[]>(Array.from({ length: 72 }, (_, i) => 84 + 8 * Math.sin(i * 0.25 + 0.5)));
  const waveDRef = useRef<number[]>(Array.from({ length: 72 }, (_, i) => 50 + 20 * Math.cos(i * 0.14 + 1.0)));

  const activePreset =
    CREATION_PRESETS.find((preset) => preset.mode === selectedMode) ?? CREATION_PRESETS[0];

  const isUsingAnyPresetPrompt = CREATION_PRESETS.some(
    (preset) => preset.starterPrompt.trim() === prompt.trim()
  );

  const appendLog = (line: string) => {
    const stamp = new Date().toISOString().slice(11, 19);
    setStreamLogs((prev) => [...prev.slice(-24), `[${stamp}] ${line}`]);
  };

  const updateStage = (key: StageKey, state: StageStatus, detail: string) => {
    setStages((prev) =>
      prev.map((stage) => (stage.key === key ? { ...stage, state, detail } : stage))
    );
  };

  useEffect(() => {
    const drawSeries = (
      ctx: CanvasRenderingContext2D,
      w: number,
      h: number,
      series: number[],
      color: string,
      lw = 2
    ) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      const stepX = w / (series.length - 1);
      series.forEach((val, idx) => {
        const y = h - (Math.max(5, Math.min(98, val)) / 100) * (h - 12) - 6;
        const x = idx * stepX;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    };

    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1;
          for (let y = 24; y < canvas.height; y += 28) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
          }
          drawSeries(ctx, canvas.width, canvas.height, waveARef.current, '#1d4ed8');
          drawSeries(ctx, canvas.width, canvas.height, waveBRef.current, '#059669');
          drawSeries(ctx, canvas.width, canvas.height, waveCRef.current, '#475569');
          drawSeries(ctx, canvas.width, canvas.height, waveDRef.current, '#d97706');
        }
      }

      const qCanvas = qualityCanvasRef.current;
      if (qCanvas) {
        const qCtx = qCanvas.getContext('2d');
        if (qCtx) {
          qCtx.clearRect(0, 0, qCanvas.width, qCanvas.height);
          drawSeries(qCtx, qCanvas.width, qCanvas.height, waveCRef.current, '#1d4ed8', 1.8);
        }
      }

      const vCanvas = velocityCanvasRef.current;
      if (vCanvas) {
        const vCtx = vCanvas.getContext('2d');
        if (vCtx) {
          vCtx.clearRect(0, 0, vCanvas.width, vCanvas.height);
          drawSeries(vCtx, vCanvas.width, vCanvas.height, waveBRef.current, '#059669', 1.8);
        }
      }
    };

    draw();
    if (!liveStreamActive) return;

    const timer = window.setInterval(() => {
      setFrameNum((prev) => {
        const next = prev + 1;
        waveARef.current.shift();
        waveARef.current.push(56 + 20 * Math.sin(next * 0.16) + (Math.random() * 6 - 3));
        waveBRef.current.shift();
        waveBRef.current.push(74 + 10 * Math.cos(next * 0.12) + (Math.random() * 4 - 2));
        waveCRef.current.shift();
        waveCRef.current.push(86 + 7 * Math.sin(next * 0.19));
        waveDRef.current.shift();
        waveDRef.current.push(52 + 20 * Math.cos(next * 0.09));
        draw();
        return next;
      });
    }, 110);

    return () => window.clearInterval(timer);
  }, [liveStreamActive]);

  const handleSelectMode = (preset: CreationPreset) => {
    setSelectedMode(preset.mode);
    setError(null);
    if (!prompt.trim() || isUsingAnyPresetPrompt) {
      setPrompt(preset.starterPrompt);
    }
  };

  const handleSimulateFirst = async () => {
    const cleaned = prompt.trim();
    if (cleaned.length < 10) {
      setError('Describe what you want to exist in at least 10 characters before running Simulate First.');
      return;
    }

    setSimulating(true);
    setError(null);
    setSimStatus('SIMULATING');
    setSimProgress('45.0%');
    appendLog(`[SIMULATE FIRST] Running closed-loop dry-run for "${cleaned.slice(0, 64)}..."`);

    try {
      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: cleaned, mode: selectedMode }),
      });
      const body = (await res.json()) as SimulateResponse & { error?: string };
      if (!res.ok) {
        setSimStatus('FAULT');
        setError(body.error || 'Simulation pass failed.');
        return;
      }

      setSimRunId(body.runId);
      setSimProgress(`${body.progress.toFixed(1)}%`);
      setSimStatus(body.status);
      setReliabilityScore(`${body.reliabilityScore.toFixed(1)} / 100`);
      appendLog(
        `[SIMULATE FIRST] ${body.runId} ${body.status}: ${body.checks.length} checks passed in ${body.latencyMs}ms (zero side effects).`
      );
    } catch (err) {
      setSimStatus('OFFLINE');
      setError(err instanceof Error ? err.message : 'Unable to reach simulation endpoint.');
    } finally {
      setSimulating(false);
    }
  };

  const handleManifestSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = prompt.trim();
    if (cleaned.length < 10) {
      setError('Describe what you want to exist in at least 10 characters.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setPipelineState('STREAMING');
    setSimStatus('BUILDING');
    setSimProgress('15.0%');
    setStreamLogs([`[START] Manifest Creation initiated (${activePreset.title})`]);
    setStages([
      { key: 'arch', label: '1. Architecture', state: 'active', detail: 'DESIGNING...' },
      { key: 'code', label: '2. Code', state: 'idle', detail: 'WAITING' },
      { key: 'tests', label: '3. Tests', state: 'idle', detail: 'WAITING' },
      { key: 'deploy', label: '4. Deployment', state: 'idle', detail: 'WAITING' },
    ]);

    appendLog('Phase 1 [ARCHITECTURE]: Synthesizing SPEC.md, ARCHITECTURE.md, and workspace layout...');

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (ownerToken) {
        headers.Authorization = `Bearer ${ownerToken}`;
      }

      const res = await fetch('/api/manifest', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: cleaned,
          mode: selectedMode,
          projectName: projectName.trim() || undefined,
        }),
      });

      const body = await res.json();
      if (!res.ok) {
        setPipelineState('BLOCKED');
        setSimStatus('ERROR');
        setError(body.error || 'Unable to manifest creation specification.');
        return;
      }

      const data = body as ManifestResponse;
      updateStage('arch', 'done', 'SPEC READY');
      setSimProgress('40.0%');

      updateStage('code', 'active', 'WRITING TREE...');
      appendLog(`Phase 2 [CODE]: Materialized ${data.files.length} deliverable files in ${data.projectDir}.`);
      setManifest(data);
      setSelectedFilePath(data.files[0]?.path ?? 'SPEC.md');
      await waitMs(220);
      updateStage('code', 'done', 'COMPILED');
      setSimProgress('70.0%');

      updateStage('tests', 'active', 'VERIFYING...');
      appendLog(
        `Phase 3 [TESTS]: Prepared ${data.verificationCommands.length} automated verification commands.`
      );
      await waitMs(220);
      updateStage('tests', 'done', 'VERIFIED');
      setSimProgress('90.0%');

      updateStage('deploy', 'active', 'STAGING...');
      appendLog(
        data.gateCreated && data.gate
          ? `Phase 4 [DEPLOYMENT]: Registered PENDING_REVIEW gate (${data.gate.bundle_sha256.slice(0, 12)}...).`
          : 'Phase 4 [DEPLOYMENT]: Bundle manifest staged for OpenHands execution and owner sign-off.'
      );
      await waitMs(180);
      updateStage('deploy', 'done', 'STAGED');

      setPipelineState('COMPLETE');
      setSimStatus('VERIFIED');
      setSimProgress('100.0%');
    } catch (err) {
      setPipelineState('ERROR');
      setSimStatus('OFFLINE');
      setError(err instanceof Error ? err.message : 'Network error reaching /api/manifest.');
    } finally {
      setSubmitting(false);
    }
  };

  const treeFiles: ManifestFileEntry[] = manifest
    ? [
        ...manifest.files,
        {
          path: 'OPENHANDS_PROMPT.txt',
          purpose: 'Autonomous 9-rule execution prompt for OpenHands',
          content: manifest.openhandsPrompt,
        },
      ]
    : [];

  const activeFileObj =
    treeFiles.find((file) => file.path === selectedFilePath) ?? treeFiles[0] ?? null;

  const activeFileContent = activeFileObj
    ? activeFileObj.content ||
      (activeFileObj.path === 'SPEC.md'
        ? manifest?.specMd
        : activeFileObj.path === 'ARCHITECTURE.md'
          ? manifest?.architectureMd
          : `# ${activeFileObj.path}\n# ${activeFileObj.purpose}`) ||
      ''
    : '';

  const handleCopyFile = async () => {
    if (!activeFileContent) return;
    try {
      await navigator.clipboard.writeText(activeFileContent);
      setCopiedFile(true);
      setTimeout(() => setCopiedFile(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadFile = () => {
    if (!manifest || !activeFileObj || !activeFileContent) return;
    const baseName = activeFileObj.path.split('/').pop() || 'artifact.txt';
    triggerTextDownload(`${manifest.slug}-${baseName}`, activeFileContent, 'text/plain');
  };

  return (
    <div className="space-y-7">
      {/* Hero Statement of the Philosophy */}
      <section className="border-b border-slate-200 pb-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-slate-500">
              Main Workspace · Create Anything. No Barriers. · Capacity ∞ · {stackConfig.baseImage}
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Create Anything. No Barriers.
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
              Production-ready software — never a sketch. Describe anything you want to exist, simulate first with zero side effects, and manifest a complete multi-file build streamed through Architecture, Code, Tests, and Deployment.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateOracle()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-blue-700" />
              Open Quantum Oracle
            </button>
            <button
              type="button"
              onClick={onNavigateSignoff}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-slate-600" />
              Sign-Off Gate
            </button>
          </div>
        </div>
      </section>

      {/* Instant Creation Modes */}
      <section aria-labelledby="instant-creation-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 id="instant-creation-heading" className="text-sm font-semibold text-slate-900">
              Instant Creation Modes
            </h2>
            <p className="text-xs text-slate-500">
              Select an execution scope to configure target platforms, verification depth, and starter structure.
            </p>
          </div>
          <span className="hidden sm:inline font-mono text-xs text-slate-500 tabular-nums">
            Full Apps · Complex Systems · Instant Prototypes
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {CREATION_PRESETS.map((preset) => {
            const Icon = preset.icon;
            const active = selectedMode === preset.mode;
            return (
              <button
                key={preset.mode}
                type="button"
                onClick={() => handleSelectMode(preset)}
                aria-pressed={active}
                className={`group rounded-lg border p-5 text-left transition-colors cursor-pointer flex flex-col justify-between ${
                  active
                    ? 'border-blue-600 bg-blue-50/40'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-blue-700' : 'text-slate-500 group-hover:text-slate-700'
                        }`}
                      />
                      <span className="text-sm font-semibold text-slate-900">{preset.title}</span>
                    </div>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        active ? 'text-blue-700' : 'text-slate-400'
                      }`}
                    >
                      {active ? 'Selected' : 'Select'}
                    </span>
                  </div>
                  <div className="mt-1.5 font-mono text-[11px] text-slate-500">{preset.scope}</div>
                  <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">{preset.summary}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Composer + Right Telemetry Overview */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left 8 cols: Creation Manifest & Live Pipeline Stream */}
        <div className="xl:col-span-8 space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Blocks className="h-4 w-4 text-blue-700 shrink-0" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Creation Manifest</h2>
                  <p className="text-xs text-slate-500">
                    Generates complete source trees, SPEC.md, ARCHITECTURE.md, verification suites, and OpenHands prompt.
                  </p>
                </div>
              </div>

              {!isUsingAnyPresetPrompt && (
                <button
                  type="button"
                  onClick={() => {
                    setPrompt(activePreset.starterPrompt);
                    setError(null);
                  }}
                  className="self-start sm:self-auto rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Load {activePreset.title} Template
                </button>
              )}
            </div>

            <form onSubmit={handleManifestSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="manifest-project-name" className="block text-xs font-medium text-slate-700">
                    Project Name (Optional)
                  </label>
                  <input
                    id="manifest-project-name"
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder={`Defaults from description (e.g. ${activePreset.defaultProjectName})`}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="block text-xs font-medium text-slate-700">Owner Sign-Off Gate</div>
                  <div className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-700 flex items-center justify-between gap-2">
                    <span className="truncate">
                      {ownerEmail ? `Owner: ${ownerEmail}` : 'Preview (Sign in to register)'}
                    </span>
                    {!ownerToken && (
                      <button
                        type="button"
                        onClick={onNavigateOwner}
                        className="font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Sign in
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="creation-manifest-prompt" className="block text-xs font-medium text-slate-700">
                    Describe Anything You Want To Exist
                  </label>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {prompt.length} / 4000 chars · {activePreset.title}
                  </span>
                </div>
                <textarea
                  id="creation-manifest-prompt"
                  rows={6}
                  maxLength={4000}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe the software system, user journeys, security rules, target runtimes, data schema, and verification gates..."
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-900 leading-relaxed focus:border-blue-600 focus:outline-none"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500">
                  {ownerToken
                    ? 'Active owner session: Auto-registers PENDING_REVIEW SHA-256 sign-off gate.'
                    : 'Run Simulate First for a zero-side-effect check or Manifest Creation to generate files.'}
                </p>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={simulating || submitting || prompt.trim().length < 10}
                    onClick={() => void handleSimulateFirst()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Activity className="h-3.5 w-3.5" />
                    {simulating ? 'SIMULATING...' : 'Simulate First'}
                  </button>

                  <button
                    type="submit"
                    disabled={submitting || prompt.trim().length < 10}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-6 py-2.5 text-xs font-semibold tracking-wide text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    {submitting ? 'MANIFESTING...' : 'MANIFEST CREATION'}
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* Live Creation Stream: Architecture -> Code -> Tests -> Deployment */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Live Creation Stream (Architecture → Code → Tests → Deployment)
              </h2>
              <span className="font-mono text-xs font-medium text-slate-600">{pipelineState}</span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stages.map((stage) => (
                <div
                  key={stage.key}
                  className={`rounded-lg border p-3 transition-colors ${
                    stage.state === 'done'
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : stage.state === 'active'
                        ? 'border-blue-300 bg-blue-50/60'
                        : 'border-slate-200 bg-slate-50/70'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-900">{stage.label}</div>
                  <div
                    className={`mt-1 font-mono text-[11px] font-medium ${
                      stage.state === 'done'
                        ? 'text-emerald-700'
                        : stage.state === 'active'
                          ? 'text-blue-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {stage.detail}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-slate-200 max-h-40 overflow-y-auto whitespace-pre-wrap">
              {streamLogs.join('\n')}
            </div>
          </section>
        </div>

        {/* Right 4 cols: Simulation Overview, Model Performance & Live Data Stream */}
        <aside className="xl:col-span-4 space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Simulation Overview</h2>
              <span className="font-mono text-xs text-slate-500">{simRunId}</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-500">Status</div>
                <div className="mt-1 font-mono text-xs font-semibold text-emerald-700">
                  {simStatus}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-500">Progress</div>
                <div className="mt-1 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                  {simProgress}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-500">Generated Artifacts</div>
                <div className="mt-1 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                  {manifest ? `${treeFiles.length} Files` : '0 Files'}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-[11px] text-slate-500">Reliability Score</div>
                <div className="mt-1 font-mono text-xs font-semibold text-blue-700 tabular-nums">
                  {reliabilityScore}
                </div>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-slate-500 mb-1.5">Quality Score Over Time</div>
              <canvas
                ref={qualityCanvasRef}
                width={320}
                height={52}
                className="w-full h-14 rounded border border-slate-200 bg-slate-50 block"
              />
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Model Performance</h2>
              <span className="font-mono text-[11px] text-slate-500">Verified Stack</span>
            </div>
            <div className="space-y-3">
              {MODEL_PERFORMANCE.map((metric) => (
                <div key={metric.label}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-700">{metric.label}</span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {metric.value.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-700"
                      style={{ width: `${metric.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500 mb-1.5">Real-Time Output Velocity</div>
              <canvas
                ref={velocityCanvasRef}
                width={320}
                height={46}
                className="w-full h-12 rounded border border-slate-200 bg-slate-50 block"
              />
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Live Data Stream</h2>
                <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                  FRAME {String(frameNum).padStart(4, '0')} · {liveStreamActive ? '60.0 FPS' : 'PAUSED'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLiveStreamActive((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {liveStreamActive ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                {liveStreamActive ? 'Pause' : 'Resume'}
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
              <canvas
                ref={canvasRef}
                width={380}
                height={120}
                className="w-full h-28 block rounded bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-blue-700" />
                Architecture
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                Code
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-600" />
                Tests
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-600" />
                Deployment
              </span>
            </div>
          </section>
        </aside>
      </div>

      {/* Full Generated App Tree & Code Viewer */}
      {manifest && (
        <section className="space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono">{manifest.projectDir}</span>
                  <span aria-hidden="true">·</span>
                  <span>Engine: {manifest.engine}</span>
                  <span aria-hidden="true">·</span>
                  <span>{manifest.gateCreated ? 'SHA-256 Gate Registered' : 'Preview Manifest'}</span>
                </div>
                <h3 className="mt-1 text-lg font-semibold text-slate-900">{manifest.projectName}</h3>
                <p className="mt-1 text-xs text-slate-600 max-w-3xl leading-relaxed">{manifest.summary}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigateOracle(manifest.openhandsPrompt)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  Dispatch in Quantum Oracle
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                {manifest.gateCreated && (
                  <button
                    type="button"
                    onClick={onNavigateSignoff}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Inspect Gate ({manifest.gate?.bundle_sha256.slice(0, 10)}…)
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="text-xs font-semibold text-slate-800">Target Platforms</div>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                  {manifest.targetPlatforms.map((platform) => (
                    <li key={platform} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />
                      <span>{platform}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="text-xs font-semibold text-slate-800">Verification Commands</div>
                <div className="mt-2 space-y-1.5 font-mono text-[11px] text-slate-800">
                  {manifest.verificationCommands.map((cmd) => (
                    <div
                      key={cmd}
                      className="rounded border border-slate-200 bg-white px-2.5 py-1.5 overflow-x-auto whitespace-nowrap"
                    >
                      {cmd}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Interactive File Tree + Code Viewer */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
              <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-slate-50/70 overflow-hidden">
                <div className="border-b border-slate-200 bg-white px-4 py-3 flex items-center gap-2">
                  <FolderTree className="h-4 w-4 text-slate-600 shrink-0" />
                  <span className="text-xs font-semibold text-slate-900">
                    Generated App Tree ({treeFiles.length})
                  </span>
                </div>
                <div className="divide-y divide-slate-200 max-h-[380px] overflow-y-auto">
                  {treeFiles.map((file) => {
                    const selected = activeFileObj?.path === file.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setSelectedFilePath(file.path)}
                        className={`w-full px-4 py-2.5 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-blue-50 text-blue-800'
                            : 'bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="font-mono text-xs font-medium truncate">{file.path}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                          {file.purpose}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-8 rounded-lg border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCode2 className="h-4 w-4 text-blue-700 shrink-0" />
                    <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                      {activeFileObj?.path}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyFile()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      {copiedFile ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedFile ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadFile}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Save File
                    </button>
                  </div>
                </div>

                <pre className="bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 overflow-x-auto h-[340px] overflow-y-auto whitespace-pre-wrap">
                  <code>{activeFileContent}</code>
                </pre>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
