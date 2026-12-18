import { closePostgres } from '../src/lib/postgres-store.mjs';
import { purgeLeads, readLead } from '../src/lib/lead-store.mjs';

const [command,value]=process.argv.slice(2);
if(command==='read' && /^[\da-f-]{36}$/i.test(value ?? '')) {
  const lead=await readLead(value);
  if(lead) console.log(JSON.stringify(lead,null,2));
  else process.exitCode=1;
} else if(command==='purge' && Number.isSafeInteger(Number(value)) && Number(value)>0) {
  console.log(await purgeLeads(Number(value)));
} else {
  console.error('Использование: lead-access.mjs read UUID | purge ДНИ');
  process.exitCode=1;
}

await closePostgres();
