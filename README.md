# AI_Driven_Development (A.I.D.D.)

> **Create Anything. No Barriers.** — A self-contained, autonomous software and venture creation engine featuring a voice-enabled Neural Command Deck, multi-target build sandbox, quantum-inspired optimization, sole-owner cryptographic controls, member subscription billing, and a mandatory review & explicit sign-off gate.

---

## 1. Architecture & Repository Layout

Once unpacked via `ai_driven_development_bundle_v3.py`, your deployment directory contains:

```text
AI_Driven_Development/
├── Dockerfile.sandbox               # Ubuntu 24.04 sandbox (Node 22, Rust, mingw-w64, Android SDK, Playwright, Qiskit/PennyLane, FastAPI)
├── docker-compose.yml               # Orchestrates builder-sandbox (:8080) and OpenHands agent (:3000)
├── agent_system_prompt.md           # Autonomous build, quantum, business-launchpad & sign-off instructions
├── downloads/                       # Cached SDKs, templates, and web-fetched assets
└── workspace/
    ├── futuristic_chatbot.py        # Neural Command Deck UI + voice link + telemetry + owner/sign-off controls (:8080)
    ├── main_workspace_oracle.py     # Main Workspace ("Create Anything. No Barriers.") + Quantum Oracle UI
    ├── quantum_engine.py            # Qiskit Aer Bell benchmark + quantum-inspired tunneling + L-BFGS-B optimizer
    ├── business_launchpad.py        # Business plan, profile pack & CRA BN / GST-HST registration packet builder
    ├── signoff_gate.py              # Tamper-evident SHA-256 manifest & explicit human sign-off gate
    ├── owner_auth.py                # Sole-owner PBKDF2-HMAC-SHA256 authentication & signed token guard
    ├── key_factory.py               # Self-minting internal API key (aidd_k1_...) & runtime secret factory
    ├── subscriptions_and_auth.py    # Member account store & monthly subscription state engine
    └── auth_and_billing_page.py     # Member login/logout & Stripe/simulated monthly subscription portal (:8090)
```

---

## 2. Prerequisites

* **Linux Server / Host** (Ubuntu 22.04/24.04 or Debian recommended) with **Docker** and **Docker Compose v2** (`docker compose version`)
* **Python 3.11+** on the host to run the single-file bootstrapper
* **Optional Local LLM (Zero API Cost):** [Ollama](https://ollama.com/) running on the host (`http://localhost:11434`) with a coding model pulled (e.g., `ollama pull qwen2.5-coder:14b`)
* **Optional Stripe Account:** Only required if enabling live monthly user subscriptions (`STRIPE_SECRET_KEY`, `STRIPE_MONTHLY_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`)

---

## 3. Quick Start Deployment (Docker Compose)

### Step 1: Unpack the Stack
Run the bootstrapper script in your deployment directory:

```bash
python3 ai_driven_development_bundle_v3.py --out-dir ./AI_Driven_Development
cd AI_Driven_Development
```

*(Copy `main_workspace_oracle.py`, `subscriptions_and_auth.py`, and `auth_and_billing_page.py` into `./AI_Driven_Development/workspace/` if you are also deploying the standalone Oracle or Member Billing portal.)*

### Step 2: Configure `.env`
Create a `.env` file inside `./AI_Driven_Development/.env` before starting containers (never commit `.env` to Git):

```env
# --- Model Endpoint (Defaults to local Ollama on host; zero external API key needed) ---
LLM_BASE_URL=http://host.docker.internal:11434/v1
LLM_API_KEY=ollama
LLM_MODEL=qwen2.5-coder:14b

# --- Sole-Owner Bootstrap Credentials (Optional; can also be claimed once in the UI) ---
APP_OWNER_EMAIL=you@yourdomain.com
APP_OWNER_PASSWORD=ChangeMeToAStrong16CharPassword!
APP_SESSION_SECRET=replace-with-random-64-char-hex-secret
AI_DEV_MASTER_KEY=replace-with-random-64-char-master-seed

# --- Member Login & Monthly Subscription Billing (Optional) ---
USER_AUTH_SECRET=replace-with-random-64-char-user-secret
APP_BASE_URL=http://localhost:8090
ALLOW_SIMULATED_BILLING=true
STRIPE_SECRET_KEY=
STRIPE_MONTHLY_PRICE_ID=
STRIPE_WEBHOOK_SECRET=
```

### Step 3: Build & Launch Containers

```bash
docker compose up -d --build
```

Verify both services are running:

```bash
docker compose ps
docker compose logs -f builder-sandbox
```

### Step 4: Open the Interfaces

| Service | Default URL | Purpose |
| :--- | :--- | :--- |
| **Neural Command Deck** | `http://<server-ip>:8080` | Holographic chat + voice console, owner login/claim, key minting, quantum benchmark, and deliverable sign-offs |
| **Autonomous Builder (OpenHands)** | `http://<server-ip>:3000` | Full autonomous multi-target coding agent & workspace orchestrator |
| **Member Login & Billing Portal** *(optional)* | `http://<server-ip>:8090/auth` | User registration, login/logout, and monthly subscription checkout |

---

## 4. First-Boot Setup & Operations

### Claim Sole Ownership
1. Open `http://<server-ip>:8080`.
2. If `APP_OWNER_EMAIL` was not set in `.env`, enter your email and a 12+ character password in **Sole-Owner Identity** and click **CLAIM SOLE OWNERSHIP**.
3. Once claimed, ownership is locked permanently to your account (`workspace/owner_state.json`), and only your signed owner session can mint API keys or sign off deliverables.

### Command Deck Slash Commands
* `/build-venture <Business Name> | <Niche>` — Generates `BUSINESS_PLAN.md`, `PROFILE_PACK.json`, `REGISTRATION_PACKET.json` (CRA Business Number & GST/HST prep), and initializes `PENDING_REVIEW`.
* `/quantum` — Runs a local Qiskit Aer 2-qubit Bell entanglement check and quantum-inspired hybrid optimization benchmark.
* `/mint-key <label>` — Mints a new internal API key (`aidd_k1_...`) and stores only its HMAC-SHA256 digest.
* `/signoffs` — Lists all projects awaiting or holding explicit human sign-off.

### Mandatory Business Review & Sign-Off Gate
Every completed business deliverable or application bundle generates `REVIEW_AND_SIGNOFF.md` and `SIGNOFF_RECORD.json` with SHA-256 checksums for every file and halts in `PENDING_REVIEW` before live launch or external submission.

Approve directly from the **Neural Command Deck** UI or via CLI:

```bash
docker exec -it ai_dev_sandbox python3 /workspace/signoff_gate.py approve   --project-dir /workspace/venture_novagridai   --approver "Your Full Legal Name"   --notes "Reviewed all deliverables and approved for release"

# Verify exit code 0 (APPROVED_FINAL) before any deployment script runs:
docker exec -it ai_dev_sandbox python3 /workspace/signoff_gate.py verify   --project-dir /workspace/venture_novagridai
```

---

## 5. Production Hardening Checklist

* **HTTPS Reverse Proxy:** Put Nginx, Caddy, or Traefik with TLS in front of ports `8080`, `3000`, and `8090` (required for browser `SpeechRecognition` voice input on non-localhost domains and `Secure` session cookies).
* **Firewall & Network Access:** Restrict port `3000` and `8080` to your VPN/IP allowlist, leaving only public member routes exposed if serving external subscribers.
* **Live Stripe Billing:** Set `ALLOW_SIMULATED_BILLING=false`, configure `STRIPE_SECRET_KEY`, `STRIPE_MONTHLY_PRICE_ID`, and point a Stripe webhook endpoint to `https://<your-domain>/api/webhooks/stripe` using `STRIPE_WEBHOOK_SECRET`.
* **Persistent Backups:** Back up `./workspace/owner_state.json`, `./workspace/keys_registry.json`, `./workspace/.master_seed`, and `./workspace/members_subscriptions.json` securely.
