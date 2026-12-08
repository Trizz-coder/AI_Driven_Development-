import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { StackConfig } from '../lib/stackTemplates';
import { triggerTextDownload } from '../lib/download';

interface OperatingLoopViewProps {
  config: StackConfig;
}

const LOOP_STAGES = [
  {
    index: '01',
    title: 'Architect',
    summary: 'Write SPEC.md and ARCHITECTURE.md defining target platforms, directory layout, dependencies, and automated test criteria.',
    outputs: 'SPEC.md · ARCHITECTURE.md',
  },
  {
    index: '02',
    title: 'Acquire',
    summary: 'Use shell tools (curl, wget, sdkmanager, npm, pip, cargo) or headless Playwright automation to inspect docs and pull dependencies into /downloads.',
    outputs: '/downloads · /workspace',
  },
  {
    index: '03',
    title: 'Build',
    summary: 'Implement complete, production-grade source code with zero placeholder stubs or unimplemented handlers.',
    outputs: 'src/ · tests/',
  },
  {
    index: '04',
    title: 'Compile & Package',
    summary: 'Produce runnable artifacts per target OS: Web bundle, Android .apk/.aab, Windows .exe, and iOS macOS runner CI workflow.',
    outputs: 'dist/ · app-debug.apk · .exe · ios-build.yml',
  },
  {
    index: '05',
    title: 'Verify',
    summary: 'Execute unit and integration tests, boot the server, inspect rendered UI and endpoints via Playwright, and resolve every error until exit code 0.',
    outputs: 'Exit Code 0 · Artifact Paths',
  },
  {
    index: '06',
    title: 'Quantum Intelligence Mode',
    summary: 'Run local Qiskit Aer or PennyLane circuits and hybrid tunneling optimization in /workspace/quantum_engine.py, benchmarked against classical baselines.',
    outputs: 'quantum_engine.py · AerSimulator',
  },
  {
    index: '07',
    title: 'Business & Registration Copilot',
    summary: 'Generate BUSINESS_PLAN.md, PROFILE_PACK.json, and CRA-ready REGISTRATION_PACKET.json while halting before any SIN or legal submission.',
    outputs: 'BUSINESS_PLAN.md · REGISTRATION_PACKET.json',
  },
  {
    index: '08',
    title: 'Owner Access & KeyFactory Security',
    summary: 'Protect privileged routes via /workspace/owner_auth.py, manage scoped HMAC API keys via /workspace/key_factory.py, and assign deployer Ownable2Step ownership.',
    outputs: 'owner_auth.py · key_factory.py · OwnedAppCore.sol',
  },
  {
    index: '09',
    title: 'Mandatory Review & Sign-Off Gate',
    summary: 'Compute SHA-256 artifact manifests via /workspace/signoff_gate.py create and halt release until explicit human approval in CLI or Command Deck.',
    outputs: 'SIGNOFF_RECORD.json · REVIEW_AND_SIGNOFF.md',
  },
];

export function OperatingLoopView({ config }: OperatingLoopViewProps) {
  const [projectName, setProjectName] = useState('InvoicePulse');
  const [projectGoal, setProjectGoal] = useState(
    'Automated bilingual PDF invoicing and GST/HST ledger tracking for Canadian solo founders.'
  );
  const [selectedTargets, setSelectedTargets] = useState<Record<string, boolean>>({
    web: true,
    android: true,
    windows: true,
    ios: false,
  });
  const [copiedDoc, setCopiedDoc] = useState<'spec' | 'arch' | null>(null);

  const toggleTarget = (key: string) => {
    setSelectedTargets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const targetMatrix = [
    {
      id: 'web',
      platform: 'Web & REST API',
      enabledInStack: true,
      toolchain: `Node.js ${config.nodeMajor} LTS · Vite / Express`,
      command: 'npm run build && npm start',
      artifactPath: '/workspace/dist/index.html',
    },
    {
      id: 'android',
      platform: 'Android Mobile',
      enabledInStack: config.enableAndroidSdk,
      toolchain: 'OpenJDK 17 · /opt/android-sdk',
      command: './gradlew assembleDebug',
      artifactPath: '/workspace/android/app/build/outputs/apk/debug/app-debug.apk',
    },
    {
      id: 'windows',
      platform: 'Windows Desktop',
      enabledInStack: config.enableWindowsCross,
      toolchain: 'mingw-w64 · x86_64-pc-windows-gnu',
      command: 'cargo build --release --target x86_64-pc-windows-gnu',
      artifactPath: '/workspace/target/x86_64-pc-windows-gnu/release/app.exe',
    },
    {
      id: 'ios',
      platform: 'iOS (Runner Export)',
      enabledInStack: true,
      toolchain: 'GitHub Actions macOS Runner',
      command: 'xcodebuild -scheme App -archivePath build/App.xcarchive archive',
      artifactPath: '.github/workflows/ios-build.yml',
    },
  ];

  const activePlatformNames = targetMatrix
    .filter((t) => selectedTargets[t.id])
    .map((t) => t.platform);

  const specMd = useMemo(() => {
    const cleanName = projectName.trim() || 'UntitledProject';
    return `# SPEC.md — ${cleanName}

## 1. Objective
${projectGoal.trim()}

## 2. Target Platforms
${activePlatformNames.length > 0 ? activePlatformNames.map((p) => `- ${p}`).join('\n') : '- Web & REST API'}

## 3. Acceptance Criteria
1. All source modules compile cleanly with zero warnings or TODO stubs.
2. Automated test suite passes with exit code 0.
3. Headless Playwright check confirms primary routes render without console or network errors.
4. Build outputs are emitted to deterministic paths inside /workspace.
`;
  }, [projectName, projectGoal, activePlatformNames]);

  const architectureMd = useMemo(() => {
    const cleanName = projectName.trim() || 'UntitledProject';
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9-]/g, '') || 'project';
    return `# ARCHITECTURE.md — ${cleanName}

## Directory Layout
/workspace/${slug}/
  ├── src/                  # Core application logic & UI
  ├── tests/                # Unit & Playwright integration checks
  ├── downloads/            # External SDKs and fetched reference docs
  └── dist/                 # Compiled production bundle

## Build & Verification Pipeline
${targetMatrix
  .filter((t) => selectedTargets[t.id])
  .map((t) => `- **${t.platform}**: \`${t.command}\` -> \`${t.artifactPath}\``)
  .join('\n')}
`;
  }, [projectName, selectedTargets]);

  const handleCopy = async (content: string, which: 'spec' | 'arch') => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedDoc(which);
      setTimeout(() => setCopiedDoc(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-slate-500">
          Autonomous Engineering Loop · 9 Rules · Multi-Target Packaging
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Operating Loop & Compilation Targets
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Inspect the nine-rule execution protocol encoded in agent_system_prompt.md and scaffold Stage 01 SPEC.md and ARCHITECTURE.md documents for a new build.
        </p>
      </div>

      {/* 7-Stage Pipeline Grid */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Autonomous Execution Stages</h2>
          <span className="text-xs text-slate-500">agent_system_prompt.md</span>
        </div>
        <div className="divide-y divide-slate-100">
          {LOOP_STAGES.map((stage) => (
            <div
              key={stage.index}
              className="px-5 py-3.5 flex flex-col gap-2 md:flex-row md:items-baseline md:justify-between hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-baseline gap-3 min-w-0">
                <span className="font-mono text-xs font-semibold tabular-nums text-blue-700 shrink-0">
                  {stage.index}
                </span>
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-slate-900">{stage.title}</span>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{stage.summary}</p>
                </div>
              </div>
              <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap shrink-0 md:pl-6">
                {stage.outputs}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Target Matrix Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Target Artifact Matrix</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Toolchain availability reflects your current Stack Architect configuration.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 px-4">Target Platform</th>
                <th className="py-2.5 px-4">Container Status</th>
                <th className="py-2.5 px-4">Toolchain</th>
                <th className="py-2.5 px-4">Build Command</th>
                <th className="py-2.5 px-4">Artifact Output Path</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {targetMatrix.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{row.platform}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className={row.enabledInStack ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                      {row.enabledInStack ? 'Enabled in Sandbox' : 'Disabled in Stack'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">{row.toolchain}</td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-800 whitespace-nowrap">{row.command}</td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">{row.artifactPath}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive Stage 01 SPEC.md & ARCHITECTURE.md Scaffolder */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Stage 01 Specification Scaffolder</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Generate initial SPEC.md and ARCHITECTURE.md files to seed /workspace before launching OpenHands.
          </p>
        </div>

        <div className="p-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <div>
              <label htmlFor="spec-project-name" className="block text-xs font-medium text-slate-700">
                Project Name
              </label>
              <input
                id="spec-project-name"
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="spec-goal" className="block text-xs font-medium text-slate-700">
                Core Objective
              </label>
              <textarea
                id="spec-goal"
                rows={3}
                value={projectGoal}
                onChange={(e) => setProjectGoal(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-2">Included Build Targets</span>
              <div className="grid grid-cols-2 gap-2">
                {targetMatrix.map((t) => (
                  <label
                    key={t.id}
                    className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-700 cursor-pointer hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(selectedTargets[t.id])}
                      onChange={() => toggleTarget(t.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                    />
                    <span className="truncate">{t.platform}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-md border border-slate-200 overflow-hidden flex flex-col">
              <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between">
                <span className="font-mono text-xs font-medium text-slate-800">SPEC.md</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(specMd, 'spec')}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    {copiedDoc === 'spec' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedDoc === 'spec' ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerTextDownload('SPEC.md', specMd, 'text/markdown')}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="h-3 w-3" />
                    Save
                  </button>
                </div>
              </div>
              <pre className="flex-1 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-100 overflow-auto max-h-64">
                <code>{specMd}</code>
              </pre>
            </div>

            <div className="rounded-md border border-slate-200 overflow-hidden flex flex-col">
              <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between">
                <span className="font-mono text-xs font-medium text-slate-800">ARCHITECTURE.md</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(architectureMd, 'arch')}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    {copiedDoc === 'arch' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copiedDoc === 'arch' ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerTextDownload('ARCHITECTURE.md', architectureMd, 'text/markdown')}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="h-3 w-3" />
                    Save
                  </button>
                </div>
              </div>
              <pre className="flex-1 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-100 overflow-auto max-h-64">
                <code>{architectureMd}</code>
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
