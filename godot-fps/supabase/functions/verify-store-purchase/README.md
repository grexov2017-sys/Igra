# Store receipt verification

The `verify-store-purchase` Edge Function verifies receipts server-side and then calls `bt_iap_apply_verified`, which records the receipt and credits gold in one database transaction. A repeated receipt is idempotent and cannot be credited to a different account.

Required Supabase Edge Function secrets:
- `GOOGLE_PLAY_PACKAGE_NAME`
- `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` — service-account JSON with Android Publisher access to this app
- `RUSTORE_APP_ID`
- `RUSTORE_PUBLIC_TOKEN` — RuStore Public API JWE token with invoice-view and purchase-confirm permissions
- `HUAWEI_APP_ID`
- `HUAWEI_CLIENT_ID` and `HUAWEI_CLIENT_SECRET` — AppGallery Connect IAP app-level credentials
- `HUAWEI_IAP_PUBLIC_KEY` — the app's IAP RSA public key used to verify Huawei's signed purchase response
- `HUAWEI_IAP_ROOT_URL` — optional regional Order Service root; defaults to `https://orders-dre.iap.hicloud.com`

Supabase-provided `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are also used. The service-role key remains server-only.

RuStore, Google Play, and Huawei AppGallery are implemented with server-side receipt verification. Huawei responses are RSA-signature checked before the atomic wallet grant; the server then confirms delivery. Other store platforms fail closed with HTTP 501 until their official server-side receipt APIs and credentials are configured. Do not use client-provided prices or gold quantities as proof of purchase.
