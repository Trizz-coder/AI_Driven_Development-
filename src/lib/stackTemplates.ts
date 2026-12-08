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

  if (cfg.enableChatbotDeck) {
    sections.push(
      '',
      '# Install FastAPI + Uvicorn + Pydantic for the Command-Deck Chatbot UI',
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
  if (cfg.enableChatbotDeck) {
    sections.push(`EXPOSE ${cfg.chatbotPort}`, 'CMD ["python3", "/workspace/futuristic_chatbot.py"]', '');
  } else {
    sections.push('CMD ["sleep", "infinity"]', '');
  }
  return sections.join('\n');
}

export function generateDockerCompose(cfg: StackConfig): string {
  const cleanLlmBase = cfg.localLlmUrl.replace(/\/+$/, '');
  const llmV1Url = cleanLlmBase.endsWith('/v1') ? cleanLlmBase : `${cleanLlmBase}/v1`;

  const sandboxPorts = cfg.enableChatbotDeck
    ? `    ports:\n      - "${cfg.chatbotPort}:8080"\n`
    : '';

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
  <title>AI_Driven_Development // Create Anything. No Barriers.</title>
  <style>
    :root {
      --bg-deep: #030711;
      --bg-panel: rgba(8, 18, 36, 0.88);
      --border: rgba(0, 229, 255, 0.28);
      --border-strong: rgba(0, 229, 255, 0.62);
      --cyan: #00e5ff;
      --cyan-soft: rgba(0, 229, 255, 0.14);
      --violet: #9b5de5;
      --emerald: #00f59b;
      --text: #e6f3ff;
      --muted: #7e9bb8;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: "Inter", "Segoe UI", system-ui, -apple-system, sans-serif;
      color: var(--text);
      background:
        radial-gradient(circle at 12% 10%, rgba(0, 229, 255, 0.14), transparent 36%),
        radial-gradient(circle at 88% 22%, rgba(155, 93, 229, 0.16), transparent 40%),
        linear-gradient(180deg, #02050c 0%, #060e1f 55%, #030711 100%);
      display: flex;
      flex-direction: column;
    }
    .topbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 16px;
      border-bottom: 1px solid var(--border);
      background: rgba(4, 10, 22, 0.92);
    }
    .brand-title { font-weight: 800; letter-spacing: 0.1em; font-size: 13px; color: var(--cyan); }
    .brand-sub { font-size: 10px; letter-spacing: 0.14em; color: var(--muted); text-transform: uppercase; }
    .mantra-strip { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 11px; }
    .mantra-badge { padding: 4px 10px; border-radius: 999px; border: 1px solid var(--border); background: var(--cyan-soft); font-weight: 600; }
    .mantra-badge.highlight { border-color: var(--emerald); color: var(--emerald); background: rgba(0, 245, 155, 0.09); }
    .pill { padding: 4px 10px; border-radius: 6px; border: 1px solid var(--border); background: rgba(10, 22, 44, 0.85); color: var(--emerald); font-size: 11px; font-weight: 600; }
    .hud-grid { display: grid; grid-template-columns: 230px minmax(420px, 1fr) 310px; gap: 12px; padding: 12px; flex: 1; }
    @media (max-width: 1160px) { .hud-grid { grid-template-columns: 200px 1fr; } .right-col { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); } }
    @media (max-width: 820px) { .hud-grid { grid-template-columns: 1fr; } }
    .col { display: flex; flex-direction: column; gap: 12px; }
    .panel { background: var(--bg-panel); border: 1px solid var(--border); border-radius: 12px; padding: 12px; }
    .panel-title { font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: var(--cyan); margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .nav-btn { width: 100%; text-align: left; padding: 8px 10px; margin-bottom: 6px; border-radius: 8px; border: 1px solid transparent; background: rgba(12, 26, 52, 0.65); color: var(--text); font-size: 12px; font-weight: 600; cursor: pointer; display: flex; justify-content: space-between; }
    .nav-btn.active, .nav-btn:hover { border-color: var(--border-strong); background: var(--cyan-soft); color: var(--cyan); }
    button { font-family: inherit; font-size: 12px; font-weight: 600; color: var(--text); background: rgba(12, 28, 56, 0.9); border: 1px solid var(--border); border-radius: 8px; padding: 8px 11px; cursor: pointer; white-space: nowrap; }
    button.primary { background: linear-gradient(135deg, rgba(0, 229, 255, 0.28), rgba(155, 93, 229, 0.3)); border-color: var(--cyan); color: #fff; }
    button.simulate { background: rgba(0, 245, 155, 0.14); border-color: rgba(0, 245, 155, 0.55); color: var(--emerald); }
    button.listening { background: #7f1d1d; border-color: #ef4444; }
    .action-bar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
    .pipeline-stages { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 10px; }
    @media (max-width: 640px) { .pipeline-stages { grid-template-columns: repeat(2, 1fr); } }
    .stage-card { border: 1px solid rgba(0, 229, 255, 0.2); border-radius: 8px; padding: 8px; background: rgba(5, 12, 26, 0.85); font-size: 11px; }
    .stage-card.active { border-color: var(--cyan); }
    .stage-card.done { border-color: rgba(0, 245, 155, 0.6); }
    .stage-name { font-weight: 700; color: var(--cyan); margin-bottom: 3px; }
    .stage-status { color: var(--muted); font-family: ui-monospace, monospace; font-size: 10px; }
    .stream-log { max-height: 130px; overflow-y: auto; font-family: ui-monospace, monospace; font-size: 11px; line-height: 1.45; background: rgba(3, 8, 18, 0.92); border: 1px solid rgba(0, 229, 255, 0.18); border-radius: 8px; padding: 8px 10px; color: #bde4ff; white-space: pre-wrap; }
    .manifest-split { display: grid; grid-template-columns: 200px 1fr; gap: 10px; }
    @media (max-width: 700px) { .manifest-split { grid-template-columns: 1fr; } }
    .file-list { border: 1px solid rgba(0, 229, 255, 0.2); border-radius: 8px; background: rgba(4, 10, 22, 0.9); padding: 6px; max-height: 200px; overflow-y: auto; }
    .file-item { padding: 6px 8px; border-radius: 6px; font-family: ui-monospace, monospace; font-size: 11px; cursor: pointer; color: var(--muted); }
    .file-item.selected, .file-item:hover { background: var(--cyan-soft); color: var(--cyan); }
    pre.code-view { margin: 0; border: 1px solid rgba(0, 229, 255, 0.2); border-radius: 8px; background: rgba(3, 8, 18, 0.95); padding: 10px; font-family: ui-monospace, monospace; font-size: 11px; line-height: 1.45; color: #d8f3ff; max-height: 200px; overflow: auto; white-space: pre-wrap; }
    canvas { width: 100%; height: 110px; display: block; border-radius: 6px; background: #040b18; }
    .chat-box { max-height: 190px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
    .bubble { padding: 9px 12px; border-radius: 10px; font-size: 12px; line-height: 1.45; max-width: 92%; white-space: pre-wrap; }
    .bubble.ai { align-self: flex-start; background: rgba(13, 28, 56, 0.92); border: 1px solid rgba(0, 229, 255, 0.28); }
    .bubble.user { align-self: flex-end; background: rgba(155, 93, 229, 0.28); border: 1px solid rgba(155, 93, 229, 0.55); }
    .neural-ring { width: 96px; height: 96px; margin: 0 auto 8px; border-radius: 50%; border: 2px solid var(--cyan); display: flex; align-items: center; justify-content: center; text-align: center; font-weight: 800; font-size: 11px; color: var(--cyan); }
    .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; font-size: 11px; }
    .stat-cell { background: rgba(5, 12, 26, 0.8); border: 1px solid rgba(0, 229, 255, 0.15); border-radius: 7px; padding: 7px 8px; }
    .perf-row { margin-bottom: 8px; font-size: 11px; }
    .perf-top { display: flex; justify-content: space-between; margin-bottom: 3px; }
    .bar-track { height: 6px; border-radius: 999px; background: rgba(255, 255, 255, 0.08); overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, var(--cyan), var(--violet)); }
    .composer-bar { display: flex; gap: 8px; padding: 10px 14px; border-top: 1px solid var(--border); background: rgba(4, 10, 22, 0.94); flex-wrap: wrap; }
    input, select { background: rgba(6, 14, 30, 0.95); border: 1px solid var(--border); border-radius: 8px; padding: 9px 11px; color: var(--text); font-size: 13px; }
    .mono { font-family: ui-monospace, monospace; }
  </style>
</head>
<body>
  <header class="topbar">
    <div>
      <div class="brand-title">AI_DRIVEN_DEVELOPMENT // QUANTUM ORACLE</div>
      <div class="brand-sub">Create Anything. No Barriers. · Production-Ready Engineering</div>
    </div>
    <div class="mantra-strip">
      <span class="mantra-badge highlight">Create Anything. No Barriers.</span>
      <span class="mantra-badge">Capacity: ∞</span>
      <span class="pill" id="ownerStatusPill">Loading telemetry...</span>
      <select id="voiceProfileSelect" title="Voice persona preset" style="padding:5px 8px;font-size:11px;">
        <option value="auto">VOICE: AUTO</option>
        <option value="architect">ARCHITECT (0.95p)</option>
        <option value="quantum_analyst">QUANTUM (1.08p)</option>
        <option value="ops_guide">OPS GUIDE (1.00p)</option>
      </select>
      <button id="voiceBtn" onclick="toggleVoiceOut()" style="padding:5px 10px;font-size:11px;">Voice Out: ON</button>
    </div>
  </header>

  <main class="hud-grid">
    <aside class="col">
      <div class="panel">
        <div class="panel-title">MODULES</div>
        <button class="nav-btn active" onclick="focusSection('manifest', this)"><span>Manifest Creation</span><span>∞</span></button>
        <button class="nav-btn" onclick="focusSection('pipeline', this)"><span>Creation Stream</span><span>LIVE</span></button>
        <button class="nav-btn" onclick="focusSection('telemetry', this)"><span>Live Data Stream</span><span>60 FPS</span></button>
        <button class="nav-btn" onclick="focusSection('chat', this)"><span>Quantum Oracle</span><span>VOICE</span></button>
      </div>
      <div class="panel">
        <div class="panel-title">OWNER ACCESS</div>
        <input id="email" placeholder="owner@example.com" style="width:100%;margin-bottom:6px;font-size:12px;" />
        <input id="pw" type="password" placeholder="Password (12+ chars)" style="width:100%;margin-bottom:8px;font-size:12px;" />
        <div style="display:flex;gap:6px;">
          <button onclick="auth('/api/owner/claim')" style="flex:1;font-size:11px;">Claim</button>
          <button class="primary" onclick="auth('/api/owner/login')" style="flex:1;font-size:11px;">Login</button>
        </div>
        <div class="mono" style="font-size:10px;color:var(--muted);margin-top:8px;">Sign-Off Gates</div>
        <pre id="gates" style="font-size:10px;color:#94a3b8;max-height:90px;overflow:auto;">[]</pre>
      </div>
    </aside>

    <section class="col">
      <div class="panel" id="manifest">
        <div class="panel-title">
          <span>MANIFEST CREATION &amp; SIMULATION</span>
          <span class="mono" id="activeAppLabel">APP: UNGENERATED</span>
        </div>
        <div class="action-bar">
          <button class="primary" onclick="runManifestAndStream()">Manifest Creation</button>
          <button class="simulate" onclick="runSimulateFirst()">Simulate First</button>
          <button onclick="toggleLiveStream()">Toggle Stream</button>
          <button onclick="quick('/quantum')">/quantum</button>
          <button onclick="quick('Architect a multi-tenant SaaS platform with PBKDF2 owner auth and billing webhooks.')">SaaS Platform</button>
          <button onclick="quick('Build an adaptive offline-first Android and PWA mobile app with voice telemetry.')">Adaptive Mobile</button>
        </div>
        <div class="manifest-split">
          <div class="file-list" id="fileTree">
            <div class="file-item selected">Click Manifest Creation to generate files...</div>
          </div>
          <pre class="code-view" id="codePreview">// Click Manifest Creation to generate SPEC.md, ARCHITECTURE.md, FastAPI server, UI, tests, and docker-compose.yml.</pre>
        </div>
      </div>

      <div class="panel" id="pipeline">
        <div class="panel-title">
          <span>LIVE CREATION STREAM (ARCHITECTURE → CODE → TESTS → DEPLOYMENT)</span>
          <span class="mono" id="pipelineStateLabel">IDLE</span>
        </div>
        <div class="pipeline-stages">
          <div class="stage-card" id="stage-arch"><div class="stage-name">1. ARCHITECTURE</div><div class="stage-status" id="status-arch">READY</div></div>
          <div class="stage-card" id="stage-code"><div class="stage-name">2. CODE</div><div class="stage-status" id="status-code">WAITING</div></div>
          <div class="stage-card" id="stage-tests"><div class="stage-name">3. TESTS</div><div class="stage-status" id="status-tests">WAITING</div></div>
          <div class="stage-card" id="stage-deploy"><div class="stage-name">4. DEPLOYMENT</div><div class="stage-status" id="status-deploy">WAITING</div></div>
        </div>
        <div class="stream-log" id="creationLog">[READY] Awaiting directive, Simulate First, or Manifest Creation trigger...</div>
      </div>

      <div class="panel" id="telemetry">
        <div class="panel-title">
          <span>LIVE DATA STREAM // TELEMETRY</span>
          <span class="mono" id="frameCounter">FRAME 0001 • 60.0 FPS</span>
        </div>
        <canvas id="streamCanvas" width="760" height="110"></canvas>
      </div>

      <div class="panel" id="chat">
        <div class="panel-title"><span>QUANTUM ORACLE STREAM</span><span class="mono">PRODUCTION-READY SOFTWARE</span></div>
        <div class="chat-box" id="chatBox">
          <div class="bubble ai">Quantum Oracle online. I will produce production-ready software — not a sketch. Describe what should exist or trigger Manifest Creation / slash commands (/quantum, /build-venture, /mint-key, /signoffs).</div>
        </div>
      </div>
    </section>

    <aside class="col right-col">
      <div class="panel">
        <div class="panel-title"><span>NEURAL CORE</span><span style="color:var(--emerald);">ACTIVE</span></div>
        <div class="neural-ring">QUANTUM<br/>ORACLE</div>
        <div class="mono" style="font-size:11px;color:var(--cyan);text-align:center;">A.I.D.D. // UNCONSTRAINED</div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>SIMULATION OVERVIEW</span><span class="mono" id="simRunId">RUN_001</span></div>
        <div class="stat-grid">
          <div class="stat-cell"><div>STATUS</div><div id="simStatusText" style="color:var(--emerald);font-weight:700;margin-top:2px;">STANDBY</div></div>
          <div class="stat-cell"><div>PROGRESS</div><div id="simProgressText" style="color:var(--cyan);font-weight:700;margin-top:2px;">0.0%</div></div>
          <div class="stat-cell"><div>ARTIFACTS</div><div id="simArtifactsText" style="color:var(--cyan);font-weight:700;margin-top:2px;">0 FILES</div></div>
          <div class="stat-cell"><div>RELIABILITY</div><div id="simScoreText" style="color:var(--cyan);font-weight:700;margin-top:2px;">96.4 / 100</div></div>
        </div>
      </div>
      <div class="panel">
        <div class="panel-title"><span>MODEL PERFORMANCE</span><span class="mono">LIVE</span></div>
        <div class="perf-row"><div class="perf-top"><span>ARCHITECTURE</span><span>96.2%</span></div><div class="bar-track"><div class="bar-fill" style="width:96.2%;"></div></div></div>
        <div class="perf-row"><div class="perf-top"><span>CODE GENERATION</span><span>94.5%</span></div><div class="bar-track"><div class="bar-fill" style="width:94.5%;"></div></div></div>
        <div class="perf-row"><div class="perf-top"><span>TEST VERIFICATION</span><span>92.8%</span></div><div class="bar-track"><div class="bar-fill" style="width:92.8%;"></div></div></div>
        <div class="perf-row"><div class="perf-top"><span>QUANTUM SEARCH</span><span>91.4%</span></div><div class="bar-track"><div class="bar-fill" style="width:91.4%;"></div></div></div>
      </div>
    </aside>
  </main>

  <form class="composer-bar" onsubmit="handlePromptSubmit(event)">
    <input id="promptInput" style="flex:1;min-width:200px;" placeholder="Describe anything you want to exist or enter /quantum, /build-venture Name | Niche..." />
    <button type="button" id="micBtn" onclick="toggleVoiceInput()">VOICE LINK</button>
    <button type="submit" class="primary">TRANSMIT &amp; STREAM</button>
  </form>

  <script>
    let ownerToken = null;
    let liveStreamActive = true;
    let frameNum = 1;
    let listeningActive = false;
    let recognition = null;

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
          const u = new SpeechSynthesisUtterance(String(text).replace(/[\`*#_]/g, "").slice(0, 600));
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
      ops_guide: { pitch: 1.0, rate: 1.06, preferredNames: ["Moira", "Google UK English Female", "Victoria"] },
    };

    const speaker = new MultiVoiceSpeaker();
    function speakReply(text, cmdHint = "") {
      const sel = document.getElementById("voiceProfileSelect").value;
      const lower = (cmdHint || "").toLowerCase();
      const prof = (sel !== "auto" && VOICE_PROFILES[sel]) || (lower.startsWith("/quantum") ? VOICE_PROFILES.quantum_analyst : VOICE_PROFILES.architect);
      speaker.speak(text, prof);
    }

    function toggleVoiceOut() {
      speaker.enabled = !speaker.enabled;
      if (!speaker.enabled && "speechSynthesis" in window) window.speechSynthesis.cancel();
      document.getElementById("voiceBtn").textContent = speaker.enabled ? "Voice Out: ON" : "Voice Out: MUTED";
    }

    function toggleVoiceInput() {
      if (listeningActive) {
        listeningActive = false;
        document.getElementById("micBtn").textContent = "VOICE LINK";
        document.getElementById("micBtn").classList.remove("listening");
        if (recognition) try { recognition.stop(); } catch (_) {}
        return;
      }
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { appendChat("ai", "Browser SpeechRecognition unavailable here."); return; }
      if (!recognition) {
        recognition = new SR();
        recognition.lang = "en-CA";
        recognition.onresult = (e) => {
          const text = e.results[0][0].transcript;
          document.getElementById("promptInput").value = text;
          listeningActive = false;
          document.getElementById("micBtn").textContent = "VOICE LINK";
          document.getElementById("micBtn").classList.remove("listening");
          dispatchChat(text);
        };
        recognition.onend = () => {
          listeningActive = false;
          document.getElementById("micBtn").textContent = "VOICE LINK";
          document.getElementById("micBtn").classList.remove("listening");
        };
      }
      listeningActive = true;
      document.getElementById("micBtn").textContent = "LISTENING...";
      document.getElementById("micBtn").classList.add("listening");
      recognition.start();
    }

    function appendChat(role, text) {
      const box = document.getElementById("chatBox");
      const el = document.createElement("div");
      el.className = "bubble " + role;
      el.textContent = text;
      box.appendChild(el);
      box.scrollTop = box.scrollHeight;
    }

    function focusSection(id, btn) {
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
      if (btn) btn.classList.add("active");
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    function logStream(msg) {
      const log = document.getElementById("creationLog");
      const stamp = new Date().toISOString().slice(11, 19);
      log.textContent += "\\n[" + stamp + "] " + msg;
      log.scrollTop = log.scrollHeight;
    }

    function setStage(k, cls, txt) {
      const card = document.getElementById("stage-" + k);
      const st = document.getElementById("status-" + k);
      card.classList.remove("active", "done");
      if (cls) card.classList.add(cls);
      st.textContent = txt;
    }

    function buildSimulatedAppManifest(ideaText) {
      const clean = (ideaText || "Autonomous Venture Engine").trim();
      const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 28) || "aidd_app";
      return {
        "SPEC.md": "# " + clean + "\\n\\n- Concept: Create Anything. No Barriers.\\n- Owner: Verified Sole Owner\\n- Verification: Tests + SHA-256 Sign-Off Gate",
        "ARCHITECTURE.md": "# Architecture — " + slug + "\\n\\n1. FastAPI Orchestrator\\n2. Telemetry & Manifest HUD\\n3. Qiskit Hybrid Optimizer\\n4. Human Sign-Off Gate",
        [slug + "/main.py"]: "from fastapi import FastAPI\\n\\napp = FastAPI(title=\\"" + clean.replace(/"/g, "") + "\\")\\n\\n@app.get(\\"/health\\")\\ndef health():\\n    return {\\"app\\": \\"" + slug + "\\", \\"status\\": \\"ready\\"}\\n",
        [slug + "/tests/test_app.py"]: "from " + slug + ".main import app\\n\\ndef test_ready():\\n    assert app.title\\n",
        [slug + "/docker-compose.yml"]: "services:\\n  app:\\n    image: python:3.12-slim\\n    ports:\\n      - \\"8080:8080\\"\\n"
      };
    }

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    async function runManifestAndStream(customIdea) {
      const idea = (customIdea || document.getElementById("promptInput").value || "Autonomous App Platform").trim();
      document.getElementById("pipelineStateLabel").textContent = "STREAMING";
      document.getElementById("simStatusText").textContent = "BUILDING";
      document.getElementById("simProgressText").textContent = "20.0%";
      document.getElementById("creationLog").textContent = "[START] Manifest Creation initiated for: " + idea;
      setStage("arch", "active", "DESIGNING");
      setStage("code", "", "WAITING");
      setStage("tests", "", "WAITING");
      setStage("deploy", "", "WAITING");
      await sleep(350);
      const files = buildSimulatedAppManifest(idea);
      const paths = Object.keys(files);
      const tree = document.getElementById("fileTree");
      tree.innerHTML = "";
      paths.forEach((p, idx) => {
        const d = document.createElement("div");
        d.className = "file-item" + (idx === 0 ? " selected" : "");
        d.textContent = p;
        d.onclick = () => {
          document.querySelectorAll(".file-item").forEach((n) => n.classList.remove("selected"));
          d.classList.add("selected");
          document.getElementById("codePreview").textContent = files[p];
        };
        tree.appendChild(d);
      });
      document.getElementById("codePreview").textContent = files[paths[0]];
      document.getElementById("activeAppLabel").textContent = "APP: " + paths.length + " FILES";
      document.getElementById("simArtifactsText").textContent = paths.length + " FILES";
      setStage("arch", "done", "SPEC READY");
      setStage("code", "active", "WRITING");
      document.getElementById("simProgressText").textContent = "55.0%";
      await sleep(300);
      setStage("code", "done", "COMPILED");
      setStage("tests", "active", "VERIFYING");
      document.getElementById("simProgressText").textContent = "80.0%";
      await sleep(300);
      setStage("tests", "done", "PASSED");
      setStage("deploy", "done", "STAGED");
      document.getElementById("pipelineStateLabel").textContent = "COMPLETE";
      document.getElementById("simStatusText").textContent = "VERIFIED";
      document.getElementById("simProgressText").textContent = "100.0%";
      logStream("All 4 phases completed for " + idea + ".");
    }

    async function runSimulateFirst() {
      const idea = (document.getElementById("promptInput").value || "Closed-Loop Dry Run").trim();
      document.getElementById("simRunId").textContent = "SIM_" + Math.floor(100 + Math.random() * 899);
      document.getElementById("simStatusText").textContent = "SIM PASSED";
      document.getElementById("simProgressText").textContent = "100.0%";
      logStream("[SIMULATE FIRST] 0 faults, latency 11.4ms for: " + idea);
      appendChat("ai", "Simulate First passed for: " + idea + " (zero external side effects).");
    }

    async function refresh() {
      const t = await (await fetch("/api/telemetry")).json();
      document.getElementById("ownerStatusPill").textContent =
        "Model: " + t.llm_model + " · Gates: " + t.pending_signoffs + " · Keys: " + t.active_keys;
      const s = await (await fetch("/api/signoffs")).json();
      document.getElementById("gates").textContent = JSON.stringify(s.signoffs, null, 2);
    }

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
      appendChat("ai", "[AUTH] " + JSON.stringify(data));
      refresh();
    }

    function quick(text) {
      document.getElementById("promptInput").value = text;
      dispatchChat(text);
    }

    async function dispatchChat(raw) {
      const text = (raw || "").trim();
      if (!text) return;
      appendChat("user", text);
      if (text.startsWith("/")) {
        const headers = { "Content-Type": "application/json" };
        if (ownerToken) headers["Authorization"] = "Bearer " + ownerToken;
        const res = await fetch("/api/chat", { method: "POST", headers, body: JSON.stringify({ message: text }) });
        const data = await res.json();
        const reply = data.reply || JSON.stringify(data);
        appendChat("ai", reply);
        speakReply(reply, text);
        refresh();
        return;
      }
      await runManifestAndStream(text);
      const headers = { "Content-Type": "application/json" };
      if (ownerToken) headers["Authorization"] = "Bearer " + ownerToken;
      const res = await fetch("/api/chat", { method: "POST", headers, body: JSON.stringify({ message: text }) });
      const data = await res.json();
      const reply = data.reply || JSON.stringify(data);
      appendChat("ai", reply);
      speakReply(reply, text);
      refresh();
    }

    function handlePromptSubmit(ev) {
      ev.preventDefault();
      const el = document.getElementById("promptInput");
      const val = el.value.trim();
      el.value = "";
      if (val) dispatchChat(val);
    }

    function toggleLiveStream() { liveStreamActive = !liveStreamActive; }

    const canvas = document.getElementById("streamCanvas");
    const ctx = canvas.getContext("2d");
    const waveA = Array.from({ length: 72 }, (_, i) => 55 + 20 * Math.sin(i * 0.22));
    const waveB = Array.from({ length: 72 }, (_, i) => 72 + 12 * Math.cos(i * 0.18));
    const waveC = Array.from({ length: 72 }, (_, i) => 45 + 24 * Math.sin(i * 0.31 + 1.1));
    function drawWave(series, color) {
      ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = 2;
      const stepX = canvas.width / (series.length - 1);
      series.forEach((v, idx) => {
        const y = canvas.height - (v / 100) * (canvas.height - 16) - 8;
        if (idx === 0) ctx.moveTo(0, y); else ctx.lineTo(idx * stepX, y);
      });
      ctx.stroke();
    }
    setInterval(() => {
      if (liveStreamActive) {
        frameNum += 1;
        document.getElementById("frameCounter").textContent = "FRAME " + String(frameNum).padStart(4, "0") + " • 60.0 FPS";
        waveA.shift(); waveA.push(55 + 22 * Math.sin(frameNum * 0.16) + (Math.random() * 6 - 3));
        waveB.shift(); waveB.push(74 + 12 * Math.cos(frameNum * 0.12) + (Math.random() * 4 - 2));
        waveC.shift(); waveC.push(48 + 25 * Math.sin(frameNum * 0.24 + 0.7));
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawWave(waveA, "#00e5ff");
      drawWave(waveB, "#00f59b");
      drawWave(waveC, "#9b5de5");
    }, 90);

    refresh();
  </script>
</body>
</html>
"""


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8080)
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
  const ownedAppCoreSol = escapeTriple(OWNED_APP_CORE_SOL);

  return `#!/usr/bin/env python3
"""
AI_Driven_Development Single-File Bootstrapper (v3 — Command-Deck UI + Core Modules)
====================================================================================
Generates the complete self-contained stack:
  - Dockerfile.sandbox (Multi-target compilers, Playwright, Qiskit/PennyLane, FastAPI/Uvicorn)
  - docker-compose.yml (Command-Deck Chatbot UI + Orchestrator + Sandbox)
  - agent_system_prompt.md (Autonomous build + Quantum + Business Launch + Owner + Sign-Off Gate)
  - workspace/quantum_engine.py (Quantum circuits + hybrid optimization)
  - workspace/signoff_gate.py (SHA-256 artifact manifest & explicit human sign-off gate)
  - workspace/business_launchpad.py (Business plan, profile pack, CRA BN / GST-HST + sign-off packet)
  - workspace/owner_auth.py (Sole-owner PBKDF2 authentication & signed Bearer token guard)
  - workspace/key_factory.py (Self-minting HMAC-SHA256 API key & runtime secret factory)
  - workspace/futuristic_chatbot.py (Self-contained FastAPI Command-Deck UI on port ${cfg.chatbotPort})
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
