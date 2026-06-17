import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * AuditLog — one document per /api/plan request. This IS the audit trail of AI
 * interactions the brief asks for: what was asked, which agents ran, what each
 * agent received and produced, timings, and the final synthesised answer.
 *
 * We use Mongoose so the schema is explicit and validated even though Mongo is
 * document-based; agent inputs/outputs are intentionally Mixed because their
 * shape varies per agent (Destination vs Itinerary vs Budget).
 */

const agentTraceSchema = new Schema(
  {
    agent: { type: String, enum: ['destination', 'itinerary', 'budget'], required: true },
    systemPromptVersion: { type: String, required: true },
    input: { type: Schema.Types.Mixed },
    output: { type: Schema.Types.Mixed },
    latencyMs: { type: Number, required: true },
    model: { type: String, required: true },
    ok: { type: Boolean, required: true },
    error: { type: String },
  },
  { _id: false }
);

const auditLogSchema = new Schema(
  {
    requestId: { type: String, required: true, unique: true, index: true },
    userMessage: { type: String, required: true },
    extractedIntent: { type: Schema.Types.Mixed },
    route: [{ type: String, enum: ['destination', 'itinerary', 'budget'] }],
    agentTraces: { type: [agentTraceSchema], default: [] },
    flags: {
      budgetExceeded: { type: Boolean, default: false },
    },
    finalAnswer: { type: String, default: '' },
    contributors: [{ type: String, enum: ['destination', 'itinerary', 'budget'] }],
    status: { type: String, enum: ['ok', 'partial', 'error'], default: 'ok' },
    totalLatencyMs: { type: Number, default: 0 },
  },
  { timestamps: true } // createdAt / updatedAt
);

export type AuditLogDoc = InferSchemaType<typeof auditLogSchema>;

export const AuditLog = model('AuditLog', auditLogSchema);
