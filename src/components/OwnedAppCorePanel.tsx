import { useState } from 'react';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import { OWNED_APP_CORE_SOL } from '../lib/stackTemplates';
import { triggerTextDownload } from '../lib/download';

interface ContractEventLog {
  id: number;
  event: string;
  details: string;
  ok: boolean;
}

const DEFAULT_OWNER_ADDR = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
const DEFAULT_NEW_OWNER_ADDR = '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC';
const ZERO_ADDR = '0x0000000000000000000000000000000000000000';

function isValidEvmAddress(addr: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(addr.trim());
}

export function OwnedAppCorePanel() {
  const [appName, setAppName] = useState('AI_Driven_Development');
  const [ownerAddress, setOwnerAddress] = useState(DEFAULT_OWNER_ADDR);
  const [pendingOwner, setPendingOwner] = useState<string>(ZERO_ADDR);

  const [callerAddress, setCallerAddress] = useState(DEFAULT_OWNER_ADDR);
  const [nextAppName, setNextAppName] = useState('Northwave Core');
  const [targetNewOwner, setTargetNewOwner] = useState(DEFAULT_NEW_OWNER_ADDR);
  const [copiedSol, setCopiedSol] = useState(false);

  const [logs, setLogs] = useState<ContractEventLog[]>([
    {
      id: 1,
      event: 'OwnershipTransferred',
      details: `previousOwner=${ZERO_ADDR} · newOwner=${DEFAULT_OWNER_ADDR}`,
      ok: true,
    },
  ]);

  const appendLog = (event: string, details: string, ok: boolean) => {
    setLogs((prev) => [{ id: Date.now() + Math.random(), event, details, ok }, ...prev.slice(0, 7)]);
  };

  const handleSetAppName = () => {
    const caller = callerAddress.trim();
    if (!isValidEvmAddress(caller)) {
      appendLog('InputError', 'Caller must be a valid 20-byte 0x EVM address.', false);
      return;
    }
    if (caller.toLowerCase() !== ownerAddress.toLowerCase()) {
      appendLog('OwnableUnauthorizedAccount', `caller=${caller} is not owner (${ownerAddress})`, false);
      return;
    }
    const cleanName = nextAppName.trim();
    if (!cleanName) {
      appendLog('InputError', 'newName cannot be empty.', false);
      return;
    }
    setAppName(cleanName);
    appendLog('setAppName', `appName="${cleanName}" · msg.sender=${caller}`, true);
  };

  const handleTransferOwnership = () => {
    const caller = callerAddress.trim();
    const target = targetNewOwner.trim();
    if (!isValidEvmAddress(caller) || !isValidEvmAddress(target)) {
      appendLog('InputError', 'Both caller and newOwner must be valid 0x EVM addresses.', false);
      return;
    }
    if (caller.toLowerCase() !== ownerAddress.toLowerCase()) {
      appendLog('OwnableUnauthorizedAccount', `caller=${caller} cannot initiate transferOwnership`, false);
      return;
    }
    setPendingOwner(target);
    appendLog('OwnershipTransferStarted', `previousOwner=${ownerAddress} · newOwner=${target}`, true);
  };

  const handleAcceptOwnership = () => {
    const caller = callerAddress.trim();
    if (!isValidEvmAddress(caller)) {
      appendLog('InputError', 'Caller must be a valid 0x EVM address.', false);
      return;
    }
    if (pendingOwner === ZERO_ADDR || caller.toLowerCase() !== pendingOwner.toLowerCase()) {
      appendLog('OwnableUnauthorizedAccount', `caller=${caller} is not pendingOwner (${pendingOwner})`, false);
      return;
    }
    const prev = ownerAddress;
    setOwnerAddress(pendingOwner);
    setPendingOwner(ZERO_ADDR);
    appendLog('OwnershipTransferred', `previousOwner=${prev} · newOwner=${pendingOwner}`, true);
  };

  const handleRenounceOwnership = () => {
    const caller = callerAddress.trim();
    if (!isValidEvmAddress(caller)) {
      appendLog('InputError', 'Caller must be a valid 0x EVM address.', false);
      return;
    }
    if (caller.toLowerCase() !== ownerAddress.toLowerCase()) {
      appendLog('OwnableUnauthorizedAccount', `caller=${caller} is not owner`, false);
      return;
    }
    const prev = ownerAddress;
    setOwnerAddress(ZERO_ADDR);
    setPendingOwner(ZERO_ADDR);
    appendLog('OwnershipTransferred', `previousOwner=${prev} · newOwner=${ZERO_ADDR}`, true);
  };

  const handleVerifyOwner = () => {
    const matchesCaller =
      isValidEvmAddress(callerAddress) &&
      ownerAddress !== ZERO_ADDR &&
      callerAddress.toLowerCase() === ownerAddress.toLowerCase();
    appendLog(
      'verifyOwner()',
      matchesCaller
        ? `Verified owner() == ${ownerAddress}`
        : `owner() is ${ownerAddress} (does not match caller ${callerAddress})`,
      matchesCaller
    );
  };

  const handleReset = () => {
    setAppName('AI_Driven_Development');
    setOwnerAddress(DEFAULT_OWNER_ADDR);
    setPendingOwner(ZERO_ADDR);
    setCallerAddress(DEFAULT_OWNER_ADDR);
    setLogs([
      {
        id: Date.now(),
        event: 'OwnershipTransferred',
        details: `previousOwner=${ZERO_ADDR} · newOwner=${DEFAULT_OWNER_ADDR}`,
        ok: true,
      },
    ]);
  };

  const handleCopySol = async () => {
    try {
      await navigator.clipboard.writeText(OWNED_APP_CORE_SOL);
      setCopiedSol(true);
      setTimeout(() => setCopiedSol(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="border-b border-slate-200 px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            OwnedAppCore Smart Contract Simulator (OpenZeppelin Ownable2Step)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            contracts/OwnedAppCore.sol · Solidity ^0.8.24 · Two-step on-chain ownership handover
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleVerifyOwner}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            Verify owner()
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Contract
          </button>
          <button
            type="button"
            onClick={handleCopySol}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            {copiedSol ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedSol ? 'Copied' : 'Copy .sol'}
          </button>
          <button
            type="button"
            onClick={() => triggerTextDownload('OwnedAppCore.sol', OWNED_APP_CORE_SOL, 'text/plain')}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Save .sol
          </button>
        </div>
      </div>

      <div className="p-5 grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Contract Storage & Caller Simulation */}
        <div className="xl:col-span-7 space-y-5">
          {/* Storage State Table */}
          <div className="border border-slate-200 rounded-md overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-2 px-3">State Variable</th>
                  <th className="py-2 px-3">Current On-Chain Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 px-3 font-mono text-slate-700">appName</td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">"{appName}"</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono text-slate-700">owner()</td>
                  <td className="py-2.5 px-3 font-mono text-slate-800 break-all">{ownerAddress}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono text-slate-700">pendingOwner()</td>
                  <td className="py-2.5 px-3 font-mono text-slate-600 break-all">{pendingOwner}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Active msg.sender selector */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="evm-caller" className="text-xs font-medium text-slate-700">
                Simulated Transaction Caller (msg.sender)
              </label>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setCallerAddress(ownerAddress)}
                  className="text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Use owner()
                </button>
                {pendingOwner !== ZERO_ADDR && (
                  <button
                    type="button"
                    onClick={() => setCallerAddress(pendingOwner)}
                    className="text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Use pendingOwner()
                  </button>
                )}
              </div>
            </div>
            <input
              id="evm-caller"
              type="text"
              value={callerAddress}
              onChange={(e) => setCallerAddress(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* Contract Actions */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-slate-200 p-3.5 space-y-2.5">
              <label htmlFor="evm-appname" className="block font-mono text-xs font-medium text-slate-800">
                setAppName(newName)
              </label>
              <input
                id="evm-appname"
                type="text"
                value={nextAppName}
                onChange={(e) => setNextAppName(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSetAppName}
                className="w-full rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 cursor-pointer"
              >
                Call setAppName
              </button>
            </div>

            <div className="rounded-md border border-slate-200 p-3.5 space-y-2.5">
              <label htmlFor="evm-new-owner" className="block font-mono text-xs font-medium text-slate-800">
                transferOwnership(newOwner)
              </label>
              <input
                id="evm-new-owner"
                type="text"
                value={targetNewOwner}
                onChange={(e) => setTargetNewOwner(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTransferOwnership}
                  className="flex-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  Start Transfer
                </button>
                <button
                  type="button"
                  onClick={handleAcceptOwnership}
                  className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  Accept
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <span className="text-xs text-slate-600">
              Renounce contract ownership permanently (sets owner to zero address)
            </span>
            <button
              type="button"
              onClick={handleRenounceOwnership}
              className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              renounceOwnership()
            </button>
          </div>
        </div>

        {/* Right: Solidity Source + Event Log */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-md border border-slate-200 overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] font-mono text-slate-600">
              contracts/OwnedAppCore.sol
            </div>
            <pre className="bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-slate-100 overflow-x-auto">
              <code>{OWNED_APP_CORE_SOL}</code>
            </pre>
          </div>

          <div className="rounded-md border border-slate-200 overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] font-semibold text-slate-600">
              Execution & Event Log
            </div>
            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {logs.map((item) => (
                <div key={item.id} className="px-3.5 py-2 text-[11px]">
                  <div className={`font-mono font-semibold ${item.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                    {item.ok ? 'EMIT' : 'REVERT'} · {item.event}
                  </div>
                  <div className="mt-0.5 font-mono text-slate-600 break-all">{item.details}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
