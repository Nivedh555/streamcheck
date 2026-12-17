# StreamCheck | Night Shift strategy and build plan

**17 December 2026 · Decision memo for the project team · Deadline 23 December at 11:59 PM IST**

## 1. Decision

**Choose the chore of replaying chatbot tool failures after a Vercel AI SDK or application change.** Use Mira, the assistant in the Morrow marketplace. A customer asks it to save headphones to a wishlist. The model hits its output limit, the save never runs, the chat still says it is saving, and the next message fails. The maintainer needs to know whether the item was saved, whether replying is safe and which change would make the result honest.

**StreamCheck — “Did it save? Can I keep chatting?”** Two Omega agents run the same conversation through two real SDK versions, investigate the evidence and ask Tirion for an application-level repair. The decisive demonstration is a failed save **that stays failed**, with an accurate explanation, zero duplicate writes and a working next turn. A client confirmation awaiting a person must remain pending. That control is what makes the repair credible.

**Evidence at planning time.** A local, network-disabled probe using a mock provider reproduced [Vercel AI SDK issue #22912](https://github.com/vercel/ai/issues/22912) with `ai@7.0.137` and `ai@7.1.10`. Both releases exhibited the same problem. This establishes a persistent defect in the tested paths. It gives no basis to claim the upgrade introduced it. The save scenario illustrates this defect using synthetic data. The issue is marked as an audit finding and [upstream PR #22932](https://github.com/vercel/ai/pull/22932) appeared open at review. Credit both. Recheck the PR before recording.

**Scope of this memo.** Local Git on `main` is the starting point. The proposed repair, schedule, demo, prices and comparison scores below are plans and estimates. Only run artifacts establish which paths actually worked. Public repository status, a passing SonarQube Cloud gate and a qualifying six-hour log require separate evidence. The project README should be the authority for runnable commands.

## 2. What the organizers actually reward

The [challenge and FAQ](https://www.wemakedevs.org/hackathons/nightshift), [rules](https://www.wemakedevs.org/hackathons/nightshift/rules) and [schedule](https://www.wemakedevs.org/hackathons/nightshift/schedule) control the entry. The online event runs **17 December 2026 at 12:01 AM through 23 December at 11:59 PM IST**, equivalent to an 18:29 UTC closing time on the 23rd. Winners are expected in early January 2027. Registration is advertised on the official page. Confirm the signed-in submission form separately.

| Qualification | Evidence to prepare |
|---|---|
| Participation | Each participant registers individually. One team per person, solo or up to four. The published rules and FAQ allow entrants worldwide. |
| Original work | Create the code, agents, public GitHub repository and SonarQube project during the event. Use personal or permitted sample code and synthetic data. Keep employer material out. Include an open-source license, README and no secrets. |
| Development | Tirion must be the primary coding tool. Preserve real planning, build, review and fix sessions. Disclose Codex and other coding tools in the README. A token last-minute prompt cannot demonstrate primary use. |
| Runtime | At least two Omega agents with an observable handoff. Log six consecutive hours of genuine unattended operation. Answering an agent interrupts that interval. |
| Quality | Connect the repository to SonarQube Cloud. The unchanged event gate must pass on `main`. Show real analysis on substantive code. |
| Recovery | Stop the process mid-job and restart it. Demonstrate the next unfinished step and a single occurrence of completed work. Judges may repeat this. Run the drill separately from the six-hour shift. |
| Submission | Supply the repository, Cloud project, sanitized run log, working video of at most three minutes and feedback form. Fabricated logs, staged demos and recycled projects disqualify entries. |

The [scorecard](https://www.wemakedevs.org/hackathons/nightshift#judging) assigns **70 of 100 points to engineering with the sponsors' tools**. Integration breaks ties. The combined award is $1,500, with $1,000 each for Tirion and Omega. One cash award per team. The listed cash amounts total $3,500 even though the headline advertises $5,000 in prizes. Both technologies are required for all awards.

| Judge responsibility | Points | What StreamCheck should show |
|---|---:|---|
| Sonar, Tirion and SonarQube | 25 | Tirion planning and writing real code, addressing a genuine finding, and a passing main analysis. |
| Future AGI, Omega | 25 | Two distinct roles, evidence handed over once, durable state, timed recurring work and a real process restart. |
| Sonar and Future AGI, integration | 20 | Omega uses the finding to request a bounded Tirion change, retests it and consumes the corresponding Sonar result. Withhold acceptance when the result is stale or absent. |
| WeMakeDevs, trust | 20 | No replay of a real write. A failed save is visible. A deliberately pending confirmation is preserved. Ambiguous outcomes go to review. |
| WeMakeDevs, video | 10 | One understandable case, actual terminal evidence and a short, readable handover. |

**Organizer intelligence.** The [published panel](https://www.wemakedevs.org/hackathons/nightshift/judges) includes Pooja Ravi at Netflix and Raghav Apoorv at Uber in software engineering, Yash Bhatia at Meta in data engineering, Praneetha Goli at Capital One in AI engineering and Recallr AI CTO Devasheesh Mishra. This is a mixed engineering and product audience. Lead with what the user sees, then show a technical proof a maintainer can reproduce. No personal judging preferences are assumed.

WeMakeDevs founder Kunal Kushwaha's [13 December walkthrough](https://www.wemakedevs.org/blogs/how-to-build-agents-that-pick-up-after-a-crash) specifically recommends visible checkpoint boundaries, per-pass evidence, a revision tied to the gate and an honest morning summary. Sonar's [Tirion documentation](https://www.tirioncode.com/docs/vortex/) emphasizes guidance, verification and fixing findings. [Future AGI's Omega project](https://github.com/future-agi/omega) emphasizes agents that coordinate and recover across long runs. The strategic opportunity is to make a verified decision depend on both tools.

**Relevant precedent.** This edition has no announced winners yet. In the [1 December Cloud Native recap](https://www.wemakedevs.org/blogs/cloud-native-hackathon), Pulse won the Sonar track and reported product-specific rules catching real bugs. At [Patch the Conference](https://www.wemakedevs.org/hackathons/ptc/projects), CONFUZZ-R independently verified a proposed fix and kept approvals around external actions. At [Agents of SigNoz](https://archive.wemakedevs.org/hackathons/signoz/projects/all), DebugProof compared the same induced fault across builds. These are useful precedents for demonstrating verification. They confer no guarantee about this jury.

## 3. Market evidence and limits

| Evidence | What it supports | What it cannot establish |
|---|---|---|
| [AI SDK #22912, 11 Oct 2026](https://github.com/vercel/ai/issues/22912) and [proposed fix](https://github.com/vercel/ai/pull/22932) | Calls can be emitted and then skipped. UI and history may disagree with execution. The public reproducer identifies server and client cases. | A customer incident, prevalence, or discovery by this team. |
| [Partial-call restoration, 1 Apr](https://github.com/vercel/ai/issues/14027), [overlapping resumes, 6 Jun](https://github.com/vercel/ai/issues/15870) and [resume/send race, 1 Dec 2026](https://github.com/vercel/ai/issues/25682) | Multi-turn state changes are a recurring maintenance problem. Closed issues can become regression fixtures. | That every case remains broken in either pinned version. |
| [Reddit developer discussion, 20 Jul 2026](https://www.reddit.com/r/vercel/comments/1v1tdyn/how_are_you_persisting_usechat_history_across/) and [SDK persistence guide](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence) | A developer describes losing tool detail when flattening stored messages. The official guide confirms that applications own persistence. | Market size. One developer account is anecdotal. |
| [Hamel Husain, 2 Sep 2026](https://hamelhusain.substack.com/p/do-automated-evals-work), [Hacker News discussion](https://news.ycombinator.com/item?id=44508936) and [ReliabilityBench preprint, 3 Jan 2026](https://arxiv.org/abs/2601.06112) | Examine failure traces, check tool calls and evaluate end states under controlled faults. | Independent validation of StreamCheck or its detection rate. |
| [OpenAI engineering, 19 Nov 2026](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/) | A reference workflow links an alert, an agent investigation, a proposed change and human review. | That a small team has the same scale or expected savings. |
| [YC's Rystic, Fall 2026](https://www.ycombinator.com/companies/rystic), [Plurai Simulation launch, 12 Nov](https://www.producthunt.com/products/plurai) and [Indie Hackers founder post, 10 Sep](https://www.indiehackers.com/product/agent-reliability-toolkit/i-built-an-open-source-toolkit-to-see-if-an-ai-agent-can-survive-100-runs--P19NTgkAaW-TYDewPwg) | Simulations and repeated testing already attract builders. A general replay dashboard faces close alternatives. | Product-market fit or willingness to pay for this narrower use case. |
| [G2's LangSmith review excerpts](https://vendor.g2.com/vendors/langchain/langsmith) and [LangWatch Scenario](https://github.com/langwatch/scenario) | Developers value inspectable traces and existing frameworks support multi-turn checks. | A gap in every competing product. Review excerpts are selected. |

The survey also checked public X search and [GitHub Trending for TypeScript](https://github.com/trending/typescript). Neither supplied a reliable measure of this exact failure or buyer demand. The strongest evidence is the reproducible failure paired with adjacent public issues. No interviews, sales, deployment traffic or benchmark improvements are assumed.

## 4. Fifteen candidate chores

The shortlist favors repetitive work a developer can delegate safely with a real repository and local fixtures. **Every concept uses two Omega agents** to gather and independently check evidence. Tirion writes the bounded candidate or test. The relevant SonarQube result and behavioral checks control the recommendation. Each row identifies how that pattern becomes useful. Hours are estimated solo implementation time for a narrow prototype, excluding the real unattended run and final recording.

| # | Product and chore | Buyer, evidence and existing option | Agent work, distinct demo and proposed paid use | Hours and main risk |
|---|---|---|---|---|
| 1 | **StreamCheck** tests a stalled chatbot save across SDK releases. | AI app maintainers. [Skipped tools](https://github.com/vercel/ai/issues/22912). [Viewport](https://docs.getviewport.com/evals/guides/ai-sdk/) already covers replay. | Tester checks UI, execution and history. Investigator proposes an adapter. Show zero writes and an accepted follow-up. Sell private regression suites. | 22–32. A broad repair may resolve legitimate client work. |
| 2 | **History Roundtrip** checks whether chat migrations preserve tool calls. | Chat platform teams. [Persistence guidance](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence). Alternative is direct schema validation. | One agent compares pre/post migration parts. The other drafts a serializer fix. Restore a confirmation after reload. Sell migration checks. | 14–22. Schema-valid data can still lose meaning. |
| 3 | **Delivery Replay** checks duplicate webhook handling. | SaaS integration owners. [Stripe delivery guidance](https://docs.stripe.com/webhooks). Alternative is resending test events. | Replay duplicate fixture IDs into an isolated handler. Propose a transactional guard, then show one fake fulfillment. Sell connector suites. | 20–30. Distinct legitimate events can look alike. |
| 4 | **Consumer Witness** finds clients broken by an API change. | API platform teams. [oasdiff](https://www.oasdiff.com/whats-new) already flags specification changes. | Map each changed field to a consumer. Generate and run a failing consumer example, repair one adapter and show the same request pass. Sell private client maps. | 18–30. Static inference can miss runtime field access. |
| 5 | **Assertion Repair** fills a test gap that lets a wrong result pass. | Maintainers. [Stryker's surviving mutants](https://stryker-mutator.io/docs/mutation-testing-elements/mutant-states-and-metrics/). | Classify an undetected mutation and add a focused test. Show an unchanged good function passing while its mutant fails. Sell PR evidence. | 16–26. Some source changes are behaviorally equivalent. |
| 6 | **Resume Race Lab** reproduces a stale reconnect overwriting an active send. | Chat front-end teams. [Reported race](https://github.com/vercel/ai/issues/25682). Alternative is hand-written transport tests. | Vary event order and explain the smallest failing sequence. Repair a request-ownership guard. Show the send still active. Sell timing suites. | 24–36. Scheduler details can produce flaky results. |
| 7 | **Approval Ledger** tests approval and denial UI states. | Teams building interactive assistants. [Denial issue](https://github.com/vercel/ai/issues/17136). Alternative is direct SDK approval tests. | Replay accept, deny and wait. Trace unmatched IDs, propose a state transition and show a denied tool never executes. Sell approval policy tests. | 16–24. Policy differs by application. |
| 8 | **Retry Inspector** checks retry-related duplicate UI output. | Workflow developers. [Retry issue](https://github.com/vercel/ai/issues/18481). Alternative is manual trace review. | Group events by attempt and suggest invalidation logic. Show only the valid response after a retry. Sell workflow-specific fixtures. | 20–32. Real streams can lack attempt IDs. |
| 9 | **Flake Reducer** minimizes failing Playwright test order. | QA teams. [Playwright retries](https://playwright.dev/docs/test-retries). | Find the smallest interfering test pair and propose fixture isolation. Show both orders passing without more retries. Sell nightly browser runs. | 20–32. Environmental noise. |
| 10 | **Package Canary** tests one dependency update against real app behavior. | Node maintainers. [Dependabot](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-version-updates). | Choose affected examples, explain the first behavior change and generate a migration test. Show a passing build with a broken example. Sell monorepo checks. | 20–34. Unsafe package lifecycle scripts and broad scope. |
| 11 | **Quickstart Repair** verifies that documented setup commands still exist. | SDK documentation teams. [Organizer's reference checker](https://www.wemakedevs.org/blogs/how-to-build-agents-that-pick-up-after-a-crash). | Compare scripts with docs and draft a minimal correction. Show the fixed command in a sample repo. Sell docs checks across packages. | 8–14. Close to the official starter. |
| 12 | **Trace Budget** catches extra calls behind an unchanged response. | AI infrastructure teams. [Viewport call traces](https://docs.getviewport.com/evals/guides/ai-sdk/) and [performance investigations](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/). | Diff invocation counts and explain a redundant path. Remove it with output checks. Sell per-workflow budgets. | 16–26. Calls can legitimately vary. |
| 13 | **Tool Contract Monitor** finds broken tool definitions before model calls. | Agent teams. [SDK tool definitions](https://github.com/vercel/ai/blob/main/content/docs/03-ai-sdk-core/15-tools-and-tool-calling.mdx). Alternative is JSON Schema checks. | Generate boundary inputs and infer a backward-compatible adapter. Show an older fixture accepted without weakening the schema. Sell connector compatibility tests. | 16–26. Unknown inputs need manual review. |
| 14 | **Gate Auditor** detects stale or missing analysis on release commits. | Release engineers. [SonarQube Cloud parameters](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/analysis-parameters/parameters-not-settable-in-ui). | Associate checks with commits and propose a CI correction. Refuse an older green analysis. Sell multi-repo governance. | 12–22. Requires repository access and live analysis. |
| 15 | **Resume Fixture Builder** preserves partial tool data across reload. | Chat SDK maintainers. [Partial tool issue](https://github.com/vercel/ai/issues/14027) and [resume guide](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-resume-streams). | Generate partial snapshots and locate a failing reconstruction. Show a restored, still-pending tool. Sell framework-specific replay packs. | 24–36. Version-specific internals and storage setup. |

## 5. Weighted comparison

**These are planning judgments about credible demos, conditional on qualifying.** They are neither judging results nor probabilities. Add the five point values with the official maxima. A high score means the idea makes that criterion easy to demonstrate on a small, real codebase within a week. Difficulty, novelty, fit and evidence influence those values without creating a hidden sixth category. A complete, reproducible example with a useful overnight workload scores higher than speculative coverage of many integrations. Small differences are uncertain.

| Rank | Chore | Tirion /25 | Omega /25 | Integration /20 | Trust /20 | Demo /10 | Total |
|---:|---|---:|---:|---:|---:|---:|---:|
| 1 | StreamCheck | 24 | 23 | 19 | 18 | 10 | **94** |
| 2 | History Roundtrip | 22 | 21 | 18 | 19 | 9 | **89** |
| 3 | Delivery Replay | 21 | 23 | 17 | 17 | 9 | **87** |
| 4 | Consumer Witness | 22 | 20 | 18 | 17 | 8 | **85** |
| 5 | Assertion Repair | 22 | 19 | 18 | 17 | 8 | **84** |
| 6 | Resume Race Lab | 20 | 22 | 16 | 16 | 9 | 83 |
| 7 | Approval Ledger | 19 | 20 | 16 | 18 | 9 | 82 |
| 8 | Retry Inspector | 20 | 21 | 16 | 16 | 8 | 81 |
| 9 | Flake Reducer | 20 | 20 | 16 | 16 | 8 | 80 |
| 10 | Package Canary | 21 | 19 | 16 | 16 | 7 | 79 |
| 11 | Quickstart Repair | 19 | 18 | 16 | 18 | 7 | 78 |
| 12 | Trace Budget | 18 | 20 | 15 | 16 | 8 | 77 |
| 13 | Tool Contract Monitor | 19 | 18 | 16 | 16 | 7 | 76 |
| 14 | Gate Auditor | 21 | 16 | 17 | 15 | 6 | 75 |
| 15 | Resume Fixture Builder | 17 | 21 | 14 | 14 | 8 | 74 |

**Sensitivity check.** If StreamCheck never routes changes through Tirion and only displays a Sonar badge, dropping integration from 19 to 12 would put its total at 87, below History Roundtrip. Failure to use Tirion as the primary development tool threatens eligibility outright. Spend time on actual handoffs before polishing the report.

## 6. Five finalists under scrutiny

All five use local Node.js fixtures, Omega orchestration and Tirion changes checked by SonarQube. Estimates assume an existing development machine, open-source tools and no paid hosting. Local test inputs cost $0 in provider calls. Sections 9 and 10 give the separate agent budget.

### 1 · StreamCheck

**Why it could win.** A single sentence explains the problem, and a saved call ID, tool execution count and follow-up establish the answer. The handoff has real work. Tester supplies a minimal failure and Investigator must distinguish a skipped server action from a tool waiting on a person.

**Why it could lose.** A static issue summary would duplicate public work. A scripted response presented as a live model would undermine trust. The public PR may land during the event. Keep both historical pins and add a separate fixed-release comparison only after verifying it.

**Scope.** Use the SDK's [testing interfaces](https://ai-sdk.dev/docs/ai-sdk-core/testing), Node's test runner, a synthetic local wishlist and an app adapter. Avoid live provider calls in the test fixture. The candidate has to preserve the successful save and client wait. If live generation fails, preserve the failure packet and independently verify an existing local candidate with its provenance displayed. Never claim a live patch when using a fixture.

**Commercial test.** Ask maintainers to run a private CI job before the next SDK update. Measure repeat use, false blocks and time to reproduce. The project must remain useful once the original defect disappears.

### 2 · History Roundtrip — backup

**Why it could win.** It reuses the same tools and fixtures with less streaming complexity. A transcript can display normally after migration while the next turn has lost the original tool result.

**MVP.** Persist synthetic structured UI messages to a temporary file or SQLite, migrate them through a sample serializer, reload, validate and replay the next turn. Compare IDs, order, states and tool outputs. One agent produces the first divergent field and the other asks Tirion to preserve it. Show a passing schema check with a failed behavioral check, then a repaired round trip. The [SDK guide](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence) provides the native baseline.

**Why it could lose.** A simple JSON equality check barely needs an agent. Use a genuine lossy transformation and distinguish benign metadata changes. Keep personal chat histories out of fixtures. If a database driver fails, use local JSON. Sell repeatable compatibility reports to teams changing storage or SDK versions.

### 3 · Delivery Replay

**Why it could win.** Two event deliveries leading to one local fulfillment is memorable and recovery matters. Compare a deliberately duplicated test event with two distinct valid events. [Stripe](https://docs.stripe.com/webhooks) documents duplicates and delivery ordering.

**MVP.** Use a Node handler with an isolated SQLite ledger, synthetic deliveries, an event replay agent and a transaction reviewer. Tirion proposes a write guard. Repeat after interruption at the ledger boundary. No real payment account or external webhook endpoint is required.

**Why it could lose.** A local transaction cannot prove exactly-once external fulfillment. Overly broad keys suppress legitimate work. If transactional storage fails, keep the project to an audit and mark recovery unverified. Sell integration regression suites with per-connector policies. Never replay customer transactions.

### 4 · Consumer Witness

**Why it could win.** It links a specification change to an actual affected consumer. [oasdiff](https://www.oasdiff.com/whats-new) is a strong baseline. The extra value is a minimal runnable failure and an independently retested application patch.

**MVP.** Use two checked-in OpenAPI schemas, one TypeScript client and a fixture server bound to loopback. Map a renamed field to a failing consumer assertion. Ask Tirion to produce a compatibility adapter. Replay old and new payloads. Keep unpublished customer schemas out of the repo.

**Why it could lose.** Dynamic code can defeat static analysis, and a semantically different field can look like a rename. Require explicit mappings or human review for ambiguous changes. Fall back to one hand-labeled consumer if generation fails. Sell release-impact checks by repository.

### 5 · Assertion Repair

**Why it could win.** A green test suite that accepts the wrong total is a powerful opening. [Stryker](https://stryker-mutator.io/docs/mutation-testing-elements/mutant-states-and-metrics/) already reports surviving mutations. The useful step is a verified, minimal additional test.

**MVP.** Limit StrykerJS or a pre-reviewed local mutation set to a pure function, such as a note length boundary. One agent groups surviving mutations. The other requests a Tirion test sourced from an independent example. Require the known-good implementation to pass and the changed one to fail. Run in a disposable local copy.

**Why it could lose.** A generated test might freeze an existing bug or target a behaviorally identical mutation. Escalate uncertain requirements. If mutation runs are slow, isolate one reviewed boundary. Sell test-improvement reports to maintainers with expensive CI.

## 7. Competition and the defensible claim

| Existing option | What it already does | What StreamCheck must show alongside it |
|---|---|---|
| [Vercel AI SDK test helpers](https://ai-sdk.dev/docs/ai-sdk-core/testing) | Mock models and controllable streams. | A reusable cross-version scenario, application-specific side-effect checks, repair and independent retest. |
| [Viewport](https://docs.getviewport.com/evals/guides/ai-sdk/) | Captures SDK 7 activity, supports scripted models and replay. | Link the actual tool count, final UI part, persisted message pair and follow-up outcome to one call ID. |
| [BehavTest](https://dhrumilbhut.github.io/behavtest/integrations/vercel-ai-sdk/) | Compares function outputs and tool behavior. Its guide names stream-level and UI scope limits. | Inspect the streamed and saved application states before the next message. |
| [LangWatch Scenario](https://github.com/langwatch/scenario) | Multi-turn user simulation and custom assertions. | A ready-to-run AI SDK failure with release pins, bounded repair and a gate tied to a revision. |
| [Upstream AI SDK fix proposal](https://github.com/vercel/ai/pull/22932) | Proposes a library-level solution to this defect. | Provide a removable app workaround, regression test and evidence that the workaround can be retired after a verified upgrade. |

The strongest claim is narrow and testable. **StreamCheck can show that a tool failed safely and whether a user can continue the conversation.** General replay, testing, agent orchestration and issue #22912 are prior work. The combined application-level checks and release decision are the proposed contribution.

## 8. Product blueprint

### Users and workflow

The primary user maintains a customer-facing AI SDK app. A release engineer needs a decision bound to a Git revision. A support engineer needs a short, accurate explanation of what happened to a requested action.

1. The maintainer points StreamCheck at an owned sample app or an approved adapter and selects pinned releases. Fixture content is synthetic. Production tools are disconnected.
2. Tester replays the same conversation on each SDK release and records a structured bundle. Existing healthy cases establish the expected successful path.
3. Investigator reads the bundle and a small, attributed issue and release-note collection. It cites supporting links, labels uncertain diagnoses and chooses a bounded response.
4. For a confirmed candidate, Omega delegates changes to Tirion in an isolated copy. Restrict writes to the app adapter and relevant new regression test. Keep the original behavior checks immutable.
5. Tester runs the original scenarios again. A separate rule compares observed execution, storage, UI and next-turn outcomes. The model cannot approve its own recommendation.
6. The release decision requires successful behavioral checks and a real successful Sonar analysis of the tested revision. Show unresolved work in the handover. A human retains merge authority.

### Target architecture

```mermaid
flowchart TD
    S["Scheduled pass or explicit run"] --> W["Omega durable workflow"]
    W --> T["Tester · two pinned SDKs"]
    F["Synthetic model events + isolated wishlist"] --> T
    T --> E["Evidence by case, call ID and version"]
    E --> I["Investigator · attributed issue and release evidence"]
    I -->|Clear, scoped defect| R["Tirion · app adapter proposal"]
    I -->|Ambiguous or no change| H["Morning report and human review"]
    R --> V["Tester · replay same cases and controls"]
    V --> B{"Behavior verified?"}
    B -->|No| H
    B -->|Yes| G{"SonarQube passed for the tested revision?"}
    G -->|No or unknown| H
    G -->|Yes| A["Eligible for review only"]
    A --> H
    W --> D["Private checkpoint + redacted runs log"]
    D -->|Resume unfinished work| W
```

### What counts as a safe repair

| Scenario | Baseline or control | Acceptance test for the adapter |
|---|---|---|
| Server save interrupted by `length` | Local probe on both pins found no server execution, UI `input-available`, no paired result and `AI_MissingToolResultsError` before the follow-up mock received a request. | Zero writes, a terminal error saying save did not run, exactly one failure result with the same ID and a follow-up accepted through the SDK. |
| Ordinary server completion | The probe executed the tool and the next turn reached its mock. | One execution, one saved product ID and its matching result. The next turn works. |
| Client-side confirmation | Waiting for the user is legitimate under the [SDK tool model](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-tool-usage). | Leave the pending part unchanged. Never fabricate approval, denial or a server result. Defer any next turn that still requires that input. |
| Mixed and parallel calls | Independent calls can have different owners. | Match by tool-call ID and execution evidence. Resolve only skipped server calls. Preserve completed and client-managed parts. |
| Interrupted after a possible write | Absence of a result alone cannot establish non-execution. | Read the trusted execution ledger. Unknown outcomes require review. Never silently repeat a write. |
| Future fixed release | Upstream may already emit a terminal result. | Pass existing results through unchanged and prove no duplicate. Remove the workaround when the matrix supports it. |

Add `error`, `content-filter` and `other` finishes only with clearly defined expectations. A generic provider failure may leave uncertainty. Avoid exposing filtered content. Count an absent or incomplete trace as **inconclusive**. A successful next-turn mock demonstrates SDK acceptance in that fixture, without guaranteeing a particular hosted provider's behavior.

### Stack, storage and interfaces

- **Runtime.** Node.js 24, ESM, `node:test`, exact dependencies and lockfile. Keep the three npm packages under `@future-agi` only for Omega. Use `omega-core` for workflow execution, SDK integration as appropriate and `omega-memory` for retained context where useful. Durable workflow checkpoints are the recovery authority. Reference [Omega](https://github.com/future-agi/omega), [crash recovery recipe 39](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow) and [nightly scheduling recipe 41](https://github.com/future-agi/omega/tree/main/examples/cookbook/41-nightly-scheduled-agent), also linked from [official resources](https://www.wemakedevs.org/hackathons/nightshift/resources).
- **Model roles.** Deterministic SDK mock events isolate the system under test. For a live shift, use a configured Omega model for Tester scenario selection and Investigator evidence synthesis. A local instruct model such as Qwen 2.5 3B is a low-cost starting point for short summaries, subject to checking its outputs. Use a tool-capable coding model in Tirion, such as a locally hosted Qwen3-Coder where hardware permits, or a configured hosted provider. Validate every model-generated assertion against structured evidence. Label offline deterministic behavior separately. See the [organizer's model example](https://www.wemakedevs.org/blogs/how-to-build-agents-that-pick-up-after-a-crash) and [Tirion local models](https://www.tirioncode.com/docs/local-models/).
- **Data.** One private checkpoint per run, a timestamped JSONL event log under `runs/`, a case evidence file and a human-readable report. Use a run ID, pass number, step, attempt, timestamp, revision, fixture hash, model mode, SDK version, call ID and outcome. Preserve no raw customer text, provider credentials or private model context in public evidence. No hosted database is required.
- **Proposed layout.** Group runtime and agents under `src/`, immutable scenarios and attributed references under `fixtures/`, the sample adapter under `example/`, tests under `test/` and generated evidence under `runs/`. Keep private checkpoints and environment settings ignored. These are organization suggestions, with actual paths documented in the project README.
- **User interface.** The React storefront, diagnostics page and CLI share one replay engine. Begin with “Was it saved?” and “Can the user continue?” Show expected versus observed state, versions, failed cases, the evidence link, gate status, commit, first and last occurrence, next owner action and time of last successful check. Use text with color. Separate past findings from unverified advice.
- **Integrations.** Use the documented [Tirion headless interface](https://www.tirioncode.com/docs/automation/) with bounded time and refusal on unexpected approvals. Confirm [Vortex](https://www.tirioncode.com/docs/vortex/) where available. Its agent checks are separate from the event's Cloud main gate. Use [SonarQube Cloud's CI wait option](https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/analysis-parameters/parameters-not-settable-in-ui) when running CI-based analysis. Protect the branch with [required GitHub checks](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches). A local report alone cannot enforce a GitHub merge rule.

### Delivery order

**Essential.** A reproducible two-release failure, passing normal and waiting-client controls, genuine agent handoff, disk recovery, a Tirion-authored application change, repeatable checks, a revision-specific gate and a clear handover. Test the unmodified SDK separately from the adapter so the upstream defect stays visible.

**If time permits.** Parallel and mixed cases, a minimal replay export, release-note updates with provenance and a “workaround removable” result. Add a third release only after verifying it.

**Defer.** General-purpose agent observability, multi-provider benchmarking, a hosted dashboard, autonomous merges, real customer write operations, billing and a large database. Each competes with the failure demonstration for a short event.

## 9. Reliability and deployment plan

1. **Isolate the work.** Run locally on a machine that stays awake or a private runner with persistent disk. Keep external service credentials out of test fixtures. Treat issue text, traces and repository content as untrusted data. Accept only allowed change paths, cap process time, review the patch and keep all production-side effects disabled.
2. **Checkpoint after each completed step.** Write new state to a temporary file, flush it and atomically replace the previous checkpoint. Log the completed step and next step. Prevent concurrent owners of a run. Reject incompatible input hashes, damaged checkpoints and mixed revisions. A step interrupted before its checkpoint may repeat, so every side effect needs its own stable identity and reconciliation.
3. **Prove a real crash.** Start a dedicated job. When the evidence handoff is committed and analysis is pending, forcibly terminate the process. Relaunch with the same run ID. Match the checkpoint hash, inspect the next step, count Tester completions and verify that no wishlist entry or patch was duplicated. Repeat around the change boundary. Keep this evidence separate from the unattended shift.
4. **Do meaningful recurring work.** As a planning example, run the full controls every 15 minutes, rotate finish reasons and case ordering, and check for new approved app revisions or evidence. Record unchanged results and failed passes. Deduplicate repeat repair requests by fixture, revision and failure fingerprint. If a scan is missing or stale, fail closed. Every pass needs a concrete result even when nothing changed.
5. **Measure elapsed time.** Budget a 6-hour-15-minute window. A pass at minute 0 followed by 24 full 15-minute intervals reaches minute 360. A sequence ending at minute 345 falls short. Use real timestamps and actual process uptime. Report starts, finishes, attempts, failures, gaps and restarts. Do not splice separate runs or use accelerated time for eligibility.
6. **Test acceptance independently.** Include tests for wrong tool IDs, duplicate terminal outputs, uncertain writes, version mismatches, a missing or failed gate, an older passing analysis, a model timeout, a refused edit, corrupted state, an overlapping job and a secret-like sentinel deliberately omitted from logs. Check a fresh install from the public README before recording.

### Risks and fallback decisions

| Failure | Response |
|---|---|
| Tirion unavailable or no usable model | Retain the clean evidence bundle, use a configured local model where feasible, and mark the repair blocked. Do not claim primary Tirion development without proof. |
| Upstream issue closes | Replay the pinned releases, then verify the new release and report whether the workaround is redundant. Preserve attribution. |
| Adapter changes an unrelated tool | Reject the patch on the client and mixed-tool controls. Preserve the original app. |
| Sonar response absent, failed or mismatched | Show **held** with the actual reason and revision. No green badge inferred from local tests. Re-run the matching Cloud analysis. |
| Nightly process stops or sleeps | Preserve the failed evidence, fix the cause and start a fresh qualifying window. The recovery drill can still be useful separately. |
| Video time runs short | Cut product roadmap and dashboard animation first. Retain Tirion, Omega handoff, restart, real gate, six-hour evidence and the control case. |

## 10. Budget and deadline

The [event FAQ](https://www.wemakedevs.org/hackathons/nightshift#faq) lists Tirion beta as free, Omega as open source and Cloud analysis for public projects as free. Verify account-specific availability, including Vortex. An existing computer and local fixture store avoid paid hosting. Costs exclude the builder's time, hardware, electricity, any existing subscriptions and optional cloud runners.

| Item | Planning allowance |
|---|---|
| Development | 22–32 solo hours for the focused prototype, plus roughly 4–6 hours for project setup, evidence review and video. The unattended interval is additional elapsed time. |
| Mock SDK replay | $0 model API fees. This applies to the synthetic SDK conversations only. |
| Local Omega and Tirion models | $0 per-call API fees when running fully locally, subject to adequate memory, model quality and speed. |
| Hosted example | Illustrative rates of $1 per million input tokens and $5 per million output tokens give $0.18 for 100,000 input and 16,000 output tokens. This is arithmetic for budgeting, not a current provider quote. |
| Spend controls | Start with an optional $5 experiment ceiling where the provider supports it. Measure usage after a short pass, account separately for Tirion's context, and estimate shift cost from observed consumption. Cache identical investigations and stop new paid calls when the budget is exhausted. |

**Estimate formula.** Multiply measured tokens per category by the actual model's price per million, divide by one million and add runner charges. Include retries, tool calls, generated tests and any provider-specific billable reasoning or cache usage.

| Date in December 2026, IST | Target milestone and exit condition |
|---|---|
| Thu 17 | Register, confirm project scope and capture genuine Tirion planning. Lock the SDK pair and reproduce the stalled step. Prepare the public repository and Cloud setup with owner authorization. |
| Fri 18 | Complete Tester and Investigator handoff. Preserve raw SDK behavior and both controls. Confirm a real Cloud analysis on the current commit. |
| Sat 19 | Generate and retest the app adapter. Reject broad changes. Verify unknown and wrong-revision gate behavior. |
| Sun 20 | Perform the forced restart drill, inspect logs for secrets and start a first uninterrupted shift early in the evening. |
| Mon 21 | Review evidence, repair defects and run a second clean qualifying window if needed. Keep the first run intact. |
| Tue 22 | Freeze the candidate, verify the final main SHA and gate, rehearse a fresh install and record the genuine demo. Keep another overnight window available. |
| Wed 23 | Recheck all links, feedback, license and public log. Target submission by 6 PM IST for a buffer before 11:59 PM IST. Do not spend the final hours adding features. |

## 11. Pitch and 2-minute-50-second demo

**Pitch.** “A chatbot can say ‘Saving…’ after the save has already been skipped. The next message can then fail too. StreamCheck replays that conversation against real SDK versions overnight. It checks the write count, the state the user sees and the history the next message will use. A proposed repair has to tell the truth about the failed save and leave a real user confirmation alone.”

Use the following as a recording plan. Only narrate results supported by the visible run. Cut dead waiting time transparently and keep original timestamps visible. A synthetic provider should be labeled on screen throughout.

| Time | Show | Suggested narration |
|---|---|---|
| 0:00–0:17 | Wishlist request, pending UI, zero writes, rejected next message. | “The stream ended. Nothing was saved. Why is the chat still waiting?” |
| 0:17–0:35 | Two pinned releases, real SDK trace and linked issue. | “A controlled stream hits its output limit. Both versions leave this tool unresolved. The new version didn’t introduce the failure.” |
| 0:35–0:55 | Real Tirion planning, implementation diff and any actual analysis finding. | “Here is the code Tirion worked on and the application boundary we chose to change.” |
| 0:55–1:36 | Tester finishes, show saved checkpoint, kill process, restart with same ID, then show Investigator consuming the saved evidence. | “Count the completed test steps. The restarted process opens the existing handoff. Here is the next agent and the same case ID.” |
| 1:36–2:05 | Tirion's bounded repair and retested outcomes. | “The application now reports the skipped save as a failure. Nothing was added. The follow-up works. A tool waiting for confirmation is still waiting.” |
| 2:05–2:25 | Actual test output and hosted SonarQube analysis at the matching revision. | “These are separate checks. Behavior must pass and the analyzed commit must match. A missing result holds the candidate.” |
| 2:25–2:50 | Real uninterrupted start/end times and morning report. | “Here is the full interval, what failed, what repeated and what needs review. The maintainer keeps the final decision.” |

**Morning Report bonus.** The top line should answer whether the item was saved and whether another message can be sent. Include unresolved issues, exact evidence links and one obvious next action. Give each repeated failure one line with the count and first and last observation. Show the genuine report on screen. The [prizes page](https://www.wemakedevs.org/hackathons/nightshift#prizes) describes AirPods 5 for each winning team member.

**Optional social entry.** Before the deadline, entrants can post about Night Shift on both X and LinkedIn, tag Sonar, Future AGI and WeMakeDevs in each, then submit both post links for the Keychron prize. The separate HomeView draw requires registration and starring Omega by the deadline. Neither action is required for the core project. No social action is implied by this plan.

## 12. Submission checklist

- [ ] Everyone registered and eligible. Confirm the account's project form opens and video permissions work.
- [ ] Public GitHub repository created during the event, with license, tested README, `.env.example`, exact dependencies and coding-tool disclosure.
- [ ] Genuine Tirion sessions and meaningful changes documented. Include a real quality finding and resolution if one occurred.
- [ ] Two Omega agents, distinct responsibilities and inspectable handoff. Judges can repeat the interruption and restart.
- [ ] Real SonarQube Cloud project link opens, event gate unchanged, and analysis on final `main` succeeds for the shown commit.
- [ ] One real uninterrupted six-hour interval with readable timestamps and activity. Separate forced-stop log. Sanitized copies safe for publication.
- [ ] Original issue and PR credited, mock provider labeled, real production data and credentials absent.
- [ ] Video at most 180 seconds showing Tirion, Omega, restart, quality result, six-hour evidence and handover.
- [ ] Honest feedback form covers what worked, failed or was missing in each sponsor tool. Add optional social links only if applicable.
- [ ] Submit and verify receipt before Wednesday 23 December 2026 at 11:59 PM IST.

## 13. Commercial path and final call

**Buyer hypothesis.** Start with teams shipping AI SDK applications that store conversations and run tools with consequences. Keep the local reproducer open source. A paid service could add private fixtures, scheduled release comparisons, shared evidence history, retention controls and CI policies. Test $29 per repository per month and $99 per team per month as interview prompts. Neither price has been validated.

**First validation cycle.** Ask five maintainers to bring sanitized failure examples, run StreamCheck against an upcoming dependency update and compare their ordinary reproduction time with the tool-assisted time. Track how many teams reuse it on a second update, which findings resulted in a change, mistaken blocks, and whether someone will pay for continued runs. Collect no production conversations by default. If teams only value the single fixture, ship it as a small open-source test suite and defer hosting.

**Decision.** Build StreamCheck around one failed server-side save, one successful save and one legitimate client wait. The first milestone is a real, repeatable two-version test with an accepted follow-up after the scoped repair. Then prove recovery and the exact-revision gate. Keep History Roundtrip as the fallback if the streaming path becomes infeasible. The best reason to select this chore is that a judge can verify every important claim in one short conversation.

Sources are linked where used. All web references were reviewed for this memo on 17 December 2026. Dynamic documentation and project status may change.
