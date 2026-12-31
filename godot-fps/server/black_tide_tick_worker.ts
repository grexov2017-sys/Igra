const url=(Deno.env.get("SUPABASE_URL")??"").trim().replace(/\/$/,"");
const key=(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"").replace(/\s+/g,"");
const intervalMs=50;
if(!url||!key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
let tickCount=0;
let consecutiveFailures=0;
let nextTick=performance.now();
console.log("BLACK TIDE authoritative tick worker starting at 20 Hz");
while(true){
  nextTick+=intervalMs;
  const started=performance.now();
  try{
    const response=await fetch(url+"/rest/v1/rpc/bt_server_tick_all",{
      method:"POST",
      headers:{"apikey":key,"Content-Type":"application/json",...(key.startsWith("sb_secret_")?{}:{"Authorization":"Bearer "+key})},
      body:"{}",
      signal:AbortSignal.timeout(4000)
    });
    const result=await response.json();
    if(!response.ok||result?.ok!==true) throw new Error("tick_rpc_http_"+response.status);
    tickCount++;
    consecutiveFailures=0;
    if(tickCount%1200===0) console.log(JSON.stringify({ticks:tickCount,active_matches:result.active_matches_touched,max_server_tick:result.max_server_tick,elapsed_ms:Math.round(performance.now()-started)}));
  }catch(error){
    consecutiveFailures++;
    console.error(JSON.stringify({tick:tickCount,failures:consecutiveFailures,error:String(error)}));
    if(consecutiveFailures>=5) await new Promise(resolve=>setTimeout(resolve,1000));
  }
  const remaining=nextTick-performance.now();
  if(remaining>0) await new Promise(resolve=>setTimeout(resolve,remaining));
  else if(remaining < -250) nextTick=performance.now();
}
