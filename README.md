# ClaimGraft

ClaimGraft is a hackathon demo for cashless health-insurance claim review. It applies deterministic IRDAI-oriented rules to sample hospital bills and presents the result in a React claims desk.

This is a local demo, not a production-ready insurance or claims system. Policy and claim data are held in memory and reset when the Node service restarts. The Gateway ports are bound to localhost for development.

## Architecture

- **React → Node Graft:** The dashboard reads the claims and policy snapshot through the generated `PolicyRuleCore` Graft.
- **React → Python Graft:** The single-claim action calls `ClinicalAdjudicatorAI.adjudicateClaim(claimId)` through the generated Python-service Graft.
- **Python → Node Graft:** The Python service uses `NodeGraftBridge` to retrieve a claim with `getClaimForAudit`, then save the adjudication with `recordAdjudication`. The Python Graft sends a server-side invocation token in a Graftcode request header; Node checks it before any mutation.

These application calls use Graftcode. The React app does not use a handwritten REST client.

## Supported functionality

In **live mode**, the frontend supports:

- Reading the Node policy and claims snapshot.
- Selecting a seeded claim and adjudicating it through the Python Graft, which reads and saves through the Node Graft.
- Returning an existing adjudication on repeat requests rather than adding another audit entry.

New Bill and Reset Queue are hidden in live mode because they require unauthenticated Node mutations. Batch adjudication and Gemini/MCP Co-Pilot commands are also unavailable in live mode and rejected by the public Python Graft when deployed to Render. Demo mode retains its local simulator controls.

The Python adjudication code has a deterministic calculation path that works without a Gemini API key. The Gemini SDK is declared in the Python requirements, but a key is optional; do not treat Gemini-generated summaries or Co-Pilot behavior as part of the verified live frontend workflow.

## Prerequisites (Windows)

- Docker Desktop, running with Linux containers enabled.
- Node.js 24 and npm. Verify in PowerShell:

```powershell
node --version
npm --version
```

The backend runs in Docker. You do not need a separate host Python installation for the React-to-Python-to-Node claim flow.

## Configure and start the backend

From the project root, create the Docker Compose environment file only if it does not already exist:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Open `.env` and set `GC_PROJECT_KEY` to a real key from the Graftcode portal. Keep this file local and never commit it. The ignore rules help prevent accidental additions, but verify Git status and history before making a repository public. `GEMINI_API_KEY` is optional and is not required for deterministic adjudication.

Generate an ephemeral server-to-server token in the same PowerShell window. It is not written to `.env` or printed:

```powershell
$tokenBytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($tokenBytes)
$env:NODE_CALL_TOKEN = [Convert]::ToBase64String($tokenBytes)
$rng.Dispose()
```

Start the two backend services in that same window:

```powershell
docker compose up -d --build
docker compose ps
```

Keep the PowerShell window and its environment variable available while using the local live workflow. Clear it when finished with `Remove-Item Env:NODE_CALL_TOKEN`.

The local development ports are:

| Service | Graft WebSocket | Vision |
|---|---:|---:|
| Node Policy Core | `ws://localhost:8080/ws` | `http://localhost:8082/GV` |
| Python Clinical Adjudicator | `ws://localhost:8081/ws` | `http://localhost:8083/GV` |

The Python service reaches Node over the Compose network at `ws://node-policy-core:80/ws`.

## Configure and start the frontend

In the project root, create the frontend environment file only if it does not already exist:

```powershell
if (-not (Test-Path frontend\.env)) { Copy-Item frontend\.env.example frontend\.env }
```

The example selects live mode and contains only local WebSocket addresses; it has no credentials. To use the local simulator instead, change `VITE_GRAFT_MODE` in `frontend\.env` to `demo`.

In a separate PowerShell window:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open the URL Vite prints (normally `http://localhost:5173`). The live Graft hosts can be overridden with `VITE_NODE_GRAFT_HOST` and `VITE_PYTHON_GRAFT_HOST` in `frontend\.env`.

Select one seeded pending claim and use its adjudication action to run the supported live path. The app displays the returned pre-authorization result and refreshes the Node snapshot. Live mode does not expose Reset Queue or New Bill.

## Deploy on Render with Docker and a Blueprint

The root `render.yaml` defines exactly three Free Render services:

1. **Node PolicyRuleCore** — Free Docker Web Service using `node-policy-core/Dockerfile`, in Oregon.
2. **Python ClinicalAdjudicatorAI** — Free Docker Web Service using `python-clinical-ai/Dockerfile`, in Oregon.
3. **React claims desk** — Free Static Site built from `frontend` with `npm ci && npm run build`, published from `frontend/dist`.

Render terminates TLS and supports WebSocket upgrades. After Render assigns the two backend hostnames, configure:

- Browser → Node: `wss://<NODE_HOSTNAME>/ws`
- Browser → Python: `wss://<PYTHON_HOSTNAME>/ws`
- Python → Node: `wss://<NODE_HOSTNAME>/ws`

Free Render Web Services cannot receive private-network traffic. Therefore the Python service calls Node over its public WSS endpoint. The Blueprint passes the Node service's `RENDER_EXTERNAL_HOSTNAME` to Python; `NodeGraftBridge` turns a bare hostname into `wss://<hostname>/ws`, while preserving explicit `ws://` and `wss://` values. Local Compose continues using `ws://node-policy-core:80/ws`. Each Gateway binds to Render's `PORT`; Vision is disabled on Render with `GG_GV=0`, so no separate Vision port is exposed. Local Compose retains its existing ports and Vision behavior.

### Render Dashboard configuration

1. Connect the repository to Render and create a Blueprint from `render.yaml`. Keep both backend services in Oregon.
2. Enter a real `GC_PROJECT_KEY` as a secret for **each** backend service. Do not put project keys in the Blueprint or repository.
3. The Blueprint creates a shared environment group with `NODE_CALL_TOKEN` generated by Render and attaches it to both backend services. Do not copy the token into frontend configuration or logs.
4. The Python service also receives `CLAIMGRAFT_RENDER_MODE=live` and the Node hostname reference from the Blueprint.
5. In the frontend Static Site's Dashboard settings, set `VITE_GRAFT_MODE=live`, `VITE_NODE_GRAFT_HOST=wss://<NODE_HOSTNAME>/ws`, and `VITE_PYTHON_GRAFT_HOST=wss://<PYTHON_HOSTNAME>/ws`. These public URLs are `sync: false` because Render assigns the hostnames. Rebuild/redeploy the Static Site after setting them.
6. No Gemini key is required for deterministic single-claim adjudication. Gemini remains optional and is not part of the supported Render live frontend.

Before any Node mutation, PolicyRuleCore reads the Graftcode request context and compares the `x-node-call-token` header with `NODE_CALL_TOKEN` using a timing-safe digest comparison. The Python Node Graft attaches that header server-side. The token is not a public method argument, is not included in browser code or `VITE_*` values, and missing or invalid values fail closed. Browser calls can read the demo snapshot and invoke the supported Python adjudication flow, but cannot directly mutate Node state.

### Free-tier limitations

- The public deployment is for synthetic demo claims only. Never submit real patient, insurance, or other sensitive data.
- Free Web Services can spin down while idle, causing cold starts and delayed or interrupted WebSocket calls.
- Node claims, policies, and audit entries are in memory. Restarts and free-service lifecycle events can lose or reseed demo state; there is no persistent database or disk.
- Free plans have resource, usage, and availability limits. Batch adjudication, live Co-Pilot commands, New Bill, and Reset Queue are unavailable in Render live mode.
- This configuration has not been deployed or tested on Render and is not production-ready.

## Development and security notes

- The root `.env.example` is for Docker Compose. Frontend `VITE_*` settings belong in `frontend\.env`, because Vite loads environment files from the frontend project directory.
- Compose publishes the development Gateway and Vision ports on `127.0.0.1`; do not change these bindings when running an unauthenticated local demo on a shared network.
- The local Compose invocation token is generated in the PowerShell process and passed to the Node and Python containers. Do not persist it in an environment file or expose it in the browser.
- This project has no persistent database or production claims-system hardening. Do not expose real patient data.
