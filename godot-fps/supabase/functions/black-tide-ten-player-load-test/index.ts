const SUPABASE_URL=(Deno.env.get("SUPABASE_URL")??"").trim().replace(/\/$/,"");
const SERVICE_ROLE_KEY=(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"").replace(/\s+/g,"");
const PUBLIC_KEY=(Deno.env.get("SUPABASE_ANON_KEY")??SERVICE_ROLE_KEY).replace(/\s+/g,"");
const PLAYER_COUNT=10;
const COMMANDS_PER_PLAYER=60;
const TARGET_INTERVAL_MS=50;

function json(data:unknown,status=200):Response {
  return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
}
function sleep(ms:number):Promise<void> {
  return new Promise(resolve=>setTimeout(resolve,ms));
}
function parseBody(raw:string):any {
  try { return raw?JSON.parse(raw):null; } catch { return raw; }
}
async function request(path:string,options:RequestInit={},key=SERVICE_ROLE_KEY,bearer=SERVICE_ROLE_KEY):Promise<any> {
  const response=await fetch(SUPABASE_URL+path,{
    ...options,
    headers:{
      "apikey":key,
      ...(bearer?{"Authorization":"Bearer "+bearer}:{}),
      "Content-Type":"application/json",
      "Accept":"application/json",
      ...(options.headers??{})
    }
  });
  const raw=await response.text();
  const data=parseBody(raw);
  if(!response.ok) throw new Error("http_"+response.status+":"+String(raw).slice(0,240));
  return data;
}
function percentile(values:number[],p:number):number {
  if(values.length===0) return 0;
  const sorted=[...values].sort((a,b)=>a-b);
  return Number(sorted[Math.min(sorted.length-1,Math.ceil(sorted.length*p)-1)].toFixed(2));
}

Deno.serve(async(req:Request)=>{
  if(req.method!=="POST") return json({ok:false,error:"method_not_allowed"},405);
  if(!SUPABASE_URL||!SERVICE_ROLE_KEY||!PUBLIC_KEY) return json({ok:false,error:"load_test_environment_missing"},503);
  const timestamp=req.headers.get("x-black-tide-timestamp")??"";
  const signature=req.headers.get("x-black-tide-signature")??"";
  if(!/^\d{10}$/.test(timestamp)||!/^[a-f0-9]{64}$/i.test(signature)) return json({ok:false,error:"load_test_signature_missing"},401);

  try {
    const authorized=await request("/rest/v1/rpc/bt_verify_load_test_signature",{
      method:"POST",
      body:JSON.stringify({p_timestamp:timestamp,p_signature:signature})
    });
    if(authorized!==true) return json({ok:false,error:"load_test_signature_rejected"},401);
  } catch(error) {
    return json({ok:false,error:"load_test_authorization_failed",detail:String(error).slice(0,240)},503);
  }

  const users:Array<{id:string;email:string;password:string;accessToken:string;position:any;seq:number}>=[];
  let matchId="";
  let roomCode="";
  const latencies:number[]=[];
  let successful=0;
  let failed=0;
  let firstError="";
  let cleanupErrors=0;
  const started=Date.now();
  let output:Record<string,unknown>={ok:false,error:"load_test_not_completed"};

  try {
    for(let i=0;i<PLAYER_COUNT;i++) {
      const suffix=crypto.randomUUID().replace(/-/g,"");
      const email="bt-load-"+suffix+"@example.invalid";
      const password=crypto.randomUUID()+crypto.randomUUID();
      const created=await request("/auth/v1/admin/users",{
        method:"POST",
        body:JSON.stringify({email,password,email_confirm:true,user_metadata:{black_tide_load_test:true}})
      });
      const id=String(created.id??created.user?.id??"");
      if(!id) throw new Error("auth_admin_create_user_missing_id");
      users.push({id,email,password,accessToken:"",position:null,seq:0});
    }

    const host=users[0].id;
    roomCode="BT"+crypto.randomUUID().replace(/-/g,"").slice(0,6).toUpperCase();
    const createdMatch=await request("/rest/v1/black_tide_matches?select=id",{
      method:"POST",
      headers:{Prefer:"return=representation"},
      body:JSON.stringify({room_code:roomCode,host_user_id:host,status:"waiting",map_id:"harbor",mode:"free_for_all"})
    });
    matchId=String(createdMatch?.[0]?.id??"");
    if(!matchId) throw new Error("match_create_missing_id");

    for(const user of users) {
      const tokenData=await request("/auth/v1/token?grant_type=password",{
        method:"POST",
        body:JSON.stringify({email:user.email,password:user.password})
      },PUBLIC_KEY,"");
      user.accessToken=String(tokenData.access_token??"");
      if(!user.accessToken) throw new Error("auth_password_grant_missing_access_token");
      const joined=await request("/rest/v1/rpc/bt_join_match",{
        method:"POST",
        body:JSON.stringify({p_room_code:roomCode})
      },PUBLIC_KEY,user.accessToken);
      if(joined?.ok===false) throw new Error("player_join_rejected");
    }

    const playerRows=await request("/rest/v1/black_tide_match_players?select=user_id,position&match_id=eq."+encodeURIComponent(matchId));
    if(!Array.isArray(playerRows)||playerRows.length!==PLAYER_COUNT) throw new Error("expected_ten_joined_players");
    for(const user of users) {
      const row=playerRows.find((entry:any)=>String(entry.user_id)===user.id);
      if(!row||!Array.isArray(row.position)) throw new Error("player_spawn_position_missing");
      user.position=row.position;
    }

    const now=new Date().toISOString();
    await request("/rest/v1/black_tide_matches?id=eq."+encodeURIComponent(matchId),{
      method:"PATCH",
      headers:{Prefer:"return=minimal"},
      body:JSON.stringify({status:"active",started_at:now,tick_epoch:now})
    });

    await Promise.all(users.map(async user=>{
      for(let index=0;index<COMMANDS_PER_PLAYER;index++) {
        const tickStarted=performance.now();
        user.seq++;
        try {
          const result=await request("/rest/v1/rpc/bt_match_command",{
            method:"POST",
            body:JSON.stringify({
              p_match_id:matchId,
              p_event_id:crypto.randomUUID(),
              p_client_seq:user.seq,
              p_event:{kind:"position",player_id:user.id,position:user.position,rotation:[0,0,0]}
            })
          },PUBLIC_KEY,user.accessToken);
          if(result?.ok===true) successful++;
          else {
            failed++;
            if(!firstError) firstError=String(result?.error??result?.reason??"server_rejected_command");
          }
        } catch(error) {
          failed++;
          if(!firstError) firstError=String(error).slice(0,240);
        }
        const elapsed=performance.now()-tickStarted;
        latencies.push(elapsed);
        const remaining=TARGET_INTERVAL_MS-elapsed;
        if(remaining>0) await sleep(remaining);
      }
    }));

    const elapsedMs=Date.now()-started;
    output={
      ok:failed===0&&successful===PLAYER_COUNT*COMMANDS_PER_PLAYER,
      match_id:matchId,
      players:PLAYER_COUNT,
      commands_per_player:COMMANDS_PER_PLAYER,
      successful_commands:successful,
      failed_commands:failed,
      throughput_commands_per_second:Number((successful/(elapsedMs/1000)).toFixed(2)),
      average_latency_ms:Number((latencies.reduce((sum,value)=>sum+value,0)/Math.max(1,latencies.length)).toFixed(2)),
      p95_latency_ms:percentile(latencies,0.95),
      max_latency_ms:Number(Math.max(0,...latencies).toFixed(2)),
      elapsed_ms:elapsedMs,
      first_error:firstError
    };
  } catch(error) {
    output={ok:false,error:String(error).slice(0,400),players_created:users.length,successful_commands:successful,failed_commands:failed};
  } finally {
    if(matchId) {
      for(const table of ["black_tide_match_commands","black_tide_match_players","black_tide_matches"]) {
        try {
          const filter=table==="black_tide_matches"?"id":"match_id";
          await request("/rest/v1/"+table+"?"+filter+"=eq."+encodeURIComponent(matchId),{method:"DELETE",headers:{Prefer:"return=minimal"}});
        } catch { cleanupErrors++; }
      }
    }
    for(const user of users) {
      try { await request("/auth/v1/admin/users/"+encodeURIComponent(user.id),{method:"DELETE"}); }
      catch { cleanupErrors++; }
    }
  }
  output.cleanup_errors=cleanupErrors;
  output.ok=output.ok===true&&cleanupErrors===0;
  return json(output,output.ok?200:500);
});
