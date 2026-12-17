import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('.', import.meta.url));
const temp = mkdtempSync(path.join(os.tmpdir(), 'csv-dedupe-'));
const entryDir = path.join(temp, 'entry');
const generated = path.join(temp, 'main.mjs');

try {
  execFileSync(process.execPath, ['main.ts'], {
    cwd: repo,
    env: { ...process.env, ENTRY_OUT_DIR: entryDir },
    stdio: 'pipe',
  });

  const program = readFileSync(path.join(entryDir, 'entry.txt'), 'utf8');
  assert.ok(program.length >= 1 && program.length <= 1000);
  const inputDir = path.join(temp, 'input');
  const outputDir = path.join(temp, 'output');
  const testProgram = program.replaceAll('/input', inputDir).replaceAll('/output', outputDir);
  writeFileSync(generated, testProgram, 'utf8');
  execFileSync(process.execPath, ['--check', generated], { stdio: 'pipe' });

  const cases = new Map([
    ['empty', ''],
    ['single-newline', '\n'],
    ['header-no-newline', 'name,age'],
    ['header-newline', 'name,age\n'],
    ['duplicates', 'id,value\n1,a\n2,b\n1,a\n2,b\n3,c'],
    ['header-as-row', 'id,value\nid,value\nid,value\n'],
    ['one-trailing-empty', 'h\n'],
    ['two-trailing-newlines', 'h\n\n'],
    ['crlf', 'id,value\r\n1,a\r\n1,a\r\n2,b\r\n'],
    ['unicode', 'ключ,значение\n😀,東京\n😀,東京\n𐐷, café\n'],
  ]);

  let seed = 0x5eed1234;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const alphabet = [...'ab01,é😀\r'];
  for (let i = 0; i < 1000; i += 1) {
    const count = Math.floor(random() * 18);
    const lines = [];
    for (let j = 0; j < count; j += 1) {
      let line = '';
      for (let k = 0; k < Math.floor(random() * 10); k += 1) {
        line += alphabet[Math.floor(random() * alphabet.length)];
      }
      lines.push(line);
    }
    let input = lines.join(random() < 0.5 ? '\n' : '\r\n');
    if (random() < 0.7) input += '\n';
    if (random() < 0.15) input += '\n';
    cases.set(`fuzz-${i}`, input);
  }

  mkdirSync(inputDir, { recursive: true });
  for (const [id, input] of cases) {
    writeFileSync(path.join(inputDir, `${id}.in`), input, 'utf8');
  }

  execFileSync(process.execPath, [generated], {
    env: { ...process.env, INPUT_DIR: inputDir, OUTPUT_DIR: outputDir },
    stdio: 'pipe',
  });

  const reference = (input) => {
    if (input === '') return '';
    const lines = input.split('\n');
    if (lines.at(-1) === '') lines.pop();
    const header = lines.shift();
    const seen = new Set();
    const output = [header];
    for (const line of lines) {
      if (!seen.has(line)) {
        seen.add(line);
        output.push(line);
      }
    }
    return output.map((line) => `${line}\n`).join('');
  };

  for (const [id, input] of cases) {
    const actual = readFileSync(path.join(outputDir, `${id}.out`), 'utf8');
    assert.equal(actual, reference(input), id);
  }

  console.log(`passed ${cases.size} edge and fuzz cases; generated program is ${program.length} characters`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
