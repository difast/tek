import pg from 'pg';

let pool;
let initialized;

function getPool() {
  if (!pool) {
    const ca=process.env.DATABASE_CA_CERT?.replace(/\\n/g,'\n');
    const url=new URL(process.env.DATABASE_URL);
    if(url.protocol!=='postgres:' && url.protocol!=='postgresql:') throw new Error('Invalid database protocol');
    if(['sslmode','sslrootcert','sslcert','sslkey','uselibpqcompat'].some(key=>url.searchParams.has(key)))
      throw new Error('Configure TLS with DATABASE_SSL_MODE and DATABASE_CA_CERT');
    pool=new pg.Pool({
      connectionString:url.toString(),
      ssl:process.env.DATABASE_SSL_MODE==='disable'?false:{rejectUnauthorized:true,...(ca?{ca}:{})},
      max:5,connectionTimeoutMillis:4000,query_timeout:6000,statement_timeout:5000,
    });
    pool.on('error',()=>console.error('Fortrace PostgreSQL idle connection failed'));
  }
  return pool;
}

async function initialize() {
  const conn=await getPool().connect();
  try {
    await conn.query('BEGIN');
    await conn.query('SELECT pg_advisory_xact_lock(702517370)');
    await conn.query(`
      CREATE TABLE IF NOT EXISTS fortrace_rates (
        scope text NOT NULL, key text NOT NULL, bucket bigint NOT NULL, count integer NOT NULL,
        PRIMARY KEY (scope,key,bucket)
      );
      CREATE TABLE IF NOT EXISTS fortrace_leads (
        id uuid PRIMARY KEY, fingerprint text NOT NULL, payload jsonb NOT NULL, created bigint NOT NULL,
        sent bigint, lease bigint, lease_token uuid, attempts integer NOT NULL DEFAULT 0, retry_after bigint NOT NULL DEFAULT 0,
        status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','active','done','closed')),
        note text NOT NULL DEFAULT '', revision integer NOT NULL DEFAULT 0, updated_at timestamptz
      );
      CREATE INDEX IF NOT EXISTS fortrace_leads_recent ON fortrace_leads (created DESC,id DESC);
      CREATE INDEX IF NOT EXISTS fortrace_leads_queue ON fortrace_leads (retry_after,created) WHERE sent IS NULL;
      CREATE INDEX IF NOT EXISTS fortrace_rates_expiry ON fortrace_rates (scope,bucket);
    `);
    await conn.query('COMMIT');
  } catch (error) {
    await conn.query('ROLLBACK').catch(()=>{});
    throw error;
  } finally {
    conn.release();
  }
}

async function query(sql, params=[]) {
  initialized ??= initialize().catch(error=>{
    initialized=undefined;
    throw error;
  });
  await initialized;
  return getPool().query(sql,params);
}

export async function closePostgres() {
  if(pool) await pool.end();
}

export async function allowPostgresAttempt(scope,key,window,limit) {
  const result=await query(`
    WITH expired AS (DELETE FROM fortrace_rates WHERE scope=$1 AND bucket < $3::bigint-1)
    INSERT INTO fortrace_rates (scope,key,bucket,count) VALUES ($1,$2,$3,1)
    ON CONFLICT (scope,key,bucket) DO UPDATE SET count=fortrace_rates.count+1
    RETURNING count
  `,[scope,key,window]);
  return result.rows[0].count<=limit;
}

export async function savePostgresLead(lead,fingerprint) {
  const id=lead.submissionId;
  const result=await query('INSERT INTO fortrace_leads (id,fingerprint,payload,created) VALUES ($1,$2,$3,$4) ON CONFLICT (id) DO NOTHING',
    [id,fingerprint,JSON.stringify(lead),Date.now()]);
  if(result.rowCount) return 'saved';
  const existing=await query('SELECT fingerprint FROM fortrace_leads WHERE id=$1',[id]);
  return existing.rows[0]?.fingerprint===fingerprint?'duplicate':'conflict';
}

export async function claimPostgresLead(id,token,now) {
  const result=await query(`
    UPDATE fortrace_leads SET lease=$1,lease_token=$2,attempts=attempts+1
    WHERE id=$3 AND sent IS NULL AND (lease IS NULL OR lease<$4) AND retry_after<=$4
    RETURNING payload,attempts
  `,[now+300_000,token,id,now]);
  return result.rows[0];
}

export function markPostgresSent(id,token) {
  return query('UPDATE fortrace_leads SET sent=$1,lease=NULL,lease_token=NULL WHERE id=$2 AND lease_token=$3',
    [Date.now(),id,token]);
}

export function markPostgresDeferred(id,token,retryAfter) {
  return query('UPDATE fortrace_leads SET lease=NULL,lease_token=NULL,retry_after=$1 WHERE id=$2 AND lease_token=$3',
    [retryAfter,id,token]);
}

export async function pendingPostgresIds() {
  const result=await query('SELECT id FROM fortrace_leads WHERE sent IS NULL AND retry_after<=$1 AND (lease IS NULL OR lease<$1) ORDER BY created LIMIT 50',[Date.now()]);
  return result.rows.map(row=>row.id);
}

export async function readPostgresLead(id) {
  const result=await query('SELECT id,payload,status,note,revision,updated_at FROM fortrace_leads WHERE id=$1',[id]);
  return result.rows[0]??null;
}

export async function purgePostgresLeads(cutoff) {
  const result=await query('DELETE FROM fortrace_leads WHERE created<$1',[cutoff]);
  return result.rowCount;
}

export async function listCrmLeads({status,search,offset,limit}) {
  const result=await query(`
    SELECT id,payload,status
    FROM fortrace_leads
    WHERE ($1='' OR status=$1)
      AND ($2='' OR strpos(lower(concat_ws(' ',id::text,payload->'values'->>'name',payload->'values'->>'company',
        payload->'values'->>'phone',payload->'values'->>'email',payload->'values'->>'origin',
        payload->'values'->>'destination',payload->'values'->>'inn')),lower($2))>0)
    ORDER BY created DESC,id DESC LIMIT $3 OFFSET $4
  `,[status,search,limit,offset]);
  return result.rows;
}

export async function updateCrmLead({id,status,note,revision}) {
  const result=await query(`
    UPDATE fortrace_leads SET status=$1,note=$2,revision=revision+1,updated_at=now()
    WHERE id=$3 AND revision=$4
  `,[status,note,id,revision]);
  return result.rowCount===1;
}
