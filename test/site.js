// node test/site.js —— 重算题库答案、正文里的数字，并把正文和模拟卷里的汇编真的跑一遍
const fs = require('fs'), path = require('path');
const { CPU, assemble } = require('../assets/mcs51.js'), { QUIZ, TOPICS } = require('../assets/questions.js'), EX = require('../src/examples.js');
const root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
let ok = 0, bad = 0; const eq = (n, g, w) => { if (JSON.stringify(g) === JSON.stringify(w)) ok++; else { bad++; console.log(`错 ${n}：得到 ${JSON.stringify(g)}，应为 ${JSON.stringify(w)}`); } };

QUIZ.forEach(q => { eq('选项不重复 ' + q.q, new Set(q.o).size, q.o.length); eq('主题存在 ' + q.q, !!TOPICS[q.t], true); if (q.v) eq(q.q, q.v(), q.o[0]); });
console.log(`题库 ${QUIZ.length} 题，其中 ${QUIZ.filter(q => q.v).length} 题由算式复核`);

const html = rd('index.html'), ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
[...html.matchAll(/href="#([^"]+)"/g)].forEach(m => eq('站内链接 #' + m[1], ids.has(m[1]), true));

// 正文里的算式
const H = (n, w = 4) => n.toString(16).toUpperCase().padStart(w, '0'), calc = rd('src/07-calc.txt'), sheet = rd('src/03-sheet.txt');
const has = (t, s) => eq('正文含 ' + s, t.includes(s), true);
[[65536 - 50000, '3CB0'], [65536 - 500, 'FE0C'], [65536 - 10000, 'D8F0'], [65536 - 1000, 'FC18'], [65536 - 41667, '5D3D']].forEach(([n, h]) => { eq('初值 ' + h, H(n), h); has(calc + sheet, h + 'H'); });
[[9600, 'FD'], [4800, 'FA'], [2400, 'F4'], [1200, 'E8']].forEach(([b, h]) => eq('波特率 ' + b, H(256 - 11059200 / 384 / b, 2), h));
eq('延时周期', 1 + 200 * (1 + 250 * 2 + 2) + 2, 100603); eq('12MHz/9600 误差', ((12e6 / 384 / 3 - 9600) / 9600 * 100).toFixed(1), '8.5');
eq('rel', [H(0x2010 - 0x2002, 2), H(0x1FF0 - 0x2002 & 255, 2)], ['0E', 'EE']);

// 正文里的汇编片段
const T0 = 'T0INT', blocks = f => [...rd(f).matchAll(/```asm[^\n]*\n([\s\S]*?)\n```/g)].map(m => m[1]);
const run = (src, init, cyc) => { const c = new CPU(assemble(src).code); if (init) init(c); while (c.cycles < cyc) c.step(); return c; };
const flips = (src, cyc, bit = 0) => { const c = new CPU(assemble(src).code), t = []; let l = 1; c.onWrite = (d, v) => { if (d === 0x90 && (v >> bit & 1) !== l) { l ^= 1; t.push(c.cycles); } }; while (c.cycles < cyc) c.step(); return t.slice(1).map((x, i) => x - t[i]); };
{ const [a, , c4, , c6] = blocks('src/06-read.txt').length === 3 ? [blocks('src/06-read.txt')[0], 0, blocks('src/06-read.txt')[1], 0, blocks('src/06-read.txt')[2]] : [];
  let c = run(a + '\n SJMP $\n END', c => { c.ram[0x30] = 0x40; c.ram[0x40] = 0x10; c.pins[0x90] = 0xCA; }, 60);
  eq('读程序例二', [c.ram[0], c.sfr[0xE0], c.ram[1], c.sfr[0xF0], c.ram[0x40], c.sfr[0xA0], c.ram[0x10]].map(x => H(x, 2)), ['30', '40', '40', '10', 'CA', 'CA', '20']);
  c = run(c4 + '\n SJMP $\n END', null, 60); eq('读程序例四', c.ram[0x30], 15);
  c = run(c6 + '\n END', null, 60); eq('读程序例六', c.sfr[0xE0], 0x4F); }
{ const b = blocks('src/09-asm.txt'), head = ' ORG 0\n LJMP MAIN\n ORG 000BH\n LJMP T0INT\n ORG 0100H\nMAIN: MOV SP,#60H\n MOV TMOD,#1\n MOV TH0,#3CH\n MOV TL0,#0B0H\n';
  const long = b.find(x => x.startsWith(T0)), poll = b.find(x => x.includes('TF0'));
  const d1 = flips(head + ' MOV R7,#20\n SETB ET0\n SETB EA\n SETB TR0\n SJMP $\n' + long + '\n END', 4e6); eq('1 秒翻转 ' + d1, d1.length >= 2 && d1.every(x => Math.abs(x - 1e6) < 500), true);
  const d2 = flips(head.replace('T0INT', 'MAIN') + ' SETB TR0\n' + poll + '\n END', 5e5); eq('查询方式 ' + d2, d2.length > 5 && d2.every(x => Math.abs(x - 50000) < 30), true); }
{ const b = blocks('src/12-mock.txt'); let c = run(b[0] + '\n SJMP $\n END', c => { c.ram[0x30] = 0x12; c.ram[0x31] = 0xF5; c.ram[0x32] = 0x23; }, 100); eq('卷一读程序', [c.sfr[0xE0], c.ram[0x40], c.ram[0x41]], [0x2A, 1, 0x2A]);
  const d = flips(b[1], 3e5); eq('卷一编程 ' + d[0], d.length > 10 && d.every(x => Math.abs(x - 10000) < 20), true); }
{ const calcDelay = blocks('src/07-calc.txt')[0]; const c = new CPU(assemble(' LCALL DELAY\n SJMP $\n' + calcDelay + '\n END').code); while (c.pc !== 3) c.step(); eq('延时子程序实测', c.cycles - 2, 100603); }

// 仿真器示例都能汇编、能跑
EX.forEach(e => { const c = new CPU(assemble(e.src || rd(`code/${e.id}.asm`)).code); for (const a in e.ram || {}) e.ram[a].forEach((v, i) => { c.ram[+a + i] = v; }); for (let i = 0; i < 3000; i++) c.step(); c.parity && c.parity();
  if (e.id === 'psw') eq('PSW 例题', [c.sfr[0xE0], c.sfr[0xD0] >> 7, c.sfr[0xD0] >> 6 & 1, c.sfr[0xD0] >> 2 & 1, c.sfr[0xD0] & 1], [0x33, 1, 1, 1, 0]);
  if (e.id === 'stack') eq('堆栈例题', [c.sfr[0xE0], c.sfr[0xF0], c.sfr[0x81], c.ram[0x61], c.ram[0x62]], [0x34, 0x12, 0x60, 0x12, 0x34]);
  if (e.id === 'loop') eq('循环例题', c.ram[0x30], 15);
  if (e.id === 'demo') eq('入门例子', c.ram[0x31], 0x4A); });
console.log(`通过 ${ok}，失败 ${bad}`); process.exit(bad ? 1 : 0);
