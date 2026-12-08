2. Prerequisites
​Linux Server / Host (Ubuntu 22.04/24.04 or Debian recommended) with Docker and Docker Compose v2 (docker compose version)
​Python 3.11+ on the host to run the single-file bootstrapper
​Optional Local LLM (Zero API Cost): Ollama running on the host (http://localhost:11434) with a coding model pulled (e.g., ollama pull qwen2.5-coder:14b)
​Optional Stripe Account: Only required if enabling live monthly user subscriptions (STRIPE_SECRET_KEY, STRIPE_MONTHLY_PRICE_ID, STRIPE_WEBHOOK_SECRET)
​3. Quick Start Deployment (Docker Compose)
​Step 1: Unpack the Stack
​Run the bootstrapper script in your deployment directory:
2. Prerequisites
​Linux Server / Host (Ubuntu 22.04/24.04 or Debian recommended) with Docker and Docker Compose v2 (docker compose version)
​Python 3.11+ on the host to run the single-file bootstrapper
​Optional Local LLM (Zero API Cost): Ollama running on the host (http://localhost:11434) with a coding model pulled (e.g., ollama pull qwen2.5-coder:14b)
​Optional Stripe Account: Only required if enabling live monthly user subscriptions (STRIPE_SECRET_KEY, STRIPE_MONTHLY_PRICE_ID, STRIPE_WEBHOOK_SECRET)
​3. Quick Start Deployment (Docker Compose)
​Step 1: Unpack the Stack
​Run the bootstrapper script in your deployment directory:
python3 ai_driven_development_bundle_v3.py --out-dir ./AI_Driven_Development
cd AI_Driven_Development
(Copy main_workspace_oracle.py, subscriptions_and_auth.py, and auth_and_billing_page.py into ./AI_Driven_Development/workspace/ if you are also deploying the standalone Oracle or Member Billing portal.)
​Step 2: Configure .env
​Create a .env file inside ./AI_Driven_Development/.env before starting containers (never commit .env to Git):

# --- Model Endpoint (Defaults to local Ollama on host; zero external API key needed) ---
LLM_BASE_URL=[http://host.docker.internal:11434/v1](http://host.docker.internal:11434/v1)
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
Step 3: Build & Launch Containers
