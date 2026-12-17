# Night Shift setup and build plan

StreamCheck tests whether a shopping chat can continue safely when a wishlist save is interrupted. Morrow is the React demo store. Mira is its shopping assistant.

1. Use Tirion as the primary developer tool. Model the wishlist operation as a note containing one product ID. Keep the provider response deterministic in tests.
2. Pin two Vercel AI SDK releases and record the observed behavior before calling a failure a regression. Check the reply, saved note count and next turn.
3. Have the Omega Tester replay scenarios, checkpoint and hand off failures to the Investigator. Retrieve matching evidence from a small public issue and release note collection. Keep guesses separate from test results.
4. Send test and patch requests to Tirion. Rerun the original reproduction. Require a passing SonarQube analysis for the same revision before recommending a change. Leave merges to a person.
5. Persist Omega checkpoints and timestamped events. Verify forced recovery separately from a real six-hour unattended run. Protect logs from secrets and personal conversations.
6. Publish only with team approval. Collect a public licensed repo, passing event gate on main, six-hour evidence, demo under three minutes, and required feedback by Dec 23, 2026, 23:59 IST.

## References

- [Rules](https://www.wemakedevs.org/hackathons/nightshift/rules)
- [Scoring, submission and registration](https://www.wemakedevs.org/hackathons/nightshift)
- [Documented SDK behavior](https://github.com/vercel/ai/issues/22912)
- [Recover a workflow](https://github.com/future-agi/omega/tree/main/examples/cookbook/39-crash-safe-workflow)
- [Run on a schedule](https://github.com/future-agi/omega/tree/main/examples/cookbook/41-nightly-scheduled-agent)
- [Tirion](https://github.com/tirioncode/tirion)
