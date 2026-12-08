import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';

interface BellResponse {
  shots: number;
  noise: number;
  bellPair: 'phi_plus' | 'psi_plus';
  counts: Record<'00' | '01' | '10' | '11', number>;
  theoreticalProbs: Record<'00' | '01' | '10' | '11', number>;
  fidelity: number;
}

interface AnnealPoint {
  step: number;
  quantumBest: number;
  classicalBest: number;
}

interface AnnealResponse {
  objective: 'rastrigin' | 'ackley' | 'rosenbrock' | 'pricing';
  steps: number;
  seed: number;
  bounds: [number, number][];
  quantumResult: {
    x: number[];
    value: number;
    method: string;
  };
  classicalResult: {
    x: number[];
    value: number;
    method: string;
  };
  trajectory: AnnealPoint[];
}

const OBJECTIVE_META: Record<
  AnnealResponse['objective'],
  { label: string; domainDesc: string; optimumDesc: string }
> = {
  rastrigin: {
    label: '2D Rastrigin (Multi-Modal)',
    domainDesc: 'x₀, x₁ ∈ [-5.12, 5.12]',
    optimumDesc: 'Global min f(0, 0) = 0.000',
  },
  ackley: {
    label: '2D Ackley (Steep Funnel)',
    domainDesc: 'x₀, x₁ ∈ [-5.00, 5.00]',
    optimumDesc: 'Global min f(0, 0) = 0.000',
  },
  rosenbrock: {
    label: '2D Rosenbrock (Curved Valley)',
    domainDesc: 'x₀ ∈ [-2, 2], x₁ ∈ [-1, 3]',
    optimumDesc: 'Global min f(1, 1) = 0.000',
  },
  pricing: {
    label: 'SaaS Pricing & Ad-Spend Profit',
    domainDesc: 'Price $15–$140 · Ad Spend $1k–$25k',
    optimumDesc: 'Minimizes -NetProfit ($k/mo)',
  },
};

export function QuantumWorkbenchView() {
  // Bell Circuit state
  const [shots, setShots] = useState(1024);
  const [noise, setNoise] = useState(0.02);
  const [bellPair, setBellPair] = useState<'phi_plus' | 'psi_plus'>('phi_plus');
  const [bellLoading, setBellLoading] = useState(false);
  const [bellError, setBellError] = useState<string | null>(null);
  const [bellResult, setBellResult] = useState<BellResponse | null>(null);

  // Anneal Optimizer state
  const [objective, setObjective] = useState<AnnealResponse['objective']>('rastrigin');
  const [steps, setSteps] = useState(1500);
  const [seed, setSeed] = useState(42);
  const [annealLoading, setAnnealLoading] = useState(false);
  const [annealError, setAnnealError] = useState<string | null>(null);
  const [annealResult, setAnnealResult] = useState<AnnealResponse | null>(null);

  const runBell = async () => {
    setBellLoading(true);
    setBellError(null);
    try {
      const res = await fetch('/api/quantum/bell', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shots, noise, bellPair }),
      });
      if (!res.ok) throw new Error('Circuit execution failed');
      const data: BellResponse = await res.json();
      setBellResult(data);
    } catch (err) {
      setBellError(err instanceof Error ? err.message : 'Unable to execute Bell benchmark');
    } finally {
      setBellLoading(false);
    }
  };

  const runAnneal = async () => {
    setAnnealLoading(true);
    setAnnealError(null);
    try {
      const res = await fetch('/api/quantum/anneal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ objective, steps, seed }),
      });
      if (!res.ok) throw new Error('Optimization failed');
      const data: AnnealResponse = await res.json();
      setAnnealResult(data);
    } catch (err) {
      setAnnealError(err instanceof Error ? err.message : 'Unable to execute optimization');
    } finally {
      setAnnealLoading(false);
    }
  };

  useEffect(() => {
    void runBell();
    void runAnneal();
  }, []);

  const renderConvergenceChart = (trajectory: AnnealPoint[]) => {
    if (trajectory.length < 2) return null;
    const width = 560;
    const height = 210;
    const padL = 52;
    const padR = 16;
    const padT = 16;
    const padB = 28;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const allVals = trajectory.flatMap((p) => [p.quantumBest, p.classicalBest]);
    const minVal = Math.min(...allVals);
    const maxVal = Math.max(...allVals);
    const valRange = Math.max(maxVal - minVal, 1e-6);
    const maxStep = trajectory[trajectory.length - 1].step || 1;

    const toX = (s: number) => padL + (s / maxStep) * plotW;
    const toY = (v: number) => padT + plotH - ((v - minVal) / valRange) * plotH;

    const qPath = trajectory
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.step).toFixed(1)} ${toY(p.quantumBest).toFixed(1)}`)
      .join(' ');
    const cPath = trajectory
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.step).toFixed(1)} ${toY(p.classicalBest).toFixed(1)}`)
      .join(' ');

    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label="Convergence trajectory comparing hybrid quantum-inspired annealing against classical baseline"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const y = padT + plotH * frac;
          const labelVal = maxVal - frac * valRange;
          return (
            <g key={frac}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E2E8F0" strokeWidth="1" />
              <text
                x={padL - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-500 font-mono text-[10px]"
              >
                {labelVal.toFixed(1)}
              </text>
            </g>
          );
        })}

        <path d={cPath} fill="none" stroke="#94A3B8" strokeWidth="2" strokeDasharray="4 3" />
        <path d={qPath} fill="none" stroke="#1D4ED8" strokeWidth="2.25" />

        <text x={padL} y={height - 6} className="fill-slate-500 font-mono text-[10px]">
          Step 0
        </text>
        <text
          x={width - padR}
          y={height - 6}
          textAnchor="end"
          className="fill-slate-500 font-mono text-[10px]"
        >
          Step {maxStep}
        </text>
      </svg>
    );
  };

  const stateKeys: ('00' | '01' | '10' | '11')[] = ['00', '01', '10', '11'];

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-slate-500">
          workspace/quantum_engine.py · AerSimulator & Hybrid Tunneling Search
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Quantum Intelligence Workbench
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-2xl">
          Run the two-qubit Bell entanglement circuit benchmark and compare quantum-inspired tunneling search with local refinement against a classical baseline.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left: Bell Circuit Benchmark */}
        <section className="xl:col-span-5 rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Bell State Circuit Benchmark</h2>
              <p className="mt-0.5 text-xs text-slate-500">run_bell_benchmark(shots)</p>
            </div>
            <button
              type="button"
              onClick={runBell}
              disabled={bellLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              {bellLoading ? 'Running...' : 'Run Circuit'}
            </button>
          </div>

          <div className="p-5 space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="bell-pair" className="block text-xs font-medium text-slate-700">
                  Target State
                </label>
                <select
                  id="bell-pair"
                  value={bellPair}
                  onChange={(e) => setBellPair(e.target.value as 'phi_plus' | 'psi_plus')}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="phi_plus">|Φ+⟩ (00 + 11)</option>
                  <option value="psi_plus">|Ψ+⟩ (01 + 10)</option>
                </select>
              </div>

              <div>
                <label htmlFor="bell-shots" className="block text-xs font-medium text-slate-700">
                  Shots
                </label>
                <select
                  id="bell-shots"
                  value={shots}
                  onChange={(e) => setShots(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value={256}>256</option>
                  <option value={1024}>1,024</option>
                  <option value={4096}>4,096</option>
                  <option value={8192}>8,192</option>
                </select>
              </div>

              <div>
                <label htmlFor="bell-noise" className="block text-xs font-medium text-slate-700">
                  Gate Noise
                </label>
                <select
                  id="bell-noise"
                  value={noise}
                  onChange={(e) => setNoise(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value={0}>0% (Ideal)</option>
                  <option value={0.02}>2% Depol.</option>
                  <option value={0.08}>8% Depol.</option>
                  <option value={0.18}>18% Depol.</option>
                </select>
              </div>
            </div>

            {/* Circuit Schematic */}
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-[11px] font-medium text-slate-500 mb-2">Circuit Diagram</div>
              <svg viewBox="0 0 360 76" className="w-full h-auto block" aria-label="2-qubit Bell quantum circuit">
                <text x="8" y="24" className="fill-slate-700 font-mono text-[11px]">q[0]</text>
                <text x="8" y="56" className="fill-slate-700 font-mono text-[11px]">q[1]</text>
                <line x1="42" y1="20" x2="340" y2="20" stroke="#94A3B8" strokeWidth="1.5" />
                <line x1="42" y1="52" x2="340" y2="52" stroke="#94A3B8" strokeWidth="1.5" />

                {/* H Gate */}
                <rect x="70" y="8" width="26" height="24" rx="4" fill="#1D4ED8" />
                <text x="83" y="24" textAnchor="middle" className="fill-white font-mono text-[11px] font-semibold">H</text>

                {/* Optional X Gate for psi_plus */}
                {bellPair === 'psi_plus' && (
                  <g>
                    <rect x="70" y="40" width="26" height="24" rx="4" fill="#0F172A" />
                    <text x="83" y="56" textAnchor="middle" className="fill-white font-mono text-[11px] font-semibold">X</text>
                  </g>
                )}

                {/* CNOT */}
                <line x1="158" y1="20" x2="158" y2="52" stroke="#0F172A" strokeWidth="1.75" />
                <circle cx="158" cy="20" r="4.5" fill="#0F172A" />
                <circle cx="158" cy="52" r="9" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.75" />
                <line x1="152" y1="52" x2="164" y2="52" stroke="#0F172A" strokeWidth="1.75" />
                <line x1="158" y1="46" x2="158" y2="58" stroke="#0F172A" strokeWidth="1.75" />

                {/* Measure Boxes */}
                <rect x="260" y="8" width="34" height="24" rx="4" fill="#FFFFFF" stroke="#475569" strokeWidth="1.5" />
                <text x="277" y="24" textAnchor="middle" className="fill-slate-800 font-mono text-[10px] font-semibold">M₀</text>
                <rect x="260" y="40" width="34" height="24" rx="4" fill="#FFFFFF" stroke="#475569" strokeWidth="1.5" />
                <text x="277" y="56" textAnchor="middle" className="fill-slate-800 font-mono text-[10px] font-semibold">M₁</text>
              </svg>
            </div>

            {bellError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {bellError}
              </div>
            )}

            {bellResult && (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-medium text-slate-600">Measured Entanglement Fidelity</span>
                  <span className="font-mono text-base font-semibold tabular-nums text-slate-900">
                    {(bellResult.fidelity * 100).toFixed(2)}%
                  </span>
                </div>

                <div className="space-y-2.5">
                  {stateKeys.map((basis) => {
                    const count = bellResult.counts[basis];
                    const pct = (count / bellResult.shots) * 100;
                    const expectedPct = bellResult.theoreticalProbs[basis] * 100;
                    return (
                      <div key={basis}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-mono font-medium text-slate-800">|{basis}⟩</span>
                          <span className="font-mono tabular-nums text-slate-600">
                            {count} shots ({pct.toFixed(1)}% · theory {expectedPct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-blue-700 transition-all duration-200"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right: Hybrid Quantum-Inspired Annealing */}
        <section className="xl:col-span-7 rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Hybrid Tunneling Optimization vs. Classical Baseline
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                quantum_inspired_anneal_search(objective_fn, bounds, steps, seed)
              </p>
            </div>
            <button
              type="button"
              onClick={runAnneal}
              disabled={annealLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              {annealLoading ? 'Optimizing...' : 'Run Benchmark'}
            </button>
          </div>

          <div className="p-5 space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="anneal-obj" className="block text-xs font-medium text-slate-700">
                  Objective Landscape
                </label>
                <select
                  id="anneal-obj"
                  value={objective}
                  onChange={(e) => setObjective(e.target.value as AnnealResponse['objective'])}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {(Object.keys(OBJECTIVE_META) as AnnealResponse['objective'][]).map((k) => (
                    <option key={k} value={k}>
                      {OBJECTIVE_META[k].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="anneal-steps" className="block text-xs font-medium text-slate-700">
                  Anneal Steps
                </label>
                <select
                  id="anneal-steps"
                  value={steps}
                  onChange={(e) => setSteps(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value={500}>500 steps</option>
                  <option value={1500}>1,500 steps</option>
                  <option value={3000}>3,000 steps</option>
                </select>
              </div>

              <div>
                <label htmlFor="anneal-seed" className="block text-xs font-medium text-slate-700">
                  RNG Seed
                </label>
                <input
                  id="anneal-seed"
                  type="number"
                  value={seed}
                  onChange={(e) => setSeed(Number(e.target.value) || 42)}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-b border-slate-100 pb-3">
              <span>
                {OBJECTIVE_META[objective].domainDesc} · {OBJECTIVE_META[objective].optimumDesc}
              </span>
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 text-slate-700">
                  <span className="h-0.5 w-4 bg-blue-700 inline-block" />
                  Hybrid Tunnel + Local
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-400 inline-block" />
                  Classical Baseline
                </span>
              </div>
            </div>

            {annealError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {annealError}
              </div>
            )}

            {annealResult && (
              <div className="space-y-4">
                <div className="rounded-md border border-slate-200 bg-slate-50/50 p-3">
                  {renderConvergenceChart(annealResult.trajectory)}
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-md">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                        <th className="py-2 px-3">Solver Method</th>
                        <th className="py-2 px-3">Optimal Coordinates (x₀, x₁)</th>
                        <th className="py-2 px-3 text-right">Objective Value f(x)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      <tr>
                        <td className="py-2.5 px-3 font-medium text-blue-800 whitespace-nowrap">
                          {annealResult.quantumResult.method}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700">
                          ({annealResult.quantumResult.x.join(', ')})
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold tabular-nums text-slate-900 text-right">
                          {annealResult.quantumResult.value.toFixed(6)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3 font-medium text-slate-600 whitespace-nowrap">
                          {annealResult.classicalResult.method}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600">
                          ({annealResult.classicalResult.x.join(', ')})
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 text-right">
                          {annealResult.classicalResult.value.toFixed(6)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
