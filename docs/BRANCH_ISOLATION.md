# Git branch isolation policy

Effective: 2026-12-26

## Active development branch
- `work/um-smart-brain-clean-2026-12-26` is the only active development and integration branch.
- All code changes, fixes, QA reports, and release candidates must be committed here.
- `main` is not a development workspace and must not be modified by automated project work.

## Legacy branch quarantine
- Historical branches are preserved under `archive/legacy-2026-12-26/*` at their exact pre-quarantine commit tips.
- These archive refs are preserved snapshots, not GitHub-enforced read-only protections. Never merge, cherry-pick, copy whole directories, or sync them into the active branch.
- A legacy file may be recovered only after a focused review of its diff, licensing/source, dependencies, and tests. Port only the minimal required change, then run the relevant tests on the active branch.
- The original legacy branch names are retained because the available GitHub connection does not expose a branch-delete operation or branch-protection administration. The archive refs are durable quarantine snapshots; automated checks and publishing are scoped to the active branch.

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
