/* MCS-51 汇编器 + 仿真内核。网页的“单步看程序”和 test/ 里的代码验证共用这一份。 */
(function (root) {
  'use strict';

  const SFR = {
    P0: 0x80, SP: 0x81, DPL: 0x82, DPH: 0x83, PCON: 0x87, TCON: 0x88, TMOD: 0x89, TL0: 0x8A, TL1: 0x8B,
    TH0: 0x8C, TH1: 0x8D, P1: 0x90, SCON: 0x98, SBUF: 0x99, P2: 0xA0, IE: 0xA8, P3: 0xB0, IP: 0xB8,
    PSW: 0xD0, ACC: 0xE0, B: 0xF0
  };
  const BITS = {
    IT0: 0x88, IE0: 0x89, IT1: 0x8A, IE1: 0x8B, TR0: 0x8C, TF0: 0x8D, TR1: 0x8E, TF1: 0x8F,
    RI: 0x98, TI: 0x99, RB8: 0x9A, TB8: 0x9B, REN: 0x9C, SM2: 0x9D, SM1: 0x9E, SM0: 0x9F,
    EX0: 0xA8, ET0: 0xA9, EX1: 0xAA, ET1: 0xAB, ES: 0xAC, EA: 0xAF,
    RXD: 0xB0, TXD: 0xB1, INT0: 0xB2, INT1: 0xB3, T0: 0xB4, T1: 0xB5, WR: 0xB6, RD: 0xB7,
    PX0: 0xB8, PT0: 0xB9, PX1: 0xBA, PT1: 0xBB, PS: 0xBC,
    P: 0xD0, OV: 0xD2, RS0: 0xD3, RS1: 0xD4, F0: 0xD5, AC: 0xD6, CY: 0xD7
  };

  /* ---------------- 仿真内核 ---------------- */
  class CPU {
    constructor(code) {
      this.code = new Uint8Array(65536);
      if (code) this.code.set(code);
      this.xram = new Uint8Array(65536);
      this.reset();
    }
    reset() {
      this.ram = new Uint8Array(256);   // 片内 RAM（高 128 字节供 52 系列间接寻址）
      this.sfr = new Uint8Array(256);   // 只用 80H~FFH
      this.sfr[0x81] = 7;
      for (const p of [0x80, 0x90, 0xA0, 0xB0]) this.sfr[p] = 0xFF;
      this.pins = { 0x80: 0xFF, 0x90: 0xFF, 0xA0: 0xFF, 0xB0: 0xFF }; // 外部加到引脚上的电平
      this.pc = 0; this.cycles = 0; this.level = []; this.lastInt = 0xFF;
      this.tx = []; this.txLeft = 0; this.blockInt = false;
      this.onWrite = null; this.onXWrite = null; this.onXRead = null; this.onTick = null;
    }
    get a() { return this.sfr[0xE0]; } set a(v) { this.sfr[0xE0] = v; }
    get psw() { return this.sfr[0xD0]; } set psw(v) { this.sfr[0xD0] = v; }
    get cy() { return this.psw >> 7; } set cy(v) { this.psw = (this.psw & 0x7F) | (v ? 0x80 : 0); }
    get dptr() { return this.sfr[0x83] << 8 | this.sfr[0x82]; }
    set dptr(v) { this.sfr[0x83] = v >> 8 & 255; this.sfr[0x82] = v & 255; }
    parity() { let x = this.a, p = 0; while (x) { p ^= x & 1; x >>= 1; } this.psw = (this.psw & 0xFE) | p; }
    rAddr(n) { return (this.psw & 0x18) + n; }
    rd(d, latch) {
      if (d < 0x80) return this.ram[d];
      if (d === 0xD0) this.parity();
      if (!latch && this.pins[d] !== undefined) return this.sfr[d] & this.pins[d];
      if (d === 0x99) return this.rx || 0;
      return this.sfr[d];
    }
    wr(d, v) {
      v &= 255;
      if (d < 0x80) { this.ram[d] = v; return; }
      if (d === 0x99) { this.tx.push(v); this.txLeft = 10; if (this.onTx) this.onTx(v); return; }
      this.sfr[d] = v;
      if (this.onWrite) this.onWrite(d, v);
    }
    bitAddr(b) { return b < 0x80 ? [0x20 + (b >> 3), b & 7] : [b & 0xF8, b & 7]; }
    rdBit(b, latch) { const [d, n] = this.bitAddr(b); return this.rd(d, latch) >> n & 1; }
    wrBit(b, v) { const [d, n] = this.bitAddr(b); const o = this.rd(d, true); this.wr(d, v ? o | 1 << n : o & ~(1 << n)); }
    push(v) { this.sfr[0x81] = this.sfr[0x81] + 1 & 255; this.ram[this.sfr[0x81]] = v; }
    pop() { const v = this.ram[this.sfr[0x81]]; this.sfr[0x81] = this.sfr[0x81] - 1 & 255; return v; }
    add(v, c) {
      const a = this.a, s = a + v + c;
      const ac = (a & 15) + (v & 15) + c > 15, ov = (~(a ^ v) & (a ^ s) & 0x80) !== 0;
      this.psw = (this.psw & 0x3B) | (s > 255 ? 0x80 : 0) | (ac ? 0x40 : 0) | (ov ? 4 : 0);
      this.a = s & 255;
    }
    subb(v) {
      const a = this.a, c = this.cy, s = a - v - c;
      const ac = (a & 15) - (v & 15) - c < 0, ov = ((a ^ v) & (a ^ s) & 0x80) !== 0;
      this.psw = (this.psw & 0x3B) | (s < 0 ? 0x80 : 0) | (ac ? 0x40 : 0) | (ov ? 4 : 0);
      this.a = s & 255;
    }
    timers(n) {
      const S = this.sfr;
      for (let i = 0; i < 2; i++) {
        const on = S[0x88] & (i ? 0x40 : 0x10); if (!on) continue;
        const m = S[0x89] >> (i * 4); if (m & 4) continue;    // 计数方式由 pulse() 驱动
        this.count(i, n, m & 3);
      }
    }
    count(i, n, mode) {
      const S = this.sfr, tl = 0x8A + i, th = 0x8C + i, tf = i ? 0x80 : 0x20;
      if (mode === 1) {
        const v = (S[th] << 8 | S[tl]) + n; S[th] = v >> 8 & 255; S[tl] = v & 255;
        if (v > 65535) this.overflow(i, tf);
      } else if (mode === 2) {
        for (let k = 0; k < n; k++) if (++S[tl] === 256 || S[tl] === 0) { S[tl] = S[th]; this.overflow(i, tf); }
      } else if (mode === 0) {
        const v = (S[th] << 5 | S[tl] & 31) + n; S[th] = v >> 5 & 255; S[tl] = v & 31;
        if (v > 8191) this.overflow(i, tf);
      }
    }
    overflow(i, tf) {
      this.sfr[0x88] |= tf;
      if (i === 1 && this.txLeft > 0) {                       // 串口方式 1/3：T1 溢出 32 次（SMOD=1 时 16 次）移 1 位
        this.txDiv = (this.txDiv || 0) + 1;
        if (this.txDiv >= (this.sfr[0x87] & 0x80 ? 16 : 32)) { this.txDiv = 0; if (--this.txLeft === 0) this.sfr[0x98] |= 2; }
      }
    }
    pulse(i) { const m = this.sfr[0x89] >> (i * 4); if (this.sfr[0x88] & (i ? 0x40 : 0x10) && m & 4) this.count(i, 1, m & 3); }
    extInt(i) { this.sfr[0x88] |= i ? 8 : 2; }                // 模拟一次下降沿
    receive(v) { if (this.sfr[0x98] & 0x10) { this.rx = v; this.sfr[0x98] |= 1; } }
    interrupts() {
      if (this.blockInt) { this.blockInt = false; return; }
      const S = this.sfr, ie = S[0xA8], ip = S[0xB8], t = S[0x88];
      if (!(ie & 0x80)) return;
      const req = [t & 2, t & 0x20, t & 8, t & 0x80, S[0x98] & 3];
      const cur = this.level.length ? this.level[this.level.length - 1] : -1;
      for (const pr of [1, 0]) {
        if (pr <= cur) return;
        for (let i = 0; i < 5; i++) {
          if (!req[i] || !(ie >> i & 1) || (ip >> i & 1) !== pr) continue;
          if (i < 4) S[0x88] &= ~[2, 0x20, 8, 0x80][i];
          this.push(this.pc & 255); this.push(this.pc >> 8);
          this.pc = 3 + 8 * i; this.level.push(pr); this.tick(2);
          return;
        }
      }
    }
    tick(n) { this.cycles += n; this.timers(n); if (this.onTick) this.onTick(n); }
    step() {
      this.interrupts();
      const f = () => { const v = this.code[this.pc]; this.pc = this.pc + 1 & 65535; return v; };
      const op = f(), lo = op & 15, hi = op >> 4;
      const rel = o => { this.pc = this.pc + (o > 127 ? o - 256 : o) & 65535; };
      let cyc = 1;
      // 低 4 位 4~F 的通用操作数
      const src = latch => lo === 4 ? f() : lo === 5 ? this.rd(f(), latch) : lo < 8 ? this.ram[this.ram[this.rAddr(lo & 1)]] : this.ram[this.rAddr(lo & 7)];
      if (lo === 1) {                                         // AJMP / ACALL
        const l = f(), t = (this.pc & 0xF800) | (op >> 5) << 8 | l;
        if (op & 0x10) { this.push(this.pc & 255); this.push(this.pc >> 8); }
        this.pc = t; cyc = 2;
      } else if (lo >= 4 && !(lo === 4 && [0, 1, 7, 8, 0xA, 0xB, 0xC, 0xD, 0xE, 0xF].includes(hi)) &&
                 !(lo === 5 && [0xA].includes(hi))) {
        cyc = this.regular(op, hi, lo, f, src, rel);
      } else cyc = this.special(op, f, rel);
      this.parity(); this.tick(cyc);
    }
    regular(op, hi, lo, f, src, rel) {
      const ri = () => this.ram[this.rAddr(lo & 1)];
      const put = v => { if (lo < 8) this.ram[ri()] = v; else this.ram[this.rAddr(lo & 7)] = v; };
      switch (hi) {
        case 0: case 1: {                                     // INC / DEC
          const d = hi ? -1 : 1;
          if (lo === 5) { const a = f(); this.wr(a, this.rd(a, true) + d); } else put(src() + d & 255);
          return 1;
        }
        case 2: this.add(src(), 0); return 1;
        case 3: this.add(src(), this.cy); return 1;
        case 4: this.a |= src(); return 1;
        case 5: this.a &= src(); return 1;
        case 6: this.a ^= src(); return 1;
        case 7: if (lo === 5) { const a = f(); this.wr(a, f()); return 2; } put(f()); return 1;
        case 8: { if (lo === 5) { const s = f(), d = f(); this.wr(d, this.rd(s)); return 2; } const d = f(); this.wr(d, src()); return 2; }
        case 9: this.subb(src()); return 1;
        case 0xA: put(this.rd(f())); return 2;
        case 0xB: {                                           // CJNE
          let x, y;
          if (lo === 5) { x = this.a; y = this.rd(f()); } else { x = src(); y = f(); }
          const r = f(); this.cy = x < y; if (x !== y) rel(r); return 2;
        }
        case 0xC: {                                           // XCH
          const t = this.a;
          if (lo === 5) { const a = f(); this.a = this.rd(a); this.wr(a, t); } else { const v = src(); put(t); this.a = v; }
          return 1;
        }
        case 0xD: {
          if (lo === 5) { const a = f(), r = f(), v = this.rd(a, true) - 1 & 255; this.wr(a, v); if (v) rel(r); return 2; }
          if (lo < 8) { const p = ri(), v = this.ram[p]; this.ram[p] = v & 0xF0 | this.a & 15; this.a = this.a & 0xF0 | v & 15; return 1; }
          const v = src() - 1 & 255; put(v); const r = f(); if (v) rel(r); return 2;
        }
        case 0xE: this.a = src(); return 1;
        case 0xF: if (lo === 5) this.wr(f(), this.a); else put(this.a); return 1;
      }
    }
    special(op, f, rel) {
      const jb = c => { const r = f(); if (c) rel(r); return 2; };
      const x8 = () => this.sfr[0xA0] << 8 | this.ram[this.rAddr(op & 1)];
      const xr = a => this.onXRead ? this.onXRead(a) : this.xram[a];
      const xw = a => { this.xram[a] = this.a; if (this.onXWrite) this.onXWrite(a, this.a); };
      let b, v;
      switch (op) {
        case 0x00: return 1;
        case 0x02: v = f() << 8; this.pc = v | f(); return 2;
        case 0x12: v = f() << 8; v |= f(); this.push(this.pc & 255); this.push(this.pc >> 8); this.pc = v; return 2;
        case 0x22: v = this.pop() << 8; this.pc = v | this.pop(); return 2;
        case 0x32: v = this.pop() << 8; this.pc = v | this.pop(); this.level.pop(); this.blockInt = true; return 2;
        case 0x03: v = this.a; this.a = (v >> 1 | v << 7) & 255; return 1;
        case 0x13: v = this.a; this.a = v >> 1 | this.cy << 7; this.cy = v & 1; return 1;
        case 0x23: v = this.a; this.a = (v << 1 | v >> 7) & 255; return 1;
        case 0x33: v = this.a; this.a = (v << 1 | this.cy) & 255; this.cy = v >> 7; return 1;
        case 0x04: this.a = this.a + 1 & 255; return 1;
        case 0x14: this.a = this.a - 1 & 255; return 1;
        case 0x10: b = f(); if (this.rdBit(b, true)) { this.wrBit(b, 0); return jb(true); } return jb(false);
        case 0x20: b = f(); return jb(this.rdBit(b));
        case 0x30: b = f(); return jb(!this.rdBit(b));
        case 0x40: return jb(this.cy);
        case 0x50: return jb(!this.cy);
        case 0x60: return jb(this.a === 0);
        case 0x70: return jb(this.a !== 0);
        case 0x80: return jb(true);
        case 0x42: b = f(); this.wr(b, this.rd(b, true) | this.a); return 1;
        case 0x43: b = f(); this.wr(b, this.rd(b, true) | f()); return 2;
        case 0x52: b = f(); this.wr(b, this.rd(b, true) & this.a); return 1;
        case 0x53: b = f(); this.wr(b, this.rd(b, true) & f()); return 2;
        case 0x62: b = f(); this.wr(b, this.rd(b, true) ^ this.a); return 1;
        case 0x63: b = f(); this.wr(b, this.rd(b, true) ^ f()); return 2;
        case 0x72: this.cy = this.cy | this.rdBit(f()); return 2;
        case 0x82: this.cy = this.cy & this.rdBit(f()); return 2;
        case 0xA0: this.cy = this.cy | !this.rdBit(f()); return 2;
        case 0xB0: this.cy = this.cy & !this.rdBit(f()); return 2;
        case 0x73: this.pc = this.a + this.dptr & 65535; return 2;
        case 0x74: this.a = f(); return 1;
        case 0x83: this.a = this.code[this.a + this.pc & 65535]; return 2;
        case 0x93: this.a = this.code[this.a + this.dptr & 65535]; return 2;
        case 0x84: {
          const d = this.sfr[0xF0], a = this.a; this.psw &= 0x7B;
          if (!d) this.psw |= 4; else { this.a = a / d | 0; this.sfr[0xF0] = a % d; } return 4;
        }
        case 0xA4: v = this.a * this.sfr[0xF0]; this.a = v & 255; this.sfr[0xF0] = v >> 8; this.psw = this.psw & 0x7B | (v > 255 ? 4 : 0); return 4;
        case 0x90: v = f() << 8; this.dptr = v | f(); return 2;
        case 0xA3: this.dptr = this.dptr + 1 & 65535; return 2;
        case 0x92: this.wrBit(f(), this.cy); return 2;
        case 0xA2: this.cy = this.rdBit(f()); return 1;
        case 0xB2: b = f(); this.wrBit(b, !this.rdBit(b, true)); return 1;
        case 0xB3: this.cy = !this.cy; return 1;
        case 0xC2: this.wrBit(f(), 0); return 1;
        case 0xC3: this.cy = 0; return 1;
        case 0xD2: this.wrBit(f(), 1); return 1;
        case 0xD3: this.cy = 1; return 1;
        case 0xB4: { v = f(); const r = f(); this.cy = this.a < v; if (this.a !== v) rel(r); return 2; }
        case 0xC0: this.push(this.rd(f())); return 2;
        case 0xD0: this.wr(f(), this.pop()); return 2;
        case 0xC4: v = this.a; this.a = (v << 4 | v >> 4) & 255; return 1;
        case 0xD4: {
          let a = this.a, c = this.cy;
          if ((a & 15) > 9 || this.psw & 0x40) { a += 6; if (a > 255) c = 1; a &= 255; if (true) { } }
          if ((a >> 4) > 9 || c) { a += 0x60; if (a > 255) c = 1; }
          this.a = a & 255; this.cy = c; return 1;
        }
        case 0xE0: this.a = xr(this.dptr); return 2;
        case 0xE2: case 0xE3: this.a = xr(x8()); return 2;
        case 0xF0: xw(this.dptr); return 2;
        case 0xF2: case 0xF3: xw(x8()); return 2;
        case 0xE4: this.a = 0; return 1;
        case 0xF4: this.a = ~this.a & 255; return 1;
      }
      throw new Error('未定义的机器码 ' + op.toString(16) + ' @ ' + this.pc.toString(16));
    }
  }

  /* ---------------- 汇编器（两遍扫描） ---------------- */
  function assemble(text) {
    const sym = Object.create(null), bitSym = Object.create(null), lines = [];
    const err = (n, m) => { const e = new Error('第 ' + n + ' 行：' + m); e.line = n; throw e; };
    text.split(/\r?\n/).forEach((raw, i) => {
      let s = raw.replace(/；/g, ';').replace(/，/g, ',').replace(/：/g, ':');
      let out = '', q = false;
      for (const ch of s) { if (ch === "'") q = !q; if (ch === ';' && !q) break; out += q ? ch : ch.toUpperCase(); }
      s = out.trim(); let label = null;
      let m = s.match(/^([A-Z_][A-Z0-9_]*)\s*:\s*(.*)$/); if (m) { label = m[1]; s = m[2].trim(); }
      m = s.match(/^([A-Z_][A-Z0-9_]*)\s+(EQU|BIT|DATA)\s+(.+)$/);
      if (m) { lines.push({ n: i + 1, def: m[2], name: m[1], arg: m[3].trim() }); return; }
      if (!s && !label) return;
      m = s.match(/^([A-Z]+)\s*(.*)$/);
      if (s && !m) err(i + 1, '看不懂：' + s);
      const args = [];
      if (m && m[2]) { let cur = '', qq = false; for (const ch of m[2]) { if (ch === "'") qq = !qq; if (ch === ',' && !qq) { args.push(cur.trim()); cur = ''; } else cur += ch; } args.push(cur.trim()); }
      lines.push({ n: i + 1, label, op: m ? m[1] : null, args: args.map(a => a.replace(/\s*([+@#.])\s*/g, '$1')) });
    });

    const num = t => {
      if (/^\d[0-9A-F]*H$/.test(t)) return parseInt(t, 16);
      if (/^[01]+B$/.test(t)) return parseInt(t, 2);
      if (/^\d+D?$/.test(t)) return parseInt(t, 10);
      if (/^0X[0-9A-F]+$/.test(t)) return parseInt(t, 16);
      return null;
    };
    let strict = false;
    const val = (t, n, pc) => {
      t = t.trim(); let total = 0, m; const re = /([+-]?)\s*('.'|\$|[A-Z0-9_]+)\s*/gy; let last = 0;
      while ((m = re.exec(t))) {
        last = re.lastIndex; let v = m[2] === '$' ? pc : m[2][0] === "'" ? m[2].charCodeAt(1) : num(m[2]);
        if (v === null) {
          if (m[2] in sym) v = sym[m[2]]; else if (m[2] in SFR) v = SFR[m[2]];
          else if (/^[A-F][0-9A-F]*H$/.test(m[2])) err(n, m[2] + ' 以字母开头的十六进制数前面要补 0，写成 0' + m[2]);
          else if (strict) err(n, '没有定义过 ' + m[2]); else v = 0;
        }
        total += m[1] === '-' ? -v : v; if (last >= t.length) break;
      }
      if (last < t.length) err(n, '看不懂操作数 ' + t);
      return total;
    };
    const bit = (t, n) => {
      if (t in bitSym) return bitSym[t]; if (t in BITS) return BITS[t];
      const m = t.match(/^(.+)\.([0-7])$/);
      if (m) {
        const b = val(m[1], n, 0);
        if (b >= 0x20 && b < 0x30) return (b - 0x20) * 8 + +m[2];
        if (b >= 0x80 && b % 8 === 0) return b + +m[2];
        if (strict) err(n, m[1] + ' 不能位寻址'); return 0;
      }
      return val(t, n, 0);
    };
    const kind = t => {
      if (t === 'A') return 'A'; if (t === 'C') return 'C'; if (t === 'AB') return 'AB'; if (t === 'DPTR') return 'DPTR';
      if (/^R[0-7]$/.test(t)) return 'R'; if (/^@R[01]$/.test(t)) return '@R'; if (t === '@DPTR') return '@DPTR';
      if (t === '@A+DPTR') return '@A+DPTR'; if (t === '@A+PC') return '@A+PC'; if (t[0] === '#') return '#'; if (t[0] === '/') return '/'; return 'd';
    };

    const out = []; let pass, pc;
    const encode = (L) => {
      const { op, args: a, n } = L, k = a.map(kind), key = k.join(',');
      const R = i => 8 + +a[i][1], I = i => 6 + +a[i][2];
      const V = i => val(a[i].replace(/^#/, ''), n, pc);
      const im = i => { const v = V(i); if (strict && (v > 255 || v < -128)) err(n, '立即数 ' + a[i] + ' 超过 8 位'); return v & 255; };
      const D = i => { const v = V(i); if (strict && (v < 0 || v > 255)) err(n, '直接地址 ' + a[i] + ' 超出 00H~FFH'); return v & 255; };
      const rel = (i, len) => { const o = V(i) - (pc + len); if (strict && (o < -128 || o > 127)) err(n, '跳转太远，换 LJMP'); return o & 255; };
      const bad = () => err(n, '没有这条指令：' + op + ' ' + a.join(','));
      const alu = base => k[0] !== 'A' ? null : k[1] === '#' ? [base + 4, im(1)] : k[1] === 'd' ? [base + 5, D(1)] : k[1] === '@R' ? [base + I(1)] : k[1] === 'R' ? [base + R(1)] : null;
      const logic = base => k[0] === 'A' ? alu(base) : k[0] === 'd' && k[1] === 'A' ? [base + 2, D(0)] : k[0] === 'd' && k[1] === '#' ? [base + 3, D(0), im(1)] : null;
      let r = null, v;
      switch (op) {
        case 'NOP': r = [0]; break; case 'RET': r = [0x22]; break; case 'RETI': r = [0x32]; break;
        case 'MOV':
          if (key === 'DPTR,#') { v = V(1); r = [0x90, v >> 8 & 255, v & 255]; }
          else if (key === 'C,d') r = [0xA2, bit(a[1], n)]; else if (key === 'd,C') r = [0x92, bit(a[0], n)];
          else if (key === 'A,#') r = [0x74, im(1)]; else if (key === 'A,d') r = [0xE5, D(1)]; else if (key === 'A,@R') r = [0xE0 + I(1)]; else if (key === 'A,R') r = [0xE0 + R(1)];
          else if (key === 'R,A') r = [0xF0 + R(0)]; else if (key === 'R,#') r = [0x70 + R(0), im(1)]; else if (key === 'R,d') r = [0xA0 + R(0), D(1)];
          else if (key === '@R,A') r = [0xF0 + I(0)]; else if (key === '@R,#') r = [0x70 + I(0), im(1)]; else if (key === '@R,d') r = [0xA0 + I(0), D(1)];
          else if (key === 'd,A') r = [0xF5, D(0)]; else if (key === 'd,#') r = [0x75, D(0), im(1)]; else if (key === 'd,d') r = [0x85, D(1), D(0)];
          else if (key === 'd,R') r = [0x80 + R(1), D(0)]; else if (key === 'd,@R') r = [0x80 + I(1), D(0)];
          break;
        case 'MOVC': r = key === 'A,@A+DPTR' ? [0x93] : key === 'A,@A+PC' ? [0x83] : null; break;
        case 'MOVX': r = key === 'A,@DPTR' ? [0xE0] : key === '@DPTR,A' ? [0xF0] : key === 'A,@R' ? [0xE2 + +a[1][2]] : key === '@R,A' ? [0xF2 + +a[0][2]] : null; break;
        case 'ADD': r = alu(0x20); break; case 'ADDC': r = alu(0x30); break; case 'SUBB': r = alu(0x90); break;
        case 'ORL': r = k[0] === 'C' ? k[1] === '/' ? [0xA0, bit(a[1].slice(1), n)] : [0x72, bit(a[1], n)] : logic(0x40); break;
        case 'ANL': r = k[0] === 'C' ? k[1] === '/' ? [0xB0, bit(a[1].slice(1), n)] : [0x82, bit(a[1], n)] : logic(0x50); break;
        case 'XRL': r = logic(0x60); break;
        case 'INC': case 'DEC': v = op === 'INC' ? 0 : 0x10;
          r = key === 'A' ? [v + 4] : key === 'd' ? [v + 5, D(0)] : key === '@R' ? [v + I(0)] : key === 'R' ? [v + R(0)] : key === 'DPTR' && !v ? [0xA3] : null; break;
        case 'MUL': r = key === 'AB' ? [0xA4] : null; break; case 'DIV': r = key === 'AB' ? [0x84] : null; break;
        case 'DA': r = [0xD4]; break; case 'RR': r = [3]; break; case 'RRC': r = [0x13]; break; case 'RL': r = [0x23]; break; case 'RLC': r = [0x33]; break; case 'SWAP': r = [0xC4]; break;
        case 'CLR': r = key === 'A' ? [0xE4] : key === 'C' ? [0xC3] : key === 'd' ? [0xC2, bit(a[0], n)] : null; break;
        case 'CPL': r = key === 'A' ? [0xF4] : key === 'C' ? [0xB3] : key === 'd' ? [0xB2, bit(a[0], n)] : null; break;
        case 'SETB': r = key === 'C' ? [0xD3] : key === 'd' ? [0xD2, bit(a[0], n)] : null; break;
        case 'XCH': r = key === 'A,d' ? [0xC5, D(1)] : key === 'A,@R' ? [0xC0 + I(1)] : key === 'A,R' ? [0xC0 + R(1)] : null; break;
        case 'XCHD': r = key === 'A,@R' ? [0xD0 + I(1)] : null; break;
        case 'PUSH': case 'POP': if (k[0] !== 'd') err(n, op + ' 后面要写直接地址，累加器要写成 ACC'); r = [op === 'PUSH' ? 0xC0 : 0xD0, D(0)]; break;
        case 'LJMP': case 'LCALL': v = V(0); r = [op === 'LJMP' ? 2 : 0x12, v >> 8 & 255, v & 255]; break;
        case 'AJMP': case 'ACALL': v = V(0); r = [(v >> 8 & 7) << 5 | (op === 'AJMP' ? 1 : 0x11), v & 255]; break;
        case 'JMP': r = key === '@A+DPTR' ? [0x73] : (v = V(0), [2, v >> 8 & 255, v & 255]); break;
        case 'CALL': v = V(0); r = [0x12, v >> 8 & 255, v & 255]; break;
        case 'SJMP': r = [0x80, rel(0, 2)]; break; case 'JC': r = [0x40, rel(0, 2)]; break; case 'JNC': r = [0x50, rel(0, 2)]; break;
        case 'JZ': r = [0x60, rel(0, 2)]; break; case 'JNZ': r = [0x70, rel(0, 2)]; break;
        case 'JB': r = [0x20, bit(a[0], n), rel(1, 3)]; break; case 'JNB': r = [0x30, bit(a[0], n), rel(1, 3)]; break; case 'JBC': r = [0x10, bit(a[0], n), rel(1, 3)]; break;
        case 'DJNZ': r = k[0] === 'R' ? [0xD0 + R(0), rel(1, 2)] : k[0] === 'd' ? [0xD5, D(0), rel(1, 3)] : null; break;
        case 'CJNE': r = k[0] === 'A' && k[1] === '#' ? [0xB4, im(1), rel(2, 3)] : k[0] === 'A' && k[1] === 'd' ? [0xB5, D(1), rel(2, 3)] :
          k[0] === '@R' && k[1] === '#' ? [0xB0 + I(0), im(1), rel(2, 3)] : k[0] === 'R' && k[1] === '#' ? [0xB0 + R(0), im(1), rel(2, 3)] : null; break;
        case 'DB': r = []; for (const x of a) if (/^'.*'$/.test(x) && x.length !== 3) for (const c of x.slice(1, -1)) r.push(c.charCodeAt(0)); else r.push(val(x, n, pc) & 255); break;
        case 'DW': r = []; for (const x of a) { v = val(x, n, pc); r.push(v >> 8 & 255, v & 255); } break;
        case 'DS': r = new Array(V(0)).fill(0); break;
        default: err(n, '不认识的指令 ' + op);
      }
      return r || bad();
    };

    const code = new Uint8Array(65536), map = {};
    for (pass = 0; pass < 2; pass++) {
      strict = pass === 1; pc = 0;
      for (const L of lines) {
        if (L.def) { if (L.def === 'BIT') bitSym[L.name] = bit(L.arg, L.n); else if (/^P\d\.\d$/.test(L.arg)) bitSym[L.name] = bit(L.arg, L.n); else sym[L.name] = val(L.arg.replace(/^#/, ''), L.n, pc); continue; }
        if (L.label) { if (!pass && L.label in sym) err(L.n, '标号 ' + L.label + ' 重复'); sym[L.label] = pc; }
        if (!L.op) continue;
        if (L.op === 'ORG') { pc = val(L.args[0], L.n, pc); continue; }
        if (L.op === 'END') break;
        const b = encode(L);
        if (pass) { code.set(b, pc); if (!/^D[BWS]$/.test(L.op)) map[pc] = L.n; out.push({ pc, bytes: b, line: L.n }); }
        pc += b.length;
      }
    }
    return { code, map, sym, list: out };
  }

  function loadHex(text) {
    const code = new Uint8Array(65536);
    for (const l of text.split(/\r?\n/)) {
      if (l[0] !== ':') continue;
      const b = l.slice(1).match(/../g).map(x => parseInt(x, 16));
      if (b[3] === 0) code.set(b.slice(4, 4 + b[0]), b[1] << 8 | b[2]);
    }
    return code;
  }

  const api = { CPU, assemble, loadHex, SFR, BITS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MCS51 = api;
})(typeof self !== 'undefined' ? self : this);
