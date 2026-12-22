(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const hx = (n, w = 2) => (n >>> 0).toString(16).toUpperCase().padStart(w, '0') + 'H';
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const chan = s => (/^[A-F]/.test(s) ? '0' : '') + s; // 汇编里字母开头要补 0

  /* 目录、进度、主题、打印 */
  const side = $('#side'), menu = $('#menu');
  const openMenu = v => { side.classList.toggle('open', v); menu.setAttribute('aria-expanded', v); };
  menu.onclick = () => openMenu(!side.classList.contains('open'));
  side.addEventListener('click', e => { if (e.target.closest('a')) openMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') openMenu(false); });
  const done = store.get('jlu-done', {}), boxes = $$('[data-done]'), total = $$('.side [data-done]').length;
  const showDone = () => { boxes.forEach(b => { b.checked = !!done[b.dataset.done]; }); const n = $$('.side [data-done]').filter(b => b.checked).length; $('#bar').style.width = n / total * 100 + '%'; $('#pct').textContent = n ? `学完 ${n} / ${total} 章` : '勾选已学完的章节'; };
  boxes.forEach(b => b.onchange = () => { done[b.dataset.done] = b.checked; store.set('jlu-done', done); showDone(); });
  showDone();
  const links = {}; $$('.side li').forEach(li => { links[$('a', li).hash.slice(1)] = li; });
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { $$('.side li.on').forEach(x => x.classList.remove('on')); const li = links[e.target.id]; if (li) li.classList.add('on'); } }), { rootMargin: '-15% 0px -75% 0px' }); $$('section.ch').forEach(s => io.observe(s)); }
  $('#theme').onclick = () => { const r = document.documentElement, cur = r.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); r.dataset.theme = cur === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('jlu-theme', r.dataset.theme); } catch (e) { } };
  $$('[data-print]').forEach(b => b.onclick = () => { document.body.classList.add('sheet'); window.print(); });
  window.addEventListener('afterprint', () => document.body.classList.remove('sheet'));

  /* 时间表 */
  const plan = p => { $$('[data-plan]').forEach(b => b.setAttribute('aria-pressed', b.dataset.plan === p)); $$('[data-planbox]').forEach(d => { d.hidden = d.dataset.planbox !== p; }); store.set('jlu-plan', p); };
  $$('[data-plan]').forEach(b => b.onclick = () => plan(b.dataset.plan)); plan(store.get('jlu-plan', '6'));

  /* 引脚图 */
  const pick = g => { $$('.dip .sel').forEach(x => x.classList.remove('sel')); g.classList.add('sel'); const i = +g.dataset.pin, p = PINS[i]; $('#pinfo').innerHTML = `<b>第 ${i + 1} 脚　${p[0]}</b>${p[2]}`; };
  $$('.dip .pin').forEach(g => { g.addEventListener('click', () => pick(g)); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(g); } }); });

  /* 复制 */
  $$('[data-copy]').forEach(b => b.onclick = async () => {
    const pre = b.closest('.cd').querySelector('pre');
    try { await navigator.clipboard.writeText(pre.textContent); b.textContent = '已复制'; } catch (e) { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = '已选中，按 Ctrl+C'; }
    setTimeout(() => { b.textContent = '复制'; }, 1800);
  });

  /* 进制换算 */
  const base = $('#t-base'), bi = $$('[data-b]', base), bo = $('.out', base);
  const baseShow = (n, from) => {
    bi.forEach(i => { if (i !== from) i.value = n === null ? '' : n.toString(+i.dataset.b).toUpperCase(); });
    if (n === null) { bo.textContent = '请输入 0～65535 之间的数。'; return; }
    const h = n.toString(16).toUpperCase(), bin = n.toString(2).padStart(Math.ceil(n.toString(2).length / 4) * 4, '0').replace(/(....)(?=.)/g, '$1 ');
    const calc = h.split('').map((c, i) => `${parseInt(c, 16)}×${16 ** (h.length - 1 - i)}`).join('＋');
    bo.innerHTML = `<b>${h}H</b>＝${calc}＝${n}\n二进制每 4 位一组：${bin}` + (n < 256 ? `\n当 8 位有符号数看：${n > 127 ? n - 256 : n}` : '');
  };
  bi.forEach(i => i.oninput = () => { const b = +i.dataset.b, s = i.value.replace(/\s|H$|B$/gi, m => (b === 16 && /b/i.test(m)) ? m : ''); const okc = { 10: /^\d+$/, 16: /^[0-9a-f]+$/i, 2: /^[01]+$/ }[b].test(s); const n = okc ? parseInt(s, b) : NaN; baseShow(n >= 0 && n <= 65535 ? n : null, i); });
  baseShow(180);

  /* 定时初值 */
  const tm = $('#t-timer'), timer = () => {
    const f = +$('[data-f]', tm).value, m = +$('[data-m]', tm).value, us = $('[data-t]', tm).value * $('[data-u]', tm).value, out = $('.out', tm);
    if (!(f > 0) || !(us > 0)) { out.textContent = '晶振和时间都要大于 0。'; return; }
    const cyc = 12 / f, N = us / cyc, n = Math.round(N), max = [8192, 65536, 256][m], r = x => +x.toFixed(4);
    let s = `① 机器周期＝12÷${f}MHz＝${r(cyc)}μs\n② 要数 N＝${us}÷${r(cyc)}＝${r(N)}${Math.abs(N - n) > 1e-6 ? `，取整 ${n}` : ''}\n`;
    if (n < 1) s += '③ 时间太短，还不到一个机器周期，定不了。';
    else if (n > max) { const k = Math.ceil(n / max); let q = k; while (q < k + 200 && (n / q) % 1) q++; if (q >= k + 200) q = k; const nice = [50000, 20000, 10000, 5000, 1000, 250, 200, 100].find(v => v / cyc <= max && us % v === 0); if (nice) q = us / nice; s += `③ ${n} 大于这个方式的最大值 ${max}，一次定不了。\n   办法：每次数 ${r(n / q)}，也就是定时 ${r(us / q / 1000)}ms，中断 ${q} 次。把上面的时间改成 ${r(us / q / 1000)}ms 再算初值。`; }
    else {
      const x = max - n; s += `③ 初值 X＝${max}－${n}＝${x}＝<b>${hx(x, m === 1 ? 4 : m ? 2 : 4)}</b>\n`;
      const c = v => chan(hx(v));
      if (m === 1) s += `④ TH＝<b>${c(x >> 8)}</b>，TL＝<b>${c(x & 255)}</b>`;
      else if (m === 2) s += `④ TH＝TL＝<b>${c(x)}</b>，自动重装，中断里不用再装`;
      else s += `④ 13 位二进制：${x.toString(2).padStart(13, '0').replace(/^(.{8})/, '$1 ')}\n   高 8 位给 TH＝<b>${c(x >> 5)}</b>，低 5 位给 TL＝<b>${c(x & 31)}</b>`;
      s += `\nTMOD：用 T0 写 <b>${hx(m)}</b>，用 T1 写 <b>${hx(m << 4)}</b>`;
      if (n * cyc !== us && Math.abs(n * cyc - us) > 1e-6) s += `\n实际定时 ${r(n * cyc)}μs，有一点误差`;
    }
    out.innerHTML = s;
  };
  tm.addEventListener('input', timer); timer();

  /* 波特率 */
  const bd = $('#t-baud'), baud = () => {
    const f = +$('[data-f]', bd).value, b = +$('[data-b]', bd).value, sm = +$('[data-s]', bd).value, k = sm ? 192 : 384, out = $('.out', bd);
    if (!(f > 0)) { out.textContent = '晶振要大于 0。'; return; }
    const d = f * 1e6 / k / b, n = Math.max(1, Math.round(d));
    if (n > 256) { out.textContent = '初值小于 0，T1 方式 2 做不到这么低的波特率。'; return; }
    const real = f * 1e6 / k / n, err = (real - b) / b * 100;
    out.innerHTML = `X＝256－${+(f * 1e6).toFixed(0)}÷（${k}×${b}）＝256－${+d.toFixed(3)}\nTH1＝TL1＝<b>${chan(hx(256 - n))}</b>\n实际波特率 ${real.toFixed(0)}，误差 ${err.toFixed(2)}%${Math.abs(err) > 2.5 ? '，太大，通信会出错' : ''}`;
  };
  bd.addEventListener('input', baud); baud();

  /* 段码器 */
  const SEG = [0x3F, 6, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 7, 0x7F, 0x6F, 0x77, 0x7C, 0x39, 0x5E, 0x79, 0x71];
  const P = ['M22 12h50', 'M80 20v50', 'M80 90v50', 'M22 148h50', 'M14 90v50', 'M14 20v50', 'M22 80h50', 'M98 148h.1'];
  const pad = $('#segpad'); let seg = 0x4F;
  pad.innerHTML = P.map((d, i) => `<path d="${d}" data-s="${i}" tabindex="0" role="button" aria-label="${'abcdefg'[i] || 'dp'} 段" stroke-width="${i === 7 ? 15 : 12}" stroke-linecap="round" style="cursor:pointer"/>`).join('');
  const segShow = () => { $$('path', pad).forEach((p, i) => { p.style.stroke = seg >> i & 1 ? 'var(--bad)' : 'var(--line)'; p.setAttribute('aria-pressed', !!(seg >> i & 1)); }); const k = SEG.indexOf(seg & 127); $('#t-seg .out').innerHTML = `dp g f e d c b a ＝ ${seg.toString(2).padStart(8, '0')}\n共阴段码 <b>${hx(seg)}</b>，共阳段码 <b>${hx(255 - seg)}</b>\n${k >= 0 ? '显示的是 ' + k.toString(16).toUpperCase() : '不是标准数字'}`; };
  const flip = e => { const p = e.target.closest('[data-s]'); if (p) { seg ^= 1 << p.dataset.s; segShow(); } };
  pad.addEventListener('click', flip); pad.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(e); } });
  $('#segnum').innerHTML = SEG.map((_, i) => `<button class="btn" style="padding:2px 10px" data-n="${i}">${i.toString(16).toUpperCase()}</button>`).join('');
  $('#segnum').onclick = e => { if (e.target.dataset.n) { seg = SEG[e.target.dataset.n]; segShow(); } }; segShow();

  /* 单步仿真 */
  const SAY = { MOV: '把右边的内容复制到左边', MOVX: '访问片外 RAM，只能经过 A', MOVC: '从程序存储器查表', PUSH: 'SP 先加 1，再把数存到栈顶', POP: '取出栈顶的数，SP 再减 1', XCH: '两边内容互换', SWAP: 'A 的高 4 位和低 4 位互换', ADD: 'A 加上右边，结果放 A', ADDC: 'A 加右边，再加进位 CY', SUBB: 'A 减右边，再减借位 CY', INC: '加 1', DEC: '减 1', MUL: 'A×B，高字节在 B，低字节在 A', DIV: 'A÷B，商在 A，余数在 B', DA: '把加法结果调整成 BCD 码', ANL: '按位与，遇 0 清零', ORL: '按位或，遇 1 置 1', XRL: '按位异或，遇 1 取反', CLR: '清 0', CPL: '取反', SETB: '置 1', RL: 'A 循环左移一位', RR: 'A 循环右移一位', RLC: 'A 连同 CY 循环左移一位', RRC: 'A 连同 CY 循环右移一位', LJMP: '跳到目标', AJMP: '跳到目标', SJMP: '跳到目标', JMP: '跳到 A＋DPTR', JZ: 'A 等于 0 就跳', JNZ: 'A 不等于 0 就跳', JC: 'CY＝1 就跳', JNC: 'CY＝0 就跳', JB: '这一位是 1 就跳', JNB: '这一位是 0 就跳', JBC: '这一位是 1 就清 0 并跳', CJNE: '两个数不相等就跳；左边小于右边时 CY＝1', DJNZ: '先减 1，不等于 0 就跳', LCALL: '返回地址压栈，进入子程序', ACALL: '返回地址压栈，进入子程序', RET: '从子程序返回', RETI: '从中断返回', NOP: '什么也不做，等 1 个机器周期' };
  const ex = $('#s-ex'), src = $('#s-src'), lst = $('#s-lst'), say = $('#s-say'); let cpu, prog, prev, preset = {}, lines = [];
  ex.innerHTML = EXAMPLES.map(e => `<option value="${e.id}">${esc(e.title)}</option>`).join('');
  const snap = () => { cpu.parity && cpu.parity(); const s = cpu.sfr, b = s[0xD0] & 0x18, o = { A: s[0xE0], B: s[0xF0], SP: s[0x81], DPTR: s[0x83] << 8 | s[0x82], PC: cpu.pc, P1: s[0x90], CY: s[0xD0] >> 7, AC: s[0xD0] >> 6 & 1, OV: s[0xD0] >> 2 & 1, P: s[0xD0] & 1, TMOD: s[0x89], IE: s[0xA8] }; for (let i = 0; i < 8; i++) o['R' + i] = cpu.ram[b + i]; return { o, ram: cpu.ram.slice(0, 128), cyc: cpu.cycles }; };
  const wide = k => k === 'DPTR' || k === 'PC' ? 4 : 2, fmt = (k, v) => /^(CY|AC|OV|P)$/.test(k) ? v : hx(v, wide(k));
  const ORDER = ['A', 'B', 'SP', 'DPTR', 'CY', 'AC', 'OV', 'P', 'R0', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'PC', 'P1', 'TMOD', 'IE'];
  function draw() {
    const n = snap(), p = prev || n;
    $('#s-regs').innerHTML = ORDER.map(k => `<div class="${n.o[k] !== p.o[k] && k !== 'PC' ? 'chg' : ''}"><small>${k}</small>${fmt(k, n.o[k])}</div>`).join('');
    let t = '片内 RAM   ' + [...Array(16).keys()].map(i => '+' + i.toString(16).toUpperCase()).join(' ') + '\n';
    for (let r = 0; r < 8; r++) { t += '      ' + hx(r * 16) + '  '; for (let i = 0; i < 16; i++) { const a = r * 16 + i, v = hx(n.ram[a]).slice(0, 2); t += (n.ram[a] !== p.ram[a] ? `<span class="chg">${v}</span>` : v) + ' '; } t += '\n'; }
    $('#s-ram').innerHTML = t;
    const ln = prog.map[cpu.pc] !== undefined ? prog.map[cpu.pc] : prog.map.get ? prog.map.get(cpu.pc) : undefined;
    $$('.cur', lst).forEach(x => x.classList.remove('cur')); const d = lst.children[ln - 1]; if (d) { d.classList.add('cur'); if (d.offsetTop < lst.scrollTop + 20 || d.offsetTop > lst.scrollTop + lst.clientHeight - 60) lst.scrollTop = d.offsetTop - lst.clientHeight / 3; }
    prev = n; return [n, p];
  }
  const lineOf = pc => prog.map.get ? prog.map.get(pc) : prog.map[pc];
  const setOn = v => ['step', 'over', 'run', 'reset', 'i0', 'i1'].forEach(b => { $('#s-' + b).disabled = !v; });
  function reset(msg) { cpu = new MCS51.CPU(prog.code); for (const a in preset) preset[a].forEach((v, i) => { cpu.ram[+a + i] = v; }); prev = null; draw(); say.textContent = msg || '已经复位。深色那一行是接下来要执行的。'; }
  function load() {
    try { prog = MCS51.assemble(src.value); } catch (e) { say.innerHTML = '<b>写错了</b>　' + esc(e.message); lst.innerHTML = ''; $('#s-regs').innerHTML = ''; $('#s-ram').innerHTML = ''; setOn(false); return; }
    lines = src.value.split('\n'); const at = {}; Object.keys(prog.map.get ? Object.fromEntries(prog.map) : prog.map).forEach(a => { const l = lineOf(+a); if (at[l] === undefined || +a < at[l]) at[l] = +a; });
    lst.innerHTML = lines.map((l, i) => `<div>${at[i + 1] !== undefined ? hx(at[i + 1], 4) : '     '} ${esc(l)}</div>`).join(''); lst.scrollTop = 0; setOn(true);
    const keys = Object.keys(preset); reset('载入好了' + (keys.length ? '，数据已经放在 ' + keys.map(k => hx(+k)).join('、') + ' 开始的单元里' : '') + '。点“单步”，一次执行一条。');
  }
  const mn = l => { const m = (l || '').replace(/;.*/, '').replace(/^\s*[\w$]+:/, '').trim(); return [m, (m.split(/\s+/)[0] || '').toUpperCase()]; };
  function tell(pc0) {
    const [text, op] = mn(lines[lineOf(pc0) - 1]); const [n, p] = draw(); const ch = [];
    ORDER.forEach(k => { if (k !== 'PC' && n.o[k] !== p.o[k]) ch.push(`${k} ${fmt(k, p.o[k])}→${fmt(k, n.o[k])}`); });
    for (let a = 0x20; a < 128; a++) if (n.ram[a] !== p.ram[a]) ch.push(`（${hx(a)}）＝${hx(n.ram[a])}`);
    say.innerHTML = `<b>${esc(text)}</b>　${SAY[op] || ''}。\n${ch.length ? '变了：' + ch.join('，') : cpu.pc === pc0 ? '停在原地，程序到这里就结束了（有中断的话会从这里跳走）。' : '寄存器没有变化。'}`;
  }
  $('#s-step').onclick = () => { const pc = cpu.pc; cpu.step(); tell(pc); };
  $('#s-over').onclick = () => { const pc = cpu.pc, op = cpu.code[pc]; const call = op === 0x12 || (op & 0x1F) === 0x11; if (!call) return $('#s-step').click(); const ret = pc + (op === 0x12 ? 3 : 2), sp = cpu.sfr[0x81]; let g = 0; do cpu.step(); while (g++ < 3e6 && !(cpu.pc === ret && cpu.sfr[0x81] === sp)); draw(); say.textContent = cpu.pc === ret ? '子程序执行完，已经返回。' : '子程序太久没返回，先停在这里。'; };
  $('#s-run').onclick = () => {
    const p1 = cpu.sfr[0x90], t0 = cpu.cycles; let end = ''; const t = performance.now(), us = () => (cpu.cycles - t0).toLocaleString();
    for (let g = 0; ; g++) { const pc = cpu.pc; cpu.step(); if (cpu.sfr[0x90] !== p1) { end = `P1 从 ${hx(p1)} 变成 ${hx(cpu.sfr[0x90])}，停下来给你看。`; break; } if (cpu.pc === pc && !(cpu.sfr[0xA8] & 0x80) && (cpu.code[pc] === 0x80)) { end = '程序执行完了，停在 SJMP $。'; break; } if (cpu.pc === pc && (cpu.sfr[0xA8] & 0x80) && !(cpu.sfr[0x88] & 0x50) && g > 50) { end = '主程序在等外部中断，点“按下 INT0”或“按下 INT1”试试。'; break; } if (cpu.cycles - t0 > 3e6 || ((g & 1023) === 0 && performance.now() - t > 1500)) { end = '跑了很久没有结束，先停在这里。可能是等待循环。'; break; } }
    draw(); say.textContent = `${end}\n这次用了 ${us()} 个机器周期，12MHz 时就是 ${us()}μs。`;
  };
  $('#s-reset').onclick = () => reset();
  [0, 1].forEach(i => { $('#s-i' + i).onclick = () => { cpu.extInt(i); draw(); const on = cpu.sfr[0xA8] & 0x80 && cpu.sfr[0xA8] & (i ? 4 : 1); say.textContent = `INT${i} 引脚来了一个下降沿，IE${i} 标志置 1。` + (on ? '接着点“单步”，看它跳进中断。' : '但是这个中断没有打开（EA 或 EX' + i + ' 是 0），CPU 不会理它。'); }; });
  const pickEx = id => { const e = EXAMPLES.find(x => x.id === id); if (!e) return false; ex.value = id; preset = e.ram || {}; src.value = e.src; load(); return true; };
  ex.onchange = () => pickEx(ex.value); $('#s-load').onclick = load; pickEx('demo');
  $$('[data-sim]').forEach(b => { if (!EXAMPLES.some(e => e.id === b.dataset.sim)) { b.remove(); return; } b.onclick = () => { pickEx(b.dataset.sim); $('#sim').scrollIntoView({ block: 'start' }); $('#s-step').focus({ preventScroll: true }); }; });

  /* 刷题 */
  const rec = store.get('jlu-quiz', {}), qt = $('#q-topic'), qm = $('#q-mode'), ql = $('#q-list'); let queue = [];
  Object.keys(TOPICS).forEach(k => qt.add(new Option(TOPICS[k][0], k)));
  const shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const stat = () => { const ids = QUIZ.map((_, i) => i), did = ids.filter(i => i in rec), ok = did.filter(i => rec[i]); const by = Object.keys(TOPICS).map(k => { const d = did.filter(i => QUIZ[i].t === k); return d.length ? `${TOPICS[k][0]} ${d.filter(i => rec[i]).length}/${d.length}` : ''; }).filter(Boolean); $('#q-stat').textContent = did.length ? `共 ${QUIZ.length} 题，做过 ${did.length} 题，对 ${ok.length} 题，错题本 ${did.length - ok.length} 题。\n${by.join('　')}` : `共 ${QUIZ.length} 题，还没开始。`; };
  function card(i) {
    const q = QUIZ[i], d = document.createElement('div'); d.className = 'q'; const tf = q.o.length === 2, os = tf ? ['对', '错'] : shuf(q.o.slice());
    d.innerHTML = `<p>${esc(q.q)}</p><div class="opts">${os.map(o => `<button>${esc(o)}</button>`).join('')}</div><div class="why" aria-live="polite"></div>`;
    const bs = $$('button', d); bs.forEach((b, n) => b.onclick = () => { const ok = os[n] === q.o[0]; bs.forEach((x, m) => { x.disabled = true; if (os[m] === q.o[0]) x.classList.add('r'); }); if (!ok) b.classList.add('x'); $('.why', d).innerHTML = `<strong>${ok ? '对了。' : '答案是“' + esc(q.o[0]) + '”。'}</strong>${esc(q.w)}${ok ? '' : ` <a href="#${TOPICS[q.t][1]}">回去看${TOPICS[q.t][0]}</a>`}`; rec[i] = ok ? 1 : 0; store.set('jlu-quiz', rec); stat(); });
    return d;
  }
  const more = () => { const b = queue.splice(0, 10); b.forEach(i => ql.append(card(i))); $('#q-more').hidden = !queue.length; };
  const deal = () => { queue = shuf(QUIZ.map((_, i) => i).filter(i => (qt.value ? QUIZ[i].t === qt.value : QUIZ[i].t !== 'emb') && (qm.value === 'all' || (qm.value === 'new' ? !(i in rec) : rec[i] === 0)))); ql.innerHTML = queue.length ? '' : `<p>${qm.value === 'wrong' ? '这里没有错题。' : '这个范围的题都做过了。'}</p>`; more(); stat(); };
  qt.onchange = qm.onchange = deal; $('#q-shuffle').onclick = deal; $('#q-more').onclick = more;
  $('#q-clear').onclick = () => { if (confirm('清空刷题记录和错题本？')) { Object.keys(rec).forEach(k => delete rec[k]); store.set('jlu-quiz', rec); deal(); } };
  deal();
})();
