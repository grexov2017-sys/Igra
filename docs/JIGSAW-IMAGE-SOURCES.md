# Jigsaw image source and licensing pipeline

## Sources

The catalog keeps its existing Wikimedia Commons records and now has an Openverse fallback for unavailable files. Openverse indexes openly licensed images from multiple providers and exposes the image URL, source landing page, creator, license, license version, and license URL.

The fallback searches each of the ten game themes with several subject-specific queries:
- Nature, animals, sea, space, cities, architecture, travel, art, transport, and plants.

## Acceptance rules

Openverse is a discovery index, not a legal certifier. Its own guidance warns that individual license and attribution records may be inaccurate; therefore the source landing page and license page must still be independently reviewed before release. The automated checks below are an intake filter, not a substitute for that final review.\n\nA replacement enters the automated candidate set only when:
- the API marks it CC0, Public Domain Mark, CC BY, or CC BY-SA;
- commercial use and modification are allowed by the API license filter;
- the image and source/license landing pages use HTTPS;
- creator, license version, license URL, source page, and image dimensions are present;
- the image is at least 1200 x 800 pixels, is not marked mature, and is successfully downloaded and decoded by Sharp.

Images are converted to WebP, SHA-256 hashed, and stored under the original deterministic puzzle path. The manifest records the actual replacement title, creator, provider, source page, license, license URL, and attribution. Resumable runs verify the saved hash and preserve replacement attribution rather than relabeling a replacement as its original Commons source.

## Workflow

Run the Mirror 1,000 curated puzzle images workflow from GitHub Actions. Choose redesign/portal-foundation and enter DOWNLOAD-1000.

The workflow:
1. checks Openverse coverage for all ten themes;
2. mirrors and validates original Commons files, then uses Openverse candidates when needed;
3. uploads only checksum-verified and attribution-complete objects to Supabase Storage;
4. verifies public object access and publishes the manifest last;
5. reports failure if the complete 1,000-image catalog was not obtained.

A successful partial upload is not a completed catalog. The release gate remains 1,000 verified images, a complete public manifest, and a passing mobile Jigsaw browser smoke test.
