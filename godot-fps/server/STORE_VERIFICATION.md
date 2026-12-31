# BLACK TIDE store receipt verification

The deployed Supabase Edge Function `verify-store-purchase` is the only production entry point for paid gold packs. It authenticates the player's Supabase JWT, verifies the receipt with the selected store's server API, and only then calls `bt_iap_apply_verified`.

## Atomic wallet grant

The database transaction:

1. Inserts a unique `(platform, purchase_id)` receipt ledger row.
2. Rejects a receipt already claimed by another user or associated with a different SKU.
3. Applies the gold grant through the server-only wallet function.
4. Stores the verification timestamp and returns the authoritative wallet snapshot.

The unique receipt key makes retries idempotent. A duplicate request for the same user, platform, purchase and SKU returns the current wallet without granting gold twice. The wallet update and receipt insert share one PostgreSQL transaction.

## Required Supabase Edge Function secrets

Configure only the credentials for stores that will actually distribute the app. Never place provider secrets or the Supabase service-role key in Godot resources, export presets, or client environment variables.

| Store | Required secrets |
|---|---|
| Google Play | `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`, `GOOGLE_PLAY_PACKAGE_NAME` |
| RuStore | `RUSTORE_APP_ID`, `RUSTORE_PUBLIC_TOKEN` |
| Huawei AppGallery | `HUAWEI_CLIENT_ID`, `HUAWEI_CLIENT_SECRET`, `HUAWEI_APP_ID`, `HUAWEI_IAP_PUBLIC_KEY`; optionally `HUAWEI_IAP_ROOT_URL` |
| Samsung Galaxy Store | `SAMSUNG_SERVICE_ACCOUNT_ID`, `SAMSUNG_SERVICE_ACCOUNT_PRIVATE_KEY`, `SAMSUNG_PACKAGE_NAME`; optionally `SAMSUNG_ITEM_ID_MAP_JSON` |

The Supabase runtime must also provide `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to the Edge Function. These are server runtime settings, not app settings.

Example (replace placeholders locally; do not commit real values):

```sh
supabase secrets set GOOGLE_PLAY_SERVICE_ACCOUNT_JSON='[service-account-json]'
supabase secrets set GOOGLE_PLAY_PACKAGE_NAME='org.blacktide.game'
```

Redeploy `verify-store-purchase` after changing function source. Supabase project secrets are read at runtime.

## Native store SDK status

The Godot store manager selects a provider through native engine singletons (`RuStoreBillingClient`, `GodotGooglePlayBilling`, and `HMSInAppPurchases`). The Samsung path also needs a native billing adapter. A production export without its matching SDK/plugin intentionally has no live purchase adapter; it must not fall back to a fake successful purchase.

The repository's Android export presets define store-specific packages, but that alone does not install or configure the stores' native billing SDKs. Before public release, each target store needs its official SDK/plugin, app registration, signed build, product IDs, and a real sandbox/production test purchase.

## Verification coverage and release gate

The SQL smoke test validates atomic receipt-ledger idempotency and wallet grants for Google Play, AppGallery, and Galaxy Store using synthetic verified receipt IDs. It does not prove that a live provider accepted a real receipt.

A store is release-ready only after its credentials are configured in Supabase, its native billing SDK is present in the corresponding signed export, and a real store test purchase is verified and acknowledged/consumed successfully. Missing provider credentials or a rejected receipt must fail closed without granting gold.
