export function postgresOptions(env?:NodeJS.ProcessEnv):{
  connectionString:string;
  ssl:false | {rejectUnauthorized:boolean};
};
export function postgresFailure(error:unknown):string;
