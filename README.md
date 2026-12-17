# StreamCheck

**Did the action run, and can the customer keep chatting?** Morrow is a React marketplace with 52 sample listings. Its assistant, Mira, can compare products and add one to a wishlist. StreamCheck reproduces a stuck save against two pinned AI SDKs, tests an application repair and writes a morning report.

## Demo for judges

Start with the [interrupted save](https://streamcheck-ruddy.vercel.app/#demo), then explore the [storefront](https://streamcheck-ruddy.vercel.app/#shop) and [dashboard](https://streamcheck-ruddy.vercel.app/#lab). See [GitHub Actions](https://github.com/Nivedh555/streamcheck/actions) for workflow runs.

**Hosted demo:** No sign-in required. Mira gives deterministic responses from the catalog. Reports stay in the current tab only.

**Local only:** Imports, optional Tirion model access and overnight logs.

## Run it locally

Use Node.js 24.x, npm and Git. Tested with Node 24 on Windows. Run from the project root in PowerShell. On macOS or Linux replace `npm.cmd` with `npm`.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd test
npm.cmd start
```

The start command builds React and serves [Morrow](http://127.0.0.1:4387/#shop) on this PC. Use the numeric loopback address. No key or database service is required for the local demo. For a different port or the cloud check, copy `.env.example` to `.env` and edit the copy. Restart after changing settings. Never commit secrets.

## Explore the storefront

Browse six departments or press `/` to search. Try `sneakers up to ₹4,799` to find Puma Future Rider Trainers and Sports Sneakers Off White & Red. Filter by seller, price or rating and sort by price or rating. Open a product, save it to your wishlist or add it to your cart.

The carousel links to the Audio, Sneakers and Home collections. Use the arrows or dots, swipe horizontally or focus the carousel and press the left or right arrow key. Slides change only when you choose and switch instantly with reduced motion enabled.

## Try the demo

1. Open [Morrow](http://127.0.0.1:4387/#shop) and select **Ask Mira**. Try “Headphones under ₹10,000” or “Compare Arc and Moss”. The shopping assistant uses the same catalog as the store. Checkout is simulated. The browser stores wishlist IDs locally.
2. Start with Arc Headphones absent from the wishlist. Click **Test interrupted save** or open [the interrupted conversation](http://127.0.0.1:4387/#demo) directly. The direct link triggers the controlled interruption automatically. Expand **Save details** to see zero executions and a blocked next turn.
3. Click **Run StreamCheck**. It actually runs the comparisons and checks a prewritten adapter. The repaired conversation says the item was never saved. It does not retry by itself.
4. Select **Retry save**, ask a follow-up question, then check the wishlist for one Arc entry. The mock tool records execution in the replay. A successful normal save also updates the browser's deduplicated wishlist. This is a local demonstration, with no payment or remote writes.
5. Open the [developer dashboard](http://127.0.0.1:4387/#lab) to compare original and repaired results, matched evidence, timestamps and previous runs.

## What the agents do

- **Tester** runs the same synthetic provider events through real Vercel AI SDK packages `ai@7.0.137` and `ai@7.1.10`. It measures local tool execution count, UI state and next-turn acceptance. A regression requires a passing baseline and failing candidate. In the included interrupted-save example both fail, so it is persistent. See [the upstream audit finding](https://github.com/vercel/ai/issues/22912) and [upstream change](https://github.com/vercel/ai/pull/22932).
- **Investigator** takes the Tester’s output, retrieves up to two relevant references from `data/evidence.json` by keyword overlap, and replays both versions with `src/adapter.mjs`. The adapter reconciles a skipped server save with chat history and the visible error. A real client decision remains pending. No deployed SDK is modified.
- **Omega** uses `@future-agi/omega-core`, `@future-agi/omega-sdk` and `@future-agi/omega-memory`. Both agent steps use deterministic function-backed providers by default, including the night run. This makes results repeatable without model calls. The runner checkpoints workflow state and memory together via a flushed temporary file and rename. References include [crash-safe workflow](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow) and [nightly schedule](https://github.com/future-agi/omega/tree/main/examples/cookbook/41-nightly-scheduled-agent).
- **Optional model access** uses a signed-in [Tirion CLI](https://github.com/tirioncode/tirion) on PATH or the standard per-user Windows install. **Live AI** sends a product question and retrieved catalog facts to the configured model. `npm.cmd run demo -- --review` sends structured replay findings for an Investigator review. Both use ephemeral ask mode with tools denied and may consume plan quota. Action execution and pass/fail checks stay in code. The local server has no user authentication. Keep it on loopback and use sample data only.

## Reuse and recovery

The dashboard accepts [example JSON](public/sample.json) with 1–24 sanitized traces up to 128 KiB total. Give each a unique short lowercase slug, a non-sensitive label, an owner (`server` or `client`), one tool input, an optional matching output and a terminal finish. It converts these to a standardized save reproduction. It stores normalized observations and metadata, including labels and IDs. It cannot run arbitrary imported tools, reconstruct a full customer session or certify a production integration.

Run the CLI in its own terminal. To demonstrate recovery, run the first command, stop with Ctrl+C when the Tester checkpoint is saved, then run the second command.

```powershell
npm.cmd run demo -- --pause
npm.cmd run demo
```

The same job continues at Investigator. The CLI uses `.state/active.json`. The server recovers unfinished jobs from `.state/pending/` on startup. Use one CLI demo process at a time. A step interrupted before its checkpoint may run again. The included tests kill real child processes and verify resumption.

| File under `runs/<run-id>/` | Purpose |
| --- | --- |
| `events.jsonl` | Timestamped step, checkpoint, optional review and gate events |
| `checkpoint.json` | Job identity, Omega checkpoint and memory snapshot |
| `report.json` | Results and evidence for the dashboard |
| `morning.md` | Human-readable findings and release decision |

## Run a six-hour shift

```powershell
npm.cmd run night
```

Keep the PC awake and the process running. Omega schedules a batch immediately and every 15 minutes through the six-hour mark. The scheduler records heartbeats and batch IDs in `runs/night-*/shift.jsonl`. Each batch has its own `runs/batch-*/` folder. A SQLite writer lock prevents overlapping shifts. To use custom cases supply `data/night-cases.json` as an array following `src/cases.mjs`, for example `[{"id":"short","label":"Short save","reason":"length","client":false}]`. Keep inputs stable while a batch is pending.

A restart can recover an unfinished batch, but starts a fresh continuous six-hour segment. A missed heartbeat beyond two minutes or a clock jump also resets the segment. Only an actual live `shift.finished` after at least 25 completed batches in the same segment counts here. Test clocks and the short demo are separate. Logs are ignored by Git. Review and copy only sanitized evidence for submission.

## SonarQube Cloud and submission

Run the event’s unmodified SonarQube Cloud analysis on the published main branch. Set `SONAR_PROJECT_KEY` and a read-capable `SONAR_TOKEN` locally in `.env`, then run `npm.cmd run demo` from a clean checkout. The verifier reads the latest main analysis from sonarcloud.io, checks the full Git revision and looks up that analysis’s quality gate. Missing settings, dirty files, stale analysis, network errors and non-OK results keep the release on hold. This integration reads results. It does not initiate a scan, change gate settings, push or merge.

Follow the [Night Shift rules](https://www.wemakedevs.org/hackathons/nightshift/rules) and [submission page](https://www.wemakedevs.org/hackathons/nightshift). Before submission, review asset permissions, publish a licensed repository, verify the real main-branch gate, attach a continuous live run and separate restart evidence, record the demo and complete the required feedback. [Build plan](PLAN.md) · [Research and demo strategy](docs/Strategy.md).

## Development and credits

**Tirion** was the main coding tool. It wrote the SDK replay, recovery adapter, Omega workflow and reports, validation, chat, dashboard and gate verifier. It also built the React storefront, including the `Campaign` component, animation timeline, responsive styles and acceptance tests.

**OpenAI Codex** coordinated setup and testing, integrated the server and shop, and staged the interface. It contributed the initial styles, night scheduler, expanded catalog, visuals, an earlier header, filters and cart animation.

The demo uses a prewritten adapter. The agents run deterministically by default. Signed-in Tirion review is optional.

OpenAI’s image generator produced the three campaign panoramas. The six featured products also use generated images. Other descriptions and thumbnails come from [DummyJSON Products](https://dummyjson.com/docs/products). The listings, sellers, prices and ratings are examples.

The app uses Inter, Lucide and [Anime.js](https://github.com/juliangarnier/anime). The StopSlopAI resource helped identify Anime.js. The MIT license covers original project code. Third-party assets, dependencies and names retain their own terms. Review media permissions before distribution.

### Record the demo

1. Show `web/Campaign.jsx` beside Morrow. Step through the three slides, open Sneakers and narrow the viewport to show the responsive layout.
2. With dependencies installed, run `node --test test/storefront.test.mjs`. Capture the results for all 52 title searches, filters, sorting, collections, server-rendered controls and three PNGs served on a temporary loopback port. Show motion and gestures live because the tests do not exercise them.
3. Show `src/adapter.mjs` and follow the interrupted save demo above. Record the execution count and whether the next message can proceed before and after repair. Show the explicit retry, dashboard entry and `morning.md`. Redact identifying details. The demo does not prove that a shift finished or the cloud gate passed.
