import {Pool} from "@neondatabase/serverless";
export interface SqlExecutor {
 query<T=Record<string,unknown>>(sql:string,params?:any[]):Promise<{rows:T[]}>;
 exec(sql:string):Promise<unknown>;
}
export interface Database extends SqlExecutor {
 transaction<T>(run:(tx:SqlExecutor)=>Promise<T>):Promise<T>;
}
export function onlineDatabase(connectionString:string,initializationConnection=connectionString){
 const pool=new Pool({connectionString,max:3,idleTimeoutMillis:1000,connectionTimeoutMillis:10000});
 // Each request closes idle sockets quickly; all statements in a transaction use one client.
 pool.on("error",()=>console.error("Database connection interrupted"));
 const db:Database={
  async query<T>(sql:string,params?:any[]){const result=await pool.query(sql,params);return {rows:result.rows as T[]};},
  async exec(sql:string){await pool.query(sql);},
  async transaction<T>(run:(tx:SqlExecutor)=>Promise<T>){
   const client=await pool.connect();
   try{
    await client.query("begin");
    const tx:SqlExecutor={async query<R>(sql:string,params?:any[]){return {rows:(await client.query(sql,params)).rows as R[]};},async exec(sql:string){await client.query(sql);}};
    const result=await run(tx);await client.query("commit");return result;
   }catch(error){await client.query("rollback");throw error;}finally{client.release();}
  }
 };
 async function initialize<T>(run:()=>Promise<T>){
  const locks=new Pool({connectionString:initializationConnection,max:1,connectionTimeoutMillis:10000});
  const lock=await locks.connect();
  try{await lock.query("select pg_advisory_lock(74061903)");return await run();}
  finally{try{await lock.query("select pg_advisory_unlock(74061903)");}finally{lock.release();await locks.end();}}
 }
 return {db,initialize,close:()=>pool.end()};
}
