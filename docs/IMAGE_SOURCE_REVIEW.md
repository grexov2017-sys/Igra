# Puzzle image source review

Updated: 2026-12-26

## Acceptance rule

A successful download or an accepted Creative Commons license does not make an image a production-ready puzzle asset. Each image must pass all of these checks:

- The visible subject clearly matches the intended puzzle category.
- The main subject is sharp and large enough to remain legible as puzzle pieces.
- No interface overlays, captions, watermarks, distracting unrelated objects, or unsuitable context.
- The composition is attractive and recognizable at thumbnail size.
- The exact photo license is allowed and the photographer/source attribution is retained.

Do not upload probe artifacts to Supabase or include them in the production manifest before visual acceptance.

## iNaturalist probe run 51889850158

Workflow: https://github.com/grexov2017-sys/Igra/actions/runs/51889850158

- Script commit: `f753e4cb35290b0119ed6e9d77e26c108c1478d4`
- 18 images downloaded; 3 candidates in each of six groups.
- The group quota worked, but semantic mismatches remained despite research-grade observations and allowed photo licenses.

Visual curation of the 18-image contact sheet:

| Group | Candidates | Suitable for further curation | Notes |
|---|---:|---:|---|
| Plants | 3 | 1 | One suitable plant close-up; one person and one car are category mismatches. |
| Birds | 3 | 1 | One clear colorful bird; another is photographed beside an illustrated field guide; one image does not clearly depict the expected bird subject. |
| Mammals | 3 | 3 | Fox, tamarin, and small rodent are recognizable subjects. |
| Reptiles | 3 | 3 | Three recognizable reptile subjects with clear framing. |
| Amphibians | 3 | 2 | Newt and frog are usable candidates; one is too weak/unclear. |
| Ray-finned fish | 3 | 0 | Images show ice, remains, and a fish tail against equipment; unsuitable for puzzle catalog. |
| **Total** | **18** | **10** | These are candidates for further curation, not yet approved production assets. |

## Technical limitations observed

- Research-grade observation status does not guarantee that every attached photo depicts the identified taxon.
- License and image-resolution checks do not detect semantic mismatches, bad framing, or distracting context.
- Laplacian variance is only a preliminary sharpness signal and must not be treated as a visual-quality score.
- Keep rejected files out of the production asset directory and manifest.

## Next steps

1. Improve candidate selection and inspect all licensed photos attached to an observation rather than blindly taking the first eligible photo.
2. Run a larger candidate sample per group, especially plants, birds, amphibians, and fish.
3. Keep a human-reviewed allowlist with source URL, photographer, exact photo license, dimensions, and review decision.
4. Only after visual approval, mirror accepted originals to Supabase Storage and verify the resulting objects and manifest.


## iNaturalist probe run 51890128312 — visual rejection

Workflow: https://github.com/grexov2017-sys/Igra/actions/runs/51890128312

- Script commit: `5b856c358cc58d1c7abbf65a0feb13deed6b0491`
- Workflow result: success; script syntax check and artifact upload passed.
- 18 images downloaded; 3 candidates per group; 19 photo candidates rejected by technical checks.
- The script now evaluates all individually licensed photos attached to an observation and retains the sharpest eligible one. This improved the technical selection path but did not solve semantic relevance.

Visual contact-sheet review:

| Group | Candidates | Clear/usable subjects | Rejected examples |
|---|---:|---:|---|
| Plants | 3 | 1 | Car; unclear plant/tuber context. |
| Birds | 3 | 1 | Bird beside field-guide page; old scanned book illustration/page. |
| Mammals | 3 | 1 | Puma appears dead; fox and tamarin are recognizable. |
| Reptiles | 3 | 2 | One snake is clear; another image is weak leaf-litter framing. |
| Amphibians | 3 | 2 | Salamander and frog recognizable; one image is poorly framed/unclear. |
| Ray-finned fish | 3 | 0 | Ice-like image, remains, and isolated tail on equipment. |
| **Total** | **18** | **7** | **Not production-approved.** |

The earlier run's visual review counts should not be carried forward as approvals: this newer sample demonstrates that taxon matching plus sharpness still does not ensure a suitable puzzle photograph. Even a research-grade observation can have attached evidence photos that are irrelevant, disturbing, or compositionally unsuitable.

### Required change in acceptance process

- Treat every iNaturalist download as an unreviewed candidate, never as an automatically approved asset.
- Add a manual review decision per image (approve/reject + reason) before any production manifest or Supabase upload.
- Reject dead/injured animals, remains, book pages, equipment-dominated shots, unrelated objects, and ambiguous subjects.
- Do not use the sharpest-photo heuristic as a substitute for semantic review.
- For fish and weak groups, change source strategy rather than relaxing quality requirements.
- Next probe should focus on a larger candidate pool and a review contact sheet; it must not upload to production.

Artifact: `inaturalist-photo-probe-51890128312.zip` (18 JPEGs + report.json; run artifact ID `17889850584`).


## iNaturalist probe run 51890524978 — five candidates per group

Workflow: https://github.com/grexov2017-sys/Igra/actions/runs/51890524978

- Workflow and Node syntax checks: passed.
- Script commit: `3f76e9ac901c0ab368554fbad59fae81f5793dde`.
- Artifact: `inaturalist-photo-probe-51890524978.zip` (30 JPEGs + report; artifact ID `17888939751`).
- The requested quota was met: 5 candidates for each of 6 groups (30 total); 50 candidate photos failed technical/license/duplicate checks.
- Visual contact-sheet review confirms that the larger sample improves choice but does not eliminate semantic or composition problems.

Conservative manual screening of the 30-image contact sheet:

| Group | Candidates | Clear puzzle candidates | Main issues |
|---|---:|---:|---|
| Plants | 5 | 1 | Animal in a burrow, car, and weak/ambiguous plant framing; one clear flower. |
| Birds | 5 | 2 | Bird next to a book, scanned book page, and an unrelated flame-like image; two recognizable bird photos. |
| Mammals | 5 | 3 | One dead animal and one distant/small subject; tamarin, rodent, and whale are recognizable. |
| Reptiles | 5 | 3 | One worm-like/ambiguous subject and one weak leaf-litter composition; several recognizable snake/lizard photos. |
| Amphibians | 5 | 2 | Two mesh/net contexts and hand-held subjects; two clearer salamander/frog candidates. |
| Ray-finned fish | 5 | 2 | Ice-like image, dead fish, and isolated tail on equipment; two fish-in-water candidates. |
| **Total** | **30** | **13** | **Candidates only; none approved for production yet.** |

The counts above are conservative contact-sheet triage, not a final per-image rights or full-resolution approval. Open each original at full size and verify source attribution/license before approving.

### Decision

iNaturalist is useful for discovering some strong wildlife photographs, but its broad text/taxon search is too noisy to serve as an unattended 1,000-image source pipeline. Keep it as a supplementary candidate source only. Do not solve low precision by lowering visual standards or automatically uploading the 30 downloaded files.

Next work should prioritize category-specific, curated open collections with stable item-level rights metadata and clear subject photography. Any future automated ingestion must first produce a review queue/contact sheet and an explicit allowlist; production mirroring remains blocked until human approval.


## GBIF source evaluation and probe

GBIF is the next supplementary candidate source. The official Occurrence API supports taxon-filtered searches with `mediaType=StillImage`, and the multimedia records carry their own rights metadata. Critically, GBIF explicitly warns that an occurrence image can have more restrictive rights than the occurrence record itself; the probe therefore requires an individually accepted license on each media item and records the occurrence license separately. References: [GBIF multimedia publishing guidance](https://techdocs.gbif.org/en/data-publishing/multimedia-publishing), [Occurrence API](https://techdocs.gbif.org/en/openapi/v1/occurrence), [Occurrence image API](https://techdocs.gbif.org/en/openapi/images).

Implemented on `main`:

- `scripts/probe-gbif-photo-source.cjs`
- `.github/workflows/probe-gbif-photo-source.yml`
- Commits: `d259a352` (probe), `edf1cbe4` (license URL normalization), `06f7cff2` (manual workflow).

Probe policy:
- Six taxonomic groups: Plantae, Aves, Mammalia, Reptilia, Amphibia, Actinopterygii.
- Only occurrence records returned with `StillImage`, `HUMAN_OBSERVATION`, coordinates, and occurrence-level CC0/CC BY filters.
- Additionally require an explicit accepted license on each media item (CC0, CC BY 4.0, or CC BY-SA 4.0); never infer image permission from the occurrence record's license.
- One HTTP request at a time with throttling; maximum 24 MiB per image; minimum 1200×800; preliminary sharpness filter.
- The output is a review artifact only. No Supabase upload, no production manifest, and no automatic visual approval.

Known limitation: taxonomic association still does not guarantee that the image is attractive, alive, well-framed, or appropriate as a puzzle. GBIF's image cache is limited to 1200×1200 and may be slow or unavailable for uncached images, so the probe downloads the publisher media URL rather than using the cache for full-resolution source assets. A successful workflow run must be followed by human contact-sheet review and item-level attribution/license checks.


## GBIF probe run 51891139931 — first visual review

Workflow: https://github.com/grexov2017-sys/Igra/actions/runs/51891139931

- Probe commit: `06f7cff2`; artifact: `gbif-photo-probe-51891139931.zip` (19 JPEGs + report; artifact ID `17890275346`).
- Workflow completed successfully. The report contains 19 downloaded candidates; the report records 524 rejected/filtered candidates.
- Accepted counts: plants 5, birds 4, mammals 5, amphibians 5; reptiles 0 and ray-finned fish 0.
- Every accepted media item has its own explicit CC0, CC BY 4.0, or CC BY-SA 4.0 license recorded separately from the occurrence record license.

Contact-sheet triage:

| Group | Candidates | Clear subject candidates | Notes |
|---|---:|---:|---|
| Plants | 5 | 5 | Distinct plant/flower/foliage subjects; some are close-up or less decorative, so full-size composition review remains. |
| Birds | 4 | 4 | All four show recognizable birds; several are strong colorful bird photographs. |
| Mammals | 5 | 4 | Four recognizable animal photographs; one is a phone screenshot/gallery image and must be rejected. |
| Amphibians | 5 | 5 | All show recognizable amphibian subjects; some are camouflaged/dark and need full-size review. |
| Reptiles | 0 | 0 | No candidates passed the automated rights/technical filters in the first 100-record query. |
| Ray-finned fish | 0 | 0 | No candidates passed the automated rights/technical filters in the first 100-record query. |
| **Total** | **19** | **18** | **18 are candidates for full-size review, not production-approved assets.** |

### Decision

GBIF is currently the stronger candidate source than broad iNaturalist discovery for plants, birds, mammals, and amphibians. However, the first probe's search window was too shallow for reptiles and fish. The phone screenshot also demonstrates that automated license, dimension, and sharpness checks cannot approve an image by themselves.

### Follow-up implementation

Commit `55d33c2141451c96f4920c12dd351e7af7f2e029` updates `scripts/probe-gbif-photo-source.cjs` to:
- include CC BY-SA 4.0 in the occurrence-level GBIF search filters, matching the already enforced media-level license allowlist;
- paginate taxon searches in batches of 300, up to 1,500 occurrence records per group, until the requested candidate quota is met;
- retain the existing per-media license validation, image checks, duplicate detection, and review-only artifact behavior.

The pagination change has been committed but still requires a fresh GitHub Actions run to validate syntax and runtime behavior. Do not treat it as verified until that run passes. No probe image has been uploaded to Supabase or added to the production manifest.
