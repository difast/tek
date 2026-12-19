import { crmPrincipal } from '@/lib/crm';
import { uuid } from '@/lib/tms/validation';
import { readFile } from '@/lib/tms/files';

export async function GET(_request:Request,{params}:{params:Promise<{area:string;id:string;file:string}>}) {
  const actor=await crmPrincipal();
  if(!actor) return new Response('Unauthorized',{status:401});
  const {area,id,file}=await params;
  if(!uuid.safeParse(id).success||!uuid.safeParse(file).success) return new Response('Not found',{status:404});
  const saved=await readFile(actor,area,id,file);
  if(!saved) return new Response('Not found',{status:404});
  const name=encodeURIComponent(saved.name).replace(/[!'()*]/g,part=>'%'+part.charCodeAt(0).toString(16));
  return new Response(new Uint8Array(saved.content),{headers:{
    'Content-Type':saved.media_type,'Content-Disposition':`attachment; filename*=UTF-8''${name}`,
    'Content-Security-Policy':"default-src 'none'; sandbox",'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
  }});
}
