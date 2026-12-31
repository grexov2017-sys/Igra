# BLACK TIDE Android release signing and store verification

## GitHub Actions release signing

Add these repository Actions secrets to produce release-signed Android store packages:

- `BLACK_TIDE_ANDROID_RELEASE_KEYSTORE_BASE64` — base64-encoded Android upload/release keystore.
- `BLACK_TIDE_ANDROID_RELEASE_KEYSTORE_PASSWORD` — keystore password.
- `BLACK_TIDE_ANDROID_RELEASE_KEY_ALIAS` — key alias.
- `BLACK_TIDE_ANDROID_RELEASE_KEY_PASSWORD` — key password.

The workflow validates the keystore and exports all Android store APKs plus the Google Play AAB with `--export-release` when all four secrets are present. If none are present, it deliberately produces debug-signed CI candidates. A partial set of secrets fails the signing step rather than silently downgrading.

Use the upload key registered for the application in Google Play Console. Keep the keystore and passwords only in GitHub Actions secrets; never commit them to the repository.

## Supabase Edge Function secrets

The deployed `verify-store-purchase` Edge Function reads these secrets:

| Store | Required secrets |
| --- | --- |
| Google Play | `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`, `GOOGLE_PLAY_PACKAGE_NAME` |
| RuStore | `RUSTORE_APP_ID`, `RUSTORE_PUBLIC_TOKEN` |
| Huawei AppGallery | `HUAWEI_CLIENT_ID`, `HUAWEI_CLIENT_SECRET`, `HUAWEI_APP_ID`, `HUAWEI_IAP_PUBLIC_KEY`; optionally `HUAWEI_IAP_ROOT_URL` |
| Samsung Galaxy Store | `SAMSUNG_SERVICE_ACCOUNT_ID`, `SAMSUNG_SERVICE_ACCOUNT_PRIVATE_KEY`, `SAMSUNG_PACKAGE_NAME`, `SAMSUNG_ITEM_ID_MAP_JSON` |

Configure only credentials issued for the matching production application. The Google service account needs Google Play Developer API access to verify and consume one-time product purchases. The server verifies the purchase token and credits the wallet idempotently before consuming the Google Play product.

## Required external validation

A successful CI export is not proof of a real store transaction. Production confirmation still requires a release-signed build uploaded to the corresponding store, real provider credentials, configured product IDs, and a purchase test on a physical Android device using a licensed tester/account. Do not mark a provider production-ready based only on the debug CI artifact.
