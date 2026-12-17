import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  closeSync,
  mkdtempSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  rmSync,
  statSync,
  writeFileSync,
  writeSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('.', import.meta.url));
const temp = mkdtempSync(path.join(os.tmpdir(), 'csv-dedupe-'));
const entryA = path.join(temp, 'entry-a');
const entryB = path.join(temp, 'entry-b');
const generated = path.join(temp, 'main.mjs');
const MiB = 1 << 20;

const makeEntry = (dir) => {
  execFileSync(process.execPath, ['main.ts'], {
    cwd: repo,
    env: { ...process.env, ENTRY_OUT_DIR: dir },
    stdio: 'pipe',
  });
  return readFileSync(path.join(dir, 'entry.txt'), 'utf8');
};

const materialize = (program, input, output, target) => {
  const copy = program.replaceAll('/input', input).replaceAll('/output', output);
  writeFileSync(target, copy, 'utf8');
  return copy;
};

const oracle = (input) => {
  if (!input.length) return Buffer.alloc(0);
  const newline = Buffer.from('\n');
  let end = input.indexOf(10);
  if (end < 0) return Buffer.concat([input, newline]);
  const output = [input.subarray(0, end), newline];
  const seen = new Set();
  let start = end + 1;
  while (start < input.length) {
    end = input.indexOf(10, start);
    if (end < 0) end = input.length;
    const row = input.subarray(start, end);
    const key = row.toString('latin1');
    if (!seen.has(key)) {
      seen.add(key);
      output.push(row, newline);
    }
    start = end + 1;
  }
  return Buffer.concat(output);
};

const boundaryInput = (marker) => {
  const header = Buffer.from('h\n');
  const start = MiB - marker.length + 1;
  return Buffer.concat([
    header,
    Buffer.alloc(start - header.length, 97),
    marker,
    Buffer.from('\n'),
    marker,
    Buffer.from('\nunique\n'),
  ]);
};

const crlfBoundaryInput = () => Buffer.concat([
  Buffer.from('h\n'),
  Buffer.alloc(MiB - 3, 97),
  Buffer.from('\r\n'),
  Buffer.from('duplicate\r\nduplicate\r\nunique\r\n'),
]);

try {
  const program = makeEntry(entryA);
  assert.equal(program, makeEntry(entryB), 'entry.txt must be deterministic');
  assert.ok(program.length >= 1 && program.length <= 1000);
  assert.doesNotMatch(program, /process\.env/);
  for (const name of ['openSync', 'readSync', 'writeSync', 'closeSync', 'latin1']) {
    assert.ok(program.includes(name), `generated program must use ${name}`);
  }
  const inputDir = path.join(temp, 'input');
  const outputDir = path.join(temp, 'output');
  mkdirSync(inputDir, { recursive: true });
  materialize(program, inputDir, outputDir, generated);
  execFileSync(process.execPath, ['--check', generated], { stdio: 'pipe' });

  const cases = new Map([
    ['empty', Buffer.alloc(0)],
    ['single-newline', Buffer.from('\n')],
    ['header-no-newline', Buffer.from('name,age')],
    ['header-newline', Buffer.from('name,age\n')],
    ['duplicates', Buffer.from('id,value\n1,a\n2,b\n1,a\n2,b\n3,c')],
    ['header-as-row', Buffer.from('id,value\nid,value\nid,value\n')],
    ['one-trailing-empty', Buffer.from('h\n')],
    ['two-trailing-newlines', Buffer.from('h\n\n')],
    ['earlier-blank', Buffer.from('h\n\nx\n\nx\n')],
    ['crlf', Buffer.from('id,value\r\n1,a\r\n1,a\r\n2,b\r\n')],
    ['unicode', Buffer.from('ключ,значение\n😀,東京\n😀,東京\n𐐷, café\n')],
    ['emoji-boundary', boundaryInput(Buffer.from('😀'))],
    ['cjk-boundary', boundaryInput(Buffer.from('漢'))],
    ['crlf-boundary', crlfBoundaryInput()],
  ]);

  let seed = 0x5eed1234;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const alphabet = [...'ab01,é😀\r'];
  for (let i = 0; i < 1000; i += 1) {
    const lines = [];
    for (let j = 0, count = Math.floor(random() * 18); j < count; j += 1) {
      let line = '';
      for (let k = 0, length = Math.floor(random() * 10); k < length; k += 1) {
        line += alphabet[Math.floor(random() * alphabet.length)];
      }
      lines.push(line);
    }
    let input = lines.join(random() < 0.5 ? '\n' : '\r\n');
    if (random() < 0.7) input += '\n';
    if (random() < 0.15) input += '\n';
    cases.set(`fuzz-${i}`, Buffer.from(input));
  }

  for (const [id, input] of cases) {
    writeFileSync(path.join(inputDir, `${id}.in`), input);
  }
  execFileSync(process.execPath, [generated], { stdio: 'pipe' });
  for (const [id, input] of cases) {
    assert.deepEqual(readFileSync(path.join(outputDir, `${id}.out`)), oracle(input), id);
  }

  const hashFile = (file) => {
    const hash = createHash('sha256');
    const fd = openSync(file, 'r');
    const buffer = Buffer.alloc(MiB);
    let n;
    while ((n = readSync(fd, buffer))) hash.update(buffer.subarray(0, n));
    closeSync(fd);
    return { hash: hash.digest('hex'), size: statSync(file).size };
  };

  const makeStressFile = (file, rows, unique) => {
    const fd = openSync(file, 'w');
    const header = Buffer.from('h\n');
    const row = Buffer.alloc(MiB, unique ? 65 : 82);
    row[MiB - 1] = 10;
    const expected = createHash('sha256').update(header);
    writeSync(fd, header);
    for (let i = 0; i < rows; i += 1) {
      if (unique) row.write(String(i).padStart(8, '0'), 0, 'ascii');
      writeSync(fd, row);
      if (unique || i === 0) expected.update(row);
    }
    closeSync(fd);
    return { hash: expected.digest('hex'), size: header.length + (unique ? rows : 1) * MiB };
  };

  const stressInput = path.join(temp, 'stress-input');
  const stressOutput = path.join(temp, 'stress-output');
  mkdirSync(stressInput);
  const expected = new Map([
    ['repeat-128m', makeStressFile(path.join(stressInput, 'repeat-128m.in'), 128, false)],
    ['unique-128m', makeStressFile(path.join(stressInput, 'unique-128m.in'), 128, true)],
    ['repeat-520m', makeStressFile(path.join(stressInput, 'repeat-520m.in'), 520, false)],
  ]);
  const stressPath = path.join(temp, 'stress.mjs');
  materialize(program, stressInput, stressOutput, stressPath);
  const measurePath = path.join(temp, 'measure.mjs');
  writeFileSync(measurePath, `import ${JSON.stringify(stressPath)};\nconsole.log(process.resourceUsage().maxRSS);`);
  const rss = Number(execFileSync(process.execPath, [measurePath], {
    encoding: 'utf8',
    env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=384' },
  })) * 1024;
  assert.ok(rss < 512 * MiB, `RSS too high: ${rss} bytes`);
  for (const [id, result] of expected) {
    assert.deepEqual(hashFile(path.join(stressOutput, `${id}.out`)), result, id);
  }

  console.log(`passed ${cases.size} edge/fuzz cases and 3 large-file stress cases; entry is ${program.length} characters, RSS ${rss} bytes`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
