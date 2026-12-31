import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response("ok", {headers:cors});
  if (req.method !== "POST") return Response.json({error:"method_not_allowed"},{status:405,headers:cors});
  const url=Deno.env.get("SUPABASE_URL")??""; const anon=Deno.env.get("SUPABASE_ANON_KEY")??""; const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
  const auth=req.headers.get("Authorization")??"";
  if (!url || !anon || !service || !auth.startsWith("Bearer ")) return Response.json({error:"configuration_or_auth_missing"},{status:401,headers:cors});
  const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await userClient.auth.getUser(); if(error||!data.user) return Response.json({error:"invalid_session"},{status:401,headers:cors});
  let body: Record<string,unknown>; try{body=await req.json();}catch{return Response.json({error:"invalid_json"},{status:400,headers:cors});}
  const tx=String(body.tx_id??""); const currency=String(body.currency??""); const amount=Number(body.amount); const reason=String(body.reason??"");
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(tx)||!["credits","gold"].includes(currency)||!Number.isSafeInteger(amount)||amount>=0||Math.abs(amount)>1000000||!["store_purchase","case_purchase"].includes(reason)) return Response.json({error:"invalid_transaction"},{status:400,headers:cors});
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:applied,error:applyError}=await admin.rpc("bt_wallet_apply",{p_tx_id:tx,p_user_id:data.user.id,p_kind:reason,p_delta_credits:currency==="credits"?amount:0,p_delta_gold:currency==="gold"?amount:0});
  if(applyError) return Response.json({error:"wallet_apply_failed",details:applyError.message},{status:409,headers:cors});
  return Response.json({ok:true,tx_id:tx,result:applied},{headers:cors});
});
