const path=require("node:path"),{createRequire}=require("node:module");
const backend=path.resolve(__dirname,"../iots-app/core-portal/backend"),fromBackend=createRequire(path.join(backend,"package.json"));
fromBackend("dotenv").config({path:path.join(backend,".env"),quiet:true});
require("./reset-data.cjs").validateDatabase(process.env);
fromBackend("mysql2/promise").createConnection({host:process.env.DB_HOST,port:3307,user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME,connectTimeout:1500}).then(async db=>{await db.query("SELECT 1");await db.end();}).catch(()=>{process.exitCode=1;});
