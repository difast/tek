import { createHash, createHmac, randomUUID } from 'node:crypto';
import { closeSync, mkdirSync, openSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import nodemailer from 'nodemailer';
import {
  allowPostgresAttempt, claimPostgresLead, markPostgresDeferred, markPostgresSent,
  pendingPostgresIds, purgePostgresLeads, readPostgresLead, savePostgresLead,
} from './postgres-store.mjs';

let database;
let transport;
const limitWindow = 15 * 60_000;

function db() {
  if (database) return database;
  const path = resolve(/* turbopackIgnore: true */ process.env.LEADS_DB_PATH || 'data/leads.sqlite');
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  closeSync(openSync(path, 'a', 0o600));
  database = new DatabaseSync(path, { timeout: 5000 });
  database.exec(`
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS rates (key TEXT, window INTEGER, count INTEGER, PRIMARY KEY (key,window));
    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, payload TEXT NOT NULL, created INTEGER NOT NULL,
      sent INTEGER, lease INTEGER, lease_token TEXT, attempts INTEGER NOT NULL DEFAULT 0, retry_after INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS leads_pending ON leads (sent,retry_after,lease);
  `);
  return database;
}

export async function allowAttempt(client) {
  const now=Date.now();
  const window=Math.floor(now/limitWindow);
  const key=createHmac('sha256',process.env.LEADS_RATE_SECRET).update(client).digest('hex');
  if(process.env.DATABASE_URL) return allowPostgresAttempt('lead',key,window,8);
  const database=db();
  database.prepare('DELETE FROM rates WHERE window < ?').run(window-1);
  const { count }=database.prepare(`
    INSERT INTO rates VALUES (?, ?, 1)
    ON CONFLICT(key,window) DO UPDATE SET count=count+1 RETURNING count
  `).get(key,window);
  return count<=8;
}

export async function saveLead(lead) {
  const {receivedAt,...request}=lead;
  const fingerprint=createHash('sha256').update(JSON.stringify(request)).digest('hex');
  if(process.env.DATABASE_URL) return savePostgresLead(lead,fingerprint);
  const database=db();
  const result=database.prepare('INSERT OR IGNORE INTO leads (id,fingerprint,payload,created) VALUES (?,?,?,?)')
    .run(lead.submissionId,fingerprint,JSON.stringify(lead),Date.now());
  if(result.changes) return 'saved';
  return database.prepare('SELECT fingerprint FROM leads WHERE id=?').get(lead.submissionId)?.fingerprint === fingerprint
    ? 'duplicate' : 'conflict';
}

export function notificationConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM && process.env.LEADS_NOTIFY_TO);
}

export async function notifyLead(id) {
  if(!notificationConfigured()) return 'unconfigured';
  const database=process.env.DATABASE_URL?null:db();
  const now=Date.now();
  const token=randomUUID();
  const row=database?database.prepare(`
    UPDATE leads SET lease=?, lease_token=?, attempts=attempts+1 WHERE id=? AND sent IS NULL
    AND (lease IS NULL OR lease<?) AND retry_after<=? RETURNING payload, attempts
  `).get(now+300_000,token,id,now,now):await claimPostgresLead(id,token,now);
  if(!row) return 'skipped';
  const port=Number(process.env.SMTP_PORT || 587);
  const secure=process.env.SMTP_SECURE === 'true' || port===465;
  try {
    transport ??= nodemailer.createTransport({
      host:process.env.SMTP_HOST, port, secure,
      requireTLS:!secure && process.env.SMTP_ALLOW_PLAINTEXT !== 'true',
      auth:process.env.SMTP_USER ? {user:process.env.SMTP_USER,pass:process.env.SMTP_PASSWORD} : undefined,
      connectionTimeout:3000,greetingTimeout:3000,socketTimeout:4000,
    });
    const lead=typeof row.payload==='string'?JSON.parse(row.payload):row.payload;
    const subjects={quote:'Запрос расчёта',commercial:'Запрос коммерческого предложения',carrier:'Заявка перевозчика'};
    await transport.sendMail({
      from:process.env.SMTP_FROM,to:process.env.LEADS_NOTIFY_TO,
      subject:`ФОРТРЕЙС · ${subjects[lead.kind]}`,
      messageId:`<${id}@${process.env.SMTP_FROM.split('@').at(-1).replace(/[^a-zA-Z0-9.-]/g,'')}>`,
      text:`Заявка ${id}\nПолучена ${lead.receivedAt}\nКонтактные данные доступны в защищённом журнале заявок.\n`,
    });
    if(database) database.prepare('UPDATE leads SET sent=?,lease=NULL,lease_token=NULL WHERE id=? AND lease_token=?').run(Date.now(),id,token);
    else await markPostgresSent(id,token);
    return 'sent';
  } catch {
    const delay=Math.min(60*60_000,2**Math.min(row.attempts,10)*60_000);
    if(database) database.prepare('UPDATE leads SET lease=NULL,lease_token=NULL,retry_after=? WHERE id=? AND lease_token=?').run(Date.now()+delay,id,token);
    else await markPostgresDeferred(id,token,Date.now()+delay);
    return 'deferred';
  }
}

export async function pendingIds() {
  if(process.env.DATABASE_URL) return pendingPostgresIds();
  const now=Date.now();
  return db().prepare('SELECT id FROM leads WHERE sent IS NULL AND retry_after<=? AND (lease IS NULL OR lease<?) ORDER BY created LIMIT 50')
    .all(now,now).map(row=>row.id);
}

export async function readLead(id) {
  if(process.env.DATABASE_URL) return (await readPostgresLead(id))?.payload??null;
  const row=db().prepare('SELECT payload FROM leads WHERE id=?').get(id);
  return row ? JSON.parse(row.payload) : null;
}

export async function purgeLeads(days) {
  const cutoff=Date.now()-days*86_400_000;
  if(process.env.DATABASE_URL) return purgePostgresLeads(cutoff);
  return db().prepare('DELETE FROM leads WHERE created < ?').run(cutoff).changes;
}
