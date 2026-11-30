import { readFileSync } from 'node:fs';

const s = readFileSync('apps/web/src/i18n/zh-CN.ts', 'utf8');
const i = s.indexOf('export const zhCNMessages');
let d = 0;
let started = false;
let close = -1;
for (let k = i; k < s.length; k += 1) {
    const c = s[k];
    if (!started) {
        if (c === '{') {
            started = true;
            d = 1;
        }
        continue;
    }
    if (c === '{') d += 1;
    else if (c === '}') {
        d -= 1;
        if (d === 0) {
            close = k;
            break;
        }
    }
}
console.log('close offset', close, 'line', s.slice(0, close).split('\n').length);
console.log(JSON.stringify(s.slice(close - 60, close + 60)));
