import {getTableColumns,getTableName,type SQL} from "drizzle-orm";
import {PgDialect,type PgTable} from "drizzle-orm/pg-core";
import {patients,records,users,settings,programPolicies,monthlyServiceArrangements,primaryCareAttributions,
  qmbVerifications,serviceCapabilities,serviceEpisodes,serviceQualifications,serviceReviews,serviceTransitions,
  serviceReferrals,serviceMonthlyEvidence,audit,type RecordRow} from "@workspace/db";
import type {ServiceContext} from "./service-readiness";
import type {Store} from "./store";

type Row=Record<string,unknown>;
/** Entirely in-memory SQL adapter for exercising production save/close/approval paths. Never accesses a database. */
export function serviceMemory(c:ServiceContext) {
  const tables=[patients,records,users,settings,programPolicies,monthlyServiceArrangements,primaryCareAttributions,qmbVerifications,
    serviceCapabilities,serviceEpisodes,serviceQualifications,serviceReviews,serviceTransitions,serviceReferrals,serviceMonthlyEvidence,audit];
  const data=new Map<string,Row[]>();
  const rows=(table:PgTable)=>{const name=getTableName(table);if(!data.has(name))data.set(name,[]);return data.get(name)!;};
  const put=(table:PgTable,values:unknown[])=>data.set(getTableName(table),structuredClone(values) as Row[]);
  put(patients,[c.patient]);put(records,c.records);put(programPolicies,c.policies);put(monthlyServiceArrangements,c.arrangements);
  put(primaryCareAttributions,c.attributions);put(qmbVerifications,c.qmbEvidence);put(serviceCapabilities,c.capabilities);
  put(serviceEpisodes,c.episodes);put(serviceQualifications,c.qualifications);put(serviceReviews,c.reviews);
  put(serviceTransitions,c.transitions);put(serviceReferrals,c.referrals);
  put(settings,[{id:"practice",value:{timezone:c.patient.timezone,apcmEnabled:c.apcmEnabled===true}}]);
  put(users,c.eligibleStaffIds.map(id=>({id,name:id,email:"unit@example.test",status:"active",dataset:"clinical",locationScopes:[],siteRoles:{},
    role:id==="unit-practitioner"?"billing_provider":id==="unit-consultant"?"psychiatric_consultant":"care_manager",
    credential:id==="unit-practitioner"||id==="unit-consultant"?"MD":"RN"})));
  const dialect=new PgDialect();
  const query=(value:SQL)=>dialect.sqlToQuery(value);
  const fields=(table:PgTable)=>Object.entries(getTableColumns(table)).map(([key,col])=>({key,name:col.name}));
  const matching=(table:PgTable,where?:SQL)=>{
    const q=where?query(where):null;
    return rows(table).filter(row=>!q||fields(table).every(({key,name})=>{
      const pattern=new RegExp(`"${getTableName(table)}"\\."${name}"\\s*=\\s*\\$(\\d+)`),match=q.sql.match(pattern);
      return !match||row[key]===q.params[Number(match[1])-1];
    }));
  };
  const select=(table:PgTable)=>{
    let where:SQL|undefined;
    const builder={where:(value:SQL)=>{where=value;return builder;},orderBy:()=>builder,
      then:(resolve:(value:Row[])=>unknown,reject?:(error:unknown)=>unknown)=>Promise.resolve(matching(table,where)).then(resolve,reject)};
    return builder;
  };
  const store={
    select:()=>({from:select}),
    insert:(table:PgTable)=>({values:(value:Row)=>{
      const row={createdAt:new Date(),updatedAt:new Date(),...value};rows(table).push(row);
      return {returning:async()=>[row]};
    }}),
    update:(table:PgTable)=>({set:(patch:Row)=>({where:(where:SQL)=>{
      const selected=matching(table,where);
      for(const row of selected)for(const [key,value]of Object.entries(patch)) {
        if(key==="value"&&value&&typeof value==="object"&&"queryChunks" in value) {
          const q=query(value as SQL);if(!q.sql.includes("jsonb_set"))throw new Error("Unsupported in-memory expression");
          row.value={...row.value as Row,apcmEnabled:JSON.parse(String(q.params[0]))};
        } else row[key]=value;
      }
      return {returning:async()=>selected};
    }})}),
    execute:async(statement:SQL)=>{
      const q=query(statement);
      if(q.sql.toLowerCase().includes("pg_advisory_xact_lock"))return {rows:[]};
      const match=q.sql.match(/^(INSERT INTO|UPDATE) "([^"]+)"/);
      if(!match)throw new Error(`Unexpected in-memory statement: ${q.sql.slice(0,80)}`);
      const table=tables.find(t=>getTableName(t)===match[2]);if(!table)throw new Error("Unknown in-memory table");
      const mapping=fields(table),values:Row={};
      if(match[1]==="INSERT INTO") {
        const columns:string[]=q.sql.slice(q.sql.indexOf("(")+1,q.sql.indexOf(")")).match(/"[^"]+"/g)??[];
        columns.forEach((col,i)=>{const key=mapping.find(f=>f.name===col.slice(1,-1))?.key;if(key)values[key]=q.params[i];});
      } else {
        const set=q.sql.slice(q.sql.indexOf(" SET ")+5,q.sql.indexOf(" WHERE "));
        for(const m of set.matchAll(/"([^"]+)"=\$(\d+)/g)){const key=mapping.find(f=>f.name===m[1])?.key;if(key)values[key]=q.params[Number(m[2])-1];}
      }
      for(const key of ["sourceRecordIds","applicableNeeds"])if(typeof values[key]==="string")values[key]=JSON.parse(String(values[key]));
      if(match[1]==="INSERT INTO")rows(table).push({createdAt:new Date(),...values});
      else {const idIndex=q.sql.match(/WHERE id=\$(\d+)/);const row=rows(table).find(r=>r.id===q.params[Number(idIndex?.[1])-1]);if(!row)throw new Error("Missing in-memory update row");Object.assign(row,values);}
      return {rows:[]};
    },
  } as unknown as Store;
  return {store,rows,records:()=>rows(records) as unknown as RecordRow[]};
}
