import { closePostgres } from '../src/lib/postgres-store.mjs';
import { notificationConfigured, notifyLead, pendingIds } from '../src/lib/lead-store.mjs';

if(!notificationConfigured()) {
  console.error('Укажите SMTP_HOST, SMTP_FROM и LEADS_NOTIFY_TO.');
  process.exitCode=1;
} else {
  for(const id of await pendingIds()) {
    const result=await notifyLead(id);
    if(result==='deferred') process.exitCode=1;
  }
}

await closePostgres();
