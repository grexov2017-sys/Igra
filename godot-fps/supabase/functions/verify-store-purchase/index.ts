import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const GOLD_PACKS: Record<string, number> = {gold_100:100,gold_550:550,gold_1200:1200,gold_3000:3000};
const json = (body: unknown, status=200) => Response.json(body,{status,headers:cors});
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
const enc = (value: string) => new TextEncoder().encode(value);
async function sha256(value: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",enc(value)));
  return [...digest].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function googleAccessToken(): Promise<string> {
  const raw=Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON")??"";
  if(!raw) throw new Error("google_play_service_account_not_configured");
  const account=JSON.parse(raw);
  const now=Math.floor(Date.now()/1000);
  const header=b64url(enc(JSON.stringify({alg:"RS256",typ:"JWT"})));
  const claim=b64url(enc(JSON.stringify({iss:account.client_email,scope:"https://www.googleapis.com/auth/androidpublisher",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600})));
  const pem=String(account.private_key).replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
  const binary=atob(pem);
  const keyBytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
  const key=await crypto.subtle.importKey("pkcs8",keyBytes,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
  const unsigned=header+"."+claim;
  const signature=new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,enc(unsigned)));
  const assertion=unsigned+"."+b64url(signature);
  const tokenResponse=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion})});
  const tokenData=await tokenResponse.json();
  if(!tokenResponse.ok||!tokenData.access_token) throw new Error("google_oauth_failed");
  return String(tokenData.access_token);
}
async function verifyGoogle(productId: string, token: string): Promise<{receiptId:string;ackUrl:string;ackToken:string}> {
  const packageName=Deno.env.get("GOOGLE_PLAY_PACKAGE_NAME")??"";
  if(!packageName||!token) throw new Error("google_play_receipt_fields_missing");
  const access=await googleAccessToken();
  const url="https://androidpublisher.googleapis.com/androidpublisher/v3/applications/"+encodeURIComponent(packageName)+"/purchases/products/"+encodeURIComponent(productId)+"/tokens/"+encodeURIComponent(token);
  const response=await fetch(url,{headers:{Authorization:"Bearer "+access}});
  const purchase=await response.json();
  if(!response.ok||Number(purchase.purchaseState)!==0) throw new Error("google_purchase_not_completed");
  if(purchase.productId && String(purchase.productId)!==productId) throw new Error("google_product_mismatch");
  return {receiptId:await sha256(token),ackUrl:url+":acknowledge",ackToken:access};
}
async function verifyRuStore(productId: string, invoiceId: string, userId: string): Promise<{receiptId:string}> {
  const appId=Deno.env.get("RUSTORE_APP_ID")??"";
  const publicToken=Deno.env.get("RUSTORE_PUBLIC_TOKEN")??"";
  if(!appId||!publicToken||!/^\d{1,20}$/.test(invoiceId)) throw new Error("rustore_server_credentials_or_invoice_missing");
  const url="https://public-api.rustore.ru/public/v2/applications/"+encodeURIComponent(appId)+"/invoices/"+encodeURIComponent(invoiceId);
  const headers={"Public-Token":publicToken};
  let response=await fetch(url,{headers});
  let invoice=await response.json();
  if(!response.ok||String(invoice.appId)!==appId) throw new Error("rustore_invoice_not_found");
  if(String(invoice.order?.itemCode??"")!==productId) throw new Error("rustore_product_mismatch");
  if(invoice.appUserId && String(invoice.appUserId)!==userId) throw new Error("rustore_user_mismatch");
  if(String(invoice.invoiceStatus).toLowerCase()==="paid" && invoice.purchaseId) {
    const confirmUrl="https://public-api-m.rustore.ru/public/applications/"+encodeURIComponent(appId)+"/purchases/"+encodeURIComponent(String(invoice.purchaseId))+":confirm";
    const confirm=await fetch(confirmUrl,{method:"PUT",headers});
    if(!confirm.ok) throw new Error("rustore_purchase_confirmation_failed");
    response=await fetch(url,{headers});
    invoice=await response.json();
  }
  const status=String(invoice.invoiceStatus??"").toLowerCase();
  if(!response.ok||!["confirmed","consumed"].includes(status)||invoice.refundDate) throw new Error("rustore_payment_not_finalized");
  const receiptId=String(invoice.purchaseId??"");
  if(receiptId.length<8) throw new Error("rustore_purchase_id_missing");
  return {receiptId};
}
let huaweiAccessCache: {token:string;expiresAt:number}|null=null;
async function huaweiAccessToken(): Promise<string> {
  if(huaweiAccessCache && huaweiAccessCache.expiresAt>Date.now()+60000) return huaweiAccessCache.token;
  const clientId=Deno.env.get("HUAWEI_CLIENT_ID")??"";
  const clientSecret=Deno.env.get("HUAWEI_CLIENT_SECRET")??"";
  if(!clientId||!clientSecret) throw new Error("huawei_appgallery_credentials_not_configured");
  const response=await fetch("https://oauth-login.cloud.huawei.com/oauth2/v3/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"client_credentials",client_id:clientId,client_secret:clientSecret})});
  const data=await response.json();
  if(!response.ok||!data.access_token) throw new Error("huawei_appgallery_oauth_failed");
  const token=String(data.access_token);
  huaweiAccessCache={token,expiresAt:Date.now()+Math.max(60,Number(data.expires_in??3600))*1000};
  return token;
}
async function verifyHuaweiSignature(content:string,signature:string,configuredKey:string):Promise<boolean>{
  const pem=configuredKey.replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s/g,"");
  if(!pem||!signature||!content) return false;
  const keyBytes=Uint8Array.from(atob(pem),ch=>ch.charCodeAt(0));
  const signatureBytes=Uint8Array.from(atob(signature),ch=>ch.charCodeAt(0));
  const key=await crypto.subtle.importKey("spki",keyBytes,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  return await crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,signatureBytes,enc(content));
}
async function verifyHuawei(productId:string,purchaseToken:string):Promise<{receiptId:string;purchaseToken:string;accessToken:string;rootUrl:string}>{
  const appId=Deno.env.get("HUAWEI_APP_ID")??"";
  const publicKey=Deno.env.get("HUAWEI_IAP_PUBLIC_KEY")??"";
  const rootUrl=(Deno.env.get("HUAWEI_IAP_ROOT_URL")??"https://orders-dre.iap.hicloud.com").replace(/\/$/,"");
  const allowedRoots=["https://orders-drcn.iap.hicloud.com","https://orders-dre.iap.hicloud.com","https://orders-dra.iap.hicloud.com","https://orders-drru.iap.hicloud.com","https://orders-at-dre.iap.dbankcloud.com"];
  if(!appId||!publicKey||!allowedRoots.includes(rootUrl)||purchaseToken.length<16) throw new Error("huawei_appgallery_verification_config_or_token_missing");
  const accessToken=await huaweiAccessToken();
  const authorization="Basic "+btoa("APPAT:"+accessToken);
  const response=await fetch(rootUrl+"/applications/purchases/tokens/verify",{method:"POST",headers:{Authorization:authorization,"Content-Type":"application/json; charset=UTF-8",Accept:"application/json"},body:JSON.stringify({purchaseToken,productId})});
  const result=await response.json();
  if(!response.ok||String(result.responseCode)!=="0") throw new Error("huawei_purchase_token_not_verified");
  const signedData=String(result.purchaseTokenData??"");
  const signature=String(result.dataSignature??"");
  if(!await verifyHuaweiSignature(signedData,signature,publicKey)) throw new Error("huawei_purchase_signature_invalid");
  const purchase=JSON.parse(signedData);
  const returnedAppId=String(purchase.applicationIdString??purchase.applicationId??"");
  if(returnedAppId!==appId) throw new Error("huawei_application_mismatch");
  if(String(purchase.productId??"")!==productId||String(purchase.purchaseToken??"")!==purchaseToken) throw new Error("huawei_product_or_token_mismatch");
  if(Number(purchase.purchaseState)!==0||Number(purchase.kind)!==0) throw new Error("huawei_purchase_not_completed_or_not_consumable");
  if(purchase.purchaseType!==undefined) throw new Error("huawei_sandbox_or_promotional_purchase_rejected");
  const receiptId=String(purchase.orderId??"");
  if(receiptId.length<8) throw new Error("huawei_order_id_missing");
  return {receiptId,purchaseToken,accessToken,rootUrl};
}
async function confirmHuawei(purchaseToken:string,productId:string,accessToken:string,rootUrl:string):Promise<boolean>{
  const response=await fetch(rootUrl+"/applications/v2/purchases/confirm",{method:"POST",headers:{Authorization:"Basic "+btoa("APPAT:"+accessToken),"Content-Type":"application/json; charset=UTF-8",Accept:"application/json"},body:JSON.stringify({purchaseToken,productId})});
  const result=await response.json();
  return response.ok&&["0","9"].includes(String(result.responseCode));
}

let samsungAccessCache: {token:string;expiresAt:number}|null=null;
async function samsungAccessToken(): Promise<string> {
  if(samsungAccessCache && samsungAccessCache.expiresAt>Date.now()+60000) return samsungAccessCache.token;
  const serviceAccountId=Deno.env.get("SAMSUNG_SERVICE_ACCOUNT_ID")??"";
  const privateKeyPem=Deno.env.get("SAMSUNG_SERVICE_ACCOUNT_PRIVATE_KEY")??"";
  if(!serviceAccountId||!privateKeyPem) throw new Error("samsung_galaxy_store_service_account_not_configured");
  const now=Math.floor(Date.now()/1000);
  const header=b64url(enc(JSON.stringify({alg:"RS256",typ:"JWT"})));
  const claim=b64url(enc(JSON.stringify({iss:serviceAccountId,scopes:["publishing"],iat:now,exp:now+1200})));
  const pem=privateKeyPem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");
  const keyBytes=Uint8Array.from(atob(pem),ch=>ch.charCodeAt(0));
  const key=await crypto.subtle.importKey("pkcs8",keyBytes,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
  const unsigned=header+"."+claim;
  const signature=new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,enc(unsigned)));
  const jwt=unsigned+"."+b64url(signature);
  const response=await fetch("https://devapi.samsungapps.com/auth/accessToken",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+jwt}});
  const data=await response.json();
  const token=String(data.createdItem?.accessToken??data.accessToken??"");
  if(!response.ok||!token) throw new Error("samsung_access_token_request_failed");
  samsungAccessCache={token,expiresAt:Date.now()+55*60*1000};
  return token;
}
async function verifySamsung(productId:string,purchaseId:string):Promise<{receiptId:string;purchaseId:string;packageName:string}>{
  const packageName=Deno.env.get("SAMSUNG_PACKAGE_NAME")??"org.blacktide.game";
  const itemMapRaw=Deno.env.get("SAMSUNG_ITEM_ID_MAP_JSON")??"";
  const itemMap=itemMapRaw?JSON.parse(itemMapRaw):{};
  const expectedItemId=String(itemMap[productId]??productId);
  if(purchaseId.length<16||purchaseId.length>256) throw new Error("samsung_purchase_id_missing_or_invalid");
  const url="https://iap.samsungapps.com/iap/v6/receipt?purchaseID="+encodeURIComponent(purchaseId);
  const response=await fetch(url,{headers:{Accept:"application/json"}});
  const receipt=await response.json();
  if(!response.ok||String(receipt.status??"").toLowerCase()!=="success") throw new Error("samsung_purchase_not_successful");
  if(String(receipt.mode??"").toUpperCase()!=="PRODUCTION") throw new Error("samsung_test_purchase_rejected");
  if(String(receipt.packageName??"")!==packageName) throw new Error("samsung_package_mismatch");
  if(String(receipt.itemId??"")!==expectedItemId) throw new Error("samsung_product_mismatch");
  if(receipt.cancelDate) throw new Error("samsung_purchase_cancelled");
  return {receiptId:purchaseId,purchaseId,packageName};
}
async function consumeSamsung(purchaseId:string,packageName:string):Promise<boolean>{
  const serviceAccountId=Deno.env.get("SAMSUNG_SERVICE_ACCOUNT_ID")??"";
  if(!serviceAccountId||!Deno.env.get("SAMSUNG_SERVICE_ACCOUNT_PRIVATE_KEY")) return false;
  const token=await samsungAccessToken();
  const url="https://devapi.samsungapps.com/iap/v6/applications/"+encodeURIComponent(packageName)+"/purchases/"+encodeURIComponent(purchaseId);
  const response=await fetch(url,{method:"PATCH",headers:{Authorization:"Bearer "+token,"service-account-id":serviceAccountId,"Content-Type":"application/json"},body:JSON.stringify({action:"consume"})});
  const data=await response.json();
  const item=Array.isArray(data.purchaseItemList)?data.purchaseItemList.find((entry:Record<string,unknown>)=>String(entry.purchaseId??"")===purchaseId):null;
  const status=String(item?.statusCode??"");
  return response.ok&&(status==="0"||status==="4");
}

Deno.serve(async (req: Request): Promise<Response> => {
  if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
  if(req.method!=="POST") return json({error:"method_not_allowed"},405);
  const url=Deno.env.get("SUPABASE_URL")??"";
  const anon=Deno.env.get("SUPABASE_ANON_KEY")??"";
  const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
  const authorization=req.headers.get("Authorization")??"";
  if(!url||!anon||!service||!authorization.startsWith("Bearer ")) return json({error:"configuration_or_auth_missing"},401);
  const userClient=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await userClient.auth.getUser();
  if(error||!data.user) return json({error:"invalid_session"},401);
  let body: Record<string,unknown>;
  try{body=await req.json();}catch{return json({error:"invalid_json"},400);}
  const platform=String(body.platform??"");
  const productId=String(body.product_id??"");
  if(!(productId in GOLD_PACKS)) return json({error:"unknown_product"},400);
  try {
    let receiptId="";
    let googleAck: {ackUrl:string;ackToken:string}|null=null;
    let huaweiAck: {purchaseToken:string;accessToken:string;rootUrl:string}|null=null;
    let samsungAck: {purchaseId:string;packageName:string}|null=null;
    if(platform==="Google Play") {
      const verified=await verifyGoogle(productId,String(body.purchase_token??""));
      receiptId=verified.receiptId;
      googleAck={ackUrl:verified.ackUrl,ackToken:verified.ackToken};
    } else if(platform==="RuStore") {
      const verified=await verifyRuStore(productId,String(body.invoice_id??body.purchase_id??""),data.user.id);
      receiptId=verified.receiptId;
    } else if(platform==="AppGallery"||platform==="Huawei AppGallery") {
      const verified=await verifyHuawei(productId,String(body.purchase_token??""));
      receiptId=verified.receiptId;
      huaweiAck={purchaseToken:verified.purchaseToken,accessToken:verified.accessToken,rootUrl:verified.rootUrl};
    } else if(platform==="Galaxy Store"||platform==="Samsung Galaxy Store") {
      const verified=await verifySamsung(productId,String(body.purchase_id??body.purchase_uuid??""));
      receiptId=verified.receiptId;
      samsungAck={purchaseId:verified.purchaseId,packageName:verified.packageName};
    } else {
      return json({error:"platform_server_verification_not_configured"},501);
    }
    const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:wallet,error:walletError}=await admin.rpc("bt_iap_apply_verified",{p_user_id:data.user.id,p_platform:platform,p_purchase_id:receiptId,p_product_id:productId});
    if(walletError||!wallet||wallet.ok!==true) return json({error:"atomic_wallet_grant_failed"},409);
    let acknowledged=true;
    if(huaweiAck) {
      acknowledged=await confirmHuawei(huaweiAck.purchaseToken,productId,huaweiAck.accessToken,huaweiAck.rootUrl);
    }
    if(googleAck) {
      const ack=await fetch(googleAck.ackUrl,{method:"POST",headers:{Authorization:"Bearer "+googleAck.ackToken,"Content-Type":"application/json"},body:"{}"});
      acknowledged=ack.ok||ack.status===409;
    }
    if(samsungAck) {
      try { acknowledged=await consumeSamsung(samsungAck.purchaseId,samsungAck.packageName); }
      catch { acknowledged=false; }
    }
    return json({ok:true,verified:true,platform,product_id:productId,gold:GOLD_PACKS[productId],wallet,acknowledged});
  } catch(error) {
    return json({error:"receipt_verification_failed",reason:error instanceof Error?error.message:"unknown"},409);
  }
});
