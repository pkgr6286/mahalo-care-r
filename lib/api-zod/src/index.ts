export * from "./generated/api";
export * from './generated/types';
// Orval uses the same identifier for this path validator and its query-parameter type.
// Prefer the runtime validator at the server barrel; keep the query type under a distinct name.
export { ExportDataParams } from "./generated/api";
export type { ExportDataParams as ExportDataQuery } from "./generated/types";
export { GetPatientBillingPreviewParams } from "./generated/api";
export type { GetPatientBillingPreviewParams as PatientBillingPreviewQuery } from "./generated/types";
export { GetCareCoordinationParams } from "./generated/api";
export type { GetCareCoordinationParams as CareCoordinationQuery } from "./generated/types";
