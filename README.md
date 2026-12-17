# Fastest CSV Dedupe Sprint in Node

Submission for the [make.fun Fastest CSV Dedupe Sprint in Node](https://make.fun/bounty/u-jackxyz72-fastest-csv-dedupe-sprint-in-node-23c99a96) competition.

## Overview

`main.ts` writes a lean, single-pass `main.mjs` program (under 1000 characters) to `/output/entry.txt` that deduplicates `/input/<id>.in` CSV files to `/output/<id>.out`:
- Preserves the header unchanged once
- Removes exact duplicate data rows while keeping the first occurrence in original order
- Compares rows as whole lines in a single `indexOf('\n')` pass with `Set` lookup
- Ignores a single trailing empty line in the input and ensures every output line ends with `\n`

## Verification

Run the test suite with Node 22:

```sh
node test.mjs
```
