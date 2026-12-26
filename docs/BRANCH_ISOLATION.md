# Git branch isolation policy

Effective: 2026-12-26

## Active development branch
- `work/um-smart-brain-clean-2026-12-26` is the only active development and integration branch.
- All code changes, fixes, QA reports, and release candidates must be committed here.
- `main` is not a development workspace and must not be modified by automated project work.

## Legacy branch quarantine
- Historical branches are preserved under `archive/legacy-2026-12-26/*` at their exact pre-quarantine commit tips.
- Archived branches are read-only reference snapshots. Never merge, cherry-pick, copy whole directories, or sync them into the active branch.
- A legacy file may be recovered only after a focused review of its diff, licensing/source, dependencies, and tests. Port only the minimal required change, then run the relevant tests on the active branch.
- The original legacy branch names are retained for now because this integration does not have a safe GitHub branch-delete operation. The archive refs are the durable quarantine snapshots; no automatic workflow targets them.

## Automation
- The portal browser workflow runs on pushes to the active work branch only.
- Pull-request validation targeting `main` is validation only; it is not permission to merge or publish.
- Standalone distribution must be built and verified from the active branch before it is considered releasable.

## Required review before release
1. Confirm the branch is `work/um-smart-brain-clean-2026-12-26`.
2. Run static, standalone, and mobile browser checks.
3. Review visual artifacts and browser console/network errors.
4. Verify server storage and synchronization independently; generated local assets do not count as uploaded assets.
5. Record the exact commit and test run in the project notes.
