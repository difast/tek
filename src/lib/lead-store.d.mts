import type { validateLead } from './lead-validation';
type Lead = NonNullable<ReturnType<typeof validateLead>['data']>;
export function allowAttempt(client: string): Promise<boolean>;
export function saveLead(lead: Lead): Promise<'saved' | 'duplicate' | 'conflict'>;
export function notifyLead(id: string): Promise<'unconfigured' | 'skipped' | 'sent' | 'deferred'>;
