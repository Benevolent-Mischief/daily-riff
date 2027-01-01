# Daily Riff preview release

This is an inactive workflow example, not a deployment. Keep GitHub Pages on **Deploy from a branch: `main` / `/docs`**. Do not install this file as an active workflow or change Pages settings until George separately approves activation. The owner retains merge, activation, deploy, and rollback decisions. This bounded integration run does not activate Pages, deploy, or change settings.

## Assembly and evidence

The builder selects an explicit app allowlist independently from each source revision. It recognizes the legacy app (`index.html`, `deck.js`, `made-by.svg`, `manifest.webmanifest`) and the integrated app (those four plus `decks.js`, `manage-decks.js`, `challenge.js`, `challenge-ui.js`, `offline.js`, and `service-worker.js`). It derives the profile from the app entrypoint's local dependencies, then fails closed on missing files, unrecognized entrypoint or module dependencies, and symlinks. Other files, including `checks.html`, are not copied.

For the bounded integration check, production is the unchanged legacy tree at `8118fcab3f9ae5e8c284c0fd89d0bfa64bb5f79a`; integrated develop is `d0fadbdecf79f9da7ad1274449ef079f58cdd866`. Tests cover both mismatched profile directions and both inputs using the integrated allowlist. The main app files are byte-for-byte copies; the preview has its own deck key and manifest identity (`/daily-riff/preview/`) with relative start URL and scope. The service worker derives its app root and cache prefix from its registration scope, pre-caches only its app shell, and handles navigation/cache cleanup within that root. The workflow checks out develop as data; the privileged job runs only the builder from main and never executes develop code.

Run the repository checks with:

```sh
node --test *.test.cjs preview/test.cjs
```

The preview tests use actual app files from the two revisions above and a loopback Pages-path simulation. A local Chromium check can exercise the assembled artifact, but neither a loopback server nor a local browser proves GitHub Pages redirects or iPhone Home Screen behavior.

Recorded local evidence for this integration run:

- `node --test *.test.cjs preview/test.cjs` — 16 tests passed, 0 failed on Node `v24.22.1`.
- `git diff --check` — passed.
- Built an artifact from the exact revisions above with `node preview/build.cjs "$TMP/main" "$TMP/develop" "$TMP/site"` after extracting their `docs/` trees with `git archive`. Package assertions verified each revision's complete allowlist, unchanged main bytes, preview-only key/manifest rewrites, and exclusion of `checks.html`.
- Headless Chromium `158.0.8127.0` on the local `/daily-riff/preview/` path — integrated app loaded with its worker active; draw showed “Something I'm grateful for,” replay preserved its single history entry, publication of `2027-01-01` persisted under the preview tracker key, and the production legacy key remained unset. An offline navigation to the preview path retained the page, history, tracker entry, and active worker.
- GitHub Actions had no workflow runs on `develop`. Existing dynamic Copilot run `53141183319` was still in progress on the pre-update SHA `ab95180a334b550d2134ce42738d7e357e2cd368`; it was not a failing project check, so no failure logs or retry applied. No live Pages deployment, iPhone launch, Pages redirect, or human review was performed.

## Release and refresh

After the reviewed `develop` changes merge to `main`, review the exact integrated revisions and confirm only trusted, reviewed code is eligible to go live. For a release, the owner activates the workflow only after separately approving the Pages source switch to **GitHub Actions**. Then manually dispatch it on `main`, supplying the full approved 40-character `develop` SHA. The workflow accepts no push or pull-request trigger, checks that the supplied SHA is the current `develop` head and that `github.sha` is still the current `main` head, builds a single static artifact, and rechecks both heads immediately before deploy.

The current integration evidence is not release approval. Recheck the exact production and develop revisions, rerun the assembly and isolation checks, and obtain separate activation approval before changing Pages settings. For each later refresh, repeat review and manual approval with the then-current develop head after its integration into main. Concurrency coordinates only workflows using the same group; it does not prevent branch updates or other deployments. A branch can advance after the final check or during deployment. If strict freshness is required, coordinate and hold branch updates and all deployments from before the final check until deployment completes, then verify the deployed revisions. If a branch advances during that window, treat the deployment as potentially stale and dispatch again only after review. Never approve an unreviewed SHA.

## Storage, offline scope, and phone verification

The production URL and legacy storage key `the-daily-riff.snapshot.v1` remain unchanged. Integrated managed decks derive their key from the app's deck key (`.decks.v1`); the challenge tracker derives its settings/date keys from that same app key (`.challenge.v1`). Thus preview uses the `the-daily-riff.preview.snapshot.v1` namespace for its legacy deck, managed decks, and tracker. Backup import/export is explicit user file I/O, not another shared browser-storage store. Tests cover draw/replay/reset and managed backup round-trip without changing the other app's data, plus malformed data without cross-scope fallback.

Both URLs share one origin. Paths, worker scope, caches, and separate local-storage keys are logical separation, **not security boundaries**: same-origin code can access shared browser storage and other origin-wide resources. Never put secrets in either app, and deploy only reviewed, trusted code. The offline worker registers relative to each app's own directory, pre-caches that app's shell, and uses a path-specific cache name; the tests check navigation, cache cleanup, and non-interception outside each scope.

After separate activation approval, on George's iPhone open both URLs in Safari:

- `https://benevolent-mischief.github.io/daily-riff/`
- `https://benevolent-mischief.github.io/daily-riff/preview/` (also open without the final slash)

Verify each page loads its own app assets, the no-slash preview reaches the preview directory, and each Home Screen launch stays in its own scope. Draw, reload, replay, and check persistence; test managed-deck backup/restore and challenge publication tracking; reset each app and confirm the other remains untouched. Stop and roll back if either URL, app launch, history, backup, tracker, or reset behaves unexpectedly. These live Pages and iPhone checks remain pending until activation is separately approved.

To roll back, stop further dispatches and have the owner switch Pages back to the existing `main` / `/docs` branch source, then verify the production URL and saved history. Investigate before reactivating. A corrected release requires fresh review and an explicitly approved current develop SHA. The workflow does not modify branch contents or Pages settings; activation, rollback, and release control remain with the owner.
