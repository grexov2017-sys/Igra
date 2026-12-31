const SUPABASE_URL=(Deno.env.get("SUPABASE_URL")??"").trim().replace(/\/$/,"");
const SERVICE_ROLE_KEY=(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"").replace(/\s+/g,"");
const TICK_INTERVAL_MS=50;

function json(data:unknown,status=200):Response {
  return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
}
function sleep(ms:number):Promise<void> {
  return new Promise(resolve=>setTimeout(resolve,ms));
}
async function rpc(name:string,args:Record<string,unknown>):Promise<any> {
  const response=await fetch(SUPABASE_URL+"/rest/v1/rpc/"+name,{
    method:"POST",
    headers:{
      "apikey":SERVICE_ROLE_KEY,
      "Authorization":"Bearer "+SERVICE_ROLE_KEY,
      "Content-Type":"application/json",
      "Accept":"application/json"
    },
    body:JSON.stringify(args),
    signal:AbortSignal.timeout(5000)
  });
  const body=await response.text();
  let parsed:unknown=null;
  try { parsed=body?JSON.parse(body):null; } catch { parsed=body; }
  if(!response.ok) throw new Error("rpc_"+name+"_http_"+response.status+":"+String(body).slice(0,240));
  return parsed;
}

Deno.serve(async(req:Request)=>{
  if(req.method!=="POST") return json({ok:false,error:"method_not_allowed"},405);
  if(!SUPABASE_URL||!SERVICE_ROLE_KEY) return json({ok:false,error:"tick_worker_environment_missing"},503);

  const timestamp=req.headers.get("x-black-tide-timestamp")??"";
  const signature=req.headers.get("x-black-tide-signature")??"";
  if(!/^\d{10}$/.test(timestamp)||!/^[a-f0-9]{64}$/i.test(signature)) {
    return json({ok:false,error:"worker_signature_missing"},401);
  }

  let body:Record<string,unknown>={};
  try { body=await req.json(); } catch { return json({ok:false,error:"invalid_json"},400); }

  const requested=Number(body.duration_ms??59000);
  const durationMs=Math.min(59000,Math.max(1000,Number.isFinite(requested)?Math.trunc(requested):59000));
  let claim:any;
  try {
    claim=await rpc("bt_claim_tick_worker",{p_timestamp:timestamp,p_duration_ms:durationMs,p_signature:signature});
  } catch(error) {
    return json({ok:false,error:"worker_claim_failed",detail:String(error).slice(0,240)},503);
  }
  if(!claim?.ok||!claim?.run_id) return json({ok:false,error:String(claim?.reason??"worker_lease_unavailable")},409);

  const runId=String(claim.run_id);
  const started=Date.now();
  const deadline=started+durationMs;
  let rpcCalls=0;
  let errors=0;
  let lastError="";

  try {
    while(Date.now()<deadline) {
      const tickStarted=Date.now();
      try {
        const result=await rpc("bt_server_tick_all",{});
        if(result?.ok===true) rpcCalls++;
        else {
          errors++;
          lastError="tick_rpc_returned_not_ok";
        }
      } catch(error) {
        errors++;
        lastError=String(error).slice(0,240);
      }
      const remaining=TICK_INTERVAL_MS-(Date.now()-tickStarted);
      if(remaining>0&&Date.now()+remaining<deadline) await sleep(remaining);
    }
  } finally {
    try {
      await rpc("bt_release_tick_worker",{p_run_id:runId});
    } catch(error) {
      errors++;
      lastError="lease_release_failed:"+String(error).slice(0,180);
    }
  }

  const elapsedMs=Date.now()-started;
  const observedRpcRate=elapsedMs>0?Number((rpcCalls/(elapsedMs/1000)).toFixed(2)):0;
  return json({ok:errors===0,run_id:runId,rpc_calls:rpcCalls,errors,elapsed_ms:elapsedMs,target_tick_rate:20,observed_rpc_rate:observedRpcRate,last_error:lastError},errors===0?200:503);
});
