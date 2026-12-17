# Hosting StreamCheck

## Vercel demo

Use Node.js 24.x in the Vercel project to match `engines.node` in `package.json`. Deploy from the root of a clean Git archive. Include `api/`, `src/`, `data/`, `public/`, `web/`, both npm manifests and `vercel.json`. Vercel builds `dist/` with `npm run build -- --hosted` and serves the API through `api/index.mjs`.

The demo needs no credentials. Keep `.env*`, local checkpoints, run reports and logs out of the upload. `.vercelignore` excludes known local files, so check the archive for other private files before deploying.

## Short check

In GitHub Actions, select **StreamCheck** and choose **Run workflow** on `main`. Pushes to `main` also trigger a check. The daily check is scheduled for `02:17` India time or `20:47` UTC the previous day.

The job installs dependencies on Node 24, runs tests, builds the app and runs one fresh demo. Every measured row must verify and no regression is allowed. Download `streamcheck-short-demo` from the run and start with `morning.md`. It also contains `events.jsonl` and `report.json`, never checkpoint memory.

A green check does not approve a release. The report keeps the actual SonarQube status. An unverified gate leaves the release on hold. Follow the [README](../README.md#sonarqube-cloud-and-submission) to verify the main branch separately.

## Six-hour shift

Run `npm run night` independently on a trusted persistent host. GitHub-hosted jobs have a six-hour limit, leaving no room for setup or the final batch. Keep the host awake for 25 batches spaced 15 minutes apart. A restart starts a new six-hour window. Only a live `shift.finished` in `runs/night-*/shift.jsonl` confirms completion.

## Optional local review

The public demo needs no API keys or paid models. For a one-time review, sign in to Tirion locally and run `npm run demo -- --review` in a separate terminal with no other CLI demo active. This sends replay findings and may use plan quota. Keep sign-ins and logs private. Never put personal ChatGPT tokens in Actions or the repository.
