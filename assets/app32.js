// STM32 主页专用：时钟树、定时器、波特率三个计算器
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const r = (x, d = 3) => +x.toFixed(d), whole = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  const put = (id, s) => { $('#ck-' + id).textContent = s; };

  /* 点英文出中文 */
  const tip = document.createElement('div'); tip.className = 'tip'; tip.id = 'tip'; tip.hidden = true; tip.setAttribute('role', 'status'); document.body.append(tip);
  const exact = w => { let m; // 门牌号这类带数字的，直接说清是哪一个
    if ((m = w.match(/^P([AB])(\d+)$/))) return `${m[1]} 组 ${m[2]} 号脚`; if ((m = w.match(/^GPIO([AB])$/))) return `${m[1]} 组引脚`; if ((m = w.match(/^GPIO_PIN_(\d+)$/))) return `${m[1]} 号脚`;
    if ((m = w.match(/^key(\d)_(prev|cur)/))) return `按键 ${m[1]} ${m[2] === 'prev' ? '上一次' : '现在'}的样子`; if ((m = w.match(/^(LED|KEY)(\d)$/))) return m[2] + (m[1] === 'LED' ? ' 号灯' : ' 号按键'); };
  document.addEventListener('click', e => {
    const s = e.target.closest('span.t'); if (!s) { if (!e.target.closest('.tip')) tip.hidden = true; return; }
    if (s.closest('button')) return; e.preventDefault();
    const w = s.textContent, t = findTerm(w); if (!t) return;
    tip.innerHTML = '<b></b><strong></strong><span></span>'; tip.children[0].textContent = w; tip.children[1].textContent = exact(w) || t.zh; tip.children[2].textContent = t.say; tip.hidden = false;
    const b = s.getBoundingClientRect(), W = tip.offsetWidth, H = tip.offsetHeight; tip.style.left = Math.max(10, Math.min(innerWidth - W - 10, b.left)) + 'px'; tip.style.top = (b.bottom + H + 14 > innerHeight ? Math.max(10, b.top - H - 8) : b.bottom + 8) + 'px';
  });
  addEventListener('scroll', () => { tip.hidden = true; }, { passive: true }); document.addEventListener('keydown', e => { if (e.key === 'Escape') tip.hidden = true; });

  /* 每课后面的小题 */
  $$('.ask').forEach(d => { const bs = $$('button', d), why = $('.why', d); bs.forEach(b => b.onclick = () => { const ok = 'ok' in b.dataset; b.classList.add(ok ? 'r' : 'x'); b.disabled = true; if (ok) bs.forEach(x => { x.disabled = true; }); why.innerHTML = '<strong></strong><span></span>'; why.children[0].textContent = ok ? '对了。' : '不是这个，再想想。'; why.children[1].textContent = ok ? why.dataset.why : ''; }); });

  /* 词典查找 */
  $('#w-find').oninput = e => { const q = e.target.value.trim().toLowerCase(); $$('.words tbody tr').forEach(r => { r.hidden = q && !r.textContent.toLowerCase().includes(q); }); $$('.words').forEach(t => { const none = !$$('tbody tr', t).some(r => !r.hidden); t.parentNode.hidden = none; t.parentNode.previousElementSibling.hidden = none; }); };

  /* 按键和灯：按真程序的六行走，动作放慢 */
  const kt = $('#t-key'), kq = n => $(`[data-k="${n}"]`, kt), kout = $('.out', kt), lines = $$('.prog li', kt), kbtn = kq('key');
  let down = false, prev = false, lit = false, count = 0, loop = 0, busy = false;
  const mark = (...n) => lines.forEach((l, i) => l.classList.toggle('on', n.includes(i + 1)));
  const lamp = () => { kq('lamp').classList.toggle('on', lit); kq('ls').textContent = lit ? '亮' : '灭'; }, lv = x => x ? '0（按下）' : '1（没按）';
  const flip = () => { lit = !lit; count++; lamp(); };
  const press = v => {
    if (down === v) return; down = v; kbtn.classList.toggle('down', v); kq('now').textContent = lv(v);
    if (v) { kq('prev').textContent = lv(false); count = 0; flip(); mark(1, 2, 3, 4, 5); kout.textContent = '现在是 0，上次是 1：刚按下，灯变一下。'; clearInterval(loop); loop = setInterval(() => { if (kq('nocmp').checked) { flip(); mark(1, 3, 4, 5); kout.textContent = `没有和上次比，按住时灯一直在变，已经变了 ${count} 次。`; } else { kq('prev').textContent = lv(true); mark(1, 2, 6); kout.textContent = '还按着。现在是 0，上次也是 0：不是刚按下，灯不动。'; } }, 350); }
    else { clearInterval(loop); kq('prev').textContent = lv(false); mark(1, 2, 6); kout.textContent = '松手了，回到 1。灯保持刚才的样子。再按一次试试。'; }
  };
  kbtn.addEventListener('pointerdown', e => { e.preventDefault(); kbtn.focus(); try { kbtn.setPointerCapture(e.pointerId); } catch (x) { } press(true); });
  ['pointerup', 'pointercancel', 'blur'].forEach(n => kbtn.addEventListener(n, () => press(false)));
  kbtn.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(true); } }); kbtn.addEventListener('keyup', () => press(false)); kbtn.addEventListener('contextmenu', e => e.preventDefault());

  /* 调光 */
  const pw = $('#t-pwm'), pv = $('[data-k="v"]', pw), pwm = () => { const v = +pv.value; $('[data-k="lamp"]', pw).style.setProperty('--lv', v / 10); $('[data-k="cells"]', pw).innerHTML = [0, 1, 2].map(() => '<span>' + Array.from({ length: 10 }, (_, i) => `<i${i < v ? ' class="on"' : ''}></i>`).join('') + '</span>').join(''); $('.out', pw).innerHTML = `一圈 10 格，亮 ${v} 格：${v} ÷ 10 ＝ <b>${v * 10}%</b>。${v === 0 ? '一直关，灯灭。' : v === 10 ? '一直开，灯全亮。' : '上面画了连着的三圈。'}`; };
  pv.oninput = pwm; pwm();

  /* 一个字母在线上的样子 */
  const fr = $('#t-frame'), fc = $('[data-k="c"]', fr), frame = () => {
    const ch = fc.value, n = ch.charCodeAt(0), o = $('.out', fr), wv = $('[data-k="wave"]', fr); if (!ch) { o.textContent = '输入一个字母或数字。'; wv.innerHTML = ''; return; } if (n > 126 || n < 32) { o.textContent = '这里只能试英文字母、数字和常见符号，汉字要用好几个字节。'; wv.innerHTML = ''; return; }
    const bits = Array.from({ length: 8 }, (_, i) => n >> i & 1), all = [[1, '空闲'], [0, '喂'], ...bits.map((b, i) => [b, i + 1 + '']), [1, '说完了'], [1, '空闲']];
    wv.innerHTML = all.map(([b, s], i) => `<span class="${b ? 'hi' : 'lo'}${i && all[i - 1][0] !== b ? ' eg' : ''}${+s ? ' dt' : ''}"><b>${b}</b><small>${s}</small></span>`).join('');
    o.innerHTML = `“${ch.replace('&', '&amp;').replace('<', '&lt;')}”在电脑里是数字 ${n}，写成 1 和 0 就是 <b>${n.toString(2).padStart(8, '0')}</b>。发的时候从右边那位开始，所以线上看着是倒过来的。上面标 1 到 8 的格子就是这 8 位。`;
  };
  fc.oninput = frame; frame();

  /* 时钟树：改数字，图跟着变 */
  const ck = $('#t-clk'), k = n => $(`[data-k="${n}"]`, ck), co = $('.out', ck);
  const NAME = { hse: 'HSE', hsi: 'HSI', csi: 'CSI' };
  const read = () => { const src = k('src').value, hse = +k('hse').value; return { src, hse, f: { hse, hsi: 64, csi: 4 }[src], m: +k('m').value, n: +k('n').value, p: +k('p').value }; };
  function clock(note) {
    const c = read();
    if (!(c.hse >= 4 && c.hse <= 48)) { co.textContent = '外部晶振要在 4～48MHz 之间。'; return; }
    if (![c.m, c.n, c.p].every(x => Number.isInteger(x) && x > 0)) { co.textContent = 'DIVM、DIVN、DIVP 都要填大于 0 的整数。'; return; }
    const a = c.f / c.m, v = a * c.n, s = v / c.p;
    co.innerHTML = `① ${NAME[c.src]} ${c.f} ÷ ${c.m} ＝ ${r(a)}MHz\n② ${r(a)} × ${c.n} ＝ ${r(v)}MHz\n③ ${r(v)} ÷ ${c.p} ＝ <b>${r(s)}MHz</b>，这就是系统时钟 SYSCLK${s > 550 ? '\n算式没错，但芯片跑不了这么快，软件会标红。' : ''}${note ? '\n' + note : ''}`;
    put('hse', c.hse + ' MHz'); put('m', '/' + c.m); put('n', '×' + c.n); put('p', '/' + c.p);
    put('in', r(a) + ' MHz'); put('vco', r(v)); put('q', r(v / 2) + ' 给外设'); put('pll', `PLLCLK ${r(s)} MHz`); put('sys', r(s) + ' MHz');
    ['hsi', 'csi', 'hse'].forEach(x => $(`[data-mux="${x}"]`).classList.toggle('on', x === c.src));
  }
  const set = o => { Object.keys(o).forEach(x => { k(x).value = o[x]; }); };
  ck.addEventListener('input', () => clock());
  k('solve').onclick = () => {
    const c = read(), want = +k('want').value; if (!(want > 0) || !(c.f > 0) || !(c.m > 0) || !(c.p > 0)) { co.textContent = '先把数字填完整。'; return; }
    const n = want * c.p / (c.f / c.m);
    if (Math.abs(n - Math.round(n)) > 1e-9 || n < 1) { co.textContent = `DIVN ＝ ${want} × ${c.p} ÷ ${r(c.f / c.m)} ＝ ${r(n)}，不是整数。换一个 DIVM 或 DIVP 再试。`; return; }
    k('n').value = Math.round(n); clock(`反推：DIVN ＝ ${want} × ${c.p} ÷ ${r(c.f / c.m)} ＝ ${Math.round(n)}`);
  };
  k('fig1').onclick = () => { set({ src: 'hse', hse: 25, m: 5, n: 80, p: 4 }); clock(); };
  k('fig2').onclick = () => { set({ src: 'hse', hse: 25, m: 5, n: 60, p: 2 }); clock(); };
  clock();

  /* 定时和 PWM */
  const tm = $('#t-tim'), tv = n => +$(`[data-k="${n}"]`, tm).value;
  const span = s => s >= 1 ? r(s) + ' 秒' : s >= 1e-3 ? r(s * 1e3) + ' ms' : r(s * 1e6) + ' μs';
  const freq = f => f >= 1e6 ? r(f / 1e6) + ' MHz' : f >= 1e3 ? r(f / 1e3) + ' kHz' : r(f) + ' Hz';
  const timer = () => {
    const f = tv('f'), p = tv('psc'), a = tv('arr'), c = tv('ccr'), out = $('.out', tm);
    if (!(f > 0) || ![p, a, c].every(x => whole(x, 0, 65535))) { out.textContent = '时钟要大于 0；PSC、ARR、CCR 填 0～65535 的整数。'; return; }
    const cnt = f * 1e6 / (p + 1), t = (a + 1) / cnt, d = Math.min(1, c / (a + 1));
    out.innerHTML = `每 ${p + 1} 拍数一下，一秒数 ${r(cnt)} 下\n数 ${a + 1} 下响一次，也就是 <b>${span(t)}</b>；PWM 频率 <b>${freq(1 / t)}</b>\n一圈 ${a + 1} 格，亮 ${c} 格，占空比 ＝ ${c} ÷ ${a + 1} ＝ <b>${r(d * 100, 2)}%</b>${c > a + 1 ? '（CCR 超过周期，一直是高电平）' : ''}`;
  };
  tm.addEventListener('input', timer); timer();

  /* 波特率 */
  const br = $('#t-brr'), brr = () => {
    const f = +$('[data-k="f"]', br).value * 1e6, b = +$('[data-k="b"]', br).value, out = $('.out', br);
    if (!(f > 0)) { out.textContent = '时钟要大于 0。'; return; }
    const n = Math.round(f / b), real = f / n, err = (real - b) / b * 100;
    if (n < 16) { out.textContent = '时钟太低，做不到这个波特率。'; return; }
    out.innerHTML = `BRR ＝ ${f} ÷ ${b} ＝ <b>${r(f / b)}</b>${n !== f / b ? `，取整 ${n}，误差 ${r(err)}%` : ''}\n1 位 ＝ ${r(1e6 / b)}μs；8 位数据、无校验、1 位停止时，一秒 ${b / 10} 字节`;
  };
  br.addEventListener('input', brr); brr();
})();
