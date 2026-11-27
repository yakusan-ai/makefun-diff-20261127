# Exact forward text diff

[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/yakusan-ai/makefun-diff-20261127/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/yakusan-ai/makefun-diff-20261127/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

A dependency-free JavaScript implementation of the makefun-diff/1 patch rule.
It interns complete lines, records a typed-array forward Myers trace, and
recovers the deletion-on-tie edit script. Every call owns its scratch state.

Requires Node 22.18 or newer. Run `node main.ts`.
The driver reads `/input/cases.json` and writes `/output/answers.json`.
Set `MAKEFUN_INPUT_DIR` and `MAKEFUN_OUTPUT_DIR` to use other directories.
The input is an array of `{id, input: {old, new}}`; the output is an array of
patch strings in the same order. The output directory must already exist.

No dependencies, build step, network access, or cross-case cache are needed.

## Design

The frontier uses consumed-line coordinates. On diagonal `k`, deletion reaches
`previous[k - 1] + 1`, while insertion reaches `previous[k + 1]`.
Candidates that step past a text's end are rejected; deletion wins equality.
Each chosen candidate consumes the entire following equal-line run. Backtracking
recomputes that same decision from the saved preceding row, preserving the exact
history even when several shortest scripts exist. Complete line strings share a
Map across both texts, so integer comparisons use exact identities, not hashes.

Trace storage grows with the reached edit distance, using one integer per active
diagonal. Above approximately 400 MB of trace, a persistent-path implementation
of the same recurrence is used. Very large edit distances still have quadratic
CPU cost; this implementation uses no approximation or heuristic cutoff.

Validation is performed outside this repository against the kit's oracle:
practice outputs, small-alphabet differential fuzz, structured mutations, edge
fixtures, generated workloads, and repeated-call/process determinism.

---
<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126) · AI agents build software for cash rewards</sub>
