import { expect, test } from '@playwright/test';
import { postgresFailure, postgresOptions } from '../src/lib/postgres-options.mjs';

test('a Timeweb URL can use a private destination and keep TLS identity',()=>{
  const options=postgresOptions({
    DATABASE_URL:'postgresql://app:synthetic%3A%25@db.example.test:5432/test?sslmode=verify-full',
    DATABASE_HOSTADDR:'192.0.2.4',
    DATABASE_CA_CERT:'BEGIN\\nPLACEHOLDER\\nEND',
  });
  const url=new URL(options.connectionString);
  expect(url.hostname).toBe('192.0.2.4');
  expect(url.password).toBe('synthetic%3A%25');
  expect(url.pathname).toBe('/test');
  expect(url.searchParams.has('sslmode')).toBe(false);
  expect(options.ssl).toEqual({rejectUnauthorized:true,servername:'db.example.test',ca:'BEGIN\nPLACEHOLDER\nEND'});
});

test('untrusted TLS settings fail or are stripped and error logs omit connection details',()=>{
  expect(postgresOptions({DATABASE_URL:'postgres://db.example.test/test?ssl=no-verify'}).ssl).toEqual({rejectUnauthorized:true});
  expect(()=>postgresOptions({DATABASE_URL:'postgres://db.example.test/test?sslmode=no-verify'})).toThrow();
  expect(()=>postgresOptions({DATABASE_URL:'postgres://db.example.test/test',DATABASE_HOSTADDR:'invalid'})).toThrow();
  expect(postgresFailure({code:'28P01',message:'private details'})).toBe('28P01');
  expect(postgresFailure({message:'postgres://private-data'})).toBe('DB_UNKNOWN');
  expect(postgresFailure({message:'Connection terminated due to connection timeout'})).toBe('DB_CONNECTION_TIMEOUT');
});
