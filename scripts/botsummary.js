// 分けて回した自動対戦の結果（JSON）を1つにまとめて表示する。`node scripts/botsummary.js 結果1.json 結果2.json ...`
import fs from 'fs';
import { summarize, skillReport, stallReport } from './botstats.js';

const results = process.argv.slice(2).filter(a => a.endsWith('.json')).flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8')));
if (!results.length) { console.log('結果がありません'); process.exit(1); }
console.log(summarize(results));
const sr = stallReport(results); if (sr) console.log('\n' + sr);
const sk = process.argv.find(a => a === '--skills' || a.startsWith('--skills='));
if (sk) console.log('\n' + skillReport(results, sk.includes('=') ? sk.split('=')[1].split(',') : null));
