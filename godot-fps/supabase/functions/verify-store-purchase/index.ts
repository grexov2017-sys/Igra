import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const allowedPlatforms = new Set(["RuStore", "Google Play", "AppGallery"]);

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return Response.json({ error: "method_not_allowed" }, { status: 405, headers: corsHeaders });
  }

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const verifierUrl = Deno.env.get("BLACK_TIDE_STORE_VERIFIER_URL") ?? "";
  const verifierSecret = Deno.env.get("BLACK_TIDE_STORE_VERIFIER_SECRET") ?? "";
  if (!url || !anonKey || !serviceKey || !verifierUrl || !verifierSecret) {
    return Response.json({ verified: false, error: "store_verifier_not_configured" }, { status: 503, headers: corsHeaders });
  }

  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) {
    return Response.json({ verified: false, error: "authentication_required" }, { status: 401, headers: corsHeaders });
  }

  const authClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await authClient.auth.getUser();
  if (authError || !userData.user) {
    return Response.json({ verified: false, error: "invalid_session" }, { status: 401, headers: corsHeaders });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ verified: false, error: "invalid_json" }, { status: 400, headers: corsHeaders });
  }
  const platform = String(body.platform ?? "");
  const purchaseId = String(body.purchase_id ?? "");
  const productId = String(body.product_id ?? "");
  if (!allowedPlatforms.has(platform) || !purchaseId || !productId) {
    return Response.json({ verified: false, error: "invalid_purchase_payload" }, { status: 400, headers: corsHeaders });
  }

  const verificationResponse = await fetch(verifierUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": "Bearer " + verifierSecret,
    },
    body: JSON.stringify({
      platform,
      purchase_id: purchaseId,
      product_id: productId,
      user_id: userData.user.id,
    }),
  });
  if (!verificationResponse.ok) {
    return Response.json({ verified: false, error: "store_provider_verification_failed" }, { status: 502, headers: corsHeaders });
  }
  const verification = await verificationResponse.json();
  if (
    verification.verified !== true ||
    String(verification.purchase_id ?? "") !== purchaseId ||
    String(verification.product_id ?? "") !== productId
  ) {
    return Response.json({ verified: false, error: "receipt_not_valid" }, { status: 403, headers: corsHeaders });
  }

  const allowedGold: Record<string, number> = {
    gold_100: 100,
    gold_550: 550,
    gold_1200: 1200,
    gold_3000: 3000,
  };
  const goldAmount = allowedGold[productId];
  if (!goldAmount || Number(verification.gold_amount) !== goldAmount) {
    return Response.json({ verified: false, error: "product_amount_mismatch" }, { status: 400, headers: corsHeaders });
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: insertError } = await admin.from("black_tide_store_receipts").insert({
    user_id: userData.user.id,
    platform,
    purchase_id: purchaseId,
    product_id: productId,
    gold_amount: goldAmount,
  });
  if (insertError) {
    return Response.json({ verified: false, error: insertError.code === "23505" ? "purchase_already_processed" : "receipt_ledger_write_failed" }, { status: insertError.code === "23505" ? 409 : 500, headers: corsHeaders });
  }

  return Response.json({ verified: true, ok: true, platform, purchase_id: purchaseId, sku: productId, gold: goldAmount }, { headers: corsHeaders });
});
