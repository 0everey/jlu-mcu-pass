// node test/run.js  —— 把 code/ 里每个程序真的跑一遍，核对结果
// C 程序需要 SDCC：SDCC=/path/to/sdcc.exe TMPDIR_C=/path/to/tmp node test/run.js
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { CPU, assemble, loadHex } = require('../assets/mcs51.js');
const conv = require('./keil2sdcc.js');
const dir = path.join(__dirname, '..', 'code');
let ok = 0, bad = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) { ok++; console.log('  过 ' + name); } else { bad++; console.log('  错 ' + name + '\n     得到 ' + g + '\n     应为 ' + w); } };
const T = (name, got) => eq(name, !!got, true);
const asm = f => new CPU(assemble(fs.readFileSync(path.join(dir, f), 'utf8')).code);
const run = (c, cyc) => { const end = c.cycles + cyc; while (c.cycles < end) c.step(); return c; };
const fill = (c, a, v) => v.forEach((x, i) => { c.ram[a + i] = x & 255; });
const mem = (c, a, n) => Array.from(c.ram.slice(a, a + n));
const SEG = { 0x3F: 0, 6: 1, 0x5B: 2, 0x4F: 3, 0x66: 4, 0x6D: 5, 0x7D: 6, 7: 7, 0x7F: 8, 0x6F: 9 };
const edges = (c, port, bit) => { const list = []; let last = c.sfr[port] >> bit & 1; const old = c.onWrite; c.onWrite = (d, v) => { if (old) old(d, v); if (d === port && (v >> bit & 1) !== last) { last ^= 1; list.push([c.cycles, last]); } }; return list; };

console.log('汇编');
let c = asm('a01-move.asm'); fill(c, 0x30, [...Array(16)].map((_, i) => i * 7 + 1)); run(c, 500);
eq('a01 搬 16 个字节', Array.from(c.xram.slice(0x1000, 0x1011)), [...Array(16)].map((_, i) => i * 7 + 1).concat(0));
c = asm('a02-sum.asm'); fill(c, 0x30, [200, 201, 202, 203, 204, 5, 6, 7, 8, 9]); run(c, 500); eq('a02 求和', c.ram[0x40] * 256 + c.ram[0x41], 1045);
for (const v of [[3, 9, 250, 4, 5, 6, 7, 8, 1, 2], [255, 1, 1, 1, 1, 1, 1, 1, 1, 1], [1, 2, 3, 4, 5, 6, 7, 8, 9, 200]]) { c = asm('a03-max.asm'); fill(c, 0x30, v); run(c, 500); eq('a03 最大值', c.ram[0x40], Math.max(...v)); }
c = asm('a04-bcd.asm'); run(c, 50); eq('a04 拆位 234', mem(c, 0x40, 3), [2, 3, 4]);
c = asm('a05-wave.asm'); let e = edges(c, 0x90, 0); run(c, 1000000); const d5 = e.slice(1).map((x, i) => x[0] - e[i][0]); T('a05 半周期约 50ms：' + d5[0] + '~' + Math.max(...d5) + 'us', d5.length > 15 && d5.every(x => Math.abs(x - 50000) < 20));
c = asm('a06-flow.asm'); let seq = [], tm = []; c.onWrite = (d, v) => { if (d === 0x90) { seq.push(v); tm.push(c.cycles); } }; run(c, 5000000); eq('a06 流水灯次序', seq.slice(0, 9), [0xFE, 0xFD, 0xFB, 0xF7, 0xEF, 0xDF, 0xBF, 0x7F, 0xFE]); T('a06 间隔约 0.5s：' + (tm[1] - tm[0]) + 'us', Math.abs(tm[1] - tm[0] - 500000) < 5000);
eq('a07 查表 0~9', [...Array(10)].map((_, i) => { c = asm('a07-seg.asm'); c.ram[0x30] = i; run(c, 50); return SEG[c.sfr[0x90]]; }), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
c = asm('a08-int0.asm'); run(c, 100); for (let i = 0; i < 5; i++) { c.extInt(0); run(c, 100); } eq('a08 INT0 计数', [c.ram[0x30], c.sfr[0x90]], [5, 5]);
c = asm('a09-uart.asm'); fill(c, 0x30, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); let st = []; c.onTx = () => st.push(c.cycles); run(c, 20000); eq('a09 串口发送', c.tx, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); { const baud = 10 / ((st[5] - st[4]) / 921600); T('a09 实测波特率 ' + baud.toFixed(0), Math.abs(baud - 9600) < 300); }
for (const v of [[8, 7, 6, 5, 4, 3, 2, 1], [5, 5, 1, 255, 0, 9, 5, 2], [1, 2, 3, 4, 5, 6, 7, 8]]) { c = asm('a10-sort.asm'); fill(c, 0x30, v); run(c, 3000); eq('a10 排序', mem(c, 0x30, 8), [...v].sort((a, b) => a - b)); }
c = asm('a11-key.asm'); const led = () => c.sfr[0x90] >> 1 & 1; const key = (p, v, b) => { c.pins[p] = v ? c.pins[p] | 1 << b : c.pins[p] & ~(1 << b); };
run(c, 1000); let L = [led()]; for (let i = 0; i < 3; i++) { key(0x90, 0, 0); run(c, 60000); key(0x90, 1, 0); run(c, 60000); L.push(led()); } key(0x90, 0, 0); run(c, 3000); key(0x90, 1, 0); run(c, 60000); L.push(led()); eq('a11 按键翻转且滤掉 3ms 抖动', L, [1, 0, 1, 0, 0]);
c = asm('a12-count.asm'); fill(c, 0x30, [1, -1, 0, 5, -128, 127, 0, 0, -3, 9]); run(c, 500); eq('a12 统计正/负/零', mem(c, 0x40, 3), [4, 3, 3]);
c = asm('a13-led.asm'); run(c, 100); L = [c.sfr[0x90] >> 1 & 1]; c.extInt(1); run(c, 50); L.push(c.sfr[0x90] >> 1 & 1); eq('a13 INT1 点亮 LED', L, [1, 0]);
c = asm('a14-bcdadd.asm'); c.ram[0x30] = 0x27; c.ram[0x31] = 0x58; c.ram[0x40] = 0x14; c.ram[0x41] = 0x69; run(c, 50); eq('a14 2758+1469', [c.ram[0x50], c.ram[0x51]], [0x42, 0x27]);
c = asm('a15-adc.asm'); let ch = 0; c.onXWrite = a => { if (!(a & 0x8000)) { ch = a & 7; c.adc = c.cycles + 100; } }; c.onXRead = a => a & 0x8000 ? 0xFF : ch * 16 + 3; c.onTick = () => { if (c.adc && c.cycles >= c.adc) { c.adc = 0; c.extInt(1); } }; run(c, 3000); eq('a15 八路 A/D', mem(c, 0x30, 8), [3, 19, 35, 51, 67, 83, 99, 115]);
c = asm('a16-8255.asm'); let ctl = 0, pb = 0; c.onXWrite = (a, v) => { if (a === 0x7FFF) ctl = v; if (a === 0x7FFD) pb = v; }; c.onXRead = a => a === 0x7FFC ? 0xA7 : 0; run(c, 100); eq('a16 8255', [ctl, pb], [0x90, 0xA7]);
c = asm('a17-recv.asm'); run(c, 100); for (let i = 1; i <= 12; i++) { c.receive(i * 3); run(c, 960); } eq('a17 中断收 10 个', mem(c, 0x30, 11), [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 0]);

if (!process.env.SDCC) console.log('\n没有给 SDCC，跳过 C 程序'); else {
  console.log('\nC51（转换语法后用 SDCC 编译）');
  const tmp = process.env.TMPDIR_C; const C = (f, text) => {
    const b = path.join(tmp, f.replace('.c', '')); fs.writeFileSync(b + '.c', conv(text || fs.readFileSync(path.join(dir, f), 'utf8')));
    const r = cp.spawnSync(process.env.SDCC, ['-mmcs51', '-o', tmp + '/', b + '.c'], { encoding: 'utf8' });
    if (r.status) { console.log(r.stderr); throw new Error(f + ' 编译失败'); } if (r.stderr.trim()) console.log('  [编译提示] ' + r.stderr.trim());
    return new CPU(loadHex(fs.readFileSync(b + '.ihx', 'utf8')));
  };
  c = C('c01-flow.c'); seq = []; tm = []; c.onWrite = (d, v) => { if (d === 0x90) { seq.push(v); tm.push(c.cycles); } }; run(c, 6000000); eq('c01 流水灯次序', seq.slice(0, 9), [0xFE, 0xFD, 0xFB, 0xF7, 0xEF, 0xDF, 0xBF, 0x7F, 0xFE]); console.log('     间隔 ' + (tm[1] - tm[0]) / 1000 + 'ms（SDCC 编译，只作参考）');
  c = C('c02-t0.c'); e = edges(c, 0x90, 0); run(c, 5000000); T('c02 每次翻转间隔 ' + e.slice(1).map((x, i) => x[0] - e[i][0]) + 'us', e.length >= 4 && e.slice(1).every((x, i) => Math.abs(x[0] - e[i][0] - 1e6) < 1000));
  c = C('c03-init.c'); run(c, 1000); T('c03 寄存器 TMOD=01 IE=87 IT0/IT1/TR0', c.sfr[0x89] === 1 && c.sfr[0xA8] === 0x87 && (c.sfr[0x88] & 0x15) === 0x15);
  { const before = c.ram.slice(); c.extInt(0); run(c, 100); c.extInt(1); run(c, 100); c.extInt(1); run(c, 100); const diff = []; for (let i = 8; i < 0x80; i++) if (c.ram[i] !== before[i] && i < c.sfr[0x81]) diff.push(c.ram[i] - before[i]); eq('c03 三个中断都进得去', diff.sort(), [1, 2]); }
  c = C('c04-key.c'); run(c, 5000); L = [led()]; for (let i = 0; i < 3; i++) { key(0x90, 0, 0); run(c, 100000); key(0x90, 1, 0); run(c, 100000); L.push(led()); } key(0x90, 0, 0); run(c, 2000); key(0x90, 1, 0); run(c, 60000); L.push(led()); eq('c04 按键翻转、去抖', L, [1, 0, 1, 0, 0]);
  c = C('c05-uart.c'); run(c, 2000); for (const v of [65, 66, 67]) { c.receive(v); run(c, 3000); } eq('c05 回发', c.tx, [65, 66, 67]);
  c = C('c06-seg.c'); const shown = {}; let ghost = 0; c.onWrite = (d) => { const w = c.sfr[0xA0] & 15; if (c.sfr[0xA0] !== 0xFF && d === 0xA0) shown[{ 14: 0, 13: 1, 11: 2, 7: 3 }[w]] = SEG[c.sfr[0x80]]; if (d === 0x80 && w !== 15) ghost++; }; run(c, 200000); eq('c06 动态显示 1234，换段码时位选全灭', [shown, ghost], [{ 0: 1, 1: 2, 2: 3, 3: 4 }, 0]);
  c = C('c07-pwm.c'); run(c, 20000); let hi = 0; c.onTick = n => { if (c.sfr[0x90] & 2) hi += n; }; run(c, 1000000); T('c07 占空比 ' + (hi / 10000).toFixed(1) + '%', Math.abs(hi / 1e6 - .3) < .01);
  { const got = []; for (let k = 0; k < 16; k++) { c = C.kp ? new CPU(C.kp) : C('c08-keypad.c'); C.kp = c.code; const r = k >> 2, q = k & 3; const wire = () => { c.pins[0x90] = c.sfr[0x90] >> r & 1 ? 0xFF : 0xFF & ~(0x10 << q); }; c.onWrite = d => { if (d === 0x90) wire(); }; run(c, 300000); got.push(c.sfr[0xA0]); } eq('c08 16 个键的键号', got, [...Array(16).keys()]); }

  // 回忆题一：步进电机
  c = C('p1-stepper.c'); { let sh = [], st = [], clk = 1; c.sfr[0xC0] = 0xFF; let ce = 0;
    c.onWrite = (d, v) => { if (d === 0xC0) { const k = v >> 4 & 1; if (k && !clk) { sh.push(v >> 5 & 1); if (sh.length > 24) sh.shift(); } clk = k; } if (d === 0x90) { const n = (v >> 1 & 1) && (v >> 4 & 1); if (n && !ce) st.push([c.cycles, (c.sfr[0xB0] >> 2 & 1) + '' + (v & 1)]); ce = n; } };
    const disp = () => [0, 1, 2].map(i => parseInt(sh.slice(i * 8, i * 8 + 8).join(''), 2).toString(16));
    run(c, 3000000); eq('p1 初始熄灭', disp(), ['ff', 'ff', 'ff']);
    const o = st.slice(3, 11).map(x => x[1]).join(); T('p1 相序 ' + o, '00,10,11,01,00,10,11,01,00,10,11,01'.includes(o)); T('p1 转速 ' + (60 / ((st[27][0] - st[3][0]) / 1e6)).toFixed(3) + ' 转/分', Math.abs((st[27][0] - st[3][0]) - 1e6) < 1500);
    const n0 = st.length, tk = c.cycles; key(0xB0, 0, 6); run(c, 200000); eq('p1 按下显示 000', disp(), ['c0', 'c0', 'c0']); key(0xB0, 1, 6); run(c, 3000000);
    let gap = 0; for (let i = n0 - 1; i < st.length - 1; i++) gap = Math.max(gap, st[i + 1][0] - st[i][0]); T('p1 停转 ' + (gap / 1000).toFixed(0) + 'ms 后恢复', gap > 1e6 && gap < 1.09e6); eq('p1 恢复后熄灭', disp(), ['ff', 'ff', 'ff']); }
  // 回忆题二：点阵
  c = C('p2-matrix.c'); { let x = [], y = [], X = [], Y = [], p = 0xFF; const lit = new Map(); let lastT = 0;
    const acc = () => { if (!(p & 0x80) && !(p & 0x10)) for (let r = 0; r < 16; r++) if (Y[r] === 0) for (let k = 0; k < 16; k++) if (X[k]) lit.set(r + ',' + k, (lit.get(r + ',' + k) || 0) + c.cycles - lastT); lastT = c.cycles; };
    c.onWrite = (d, v) => { if (d !== 0x80) return; acc(); const up = b => (v >> b & 1) && !(p >> b & 1); if (up(1)) { x.unshift(v & 1); x.length = Math.min(x.length, 16); } if (up(5)) { y.unshift(v >> 3 & 1); y.length = Math.min(y.length, 16); } if (up(2)) X = x.slice(); if (up(6)) Y = y.slice(); p = v; };
    // 每行送 16 位、最右列先送 → 移完后 x[0] 是最后送的最左列；行 r 在第 r 次移位时 y[r]=0
    const see = () => { lit.clear(); lastT = c.cycles; run(c, 400000); const max = Math.max(...lit.values()); const on = [...lit].filter(z => z[1] > max * .3).map(z => z[0].split(',').map(Number)); const rs = on.map(z => z[0]), cs = on.map(z => z[1]); return [on.length, Math.min(...rs), Math.max(...rs), Math.min(...cs), Math.max(...cs)]; };
    run(c, 400000); const f0 = c.cycles; const res = [see()]; for (let i = 0; i < 4; i++) { key(0xB0, 0, 6); run(c, 200000); key(0xB0, 1, 6); run(c, 200000); res.push(see()); }
    eq('p2 亮点数/行范围/列范围，按 4 次', res, [[16, 6, 9, 0, 3], [16, 6, 9, 4, 7], [16, 6, 9, 8, 11], [16, 6, 9, 12, 15], [16, 6, 9, 0, 3]]); }
  // 回忆题三：温控
  c = C('p3-heat.c'); { const lcd = new Uint8Array(1024); let pg = [0, 0], col = [0, 0], p3 = 0xFF; let temp = 25.4, conv = 0, reg = 0;
    // DS18B20 模型
    let low = -1, mode = 'idle', bits = [], out = [], slotOut = 1, relAt = 0, dqm = 1, hold = 0; const F = require('../test/font.js');
    const setDQ = v => { c.pins[0x90] = v ? c.pins[0x90] | 16 : c.pins[0x90] & ~16; };
    c.onWrite = (d, v) => {
      if (d === 0xB0) { const E1 = p3 >> 3 & 1, E2 = v >> 3 & 1; if (E1 && !E2 && !(v >> 4 & 1)) { const D = c.sfr[0xA0]; [7, 6].forEach((b, h) => { if (!(c.sfr[0x90] >> b & 1)) return; if (v >> 5 & 1) { lcd[(h * 64 + pg[h] * 128) + col[h]] = D; col[h] = col[h] + 1 & 63; } else if ((D & 0xF8) === 0xB8) pg[h] = D & 7; else if ((D & 0xC0) === 0x40) col[h] = D & 63; }); } p3 = v; }
      if (d === 0x90) { const q = v >> 4 & 1; if (q === dqm) return; dqm = q;
        if (!q) { low = c.cycles; if (mode === 'read') { let b = 1; if (reading === 'conv') b = c.cycles >= conv ? 1 : 0; else b = out.length ? out.shift() : 1; if (!b) { setDQ(0); hold = c.cycles + 30; } } }
        else { const w = c.cycles - low; if (w >= 400) { mode = 'cmd'; bits = []; setDQ(1); }
          else if (mode === 'cmd') { bits.push(w < 15 ? 1 : 0); if (bits.length === 8) { const B = bits.reduce((a, b, i) => a | b << i, 0); bits = []; if (B === 0x44) { conv = c.cycles + 750000; reg = Math.round(temp * 16); mode = 'read'; reading = 'conv'; } if (B === 0xBE) { mode = 'read'; reading = 'data'; const r = [...Array(16)].map((_, i) => reg >> i & 1); out = r; } cmds.push(B); } } } } };
    let reading = 'conv'; const cmds = []; c.onTick = n => { if (hold && c.cycles >= hold) { hold = 0; setDQ(1); } const h = c.sfr[0x90] >> 1 & 1; temp += (h ? 1.5 : 0) * n / 1e6; };
    const num = page => [0, 1, 2].map(k => { const g = Array.from(lcd.slice(page * 128 + k * 6, page * 128 + k * 6 + 5)).join(); return F.findIndex(f => f.join() === g); }).join('');
    run(c, 3000000); eq('p3 开机显示 当前/目标/时间，加热关', [num(0), num(2), num(4), c.sfr[0x90] >> 1 & 1], ['025', '040', '000', 0]);
    key(0xB0, 0, 6); run(c, 150000); key(0xB0, 1, 6); T('p3 按下就开始加热', c.sfr[0x90] & 2); const t0 = c.cycles; let off = 0; while (c.cycles < t0 + 15e6) { c.step(); if (!off && !(c.sfr[0x90] & 2)) off = c.cycles; }
    const real = (off - t0) / 1e6 + .15; T('p3 约 ' + real.toFixed(1) + ' 秒后关掉，屏上显示 ' + num(4) + ' 秒、' + num(0) + ' 度', off && Math.abs(+num(4) - real) <= 1.1 && +num(0) >= 40 && +num(0) <= 43); const s1 = num(4); run(c, 3000000); eq('p3 之后时间不再变', num(4), s1); eq('p3 发出的命令', cmds.slice(0, 4).map(x => x.toString(16)), ['cc', '44', 'cc', 'be']); }
  // 模拟卷答案里手写的三段 C
  const mk = [...fs.readFileSync(path.join(__dirname, '../src/12-mock.txt'), 'utf8').replace(/\r/g, '').matchAll(/```c\n([\s\S]*?)\n```/g)].map(m => m[1]);
  c = C('mock1.c', '#include <reg51.h>\nvoid main(void)\n{\n' + mk[0] + '\nwhile (1);\n}\n'); run(c, 2000); eq('模拟卷 中断初始化', [c.sfr[0xA8], c.sfr[0x89], c.sfr[0x8D]], [0x99, 0x20, 0x9C]);
  c = C('mock2.c', mk[1]); run(c, 2000); seq = [c.sfr[0x90] & 1]; for (let i = 0; i < 3; i++) { c.extInt(0); run(c, 200); seq.push(c.sfr[0x90] & 1); } eq('模拟卷 按键翻转 LED', seq, [1, 0, 1, 0]);
  c = C('mock3.c', mk[2]); seq = []; tm = []; c.onWrite = (d, v) => { if (d === 0x90) { seq.push(v); tm.push(c.cycles); } }; run(c, 1700000); c.extInt(0); run(c, 1500000); eq('模拟卷 LED 换方向', seq.slice(0, 7), [0xFE, 0xFD, 0xFB, 0xF7, 0xFB, 0xFD, 0xFE]); T('模拟卷 约 0.5 秒一次 ' + (tm[3] - tm[2]), Math.abs(tm[3] - tm[2] - 500000) < 1000);
}
console.log('\n通过 ' + ok + '，失败 ' + bad); process.exit(bad ? 1 : 0);
