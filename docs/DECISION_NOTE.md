# Decision Note

_Three biggest design decisions, and what I deliberately cut._

## 1. Orchestration: deterministic pipeline, LLM only extracts intent

The orchestration is the core, so I made it the most defensible part. I split
**understanding** from **control flow**. One LLM call turns the user's free text
into a structured intent object (budget, duration, hard constraints, goal).
Everything after that — which agents run and in what order — is plain,
unit-testable TypeScript over that object. The LLM never decides the route.

The pay-off is concrete: when the model labelled "a 5-day trip under £1500" as
just a `suggest_destination`, the router **ignored that label** and ran the full
plan, because the user gave a duration and a budget — clear signals they want
more than a suggestion. Trusting the hard facts over the model's rough guess is
the kind of judgement I wanted the routing layer to own. The chain itself —
Destination → Itinerary → Budget — follows real data dependencies (Budget can't
cost an itinerary that doesn't exist yet).

## 2. Behavioural rules enforced in code, not just prompts

Prompts drift, so I treat every model output as untrusted input. Each agent
returns **structured JSON validated with Zod** (one re-ask on malformed output),
which is what makes chaining, persistence, and the "which agents contributed"
display reliable. The Budget agent's rule — never silently exceed budget — is
enforced in code: `reconcileBudget` re-derives the total from the line items and
sets the over/under verdict, so the flag can never disagree with the maths, even
if the model says otherwise.

## 3. Persistence designed as an audit trail

One `AuditLog` document per request captures the intent, the route, each agent's
input/output/latency/model, the prompt version, and flags. The brief frames
persistence as an audit requirement, and the real role is about audit schemas —
so I designed it as a first-class trace, not a log line. `systemPromptVersion`
is there because in production you version prompts.

## What I cut, and why

- **Auth and the second user role** — stretch, and explicitly explored live; I
  left a clean seam rather than building enterprise identity.
- **Observability view** — stretch; the audit log already holds the data.
- **Token-level streaming** — agents emit whole JSON objects, so token streaming
  is meaningless. I streamed **step-level SSE events** instead (real agent
  activity), which is the honest version of the should-have.
- **Visual polish** — kept the UI clean and functional rather than designed.
- **A shared-types package** — I kept the frontend and backend as separate
  folders, each with its own types, because it's simpler to run and reason about.
  The few response shapes the frontend needs are mirrored and kept in sync by hand.
