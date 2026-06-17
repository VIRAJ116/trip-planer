# 🧭 Trip Planner — Multi-Agent Assistant

A multi-agent AI assistant that plans trips from a natural-language request. An
**orchestration layer** routes the request to three specialised agents
(Destination, Itinerary, Budget), chains them where one depends on another, and
synthesises a single coherent answer — while showing which agents contributed
and persisting an audit trail of every interaction.

## Project structure

```
trip-planner/
├── backend/    Express + TS API, agents, orchestrator, Mongoose models
└── frontend/   React 18 + TS + Vite + Tailwind UI
```

## Running locally

### Prerequisites

- Node.js 20+
- A MongoDB connection string (free [Atlas M0](https://www.mongodb.com/atlas) tier)
- A free [Google AI Studio](https://aistudio.google.com/app/apikey) API key

### 1. Backend

```bash
cd backend
cp .env.example .env      # fill in MONGODB_URI and GEMINI_API_KEY
npm install
npm run dev               # http://localhost:4000
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env      # leave VITE_API_BASE empty for local dev
npm install
npm run dev               # http://localhost:5173
```

The Vite dev server proxies `/api` to the backend on port 4000.

## API

| Method | Route                | Purpose                                                           |
| ------ | -------------------- | ----------------------------------------------------------------- |
| `POST` | `/api/plan`          | `{ message }` → synthesised answer + contributors + trace + flags |
| `GET`  | `/api/logs?limit=20` | Recent audit-log summaries                                        |
| `GET`  | `/api/health`        | Health check                                                      |

## Error handling

- Env validated at boot (fail fast on missing keys).
- Gemini wrapper: timeout + one retry + Zod validation with one re-ask on malformed JSON.
- A single agent failing mid-chain → run marked `partial`, partial answer still returned and the failure recorded in the trace. No blank 500s.
- Audit logging is best-effort and never blocks the user response.

## Design & architecture write-ups

- [Decision Note](docs/DECISION_NOTE.md) — the three biggest design decisions and what I cut.
- [Production Architecture Note](docs/ARCHITECTURE_NOTE.md) — deploying & scaling on Azure for 500+ concurrent users.
