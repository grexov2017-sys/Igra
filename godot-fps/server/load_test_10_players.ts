const url=(Deno.env.get("SUPABASE_URL")??"").replace(/\/$/,"");
const key=Deno.env.get("SUPABASE_ANON_KEY")??"";
const matchId=Deno.env.get("BLACK_TIDE_LOAD_MATCH_ID")??"";
const duration=Math.max(10,Math.min(180,Number(Deno.env.get("BLACK_TIDE_LOAD_DURATION_SECONDS")??"30")));
const tokens=Array.from({length:10},(_,i)=>Deno.env.get("BLACK_TIDE_LOAD_USER_TOKEN_"+(i+1))??"");
if(!url||!key||!matchId||tokens.some(t=>!t)) throw new Error("Provide Supabase URL/key, match ID and all ten BLACK_TIDE_LOAD_USER_TOKEN_1..10 values");
const headers=(token:string)=>({"apikey":key,"Authorization":"Bearer "+token,"Content-Type":"application/json"});
async function rpc(token:string,name:string,body:unknown){
  const started=performance.now();
  const response=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:headers(token),body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
  const text=await response.text();
  let parsed:unknown; try{parsed=JSON.parse(text);}catch{parsed=text;}
  if(!response.ok) throw new Error(name+"_http_"+response.status+":"+text.slice(0,250));
  return {data:parsed,latency:performance.now()-started};
}
type Client={token:string;userId:string;seq:number;position:number[];rotation:number[];latencies:number[];failures:number};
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
if(failures>0||samples.length<rounds*10*0.98||tickRate<18||workerHz<18||workerHeartbeatAgeMs>500) Deno.exit(1);
console.log("BLACK TIDE TEN-PLAYER LOAD TEST PASSED");
