const configuredCounter = process.env.NEXT_PUBLIC_METRIKA_ID?.trim() ?? '115228203';

const numericCounter = Number(configuredCounter);
export const metrikaId = /^\d+$/.test(configuredCounter) && Number.isSafeInteger(numericCounter) && numericCounter > 0 ? numericCounter : null;
export const analyticsConsentKey = 'fortrace-analytics-consent-v2';
export const callTrackingUrl = process.env.NEXT_PUBLIC_CALLTRACKING_SCRIPT_URL;
export const analyticsEnabled = Boolean(metrikaId || callTrackingUrl?.startsWith('https://'));
