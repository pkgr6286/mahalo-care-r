import type {RecordRow} from "@workspace/db";
/** A general family-sharing grant is not a release of behavioral clinical narratives. */
export function caregiverShareableRecord(r:Pick<RecordRow,"program"|"metadata">) {
  return r.program!=="BHI"&&r.metadata.sensitive!==true&&r.metadata.behavioralHealth!==true;
}
/** Discarding a private draft must never turn it into a patient-released document. */
export function isReleasedPatientDocument(r:Pick<RecordRow,"kind"|"status">) {
  return r.kind==="careplans"&&["active","superseded","closed"].includes(r.status)
    ||r.kind==="consents"&&["captured","revoked"].includes(r.status);
}
