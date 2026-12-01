import {settings,type PatientRow} from "@workspace/db";
import {eq,sql} from "drizzle-orm";
import {allRecords,patchRecord,type Store} from "./store";
import {systemActor} from "./device-ingestion";
import {nextAllowedNotificationAt} from "./communication-preferences";
import {patientNotificationPolicy} from "./practice-settings";
export async function captureNotificationOutbox(s:Store,ps:PatientRow[],at=new Date(),targetId?:string) {
  await s.execute(sql`select pg_advisory_xact_lock(7348202)`);
  const [practice]=await s.select().from(settings).where(eq(settings.id,"practice"));
  let captured=0,suppressed=0,deferred=0;
  for(const n of (await allRecords(s,"notifications")).filter(r=>r.status==="pending"&&(!targetId||r.id===targetId))) {
    const p=ps.find(p=>p.id===n.patientId),channel=String(n.metadata.channel);
    const patientChannel=n.metadata.audience==="patient"&&p&&["email","sms","push"].includes(channel);
    const policy=patientChannel?patientNotificationPolicy(practice?.value??{},p.communicationPreferences):undefined;
    const optedOut=patientChannel&&(policy?.disabled||p.communicationPreferences[channel as "email"|"sms"|"push"]===false);
    if(patientChannel&&!optedOut&&policy?.quiet?.enabled) {
      const quiet=policy.quiet,signature=JSON.stringify([p.timezone,quiet]);
      if(n.metadata.quietPeriodSignature===signature&&typeof n.metadata.deferredUntil==="string"&&Date.parse(n.metadata.deferredUntil)>at.getTime()){
        deferred++;continue;
      }
      const next=nextAllowedNotificationAt(at,p.timezone,quiet);
      if(next.getTime()>at.getTime()){
        await patchRecord(s,n,{metadata:{...n.metadata,driver:"console",deferredUntil:next.toISOString(),quietPeriodSignature:signature,deliveredExternally:false}},systemActor,"defer_patient_notification");
        deferred++;continue;
      }
    }
    await patchRecord(s,n,{status:optedOut?"suppressed":"captured",metadata:{...n.metadata,driver:"console",capturedAt:at.toISOString(),deliveredExternally:false,
      deferredUntil:null,quietPeriodSignature:null,...(optedOut?{suppressedReason:"Patient communication preference"}:{})}},systemActor,"capture");
    if(optedOut)suppressed++;else captured++;
  }
  return {captured,suppressed,deferred,delivery:"console_only"};
}
