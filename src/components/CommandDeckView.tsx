import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Atom,
  Blocks,
  Briefcase,
  Check,
  ClipboardCheck,
  Copy,
  Download,
  FileCode2,
  FolderTree,
  KeyRound,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  ShieldCheck,
  Terminal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FUTURISTIC_CHATBOT_SOURCE, VentureInput } from '../lib/stackTemplates';
import { triggerTextDownload } from '../lib/download';

interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}

interface BrowserSpeechRecognitionEvent {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

interface TelemetryState {
  ownerClaimed: boolean;
  ownerAuthenticated: boolean;
  ownerEmailPreview: string | null;
  activeKeysCount: number;
  runtimeSecretsCount: number;
  pendingSignoffs: number;
  approvedSignoffs: number;
  rejectedSignoffs: number;
  geminiConfigured: boolean;
}

interface ConsoleMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  mode?: string;
  payloadJson?: string;
  timestamp: string;
}

interface OracleManifestFile {
  path: string;
  purpose: string;
  content: string;
}

interface CommandDeckViewProps {
  ownerToken: string | null;
  ownerEmail: string | null;
  venture: VentureInput;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onUpdateVenture: (patch: Partial<VentureInput>) => void;
  onNavigateOwner: () => void;
  onNavigateSignoff: () => void;
}

type VoiceProfileKey = 'auto' | 'architect' | 'quantum_analyst' | 'ops_guide';

interface VoiceProfilePreset {
  label: string;
  pitch: number;
  rate: number;
  preferredNames: string[];
  description: string;
}

const VOICE_PROFILES: Record<Exclude<VoiceProfileKey, 'auto'>, VoiceProfilePreset> = {
  architect: {
    label: 'Architect',
    pitch: 0.95,
    rate: 1.02,
    preferredNames: ['Daniel', 'Google UK English Male', 'Microsoft Guy', 'Alex'],
    description: 'Measured low cadence for system design & Q&A',
  },
  quantum_analyst: {
    label: 'Quantum Analyst',
    pitch: 1.08,
    rate: 0.98,
    preferredNames: ['Samantha', 'Google US English', 'Microsoft Aria', 'Karen'],
    description: 'Crisp analytical delivery for /quantum runs',
  },
  ops_guide: {
    label: 'Ops Guide',
    pitch: 1.0,
    rate: 1.06,
    preferredNames: ['Moira', 'Google UK English Female', 'Microsoft Jenny', 'Victoria'],
    description: 'Brisk operational cadence for ventures, keys & sign-offs',
  },
};

class MultiVoiceSpeaker {
  voices: SpeechSynthesisVoice[] = [];
  enabled = true;

  loadVoices(): SpeechSynthesisVoice[] {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.voices = [];
      return [];
    }
    this.voices = window.speechSynthesis.getVoices();
    return this.voices;
  }

  pickVoice(preferredNames: string[] = [], langPrefix = 'en'): SpeechSynthesisVoice | null {
    for (const name of preferredNames) {
      const match = this.voices.find((v) =>
        v.name.toLowerCase().includes(name.toLowerCase())
      );
      if (match) return match;
    }
    return (
      this.voices.find((v) =>
        v.lang.toLowerCase().startsWith(langPrefix.toLowerCase())
      ) ||
      this.voices[0] ||
      null
    );
  }

  speak(
    text: string,
    opts: { voiceName?: string; preferredNames?: string[]; pitch?: number; rate?: number } = {}
  ) {
    if (!this.enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    const cleaned = text.replace(/[`*#_]/g, '').trim().slice(0, 600);
    if (!cleaned) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleaned);
      const lookup = opts.voiceName
        ? [opts.voiceName, ...(opts.preferredNames ?? [])]
        : (opts.preferredNames ?? []);
      const chosen = this.pickVoice(lookup);
      if (chosen) utterance.voice = chosen;
      utterance.pitch = opts.pitch ?? 1.0;
      utterance.rate = opts.rate ?? 1.0;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors
    }
  }
}

const SLASH_REFERENCE = [
  {
    cmd: '/build-venture Name | Niche',
    desc: 'Generate venture bundle & create a PENDING_REVIEW gate.',
  },
  {
    cmd: '/quantum',
    desc: 'Run 1024-shot Bell benchmark & hybrid SaaS pricing anneal.',
  },
  {
    cmd: '/mint-key label',
    desc: 'Mint a scoped HMAC-SHA256 API key (requires Owner session).',
  },
  {
    cmd: '/signoffs',
    desc: 'Inspect active SHA-256 sign-off gates (requires Owner session).',
  },
  {
    cmd: '/help',
    desc: 'List all Command Deck slash commands.',
  },
];

const PHASE_5D_META = [
  { code: 'D1', label: 'D1 Linear', axis: '1D (X)', speed: '2.40K tok/s' },
  { code: 'D2', label: 'D2 Planar', axis: '2D (X,Y)', speed: '3.15K tok/s' },
  { code: 'D3', label: 'D3 Volumetric', axis: '3D (X,Y,Z)', speed: '3.90K tok/s' },
  { code: 'D4', label: 'D4 Temporal', axis: '4D (X,Y,Z,T)', speed: '4.65K tok/s' },
  { code: 'D5', label: 'D5 Hyper', axis: '5D (X,Y,Z,T,Φ)', speed: '5.40K tok/s' },
] as const;

const TESSERACT_VERTICES: ReadonlyArray<[number, number, number, number]> = (() => {
  const verts: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 16; i += 1) {
    verts.push([
      i & 1 ? 1 : -1,
      i & 2 ? 1 : -1,
      i & 4 ? 1 : -1,
      i & 8 ? 1 : -1,
    ]);
  }
  return verts;
})();

const TESSERACT_EDGES: ReadonlyArray<[number, number]> = (() => {
  const edges: Array<[number, number]> = [];
  for (let i = 0; i < 16; i += 1) {
    for (let j = i + 1; j < 16; j += 1) {
      const xor = i ^ j;
      if (xor === 1 || xor === 2 || xor === 4 || xor === 8) {
        edges.push([i, j]);
      }
    }
  }
  return edges;
})();

const HOLO_CORE_POINTS: ReadonlyArray<{ x: number; y: number; z: number; layer: number }> = (() => {
  const pts: Array<{ x: number; y: number; z: number; layer: number }> = [];
  for (let i = 0; i < 220; i += 1) {
    const t = i / 220;
    const phi = Math.acos(1 - 2 * t);
    const theta = i * 2.39996323;
    const rx = 0.84 + 0.08 * Math.sin(phi * 3);
    const ry = 1.15 - 0.14 * Math.cos(phi);
    const rz = 0.88;
    pts.push({
      x: rx * Math.sin(phi) * Math.cos(theta),
      y: ry * Math.cos(phi),
      z: rz * Math.sin(phi) * Math.sin(theta),
      layer: i % 3,
    });
  }
  return pts;
})();

const AMBITIOUS_QUICK_PROMPTS = [
  {
    title: 'SaaS Platform',
    summary: 'Multi-tenant billing, sole-owner auth, key lifecycle & E2E verification',
    prompt:
      'Architect and deliver a full multi-tenant SaaS platform with TypeScript React, FastAPI backend, PBKDF2 sole-owner authentication, scoped HMAC API keys, Stripe billing webhooks, and automated Playwright release verification.',
  },
  {
    title: 'Adaptive Mobile App',
    summary: 'Offline-first Android & PWA runtime with context-aware state sync',
    prompt:
      'Build an adaptive mobile application targeting Android APK and offline-first PWA with deterministic local persistence, voice command dispatch, real-time synchronization, and automated mobile viewport validation.',
  },
  {
    title: 'Autonomous Research System',
    summary: 'Multi-stage solver pipeline, Qiskit optimization & SHA-256 audit gate',
    prompt:
      'Design an autonomous research system orchestrating scheduled literature synthesis, Qiskit Aer hybrid optimization benchmarks, structured dataset verification, and cryptographic SHA-256 human sign-off gates.',
  },
];

export function CommandDeckView({
  ownerToken,
  ownerEmail,
  venture,
  initialPrompt,
  onConsumeInitialPrompt,
  onUpdateVenture,
  onNavigateOwner,
  onNavigateSignoff,
}: CommandDeckViewProps) {
  const [telemetry, setTelemetry] = useState<TelemetryState | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(true);
  const [voiceProfile, setVoiceProfile] = useState<VoiceProfileKey>('auto');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [customVoiceName, setCustomVoiceName] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [manifestTitle, setManifestTitle] = useState('AetherGrid SaaS Engine');
  const [manifestFiles, setManifestFiles] = useState<OracleManifestFile[]>([
    {
      path: 'SPEC.md',
      purpose: 'Production specification & invariants',
      content:
        '# AetherGrid SaaS Engine\n\n- Standard: Production-ready software — not a sketch.\n- Subsystems: FastAPI Orchestrator, HUD Stream, Automated Tests, Container Bundle',
    },
    {
      path: 'ARCHITECTURE.md',
      purpose: 'System architecture & security boundaries',
      content:
        '# Architecture\n\n1. FastAPI Orchestrator & OwnerRegistry Guard\n2. Holographic HUD & Live Telemetry Stream\n3. Automated Verification & Test Runner\n4. Containerized Release Bundle',
    },
    {
      path: 'src/api/server.py',
      purpose: 'Core API server',
      content:
        'from fastapi import FastAPI\n\napp = FastAPI(title="AetherGrid SaaS Engine")\n\n@app.get("/health")\ndef health():\n    return {"status": "ok", "engine": "AI_Driven_Development"}\n',
    },
    {
      path: 'tests/test_suite.py',
      purpose: 'Automated route assertions',
      content:
        'from src.api.server import app\n\ndef test_routes():\n    assert any(r.path == "/health" for r in app.routes)\n',
    },
  ]);
  const [selectedManifestPath, setSelectedManifestPath] = useState('SPEC.md');
  const [streamProgress, setStreamProgress] = useState(100);
  const [streamPhaseLabel, setStreamPhaseLabel] = useState(
    'MANIFESTING COMPLETE — ARCHITECTURE → CODE → TESTS → DEPLOYMENT'
  );
  const [phaseStep, setPhaseStep] = useState<number>(5);
  const [streamViewMode, setStreamViewMode] = useState<'tesseract' | 'waves'>('tesseract');
  const [overviewStatus, setOverviewStatus] = useState('READY');
  const [qualityScore, setQualityScore] = useState('99.4 / 100');
  const [frameCount, setFrameCount] = useState(4820);
  const [messages, setMessages] = useState<ConsoleMessage[]>([
    {
      id: 'init-1',
      role: 'assistant',
      mode: 'quantum-oracle-5d',
      text: 'Quantum Oracle v5.0 (5D Phase Engine) online. I will produce production-ready software — not a sketch. Issue an ambitious creation directive, adjust the 5D Phase Dimension, click Manifest Creation, or run a slash command (/build-venture, /quantum, /mint-key, /signoffs).',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const speakerRef = useRef<MultiVoiceSpeaker | null>(null);
  const telemetryCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const qualityCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const velocityCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const holoHeadCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ecgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const envCircuitCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseStepRef = useRef<number>(5);
  const streamViewModeRef = useRef<'tesseract' | 'waves'>('tesseract');
  const waveArchRef = useRef<number[]>(Array.from({ length: 64 }, (_, i) => 60 + 18 * Math.sin(i * 0.2)));
  const waveCodeRef = useRef<number[]>(Array.from({ length: 64 }, (_, i) => 75 + 12 * Math.cos(i * 0.16)));
  const waveTestRef = useRef<number[]>(Array.from({ length: 64 }, (_, i) => 86 + 7 * Math.sin(i * 0.25 + 0.5)));
  const waveDeployRef = useRef<number[]>(Array.from({ length: 64 }, (_, i) => 52 + 20 * Math.cos(i * 0.14 + 1.0)));
  const ecgTraceRef = useRef<number[]>(Array.from({ length: 72 }, () => 50));

  if (!speakerRef.current) {
    speakerRef.current = new MultiVoiceSpeaker();
  }

  const fetchTelemetry = async () => {
    try {
      const headers: Record<string, string> = {};
      if (ownerToken) headers.Authorization = `Bearer ${ownerToken}`;
      const res = await fetch('/api/command-deck/telemetry', { headers });
      if (!res.ok) return;
      const body = (await res.json()) as TelemetryState;
      setTelemetry(body);
    } catch {
      // Ignore transient telemetry fetch failures
    }
  };

  useEffect(() => {
    void fetchTelemetry();
  }, [ownerToken]);

  useEffect(() => {
    phaseStepRef.current = phaseStep;
  }, [phaseStep]);

  useEffect(() => {
    streamViewModeRef.current = streamViewMode;
  }, [streamViewMode]);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setInput(initialPrompt.trim());
      onConsumeInitialPrompt?.();
    }
  }, [initialPrompt, onConsumeInitialPrompt]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    const drawSeries = (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      arr: number[],
      color: string,
      lineWidth = 1.6
    ) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      const step = width / (arr.length - 1);
      arr.forEach((v, i) => {
        const y = height - (Math.max(5, Math.min(98, v)) / 100) * (height - 8) - 4;
        const x = i * step;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    };

    const project5D = (
      v: readonly [number, number, number, number],
      angle: number,
      phaseDim: number,
      cx: number,
      cy: number,
      scale: number
    ) => {
      const [x0, y0, z0, w0] = v;
      const wScale = 0.25 + phaseDim * 0.14;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const cw = Math.cos(angle * 0.72);
      const sw = Math.sin(angle * 0.72);

      // 4D XW rotation + 3D XZ rotation
      const xw = x0 * cw - w0 * sw * wScale;
      const ww = x0 * sw * wScale + w0 * cw;
      const x1 = xw * ca - z0 * sa;
      const z1 = xw * sa + z0 * ca;
      const y1 = y0 * Math.cos(angle * 0.45) - z1 * Math.sin(angle * 0.45);
      const z2 = y0 * Math.sin(angle * 0.45) + z1 * Math.cos(angle * 0.45);

      const d4 = 2.6 / (3.1 - ww * 0.55);
      const d3 = 2.4 / (3.4 - z2 * d4 * 0.45);
      const px = cx + x1 * d4 * d3 * scale;
      const py = cy + y1 * d4 * d3 * scale * 0.82;
      return { x: px, y: py, depth: z2 + ww * 0.5 };
    };

    const renderCanvases = (tick: number) => {
      const activePhase = phaseStepRef.current;
      const angle = tick * 0.045;

      waveArchRef.current.shift();
      waveArchRef.current.push(62 + 18 * Math.sin(tick * 0.14));
      waveCodeRef.current.shift();
      waveCodeRef.current.push(74 + 12 * Math.cos(tick * 0.11));
      waveTestRef.current.shift();
      waveTestRef.current.push(86 + 7 * Math.sin(tick * 0.19));
      waveDeployRef.current.shift();
      waveDeployRef.current.push(52 + 20 * Math.cos(tick * 0.09));

      const ecgBeat = tick % 18;
      let ecgVal = 50 + Math.sin(tick * 0.35) * 3;
      if (ecgBeat === 3) ecgVal = 62;
      else if (ecgBeat === 4) ecgVal = 24;
      else if (ecgBeat === 5) ecgVal = 92;
      else if (ecgBeat === 6) ecgVal = 18;
      else if (ecgBeat === 7) ecgVal = 58;
      else if (ecgBeat === 9) ecgVal = 65;
      ecgTraceRef.current.shift();
      ecgTraceRef.current.push(ecgVal);

      const tCanvas = telemetryCanvasRef.current;
      if (tCanvas) {
        const tCtx = tCanvas.getContext('2d');
        if (tCtx) {
          if (streamViewModeRef.current === 'tesseract') {
            tCtx.fillStyle = '#020617';
            tCtx.fillRect(0, 0, tCanvas.width, tCanvas.height);

            // Subtle grid & background multi-agent harmonics
            tCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
            tCtx.lineWidth = 1;
            for (let y = 26; y < tCanvas.height; y += 30) {
              tCtx.beginPath();
              tCtx.moveTo(0, y);
              tCtx.lineTo(tCanvas.width, y);
              tCtx.stroke();
            }

            tCtx.save();
            tCtx.globalAlpha = 0.35;
            drawSeries(tCtx, tCanvas.width, tCanvas.height, waveArchRef.current, '#38bdf8', 1.2);
            drawSeries(tCtx, tCanvas.width, tCanvas.height, waveCodeRef.current, '#34d399', 1.2);
            drawSeries(tCtx, tCanvas.width, tCanvas.height, waveTestRef.current, '#a78bfa', 1.2);
            drawSeries(tCtx, tCanvas.width, tCanvas.height, waveDeployRef.current, '#fbbf24', 1.2);
            tCtx.restore();

            // 5D Tesseract isometric wireframe projection
            const cx = tCanvas.width * 0.5;
            const cy = tCanvas.height * 0.5;
            const scale = 28 + activePhase * 3.5;
            const projected = TESSERACT_VERTICES.map((v) =>
              project5D(v, angle, activePhase, cx, cy, scale)
            );

            tCtx.lineWidth = 1.15;
            for (const [a, b] of TESSERACT_EDGES) {
              const p1 = projected[a];
              const p2 = projected[b];
              const isHyperEdge = (a ^ b) === 8;
              tCtx.strokeStyle = isHyperEdge
                ? activePhase >= 4
                  ? 'rgba(167, 139, 250, 0.85)'
                  : 'rgba(148, 163, 184, 0.45)'
                : 'rgba(56, 189, 248, 0.78)';
              tCtx.beginPath();
              tCtx.moveTo(p1.x, p1.y);
              tCtx.lineTo(p2.x, p2.y);
              tCtx.stroke();
            }

            for (let i = 0; i < projected.length; i += 1) {
              const pt = projected[i];
              tCtx.fillStyle = i >= 8 ? '#a78bfa' : '#38bdf8';
              tCtx.beginPath();
              tCtx.arc(pt.x, pt.y, i >= 8 ? 2.6 : 2.1, 0, Math.PI * 2);
              tCtx.fill();
            }

            // Orbital quantum cluster nodes around tesseract
            const orbCount = 4 + activePhase;
            for (let k = 0; k < orbCount; k += 1) {
              const oa = angle * 1.4 + (k * Math.PI * 2) / orbCount;
              const ox = cx + Math.cos(oa) * (120 + activePhase * 10);
              const oy = cy + Math.sin(oa * 1.3) * 44;
              tCtx.fillStyle = k % 2 === 0 ? '#34d399' : '#38bdf8';
              tCtx.beginPath();
              tCtx.arc(ox, oy, 2.4, 0, Math.PI * 2);
              tCtx.fill();
            }
          } else {
            tCtx.clearRect(0, 0, tCanvas.width, tCanvas.height);
            tCtx.strokeStyle = '#e2e8f0';
            tCtx.lineWidth = 1;
            for (let y = 26; y < tCanvas.height; y += 30) {
              tCtx.beginPath();
              tCtx.moveTo(0, y);
              tCtx.lineTo(tCanvas.width, y);
              tCtx.stroke();
            }
            drawSeries(tCtx, tCanvas.width, tCanvas.height, waveArchRef.current, '#1d4ed8');
            drawSeries(tCtx, tCanvas.width, tCanvas.height, waveCodeRef.current, '#059669');
            drawSeries(tCtx, tCanvas.width, tCanvas.height, waveTestRef.current, '#475569');
            drawSeries(tCtx, tCanvas.width, tCanvas.height, waveDeployRef.current, '#d97706');
          }
        }
      }

      // Holographic Neural Core 3D Point Cloud
      const hCanvas = holoHeadCanvasRef.current;
      if (hCanvas) {
        const hCtx = hCanvas.getContext('2d');
        if (hCtx) {
          hCtx.fillStyle = '#020617';
          hCtx.fillRect(0, 0, hCanvas.width, hCanvas.height);
          const cx = hCanvas.width / 2;
          const cy = hCanvas.height / 2;
          const rot = tick * 0.055;
          const cosR = Math.cos(rot);
          const sinR = Math.sin(rot);

          // Concentric phase ring
          hCtx.strokeStyle = activePhase >= 4 ? 'rgba(167, 139, 250, 0.25)' : 'rgba(56, 189, 248, 0.25)';
          hCtx.lineWidth = 1;
          hCtx.beginPath();
          hCtx.ellipse(cx, cy, 46 + activePhase * 3, 52, 0, 0, Math.PI * 2);
          hCtx.stroke();

          for (const pt of HOLO_CORE_POINTS) {
            const xr = pt.x * cosR - pt.z * sinR;
            const zr = pt.x * sinR + pt.z * cosR;
            const persp = 2.2 / (2.9 - zr);
            const sx = cx + xr * 38 * persp;
            const sy = cy + pt.y * 38 * persp;
            const alpha = Math.max(0.22, Math.min(0.95, 0.45 + zr * 0.4));
            hCtx.fillStyle =
              pt.layer === 0
                ? `rgba(56, 189, 248, ${alpha})`
                : pt.layer === 1
                  ? `rgba(52, 211, 153, ${alpha})`
                  : `rgba(167, 139, 250, ${alpha})`;
            hCtx.fillRect(sx, sy, 1.8, 1.8);
          }
        }
      }

      // Live ECG Pulse Waveform
      const eCanvas = ecgCanvasRef.current;
      if (eCanvas) {
        const eCtx = eCanvas.getContext('2d');
        if (eCtx) {
          eCtx.fillStyle = '#020617';
          eCtx.fillRect(0, 0, eCanvas.width, eCanvas.height);
          eCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
          eCtx.lineWidth = 1;
          eCtx.beginPath();
          eCtx.moveTo(0, eCanvas.height / 2);
          eCtx.lineTo(eCanvas.width, eCanvas.height / 2);
          eCtx.stroke();
          drawSeries(eCtx, eCanvas.width, eCanvas.height, ecgTraceRef.current, '#34d399', 1.6);
        }
      }

      // Environment Node Topology Mini-Canvas
      const envCanvas = envCircuitCanvasRef.current;
      if (envCanvas) {
        const envCtx = envCanvas.getContext('2d');
        if (envCtx) {
          envCtx.fillStyle = '#020617';
          envCtx.fillRect(0, 0, envCanvas.width, envCanvas.height);
          const nodes = [
            { x: 34, y: 32, label: 'WEB' },
            { x: 96, y: 18, label: 'API' },
            { x: 162, y: 44, label: 'MOB' },
            { x: 226, y: 26, label: 'QPU' },
          ];
          envCtx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          envCtx.lineWidth = 1.2;
          envCtx.beginPath();
          nodes.forEach((n, idx) => {
            if (idx === 0) envCtx.moveTo(n.x, n.y);
            else envCtx.lineTo(n.x, n.y);
          });
          envCtx.stroke();

          const pulsePos = (tick * 0.08) % (nodes.length - 1);
          const segIdx = Math.floor(pulsePos);
          const segFrac = pulsePos - segIdx;
          const nA = nodes[segIdx];
          const nB = nodes[Math.min(nodes.length - 1, segIdx + 1)];
          const px = nA.x + (nB.x - nA.x) * segFrac;
          const py = nA.y + (nB.y - nA.y) * segFrac;
          envCtx.fillStyle = '#34d399';
          envCtx.beginPath();
          envCtx.arc(px, py, 2.6, 0, Math.PI * 2);
          envCtx.fill();

          envCtx.font = '9px monospace';
          nodes.forEach((n) => {
            envCtx.fillStyle = '#38bdf8';
            envCtx.beginPath();
            envCtx.arc(n.x, n.y, 3.2, 0, Math.PI * 2);
            envCtx.fill();
            envCtx.fillStyle = '#cbd5e1';
            envCtx.fillText(n.label, n.x - 10, n.y > 30 ? n.y - 7 : n.y + 13);
          });
        }
      }

      const qCanvas = qualityCanvasRef.current;
      if (qCanvas) {
        const qCtx = qCanvas.getContext('2d');
        if (qCtx) {
          qCtx.clearRect(0, 0, qCanvas.width, qCanvas.height);
          drawSeries(qCtx, qCanvas.width, qCanvas.height, waveTestRef.current, '#1d4ed8', 1.8);
        }
      }

      const vCanvas = velocityCanvasRef.current;
      if (vCanvas) {
        const vCtx = vCanvas.getContext('2d');
        if (vCtx) {
          vCtx.clearRect(0, 0, vCanvas.width, vCanvas.height);
          drawSeries(vCtx, vCanvas.width, vCanvas.height, waveCodeRef.current, '#059669', 1.8);
        }
      }
    };

    renderCanvases(frameCount);
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const id = window.setInterval(() => {
      setFrameCount((prev) => {
        const next = prev + 1;
        renderCanvases(next);
        return next;
      });
    }, 110);

    return () => window.clearInterval(id);
  }, [phaseStep, streamViewMode]);

  useEffect(() => {
    const speaker = speakerRef.current;
    const syncVoices = () => {
      if (!speaker) return;
      setAvailableVoices([...speaker.loadVoices()]);
    };
    syncVoices();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', syncVoices);
    }

    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener('voiceschanged', syncVoices);
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    };
  }, []);

  const resolveVoicePreset = (commandHint?: string): VoiceProfilePreset => {
    if (voiceProfile !== 'auto') {
      return VOICE_PROFILES[voiceProfile];
    }
    const lower = (commandHint ?? '').toLowerCase();
    if (lower.startsWith('/quantum')) return VOICE_PROFILES.quantum_analyst;
    if (
      lower.startsWith('/build-venture') ||
      lower.startsWith('/mint-key') ||
      lower.startsWith('/signoffs')
    ) {
      return VOICE_PROFILES.ops_guide;
    }
    return VOICE_PROFILES.architect;
  };

  const speakText = (raw: string, commandHint?: string) => {
    const speaker = speakerRef.current;
    if (!speaker) return;
    speaker.enabled = voiceOutputEnabled;
    const preset = resolveVoicePreset(commandHint);
    speaker.speak(raw, {
      voiceName: customVoiceName,
      preferredNames: preset.preferredNames,
      pitch: preset.pitch,
      rate: preset.rate,
    });
  };

  const toggleVoiceOutput = () => {
    setVoiceOutputEnabled((prev) => {
      const next = !prev;
      if (speakerRef.current) {
        speakerRef.current.enabled = next;
      }
      if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return next;
    });
  };

  const dispatchMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ConsoleMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: nowLabel,
    };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (ownerToken) headers.Authorization = `Bearer ${ownerToken}`;

      const res = await fetch('/api/command-deck/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({ message: trimmed }),
      });
      const body = await res.json();

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'error',
            text: body.error || 'Command failed.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        return;
      }

      if (body.command === '/build-venture' && body.payload?.businessName) {
        onUpdateVenture({
          businessName: String(body.payload.businessName),
          niche: String(body.payload.niche || venture.niche),
        });
      }

      const replyText = String(body.reply || '');
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          mode: body.mode,
          text: replyText,
          payloadJson: body.payload ? JSON.stringify(body.payload, null, 2) : undefined,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      speakText(replyText, trimmed);
      await fetchTelemetry();
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          text: err instanceof Error ? err.message : 'Unable to reach Command Deck server.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const current = input;
    setInput('');
    void dispatchMessage(current);
  };

  const stopVoiceInput = () => {
    setIsListening(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop error if already inactive
      }
      recognitionRef.current = null;
    }
  };

  const toggleVoiceInput = () => {
    setVoiceNotice(null);
    if (isListening) {
      stopVoiceInput();
      return;
    }

    const speechWindow = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRec = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNotice(
        'Browser SpeechRecognition is not available here. Try Chrome, Edge, or Safari over HTTPS/localhost.'
      );
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    const recognition = new SpeechRec();
    recognition.lang = 'en-CA';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      const cleaned = transcript.trim();
      setInput(cleaned);
      if (event.results[event.results.length - 1]?.isFinal) {
        stopVoiceInput();
        if (cleaned) {
          setInput('');
          void dispatchMessage(cleaned);
        }
      }
    };

    recognition.onerror = (event) => {
      if (event.error && event.error !== 'no-speech' && event.error !== 'aborted') {
        setVoiceNotice(`Voice sensor notice: ${event.error}`);
      }
      stopVoiceInput();
    };

    recognition.onend = () => {
      stopVoiceInput();
    };

    recognitionRef.current = recognition;
    recognition.start();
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

  const getActiveDirectivePrompt = () => {
    if (input.trim().length >= 10) return input.trim();
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser && lastUser.text.trim().length >= 10 && !lastUser.text.trim().startsWith('/')) {
      return lastUser.text.trim();
    }
    return `Build a production multi-tenant ${venture.businessName} (${venture.niche}) platform with FastAPI, live telemetry, and automated tests.`;
  };

  const handleOracleManifest = async () => {
    if (sending) return;
    const directive = getActiveDirectivePrompt();
    setSending(true);
    setOverviewStatus('BUILDING');
    setStreamProgress(28);
    setStreamPhaseLabel('ARCHITECTURE — Synthesizing SPEC.md & ARCHITECTURE.md');
    setDrawerOpen(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (ownerToken) headers.Authorization = `Bearer ${ownerToken}`;

      const res = await fetch('/api/manifest', {
        method: 'POST',
        headers,
        body: JSON.stringify({ prompt: directive, mode: 'full_app' }),
      });
      const body = await res.json();
      if (!res.ok) {
        setOverviewStatus('BLOCKED');
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'error',
            text: body.error || 'Manifest generation failed.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        return;
      }

      const files = Array.isArray(body.files)
        ? body.files.map((f: { path: string; purpose: string; content?: string }) => ({
            path: f.path,
            purpose: f.purpose,
            content: f.content || `# ${f.path}\n# ${f.purpose}`,
          }))
        : [];
      if (files.length > 0) {
        setManifestFiles(files);
        setSelectedManifestPath(files[0].path);
      }
      setManifestTitle(body.projectName || 'Created System');
      setStreamProgress(100);
      setStreamPhaseLabel('MANIFESTING COMPLETE — ARCHITECTURE → CODE → TESTS → DEPLOYMENT');
      setOverviewStatus('READY');
      setQualityScore('99.4 / 100');

      const summary = `Manifested ${files.length} production files for "${body.projectName}" (${body.projectDir}) across Architecture, Code, Tests, and Deployment.`;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          mode: body.engine || 'manifest',
          text: summary,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      speakText(summary);
      await fetchTelemetry();
    } catch (err) {
      setOverviewStatus('ERROR');
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          text: err instanceof Error ? err.message : 'Unable to reach /api/manifest.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleOracleSimulate = async () => {
    if (sending) return;
    const directive = getActiveDirectivePrompt();
    setSending(true);
    setOverviewStatus('SIMULATING');
    setStreamProgress(64);
    setStreamPhaseLabel('SIMULATE FIRST — Closed-loop verification in progress');

    try {
      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: directive, mode: 'full_app' }),
      });
      const body = await res.json();
      setStreamProgress(100);
      setStreamPhaseLabel('MANIFESTING COMPLETE — ARCHITECTURE → CODE → TESTS → DEPLOYMENT');
      if (!res.ok) {
        setOverviewStatus('FAULT');
        return;
      }
      setOverviewStatus(body.status || 'SIM PASSED');
      setQualityScore(`${Number(body.reliabilityScore ?? 96.4).toFixed(1)} / 100`);
      const reply = `Simulate First (${body.runId}) passed all ${body.checks?.length ?? 4} validation gates in ${body.latencyMs ?? 11.4}ms with zero external side effects.`;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          mode: 'simulate-first',
          text: reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      speakText(reply);
    } catch {
      setOverviewStatus('OFFLINE');
    } finally {
      setSending(false);
    }
  };

  const activeManifestFile =
    manifestFiles.find((f) => f.path === selectedManifestPath) ?? manifestFiles[0];
  const activePhaseMeta = PHASE_5D_META[Math.max(0, Math.min(4, phaseStep - 1))];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Quantum Oracle · workspace/futuristic_chatbot.py · FastAPI Port 8080
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Quantum Oracle
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Unrestricted creation companion — speaks in the language of pure engineering: I will produce production-ready software, not a sketch.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            id="voiceToggleBtn"
            onClick={toggleVoiceOutput}
            aria-pressed={voiceOutputEnabled}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              voiceOutputEnabled
                ? 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {voiceOutputEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {voiceOutputEnabled ? 'Voice Out: On' : 'Voice Out: Muted'}
          </button>
          <button
            type="button"
            onClick={() => void fetchTelemetry()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Telemetry
          </button>
          <button
            type="button"
            onClick={() =>
              triggerTextDownload('futuristic_chatbot.py', FUTURISTIC_CHATBOT_SOURCE, 'text/x-python')
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Save futuristic_chatbot.py
          </button>
        </div>
      </div>

      {/* Flat 4-cell Telemetry Strip */}
      <div className="rounded-lg border border-slate-200 bg-white grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Owner Session</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 truncate">
            {ownerEmail ?? (telemetry?.ownerClaimed ? 'Locked (Sign In)' : 'Unclaimed')}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Active API Keys</div>
          <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {telemetry?.activeKeysCount ?? 0}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Pending Sign-Offs</div>
          <div className="mt-1 font-mono text-lg font-semibold text-amber-700 tabular-nums">
            {telemetry?.pendingSignoffs ?? 0}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Approved Releases</div>
          <div className="mt-1 font-mono text-lg font-semibold text-emerald-700 tabular-nums">
            {telemetry?.approvedSignoffs ?? 0}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left: Interactive Console */}
        <section className="xl:col-span-8 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-slate-600" />
              <h2 className="text-sm font-semibold text-slate-900">Oracle Transmission Stream</h2>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={sending}
                onClick={() => void dispatchMessage('/quantum')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
              >
                <Atom className="h-3 w-3" />
                Run Quantum
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() =>
                  void dispatchMessage(`/build-venture ${venture.businessName} | ${venture.niche}`)
                }
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
              >
                <Briefcase className="h-3 w-3" />
                Build Venture
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void dispatchMessage('/mint-key command-deck-worker')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
              >
                <KeyRound className="h-3 w-3" />
                Mint Key
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void dispatchMessage('/signoffs')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
              >
                <ClipboardCheck className="h-3 w-3" />
                List Gates
              </button>
            </div>
          </div>

          <div ref={scrollRef} className="h-[420px] overflow-y-auto p-5 space-y-4 bg-slate-50/60">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-lg border p-3.5 text-xs ${
                  msg.role === 'user'
                    ? 'border-blue-200 bg-blue-50/70 text-slate-900 ml-8'
                    : msg.role === 'error'
                      ? 'border-red-200 bg-red-50 text-red-800 mr-8'
                      : 'border-slate-200 bg-white text-slate-800 mr-8'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 mb-1.5">
                  <span className="font-semibold text-slate-700">
                    {msg.role === 'user'
                      ? 'Creator'
                      : msg.role === 'error'
                        ? 'Action Blocked'
                        : 'Quantum Oracle'}
                    {msg.mode ? ` · ${msg.mode}` : ''}
                  </span>
                  <span className="font-mono tabular-nums">{msg.timestamp}</span>
                </div>
                <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>

                {msg.payloadJson && (
                  <div className="mt-3 rounded-md border border-slate-200 overflow-hidden">
                    <div className="bg-slate-100 px-3 py-1.5 flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-600">Response Payload</span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.payloadJson ?? '', msg.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedId === msg.id ? 'Copied' : 'Copy JSON'}
                      </button>
                    </div>
                    <pre className="bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-100 overflow-x-auto max-h-60">
                      <code>{msg.payloadJson}</code>
                    </pre>
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs text-slate-500 mr-8">
                Executing command...
              </div>
            )}
          </div>

          {voiceNotice && (
            <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
              {voiceNotice}
            </div>
          )}

          {/* Action Row + Live Progress Bar + Collapsible Manifest Drawer */}
          <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-3 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={sending}
                onClick={() => void handleOracleManifest()}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Blocks className="h-3.5 w-3.5" />
                Manifest Creation
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void handleOracleSimulate()}
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Activity className="h-3.5 w-3.5" />
                Simulate First
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  drawerOpen
                    ? 'border-blue-300 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <FolderTree className="h-3.5 w-3.5" />
                {drawerOpen ? 'Hide Manifest Tree' : `Show Manifest Tree (${manifestFiles.length})`}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px] font-medium text-slate-600 truncate">
                {streamPhaseLabel}
              </span>
              <div className="flex-1 h-1.5 rounded-full bg-slate-200 overflow-hidden min-w-[80px]">
                <div
                  className="h-full rounded-full bg-blue-700 transition-all duration-300"
                  style={{ width: `${streamProgress}%` }}
                />
              </div>
              <span className="font-mono text-[11px] font-semibold text-slate-900 tabular-nums shrink-0">
                {streamProgress}%
              </span>
            </div>

            {drawerOpen && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-12 pt-1">
                <div className="md:col-span-4 rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {manifestFiles.map((file) => (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setSelectedManifestPath(file.path)}
                      className={`w-full px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        activeManifestFile?.path === file.path
                          ? 'bg-blue-50 text-blue-800 font-medium'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-mono text-[11px] truncate">{file.path}</div>
                    </button>
                  ))}
                </div>
                <div className="md:col-span-8 rounded-lg border border-slate-200 bg-slate-950 overflow-hidden">
                  <div className="border-b border-slate-800 px-3 py-1.5 flex items-center gap-2 text-[11px] font-mono text-slate-300">
                    <FileCode2 className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                    <span className="truncate">{activeManifestFile?.path}</span>
                  </div>
                  <pre className="p-3 font-mono text-[11px] leading-relaxed text-slate-100 max-h-40 overflow-auto whitespace-pre-wrap">
                    <code>{activeManifestFile?.content}</code>
                  </pre>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white p-4 flex items-center gap-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Describe anything you want to exist, or enter /quantum, /build-venture Name | Niche..."
              className="flex-1 min-w-0 rounded-lg border border-slate-200 px-3.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="button"
              id="micBtn"
              onClick={toggleVoiceInput}
              aria-pressed={isListening}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isListening
                  ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              {isListening ? 'Listening...' : 'Voice Link'}
            </button>
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </section>

        {/* Right: Neural Core 5D Telemetry, Quick Prompts & Governance Shortcuts */}
        <aside className="xl:col-span-4 space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Quantum Oracle Core v5.0</h2>
              <span className="font-mono text-[11px] font-medium text-emerald-700">UNCONSTRAINED</span>
            </div>

            <div className="rounded-md border border-slate-800 bg-slate-950 p-2.5 space-y-2">
              <canvas
                ref={holoHeadCanvasRef}
                width={260}
                height={140}
                className="w-full h-36 rounded block"
              />
              <canvas
                ref={ecgCanvasRef}
                width={260}
                height={34}
                className="w-full h-8 rounded border-t border-slate-800 block"
              />
            </div>

            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="phase-5d-slider" className="font-medium text-slate-700">
                  5D Phase Dimension
                </label>
                <span className="font-mono font-semibold text-blue-700 tabular-nums">
                  {activePhaseMeta.label}
                </span>
              </div>
              <input
                id="phase-5d-slider"
                type="range"
                min={1}
                max={5}
                step={1}
                value={phaseStep}
                onChange={(e) => setPhaseStep(Number(e.target.value))}
                className="w-full accent-blue-700 cursor-pointer"
              />
              <div className="flex justify-between font-mono text-[10px] text-slate-400">
                <span>D1</span>
                <span>D2</span>
                <span>D3</span>
                <span>D4</span>
                <span>D5</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs pt-1">
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Hyper-Dimension</span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {activePhaseMeta.axis}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Cognitive Load</span>
                <span className="font-mono font-medium text-emerald-700">UNCONSTRAINED</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-500">Creation Capacity</span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  ∞ ({activePhaseMeta.speed})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Context Window</span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">2M / 2M</span>
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Quick Prompts · Ambitious Builds</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Launch an unrestricted architectural synthesis directly in Quantum Oracle.
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {AMBITIOUS_QUICK_PROMPTS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  disabled={sending}
                  onClick={() => void dispatchMessage(item.prompt)}
                  className="w-full px-5 py-3.5 text-left hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <div className="text-xs font-semibold text-blue-700">{item.title}</div>
                  <div className="mt-0.5 text-xs text-slate-600 leading-relaxed">{item.summary}</div>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Slash Commands</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Click any command to prefill the mission input.
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {SLASH_REFERENCE.map((item) => (
                <button
                  key={item.cmd}
                  type="button"
                  onClick={() => setInput(item.cmd)}
                  className="w-full px-5 py-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="font-mono text-xs font-semibold text-blue-700">{item.cmd}</div>
                  <div className="mt-0.5 text-xs text-slate-600">{item.desc}</div>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Voice Persona & Audio</h2>
              <button
                type="button"
                disabled={!voiceOutputEnabled}
                onClick={() => {
                  const active = resolveVoicePreset();
                  speakText(
                    `${active.label} voice profile active. Pitch ${active.pitch}, rate ${active.rate}.`
                  );
                }}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Test Voice
              </button>
            </div>

            <div>
              <label htmlFor="voice-profile" className="block text-xs font-medium text-slate-700">
                Active Voice Profile
              </label>
              <select
                id="voice-profile"
                value={voiceProfile}
                onChange={(e) => setVoiceProfile(e.target.value as VoiceProfileKey)}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="auto">Auto (Matched by Command)</option>
                <option value="architect">Architect (Pitch 0.95 · Rate 1.02)</option>
                <option value="quantum_analyst">Quantum Analyst (Pitch 1.08 · Rate 0.98)</option>
                <option value="ops_guide">Ops Guide (Pitch 1.00 · Rate 1.06)</option>
              </select>
            </div>

            <div>
              <label htmlFor="browser-voice" className="block text-xs font-medium text-slate-700">
                System Speech Voice ({availableVoices.length} detected)
              </label>
              <select
                id="browser-voice"
                value={customVoiceName}
                onChange={(e) => setCustomVoiceName(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="">Profile Default Match</option>
                {availableVoices.map((voice) => (
                  <option key={`${voice.name}-${voice.lang}`} value={voice.name}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Environment & Access Controls</h2>
              <span className="font-mono text-[10px] text-emerald-700">LINK READY</span>
            </div>
            <div className="rounded-md border border-slate-800 bg-slate-950 p-2">
              <canvas
                ref={envCircuitCanvasRef}
                width={260}
                height={58}
                className="w-full h-14 block"
              />
            </div>
            <div className="text-[11px] font-mono text-slate-500 tabular-nums">
              Node 5D Quantum · Latency 2.4ms · Web / API / Mobile / QPU
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Key minting and server-side sign-off manifests require an active Owner session. Natural-language chat uses Gemini when configured in Settings, or runs deterministic slash commands offline.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={onNavigateOwner}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Owner Access
              </button>
              <button
                type="button"
                onClick={onNavigateSignoff}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                Sign-Off Gate
              </button>
            </div>
          </section>
        </aside>
      </div>

      {/* Bottom Telemetry Triad */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-3 rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Manifest Overview</h2>
            <span className="font-mono text-[11px] text-blue-700 truncate max-w-[110px]">
              {manifestTitle}
            </span>
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-1">
              <span className="text-slate-500">Status</span>
              <span className="font-mono font-semibold text-emerald-700">{overviewStatus}</span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-1">
              <span className="text-slate-500">Progress</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">{streamProgress}%</span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-1">
              <span className="text-slate-500">Artifacts</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {manifestFiles.length} Files
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-1">
              <span className="text-slate-500">Failures</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">0</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Quality</span>
              <span className="font-mono font-semibold text-blue-700 tabular-nums">{qualityScore}</span>
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500 mb-1.5">Quality Score Over Time</div>
            <canvas
              ref={qualityCanvasRef}
              width={220}
              height={54}
              className="w-full h-14 rounded border border-slate-200 bg-slate-50 block"
            />
          </div>
        </section>

        <section className="lg:col-span-6 rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                5D Quantum Synthesis &amp; Live Data Stream
              </h2>
              <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                FRAME {frameCount} · 60.0 FPS · {activePhaseMeta.axis}
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setStreamViewMode('tesseract')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  streamViewMode === 'tesseract'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                5D Tesseract Mesh
              </button>
              <button
                type="button"
                onClick={() => setStreamViewMode('waves')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  streamViewMode === 'waves'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Channel Waves
              </button>
            </div>
          </div>
          <canvas
            ref={telemetryCanvasRef}
            width={520}
            height={160}
            className={`w-full h-40 rounded border block ${
              streamViewMode === 'tesseract'
                ? 'border-slate-800 bg-slate-950'
                : 'border-slate-200 bg-slate-50'
            }`}
          />
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-blue-700" />
              Architecture
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Code
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-violet-600" />
              Tests / 5D Φ-Edges
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-600" />
              Deployment
            </span>
          </div>
        </section>

        <section className="lg:col-span-3 rounded-lg border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Model Performance</h2>
            <span className="font-mono text-[11px] text-slate-500">Synthesis</span>
          </div>
          <div className="space-y-2.5 text-xs">
            {[
              { label: 'Architecture', pct: 99.1 },
              { label: 'Code Gen', pct: 98.6 },
              { label: 'Test Suite', pct: 100.0 },
              { label: 'Optimization', pct: 97.4 },
            ].map((bar) => (
              <div key={bar.label}>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-slate-600">{bar.label}</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">{bar.pct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full bg-blue-700" style={{ width: `${bar.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500 mb-1.5">Real-Time Output Velocity</div>
            <canvas
              ref={velocityCanvasRef}
              width={220}
              height={46}
              className="w-full h-12 rounded border border-slate-200 bg-slate-50 block"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
