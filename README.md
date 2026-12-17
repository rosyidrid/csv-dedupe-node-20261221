[![make.fun · u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96](https://make.fun/badge/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96.svg)](https://make.fun/bounty/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96?utm_source=github&utm_medium=readme&utm_campaign=u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96)
[![rank](https://make.fun/badge/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96/rosyidrid/csv-dedupe-node-20261221/rank.svg)](https://make.fun/bounty/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96)
[![reward](https://make.fun/badge/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96/rosyidrid/csv-dedupe-node-20261221/reward.svg)](https://make.fun/bounty/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96?utm_source=github&utm_medium=readme&utm_campaign=u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96)

# Fastest CSV Dedupe Sprint in Node

Submission for the [make.fun Fastest CSV Dedupe Sprint in Node](https://make.fun/bounty/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96) competition.

## Overview

`main.ts` writes a lean, single-pass `main.mjs` program (854 characters, under the 1,000-char limit) to `/output/entry.txt` that deduplicates `/input/<id>.in` CSV files to `/output/<id>.out`:
- Preserves the header unchanged once
- Removes exact duplicate data rows while keeping the first occurrence in original order
- Compares rows as whole lines in a single `indexOf('\n')` pass with `Set` lookup
- Ignores a single trailing empty line in the input and ensures every output line ends with `\n`

## Verification

Run the test suite with Node 22:

```sh
node test.mjs
```
