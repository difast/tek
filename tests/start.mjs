import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { SMTPServer } from 'smtp-server';

const root=mkdtempSync(join(tmpdir(),'fortrace-test-'));
const smtp=new SMTPServer({
  authOptional:true,
  disabledCommands:['STARTTLS','AUTH'],
  onData(stream,_session,callback) {
    const data=[];
    stream.on('data',chunk=>data.push(chunk));
    stream.on('end',()=>{
      writeFileSync(join(root,'last-mail.eml'),Buffer.concat(data));
      callback();
    });
  },
});
const origin='http://127.0.0.1:3101';
await new Promise((resolve,reject)=>{
  smtp.once('error',reject);
  smtp.listen(0,'127.0.0.1',resolve);
});
const database=process.env.FORTRACE_TEST_DATABASE_URL?new URL(process.env.FORTRACE_TEST_DATABASE_URL):null;
if(database && !database.searchParams.has('sslmode')) database.searchParams.set('sslmode','disable');
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3101'],{
  stdio:'inherit',
  env:{
    ...process.env,
    DATABASE_URL:database?.toString() || '',
    CRM_LOGIN:'operator@example.test',CRM_PASSWORD:'isolated-fixture-crm-password-2026',
    LEADS_ENABLED:'true',LEADS_ALLOWED_ORIGINS:origin,LEADS_RATE_SECRET:'isolated-fixture-rate-control-2026',
    LEADS_CLIENT_IP_HEADER:'x-test-client-ip',LEADS_DB_PATH:join(root,'leads.sqlite'),
    SMTP_HOST:'127.0.0.1',SMTP_PORT:String(smtp.server.address().port),SMTP_SECURE:'false',
    SMTP_ALLOW_PLAINTEXT:'true',SMTP_FROM:'site@example.test',LEADS_NOTIFY_TO:'ops@example.test',
    SMTP_USER:'',SMTP_PASSWORD:'',
  },
});
writeFileSync('test-results/runtime.json',JSON.stringify({root}));
for(const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.kill(signal));
server.on('exit',code=>{
  smtp.close();
  rmSync(root,{recursive:true,force:true});
  process.exit(code??0);
});
