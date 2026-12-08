import { useMemo, useState } from 'react';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import {
  AUTH_AND_BILLING_PAGE_SOURCE,
  DEFAULT_STACK_CONFIG,
  FUTURISTIC_CHATBOT_SOURCE,
  KEY_FACTORY_SOURCE,
  MAIN_WORKSPACE_ORACLE_SOURCE,
  OWNED_APP_CORE_SOL,
  OWNER_REGISTRY_SOURCE,
  QUANTUM_ENGINE_SOURCE,
  SIGNOFF_GATE_SOURCE,
  SUBSCRIPTIONS_AND_AUTH_SOURCE,
  StackConfig,
  VentureInput,
  generateAgentSystemPrompt,
  generateBusinessLaunchpadPy,
  generateDockerCompose,
  generateDockerfile,
  generateSingleFileBootstrapper,
} from '../lib/stackTemplates';
import { triggerTextDownload } from '../lib/download';

interface StackArchitectViewProps {
  config: StackConfig;
  venture: VentureInput;
  onChange: (next: StackConfig) => void;
}

type FileKey =
  | 'bundle'
  | 'dockerfile'
  | 'compose'
  | 'prompt'
  | 'chatbotdeck'
  | 'mainworkspace'
  | 'quantum'
  | 'launchpad'
  | 'keyfactory'
  | 'ownerregistry'
  | 'signoffgate'
  | 'subscriptions'
  | 'billingportal'
  | 'ownedappcore';

interface ModuleToggleItem {
  key: keyof Pick<
    StackConfig,
    | 'enableWindowsCross'
    | 'enableAndroidSdk'
    | 'enableRustCross'
    | 'enablePlaywright'
    | 'enableQuantum'
    | 'enableChatbotDeck'
    | 'enableBillingPortal'
    | 'allowSimulatedBilling'
    | 'enableLocalLlmBridge'
  >;
  label: string;
  packages: string;
  purpose: string;
}

const MODULE_TOGGLES: ModuleToggleItem[] = [
  {
    key: 'enableWindowsCross',
    label: 'Windows Cross-Compiler',
    packages: 'mingw-w64 · wine64',
    purpose: 'Compile and smoke-test Windows .exe binaries inside Linux sandbox.',
  },
  {
    key: 'enableAndroidSdk',
    label: 'Android SDK & Java 17',
    packages: 'openjdk-17-jdk · cmdline-tools',
    purpose: 'Build signed or debug .apk and .aab packages via sdkmanager and Gradle.',
  },
  {
    key: 'enableRustCross',
    label: 'Rust Cross-Compile Targets',
    packages: 'x86_64-pc-windows-gnu · linux-gnu',
    purpose: 'Compile zero-dependency native CLIs and system tools across targets.',
  },
  {
    key: 'enablePlaywright',
    label: 'Playwright & Chromium',
    packages: 'playwright · beautifulsoup4 · httpx',
    purpose: 'Headless web research, UI verification, and portal inspection.',
  },
  {
    key: 'enableQuantum',
    label: 'Quantum Intelligence Suite',
    packages: 'qiskit · qiskit-aer · pennylane · scipy',
    purpose: 'Local quantum circuit simulation and hybrid non-convex optimization.',
  },
  {
    key: 'enableChatbotDeck',
    label: 'Command-Deck FastAPI UI',
    packages: 'fastapi · uvicorn · pydantic · port 8080',
    purpose: 'Expose the self-contained /workspace/futuristic_chatbot.py mission console.',
  },
  {
    key: 'enableBillingPortal',
    label: 'Member Auth & Billing Portal',
    packages: 'fastapi · pbkdf2 · stripe-hmac · port 8090',
    purpose: 'Serve /auth member registration, login, and Pro Monthly ($29/mo) checkout.',
  },
  {
    key: 'allowSimulatedBilling',
    label: 'Simulated Billing Fallback',
    packages: 'ALLOW_SIMULATED_BILLING=true',
    purpose: 'Allow local/preview Pro Monthly testing when Stripe env keys are not set.',
  },
  {
    key: 'enableLocalLlmBridge',
    label: 'Local Ollama Host Bridge',
    packages: 'host.docker.internal:11434',
    purpose: 'Route OpenHands and Command Deck completions to a local LLM endpoint.',
  },
];

export function StackArchitectView({ config, venture, onChange }: StackArchitectViewProps) {
  const [selectedFile, setSelectedFile] = useState<FileKey>('bundle');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const generatedFiles = useMemo(() => {
    return {
      bundle: {
        name: 'ai_driven_development_bundle_v3.py',
        language: 'Python Bootstrapper',
        content: generateSingleFileBootstrapper(config, venture),
      },
      dockerfile: {
        name: 'Dockerfile.sandbox',
        language: 'Docker',
        content: generateDockerfile(config),
      },
      compose: {
        name: 'docker-compose.yml',
        language: 'YAML',
        content: generateDockerCompose(config),
      },
      prompt: {
        name: 'agent_system_prompt.md',
        language: 'Markdown',
        content: generateAgentSystemPrompt(config),
      },
      chatbotdeck: {
        name: 'workspace/futuristic_chatbot.py',
        language: 'Python (FastAPI)',
        content: FUTURISTIC_CHATBOT_SOURCE,
      },
      mainworkspace: {
        name: 'workspace/main_workspace_oracle.py',
        language: 'Python (FastAPI)',
        content: MAIN_WORKSPACE_ORACLE_SOURCE,
      },
      quantum: {
        name: 'workspace/quantum_engine.py',
        language: 'Python',
        content: QUANTUM_ENGINE_SOURCE,
      },
      launchpad: {
        name: 'workspace/business_launchpad.py',
        language: 'Python',
        content: generateBusinessLaunchpadPy(venture),
      },
      keyfactory: {
        name: 'workspace/key_factory.py',
        language: 'Python',
        content: KEY_FACTORY_SOURCE,
      },
      ownerregistry: {
        name: 'workspace/owner_auth.py',
        language: 'Python',
        content: OWNER_REGISTRY_SOURCE,
      },
      signoffgate: {
        name: 'workspace/signoff_gate.py',
        language: 'Python',
        content: SIGNOFF_GATE_SOURCE,
      },
      subscriptions: {
        name: 'workspace/subscriptions_and_auth.py',
        language: 'Python',
        content: SUBSCRIPTIONS_AND_AUTH_SOURCE,
      },
      billingportal: {
        name: 'workspace/auth_and_billing_page.py',
        language: 'Python (FastAPI)',
        content: AUTH_AND_BILLING_PAGE_SOURCE,
      },
      ownedappcore: {
        name: 'contracts/OwnedAppCore.sol',
        language: 'Solidity',
        content: OWNED_APP_CORE_SOL,
      },
    } satisfies Record<FileKey, { name: string; language: string; content: string }>;
  }, [config, venture]);

  const activeFile = generatedFiles[selectedFile];
  const lineCount = activeFile.content.split('\n').length;
  const enabledCount = MODULE_TOGGLES.filter((item) => config[item.key]).length;
  const artifactCount = Object.keys(generatedFiles).length;

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const quickCliCommand = `python3 ai_driven_development_bundle_v3.py --out-dir ${config.outDir} --up`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Container Stack · {artifactCount} Generated Artifacts · {enabledCount} of {MODULE_TOGGLES.length} Toolchains Active
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            Stack Architect & Single-File Bootstrapper
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Configure the isolated Ubuntu build sandbox, OpenHands orchestrator, and Command-Deck server, then inspect or export the ready-to-run v3 Python bootstrapper.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onChange(DEFAULT_STACK_CONFIG)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={() => triggerTextDownload('ai_driven_development_bundle_v3.py', generatedFiles.bundle.content, 'text/x-python')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download Bundle Script
          </button>
        </div>
      </div>

      {/* CLI Launch Command Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div className="min-w-0">
          <span className="text-xs font-medium text-slate-500">One-Step CLI Invocation</span>
          <div className="mt-0.5 font-mono text-xs text-slate-900 truncate">{quickCliCommand}</div>
        </div>
        <button
          type="button"
          onClick={() => handleCopy(quickCliCommand, 'cli')}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copiedKey === 'cli' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copiedKey === 'cli' ? 'Copied' : 'Copy Command'}
        </button>
      </div>

      {/* Main 12-col Split: Configurator Left (4 cols) + Live File Preview Right (8 cols) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        <div className="xl:col-span-5 rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Environment & Toolchain Modules</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Changes update Dockerfile.sandbox, docker-compose.yml, and the Python script live.
            </p>
          </div>

          <div className="p-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="base-image" className="block text-xs font-medium text-slate-700">
                  Base Linux Image
                </label>
                <select
                  id="base-image"
                  value={config.baseImage}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      baseImage: e.target.value as StackConfig['baseImage'],
                    })
                  }
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="ubuntu:24.04">ubuntu:24.04 (Noble)</option>
                  <option value="ubuntu:22.04">ubuntu:22.04 (Jammy)</option>
                </select>
              </div>

              <div>
                <label htmlFor="node-version" className="block text-xs font-medium text-slate-700">
                  Node.js Runtime
                </label>
                <select
                  id="node-version"
                  value={config.nodeMajor}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      nodeMajor: e.target.value as StackConfig['nodeMajor'],
                    })
                  }
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="22">Node.js 22 LTS</option>
                  <option value="20">Node.js 20 LTS</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="out-dir" className="block text-xs font-medium text-slate-700">
                  Output Directory Flag
                </label>
                <input
                  id="out-dir"
                  type="text"
                  value={config.outDir}
                  onChange={(e) => onChange({ ...config, outDir: e.target.value || './AI_Driven_Development' })}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="orch-port" className="block text-xs font-medium text-slate-700">
                  OpenHands Host Port
                </label>
                <input
                  id="orch-port"
                  type="number"
                  min={1024}
                  max={65535}
                  value={config.orchestratorPort}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 65535) {
                      onChange({ ...config, orchestratorPort: parsed });
                    }
                  }}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="chatbot-port" className="block text-xs font-medium text-slate-700">
                  Command Deck Port
                </label>
                <input
                  id="chatbot-port"
                  type="number"
                  min={1024}
                  max={65535}
                  value={config.chatbotPort}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 65535) {
                      onChange({ ...config, chatbotPort: parsed });
                    }
                  }}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="billing-port" className="block text-xs font-medium text-slate-700">
                  Member Billing Port
                </label>
                <input
                  id="billing-port"
                  type="number"
                  min={1024}
                  max={65535}
                  value={config.billingPort}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 65535) {
                      onChange({ ...config, billingPort: parsed });
                    }
                  }}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="llm-model" className="block text-xs font-medium text-slate-700">
                  Default LLM Model
                </label>
                <input
                  id="llm-model"
                  type="text"
                  value={config.llmModel}
                  onChange={(e) => onChange({ ...config, llmModel: e.target.value || 'qwen2.5-coder:14b' })}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {config.enableLocalLlmBridge && (
                <div>
                  <label htmlFor="local-llm-url" className="block text-xs font-medium text-slate-700">
                    Local LLM Endpoint
                  </label>
                  <input
                    id="local-llm-url"
                    type="text"
                    value={config.localLlmUrl}
                    onChange={(e) => onChange({ ...config, localLlmUrl: e.target.value })}
                    className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 pt-4 divide-y divide-slate-100">
              {MODULE_TOGGLES.map((mod) => {
                const enabled = config[mod.key];
                return (
                  <label
                    key={mod.key}
                    className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900">{mod.label}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">{mod.packages}</div>
                      <p className="mt-1 text-xs text-slate-600">{mod.purpose}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          [mod.key]: e.target.checked,
                        })
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 shrink-0 cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* File Inspector */}
        <div className="xl:col-span-7 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
              {(Object.keys(generatedFiles) as FileKey[]).map((key) => {
                const file = generatedFiles[key];
                const isActive = selectedFile === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedFile(key)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {file.name.split('/').pop()}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(activeFile.content, selectedFile)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === selectedFile ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedKey === selectedFile ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => triggerTextDownload(activeFile.name.split('/').pop() || 'file.txt', activeFile.content)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Save File
              </button>
            </div>
          </div>

          <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 flex items-center justify-between text-xs text-slate-500">
            <span className="font-mono text-slate-700">{activeFile.name}</span>
            <span className="tabular-nums">
              {activeFile.language} · {lineCount} lines
            </span>
          </div>

          <div className="max-h-[600px] overflow-auto bg-slate-950 p-4 text-slate-100">
            <pre className="font-mono text-xs leading-relaxed">
              <code>{activeFile.content}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
