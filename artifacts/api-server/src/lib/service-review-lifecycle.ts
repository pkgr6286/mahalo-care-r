import type {serviceReviews} from "@workspace/db";

type Review=Pick<typeof serviceReviews.$inferSelect,"id"|"episodeId"|"kind"|"outcome"|"occurredAt">;
/** A documented clinical response completes the prior action, not necessarily the illness. */
export function completesTreatmentResponse(input:Record<string,unknown>,prior:Review|undefined):prior is Review {
  return !!prior&&input.relatedReviewId===prior.id&&input.episodeId===prior.episodeId
    &&["not_improving","relapse"].includes(prior.outcome)
    &&["followup","intervention"].includes(String(input.kind))
    &&["improving","remission","not_improving","relapse","resolved"].includes(String(input.outcome))
    &&input.occurredAt instanceof Date&&input.occurredAt>=prior.occurredAt
    &&typeof input.summary==="string"&&input.summary.trim().length>=10;
}
