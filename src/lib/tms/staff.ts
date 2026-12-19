import { randomBytes, scrypt, timingSafeEqual, createHash, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { postgresTransaction, queryPostgres } from '@/lib/postgres-store.mjs';
import type { Principal, Role } from './access';

const derive=promisify(scrypt);
const sessionName='fortrace_tms_session';
const lifetime=8*3600;
const cookieOptions={httpOnly:true,secure:true,sameSite:'lax',path:'/crm'} as const;
const hashToken=(value:string)=>createHash('sha256').update(value).digest('hex');
type Employee={id:string;name:string;email:string;role_keys:Role[];disabled:boolean;password_digest:string};
export async function staffSession():Promise<Principal|null> {
  const token=(await cookies()).get(sessionName)?.value;
  if(!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const [person]=(await queryPostgres<Employee>(`
    SELECT p.id,p.name,p.email,p.role_keys FROM fortrace_tms_sessions s
    JOIN fortrace_tms_people p ON p.id=s.person_id
    WHERE s.token_hash=$1 AND s.expires_at>now() AND NOT p.disabled
  `,[hashToken(token)])).rows;
  return person?{id:person.id,name:person.name,email:person.email,roles:person.role_keys}:null;
}
export async function staffLogin(email:string,password:string) {
  const [user]=(await queryPostgres<Employee>('SELECT * FROM fortrace_tms_people WHERE email=$1 AND NOT disabled',[email])).rows;
  const [salt,fingerprint]=(user?.password_digest || '00000000000000000000000000000000:'+'0'.repeat(128)).split(':');
  const key=await derive(password,salt,64) as Buffer;
  if(!user || !timingSafeEqual(key,Buffer.from(fingerprint,'hex'))) return false;
  const token=randomBytes(32).toString('hex');
  await queryPostgres(`
    WITH cleanup AS (DELETE FROM fortrace_tms_sessions WHERE expires_at <= now())
    INSERT INTO fortrace_tms_sessions VALUES ($1,$2,now()+$3::integer*interval '1 second')
  `,[hashToken(token),user.id,lifetime]);
  (await cookies()).set(sessionName,token,{...cookieOptions,maxAge:lifetime});
  return true;
}
export async function closeStaffSession() {
  const jar=await cookies();
  const token=jar.get(sessionName)?.value;
  if(token && /^[a-f0-9]{64}$/.test(token))
    await queryPostgres('DELETE FROM fortrace_tms_sessions WHERE token_hash=$1',[hashToken(token)]).catch(()=>{});
  jar.set(sessionName,'',{...cookieOptions,maxAge:0});
}
export async function listEmployees() {
  return (await queryPostgres<Omit<Employee,'password_digest'>>('SELECT id,name,email,role_keys,disabled FROM fortrace_tms_people ORDER BY disabled,name,email')).rows;
}
export async function saveEmployee(actor:Principal,value:{id?:string;name:string;email:string;password:string;roles:Role[];disabled:boolean}) {
  const salt=randomBytes(16).toString('hex');
  const digest=value.password? salt+':'+(await derive(value.password,salt,64) as Buffer).toString('hex') : null;
  if(!value.id && !digest) throw new Error('password');
  if(value.email===process.env.CRM_LOGIN?.trim().toLowerCase()) throw new Error('reserved-email');
  await postgresTransaction(async connection=>{
    const id=value.id || randomUUID();
    const result=await connection.query<Omit<Employee,'password_digest'>>('SELECT id,name,email,role_keys,disabled FROM fortrace_tms_people WHERE id=$1 FOR UPDATE',[id]);
    if(value.id && !result.rowCount) throw new Error('missing');
    if(value.id) {
      await connection.query('UPDATE fortrace_tms_people SET name=$2,email=$3,role_keys=$4,disabled=$5,password_digest=COALESCE($6,password_digest) WHERE id=$1',
        [id,value.name,value.email,value.roles,value.disabled,digest]);
      await connection.query('DELETE FROM fortrace_tms_sessions WHERE person_id=$1',[id]);
    } else await connection.query('INSERT INTO fortrace_tms_people (id,name,email,role_keys,disabled,password_digest) VALUES ($1,$2,$3,$4,$5,$6)',
      [id,value.name,value.email,value.roles,value.disabled,digest]);
    const {password:_,...safe}=value;
    await connection.query('INSERT INTO fortrace_tms_audit (actor,kind,entity_id,event,previous,current) VALUES ($1,$2,$3,$4,$5,$6)',
      [actor.email,'staff',id,value.id?'updated':'created',JSON.stringify(result.rows[0]??null),JSON.stringify(safe)]);
  });
}
