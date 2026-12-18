export function postgresOptions(env?:NodeJS.ProcessEnv):{
  connectionString:string;
  ssl:false | {rejectUnauthorized:true;ca?:string;servername?:string};
};
export function postgresFailure(error:unknown):string;
