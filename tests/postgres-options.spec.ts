import { expect, test } from '@playwright/test';
import { postgresFailure, postgresOptions } from '../src/lib/postgres-options.mjs';

test('private PostgreSQL connection uses only DATABASE_URL',()=>{
  const options=postgresOptions({
    DATABASE_URL:'postgresql://app:synthetic%3A%25%7C!@192.0.2.4:5432/test?sslmode=require',
    DATABASE_HOSTADDR:'obsolete-address',
    DATABASE_SSL_MODE:'verify-full',
    DATABASE_CA_CERT:'obsolete-certificate',
  });
  const url=new URL(options.connectionString);
  expect(url.hostname).toBe('192.0.2.4');
  expect(url.password).toBe('synthetic%3A%25%7C!');
  expect(url.pathname).toBe('/test');
  expect(url.searchParams.has('sslmode')).toBe(false);
  expect(options.ssl).toEqual({rejectUnauthorized:false});
});

test('explicit and default TLS modes preserve their behavior',()=>{
  const url='postgres://db.example.test/test';
  expect(postgresOptions({DATABASE_URL:url}).ssl).toEqual({rejectUnauthorized:true});
  expect(postgresOptions({DATABASE_URL:`${url}?sslmode=verify-full`}).ssl).toEqual({rejectUnauthorized:true});
  expect(postgresOptions({DATABASE_URL:`${url}?sslmode=disable`}).ssl).toBe(false);
  expect(postgresOptions({DATABASE_URL:`${url}?ssl=no-verify`}).ssl).toEqual({rejectUnauthorized:true});
  expect(()=>postgresOptions({DATABASE_URL:`${url}?sslmode=no-verify`})).toThrow();
});

test('error logs omit connection details',()=>{
  expect(postgresFailure({code:'28P01',message:'private details'})).toBe('28P01');
  expect(postgresFailure({message:'postgres://private-data'})).toBe('DB_UNKNOWN');
  expect(postgresFailure({message:'Connection terminated due to connection timeout'})).toBe('DB_CONNECTION_TIMEOUT');
});
