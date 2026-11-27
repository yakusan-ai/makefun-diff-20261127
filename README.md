# Exact forward text diff

A dependency-free JavaScript implementation of the makefun-diff/1 patch rule.
It interns complete lines, records a typed-array forward Myers trace, and
recovers the deletion-on-tie edit script. Every call owns its scratch state.

Requires Node 22.18 or newer. Run `node main.ts`.
The driver reads `/input/cases.json` and writes `/output/answers.json`.
Set `MAKEFUN_INPUT_DIR` and `MAKEFUN_OUTPUT_DIR` to use other directories.
The input is an array of `{id, input: {old, new}}`; the output is an array of
patch strings in the same order. The output directory must already exist.

No dependencies, build step, network access, or cross-case cache are needed.
