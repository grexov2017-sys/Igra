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
