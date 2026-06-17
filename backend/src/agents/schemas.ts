import { z } from 'zod';

/**
 * Zod schemas for each agent's structured output. These are the runtime guard
 * that lets us safely chain agents and persist their results — if Gemini drifts
 * from the shape, generateJSON() re-asks once, then fails gracefully.
 */

export const intentSchema = z.object({
  destinationKnown: z.boolean(),
  destinations: z.array(z.string()).default([]),
  durationDays: z.number().nullable(),
  budgetGBP: z.number().nullable(),
  hardConstraints: z.array(z.string()).default([]),
  interests: z.array(z.string()).default([]),
  climate: z.string().nullable(),
  goal: z.enum(['suggest_destination', 'plan_trip', 'budget_check', 'general']),
});

export const destinationSchema = z.object({
  suggestions: z
    .array(
      z.object({
        name: z.string(),
        country: z.string(),
        why: z.string(),
        matchesConstraints: z.array(z.string()).default([]),
        climate: z.string(),
        approxFlightTime: z.string().optional(),
      })
    )
    .min(1),
  assumptions: z.array(z.string()).default([]),
});

export const itinerarySchema = z.object({
  destination: z.string(),
  days: z
    .array(
      z.object({
        day: z.number(),
        title: z.string(),
        items: z.array(z.string()).default([]),
        travelNotes: z.string().default(''),
      })
    )
    .min(1),
  uncertainties: z.array(z.string()).default([]),
});

export const budgetSchema = z.object({
  lineItems: z
    .array(
      z.object({
        label: z.string(),
        category: z.enum(['flights', 'accommodation', 'food', 'activities', 'transport', 'other']),
        estimateGBP: z.number(),
      })
    )
    .min(1),
  estimatedTotalGBP: z.number(),
  budgetGBP: z.number().nullable(),
  withinBudget: z.boolean(),
  overageGBP: z.number(),
  cheaperAlternative: z.string().nullable(),
  notes: z.array(z.string()).default([]),
});
