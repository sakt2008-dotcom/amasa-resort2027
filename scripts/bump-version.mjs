// يزيد رقم البناء تلقائيًا مع كل npm run build
import fs from 'node:fs';
const file = new URL('../build-number.json', import.meta.url);
let n = 0;
try { n = JSON.parse(fs.readFileSync(file, 'utf8')).build || 0; } catch {}
n += 1;
fs.writeFileSync(file, JSON.stringify({ build: n }, null, 2) + '\n');
console.log(`AMASA version -> 1.0.${n}`);
