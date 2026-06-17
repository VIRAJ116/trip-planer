# Production Architecture Note

_Deploying and scaling this app on Azure for 500+ concurrent users._

## Compute and hosting

Both apps containerise cleanly. I'd serve the React build from **Azure Static
Web Apps** (CDN-backed, cheap) and run the Express API on **Azure Container
Apps**, which autoscales on concurrent requests and scales to zero when idle.
I'd choose Container Apps over AKS deliberately: at this scale it gives
horizontal scaling, revisions, and managed ingress without paying the
operational cost of running a Kubernetes cluster.

## Data

**Azure Cosmos DB for MongoDB (vCore)** keeps the existing Mongoose code
unchanged while giving managed scaling, backups, and regional availability. The
`AuditLog` collection is the audit trail; I'd add TTL/archival for retention.

## The real scaling pressure is the LLM, not the web tier

500 concurrent users × up to four model calls per request is where this breaks
first. So the API tier stays stateless and trivially scalable, and I'd put an
**Azure Service Bus queue** in front of orchestration with async workers, plus
per-tenant rate limiting and caching of repeated intents. Provider keys live in
**Key Vault**, accessed via **Managed Identity** — never in env vars.

## Enterprise authentication and access control

**Microsoft Entra ID** (OIDC) for sign-in; the API validates JWTs and authorises
via app roles / group claims (RBAC). This is also where the stubbed second user
role becomes real — role claims drive what data and agents a user can reach.

## Provisioning and monitoring

All infrastructure as code (**Bicep or Terraform**), deployed through GitHub
Actions for reproducible, reviewable environments. Observability via
**Application Insights + Azure Monitor**: distributed traces, latency and
failure dashboards, and alerts — enriched with the **agent-level telemetry** the
audit schema already produces, so we can monitor per-agent latency, failure
rate, and budget-overage frequency in production.
