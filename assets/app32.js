// STM32 主页专用：时钟树、定时器、波特率三个计算器
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const r = (x, d = 3) => +x.toFixed(d), whole = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  const put = (id, s) => { $('#ck-' + id).textContent = s; };

  /* 时钟树：改数字，图跟着变 */
  const ck = $('#t-clk'), k = n => $(`[data-k="${n}"]`, ck), co = $('.out', ck);
  const NAME = { hse: 'HSE', hsi: 'HSI', csi: 'CSI' };
  const read = () => { const src = k('src').value, hse = +k('hse').value; return { src, hse, f: { hse, hsi: 64, csi: 4 }[src], m: +k('m').value, n: +k('n').value, p: +k('p').value }; };
  function clock(note) {
    const c = read();
    if (!(c.hse >= 4 && c.hse <= 48)) { co.textContent = 'HSE 频率要在 4～48MHz 之间。'; return; }
    if (![c.m, c.n, c.p].every(x => Number.isInteger(x) && x > 0)) { co.textContent = 'DIVM、DIVN、DIVP 都要填大于 0 的整数。'; return; }
    const a = c.f / c.m, v = a * c.n, s = v / c.p;
    co.innerHTML = `① ${NAME[c.src]} ${c.f} ÷ ${c.m} ＝ ${r(a)}MHz\n② ${r(a)} × ${c.n} ＝ ${r(v)}MHz\n③ ${r(v)} ÷ ${c.p} ＝ <b>${r(s)}MHz</b>，这就是 SYSCLK${s > 550 ? '\n算式没错，但芯片跑不了这么快，CubeMX 会标红。' : ''}${note ? '\n' + note : ''}`;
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
    out.innerHTML = `计数频率 ＝ ${f}MHz ÷ ${p + 1} ＝ ${freq(cnt)}\n溢出时间 ＝ ${a + 1} ÷ ${freq(cnt)} ＝ <b>${span(t)}</b>，PWM 频率 <b>${freq(1 / t)}</b>\n占空比 ＝ ${c} ÷ ${a + 1} ＝ <b>${r(d * 100, 2)}%</b>${c > a + 1 ? '（CCR 超过周期，一直是高电平）' : ''}`;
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
