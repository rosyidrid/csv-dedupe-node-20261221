import { mkdirSync, writeFileSync } from 'node:fs';

const outputDir = process.env.ENTRY_OUT_DIR || '/output';
const program = String.raw`import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('/output', { recursive: true });
for (const file of readdirSync('/input')) {
  if (!file.endsWith('.in')) continue;
  const text = readFileSync('/input/' + file, 'utf8');
  const output = '/output/' + file.slice(0, -3) + '.out';
  if (!text) { writeFileSync(output, ''); continue; }
  const split = text.indexOf('\n');
  const header = split < 0 ? text : text.slice(0, split);
  const out = [header], seen = new Set();
  for (let start = split < 0 ? text.length : split + 1; start < text.length;) {
    let end = text.indexOf('\n', start);
    if (end < 0) end = text.length;
    const row = text.slice(start, end);
    if (!seen.has(row)) {
      seen.add(row);
      out.push(row);
    }
    start = end + 1;
  }
  writeFileSync(output, out.join('\n') + '\n');
}`;

mkdirSync(outputDir, { recursive: true });
writeFileSync(outputDir + '/entry.txt', program, 'utf8');
