const url=(Deno.env.get("SUPABASE_URL")??"").trim().replace(/\/$/,"");
const key=(Deno.env.get("SUPABASE_ANON_KEY")??"").replace(/\s+/g,"");
const serviceKey=(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"").replace(/\s+/g,"");
const duration=Math.max(10,Math.min(180,Number(Deno.env.get("BLACK_TIDE_LOAD_DURATION_SECONDS")??"30")));
if(!url||!key) throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY are required");
const headers=(token:string)=>({"apikey":key,"Authorization":"Bearer "+token,"Content-Type":"application/json"});
const adminHeaders:Record<string,string>={"apikey":serviceKey,"Content-Type":"application/json",...(serviceKey.startsWith("sb_secret_")?{}:{"Authorization":"Bearer "+serviceKey})};
async function rpc(token:string,name:string,body:unknown){
  const started=performance.now();
  const response=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:headers(token),body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
  const text=await response.text();
  let parsed:unknown; try{parsed=JSON.parse(text);}catch{parsed=text;}
  if(!response.ok) throw new Error(name+"_http_"+response.status+":"+text.slice(0,250));
  return {data:parsed,latency:performance.now()-started};
}
async function adminFetch(path:string,init:RequestInit={}):Promise<Response>{
  return await fetch(url+path,{...init,headers:{...adminHeaders,...(init.headers as Record<string,string>|undefined)},signal:AbortSignal.timeout(10000)});
}
type Provisioned={tokens:string[];userIds:string[];matchId:string;roomCode:string};
async function provisionTenPlayers():Promise<Provisioned>{
  if(!serviceKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for automatic ten-player provisioning");
  const userIds:string[]=[];
  const tokens:string[]=[];
  let matchId="";
  let roomCode="";
  const runId=(Deno.env.get("GITHUB_RUN_ID")??crypto.randomUUID()).replace(/[^a-zA-Z0-9]/g,"").slice(-10);
  try{
    for(let i=1;i<=10;i++){
      const email="bt-load-"+runId+"-"+i+"@example.com";
      const password=crypto.randomUUID()+"A9!";
      const created=await adminFetch("/auth/v1/admin/users",{method:"POST",body:JSON.stringify({email,password,email_confirm:true,user_metadata:{black_tide_load_test:true,run_id:runId}})});
      const createdText=await created.text();
      if(!created.ok) throw new Error("temporary_user_create_failed_"+created.status+":"+createdText.slice(0,200));
      const user=JSON.parse(createdText) as Record<string,any>;
      const userId=String(user.id??"");
      if(!userId) throw new Error("temporary_user_id_missing");
      userIds.push(userId);
      const signed=await fetch(url+"/auth/v1/token?grant_type=password",{method:"POST",headers:{"apikey":key,"Content-Type":"application/json"},body:JSON.stringify({email,password}),signal:AbortSignal.timeout(10000)});
      const signedText=await signed.text();
      if(!signed.ok) throw new Error("temporary_user_signin_failed_"+signed.status+":"+signedText.slice(0,200));
      const session=JSON.parse(signedText) as Record<string,any>;
      if(!session.access_token) throw new Error("temporary_user_access_token_missing");
      tokens.push(String(session.access_token));
    }
    roomCode=crypto.randomUUID().replace(/-/g,"").slice(0,6).toUpperCase();
    const inserted=await adminFetch("/rest/v1/black_tide_matches",{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify({room_code:roomCode,host_user_id:userIds[0],status:"waiting",map_id:"harbor",mode:"free_for_all"})});
    const insertedText=await inserted.text();
    if(!inserted.ok) throw new Error("temporary_match_create_failed_"+inserted.status+":"+insertedText.slice(0,250));
    const matchRows=JSON.parse(insertedText) as Array<Record<string,any>>;
    matchId=String(matchRows[0]?.id??"");
    if(!matchId) throw new Error("temporary_match_id_missing");
    for(const token of tokens){
      const joined=await rpc(token,"bt_join_match",{p_room_code:roomCode});
      if(typeof joined.data!=="string" && !joined.data) throw new Error("temporary_player_join_failed");
    }
    const activated=await adminFetch("/rest/v1/black_tide_matches?id=eq."+encodeURIComponent(matchId),{method:"PATCH",body:JSON.stringify({status:"active",started_at:new Date().toISOString()})});
    if(!activated.ok) throw new Error("temporary_match_activation_failed_"+activated.status+":"+(await activated.text()).slice(0,200));
    return {tokens,userIds,matchId,roomCode};
  }catch(error){
    if(matchId) await adminFetch("/rest/v1/black_tide_matches?id=eq."+encodeURIComponent(matchId),{method:"DELETE"}).catch(()=>{});
    for(const id of userIds) await adminFetch("/auth/v1/admin/users/"+encodeURIComponent(id),{method:"DELETE"}).catch(()=>{});
    throw error;
  }
}
async function cleanupTemporaryMatch(test:Provisioned){
  if(test.matchId) {
    for(const table of ["black_tide_grenade_states","black_tide_match_commands","black_tide_match_players"]){
      const child=await adminFetch("/rest/v1/"+table+"?match_id=eq."+encodeURIComponent(test.matchId),{method:"DELETE"});
      if(!child.ok) console.error("temporary_child_cleanup_failed",table,child.status,(await child.text()).slice(0,200));
    }
    const deleted=await adminFetch("/rest/v1/black_tide_matches?id=eq."+encodeURIComponent(test.matchId),{method:"DELETE"});
    if(!deleted.ok) console.error("temporary_match_cleanup_failed",deleted.status,(await deleted.text()).slice(0,200));
  }
  for(const id of test.userIds){
    const deleted=await adminFetch("/auth/v1/admin/users/"+encodeURIComponent(id),{method:"DELETE"});
    if(!deleted.ok) console.error("temporary_user_cleanup_failed",id,deleted.status,(await deleted.text()).slice(0,200));
  }
}
type Client={token:string;userId:string;seq:number;position:number[];rotation:number[];latencies:number[];failures:number};
let provisioned:Provisioned|null=null;
let tokens=Array.from({length:10},(_,i)=>Deno.env.get("BLACK_TIDE_LOAD_USER_TOKEN_"+(i+1))??"");
let matchId=Deno.env.get("BLACK_TIDE_LOAD_MATCH_ID")??"";
let manual=Boolean(matchId&&tokens.every(t=>t));
let failure:unknown=null;
try{
  if(!manual){
    provisioned=await provisionTenPlayers();
    tokens=provisioned.tokens;
    matchId=provisioned.matchId;
    console.log("Created isolated ten-player BLACK TIDE test match",provisioned.roomCode);
  }
  const clients:Client[]=[];
  for(let i=0;i<10;i++){
    const result=await rpc(tokens[i],"bt_match_snapshot",{p_match_id:matchId});
    const snap=result.data as Record<string,any>;
    if(!snap.ok||!Array.isArray(snap.players)||snap.players.length!==10) throw new Error("Load test requires one active match with exactly ten players");
    const self=snap.self as Record<string,any>;
    clients.push({token:tokens[i],userId:String(self.user_id),seq:Number(snap.last_client_seq??0)+1,position:(self.position??[0,2,8]).map(Number),rotation:(self.rotation??[0,0,0]).map(Number),latencies:[],failures:0});
  }
  if(new Set(clients.map(c=>c.userId)).size!==10) throw new Error("Ten distinct authenticated users are required");
  const initial=await rpc(tokens[0],"bt_match_snapshot",{p_match_id:matchId});
  const initialSnapshot=initial.data as Record<string,any>;
  const startTick=Number(initialSnapshot.server_tick??0);
  const startWorkerCounter=Number(initialSnapshot.tick_worker_counter??0);
  const started=Date.now();
  let rounds=0;
  while((Date.now()-started)<duration*1000){
    await Promise.all(clients.map(async(client)=>{
      const event={kind:"position",player_id:client.userId,position:client.position,rotation:client.rotation,animation:"idle",client_seq:client.seq,event_id:crypto.randomUUID()};
      try{
        const response=await rpc(client.token,"bt_match_command",{p_match_id:matchId,p_event_id:event.event_id,p_client_seq:client.seq,p_event:event});
        if(!(response.data as Record<string,any>).ok) throw new Error("command_not_acknowledged");
        client.latencies.push(response.latency); client.seq++;
      }catch(error){client.failures++;console.error("player",client.userId,String(error));}
    }));
    rounds++;
    await new Promise(resolve=>setTimeout(resolve,500));
  }
  const final=await rpc(tokens[0],"bt_match_snapshot",{p_match_id:matchId});
  const finalSnapshot=final.data as Record<string,any>;
  const endTick=Number(finalSnapshot.server_tick??0);
  const endWorkerCounter=Number(finalSnapshot.tick_worker_counter??0);
  const workerHeartbeat=finalSnapshot.tick_worker_heartbeat_at?Date.parse(String(finalSnapshot.tick_worker_heartbeat_at)):0;
  const samples=clients.flatMap(c=>c.latencies).sort((a,b)=>a-b);
  const percentile=(p:number)=>samples.length?samples[Math.min(samples.length-1,Math.floor((samples.length-1)*p))]:0;
  const failures=clients.reduce((sum,c)=>sum+c.failures,0);
  const elapsed=(Date.now()-started)/1000;
  const tickRate=(endTick-startTick)/elapsed;
  const workerHz=(endWorkerCounter-startWorkerCounter)/elapsed;
  const workerHeartbeatAgeMs=workerHeartbeat?Date.now()-workerHeartbeat:Number.POSITIVE_INFINITY;
  const report={players:10,duration_seconds:Number(elapsed.toFixed(2)),rounds,commands_expected:rounds*10,commands_acknowledged:samples.length,failures,tick_start:startTick,tick_end:endTick,observed_tick_hz:Number(tickRate.toFixed(2)),tick_worker_counter_start:startWorkerCounter,tick_worker_counter_end:endWorkerCounter,observed_worker_hz:Number(workerHz.toFixed(2)),worker_heartbeat_age_ms:Number.isFinite(workerHeartbeatAgeMs)?Math.round(workerHeartbeatAgeMs):null,rpc_latency_ms:{p50:Number(percentile(.50).toFixed(1)),p95:Number(percentile(.95).toFixed(1)),p99:Number(percentile(.99).toFixed(1)),max:Number((samples.at(-1)??0).toFixed(1))}};
  console.log(JSON.stringify(report,null,2));
  if(failures>0||samples.length<rounds*10*0.98||tickRate<18||workerHz<18||workerHeartbeatAgeMs>500) failure=new Error("BLACK TIDE ten-player load thresholds were not met");
  else console.log("BLACK TIDE TEN-PLAYER LOAD TEST PASSED");
}catch(error){failure=error;}
finally{if(provisioned) await cleanupTemporaryMatch(provisioned);}
if(failure) throw failure;
