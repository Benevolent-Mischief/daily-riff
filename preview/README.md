# Daily Riff preview release

This is an inactive workflow example, not a deployment. Keep GitHub Pages on **Deploy from a branch: `main` / `/docs`**. Do not install this file as an active workflow or change Pages settings until George separately approves activation. No feature assignments, merge, or settings change is part of this handoff.

## Release and refresh

After the reviewed `develop` changes merge to `main`, review the exact integrated revisions and confirm only trusted, reviewed code is eligible to go live. For a release, the owner activates the workflow only after separately approving the Pages source switch to **GitHub Actions**. Then manually dispatch it on `main`, supplying the full approved 40-character `develop` SHA. The workflow accepts no push or pull-request trigger, checks that the supplied SHA is the current `develop` head and that `github.sha` is still the current `main` head, builds a single static artifact, and rechecks both heads immediately before deploy. It copies only `index.html`, `deck.js`, `made-by.svg`, and `manifest.webmanifest` from each revision. Develop files are treated as data; no develop code is run in a privileged job. Standard GitHub-hosted runners and official Actions only are used.

Before activation, integrate the new assets and storage changes from #12-14, review the exact integrated revisions, and rerun the assembly, asset-link, manifest-identity, and bidirectional storage recovery/reset tests against those revisions. Resolve failures and obtain separate activation approval before changing Pages settings.

For each later refresh, repeat review and manual approval with the then-current develop head after its integration into main. Concurrency coordinates only workflows using the same group; it does not prevent branch updates or other deployments. A branch can advance after the final check or during deployment. If strict freshness is required, coordinate and hold branch updates and all deployments from before the final check until deployment completes, then verify the deployed revisions. If a branch advances during that window, treat the deployment as potentially stale and dispatch again only after review. Never approve an unreviewed SHA.

## Phone verification after activation

On George's iPhone, open both URLs in Safari and verify the production deck and its saved history remain unchanged while the preview shows the integrated develop version:

- `https://benevolent-mischief.github.io/daily-riff/`
- `https://benevolent-mischief.github.io/daily-riff/preview/` (also open without the final slash)

Check that each page loads its own icon/manifest and app links stay within its version. Add each to the Home Screen separately if desired; launch each and verify its scope and saved deck. Draw a prompt, reload, and confirm the history; reset each independently and confirm the other is untouched. Check that the no-slash preview URL reaches the preview directory, not the production app. Stop and roll back if either URL, app launch, history, or reset behaves unexpectedly.

## Boundaries and rollback

The production URL and production storage key `the-daily-riff.snapshot.v1` remain unchanged. Preview uses `the-daily-riff.preview.snapshot.v1`; recovery from malformed saved data and reset remain confined to that key. The preview manifest uses the explicit app identity `/daily-riff/preview/` and relative start URL and scope. The static directory index supports `/preview/`. The simulated server does not prove GitHub Pages redirects or iPhone Home Screen behavior; verify both after activation as described above.

Both URLs share one origin. Paths and separate local-storage keys are logical separation, **not security boundaries**: same-origin code can access shared browser storage and other origin-wide resources. Never put secrets in either app, and only reviewed, trusted code may be deployed. No production-wide service worker is included. Any future offline worker/cache must be path-scoped, use distinct production and preview registrations/cache names, and be separately reviewed and tested; do not register a root-scoped worker.

To roll back, stop further dispatches and have the owner switch Pages back to the existing `main` / `/docs` branch source, then verify the production URL and saved history. Investigate before reactivating. A corrected release requires fresh review and an explicitly approved current develop SHA. The workflow does not modify branch contents or Pages settings; activation, rollback, and release control remain with the owner.
