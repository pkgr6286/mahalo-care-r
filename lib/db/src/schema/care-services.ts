import {
  boolean, check, date, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { patients } from "./patients";
import { records } from "./records";
import { users } from "./auth";
import { programPolicies } from "./policies";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

// Clinical care, its episodes, and a month's payment choice have separate identities.
// No default below attests that a clinician performed or approved a service.
const identity = () => ({
  id: text("id").primaryKey(),
  version: integer("version").notNull().default(1),
  createdBy: text("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const primaryCareAttributions = pgTable("care_primary_attributions", {
  ...identity(), patientId: text("patient_id").notNull().references(() => patients.id),
  practitionerId: text("practitioner_id").notNull().references(() => users.id),
  billingEntity: text("billing_entity").notNull(),
  billingHome: text("billing_home").notNull(),
  effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
  effectiveUntil: date("effective_until", { mode: "string" }).notNull(),
  responsibility: text("responsibility", { enum: ["unverified", "verified", "declined"] }).notNull().default("unverified"),
  externalConflict: text("external_conflict", { enum: ["unknown", "none", "present"] }).notNull().default("unknown"),
  source: text("source").notNull(),
}, t => [
  index("care_primary_attribution_patient_dates").on(t.patientId, t.effectiveFrom, t.effectiveUntil),
  check("care_primary_attribution_dates", sql`${t.effectiveUntil} >= ${t.effectiveFrom}`),
]);

export const qmbVerifications = pgTable("care_qmb_verifications", {
  ...identity(), patientId: text("patient_id").notNull().references(() => patients.id),
  status: text("status", { enum: ["unknown", "verified_qmb", "verified_not_qmb"] }).notNull().default("unknown"),
  effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
  effectiveUntil: date("effective_until", { mode: "string" }).notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  source: text("source").notNull(),
}, t => [
  index("care_qmb_patient_dates").on(t.patientId, t.effectiveFrom, t.effectiveUntil),
  check("care_qmb_dates", sql`${t.effectiveUntil} >= ${t.effectiveFrom}`),
]);

export const serviceQualifications = pgTable("care_service_qualifications", {
  ...identity(), userId: text("user_id").notNull().references(() => users.id),
  kind: text("kind", { enum: ["primary_care", "behavioral_manager", "psychiatric_prescriber", "g0323_professional"] }).notNull(),
  status: text("status", { enum: ["unverified", "verified", "withdrawn"] }).notNull().default("unverified"),
  effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
  effectiveUntil: date("effective_until", { mode: "string" }).notNull(),
  source: text("source").notNull(),
  scope: text("scope").notNull(),
}, t => [
  index("care_qualification_user_kind").on(t.userId, t.kind, t.effectiveFrom),
  check("care_qualification_dates", sql`${t.effectiveUntil} >= ${t.effectiveFrom}`),
]);

export const serviceCapabilities = pgTable("care_service_capabilities", {
  scope: text("scope", {enum:["clinical","apcm"]}).notNull().default("clinical"),
  ...identity(), billingEntity: text("billing_entity").notNull(),
  status: text("status", { enum: ["draft", "reviewed", "withdrawn"] }).notNull().default("draft"),
  effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
  effectiveUntil: date("effective_until", { mode: "string" }).notNull(),
  clinicalOwnerId: text("clinical_owner_id").notNull().references(() => users.id),
  backupOwnerId: text("backup_owner_id").notNull().references(() => users.id),
  acknowledgementMinutes: integer("acknowledgement_minutes").notNull(),
  accessAndContinuity: text("access_and_continuity").notNull(),
  comprehensiveManagement: text("comprehensive_management").notNull(),
  transitionsAndCommunity: text("transitions_and_community").notNull(),
  enhancedCommunication: text("enhanced_communication").notNull(),
  populationManagement: text("population_management").notNull(),
  reportingPathway: text("reporting_pathway").notNull(),
  safetyProtocol: text("safety_protocol").notNull(),
  staffingEvidence: text("staffing_evidence").notNull(),
  policySource: text("policy_source").notNull(),
  policyApproval: text("policy_approval", { enum: ["pending", "synthetic_only", "approved"] }).notNull().default("pending"),
  apcmPolicyApproval: text("apcm_policy_approval", { enum: ["pending", "synthetic_only", "approved"] }).notNull().default("pending"),
  apcmPolicySource: text("apcm_policy_source").notNull().default(""),
}, t => [
  index("care_service_capabilities_entity_dates").on(t.billingEntity, t.effectiveFrom, t.effectiveUntil),
  check("care_service_capability_dates", sql`${t.effectiveUntil} >= ${t.effectiveFrom}`),
  check("care_service_ack_minutes", sql`${t.acknowledgementMinutes} BETWEEN 1 AND 1440`),
  check("care_service_distinct_backup", sql`${t.clinicalOwnerId} <> ${t.backupOwnerId}`),
]);

export const serviceEpisodes = pgTable("care_service_episodes", {
  ...identity(), patientId: text("patient_id").notNull().references(() => patients.id),
  enrollmentId: text("enrollment_id").notNull().references(() => records.id),
  program: text("program", { enum: ["BHI", "APCM"] }).notNull(),
  pathway: text("pathway", { enum: ["general_bhi", "cocm", "apcm"] }).notNull(),
  status: text("status", { enum: ["active", "paused", "discharged"] }).notNull().default("active"),
  startedOn: date("started_on", { mode: "string" }).notNull(),
  endedOn: date("ended_on", { mode: "string" }),
  practitionerId: text("practitioner_id").notNull().references(() => users.id),
  managerId: text("manager_id").notNull().references(() => users.id),
  consultantId: text("consultant_id").references(() => users.id),
  billingEntity: text("billing_entity").notNull(),
  consentId: text("consent_id").notNull().references(() => records.id),
  carePlanId: text("care_plan_id").references(() => records.id),
  initiatingVisitBasis: text("initiating_visit_basis", { enum: ["unverified", "qualifying_visit", "visit_within_3_years", "management_within_1_year"] }).notNull().default("unverified"),
  initiatingVisitOn: date("initiating_visit_on", { mode: "string" }),
  initiatingVisitSource: text("initiating_visit_source").notNull().default(""),
  previousEpisodeId: text("previous_episode_id").references((): AnyPgColumn => serviceEpisodes.id),
}, t => [
  index("care_service_episode_patient_program").on(t.patientId, t.program, t.startedOn),
  uniqueIndex("care_service_one_open_episode").on(t.patientId, t.program)
    .where(sql`${t.status} IN ('active','paused')`),
  check("care_service_episode_dates", sql`${t.endedOn} IS NULL OR ${t.endedOn} >= ${t.startedOn}`),
  check("care_service_episode_pathway", sql`(${t.program}='APCM' AND ${t.pathway}='apcm') OR (${t.program}='BHI' AND ${t.pathway} IN ('general_bhi','cocm'))`),
]);

export const monthlyServiceArrangements = pgTable("care_monthly_service_arrangements", {
  ...identity(), patientId: text("patient_id").notNull().references(() => patients.id),
  period: text("period").notNull(),
  practitionerId: text("practitioner_id").notNull().references(() => users.id),
  billingEntity: text("billing_entity").notNull(),
  primaryRoute: text("primary_route", { enum: ["standalone", "apcm", "none"] }).notNull().default("none"),
  behavioralRoute: text("behavioral_route", { enum: ["none", "standalone_general", "standalone_cocm", "g0323", "apcm_general", "apcm_cocm"] }).notNull().default("none"),
  payer: text("payer").notNull().default("Traditional Medicare"),
  payerEvidence: text("payer_evidence").notNull().default(""),
  tier: text("tier", { enum: ["unverified", "zero_or_one", "two_plus", "qmb_two_plus"] }).notNull().default("unverified"),
  qualifyingConditions: integer("qualifying_conditions"),
  conditionEvidence: text("condition_evidence").notNull().default(""),
  qmbVerificationId: text("qmb_verification_id").references(() => qmbVerifications.id),
  attributionId: text("attribution_id").references(() => primaryCareAttributions.id),
  primaryPolicyId: text("primary_policy_id").references(() => programPolicies.id),
  behavioralPolicyId: text("behavioral_policy_id").references(() => programPolicies.id),
  reason: text("reason").notNull(),
}, t => [
  uniqueIndex("care_service_one_arrangement_entity_month").on(t.patientId, t.billingEntity, t.period),
  uniqueIndex("care_service_one_apcm_patient_month").on(t.patientId, t.period).where(sql`${t.primaryRoute}='apcm'`),
  index("care_service_arrangement_month").on(t.period, t.patientId),
  check("care_service_arrangement_month_format", sql`${t.period} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`),
  check("care_service_condition_count", sql`${t.qualifyingConditions} IS NULL OR ${t.qualifyingConditions} BETWEEN 0 AND 100`),
]);

export const serviceReviews = pgTable("care_service_reviews", {
  ...identity(), patientId: text("patient_id").notNull().references(() => patients.id),
  episodeId: text("episode_id").notNull().references(() => serviceEpisodes.id),
  kind: text("kind", { enum: ["assessment", "followup", "caseload", "recommendation", "disposition", "intervention", "relapse", "discharge", "safety", "handoff", "monthly_needs"] }).notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  nextReviewOn: date("next_review_on", { mode: "string" }),
  responseId: text("response_id").references(() => records.id),
  relatedReviewId: text("related_review_id").references((): AnyPgColumn => serviceReviews.id),
  outcome: text("outcome", { enum: ["not_assessed", "improving", "not_improving", "remission", "relapse", "accepted", "declined", "acknowledged", "handed_off", "resolved"] }).notNull().default("not_assessed"),
  summary: text("summary").notNull(),
  patientGoals: text("patient_goals").notNull().default(""),
  treatmentPlan: text("treatment_plan").notNull().default(""),
  nonresponseAction: text("nonresponse_action").notNull().default(""),
  sourceRecordIds: jsonb("source_record_ids").$type<string[]>().notNull().default([]),
  applicableNeeds: jsonb("applicable_needs").$type<Record<string, "provided" | "not_indicated" | "missing">>().notNull().default({}),
  assignedToId: text("assigned_to_id").references(() => users.id),
  acknowledgementDueAt: timestamp("acknowledgement_due_at", { withTimezone: true }),
}, t => [
  index("care_service_review_episode_occurred").on(t.episodeId, t.occurredAt),
  index("care_service_review_safety_due").on(t.kind, t.acknowledgementDueAt),
]);

export const serviceTransitions = pgTable("care_service_transitions", {
  ...identity(), patientId: text("patient_id").notNull().references(() => patients.id),
  episodeId: text("episode_id").notNull().references(() => serviceEpisodes.id),
  setting: text("setting", { enum: ["ed", "hospital", "snf", "other"] }).notNull(),
  dischargedOn: date("discharged_on", { mode: "string" }).notNull(),
  followupIndicated: text("followup_indicated", { enum: ["unknown", "yes", "no"] }).notNull().default("unknown"),
  dueOn: date("due_on", { mode: "string" }).notNull(),
  attemptedAt: timestamp("attempted_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  ownerId: text("owner_id").notNull().references(() => users.id),
  source: text("source").notNull(),
  provenance: text("provenance", { enum: ["manual", "import"] }).notNull().default("manual"),
  summary: text("summary").notNull(),
}, t => [
  index("care_service_transition_patient_due").on(t.patientId, t.dueOn),
  check("care_service_transition_due", sql`${t.dueOn} = ${t.dischargedOn} + 7`),
]);

export const serviceReferrals = pgTable("care_service_referrals", {
  ...identity(), patientId: text("patient_id").notNull().references(() => patients.id),
  episodeId: text("episode_id").notNull().references(() => serviceEpisodes.id),
  kind: text("kind", { enum: ["specialty", "community", "preventive_gap", "medication_reconciliation", "continuity"] }).notNull(),
  status: text("status", { enum: ["open", "acknowledged", "completed", "declined", "cancelled"] }).notNull().default("open"),
  ownerId: text("owner_id").notNull().references(() => users.id),
  dueOn: date("due_on", { mode: "string" }).notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  outcomeEvidence: text("outcome_evidence").notNull().default(""),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, t => [
  index("care_service_referral_patient_due").on(t.patientId, t.status, t.dueOn),
]);

export const serviceMonthlyEvidence = pgTable("care_service_monthly_evidence", {
  ...identity(), patientId: text("patient_id").notNull().references(() => patients.id),
  arrangementId: text("arrangement_id").notNull().references(() => monthlyServiceArrangements.id),
  period: text("period").notNull(),
  blockers: jsonb("blockers").$type<string[]>().notNull().default([]),
  sourceIds: jsonb("source_ids").$type<string[]>().notNull().default([]),
  evidence: jsonb("evidence").$type<Record<string, unknown>>().notNull(),
  researchOnly: boolean("research_only").notNull().default(true),
}, t => [
  index("care_service_monthly_evidence_patient").on(t.patientId, t.period),
]);

export type ServiceEpisodeRow = typeof serviceEpisodes.$inferSelect;
export type MonthlyServiceArrangementRow = typeof monthlyServiceArrangements.$inferSelect;
