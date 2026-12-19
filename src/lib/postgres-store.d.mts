import type { LeadKind } from './fields';
export type CrmLead = {
  id:string;
  payload:{
    kind:LeadKind;
    receivedAt:string;
    values:Record<string,string>;
    source:string;
    attribution?:Record<string,string>;
    consentVersion:string;
  };
  status:string;
};
export type CrmLeadDetail = CrmLead & {note:string;revision:number;updated_at:Date|null};
export function allowPostgresAttempt(scope:string,key:string,window:number,limit:number):Promise<boolean>;
export function listCrmLeads(params:{status:string;search:string;offset:number;limit:number;responsible?:string|null}):Promise<CrmLead[]>;
export function readPostgresLead(id:string):Promise<CrmLeadDetail|null>;
export function updateCrmLead(params:{id:string;status:string;note:string;revision:number;actor?:string;responsible?:string|null}):Promise<boolean>;
export type PostgresExecutor = {
  query<Row=Record<string,unknown>>(sql:string,params?:unknown[]):Promise<{rows:Row[];rowCount:number|null}>;
};
export function queryPostgres<Row=Record<string,unknown>>(sql:string,params?:unknown[]):Promise<{rows:Row[];rowCount:number|null}>;
export function postgresTransaction<T>(work:(connection:PostgresExecutor)=>Promise<T>):Promise<T>;
