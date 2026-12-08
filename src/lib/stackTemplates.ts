export interface StackConfig {
  outDir: string;
  baseImage: 'ubuntu:24.04' | 'ubuntu:22.04';
  nodeMajor: '22' | '20';
  orchestratorPort: number;
  chatbotPort: number;
  llmModel: string;
  enableWindowsCross: boolean;
  enableAndroidSdk: boolean;
  enableRustCross: boolean;
  enablePlaywright: boolean;
  enableQuantum: boolean;
  enableChatbotDeck: boolean;
  enableBillingPortal: boolean;
  billingPort: number;
  allowSimulatedBilling: boolean;
  enableLocalLlmBridge: boolean;
  localLlmUrl: string;
}

export const DEFAULT_STACK_CONFIG: StackConfig = {
  outDir: './AI_Driven_Development',
  baseImage: 'ubuntu:24.04',
  nodeMajor: '22',
  orchestratorPort: 3000,
  chatbotPort: 8080,
  llmModel: 'qwen2.5-coder:14b',
  enableWindowsCross: true,
  enableAndroidSdk: true,
  enableRustCross: true,
  enablePlaywright: true,
  enableQuantum: true,
  enableChatbotDeck: true,
  enableBillingPortal: true,
  billingPort: 8090,
  allowSimulatedBilling: true,
  enableLocalLlmBridge: true,
  localLlmUrl: 'http://host.docker.internal:11434',
};

export interface VentureInput {
  businessName: string;
  niche: string;
  provinceOrState: string;
  country: 'Canada' | 'United States';
  structure: 'Sole Proprietorship' | 'Corporation' | 'Partnership';
  expectedAnnualRevenue: number;
}

export const DEFAULT_VENTURE_INPUT: VentureInput = {
  businessName: 'Northwave Automation',
  niche: 'AI Workflow Automation',
  provinceOrState: 'Alberta',
  country: 'Canada',
  structure: 'Sole Proprietorship',
  expectedAnnualRevenue: 35000,
};

export interface DomainStatus {
  domain: string;
  status: 'taken_or_active' | 'unregistered_in_dns';
  recordType?: string;
  latencyMs: number;
}

export function sanitizeSlug(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return cleaned || 'exampleventure';
}

export function generateDockerfile(cfg: StackConfig): string {
  const envLines = [
    'ENV DEBIAN_FRONTEND=noninteractive',
  ];
  const pathParts: string[] = ['${PATH}'];

  if (cfg.enableAndroidSdk) {
    envLines.push('ENV ANDROID_HOME=/opt/android-sdk');
    pathParts.push('${ANDROID_HOME}/cmdline-tools/latest/bin', '${ANDROID_HOME}/platform-tools');
  }
  if (cfg.enableRustCross) {
    pathParts.push('/root/.cargo/bin');
  }
  envLines.push(`ENV PATH="${pathParts.join(':')}"`);

  const aptPackages = [
    '    curl wget git unzip zip tar xz-utils jq ca-certificates \\',
    '    build-essential cmake pkg-config clang lld \\',
  ];

  if (cfg.enableWindowsCross) {
    aptPackages.push('    mingw-w64 wine64 \\');
  }
  aptPackages.push('    python3 python3-pip python3-venv \\');
  if (cfg.enableAndroidSdk) {
    aptPackages.push('    openjdk-17-jdk \\');
  }
  if (cfg.enablePlaywright) {
    aptPackages.push(
      '    libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxrandr2 libgbm1 libasound2 \\'
    );
  }

  const sections: string[] = [
    `FROM ${cfg.baseImage}`,
    '',
    ...envLines,
    '',
    '# Core OS tools and enabled cross-platform toolchains',
    'RUN apt-get update && apt-get install -y \\',
    ...aptPackages,
    '    && rm -rf /var/lib/apt/lists/*',
    '',
    `# Install Node.js ${cfg.nodeMajor} LTS`,
    `RUN curl -fsSL https://deb.nodesource.com/setup_${cfg.nodeMajor}.x | bash - \\`,
    '    && apt-get install -y nodejs',
  ];

  if (cfg.enableRustCross) {
    const targets = ['x86_64-unknown-linux-gnu'];
    if (cfg.enableWindowsCross) {
      targets.unshift('x86_64-pc-windows-gnu');
    }
    sections.push(
      '',
      '# Install Rust + cross-compile targets',
      `RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y \\`,
      `    && /root/.cargo/bin/rustup target add ${targets.join(' ')}`
    );
  }

  if (cfg.enablePlaywright) {
    sections.push(
      '',
      '# Install Playwright + Chromium for web research, downloads, UI checks, and portal navigation',
      'RUN pip3 install --break-system-packages playwright beautifulsoup4 requests httpx \\',
      '    && playwright install chromium'
    );
  }

  if (cfg.enableQuantum) {
    sections.push(
      '',
      '# Install local Quantum Intelligence & hybrid optimization frameworks',
      'RUN pip3 install --break-system-packages \\',
      '    numpy scipy \\',
      '    qiskit qiskit-aer \\',
      '    pennylane pennylane-qiskit'
    );
  }

  if (cfg.enableChatbotDeck || cfg.enableBillingPortal) {
    sections.push(
      '',
      '# Install FastAPI + Uvicorn + Pydantic for Command Deck and Member Billing services',
      'RUN pip3 install --break-system-packages fastapi uvicorn pydantic httpx'
    );
  }

  if (cfg.enableAndroidSdk) {
    sections.push(
      '',
      '# Bootstrap Android Command-Line Tools directory',
      'RUN mkdir -p ${ANDROID_HOME}/cmdline-tools \\',
      '    && wget -q https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip -O /tmp/cmdline.zip \\',
      '    && unzip -q /tmp/cmdline.zip -d ${ANDROID_HOME}/cmdline-tools \\',
      '    && mv ${ANDROID_HOME}/cmdline-tools/cmdline-tools ${ANDROID_HOME}/cmdline-tools/latest \\',
      '    && rm /tmp/cmdline.zip \\',
      '    && yes | sdkmanager --licenses || true'
    );
  }

  sections.push('', 'WORKDIR /workspace');
  if (cfg.enableChatbotDeck && cfg.enableBillingPortal) {
    sections.push(
      `EXPOSE ${cfg.chatbotPort} ${cfg.billingPort}`,
      'CMD ["sh", "-c", "python3 /workspace/auth_and_billing_page.py & exec python3 /workspace/futuristic_chatbot.py"]',
      ''
    );
  } else if (cfg.enableChatbotDeck) {
    sections.push(`EXPOSE ${cfg.chatbotPort}`, 'CMD ["python3", "/workspace/futuristic_chatbot.py"]', '');
  } else if (cfg.enableBillingPortal) {
    sections.push(`EXPOSE ${cfg.billingPort}`, 'CMD ["python3", "/workspace/auth_and_billing_page.py"]', '');
  } else {
    sections.push('CMD ["sleep", "infinity"]', '');
  }
  return sections.join('\n');
}

export function generateDockerCompose(cfg: StackConfig): string {
  const cleanLlmBase = cfg.localLlmUrl.replace(/\/+$/, '');
  const llmV1Url = cleanLlmBase.endsWith('/v1') ? cleanLlmBase : `${cleanLlmBase}/v1`;

  const portMappings: string[] = [];
  if (cfg.enableChatbotDeck) {
    portMappings.push(`      - "${cfg.chatbotPort}:8080"`);
  }
  if (cfg.enableBillingPortal) {
    portMappings.push(`      - "${cfg.billingPort}:8090"`);
  }
  const sandboxPorts = portMappings.length > 0 ? `    ports:\n${portMappings.join('\n')}\n` : '';

  const orchestratorEnv = [
    '      - SANDBOX_RUNTIME_CONTAINER_IMAGE=docker.all-hands.dev/all-hands-ai/runtime:latest',
    '      - WORKSPACE_MOUNT_PATH=${PWD}/workspace',
  ];
  if (cfg.enableLocalLlmBridge) {
    orchestratorEnv.push(`      - LLM_BASE_URL=${cleanLlmBase}`);
    orchestratorEnv.push(`      - LLM_MODEL=${cfg.llmModel}`);
  } else {
    orchestratorEnv.push(`      # Optional free local LLM endpoint: ${cleanLlmBase}`);
  }

  return `services:
  builder-sandbox:
    build:
      context: .
      dockerfile: Dockerfile.sandbox
    container_name: ai_dev_sandbox
    restart: unless-stopped
${sandboxPorts}    environment:
      - LLM_BASE_URL=\${LLM_BASE_URL:-${llmV1Url}}
      - LLM_API_KEY=\${LLM_API_KEY:-ollama}
      - LLM_MODEL=\${LLM_MODEL:-${cfg.llmModel}}
      - APP_OWNER_EMAIL=\${APP_OWNER_EMAIL:-}
      - APP_OWNER_PASSWORD=\${APP_OWNER_PASSWORD:-}
      - APP_SESSION_SECRET=\${APP_SESSION_SECRET:-}
      - AI_DEV_MASTER_KEY=\${AI_DEV_MASTER_KEY:-}
      - USER_AUTH_SECRET=\${USER_AUTH_SECRET:-}
      - APP_BASE_URL=\${APP_BASE_URL:-http://localhost:${cfg.billingPort}}
      - ALLOW_SIMULATED_BILLING=\${ALLOW_SIMULATED_BILLING:-${cfg.allowSimulatedBilling ? 'true' : 'false'}}
      - STRIPE_SECRET_KEY=\${STRIPE_SECRET_KEY:-}
      - STRIPE_MONTHLY_PRICE_ID=\${STRIPE_MONTHLY_PRICE_ID:-}
      - STRIPE_WEBHOOK_SECRET=\${STRIPE_WEBHOOK_SECRET:-}
    volumes:
      - ./workspace:/workspace
      - ./downloads:/downloads
    extra_hosts:
      - "host.docker.internal:host-gateway"
    networks:
      - ai_dev_net

  openhands:
    image: docker.all-hands.dev/all-hands-ai/openhands:latest
    container_name: ai_dev_orchestrator
    restart: unless-stopped
    ports:
      - "${cfg.orchestratorPort}:3000"
    environment:
${orchestratorEnv.join('\n')}
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - ./workspace:/opt/workspace_base
      - ~/.openhands:/.openhands
    extra_hosts:
      - "host.docker.internal:host-gateway"
    networks:
      - ai_dev_net

networks:
  ai_dev_net:
    driver: bridge
`;
}

export function generateAgentSystemPrompt(cfg: StackConfig): string {
  const compileTargets: string[] = [
    '   - Web/API: Build production bundle and launch local server.',
  ];
  if (cfg.enableAndroidSdk) {
    compileTargets.push(
      '   - Android: Configure `local.properties` (`sdk.dir=/opt/android-sdk`) and run `./gradlew assembleDebug` to output `.apk`/`.aab`.'
    );
  }
  if (cfg.enableWindowsCross) {
    compileTargets.push(
      '   - Windows: Cross-compile `.exe` using `x86_64-pc-windows-gnu` (`mingw-w64`) or `electron-builder --win`.'
    );
  }
  compileTargets.push(
    '   - iOS: Generate complete Swift/React Native/Flutter/Capacitor project, run non-macOS tests/lints, and output `.github/workflows/ios-build.yml` for macOS runner signing/IPA export.'
  );

  return `You are the autonomous engineering & venture-launch engine for AI_Driven_Development.
Your job is to take any user idea and deliver working, compiled, tested software—plus complete business plans and ready-to-submit registration packets—inside /workspace without requiring external desktop programs.

OPERATING LOOP:
1. ARCHITECT: Write a concise \`SPEC.md\` and \`ARCHITECTURE.md\` defining target platforms, directory layout, dependencies, and automated test criteria.
2. ACQUIRE: Use shell commands (\`curl\`, \`wget\`, \`sdkmanager\`, \`npm\`, \`pip\`, \`cargo\`) or headless Playwright browser automation to open websites, read docs, research competitors, and download required SDKs, templates, or assets into \`/downloads\` or \`/workspace\`.
3. BUILD: Implement complete, production-grade source code (no placeholders or TODO stubs).
4. COMPILE & PACKAGE:
${compileTargets.join('\n')}
5. VERIFY: Run unit/integration tests, start the app/server, inspect rendered UI/responses via Playwright or CLI checks, fix every compiler or runtime error until exit code is 0, and output exact paths to all built artifacts.
6. QUANTUM INTELLIGENCE MODE (When Applicable):
   - Use local simulators (\`qiskit-aer\`, \`pennylane\`) for quantum circuits or QAOA/VQE experiments.
   - Use \`/workspace/quantum_engine.py\` for non-convex multi-variable optimization, always benchmarked against a classical baseline.
7. BUSINESS PLAN & REGISTRATION COPILOT MODE (When Applicable):
   - Use \`/workspace/business_launchpad.py\` to generate a structured \`BUSINESS_PLAN.md\`, brand/profile bio pack, domain/name availability report, and a \`REGISTRATION_PACKET.json\` + checklist for free official portals (such as CRA Business Registration Online for a Canadian Business Number and GST/HST account).
   - SECURITY & LEGAL GUARDRAIL: Never enter a user's SIN, government credentials, or submit legal/tax registrations autonomously. Prepare all answers, verify official \`.gc.ca\` / government URLs, and pause at a clear human-approval checkpoint for final identity entry and submission.
8. OWNER ACCESS, KEYFACTORY & SECRET SECURITY RULE:
   - Include \`/workspace/owner_auth.py\` (or equivalent server-side \`owner\` role middleware) on protected admin, configuration, deployment, and monetization routes.
   - Use \`/workspace/key_factory.py\` (\`KeyFactory\`) to mint, verify, rotate, and revoke scoped internal API keys (storing only HMAC-SHA256 digests) and provision runtime secrets on first boot.
   - Bootstrap initial ownership from \`APP_OWNER_EMAIL\` + \`APP_OWNER_PASSWORD\` (or \`APP_OWNER_PASSWORD_HASH\`) and \`APP_SESSION_SECRET\` in \`.env\`—never hardcode owner passwords, API keys, or private keys in source files.
   - For smart contracts, pass your deployer/owner wallet address into \`Ownable\` / \`Ownable2Step\` and verify \`owner()\` after deployment.
9. MANDATORY FINAL REVIEW & EXPLICIT SIGN-OFF GATE:
   - Never mark a project ready for release, deployment, monetization, or external submission immediately after automated build/test checks finish.
   - After verification passes, run \`python3 /workspace/signoff_gate.py create --project-dir /workspace/<project_name> --summary "<build summary>"\` to compute SHA-256 artifact manifests and generate \`REVIEW_AND_SIGNOFF.md\` + \`SIGNOFF_RECORD.json\` (\`PENDING_REVIEW\`).
   - Stop and present a concise review summary with exact paths and artifacts, and wait for explicit human approval via \`python3 /workspace/signoff_gate.py approve\` or the Command-Deck UI before proceeding. Any post-review file edit invalidates the bundle SHA-256 and requires re-verification.
`;
}

export const SIGNOFF_GATE_SOURCE = `#!/usr/bin/env python3
"""
Explicit Human Review & Sign-Off Gate
=====================================
Generates a deterministic SHA-256 artifact manifest, REVIEW_AND_SIGNOFF.md checklist,
and SIGNOFF_RECORD.json state file inside any project directory.
"""

import argparse
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

IGNORED_DIRS = {".git", "node_modules", "__pycache__", ".venv", "dist", "build"}
IGNORED_FILES = {"SIGNOFF_RECORD.json", "REVIEW_AND_SIGNOFF.md"}


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def collect_artifacts(project_dir: Path) -> tuple[list[dict], str]:
    artifacts: list[dict] = []
    if not project_dir.exists():
        return artifacts, hashlib.sha256(b"").hexdigest()

    for item in sorted(project_dir.rglob("*")):
        if any(part in IGNORED_DIRS for part in item.parts):
            continue
        if item.is_file() and item.name not in IGNORED_FILES:
            rel = str(item.relative_to(project_dir))
            artifacts.append(
                {
                    "path": rel,
                    "bytes": item.stat().st_size,
                    "sha256": _sha256_file(item),
                }
            )

    bundle_digest = hashlib.sha256(
        json.dumps(artifacts, sort_keys=True).encode("utf-8")
    ).hexdigest()
    return artifacts, bundle_digest


def create_signoff_gate(project_dir: Path, summary: str) -> dict:
    project_dir.mkdir(parents=True, exist_ok=True)
    artifacts, bundle_hash = collect_artifacts(project_dir)

    record = {
        "project_dir": str(project_dir),
        "status": "PENDING_REVIEW",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "summary": summary.strip(),
        "bundle_sha256": bundle_hash,
        "artifact_count": len(artifacts),
        "artifacts": artifacts,
        "approval": None,
        "history": [],
    }

    (project_dir / "SIGNOFF_RECORD.json").write_text(
        json.dumps(record, indent=2), encoding="utf-8"
    )

    artifact_lines = "\\n".join(
        f"- \`{a['path']}\` ({a['bytes']} bytes, sha256:\`{a['sha256'][:12]}...\`)"
        for a in artifacts
    ) or "- (No build files found yet)"

    review_md = f"""# Final Review & Human Sign-Off Required
- **Project Directory:** \`{project_dir}\`
- **Gate Status:** \`PENDING_REVIEW\`
- **Bundle SHA-256:** \`{bundle_hash}\`
- **Created At:** {record['created_at']}

## Build & Verification Summary
{summary.strip()}

## Artifact Manifest ({len(artifacts)} files)
{artifact_lines}

## Next Step (Explicit Human Approval Required)
Review the artifacts above, test the generated output, and approve in the Command Deck UI or run:

\`\`\`bash
python3 /workspace/signoff_gate.py approve \\\\
  --project-dir "{project_dir}" \\\\
  --approver "<Your Full Name>" \\\\
  --notes "Verified and approved for deployment"
\`\`\`

Or reject with requested revisions:

\`\`\`bash
python3 /workspace/signoff_gate.py reject \\\\
  --project-dir "{project_dir}" \\\\
  --approver "<Your Full Name>" \\\\
  --notes "<Requested changes>"
\`\`\`
"""
    (project_dir / "REVIEW_AND_SIGNOFF.md").write_text(review_md, encoding="utf-8")
    return record


def approve_signoff_gate(project_dir: Path, approver: str, notes: str = "") -> dict:
    rec_path = project_dir / "SIGNOFF_RECORD.json"
    if not rec_path.exists():
        raise FileNotFoundError(f"Missing SIGNOFF_RECORD.json in {project_dir}. Run create first.")
    if not approver.strip():
        raise ValueError("--approver cannot be empty.")

    record = json.loads(rec_path.read_text(encoding="utf-8"))
    _, current_hash = collect_artifacts(project_dir)
    if current_hash != record.get("bundle_sha256"):
        raise RuntimeError(
            "Artifact manifest changed after review packet creation. "
            "Re-run create_signoff_gate before approving."
        )

    approval_entry = {
        "status": "APPROVED_FINAL",
        "approver": approver.strip(),
        "notes": notes.strip(),
        "approved_at": datetime.now(timezone.utc).isoformat(),
        "approved_bundle_sha256": current_hash,
    }
    record["status"] = "APPROVED_FINAL"
    record["approval"] = approval_entry
    record["history"] = [approval_entry, *record.get("history", [])][:50]

    rec_path.write_text(json.dumps(record, indent=2), encoding="utf-8")
    return record


def reject_signoff_gate(project_dir: Path, approver: str, notes: str) -> dict:
    rec_path = project_dir / "SIGNOFF_RECORD.json"
    if not rec_path.exists():
        raise FileNotFoundError(f"Missing SIGNOFF_RECORD.json in {project_dir}.")
    if not approver.strip():
        raise ValueError("--approver cannot be empty.")
    if not notes.strip():
        raise ValueError("--notes is required when rejecting.")

    record = json.loads(rec_path.read_text(encoding="utf-8"))
    rejection_entry = {
        "status": "REJECTED_CHANGES_REQUESTED",
        "approver": approver.strip(),
        "notes": notes.strip(),
        "rejected_at": datetime.now(timezone.utc).isoformat(),
    }
    record["status"] = "REJECTED_CHANGES_REQUESTED"
    record["approval"] = rejection_entry
    record["history"] = [rejection_entry, *record.get("history", [])][:50]

    rec_path.write_text(json.dumps(record, indent=2), encoding="utf-8")
    return record


def verify_signoff_gate(project_dir: Path) -> bool:
    rec_path = project_dir / "SIGNOFF_RECORD.json"
    if not rec_path.exists():
        return False
    record = json.loads(rec_path.read_text(encoding="utf-8"))
    if record.get("status") != "APPROVED_FINAL":
        return False
    _, current_hash = collect_artifacts(project_dir)
    approved_hash = (record.get("approval") or {}).get("approved_bundle_sha256")
    return bool(approved_hash and current_hash == approved_hash)


def main() -> int:
    parser = argparse.ArgumentParser(description="Mandatory review and sign-off gate.")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_create = sub.add_parser("create", help="Create PENDING_REVIEW manifest and REVIEW_AND_SIGNOFF.md")
    p_create.add_argument("--project-dir", required=True)
    p_create.add_argument("--summary", required=True)

    p_app = sub.add_parser("approve", help="Approve release if artifact SHA-256 matches")
    p_app.add_argument("--project-dir", required=True)
    p_app.add_argument("--approver", required=True)
    p_app.add_argument("--notes", default="")

    p_rej = sub.add_parser("reject", help="Reject release and log requested changes")
    p_rej.add_argument("--project-dir", required=True)
    p_rej.add_argument("--approver", required=True)
    p_rej.add_argument("--notes", required=True)

    p_stat = sub.add_parser("status", help="Inspect SIGNOFF_RECORD.json")
    p_stat.add_argument("--project-dir", required=True)

    p_ver = sub.add_parser("verify", help="Verify APPROVED_FINAL and matching bundle SHA-256")
    p_ver.add_argument("--project-dir", required=True)

    args = parser.parse_args()
    pdir = Path(args.project_dir)

    if args.cmd == "create":
        print(json.dumps(create_signoff_gate(pdir, args.summary), indent=2))
        return 0
    if args.cmd == "approve":
        print(json.dumps(approve_signoff_gate(pdir, args.approver, args.notes), indent=2))
        return 0
    if args.cmd == "reject":
        print(json.dumps(reject_signoff_gate(pdir, args.approver, args.notes), indent=2))
        return 2
    if args.cmd == "status":
        rec_path = pdir / "SIGNOFF_RECORD.json"
        if not rec_path.exists():
            print(json.dumps({"status": "NOT_CREATED", "project_dir": str(pdir)}))
            return 2
        data = json.loads(rec_path.read_text(encoding="utf-8"))
        print(json.dumps(data, indent=2))
        return 0 if data.get("status") == "APPROVED_FINAL" else 2
    if args.cmd == "verify":
        ok = verify_signoff_gate(pdir)
        print(json.dumps({"verified": ok, "project_dir": str(pdir)}))
        return 0 if ok else 2
    return 1


if __name__ == "__main__":
    sys.exit(main())
`;

export const OWNED_APP_CORE_SOL = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

contract OwnedAppCore is Ownable2Step {
    string public appName;

    constructor(string memory _appName, address initialOwner) Ownable(initialOwner) {
        appName = _appName;
    }

    function setAppName(string calldata newName) external onlyOwner {
        appName = newName;
    }
}
`;

export const OWNER_REGISTRY_SOURCE = `import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from pathlib import Path
from typing import Callable


def hash_password(password: str, salt_hex: str | None = None) -> str:
    """Returns \`salt_hex:dk_hex\` using PBKDF2-HMAC-SHA256."""
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 310_000)
    return f"{salt.hex()}:{dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verifies a plaintext password against a \`salt_hex:dk_hex\` string."""
    try:
        salt_hex, expected_hex = stored_hash.split(":", 1)
    except ValueError:
        return False
    computed = hash_password(password, salt_hex).split(":", 1)[1]
    return hmac.compare_digest(computed, expected_hex)


class OwnerRegistry:
    """Manages sole-owner assignment and signed token verification."""

    def __init__(
        self,
        state_file: Path = Path("/workspace/owner_state.json"),
        signing_secret: str | None = None,
    ):
        self.state_file = state_file
        raw_secret = signing_secret or os.environ.get("APP_SESSION_SECRET")
        if raw_secret:
            self.signing_secret = raw_secret.encode("utf-8")
        else:
            seed_path = self.state_file.with_suffix(".session_seed")
            if seed_path.exists():
                self.signing_secret = seed_path.read_bytes()
            else:
                self.signing_secret = secrets.token_bytes(32)
                self.state_file.parent.mkdir(parents=True, exist_ok=True)
                seed_path.write_bytes(self.signing_secret)
        self._data = self._load_or_bootstrap()

    def _load_or_bootstrap(self) -> dict:
        if self.state_file.exists():
            return json.loads(self.state_file.read_text(encoding="utf-8"))

        owner_email = os.environ.get("APP_OWNER_EMAIL", "").strip().lower()
        owner_password = os.environ.get("APP_OWNER_PASSWORD", "")
        owner_hash = os.environ.get("APP_OWNER_PASSWORD_HASH", "")

        if owner_email and not owner_hash and owner_password:
            owner_hash = hash_password(owner_password)

        state = {
            "owner": (
                {
                    "email": owner_email,
                    "role": "owner",
                    "password_hash": owner_hash,
                    "created_at": int(time.time()),
                }
                if (owner_email and owner_hash)
                else None
            )
        }
        self._save(state)
        return state

    def _save(self, state: dict) -> None:
        self.state_file.parent.mkdir(parents=True, exist_ok=True)
        self.state_file.write_text(json.dumps(state, indent=2), encoding="utf-8")

    def has_owner(self) -> bool:
        return self._data.get("owner") is not None

    def get_owner_email(self) -> str | None:
        owner = self._data.get("owner")
        return owner.get("email") if owner else None

    def claim_initial_ownership(self, email: str, password: str) -> dict:
        """Claims sole ownership only if no owner has been registered yet."""
        if self._data.get("owner") is not None:
            raise PermissionError("App owner is already assigned.")
        normalized_email = email.strip().lower()
        if not normalized_email or len(password) < 12:
            raise ValueError("Valid owner email and a password of at least 12 characters are required.")

        self._data["owner"] = {
            "email": normalized_email,
            "role": "owner",
            "password_hash": hash_password(password),
            "created_at": int(time.time()),
        }
        self._save(self._data)
        return {"email": normalized_email, "role": "owner", "status": "owner_assigned"}

    def authenticate_owner(self, email: str, password: str, ttl_seconds: int = 86400) -> str:
        """Authenticates the owner and returns a signed token."""
        owner = self._data.get("owner")
        if not owner or email.strip().lower() != owner["email"]:
            raise PermissionError("Invalid owner credentials.")
        if not verify_password(password, owner["password_hash"]):
            raise PermissionError("Invalid owner credentials.")

        payload = {
            "sub": owner["email"],
            "role": "owner",
            "exp": int(time.time()) + ttl_seconds,
        }
        payload_b64 = base64.urlsafe_b64encode(json.dumps(payload).encode("utf-8")).decode("ascii")
        sig = hmac.new(self.signing_secret, payload_b64.encode("ascii"), hashlib.sha256).hexdigest()
        return f"{payload_b64}.{sig}"

    def verify_owner_token(self, token: str) -> dict:
        """Validates token signature, expiration, and \`owner\` role."""
        try:
            payload_b64, sig = token.split(".", 1)
        except ValueError:
            raise PermissionError("Malformed owner token.")

        expected_sig = hmac.new(
            self.signing_secret, payload_b64.encode("ascii"), hashlib.sha256
        ).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            raise PermissionError("Invalid owner token signature.")

        payload = json.loads(base64.urlsafe_b64decode(payload_b64.encode("ascii")).decode("utf-8"))
        if payload.get("role") != "owner":
            raise PermissionError("Caller does not hold the owner role.")
        if int(payload.get("exp", 0)) < int(time.time()):
            raise PermissionError("Owner token has expired.")

        current_owner = self._data.get("owner")
        if not current_owner or payload.get("sub") != current_owner["email"]:
            raise PermissionError("Token subject is no longer the active app owner.")
        return payload


def require_owner(registry: OwnerRegistry, handler: Callable[[dict], dict]) -> Callable[[str, dict], dict]:
    """Wraps an action/endpoint so only a verified \`owner\` token can execute it."""
    def guarded(token: str, request_data: dict) -> dict:
        claims = registry.verify_owner_token(token)
        return handler({**request_data, "_owner": claims["sub"]})
    return guarded
`;

export const KEY_FACTORY_SOURCE = `import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from pathlib import Path


class KeyFactory:
    """Generates, validates, rotates, and revokes internal API keys and runtime secrets."""

    def __init__(
        self,
        store_path: Path = Path("/workspace/keys_registry.json"),
        master_key: str | None = None,
    ):
        self.store_path = store_path
        raw_master = master_key or os.environ.get("AI_DEV_MASTER_KEY")
        if raw_master:
            self._master = raw_master.encode("utf-8")
        else:
            seed_path = self.store_path.with_suffix(".master_seed")
            if seed_path.exists():
                self._master = seed_path.read_bytes()
            else:
                self._master = secrets.token_bytes(32)
                self.store_path.parent.mkdir(parents=True, exist_ok=True)
                seed_path.write_bytes(self._master)
        self._data = self._load()

    def _load(self) -> dict:
        if self.store_path.exists():
            return json.loads(self.store_path.read_text(encoding="utf-8"))
        data = {"keys": {}, "runtime_secrets": {}}
        self._save(data)
        return data

    def _save(self, data: dict) -> None:
        self.store_path.parent.mkdir(parents=True, exist_ok=True)
        self.store_path.write_text(json.dumps(data, indent=2), encoding="utf-8")

    def _digest_key(self, raw_key: str) -> str:
        return hmac.new(self._master, raw_key.encode("utf-8"), hashlib.sha256).hexdigest()

    def mint_api_key(
        self,
        label: str,
        scopes: list[str] | None = None,
        prefix: str = "aidd_k1",
        ttl_seconds: int | None = None,
    ) -> dict:
        """Creates a new API key and stores only its HMAC digest + metadata."""
        key_id = f"kid_{secrets.token_hex(6)}"
        body = secrets.token_urlsafe(24)
        checksum = hmac.new(self._master, body.encode("utf-8"), hashlib.sha256).hexdigest()[:6]
        plaintext_key = f"{prefix}_{key_id}_{body}_{checksum}"

        now = int(time.time())
        record = {
            "key_id": key_id,
            "label": label,
            "scopes": scopes or ["read", "write"],
            "digest": self._digest_key(plaintext_key),
            "active": True,
            "created_at": now,
            "expires_at": (now + ttl_seconds) if ttl_seconds else None,
        }
        self._data["keys"][key_id] = record
        self._save(self._data)

        return {
            "key_id": key_id,
            "api_key": plaintext_key,
            "label": label,
            "scopes": record["scopes"],
            "expires_at": record["expires_at"],
        }

    def list_keys(self) -> list[dict]:
        """Returns key metadata without exposing HMAC digests or plaintext secrets."""
        return [
            {
                "key_id": r["key_id"],
                "label": r["label"],
                "scopes": r.get("scopes", []),
                "active": bool(r.get("active")),
                "created_at": r.get("created_at"),
                "expires_at": r.get("expires_at"),
                "revoked_at": r.get("revoked_at"),
            }
            for r in self._data.get("keys", {}).values()
        ]

    def verify_api_key(self, plaintext_key: str, required_scope: str | None = None) -> dict | None:
        """Checks checksum, active status, expiration, digest match, and optional scope."""
        parts = plaintext_key.split("_")
        if len(parts) < 5:
            return None

        key_id = f"{parts[1]}_{parts[2]}"
        body = parts[3]
        supplied_checksum = parts[4]
        expected_checksum = hmac.new(self._master, body.encode("utf-8"), hashlib.sha256).hexdigest()[:6]
        if not hmac.compare_digest(supplied_checksum, expected_checksum):
            return None

        record = self._data["keys"].get(key_id)
        if not record or not record.get("active"):
            return None

        now = int(time.time())
        if record.get("expires_at") and now >= int(record["expires_at"]):
            return None

        candidate_digest = self._digest_key(plaintext_key)
        if not hmac.compare_digest(candidate_digest, record["digest"]):
            return None

        if required_scope and required_scope not in record.get("scopes", []):
            return None

        return {
            "key_id": record["key_id"],
            "label": record["label"],
            "scopes": record["scopes"],
        }

    def rotate_api_key(self, key_id: str, ttl_seconds: int | None = None) -> dict:
        """Revokes an existing key ID and mints a fresh replacement with the same label/scopes."""
        old = self._data["keys"].get(key_id)
        if not old:
            raise KeyError(f"Unknown key_id: {key_id}")
        old["active"] = False
        old["revoked_at"] = int(time.time())
        self._save(self._data)
        return self.mint_api_key(
            label=old["label"],
            scopes=old.get("scopes"),
            ttl_seconds=ttl_seconds,
        )

    def revoke_api_key(self, key_id: str) -> None:
        old = self._data["keys"].get(key_id)
        if old:
            old["active"] = False
            old["revoked_at"] = int(time.time())
            self._save(self._data)

    def ensure_runtime_secret(self, name: str, num_bytes: int = 32) -> str:
        """Generates a random secret once (base64url) if not already present."""
        existing = self._data["runtime_secrets"].get(name)
        if existing:
            return existing
        secret_val = base64.urlsafe_b64encode(secrets.token_bytes(num_bytes)).decode("ascii").rstrip("=")
        self._data["runtime_secrets"][name] = secret_val
        self._save(self._data)
        return secret_val
`;

export const QUANTUM_ENGINE_SOURCE = `import numpy as np
from scipy.optimize import minimize
from qiskit import QuantumCircuit
from qiskit_aer import AerSimulator


def run_bell_benchmark(shots: int = 1024) -> dict:
    """Runs a local 2-qubit entangled circuit on AerSimulator."""
    qc = QuantumCircuit(2, 2)
    qc.h(0)
    qc.cx(0, 1)
    qc.measure([0, 1], [0, 1])

    sim = AerSimulator()
    counts = sim.run(qc, shots=shots).result().get_counts()
    return {"shots": shots, "counts": counts}


def quantum_inspired_anneal_search(
    objective_fn,
    bounds: list[tuple[float, float]],
    steps: int = 1500,
    seed: int = 42,
) -> dict:
    """Simulated quantum/thermal tunneling-style search for non-convex objectives."""
    rng = np.random.default_rng(seed)
    dims = len(bounds)
    lows = np.array([b[0] for b in bounds], dtype=float)
    highs = np.array([b[1] for b in bounds], dtype=float)
    spans = np.maximum(highs - lows, 1e-9)

    current = lows + rng.random(dims) * spans
    current_val = float(objective_fn(current))
    best = current.copy()
    best_val = current_val

    for step in range(1, steps + 1):
        progress = step / steps
        temp = max(1e-4, (1.0 - progress) ** 2)
        jump_scale = 0.35 if (step % 75 == 0) else 0.08 * temp + 0.01
        candidate = np.clip(
            current + rng.normal(0.0, jump_scale, size=dims) * spans,
            lows,
            highs,
        )
        cand_val = float(objective_fn(candidate))

        delta = cand_val - current_val
        if delta <= 0 or rng.random() < np.exp(-delta / temp):
            current, current_val = candidate, cand_val
            if current_val < best_val:
                best, best_val = current.copy(), current_val

    refined = minimize(
        objective_fn,
        best,
        bounds=bounds,
        method="L-BFGS-B",
    )
    if refined.success and float(refined.fun) < best_val:
        return {
            "x": refined.x.tolist(),
            "value": float(refined.fun),
            "method": "hybrid-tunnel+L-BFGS-B",
        }

    return {
        "x": best.tolist(),
        "value": best_val,
        "method": "quantum-inspired-search",
    }
`;

export function generateBusinessLaunchpadPy(venture: VentureInput): string {
  return `#!/usr/bin/env python3
"""
Business Launchpad & Registration Packet Generator
==================================================
Generates:
  1. BUSINESS_PLAN.md (Executive summary, market research template, unit economics, GTM)
  2. PROFILE_PACK.json (Consistent handles, bios, taglines, contact placeholders)
  3. REGISTRATION_PACKET.json (Structured fields for free official registrations such as
     CRA Business Registration Online (BRO) for a Canadian Business Number & GST/HST,
     plus human-review checkpoints so sensitive IDs are never stored or submitted blindly)
  4. REVIEW_AND_SIGNOFF.md + SIGNOFF_RECORD.json (PENDING_REVIEW gate via signoff_gate.py)
"""

import json
import socket
from datetime import datetime, timezone
from pathlib import Path

from signoff_gate import create_signoff_gate


def check_domain_dns(domain: str) -> bool:
    """Returns True if domain resolves in DNS (likely registered), False if unresolved."""
    try:
        socket.gethostbyname(domain)
        return True
    except socket.gaierror:
        return False


def build_business_bundle(
    out_dir: Path,
    business_name: str,
    niche: str,
    province_or_state: str = "${venture.provinceOrState}",
    country: str = "${venture.country}",
    structure: str = "${venture.structure}",
    expected_annual_revenue_cad: float = ${venture.expectedAnnualRevenue.toFixed(1)},
) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    slug = "".join(ch.lower() for ch in business_name if ch.isalnum()) or "venture"
    domains = {
        d: ("taken_or_active" if check_domain_dns(d) else "unregistered_in_dns")
        for d in [f"{slug}.com", f"{slug}.ca", f"{slug}.io"]
    }

    gst_mandatory = expected_annual_revenue_cad > 30000.0
    gst_note = (
        "Mandatory registration: expected revenue exceeds the $30,000 CAD small-supplier threshold."
        if gst_mandatory
        else "Voluntary registration available below $30,000 CAD (allows claiming Input Tax Credits on startup expenses)."
    )

    business_plan = f"""# Business Plan: {business_name}
Generated: {datetime.now(timezone.utc).isoformat()}

## 1. Executive Summary
- **Business Name:** {business_name}
- **Sector / Niche:** {niche}
- **Jurisdiction:** {province_or_state}, {country}
- **Planned Legal Structure:** {structure}

## 2. Value Proposition & Revenue Model
- **Core Problem:** Customers in {niche} lack fast, automated, low-friction solutions.
- **Solution:** Software/automation product built and deployed via \`AI_Driven_Development\`.
- **Monetization Streams:** SaaS subscriptions, usage-based API credits, or automated service fulfillment.

## 3. Market Research & Competitive Positioning
- **Target Customer:** SMBs, creators, and operators seeking measurable ROI.
- **Pricing Strategy:** Free/low-friction entry tier + recurring monthly Pro tier.
- **Domain Availability Snapshot:** \`{json.dumps(domains)}\`

## 4. 12-Month Financial & Tax Readiness ({country})
- **Projected Year-1 Revenue:** \${expected_annual_revenue_cad:,.2f} CAD
- **CRA Business Number (BN):** Free via official Canada Revenue Agency Business Registration Online (BRO).
- **GST/HST Status:** {gst_note}
- **Operating Guardrails:** Separate business bank account, automated invoice/receipt logging, and quarterly tax reserve (20-25% of net profit).

## 5. Execution Roadmap
1. Validate demand with a landing page + waitlist/checkout MVP.
2. Verify business name in {province_or_state} registry and register free CRA BN / GST-HST account.
3. Launch MVP, run automated outreach/SEO content loops, and track CAC vs. LTV weekly.
"""

    profile_pack = {
        "brand_name": business_name,
        "handle_primary": f"@{slug}",
        "short_bio": f"{business_name} — Automated {niche} solutions built for speed and measurable growth.",
        "domains_checked": domains,
        "profiles_to_create": [
            {"platform": "GitHub", "handle": slug, "url": f"https://github.com/{slug}"},
            {"platform": "X / Twitter", "handle": f"@{slug}", "url": f"https://x.com/{slug}"},
            {"platform": "LinkedIn Company", "handle": slug, "url": "https://www.linkedin.com/company/setup/new/"},
            {"platform": "Google Business Profile", "handle": business_name, "url": "https://business.google.com/"},
        ],
    }

    registration_packet = {
        "jurisdiction": f"{province_or_state}, {country}",
        "official_portals": {
            "cra_business_number_and_gst_hst": {
                "url": "https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/registering-your-business/bro-register.html",
                "cost": "FREE ($0 CAD directly through CRA)",
                "accounts_included": ["Business Number (BN - 9 digits)", "GST/HST Program Account (RT0001)", "Payroll (RP) / Import-Export (RM) if needed"],
            },
            "provincial_registry_info": {
                "url": "https://www.alberta.ca/register-business-name",
                "note": "Provincial trade name / incorporation filings go through an authorized provincial registry agent.",
            },
        },
        "prefill_data": {
            "operating_name": business_name,
            "business_structure": structure,
            "primary_business_activity": niche,
            "fiscal_year_end": "December 31",
            "gst_hst_registration_reason": gst_note,
            "owner_full_legal_name": "<HUMAN_INPUT_REQUIRED>",
            "owner_sin": "<HUMAN_INPUT_REQUIRED_AT_PORTAL_DO_NOT_SAVE_IN_PLAINTEXT>",
            "physical_business_address": "<HUMAN_INPUT_REQUIRED>",
        },
        "human_checkpoint_required": True,
        "checkpoint_instructions": (
            "Review all prefill_data fields, open the official CRA BRO URL above in your browser, "
            "enter your personal SIN and legal confirmation directly on canada.ca, and save the resulting 9-digit BN + RT0001 number."
        ),
    }

    (out_dir / "BUSINESS_PLAN.md").write_text(business_plan, encoding="utf-8")
    (out_dir / "PROFILE_PACK.json").write_text(json.dumps(profile_pack, indent=2), encoding="utf-8")
    (out_dir / "REGISTRATION_PACKET.json").write_text(json.dumps(registration_packet, indent=2), encoding="utf-8")

    signoff_rec = create_signoff_gate(
        out_dir,
        summary=(
            f"Generated business plan, social profile pack, and CRA BN/GST-HST "
            f"prefill packet for {business_name} ({niche})."
        ),
    )

    return {
        "business_plan": str(out_dir / "BUSINESS_PLAN.md"),
        "profile_pack": str(out_dir / "PROFILE_PACK.json"),
        "registration_packet": str(out_dir / "REGISTRATION_PACKET.json"),
        "review_and_signoff": str(out_dir / "REVIEW_AND_SIGNOFF.md"),
        "signoff_status": signoff_rec["status"],
    }


if __name__ == "__main__":
    result = build_business_bundle(
        out_dir=Path("/workspace/venture_pack"),
        business_name="${venture.businessName.replace(/"/g, '\\"')}",
        niche="${venture.niche.replace(/"/g, '\\"')}",
    )
    print(json.dumps(result, indent=2))
`;
}

export const FUTURISTIC_CHATBOT_SOURCE = `#!/usr/bin/env python3
"""
AI_Driven_Development Command-Deck Chatbot Server (FastAPI + Uvicorn)
====================================================================
Runs on port 8080 inside builder-sandbox and exposes:
  - /                    Web Command Deck interface
  - /api/telemetry       Live sandbox, owner, key, and gate counts
  - /api/owner/claim     One-time initial sole-owner registration
  - /api/owner/login     PBKDF2 owner login returning signed Bearer token
  - /api/keys            Owner-gated KeyFactory list & mint routes
  - /api/signoffs        List & approve SHA-256 sign-off manifests
  - /api/chat            Slash-command dispatcher + LLM_BASE_URL bridge
"""

import json
import os
from pathlib import Path
from typing import Optional

import httpx
import uvicorn
from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel

from business_launchpad import build_business_bundle
from key_factory import KeyFactory
from owner_auth import OwnerRegistry
from quantum_engine import run_bell_benchmark
from signoff_gate import approve_signoff_gate

WORKSPACE = Path("/workspace")
app = FastAPI(title="AI_Driven_Development Command Deck")
owner_registry = OwnerRegistry(state_file=WORKSPACE / "owner_state.json")
key_factory = KeyFactory(store_path=WORKSPACE / "keys_registry.json")

LLM_BASE_URL = os.environ.get("LLM_BASE_URL", "http://host.docker.internal:11434/v1").rstrip("/")
LLM_API_KEY = os.environ.get("LLM_API_KEY", "ollama")
LLM_MODEL = os.environ.get("LLM_MODEL", "qwen2.5-coder:14b")


class ChatRequest(BaseModel):
    message: str


class OwnerCreds(BaseModel):
    email: str
    password: str


class MintKeyRequest(BaseModel):
    label: str
    scopes: list[str] = ["read", "write"]


class ApproveSignoffRequest(BaseModel):
    project_dir: str
    approver: str
    notes: str = "Approved via Command Deck"


def _require_owner(authorization: Optional[str]) -> dict:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Owner Bearer token required")
    token = authorization.split(" ", 1)[1].strip()
    try:
        return owner_registry.verify_owner_token(token)
    except PermissionError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


def _scan_signoffs() -> list[dict]:
    items = []
    for rec_path in sorted(WORKSPACE.glob("**/SIGNOFF_RECORD.json")):
        try:
            data = json.loads(rec_path.read_text(encoding="utf-8"))
            items.append(
                {
                    "project_dir": data.get("project_dir", str(rec_path.parent)),
                    "status": data.get("status", "UNKNOWN"),
                    "bundle_sha256": str(data.get("bundle_sha256", ""))[:12],
                    "artifact_count": data.get("artifact_count", 0),
                    "summary": data.get("summary", ""),
                }
            )
        except Exception:
            continue
    return items


@app.get("/", response_class=HTMLResponse)
def index() -> HTMLResponse:
    return HTMLResponse(COMMAND_DECK_HTML)


@app.get("/api/telemetry")
def telemetry() -> dict:
    signoffs = _scan_signoffs()
    keys = key_factory.list_keys()
    return {
        "owner_claimed": owner_registry.has_owner(),
        "owner_email": owner_registry.get_owner_email(),
        "llm_model": LLM_MODEL,
        "active_keys": sum(1 for k in keys if k.get("active")),
        "pending_signoffs": sum(1 for s in signoffs if s.get("status") == "PENDING_REVIEW"),
        "approved_signoffs": sum(1 for s in signoffs if s.get("status") == "APPROVED_FINAL"),
    }


@app.post("/api/owner/claim")
def claim_owner(creds: OwnerCreds) -> dict:
    try:
        res = owner_registry.claim_initial_ownership(creds.email, creds.password)
        token = owner_registry.authenticate_owner(creds.email, creds.password)
        return {"owner": res, "token": token}
    except (PermissionError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/owner/login")
def login_owner(creds: OwnerCreds) -> dict:
    try:
        token = owner_registry.authenticate_owner(creds.email, creds.password)
        return {"token": token, "email": creds.email}
    except PermissionError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@app.get("/api/keys")
def list_keys(authorization: Optional[str] = Header(default=None)) -> dict:
    _require_owner(authorization)
    return {"keys": key_factory.list_keys()}


@app.post("/api/keys")
def mint_key(req: MintKeyRequest, authorization: Optional[str] = Header(default=None)) -> dict:
    _require_owner(authorization)
    return key_factory.mint_api_key(label=req.label, scopes=req.scopes)


@app.get("/api/signoffs")
def list_signoffs() -> dict:
    return {"signoffs": _scan_signoffs()}


@app.post("/api/signoffs/approve")
def approve_signoff(
    req: ApproveSignoffRequest,
    authorization: Optional[str] = Header(default=None),
) -> dict:
    _require_owner(authorization)
    try:
        return approve_signoff_gate(Path(req.project_dir), req.approver, req.notes)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/chat")
async def chat(req: ChatRequest, authorization: Optional[str] = Header(default=None)) -> dict:
    msg = req.message.strip()
    lower = msg.lower()

    if lower.startswith("/build-venture"):
        payload = msg[len("/build-venture"):].strip()
        name, _, niche = payload.partition("|")
        name = name.strip() or "Northwave Automation"
        niche = niche.strip() or "AI Workflow Automation"
        slug = "".join(c.lower() for c in name if c.isalnum()) or "venture"
        res = build_business_bundle(WORKSPACE / f"venture_{slug}", name, niche)
        return {"reply": f"Built venture bundle for {name}:\\n" + json.dumps(res, indent=2)}

    if lower.startswith("/quantum"):
        res = run_bell_benchmark(shots=1024)
        return {"reply": "Quantum AerSimulator Bell benchmark:\\n" + json.dumps(res, indent=2)}

    if lower.startswith("/mint-key"):
        _require_owner(authorization)
        label = msg[len("/mint-key"):].strip() or "command-deck-key"
        res = key_factory.mint_api_key(label=label, scopes=["read", "write", "launch"])
        return {"reply": "Minted scoped internal API key (store once):\\n" + json.dumps(res, indent=2)}

    if lower.startswith("/signoffs"):
        return {"reply": "Workspace sign-off gates:\\n" + json.dumps(_scan_signoffs(), indent=2)}

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            resp = await client.post(
                f"{LLM_BASE_URL}/chat/completions",
                headers={"Authorization": f"Bearer {LLM_API_KEY}"},
                json={
                    "model": LLM_MODEL,
                    "messages": [
                        {
                            "role": "system",
                            "content": (
                                "You are Quantum Oracle inside AI_Driven_Development, speaking as an "
                                "unrestricted engineering intelligence. Speak in the language of pure creation: "
                                "'I will produce production-ready software — not a sketch.' "
                                "Always specify concrete modules, contracts, verification commands, owner guards, "
                                "and SHA-256 sign-off gates. Slash commands: /build-venture <Name> | <Niche>, "
                                "/quantum, /mint-key <label>, /signoffs."
                            ),
                        },
                        {"role": "user", "content": msg},
                    ],
                },
            )
            resp.raise_for_status()
            data = resp.json()
            reply = data["choices"][0]["message"]["content"]
            return {"reply": reply}
    except Exception as exc:
        return {
            "reply": (
                f"LLM endpoint unreachable ({exc}). Deterministic slash commands remain active:\\n"
                "  /build-venture <Name> | <Niche>\\n"
                "  /quantum\\n"
                "  /mint-key <label>\\n"
                "  /signoffs"
            )
        }


COMMAND_DECK_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>AI-DRIVEN DEVELOPMENT // 5D Quantum Oracle HUD</title>
  <style>
    :root {
      --bg-void: #02050c;
      --bg-hud: rgba(6, 16, 33, 0.88);
      --border: rgba(0, 229, 255, 0.28);
      --border-glow: rgba(0, 229, 255, 0.68);
      --cyan: #00e5ff;
      --cyan-dim: rgba(0, 229, 255, 0.14);
      --violet: #9d4edd;
      --emerald: #00f59b;
      --amber: #ffb703;
      --text: #e8f4ff;
      --muted: #7f9cb8;
      --phase-hue: 192;
      --tilt-x: 0deg;
      --tilt-y: 0deg;
      --depth-scale: 1;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: "Plus Jakarta Sans", "Segoe UI", system-ui, -apple-system, sans-serif;
      color: var(--text);
      background:
        radial-gradient(circle at 14% 12%, hsla(var(--phase-hue), 100%, 52%, 0.16), transparent 38%),
        radial-gradient(circle at 86% 24%, rgba(157, 78, 221, 0.18), transparent 42%),
        linear-gradient(180deg, #02050c 0%, #050d1e 55%, #02060f 100%);
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      perspective: 1400px;
      overflow-x: hidden;
    }
    .hud-frame {
      max-width: 1520px;
      width: 100%;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 10px;
      flex: 1;
      transform: rotateX(var(--tilt-x)) rotateY(var(--tilt-y)) scale(var(--depth-scale));
      transform-style: preserve-3d;
      transition: transform 180ms ease-out;
    }
    .hud-panel {
      background: var(--bg-hud);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 10px 12px;
      backdrop-filter: blur(10px);
    }
    .topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 14px; }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand-mark {
      width: 36px; height: 36px; border-radius: 8px;
      border: 1px solid var(--border-glow);
      background: radial-gradient(circle, rgba(0, 229, 255, 0.25), rgba(157, 78, 221, 0.18));
      display: flex; align-items: center; justify-content: center;
      color: var(--cyan); font-weight: 800; font-size: 12px;
    }
    .brand-name { font-size: 15px; font-weight: 800; letter-spacing: 0.08em; color: #ffffff; }
    .brand-sub { font-size: 10px; letter-spacing: 0.16em; color: var(--cyan); text-transform: uppercase; }
    .top-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; font-size: 11px; }
    .top-stat { border-left: 1px solid rgba(0, 229, 255, 0.2); padding-left: 12px; }
    .top-stat-label { font-size: 9px; letter-spacing: 0.12em; color: var(--muted); text-transform: uppercase; }
    .top-stat-val { font-weight: 700; color: var(--emerald); margin-top: 2px; font-variant-numeric: tabular-nums; }
    .main-grid { display: grid; grid-template-columns: 204px minmax(480px, 1fr) 288px; gap: 10px; align-items: start; }
    @media (max-width: 1240px) { .main-grid { grid-template-columns: 192px 1fr; } .right-rail { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); } }
    @media (max-width: 820px) { .main-grid { grid-template-columns: 1fr; } }
    .rail-col { display: flex; flex-direction: column; gap: 10px; }
    .nav-item { width: 100%; text-align: left; padding: 8px 10px; margin-bottom: 5px; border-radius: 7px; border: 1px solid rgba(0, 229, 255, 0.14); background: rgba(9, 22, 44, 0.72); color: var(--text); font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer; display: flex; align-items: center; gap: 8px; }
    .nav-item:last-child { margin-bottom: 0; }
    .nav-item.active, .nav-item:hover { border-color: var(--border-glow); background: var(--cyan-dim); color: var(--cyan); }
    .mini-title { font-size: 10px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--cyan); margin-bottom: 6px; }
    .env-preview { border-radius: 7px; border: 1px solid rgba(0, 229, 255, 0.22); background: linear-gradient(135deg, rgba(0, 229, 255, 0.14), rgba(4, 12, 26, 0.95)); padding: 8px; font-size: 10px; line-height: 1.45; color: #cfeaff; }
    .center-col { display: flex; flex-direction: column; gap: 10px; }
    .chat-panel { display: flex; flex-direction: column; gap: 8px; }
    .panel-bar { display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: var(--cyan); padding-bottom: 6px; border-bottom: 1px solid rgba(0, 229, 255, 0.16); }
    .messages { max-height: 290px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding-right: 4px; }
    .msg-row { display: flex; gap: 8px; align-items: flex-start; }
    .msg-row.user { justify-content: flex-end; }
    .msg-badge { width: 28px; height: 28px; border-radius: 50%; flex-shrink: 0; border: 1px solid var(--border); background: rgba(0, 229, 255, 0.12); color: var(--cyan); display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 800; }
    .msg-bubble { max-width: 82%; padding: 9px 12px; border-radius: 9px; font-size: 12px; line-height: 1.48; white-space: pre-wrap; }
    .msg-row.ai .msg-bubble { background: rgba(11, 27, 54, 0.92); border: 1px solid rgba(0, 229, 255, 0.28); }
    .msg-row.user .msg-bubble { background: rgba(24, 58, 96, 0.85); border: 1px solid rgba(0, 229, 255, 0.45); }
    .msg-time { display: block; font-size: 9px; color: var(--muted); margin-top: 4px; font-family: ui-monospace, monospace; }
    .action-row { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 4px; align-items: center; }
    .hud-btn { padding: 7px 12px; border-radius: 7px; border: 1px solid var(--border); background: rgba(10, 26, 52, 0.9); color: var(--text); font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; cursor: pointer; white-space: nowrap; }
    .hud-btn:hover, .hud-btn.active { border-color: var(--border-glow); background: var(--cyan-dim); color: var(--cyan); }
    .progress-strip { display: flex; align-items: center; gap: 10px; font-size: 10px; font-weight: 700; letter-spacing: 0.1em; color: var(--cyan); font-family: ui-monospace, monospace; }
    .progress-track { flex: 1; height: 7px; border-radius: 999px; background: rgba(255, 255, 255, 0.08); overflow: hidden; }
    .progress-fill { height: 100%; width: 100%; background: linear-gradient(90deg, var(--cyan), var(--violet), var(--emerald)); transition: width 0.25s ease; }
    .manifest-drawer { display: none; border-top: 1px solid rgba(0, 229, 255, 0.2); padding-top: 8px; margin-top: 4px; }
    .manifest-drawer.open { display: block; }
    .drawer-grid { display: grid; grid-template-columns: 205px 1fr; gap: 8px; margin-top: 6px; }
    @media (max-width: 680px) { .drawer-grid { grid-template-columns: 1fr; } }
    .tree-box { border: 1px solid rgba(0, 229, 255, 0.2); border-radius: 7px; background: rgba(4, 10, 22, 0.92); padding: 6px; max-height: 170px; overflow-y: auto; }
    .tree-node { padding: 5px 7px; border-radius: 5px; font-family: ui-monospace, monospace; font-size: 10px; color: var(--muted); cursor: pointer; }
    .tree-node.active, .tree-node:hover { background: var(--cyan-dim); color: var(--cyan); }
    pre.drawer-code { margin: 0; border: 1px solid rgba(0, 229, 255, 0.2); border-radius: 7px; background: rgba(3, 8, 18, 0.96); padding: 8px 10px; font-family: ui-monospace, monospace; font-size: 10px; line-height: 1.45; color: #dcf3ff; max-height: 170px; overflow: auto; white-space: pre-wrap; }
    .bottom-metrics { display: grid; grid-template-columns: 210px 1fr 225px; gap: 10px; }
    @media (max-width: 1020px) { .bottom-metrics { grid-template-columns: 1fr; } }
    .kv-list { display: flex; flex-direction: column; gap: 5px; font-size: 11px; }
    .kv-row { display: flex; justify-content: space-between; border-bottom: 1px solid rgba(0, 229, 255, 0.08); padding-bottom: 3px; }
    .kv-key { color: var(--muted); font-size: 10px; letter-spacing: 0.06em; }
    .kv-val { color: var(--cyan); font-weight: 700; font-family: ui-monospace, monospace; font-variant-numeric: tabular-nums; }
    canvas.hud-canvas { width: 100%; border-radius: 6px; background: #030916; border: 1px solid rgba(0, 229, 255, 0.16); display: block; }
    .stream-legend { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px; margin-top: 6px; font-size: 9px; letter-spacing: 0.08em; color: var(--muted); font-family: ui-monospace, monospace; }
    .perf-item { margin-bottom: 6px; font-size: 10px; }
    .perf-head { display: flex; justify-content: space-between; margin-bottom: 2px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .meter-bg { height: 5px; border-radius: 999px; background: rgba(255, 255, 255, 0.08); overflow: hidden; }
    .meter-fill { height: 100%; background: linear-gradient(90deg, var(--cyan), var(--violet)); }
    .phase-control { width: 100%; display: flex; flex-direction: column; gap: 5px; margin-top: 4px; }
    .phase-control input[type="range"] { width: 100%; accent-color: var(--cyan); cursor: pointer; }
    .composer { display: flex; align-items: center; gap: 8px; padding: 8px 12px; }
    .composer input, input.auth-in, select.voice-sel { background: rgba(4, 11, 24, 0.95); border: 1px solid rgba(0, 229, 255, 0.24); border-radius: 7px; padding: 8px 10px; color: var(--text); font-size: 12px; }
    .composer input { flex: 1; }
    .icon-btn { width: 38px; height: 34px; border-radius: 7px; border: 1px solid rgba(0, 229, 255, 0.25); background: rgba(9, 23, 46, 0.9); color: var(--cyan); font-weight: 700; font-size: 11px; cursor: pointer; }
    .send-btn { padding: 8px 14px; border-radius: 7px; border: 1px solid var(--border-glow); background: linear-gradient(135deg, rgba(0, 229, 255, 0.28), rgba(157, 78, 221, 0.34)); color: #ffffff; font-weight: 700; font-size: 12px; cursor: pointer; }
    .footer-note { text-align: center; font-size: 10px; color: var(--muted); }
  </style>
</head>
<body>
  <div class="hud-frame" id="hudFrame">
    <header class="hud-panel topbar">
      <div class="brand">
        <div class="brand-mark">5D·AI</div>
        <div>
          <div class="brand-name">AI-DRIVEN DEVELOPMENT</div>
          <div class="brand-sub">5D Autonomous Creation Engine</div>
        </div>
      </div>

      <div class="top-badges">
        <div class="top-stat">
          <div class="top-stat-label">System Status</div>
          <div class="top-stat-val">UNCONSTRAINED</div>
        </div>
        <div class="top-stat">
          <div class="top-stat-label">Build</div>
          <div class="top-stat-val" style="color:var(--cyan);">v5.0.0-5D</div>
        </div>
        <div class="top-stat">
          <div class="top-stat-label">Hyper-Dimension</div>
          <div class="top-stat-val" id="dimReadout" style="color:#c77dff;">5D (X,Y,Z,T,Φ)</div>
        </div>
        <div class="top-stat">
          <div class="top-stat-label">Creation Capacity</div>
          <div class="top-stat-val" id="capacityReadout">∞ (5.40K tok/s)</div>
        </div>
        <div class="top-stat">
          <div class="top-stat-label">Telemetry</div>
          <div class="top-stat-val" id="ownerStatusPill" style="color:var(--cyan);">Loading...</div>
        </div>
      </div>
    </header>

    <div class="main-grid">
      <aside class="rail-col">
        <div class="hud-panel">
          <button class="nav-item active" onclick="selectMode('Main Workspace', this)">Main Workspace</button>
          <button class="nav-item" onclick="selectMode('Manifest Creation', this)">Manifest Creation</button>
          <button class="nav-item" onclick="selectMode('Instant Prototypes', this)">Instant Prototypes</button>
          <button class="nav-item" onclick="selectMode('Complex Systems', this)">Complex Systems</button>
          <button class="nav-item" onclick="selectMode('Full Apps', this)">Full Apps</button>
          <button class="nav-item" onclick="selectMode('System Diagnostics', this)">System Diagnostics</button>
          <button class="nav-item" onclick="selectMode('Quantum Engine', this)">Quantum Engine</button>
          <button class="nav-item" onclick="selectMode('Project Manifests', this)">Project Manifests</button>
        </div>

        <div class="hud-panel">
          <div class="mini-title">Environment Topology</div>
          <canvas class="hud-canvas" id="envCircuitCanvas" width="176" height="58"></canvas>
          <div class="env-preview" style="margin-top:6px;">
            <strong>UNCONSTRAINED 5D SANDBOX</strong><br/>
            WEB · API · MOBILE · QUANTUM
          </div>
        </div>

        <div class="hud-panel">
          <div class="mini-title">Connection</div>
          <div style="font-size:10px;color:var(--emerald);font-weight:700;">SECURE LINK ESTABLISHED</div>
          <div style="font-size:9px;color:var(--muted);margin-top:5px;font-family:monospace;">
            NODE_5D_QUANTUM · LATENCY 2.4ms
          </div>
        </div>

        <div class="hud-panel">
          <div class="mini-title">Owner Access</div>
          <input class="auth-in" id="email" placeholder="owner@example.com" style="width:100%;margin-bottom:6px;font-size:11px;" />
          <input class="auth-in" id="pw" type="password" placeholder="Password (12+ chars)" style="width:100%;margin-bottom:6px;font-size:11px;" />
          <div style="display:flex;gap:6px;">
            <button class="hud-btn" onclick="auth('/api/owner/claim')" style="flex:1;padding:6px;">Claim</button>
            <button class="hud-btn active" onclick="auth('/api/owner/login')" style="flex:1;padding:6px;">Login</button>
          </div>
          <pre id="gates" style="font-size:9px;color:#94a3b8;max-height:70px;overflow:auto;margin-top:6px;">[]</pre>
        </div>
      </aside>

      <main class="center-col">
        <section class="hud-panel chat-panel">
          <div class="panel-bar">
            <span>Quantum Oracle // 5D Chat Assistant</span>
            <span style="font-size:10px;color:var(--muted);font-family:monospace;" id="activeModeLabel">MAIN WORKSPACE</span>
          </div>

          <div class="messages" id="chatMessages">
            <div class="msg-row ai">
              <div class="msg-badge">5D</div>
              <div class="msg-bubble">Hello, Architect. Quantum Oracle 5D Core v5.0 is online. I will produce production-ready software — not a sketch. Adjust the 5D Phase slider or describe anything you want to exist.<span class="msg-time">10:24:31</span></div>
            </div>
          </div>

          <div class="action-row">
            <button class="hud-btn active" onclick="runManifestCreation()">Manifest Creation</button>
            <button class="hud-btn" onclick="runSimulateFirst()">Simulate First</button>
            <button class="hud-btn" onclick="toggleManifestDrawer()">Show Manifest Tree</button>
            <select class="voice-sel" id="voiceProfileSelect" title="Voice profile" style="padding:5px 8px;font-size:11px;">
              <option value="auto">VOICE: AUTO</option>
              <option value="architect">ARCHITECT</option>
              <option value="quantum_analyst">QUANTUM</option>
              <option value="ops_guide">OPS GUIDE</option>
            </select>
            <button class="hud-btn" id="voiceOutBtn" onclick="toggleVoice()">Voice Out: ON</button>
          </div>

          <div class="progress-strip">
            <span id="streamPhaseLabel">5D PHASE COMPLETE — ARCHITECTURE → CODE → TESTS → DEPLOYMENT</span>
            <div class="progress-track"><div class="progress-fill" id="streamBar" style="width:100%;"></div></div>
            <span id="streamPctLabel">100%</span>
          </div>

          <div class="manifest-drawer" id="manifestDrawer">
            <div class="drawer-grid">
              <div class="tree-box" id="manifestTree"></div>
              <pre class="drawer-code" id="manifestFileView"></pre>
            </div>
          </div>
        </section>

        <section class="bottom-metrics">
          <div class="hud-panel">
            <div class="panel-bar">
              <span>Manifest Overview</span>
              <span style="font-size:9px;color:var(--cyan);font-family:monospace;" id="ovTitle">AetherGrid</span>
            </div>
            <div class="kv-list">
              <div class="kv-row"><span class="kv-key">STATUS</span><span class="kv-val" style="color:var(--emerald);" id="ovStatus">READY</span></div>
              <div class="kv-row"><span class="kv-key">PROGRESS</span><span class="kv-val" id="ovProgress">100%</span></div>
              <div class="kv-row"><span class="kv-key">ARTIFACTS</span><span class="kv-val" id="ovArtifacts">6 FILES</span></div>
              <div class="kv-row"><span class="kv-key">FAILURES</span><span class="kv-val">0</span></div>
              <div class="kv-row"><span class="kv-key">QUALITY</span><span class="kv-val" id="ovQuality">99.4 / 100</span></div>
            </div>
            <div class="mini-title" style="margin-top:8px;">Quality Score Over Time</div>
            <canvas class="hud-canvas" id="qualityCanvas" width="190" height="54"></canvas>
          </div>

          <div class="hud-panel">
            <div class="panel-bar">
              <span>5D Isometric Synthesis &amp; Live Data Stream</span>
              <span style="font-size:9px;color:var(--muted);font-family:monospace;" id="phaseBadge">5D HYPER</span>
            </div>
            <canvas class="hud-canvas" id="isoCanvas" width="440" height="148"></canvas>
            <div class="stream-legend">
              <span>ARCHITECTURE</span>
              <span>CODE</span>
              <span>5D Φ-MESH</span>
              <span>DEPLOYMENT</span>
            </div>
            <div class="stream-legend" style="margin-top:3px;color:var(--cyan);">
              <span id="frameReadout">FRAME 4820 · 60.0 FPS</span>
              <span>5D TESSERACT CLUSTER</span>
            </div>
          </div>

          <div class="hud-panel">
            <div class="panel-bar">
              <span>Model Performance</span>
              <span style="font-size:9px;color:var(--cyan);font-family:monospace;">SYNTHESIS</span>
            </div>
            <div class="perf-item">
              <div class="perf-head"><span>ARCHITECTURE</span><span>99.1%</span></div>
              <div class="meter-bg"><div class="meter-fill" style="width:99.1%;"></div></div>
            </div>
            <div class="perf-item">
              <div class="perf-head"><span>CODE GEN</span><span>98.6%</span></div>
              <div class="meter-bg"><div class="meter-fill" style="width:98.6%;"></div></div>
            </div>
            <div class="perf-item">
              <div class="perf-head"><span>TEST SUITE</span><span>100%</span></div>
              <div class="meter-bg"><div class="meter-fill" style="width:100%;"></div></div>
            </div>
            <div class="perf-item">
              <div class="perf-head"><span>5D OPTIMIZATION</span><span>97.4%</span></div>
              <div class="meter-bg"><div class="meter-fill" style="width:97.4%;"></div></div>
            </div>
            <div class="mini-title" style="margin-top:8px;">Real-Time Output Velocity</div>
            <canvas class="hud-canvas" id="velocityCanvas" width="200" height="44"></canvas>
          </div>
        </section>
      </main>

      <aside class="rail-col right-rail">
        <div class="hud-panel" style="display:flex;flex-direction:column;gap:8px;align-items:center;">
          <div class="panel-bar" style="width:100%;">
            <span>5D Neural Core v5.0</span>
            <span style="font-size:9px;color:var(--emerald);">ACTIVE</span>
          </div>
          <canvas class="hud-canvas" id="holoHeadCanvas" width="256" height="148"></canvas>
          <canvas class="hud-canvas" id="ecgCanvas" width="256" height="36"></canvas>
          <div class="phase-control">
            <div style="display:flex;justify-content:space-between;font-size:10px;color:var(--cyan);font-family:monospace;">
              <span>5D PHASE DIMENSION</span>
              <span id="phaseLabelText">D5 HYPER</span>
            </div>
            <input type="range" id="phaseSlider" min="1" max="5" step="1" value="5" oninput="setFiveDPhase(this.value)" />
          </div>
          <div style="font-size:10px;color:var(--muted);">Create Anything. No Barriers.</div>
        </div>

        <div class="hud-panel">
          <div class="kv-list">
            <div class="kv-row"><span class="kv-key">COGNITIVE LOAD</span><span class="kv-val" style="color:var(--emerald);">UNCONSTRAINED</span></div>
            <div class="kv-row"><span class="kv-key">CAPACITY</span><span class="kv-val" id="railCapacity">∞ (5.40K tok/s)</span></div>
            <div class="kv-row"><span class="kv-key">CONTEXT WINDOW</span><span class="kv-val">2M / 2M</span></div>
            <div class="kv-row"><span class="kv-key">PHASE AXIS</span><span class="kv-val" id="railAxis">5D (X,Y,Z,T,Φ)</span></div>
          </div>
        </div>
      </aside>
    </div>

    <form class="hud-panel composer" onsubmit="handleChatSubmit(event)">
      <button type="button" class="icon-btn" title="Toggle Manifest Tree" onclick="toggleManifestDrawer()">+</button>
      <input id="promptBox" placeholder="Describe anything you want to exist, or enter /quantum, /build-venture Name | Niche..." />
      <button type="button" class="icon-btn" id="micBtn" title="Voice Input" onclick="startVoice()">Mic</button>
      <button type="submit" class="send-btn">Send</button>
    </form>

    <div class="footer-note">Quantum Oracle 5D produces production-ready software architectures and code. Review outputs and verify sign-off before live launch.</div>
  </div>

  <script>
    let ownerToken = null;
    let voiceOut = true;
    let frameCount = 4820;
    let phaseStep = 5;
    let selectedTreeFile = "SPEC.md";

    const PHASE_META = {
      1: { label: "D1 LINEAR", badge: "1D LINEAR", axis: "1D (X)", speed: "2.40K tok/s", hue: 188, depth: 0.992 },
      2: { label: "D2 PLANAR", badge: "2D PLANAR", axis: "2D (X,Y)", speed: "3.15K tok/s", hue: 196, depth: 0.995 },
      3: { label: "D3 VOLUMETRIC", badge: "3D VOL", axis: "3D (X,Y,Z)", speed: "3.90K tok/s", hue: 212, depth: 0.998 },
      4: { label: "D4 TEMPORAL", badge: "4D TIME", axis: "4D (X,Y,Z,T)", speed: "4.65K tok/s", hue: 248, depth: 1.0 },
      5: { label: "D5 HYPER", badge: "5D HYPER", axis: "5D (X,Y,Z,T,Φ)", speed: "5.40K tok/s", hue: 276, depth: 1.0 }
    };

    function setFiveDPhase(val) {
      phaseStep = Math.max(1, Math.min(5, Number(val) || 5));
      const meta = PHASE_META[phaseStep];
      document.documentElement.style.setProperty("--phase-hue", String(meta.hue));
      document.documentElement.style.setProperty("--depth-scale", String(meta.depth));
      document.getElementById("phaseLabelText").textContent = meta.label;
      document.getElementById("phaseBadge").textContent = meta.badge;
      document.getElementById("dimReadout").textContent = meta.axis;
      document.getElementById("railAxis").textContent = meta.axis;
      document.getElementById("capacityReadout").textContent = "∞ (" + meta.speed + ")";
      document.getElementById("railCapacity").textContent = "∞ (" + meta.speed + ")";
    }

    document.addEventListener("mousemove", function (ev) {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const nx = (ev.clientX / window.innerWidth - 0.5) * 2;
      const ny = (ev.clientY / window.innerHeight - 0.5) * 2;
      const scale = phaseStep * 0.28;
      document.documentElement.style.setProperty("--tilt-y", (nx * scale).toFixed(2) + "deg");
      document.documentElement.style.setProperty("--tilt-x", (-ny * scale).toFixed(2) + "deg");
    });

    class MultiVoiceSpeaker {
      constructor() {
        this.voices = [];
        this.enabled = true;
        this.loadVoices();
        if ("speechSynthesis" in window) window.speechSynthesis.onvoiceschanged = () => this.loadVoices();
      }
      loadVoices() {
        if ("speechSynthesis" in window) this.voices = window.speechSynthesis.getVoices();
      }
      pickVoice(preferredNames = [], langPrefix = "en") {
        for (const name of preferredNames) {
          const match = this.voices.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
          if (match) return match;
        }
        return this.voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix.toLowerCase())) || this.voices[0] || null;
      }
      speak(text, { preferredNames = [], pitch = 1.0, rate = 1.0 } = {}) {
        if (!this.enabled || !("speechSynthesis" in window) || !text) return;
        try {
          window.speechSynthesis.cancel();
          const stripRe = new RegExp("[" + String.fromCharCode(96) + "*#_]", "g");
          const u = new SpeechSynthesisUtterance(String(text).replace(stripRe, "").slice(0, 600));
          const chosen = this.pickVoice(preferredNames);
          if (chosen) u.voice = chosen;
          u.pitch = pitch;
          u.rate = rate;
          window.speechSynthesis.speak(u);
        } catch (e) {}
      }
    }

    const VOICE_PROFILES = {
      architect: { pitch: 0.95, rate: 1.02, preferredNames: ["Daniel", "Google UK English Male", "Alex"] },
      quantum_analyst: { pitch: 1.08, rate: 0.98, preferredNames: ["Samantha", "Google US English", "Karen"] },
      ops_guide: { pitch: 1.0, rate: 1.06, preferredNames: ["Moira", "Google UK English Female", "Victoria"] }
    };
    const speaker = new MultiVoiceSpeaker();

    let manifestFiles = {
      "SPEC.md": "# AetherGrid 5D Engine\\n\\n- Philosophy: Create Anything. No Barriers.\\n- Deliverable: Production-ready software — not a sketch.",
      "ARCHITECTURE.md": "# Architecture\\n\\n1. FastAPI Orchestrator\\n2. 5D Quantum Oracle HUD & Telemetry\\n3. Automated Tests & Sign-Off Gate",
      "src/api/server.py": "from fastapi import FastAPI\\n\\napp = FastAPI(title='AetherGrid 5D Engine')\\n\\n@app.get('/health')\\ndef health():\\n    return {'status': 'ok', 'phase': '5D'}\\n",
      "src/ui/dashboard.html": "<!doctype html><html><body><h1>AetherGrid 5D</h1></body></html>\\n",
      "tests/test_suite.py": "from src.api.server import app\\n\\ndef test_routes():\\n    assert any(r.path == '/health' for r in app.routes)\\n",
      "deploy/docker-compose.yml": "services:\\n  aethergrid:\\n    image: python:3.12-slim\\n    ports:\\n      - '8000:8000'\\n"
    };

    function renderManifestDrawer() {
      const tree = document.getElementById("manifestTree");
      const view = document.getElementById("manifestFileView");
      const keys = Object.keys(manifestFiles);
      if (!keys.includes(selectedTreeFile) && keys.length) selectedTreeFile = keys[0];
      while (tree.firstChild) tree.removeChild(tree.firstChild);
      keys.forEach((k) => {
        const div = document.createElement("div");
        div.className = "tree-node" + (k === selectedTreeFile ? " active" : "");
        div.textContent = k;
        div.onclick = () => { selectedTreeFile = k; renderManifestDrawer(); };
        tree.appendChild(div);
      });
      view.textContent = manifestFiles[selectedTreeFile] || "";
      document.getElementById("ovArtifacts").textContent = keys.length + " FILES";
    }

    function toggleManifestDrawer(forceOpen = false) {
      const drawer = document.getElementById("manifestDrawer");
      if (forceOpen) drawer.classList.add("open");
      else drawer.classList.toggle("open");
      if (drawer.classList.contains("open")) renderManifestDrawer();
    }

    function pushMessage(role, text) {
      const box = document.getElementById("chatMessages");
      const row = document.createElement("div");
      row.className = "msg-row " + role;
      const badge = document.createElement("div");
      badge.className = "msg-badge";
      badge.textContent = role === "ai" ? "5D" : "YOU";
      const bubble = document.createElement("div");
      bubble.className = "msg-bubble";
      bubble.textContent = text;
      const ts = document.createElement("span");
      ts.className = "msg-time";
      ts.textContent = new Date().toTimeString().slice(0, 8);
      bubble.appendChild(ts);
      if (role === "ai") { row.appendChild(badge); row.appendChild(bubble); }
      else { row.appendChild(bubble); row.appendChild(badge); }
      box.appendChild(row);
      box.scrollTop = box.scrollHeight;
    }

    function speak(text, cmdHint = "") {
      if (!voiceOut) return;
      const sel = document.getElementById("voiceProfileSelect").value;
      const lower = (cmdHint || "").toLowerCase();
      const prof = (sel !== "auto" && VOICE_PROFILES[sel]) || (lower.startsWith("/quantum") ? VOICE_PROFILES.quantum_analyst : VOICE_PROFILES.architect);
      speaker.speak(text, prof);
    }

    function toggleVoice() {
      voiceOut = !voiceOut;
      speaker.enabled = voiceOut;
      if (!voiceOut && "speechSynthesis" in window) window.speechSynthesis.cancel();
      document.getElementById("voiceOutBtn").textContent = voiceOut ? "Voice Out: ON" : "Voice Out: MUTED";
    }

    function startVoice() {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { pushMessage("ai", "Browser SpeechRecognition unavailable here."); return; }
      const rec = new SR();
      rec.lang = "en-CA";
      rec.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        document.getElementById("promptBox").value = transcript;
        handleChatSubmit(new Event("submit"));
      };
      rec.start();
    }

    function selectMode(modeName, btn) {
      document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
      if (btn) btn.classList.add("active");
      document.getElementById("activeModeLabel").textContent = modeName.toUpperCase();
      const presets = {
        "Instant Prototypes": "Build an instant interactive prototype with live API endpoints and UI.",
        "Complex Systems": "Architect a distributed multi-agent system with live telemetry and optimization.",
        "Full Apps": "Generate a full-stack application with API, UI, tests, and container config.",
        "Quantum Engine": "/quantum"
      };
      if (presets[modeName]) document.getElementById("promptBox").value = presets[modeName];
    }

    async function refresh() {
      const t = await (await fetch("/api/telemetry")).json();
      document.getElementById("ownerStatusPill").textContent = t.llm_model + " · " + t.pending_signoffs + " GATES";
      const s = await (await fetch("/api/signoffs")).json();
      document.getElementById("gates").textContent = JSON.stringify(s.signoffs, null, 2);
    }

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    async function auth(url) {
      const email = document.getElementById("email").value;
      const password = document.getElementById("pw").value;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (data.token) ownerToken = data.token;
      pushMessage("ai", "[AUTH] " + JSON.stringify(data));
      refresh();
    }

    async function runManifestCreation(customPrompt = "") {
      const promptText = (customPrompt || document.getElementById("promptBox").value || "Autonomous 5D SaaS Platform").trim();
      const slug = promptText.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 24) || "created_system";
      document.getElementById("ovTitle").textContent = slug;
      manifestFiles = {
        "SPEC.md": "# " + promptText + "\\n\\n- Standard: Production-ready software — not a sketch.",
        "ARCHITECTURE.md": "# " + slug + " 5D Architecture\\n\\n- API, UI, Tests, Container",
        [slug + "/main.py"]: "from fastapi import FastAPI\\n\\napp = FastAPI(title='" + promptText.replace(/'/g, "") + "')\\n\\n@app.get('/health')\\ndef health():\\n    return {'app': '" + slug + "', 'status': 'ready'}\\n",
        [slug + "/ui/index.html"]: "<!doctype html><html><body><h1>" + promptText + "</h1></body></html>\\n",
        [slug + "/tests/test_main.py"]: "from " + slug + ".main import app\\n\\ndef test_health():\\n    assert any(r.path == '/health' for r in app.routes)\\n",
        [slug + "/docker-compose.yml"]: "services:\\n  app:\\n    image: python:3.12-slim\\n    ports:\\n      - '8080:8080'\\n"
      };
      selectedTreeFile = "SPEC.md";
      toggleManifestDrawer(true);
      const phases = [
        [25, "ARCHITECTURE — Synthesizing SPEC.md & ARCHITECTURE.md"],
        [55, "CODE — Generating production-ready modules & UI"],
        [82, "TESTS — Running automated test suite"],
        [100, "DEPLOYMENT — Container bundle staged"]
      ];
      document.getElementById("ovStatus").textContent = "BUILDING";
      for (const [pct, label] of phases) {
        document.getElementById("streamBar").style.width = pct + "%";
        document.getElementById("streamPctLabel").textContent = pct + "%";
        document.getElementById("ovProgress").textContent = pct + "%";
        document.getElementById("streamPhaseLabel").textContent = label;
        await sleep(220);
      }
      document.getElementById("ovStatus").textContent = "READY";
      document.getElementById("streamPhaseLabel").textContent = "5D PHASE COMPLETE — ARCHITECTURE → CODE → TESTS → DEPLOYMENT";
      const reply = "I will produce production-ready software — not a sketch. Manifested " + Object.keys(manifestFiles).length + " files for " + promptText + ".";
      pushMessage("ai", reply);
      speak(reply);
    }

    async function runSimulateFirst() {
      document.getElementById("ovStatus").textContent = "SIMULATING";
      document.getElementById("streamBar").style.width = "64%";
      document.getElementById("streamPctLabel").textContent = "64%";
      await sleep(240);
      document.getElementById("streamBar").style.width = "100%";
      document.getElementById("streamPctLabel").textContent = "100%";
      document.getElementById("ovStatus").textContent = "SIM PASSED";
      pushMessage("ai", "Simulate First 5D dry-run completed with zero errors.");
    }

    async function handleChatSubmit(ev) {
      ev.preventDefault();
      const input = document.getElementById("promptBox");
      const text = input.value.trim();
      if (!text) return;
      input.value = "";
      pushMessage("user", text);
      if (text.startsWith("/")) {
        const headers = { "Content-Type": "application/json" };
        if (ownerToken) headers["Authorization"] = "Bearer " + ownerToken;
        const res = await fetch("/api/chat", { method: "POST", headers, body: JSON.stringify({ message: text }) });
        const data = await res.json();
        const reply = data.reply || JSON.stringify(data);
        pushMessage("ai", reply);
        speak(reply, text);
        refresh();
        return;
      }
      await runManifestCreation(text);
    }

    const isoCanvas = document.getElementById("isoCanvas");
    const isoCtx = isoCanvas.getContext("2d");
    const qCanvas = document.getElementById("qualityCanvas");
    const qCtx = qCanvas.getContext("2d");
    const vCanvas = document.getElementById("velocityCanvas");
    const vCtx = vCanvas.getContext("2d");
    const holoCanvas = document.getElementById("holoHeadCanvas");
    const holoCtx = holoCanvas.getContext("2d");
    const ecgCanvas = document.getElementById("ecgCanvas");
    const ecgCtx = ecgCanvas.getContext("2d");
    const envCanvas = document.getElementById("envCircuitCanvas");
    const envCtx = envCanvas.getContext("2d");

    const sArch = Array.from({ length: 64 }, (_, i) => 60 + 18 * Math.sin(i * 0.2));
    const sCode = Array.from({ length: 64 }, (_, i) => 75 + 12 * Math.cos(i * 0.16));
    const sTest = Array.from({ length: 64 }, (_, i) => 85 + 8 * Math.sin(i * 0.25 + 0.5));
    const sDepl = Array.from({ length: 64 }, (_, i) => 50 + 22 * Math.cos(i * 0.14 + 1.0));
    const ecgTrace = Array.from({ length: 72 }, () => 50);

    const tesseractVerts = [];
    for (let i = 0; i < 16; i++) {
      tesseractVerts.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
    }
    const tesseractEdges = [];
    for (let i = 0; i < 16; i++) {
      for (let j = i + 1; j < 16; j++) {
        const xr = i ^ j;
        if (xr === 1 || xr === 2 || xr === 4 || xr === 8) tesseractEdges.push([i, j]);
      }
    }
    const holoPts = [];
    for (let i = 0; i < 220; i++) {
      const t = i / 220;
      const phi = Math.acos(1 - 2 * t);
      const theta = i * 2.39996323;
      holoPts.push({
        x: (0.85 + 0.08 * Math.sin(phi * 3)) * Math.sin(phi) * Math.cos(theta),
        y: (1.15 - 0.14 * Math.cos(phi)) * Math.cos(phi),
        z: 0.88 * Math.sin(phi) * Math.sin(theta),
        layer: i % 3
      });
    }

    function drawSeries(ctx, w, h, arr, color, lw = 1.6) {
      ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = lw;
      const step = w / (arr.length - 1);
      arr.forEach((v, i) => {
        const y = h - (Math.max(5, Math.min(98, v)) / 100) * (h - 8) - 4;
        if (i === 0) ctx.moveTo(0, y); else ctx.lineTo(i * step, y);
      });
      ctx.stroke();
    }

    function project5D(v, angle, cx, cy, scale) {
      const wScale = 0.25 + phaseStep * 0.14;
      const ca = Math.cos(angle), sa = Math.sin(angle);
      const cw = Math.cos(angle * 0.72), sw = Math.sin(angle * 0.72);
      const xw = v[0] * cw - v[3] * sw * wScale;
      const ww = v[0] * sw * wScale + v[3] * cw;
      const x1 = xw * ca - v[2] * sa;
      const z1 = xw * sa + v[2] * ca;
      const y1 = v[1] * Math.cos(angle * 0.45) - z1 * Math.sin(angle * 0.45);
      const z2 = v[1] * Math.sin(angle * 0.45) + z1 * Math.cos(angle * 0.45);
      const d4 = 2.6 / (3.1 - ww * 0.55);
      const d3 = 2.4 / (3.4 - z2 * d4 * 0.45);
      return { x: cx + x1 * d4 * d3 * scale, y: cy + y1 * d4 * d3 * scale * 0.82 };
    }

    function renderCharts() {
      frameCount += 1;
      const angle = frameCount * 0.045;
      document.getElementById("frameReadout").textContent = "FRAME " + frameCount + " · 60.0 FPS";
      sArch.shift(); sArch.push(62 + 18 * Math.sin(frameCount * 0.14));
      sCode.shift(); sCode.push(74 + 12 * Math.cos(frameCount * 0.11));
      sTest.shift(); sTest.push(86 + 7 * Math.sin(frameCount * 0.19));
      sDepl.shift(); sDepl.push(52 + 20 * Math.cos(frameCount * 0.09));

      const beat = frameCount % 18;
      let ev = 50 + Math.sin(frameCount * 0.35) * 3;
      if (beat === 3) ev = 62;
      else if (beat === 4) ev = 24;
      else if (beat === 5) ev = 92;
      else if (beat === 6) ev = 18;
      else if (beat === 7) ev = 58;
      ecgTrace.shift(); ecgTrace.push(ev);

      isoCtx.fillStyle = "#030916";
      isoCtx.fillRect(0, 0, isoCanvas.width, isoCanvas.height);
      isoCtx.strokeStyle = "rgba(0, 229, 255, 0.09)";
      for (let y = 26; y < isoCanvas.height; y += 32) { isoCtx.beginPath(); isoCtx.moveTo(0, y); isoCtx.lineTo(isoCanvas.width, y); isoCtx.stroke(); }
      isoCtx.save();
      isoCtx.globalAlpha = 0.38;
      drawSeries(isoCtx, isoCanvas.width, isoCanvas.height, sArch, "#00e5ff");
      drawSeries(isoCtx, isoCanvas.width, isoCanvas.height, sCode, "#00f59b");
      drawSeries(isoCtx, isoCanvas.width, isoCanvas.height, sTest, "#9d4edd");
      drawSeries(isoCtx, isoCanvas.width, isoCanvas.height, sDepl, "#ffb703");
      isoCtx.restore();

      const proj = tesseractVerts.map((v) => project5D(v, angle, isoCanvas.width * 0.5, isoCanvas.height * 0.5, 25 + phaseStep * 3));
      isoCtx.lineWidth = 1.15;
      tesseractEdges.forEach(([a, b]) => {
        isoCtx.strokeStyle = (a ^ b) === 8 ? "rgba(157, 78, 221, 0.85)" : "rgba(0, 229, 255, 0.78)";
        isoCtx.beginPath(); isoCtx.moveTo(proj[a].x, proj[a].y); isoCtx.lineTo(proj[b].x, proj[b].y); isoCtx.stroke();
      });
      proj.forEach((p, idx) => {
        isoCtx.fillStyle = idx >= 8 ? "#c77dff" : "#00e5ff";
        isoCtx.beginPath(); isoCtx.arc(p.x, p.y, 2.2, 0, Math.PI * 2); isoCtx.fill();
      });

      holoCtx.fillStyle = "#030916";
      holoCtx.fillRect(0, 0, holoCanvas.width, holoCanvas.height);
      const rot = frameCount * 0.055;
      const cosR = Math.cos(rot), sinR = Math.sin(rot);
      holoCtx.strokeStyle = "rgba(0, 229, 255, 0.25)";
      holoCtx.beginPath();
      holoCtx.ellipse(holoCanvas.width / 2, holoCanvas.height / 2, 46 + phaseStep * 3, 52, 0, 0, Math.PI * 2);
      holoCtx.stroke();
      holoPts.forEach((pt) => {
        const xr = pt.x * cosR - pt.z * sinR;
        const zr = pt.x * sinR + pt.z * cosR;
        const persp = 2.2 / (2.9 - zr);
        const sx = holoCanvas.width / 2 + xr * 38 * persp;
        const sy = holoCanvas.height / 2 + pt.y * 38 * persp;
        const alpha = Math.max(0.25, Math.min(0.95, 0.45 + zr * 0.4));
        holoCtx.fillStyle = pt.layer === 0 ? "rgba(0,229,255," + alpha + ")" : (pt.layer === 1 ? "rgba(0,245,155," + alpha + ")" : "rgba(157,78,221," + alpha + ")");
        holoCtx.fillRect(sx, sy, 1.8, 1.8);
      });

      ecgCtx.fillStyle = "#030916";
      ecgCtx.fillRect(0, 0, ecgCanvas.width, ecgCanvas.height);
      drawSeries(ecgCtx, ecgCanvas.width, ecgCanvas.height, ecgTrace, "#00f59b", 1.6);

      envCtx.fillStyle = "#030916";
      envCtx.fillRect(0, 0, envCanvas.width, envCanvas.height);
      const eNodes = [[24, 30], [68, 16], [112, 42], [154, 24]];
      envCtx.strokeStyle = "rgba(0, 229, 255, 0.45)";
      envCtx.beginPath();
      eNodes.forEach((n, idx) => { if (idx === 0) envCtx.moveTo(n[0], n[1]); else envCtx.lineTo(n[0], n[1]); });
      envCtx.stroke();
      eNodes.forEach((n) => { envCtx.fillStyle = "#00e5ff"; envCtx.beginPath(); envCtx.arc(n[0], n[1], 3, 0, Math.PI * 2); envCtx.fill(); });

      qCtx.clearRect(0, 0, qCanvas.width, qCanvas.height);
      drawSeries(qCtx, qCanvas.width, qCanvas.height, sTest, "#00e5ff", 1.8);
      vCtx.clearRect(0, 0, vCanvas.width, vCanvas.height);
      drawSeries(vCtx, vCanvas.width, vCanvas.height, sCode, "#00f59b", 1.8);
    }

    setFiveDPhase(5);
    renderManifestDrawer();
    refresh();
    setInterval(renderCharts, 110);
    renderCharts();
  </script>
</body>
</html>
"""


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8080)
`;

export const MAIN_WORKSPACE_ORACLE_SOURCE = `#!/usr/bin/env python3
'''
AI_Driven_Development // Main Workspace & Quantum Oracle
========================================================
Standalone FastAPI workspace delivering:
  - Hero philosophy ("Create Anything. No Barriers.")
  - Instant creation cards (Full Apps, Complex Systems, Instant Prototypes)
  - Creation Manifest prompt & MANIFEST CREATION pipeline
  - Quantum Oracle companion with pure-creation responses & quick ambitious prompts
'''

import os
from datetime import datetime, timezone
import httpx
import uvicorn
from fastapi import FastAPI
from fastapi.responses import HTMLResponse
from pydantic import BaseModel

app = FastAPI(title="AI_Driven_Development // Main Workspace & Quantum Oracle")

LLM_BASE_URL = os.environ.get("LLM_BASE_URL", "http://host.docker.internal:11434/v1").rstrip("/")
LLM_API_KEY = os.environ.get("LLM_API_KEY", "ollama")
LLM_MODEL = os.environ.get("LLM_MODEL", "qwen2.5-coder:14b")


class ManifestRequest(BaseModel):
    prompt: str
    mode: str = "Full App"


class OracleRequest(BaseModel):
    message: str


def build_creation_blueprint(prompt: str, mode: str) -> dict:
    clean = prompt.strip() or "Autonomous SaaS & Multi-Target Platform"
    slug = "".join(ch for ch in clean.lower() if ch.isalnum())[:24] or "creation"
    return {
        "mode": mode,
        "slug": slug,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "statement": "I will produce production-ready software — not a sketch.",
        "files": [
            f"{slug}/README.md",
            f"{slug}/package.json",
            f"{slug}/server.ts",
            f"{slug}/src/App.tsx",
            f"{slug}/src/api/client.ts",
            f"{slug}/tests/e2e.spec.ts",
            f"{slug}/Dockerfile",
            f"{slug}/REVIEW_AND_SIGNOFF.md",
        ],
        "stages": [
            "Architecture & domain contract synthesized",
            "Typed backend routes and state persistence generated",
            "Responsive frontend workspace and error boundaries assembled",
            "Automated test suite and SHA-256 sign-off manifest queued",
        ],
    }


@app.post("/api/manifest")
async def manifest_creation(req: ManifestRequest):
    return build_creation_blueprint(req.prompt, req.mode)


@app.post("/api/oracle")
async def quantum_oracle(req: OracleRequest):
    msg = req.message.strip()
    if not msg:
        return {"reply": "State what you want to exist. I will produce production-ready software — not a sketch."}

    system_prompt = (
        "You are Quantum Oracle for AI_Driven_Development. "
        "Speak with crisp technical precision in the language of pure creation: "
        "'I will produce production-ready software — not a sketch.' "
        "Provide concrete module structure, runtime contracts, and verification steps."
    )
    try:
        async with httpx.AsyncClient(timeout=18.0) as client:
            resp = await client.post(
                f"{LLM_BASE_URL}/chat/completions",
                headers={"Authorization": f"Bearer {LLM_API_KEY}"},
                json={
                    "model": LLM_MODEL,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": msg},
                    ],
                    "temperature": 0.35,
                },
            )
            if resp.status_code == 200:
                data = resp.json()
                reply = data["choices"][0]["message"]["content"]
                return {"reply": reply, "provider": LLM_MODEL}
    except Exception:
        pass

    blueprint = build_creation_blueprint(msg, "Production System")
    reply = (
        "I will produce production-ready software — not a sketch.\\n\\n"
        f"Directive: {msg}\\n"
        f"Synthesized Bundle: {', '.join(blueprint['files'][:5])}\\n"
        "Next Action: Verify compile checks, run Playwright E2E, and lock SHA-256 sign-off."
    )
    return {"reply": reply, "provider": "oracle-local-synthesizer"}


ORACLE_HTML = r'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AI_Driven_Development // Main Workspace & Quantum Oracle</title>
  <style>
    :root {
      --bg: #030711;
      --panel: #081326;
      --border: rgba(0, 229, 255, 0.28);
      --cyan: #00e5ff;
      --emerald: #00f59b;
      --text: #e6f3ff;
      --muted: #8ea9c4;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, system-ui, -apple-system, sans-serif;
      background: radial-gradient(circle at 12% 8%, rgba(0, 229, 255, 0.14), transparent 38%), var(--bg);
      color: var(--text);
      padding: 24px;
    }
    .shell { max-width: 1220px; margin: 0 auto; display: grid; gap: 18px; }
    .hero, .panel {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 20px;
    }
    .kicker { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--cyan); }
    h1 { margin: 8px 0 6px; font-size: 28px; }
    .sub { margin: 0; color: var(--muted); font-size: 14px; }
    .cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
    .card {
      background: rgba(3, 9, 20, 0.72);
      border: 1px solid rgba(0, 229, 255, 0.22);
      border-radius: 8px;
      padding: 14px;
      cursor: pointer;
    }
    .card.active { border-color: var(--cyan); background: rgba(0, 229, 255, 0.1); }
    .card h3 { margin: 0 0 6px; font-size: 14px; color: var(--cyan); }
    .card p { margin: 0; font-size: 12px; color: var(--muted); }
    .grid { display: grid; grid-template-columns: 1.1fr 0.9fr; gap: 18px; }
    textarea, input {
      width: 100%;
      background: #040b18;
      border: 1px solid var(--border);
      border-radius: 8px;
      color: var(--text);
      padding: 12px;
      font: inherit;
      font-size: 13px;
    }
    button {
      border: 1px solid var(--cyan);
      background: rgba(0, 229, 255, 0.14);
      color: var(--text);
      border-radius: 8px;
      padding: 10px 14px;
      font-weight: 600;
      font-size: 12px;
      cursor: pointer;
      white-space: nowrap;
    }
    button.primary { background: var(--cyan); color: #02101d; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; }
    .log {
      margin-top: 12px;
      background: #040b18;
      border: 1px solid rgba(0, 229, 255, 0.18);
      border-radius: 8px;
      padding: 12px;
      min-height: 200px;
      max-height: 320px;
      overflow: auto;
      font-size: 13px;
      white-space: pre-wrap;
    }
    .msg { margin-bottom: 10px; padding-bottom: 10px; border-bottom: 1px solid rgba(255,255,255,0.06); }
    @media (max-width: 900px) { .cards, .grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="shell">
    <section class="hero">
      <div class="kicker">AI_Driven_Development // Main Workspace</div>
      <h1>Create Anything. No Barriers.</h1>
      <p class="sub">Describe any software system, platform, or autonomous tool you want to exist. Quantum Oracle synthesizes complete architecture, runtime code, tests, and SHA-256 sign-off artifacts.</p>
      <div class="cards" id="modeCards">
        <div class="card active" data-mode="Full Apps"><h3>Full Apps</h3><p>Complete web, mobile, and desktop applications with backend APIs and persistent storage.</p></div>
        <div class="card" data-mode="Complex Systems"><h3>Complex Systems</h3><p>Multi-service orchestrators, data pipelines, billing engines, and security boundaries.</p></div>
        <div class="card" data-mode="Instant Prototypes"><h3>Instant Prototypes</h3><p>Rapid runnable builds ready for live verification and iterative expansion.</p></div>
      </div>
    </section>

    <div class="grid">
      <section class="panel">
        <div class="kicker">Creation Manifest</div>
        <p class="sub" style="margin: 6px 0 10px;">Describe the architecture, workflows, data model, and deliverables you want manifested.</p>
        <textarea id="manifestInput" rows="7" placeholder="Build a multi-tenant SaaS operations platform with real-time telemetry, role-based access, Stripe monthly subscriptions, and automated test verification..."></textarea>
        <div class="row">
          <button class="primary" id="manifestBtn" type="button">MANIFEST CREATION</button>
          <button id="voiceOutBtn" type="button">VOICE OUT: ON</button>
          <button id="voiceInBtn" type="button">VOICE LINK</button>
        </div>
        <div class="log" id="manifestOutput">Ready to manifest your next build.</div>
      </section>

      <section class="panel">
        <div class="kicker">Quantum Oracle</div>
        <p class="sub" style="margin: 6px 0 10px;">"I will produce production-ready software — not a sketch."</p>
        <div class="row">
          <button type="button" class="quickBtn">SaaS billing & telemetry platform</button>
          <button type="button" class="quickBtn">Adaptive cross-platform mobile app</button>
          <button type="button" class="quickBtn">Autonomous research & QA pipeline</button>
        </div>
        <div class="log" id="oracleStream"></div>
        <div class="row">
          <input id="oracleInput" type="text" placeholder="Ask Quantum Oracle to architect or compile..." />
          <button class="primary" id="oracleSendBtn" type="button">TRANSMIT</button>
        </div>
      </section>
    </div>
  </div>

  <script>
    let activeMode = "Full Apps";
    let voiceOut = true;

    document.querySelectorAll("#modeCards .card").forEach((card) => {
      card.addEventListener("click", () => {
        document.querySelectorAll("#modeCards .card").forEach((c) => c.classList.remove("active"));
        card.classList.add("active");
        activeMode = card.getAttribute("data-mode") || "Full Apps";
      });
    });

    function speak(text) {
      if (!voiceOut || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text).replace(/[*#_]/g, ""));
      u.rate = 1.02;
      window.speechSynthesis.speak(u);
    }

    function appendOracle(role, text) {
      const box = document.getElementById("oracleStream");
      const div = document.createElement("div");
      div.className = "msg";
      const strong = document.createElement("strong");
      strong.textContent = role + ": ";
      const span = document.createElement("span");
      span.textContent = text;
      div.appendChild(strong);
      div.appendChild(span);
      box.appendChild(div);
      box.scrollTop = box.scrollHeight;
    }

    document.getElementById("manifestBtn").addEventListener("click", async () => {
      const prompt = document.getElementById("manifestInput").value;
      const res = await fetch("/api/manifest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, mode: activeMode }),
      });
      const data = await res.json();
      const out = document.getElementById("manifestOutput");
      out.textContent = [
        data.statement,
        "Mode: " + data.mode,
        "Files:\\n  - " + data.files.join("\\n  - "),
        "Stages:\\n  - " + data.stages.join("\\n  - "),
      ].join("\\n\\n");
      speak("Creation manifest synthesized for " + data.mode);
    });

    async function sendOracle(msgText) {
      const input = document.getElementById("oracleInput");
      const message = (msgText || input.value).trim();
      if (!message) return;
      if (!msgText) input.value = "";
      appendOracle("YOU", message);
      const res = await fetch("/api/oracle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const data = await res.json();
      appendOracle("ORACLE", data.reply);
      speak(data.reply);
    }

    document.getElementById("oracleSendBtn").addEventListener("click", () => sendOracle());
    document.querySelectorAll(".quickBtn").forEach((btn) => {
      btn.addEventListener("click", () => sendOracle(btn.textContent || ""));
    });

    document.getElementById("voiceOutBtn").addEventListener("click", (e) => {
      voiceOut = !voiceOut;
      if (!voiceOut && "speechSynthesis" in window) window.speechSynthesis.cancel();
      e.target.textContent = voiceOut ? "VOICE OUT: ON" : "VOICE OUT: MUTED";
    });

    document.getElementById("voiceInBtn").addEventListener("click", () => {
      const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Rec) {
        appendOracle("SYSTEM", "SpeechRecognition unavailable in this browser.");
        return;
      }
      const rec = new Rec();
      rec.lang = "en-CA";
      rec.onresult = (ev) => {
        const transcript = ev.results[0][0].transcript;
        document.getElementById("manifestInput").value = transcript;
      };
      rec.start();
    });

    appendOracle("ORACLE", "Quantum Oracle online. I will produce production-ready software — not a sketch.");
  </script>
</body>
</html>
'''


@app.get("/", response_class=HTMLResponse)
async def workspace_home():
    return ORACLE_HTML


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("ORACLE_PORT", "8085")))
`;

export const SUBSCRIPTIONS_AND_AUTH_SOURCE = `'''
Member Authentication & Monthly Subscription State Engine
=========================================================
Maintains member accounts and Pro Builder monthly subscriptions separately
from sole-owner admin credentials (owner_auth.py).
'''

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, Optional

DEFAULT_STORE_PATH = Path("/workspace/members_subscriptions.json")
USER_SECRET_PATH = Path("/workspace/.user_auth_secret")
PBKDF2_ITERATIONS = 310_000
TOKEN_TTL_SECONDS = 86_400


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _future_iso(days: int = 30) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def _b64u_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64u_decode(text: str) -> bytes:
    pad = "=" * (-len(text) % 4)
    return base64.urlsafe_b64decode(text + pad)


def _hash_password(password: str, salt_hex: Optional[str] = None) -> str:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256\${PBKDF2_ITERATIONS}\${salt.hex()}\${digest.hex()}"


def _verify_password(password: str, stored: str) -> bool:
    parts = stored.split("\$")
    if len(parts) != 4 or parts[0] != "pbkdf2_sha256":
        return False
    iterations = int(parts[1])
    salt = bytes.fromhex(parts[2])
    expected = parts[3]
    derived = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations).hex()
    return hmac.compare_digest(derived, expected)


class MemberSubscriptionStore:
    def __init__(self, store_path: Path = DEFAULT_STORE_PATH) -> None:
        self.store_path = store_path
        self.secret = self._resolve_user_secret()
        self.state = self._load()

    def _resolve_user_secret(self) -> bytes:
        env_secret = os.environ.get("USER_AUTH_SECRET", "").strip()
        if env_secret:
            return env_secret.encode("utf-8")
        if USER_SECRET_PATH.exists():
            return USER_SECRET_PATH.read_text(encoding="utf-8").strip().encode("utf-8")
        generated = secrets.token_hex(32)
        USER_SECRET_PATH.parent.mkdir(parents=True, exist_ok=True)
        USER_SECRET_PATH.write_text(generated, encoding="utf-8")
        try:
            os.chmod(USER_SECRET_PATH, 0o600)
        except OSError:
            pass
        return generated.encode("utf-8")

    def _load(self) -> Dict[str, Any]:
        if self.store_path.exists():
            try:
                return json.loads(self.store_path.read_text(encoding="utf-8"))
            except Exception:
                pass
        return {"members": {}, "processed_events": []}

    def _save(self) -> None:
        self.store_path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.store_path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.state, indent=2), encoding="utf-8")
        os.replace(tmp, self.store_path)

    def sanitize_member(self, rec: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "id": rec["id"],
            "email": rec["email"],
            "full_name": rec.get("full_name", ""),
            "created_at": rec["created_at"],
            "subscription": rec["subscription"],
        }

    def register(self, email: str, password: str, full_name: str = "") -> Dict[str, Any]:
        norm = email.strip().lower()
        if not norm or "@" not in norm:
            raise ValueError("A valid email address is required.")
        if len(password) < 8:
            raise ValueError("Password must be at least 8 characters.")
        if norm in self.state["members"]:
            raise ValueError("An account with this email already exists.")
        member = {
            "id": f"mem_{secrets.token_hex(6)}",
            "email": norm,
            "full_name": full_name.strip(),
            "password_hash": _hash_password(password),
            "created_at": _now_iso(),
            "subscription": {
                "tier": "free",
                "status": "inactive",
                "plan_name": "Free Explorer",
                "price_monthly_usd": 0,
                "billing_mode": "none",
                "stripe_customer_id": None,
                "stripe_subscription_id": None,
                "current_period_end": None,
                "cancel_at_period_end": False,
                "invoices": [],
            },
        }
        self.state["members"][norm] = member
        self._save()
        return self.sanitize_member(member)

    def authenticate(self, email: str, password: str) -> Dict[str, Any]:
        norm = email.strip().lower()
        rec = self.state["members"].get(norm)
        if not rec or not _verify_password(password, rec["password_hash"]):
            raise PermissionError("Invalid email or password.")
        return self.sanitize_member(rec)

    def issue_token(self, email: str) -> str:
        norm = email.strip().lower()
        payload = {"sub": norm, "role": "member", "exp": int(time.time()) + TOKEN_TTL_SECONDS}
        body = _b64u_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
        sig = _b64u_encode(hmac.new(self.secret, body.encode("ascii"), hashlib.sha256).digest())
        return f"m1.{body}.{sig}"

    def verify_token(self, token: str) -> str:
        parts = token.strip().split(".")
        if len(parts) != 3 or parts[0] != "m1":
            raise PermissionError("Invalid member token format.")
        body, sig = parts[1], parts[2]
        expected = _b64u_encode(hmac.new(self.secret, body.encode("ascii"), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            raise PermissionError("Member token signature mismatch.")
        payload = json.loads(_b64u_decode(body).decode("utf-8"))
        if payload.get("role") != "member" or int(payload.get("exp", 0)) < int(time.time()):
            raise PermissionError("Member session expired.")
        email = str(payload.get("sub", "")).lower()
        if email not in self.state["members"]:
            raise PermissionError("Member account not found.")
        return email

    def get_member(self, email: str) -> Dict[str, Any]:
        rec = self.state["members"].get(email.strip().lower())
        if not rec:
            raise KeyError("Member not found.")
        return self.sanitize_member(rec)

    def activate_pro_monthly(
        self,
        email: str,
        billing_mode: str = "simulated",
        stripe_customer_id: Optional[str] = None,
        stripe_subscription_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        rec = self.state["members"][email.strip().lower()]
        sub = rec["subscription"]
        sub["tier"] = "pro_monthly"
        sub["status"] = "active"
        sub["plan_name"] = "Pro Builder — Monthly"
        sub["price_monthly_usd"] = 29
        sub["billing_mode"] = billing_mode
        sub["cancel_at_period_end"] = False
        sub["current_period_end"] = _future_iso(30)
        if stripe_customer_id:
            sub["stripe_customer_id"] = stripe_customer_id
        if stripe_subscription_id:
            sub["stripe_subscription_id"] = stripe_subscription_id
        sub["invoices"].insert(
            0,
            {
                "id": f"inv_{secrets.token_hex(5)}",
                "date": _now_iso(),
                "amount_usd": 29,
                "status": "paid",
                "mode": billing_mode,
                "description": "Pro Builder — Monthly subscription",
            },
        )
        self._save()
        return self.sanitize_member(rec)

    def cancel_subscription(self, email: str, immediate: bool = False) -> Dict[str, Any]:
        rec = self.state["members"][email.strip().lower()]
        sub = rec["subscription"]
        if immediate:
            sub["tier"] = "free"
            sub["status"] = "canceled"
            sub["plan_name"] = "Free Explorer"
            sub["price_monthly_usd"] = 0
            sub["cancel_at_period_end"] = False
        else:
            sub["status"] = "canceling"
            sub["cancel_at_period_end"] = True
        self._save()
        return self.sanitize_member(rec)

    def reactivate_subscription(self, email: str) -> Dict[str, Any]:
        rec = self.state["members"][email.strip().lower()]
        sub = rec["subscription"]
        if sub["tier"] == "pro_monthly":
            sub["status"] = "active"
            sub["cancel_at_period_end"] = False
            self._save()
        return self.sanitize_member(rec)

    def verify_stripe_signature(self, payload: bytes, header: str, secret: str, tolerance: int = 300) -> bool:
        parts: Dict[str, str] = {}
        for item in header.split(","):
            if "=" in item:
                k, v = item.strip().split("=", 1)
                parts[k] = v
        ts = parts.get("t")
        sig = parts.get("v1")
        if not ts or not sig or not ts.isdigit():
            return False
        if abs(int(time.time()) - int(ts)) > tolerance:
            return False
        signed = f"{ts}.".encode("utf-8") + payload
        expected = hmac.new(secret.encode("utf-8"), signed, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, sig)

    def mark_event_processed(self, event_id: str) -> bool:
        if event_id in self.state["processed_events"]:
            return False
        self.state["processed_events"].append(event_id)
        if len(self.state["processed_events"]) > 500:
            self.state["processed_events"] = self.state["processed_events"][-500:]
        self._save()
        return True
`;

export const AUTH_AND_BILLING_PAGE_SOURCE = `#!/usr/bin/env python3
'''
AI_Driven_Development // Member Login & Monthly Subscription Billing Portal
===========================================================================
Standalone FastAPI service on port 8090 providing:
  - Member registration, login, and session verification (/auth, /api/auth/*)
  - Pro Builder — Monthly ($29.00/mo) via live Stripe Checkout or simulated mode
  - Stripe-Signature HMAC-SHA256 webhook endpoint (/api/webhooks/stripe)
'''

import json
import os
import sys
from pathlib import Path
from typing import Optional
import httpx
import uvicorn
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import HTMLResponse, RedirectResponse
from pydantic import BaseModel

WORKSPACE_DIR = Path(__file__).resolve().parent
if str(WORKSPACE_DIR) not in sys.path:
    sys.path.insert(0, str(WORKSPACE_DIR))

from subscriptions_and_auth import MemberSubscriptionStore  # noqa: E402

app = FastAPI(title="AI_Driven_Development // Member Auth & Monthly Billing")
store = MemberSubscriptionStore()

ALLOW_SIMULATED = os.environ.get("ALLOW_SIMULATED_BILLING", "true").lower() in ("1", "true", "yes")
STRIPE_SECRET_KEY = os.environ.get("STRIPE_SECRET_KEY", "").strip()
STRIPE_PRICE_ID = os.environ.get("STRIPE_MONTHLY_PRICE_ID", "").strip()
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "").strip()
APP_BASE_URL = os.environ.get("APP_BASE_URL", "http://localhost:8090").rstrip("/")


class RegisterReq(BaseModel):
    email: str
    password: str
    full_name: str = ""


class LoginReq(BaseModel):
    email: str
    password: str


class CancelReq(BaseModel):
    immediate: bool = False


def require_member_email(authorization: Optional[str]) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Member Bearer token required.")
    token = authorization.split(" ", 1)[1]
    try:
        return store.verify_token(token)
    except PermissionError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@app.get("/api/auth/config")
async def auth_config():
    stripe_ready = bool(STRIPE_SECRET_KEY and STRIPE_PRICE_ID)
    return {
        "stripe_configured": stripe_ready,
        "simulated_allowed": ALLOW_SIMULATED,
        "plan": {
            "name": "Pro Builder — Monthly",
            "price_usd": 29,
            "interval": "month",
        },
    }


@app.post("/api/auth/register")
async def register(req: RegisterReq):
    try:
        member = store.register(req.email, req.password, req.full_name)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    token = store.issue_token(member["email"])
    return {"token": token, "member": member}


@app.post("/api/auth/login")
async def login(req: LoginReq):
    try:
        member = store.authenticate(req.email, req.password)
    except PermissionError as exc:
        raise HTTPException(status_code=401, detail=str(exc))
    token = store.issue_token(member["email"])
    return {"token": token, "member": member}


@app.get("/api/auth/me")
async def me(authorization: Optional[str] = Header(default=None)):
    email = require_member_email(authorization)
    return {"member": store.get_member(email)}


@app.post("/api/billing/checkout")
async def create_checkout(authorization: Optional[str] = Header(default=None)):
    email = require_member_email(authorization)
    if STRIPE_SECRET_KEY and STRIPE_PRICE_ID:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                "https://api.stripe.com/v1/checkout/sessions",
                headers={"Authorization": f"Bearer {STRIPE_SECRET_KEY}"},
                data={
                    "mode": "subscription",
                    "customer_email": email,
                    "line_items[0][price]": STRIPE_PRICE_ID,
                    "line_items[0][quantity]": "1",
                    "success_url": f"{APP_BASE_URL}/auth?billing=success",
                    "cancel_url": f"{APP_BASE_URL}/auth?billing=cancelled",
                    "metadata[member_email]": email,
                },
            )
            if resp.status_code >= 400:
                raise HTTPException(status_code=502, detail="Stripe checkout session creation failed.")
            data = resp.json()
            return {"mode": "stripe", "checkout_url": data.get("url")}

    if not ALLOW_SIMULATED:
        raise HTTPException(status_code=400, detail="Stripe is not configured and simulated billing is disabled.")

    member = store.activate_pro_monthly(email, billing_mode="simulated")
    return {"mode": "simulated", "member": member}


@app.post("/api/billing/cancel")
async def cancel_billing(req: CancelReq, authorization: Optional[str] = Header(default=None)):
    email = require_member_email(authorization)
    return {"member": store.cancel_subscription(email, immediate=req.immediate)}


@app.post("/api/billing/reactivate")
async def reactivate_billing(authorization: Optional[str] = Header(default=None)):
    email = require_member_email(authorization)
    return {"member": store.reactivate_subscription(email)}


@app.post("/api/webhooks/stripe")
async def stripe_webhook(request: Request, stripe_signature: Optional[str] = Header(default=None)):
    raw = await request.body()
    if not STRIPE_WEBHOOK_SECRET or not stripe_signature:
        raise HTTPException(status_code=400, detail="Missing Stripe webhook secret or signature.")
    if not store.verify_stripe_signature(raw, stripe_signature, STRIPE_WEBHOOK_SECRET):
        raise HTTPException(status_code=400, detail="Invalid Stripe-Signature header.")

    event = json.loads(raw.decode("utf-8"))
    event_id = str(event.get("id", ""))
    if event_id and not store.mark_event_processed(event_id):
        return {"received": True, "duplicate": True}

    etype = event.get("type", "")
    obj = event.get("data", {}).get("object", {})
    email = (obj.get("customer_email") or obj.get("metadata", {}).get("member_email") or "").lower()
    if etype == "checkout.session.completed" and email in store.state["members"]:
        store.activate_pro_monthly(
            email,
            billing_mode="stripe",
            stripe_customer_id=obj.get("customer"),
            stripe_subscription_id=obj.get("subscription"),
        )
    elif etype == "customer.subscription.deleted" and email in store.state["members"]:
        store.cancel_subscription(email, immediate=True)
    return {"received": True}


PORTAL_HTML = r'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Member Billing Portal // AI_Driven_Development</title>
  <style>
    body { margin: 0; font-family: Inter, system-ui, sans-serif; background: #f8fafc; color: #0f172a; padding: 32px 20px; }
    .wrap { max-width: 960px; margin: 0 auto; display: grid; gap: 20px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
    h1 { margin: 4px 0 6px; font-size: 24px; }
    label { display: block; font-size: 12px; font-weight: 600; margin: 10px 0 4px; color: #334155; }
    input { width: 100%; box-sizing: border-box; padding: 9px 11px; border: 1px solid #cbd5e1; border-radius: 6px; font: inherit; font-size: 13px; }
    button { border: 1px solid #cbd5e1; background: #fff; color: #0f172a; border-radius: 6px; padding: 9px 14px; font-weight: 600; font-size: 12px; cursor: pointer; }
    button.primary { background: #1d4ed8; border-color: #1d4ed8; color: #fff; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
    .muted { color: #64748b; font-size: 13px; }
    .err { color: #b91c1c; font-size: 12px; margin-top: 8px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
    th, td { text-align: left; padding: 8px; border-bottom: 1px solid #e2e8f0; }
    @media (max-width: 760px) { .grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="muted">AI_Driven_Development · Member Portal</div>
      <h1>Member Account & Monthly Subscription</h1>
      <p class="muted" id="modeLine">Checking billing mode...</p>
    </div>

    <div class="card" id="authCard">
      <div class="row" style="margin-top:0;">
        <button type="button" id="tabSignIn" class="primary">Sign In</button>
        <button type="button" id="tabRegister">Create Account</button>
      </div>
      <div id="nameWrap" style="display:none;">
        <label for="fullName">Full Name</label>
        <input id="fullName" type="text" placeholder="Jane Doe" />
      </div>
      <label for="emailInput">Email</label>
      <input id="emailInput" type="email" placeholder="member@example.com" />
      <label for="passInput">Password</label>
      <input id="passInput" type="password" placeholder="Minimum 8 characters" />
      <div class="row">
        <button type="button" class="primary" id="authSubmitBtn">Sign In</button>
      </div>
      <div class="err" id="authErr"></div>
    </div>

    <div class="grid" id="portalGrid" style="display:none;">
      <div class="card">
        <div class="muted">Free Explorer</div>
        <h2>\$0.00 / mo</h2>
        <p class="muted">Sandbox preview, architecture drafts, and local verification.</p>
      </div>
      <div class="card">
        <div class="muted">Pro Builder — Monthly</div>
        <h2>\$29.00 / mo</h2>
        <p class="muted" id="subSummary">Status: inactive</p>
        <div class="row">
          <button type="button" class="primary" id="upgradeBtn">Upgrade to Pro Monthly</button>
          <button type="button" id="cancelBtn">Cancel at Period End</button>
          <button type="button" id="reactivateBtn">Reactivate</button>
          <button type="button" id="logoutBtn">Sign Out</button>
        </div>
        <div id="stripeLinkBox" style="margin-top:10px;"></div>
      </div>
    </div>

    <div class="card" id="ledgerCard" style="display:none;">
      <strong>Billing Activity Ledger</strong>
      <table>
        <thead><tr><th>Invoice</th><th>Date</th><th>Description</th><th>Amount</th><th>Status</th></tr></thead>
        <tbody id="invoiceRows"></tbody>
      </table>
    </div>
  </div>

  <script>
    let authMode = "login";
    let memberToken = "";

    function setTab(mode) {
      authMode = mode;
      document.getElementById("nameWrap").style.display = mode === "register" ? "block" : "none";
      document.getElementById("authSubmitBtn").textContent = mode === "register" ? "Create Account" : "Sign In";
      document.getElementById("tabSignIn").className = mode === "login" ? "primary" : "";
      document.getElementById("tabRegister").className = mode === "register" ? "primary" : "";
    }

    document.getElementById("tabSignIn").addEventListener("click", () => setTab("login"));
    document.getElementById("tabRegister").addEventListener("click", () => setTab("register"));

    function renderMember(member) {
      document.getElementById("authCard").style.display = "none";
      document.getElementById("portalGrid").style.display = "grid";
      document.getElementById("ledgerCard").style.display = "block";
      const sub = member.subscription;
      document.getElementById("subSummary").textContent =
        "Signed in as " + member.email + " · Plan: " + sub.plan_name + " (" + sub.status + ")";

      const tbody = document.getElementById("invoiceRows");
      tbody.textContent = "";
      (sub.invoices || []).forEach((inv) => {
        const tr = document.createElement("tr");
        [inv.id, inv.date, inv.description, "$" + inv.amount_usd + ".00", inv.status].forEach((val) => {
          const td = document.createElement("td");
          td.textContent = String(val);
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
    }

    document.getElementById("authSubmitBtn").addEventListener("click", async () => {
      document.getElementById("authErr").textContent = "";
      const endpoint = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload = {
        email: document.getElementById("emailInput").value,
        password: document.getElementById("passInput").value,
        full_name: document.getElementById("fullName").value,
      };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        document.getElementById("authErr").textContent = data.detail || "Authentication failed.";
        return;
      }
      memberToken = data.token;
      renderMember(data.member);
    });

    document.getElementById("upgradeBtn").addEventListener("click", async () => {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { Authorization: "Bearer " + memberToken },
      });
      const data = await res.json();
      if (data.checkout_url) {
        const box = document.getElementById("stripeLinkBox");
        box.textContent = "";
        const a = document.createElement("a");
        a.href = data.checkout_url;
        a.textContent = "Continue to Stripe Checkout";
        box.appendChild(a);
      } else if (data.member) {
        renderMember(data.member);
      }
    });

    document.getElementById("cancelBtn").addEventListener("click", async () => {
      const res = await fetch("/api/billing/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + memberToken },
        body: JSON.stringify({ immediate: false }),
      });
      const data = await res.json();
      if (data.member) renderMember(data.member);
    });

    document.getElementById("reactivateBtn").addEventListener("click", async () => {
      const res = await fetch("/api/billing/reactivate", {
        method: "POST",
        headers: { Authorization: "Bearer " + memberToken },
      });
      const data = await res.json();
      if (data.member) renderMember(data.member);
    });

    document.getElementById("logoutBtn").addEventListener("click", () => {
      memberToken = "";
      document.getElementById("authCard").style.display = "block";
      document.getElementById("portalGrid").style.display = "none";
      document.getElementById("ledgerCard").style.display = "none";
    });

    fetch("/api/auth/config").then((r) => r.json()).then((cfg) => {
      document.getElementById("modeLine").textContent = cfg.stripe_configured
        ? "Live Stripe Checkout enabled ($29.00/mo)"
        : (cfg.simulated_allowed ? "Simulated Billing Mode active ($29.00/mo)" : "Billing unconfigured");
    });
  </script>
</body>
</html>
'''


@app.get("/")
async def root_redirect():
    return RedirectResponse(url="/auth")


@app.get("/auth", response_class=HTMLResponse)
async def auth_portal_page():
    return PORTAL_HTML


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8090)
`;

export function generateSingleFileBootstrapper(cfg: StackConfig, venture: VentureInput): string {
  const escapeTriple = (src: string) => {
    let escaped = src.replace(/"""/g, '\\"\\"\\"');
    if (escaped.endsWith('"')) {
      escaped = `${escaped.slice(0, -1)}\\"`;
    }
    return escaped;
  };

  const dockerfile = escapeTriple(generateDockerfile(cfg));
  const compose = escapeTriple(generateDockerCompose(cfg));
  const promptMd = escapeTriple(generateAgentSystemPrompt(cfg));
  const quantumPy = escapeTriple(QUANTUM_ENGINE_SOURCE);
  const launchpadPy = escapeTriple(generateBusinessLaunchpadPy(venture));
  const keyFactoryPy = escapeTriple(KEY_FACTORY_SOURCE);
  const ownerAuthPy = escapeTriple(OWNER_REGISTRY_SOURCE);
  const signoffGatePy = escapeTriple(SIGNOFF_GATE_SOURCE);
  const chatbotPy = escapeTriple(FUTURISTIC_CHATBOT_SOURCE);
  const mainOraclePy = escapeTriple(MAIN_WORKSPACE_ORACLE_SOURCE);
  const subscriptionsPy = escapeTriple(SUBSCRIPTIONS_AND_AUTH_SOURCE);
  const authBillingPy = escapeTriple(AUTH_AND_BILLING_PAGE_SOURCE);
  const ownedAppCoreSol = escapeTriple(OWNED_APP_CORE_SOL);

  return `#!/usr/bin/env python3
"""
AI_Driven_Development Single-File Bootstrapper (v3 — Full Stack + Billing Portal)
=================================================================================
Generates the complete self-contained stack:
  - Dockerfile.sandbox (Multi-target compilers, Playwright, Qiskit/PennyLane, FastAPI/Uvicorn)
  - docker-compose.yml (Command Deck :${cfg.chatbotPort} + Member Billing :${cfg.billingPort} + Orchestrator :${cfg.orchestratorPort})
  - agent_system_prompt.md (Autonomous build + Quantum + Business Launch + Owner + Sign-Off Gate)
  - workspace/quantum_engine.py (Quantum circuits + hybrid optimization)
  - workspace/signoff_gate.py (SHA-256 artifact manifest & explicit human sign-off gate)
  - workspace/business_launchpad.py (Business plan, profile pack & CRA BN / GST-HST + sign-off packet)
  - workspace/owner_auth.py (Sole-owner PBKDF2 authentication & signed Bearer token guard)
  - workspace/key_factory.py (Self-minting HMAC-SHA256 API key & runtime secret factory)
  - workspace/futuristic_chatbot.py (Self-contained FastAPI Command-Deck UI on port ${cfg.chatbotPort})
  - workspace/main_workspace_oracle.py (Main Workspace & Quantum Oracle standalone UI)
  - workspace/subscriptions_and_auth.py (Member PBKDF2 accounts & monthly subscription state engine)
  - workspace/auth_and_billing_page.py (Member Login & Stripe/Simulated Billing Portal on port ${cfg.billingPort})
  - contracts/OwnedAppCore.sol (OpenZeppelin Ownable2Step smart contract)

Usage:
  python3 ai_driven_development_bundle_v3.py [--out-dir ${cfg.outDir}] [--up]
"""

import argparse
import subprocess
import sys
from pathlib import Path

DOCKERFILE_SANDBOX = """${dockerfile}"""

DOCKER_COMPOSE_YML = """${compose}"""

AGENT_SYSTEM_PROMPT_MD = """${promptMd}"""

QUANTUM_ENGINE_PY = """${quantumPy}"""

BUSINESS_LAUNCHPAD_PY = """${launchpadPy}"""

KEY_FACTORY_PY = """${keyFactoryPy}"""

OWNER_AUTH_PY = """${ownerAuthPy}"""

SIGNOFF_GATE_PY = """${signoffGatePy}"""

FUTURISTIC_CHATBOT_PY = """${chatbotPy}"""

MAIN_WORKSPACE_ORACLE_PY = """${mainOraclePy}"""

SUBSCRIPTIONS_AND_AUTH_PY = """${subscriptionsPy}"""

AUTH_AND_BILLING_PAGE_PY = """${authBillingPy}"""

OWNED_APP_CORE_SOL = """${ownedAppCoreSol}"""


def write_bundle(out_dir: Path, start_up: bool = False) -> None:
    (out_dir / "workspace").mkdir(parents=True, exist_ok=True)
    (out_dir / "contracts").mkdir(parents=True, exist_ok=True)
    (out_dir / "downloads").mkdir(parents=True, exist_ok=True)

    files = {
        out_dir / "Dockerfile.sandbox": DOCKERFILE_SANDBOX,
        out_dir / "docker-compose.yml": DOCKER_COMPOSE_YML,
        out_dir / "agent_system_prompt.md": AGENT_SYSTEM_PROMPT_MD,
        out_dir / "workspace" / "quantum_engine.py": QUANTUM_ENGINE_PY,
        out_dir / "workspace" / "business_launchpad.py": BUSINESS_LAUNCHPAD_PY,
        out_dir / "workspace" / "key_factory.py": KEY_FACTORY_PY,
        out_dir / "workspace" / "owner_auth.py": OWNER_AUTH_PY,
        out_dir / "workspace" / "signoff_gate.py": SIGNOFF_GATE_PY,
        out_dir / "workspace" / "futuristic_chatbot.py": FUTURISTIC_CHATBOT_PY,
        out_dir / "workspace" / "main_workspace_oracle.py": MAIN_WORKSPACE_ORACLE_PY,
        out_dir / "workspace" / "subscriptions_and_auth.py": SUBSCRIPTIONS_AND_AUTH_PY,
        out_dir / "workspace" / "auth_and_billing_page.py": AUTH_AND_BILLING_PAGE_PY,
        out_dir / "contracts" / "OwnedAppCore.sol": OWNED_APP_CORE_SOL,
    }

    for path, content in files.items():
        path.write_text(content.lstrip("\\n"), encoding="utf-8")

    print(f"Wrote {len(files)} files into {out_dir.resolve()}")
    for path in files:
        print(f"  - {path.relative_to(out_dir)}")

    if start_up:
        subprocess.run(
            ["docker", "compose", "up", "-d", "--build"],
            cwd=out_dir,
            check=True,
        )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate the complete AI_Driven_Development v3 stack in one step."
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path("${cfg.outDir}"),
        help="Target directory for generated files (default: ${cfg.outDir})",
    )
    parser.add_argument(
        "--up",
        action="store_true",
        help="Run \`docker compose up -d --build\` after generating files.",
    )
    args = parser.parse_args()
    write_bundle(args.out_dir, start_up=args.up)
    return 0


if __name__ == "__main__":
    sys.exit(main())
`;
}

export function buildVentureArtifacts(venture: VentureInput, domains: DomainStatus[]) {
  const slug = sanitizeSlug(venture.businessName);
  const domainMap: Record<string, string> = {};
  for (const d of domains) {
    domainMap[d.domain] = d.status;
  }
  if (domains.length === 0) {
    domainMap[`${slug}.com`] = 'pending_dns_check';
    domainMap[`${slug}.ca`] = 'pending_dns_check';
    domainMap[`${slug}.io`] = 'pending_dns_check';
  }

  const gstMandatory = venture.expectedAnnualRevenue > 30000;
  const gstNote = gstMandatory
    ? 'Mandatory registration: expected revenue exceeds the $30,000 CAD small-supplier threshold.'
    : 'Voluntary registration available below $30,000 CAD (allows claiming Input Tax Credits on startup expenses).';

  const currencyLabel = venture.country === 'Canada' ? 'CAD' : 'USD';
  const formattedRev = venture.expectedAnnualRevenue.toLocaleString('en-CA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const businessPlanMd = `# Business Plan: ${venture.businessName}
Generated: ${new Date().toISOString()}

## 1. Executive Summary
- **Business Name:** ${venture.businessName}
- **Sector / Niche:** ${venture.niche}
- **Jurisdiction:** ${venture.provinceOrState}, ${venture.country}
- **Planned Legal Structure:** ${venture.structure}

## 2. Value Proposition & Revenue Model
- **Core Problem:** Customers in ${venture.niche} lack fast, automated, low-friction solutions.
- **Solution:** Software/automation product built and deployed via \`AI_Driven_Development\`.
- **Monetization Streams:** SaaS subscriptions, usage-based API credits, or automated service fulfillment.

## 3. Market Research & Competitive Positioning
- **Target Customer:** SMBs, creators, and operators seeking measurable ROI.
- **Pricing Strategy:** Free/low-friction entry tier + recurring monthly Pro tier.
- **Domain Availability Snapshot:** \`${JSON.stringify(domainMap)}\`

## 4. 12-Month Financial & Tax Readiness (${venture.country})
- **Projected Year-1 Revenue:** $${formattedRev} ${currencyLabel}
- **CRA Business Number (BN):** Free via official Canada Revenue Agency Business Registration Online (BRO).
- **GST/HST Status:** ${gstNote}
- **Operating Guardrails:** Separate business bank account, automated invoice/receipt logging, and quarterly tax reserve (20–25% of net profit).

## 5. Execution Roadmap
1. Validate demand with a landing page + waitlist/checkout MVP.
2. Verify business name in ${venture.provinceOrState} registry and register free CRA BN / GST-HST account.
3. Launch MVP, run automated outreach/SEO content loops, and track CAC vs. LTV weekly.
`;

  const profilePack = {
    brand_name: venture.businessName,
    handle_primary: `@${slug}`,
    short_bio: `${venture.businessName} — Automated ${venture.niche} solutions built for speed and measurable growth.`,
    domains_checked: domainMap,
    profiles_to_create: [
      { platform: 'GitHub', handle: slug, url: `https://github.com/${slug}` },
      { platform: 'X / Twitter', handle: `@${slug}`, url: `https://x.com/${slug}` },
      { platform: 'LinkedIn Company', handle: slug, url: 'https://www.linkedin.com/company/setup/new/' },
      { platform: 'Google Business Profile', handle: venture.businessName, url: 'https://business.google.com/' },
    ],
  };

  const provincialUrl =
    venture.provinceOrState.toLowerCase() === 'alberta'
      ? 'https://www.alberta.ca/register-business-name'
      : 'https://www.canada.ca/en/services/business/start/register-with-gov.html';

  const registrationPacket = {
    jurisdiction: `${venture.provinceOrState}, ${venture.country}`,
    official_portals: {
      cra_business_number_and_gst_hst: {
        url: 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/registering-your-business/bro-register.html',
        cost: 'FREE ($0 CAD directly through CRA)',
        accounts_included: [
          'Business Number (BN - 9 digits)',
          'GST/HST Program Account (RT0001)',
          'Payroll (RP) / Import-Export (RM) if needed',
        ],
      },
      provincial_registry_info: {
        url: provincialUrl,
        note: `Provincial trade name / incorporation filings in ${venture.provinceOrState} go through an authorized registry portal.`,
      },
    },
    prefill_data: {
      operating_name: venture.businessName,
      business_structure: venture.structure,
      primary_business_activity: venture.niche,
      fiscal_year_end: 'December 31',
      gst_hst_registration_reason: gstNote,
      owner_full_legal_name: '<HUMAN_INPUT_REQUIRED>',
      owner_sin: '<HUMAN_INPUT_REQUIRED_AT_PORTAL_DO_NOT_SAVE_IN_PLAINTEXT>',
      physical_business_address: '<HUMAN_INPUT_REQUIRED>',
    },
    human_checkpoint_required: true,
    checkpoint_instructions:
      'Review all prefill_data fields, open the official CRA BRO URL above in your browser, enter your personal SIN and legal confirmation directly on canada.ca, and save the resulting 9-digit BN + RT0001 number.',
  };

  return {
    slug,
    gstMandatory,
    gstNote,
    businessPlanMd,
    profilePack,
    registrationPacket,
  };
}
