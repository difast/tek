import { requireCrm } from '@/lib/crm';
import { Reports } from './reports';

export default async function Dashboard({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const actor=await requireCrm();
  return <Reports actor={actor} params={await searchParams} view="dashboard"/>;
}
