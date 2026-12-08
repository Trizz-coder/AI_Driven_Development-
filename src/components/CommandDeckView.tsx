import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Atom,
  Briefcase,
  Check,
  ClipboardCheck,
  Copy,
  Download,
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
  const [messages, setMessages] = useState<ConsoleMessage[]>([
    {
      id: 'init-1',
      role: 'assistant',
      mode: 'quantum-oracle',
      text: 'Quantum Oracle online. I will produce production-ready software — not a sketch. Issue an ambitious creation directive or execute a deterministic slash command (/build-venture, /quantum, /mint-key, /signoffs).',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const speakerRef = useRef<MultiVoiceSpeaker | null>(null);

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

          <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white p-4 flex items-center gap-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter /build-venture Name | Niche, /quantum, /mint-key label, or ask a question..."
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

        {/* Right: Quick Prompts, Slash Commands & Governance Shortcuts */}
        <aside className="xl:col-span-4 space-y-6">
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
            <h2 className="text-sm font-semibold text-slate-900">Access & Sign-Off Controls</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Key minting and server-side sign-off manifests require an active Owner session. Natural-language chat uses Gemini when configured in Settings, or runs deterministic slash commands offline.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={onNavigateOwner}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Owner Access
              </button>
              <button
                type="button"
                onClick={onNavigateSignoff}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                Sign-Off Gate
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
