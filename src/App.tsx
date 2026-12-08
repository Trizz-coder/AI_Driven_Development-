import { useEffect, useState } from 'react';
import {
  Atom,
  Briefcase,
  ClipboardCheck,
  CreditCard,
  Download,
  GitBranch,
  KeyRound,
  Layers,
  Menu,
  Shield,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import {
  DEFAULT_STACK_CONFIG,
  DEFAULT_VENTURE_INPUT,
  StackConfig,
  VentureInput,
  generateSingleFileBootstrapper,
} from './lib/stackTemplates';
import { triggerTextDownload } from './lib/download';
import { StackArchitectView } from './components/StackArchitectView';
import { OperatingLoopView } from './components/OperatingLoopView';
import { QuantumWorkbenchView } from './components/QuantumWorkbenchView';
import { BusinessLaunchpadView } from './components/BusinessLaunchpadView';
import { KeyFactoryView } from './components/KeyFactoryView';
import { OwnerAccessView } from './components/OwnerAccessView';
import { SignoffGateView } from './components/SignoffGateView';
import { CommandDeckView } from './components/CommandDeckView';
import { MainWorkspaceView } from './components/MainWorkspaceView';
import { MemberBillingView } from './components/MemberBillingView';

type SectionId = 'manifest' | 'command' | 'stack' | 'loop' | 'quantum' | 'business' | 'keys' | 'billing' | 'owner' | 'signoff';

const STORAGE_KEYS = {
  stack: 'aid_stack_config_v1',
  venture: 'aid_venture_input_v1',
};

const NAV_ITEMS: { id: SectionId; label: string; subtitle: string; icon: typeof Layers }[] = [
  {
    id: 'manifest',
    label: 'Main Workspace',
    subtitle: 'Creation manifest',
    icon: Sparkles,
  },
  {
    id: 'command',
    label: 'Quantum Oracle',
    subtitle: 'Unrestricted AI & voice',
    icon: Terminal,
  },
  {
    id: 'stack',
    label: 'Stack Architect',
    subtitle: 'Dockerfile & compose',
    icon: Layers,
  },
  {
    id: 'loop',
    label: 'Operating Loop',
    subtitle: '9 rules & targets',
    icon: GitBranch,
  },
  {
    id: 'quantum',
    label: 'Quantum Workbench',
    subtitle: 'Bell & hybrid search',
    icon: Atom,
  },
  {
    id: 'business',
    label: 'Business Launchpad',
    subtitle: 'DNS & CRA copilot',
    icon: Briefcase,
  },
  {
    id: 'keys',
    label: 'Key Factory',
    subtitle: 'HMAC keys & secrets',
    icon: KeyRound,
  },
  {
    id: 'billing',
    label: 'Member Billing',
    subtitle: 'Accounts & monthly pro',
    icon: CreditCard,
  },
  {
    id: 'owner',
    label: 'Owner Access',
    subtitle: 'Sole-owner auth',
    icon: Shield,
  },
  {
    id: 'signoff',
    label: 'Sign-Off Gate',
    subtitle: 'Approve or reject',
    icon: ClipboardCheck,
  },
];

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionId>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.has('billing')) return 'billing';
    }
    return 'manifest';
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [oracleSeedPrompt, setOracleSeedPrompt] = useState<string | null>(null);

  // Kept strictly in React memory (never persisted to browser storage)
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);
  const [memberToken, setMemberToken] = useState<string | null>(null);
  const [memberEmail, setMemberEmail] = useState<string | null>(null);

  const [stackConfig, setStackConfig] = useState<StackConfig>(() =>
    readStored(STORAGE_KEYS.stack, DEFAULT_STACK_CONFIG)
  );
  const [ventureInput, setVentureInput] = useState<VentureInput>(() =>
    readStored(STORAGE_KEYS.venture, DEFAULT_VENTURE_INPUT)
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.stack, JSON.stringify(stackConfig));
    } catch {
      // Ignore storage quota errors
    }
  }, [stackConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.venture, JSON.stringify(ventureInput));
    } catch {
      // Ignore storage quota errors
    }
  }, [ventureInput]);

  const activeNav = NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];

  const handleDownloadBootstrapper = () => {
    const script = generateSingleFileBootstrapper(stackConfig, ventureInput);
    triggerTextDownload('ai_driven_development_bundle_v3.py', script, 'text/x-python');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="h-14 px-5 border-b border-slate-200 flex items-center">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            AI_Driven_Development
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.label}</div>
                  <div className={`text-[11px] truncate ${isActive ? 'text-slate-300' : 'text-slate-500'}`}>
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 text-[11px] text-slate-500 space-y-1">
          <div className="font-medium text-slate-700 truncate">{ventureInput.businessName}</div>
          <div className="truncate">
            {ventureInput.provinceOrState} · {ventureInput.structure}
          </div>
          <div className="font-mono text-slate-500 tabular-nums">
            Ports {stackConfig.orchestratorPort} / {stackConfig.chatbotPort} · {stackConfig.baseImage}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-full bg-white border-r border-slate-200 flex flex-col">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
              <span className="font-display text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
                AI_Driven_Development
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1" aria-label="Mobile workspace navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.label}</div>
                      <div className={`text-[11px] truncate ${isActive ? 'text-slate-300' : 'text-slate-500'}`}>
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0 truncate">
              <span className="hidden sm:inline whitespace-nowrap">Workspace</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-medium text-slate-900 truncate">{activeNav.label}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadBootstrapper}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download Bootstrapper
          </button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          {activeSection === 'manifest' && (
            <MainWorkspaceView
              ownerToken={ownerToken}
              ownerEmail={ownerEmail}
              stackConfig={stackConfig}
              onNavigateOracle={(promptText) => {
                if (promptText) {
                  setOracleSeedPrompt(promptText);
                }
                setActiveSection('command');
              }}
              onNavigateSignoff={() => setActiveSection('signoff')}
              onNavigateOwner={() => setActiveSection('owner')}
            />
          )}
          {activeSection === 'stack' && (
            <StackArchitectView
              config={stackConfig}
              venture={ventureInput}
              onChange={setStackConfig}
            />
          )}
          {activeSection === 'command' && (
            <CommandDeckView
              ownerToken={ownerToken}
              ownerEmail={ownerEmail}
              venture={ventureInput}
              initialPrompt={oracleSeedPrompt}
              onConsumeInitialPrompt={() => setOracleSeedPrompt(null)}
              onUpdateVenture={(patch) => setVentureInput((prev) => ({ ...prev, ...patch }))}
              onNavigateOwner={() => setActiveSection('owner')}
              onNavigateSignoff={() => setActiveSection('signoff')}
            />
          )}
          {activeSection === 'loop' && <OperatingLoopView config={stackConfig} />}
          {activeSection === 'quantum' && <QuantumWorkbenchView />}
          {activeSection === 'business' && (
            <BusinessLaunchpadView venture={ventureInput} onChange={setVentureInput} />
          )}
          {activeSection === 'keys' && (
            <KeyFactoryView
              ownerToken={ownerToken}
              ownerEmail={ownerEmail}
              onNavigateOwner={() => setActiveSection('owner')}
            />
          )}
          {activeSection === 'billing' && (
            <MemberBillingView
              memberToken={memberToken}
              memberEmail={memberEmail}
              onAuthenticated={(token, email) => {
                setMemberToken(token);
                setMemberEmail(email);
              }}
              onSignOut={() => {
                setMemberToken(null);
                setMemberEmail(null);
              }}
            />
          )}
          {activeSection === 'owner' && (
            <OwnerAccessView
              ownerToken={ownerToken}
              ownerEmail={ownerEmail}
              onAuthenticated={(token, email) => {
                setOwnerToken(token);
                setOwnerEmail(email);
              }}
              onSignOut={() => {
                setOwnerToken(null);
                setOwnerEmail(null);
              }}
            />
          )}
          {activeSection === 'signoff' && (
            <SignoffGateView
              ownerToken={ownerToken}
              ownerEmail={ownerEmail}
              onNavigateOwner={() => setActiveSection('owner')}
            />
          )}
        </main>
      </div>
    </div>
  );
}
