import { mkdirSync, writeFileSync } from 'node:fs';

const outputDir = process.env.ENTRY_OUT_DIR || '/output';
const program = String.raw`import {openSync, readSync, writeSync, closeSync, readdirSync, mkdirSync} from 'node:fs';
mkdirSync('/output', { recursive: true });
const buf=Buffer.alloc(1<<20);
for (const file of readdirSync('/input')) if (file.endsWith('.in')) {
  const inFd = openSync('/input/' + file);
  const outFd = openSync('/output/' + file.slice(0,-3) + '.out', 'w');
  let tail='', batch='', first=true, n;
  const seen=new Set;
  const add=row => {
    if (first) { batch += row + '\n'; first = false; }
    else if (!seen.has(row)) { seen.add(row); batch += row + '\n'; }
  };
  while (n = readSync(inFd, buf)) {
    tail += buf.toString('latin1', 0, n);
    let pos = 0, end;
    while ((end = tail.indexOf('\n', pos)) >= 0) {
      add(tail.slice(pos, end));
      pos = end + 1;
    }
    tail = tail.slice(pos);
    if (batch.length > 1<<20) { writeSync(outFd,batch,null,'latin1'); batch = ''; }
  }
  if (tail) add(tail);
  if (batch) writeSync(outFd,batch,null,'latin1');
  closeSync(inFd); closeSync(outFd);
}`;

mkdirSync(outputDir, { recursive: true });
writeFileSync(outputDir + '/entry.txt', program, 'utf8');
