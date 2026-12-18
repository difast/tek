import { isIP } from 'node:net';

function configError(code) {
  return Object.assign(new Error('Invalid PostgreSQL configuration'),{code});
}

export function postgresOptions(env=process.env) {
  let url;
  try { url=new URL(env.DATABASE_URL); }
  catch { throw configError('DB_INVALID_URL'); }
  if(!['postgres:','postgresql:'].includes(url.protocol) || !url.hostname)
    throw configError('DB_INVALID_URL');

  const mode=env.DATABASE_SSL_MODE?.trim() || url.searchParams.get('sslmode') || 'verify-full';
  if(!['disable','verify-full','require'].includes(mode))
    throw configError('DB_INVALID_SSL_MODE');
  // Keep TLS options under application control when pg parses the connection string.
  for(const parameter of ['ssl','sslmode','sslrootcert','sslcert','sslkey','uselibpqcompat']) {
    url.searchParams.delete(parameter);
  }

  const hostaddr=env.DATABASE_HOSTADDR?.trim();
  const servername=url.hostname;
  if(hostaddr) {
    if(!isIP(hostaddr) || (mode!=='disable' && isIP(servername.replace(/^\[|\]$/g,''))))
      throw configError('DB_INVALID_HOSTADDR');
    url.searchParams.delete('host');
    url.hostname=isIP(hostaddr)===6?`[${hostaddr}]`:hostaddr;
  }
  const ca=env.DATABASE_CA_CERT?.trim().replace(/\\n/g,'\n');
  return {
    connectionString:url.toString(),
    ssl:mode==='disable'?false:{rejectUnauthorized:true,...(ca?{ca}:{}),...(hostaddr?{servername}:{})},
  };
}

export function postgresFailure(error) {
  const code=error?.code;
  if(typeof code==='string' && /^(?:DB_[A-Z_]+|[0-9A-Z]{5}|E[A-Z_]+|CERT_[A-Z_]+|UNABLE_[A-Z_]+|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN)$/.test(code))
    return code;
  const message=typeof error?.message==='string'?error.message:'';
  if(/timeout expired|connection timeout|timeout due to inactivity/i.test(message)) return 'DB_CONNECTION_TIMEOUT';
  if(/does not support SSL|error establishing an SSL connection/i.test(message)) return 'DB_TLS_UNAVAILABLE';
  return 'DB_UNKNOWN';
}
