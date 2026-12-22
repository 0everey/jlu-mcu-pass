(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const book = document.body.dataset.book === '51' ? '' : '-' + document.body.dataset.book; // 两本书的进度分开存
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), mark = s => window.markTerms ? markTerms(esc(s)) : esc(s);

  /* 目录、进度、主题、打印 */
  const side = $('#side'), menu = $('#menu');
  const openMenu = v => { side.classList.toggle('open', v); menu.setAttribute('aria-expanded', v); };
  menu.onclick = () => openMenu(!side.classList.contains('open'));
  side.addEventListener('click', e => { if (e.target.closest('a')) openMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') openMenu(false); });
  const done = store.get('jlu-done' + book, {}), boxes = $$('[data-done]'), total = $$('.side [data-done]').length;
  const showDone = () => { boxes.forEach(b => { b.checked = !!done[b.dataset.done]; }); const n = $$('.side [data-done]').filter(b => b.checked).length; $('#bar').style.width = n / total * 100 + '%'; $('#pct').textContent = n ? `学完 ${n} / ${total} 章` : '勾选已学完的章节'; };
  boxes.forEach(b => b.onchange = () => { done[b.dataset.done] = b.checked; store.set('jlu-done' + book, done); showDone(); });
  showDone();
  const links = {}; $$('.side li').forEach(li => { links[$('a', li).hash.slice(1)] = li; });
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { $$('.side li.on').forEach(x => x.classList.remove('on')); const li = links[e.target.id]; if (li) li.classList.add('on'); } }), { rootMargin: '-15% 0px -75% 0px' }); $$('section.ch').forEach(s => io.observe(s)); }
  $('#theme').onclick = () => { const r = document.documentElement, cur = r.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); r.dataset.theme = cur === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('jlu-theme', r.dataset.theme); } catch (e) { } };
  $$('[data-print]').forEach(b => b.onclick = () => { document.body.classList.add('sheet'); window.print(); });
  window.addEventListener('afterprint', () => document.body.classList.remove('sheet'));

  /* 时间表 */
  const plan = p => { $$('[data-plan]').forEach(b => b.setAttribute('aria-pressed', b.dataset.plan === p)); $$('[data-planbox]').forEach(d => { d.hidden = d.dataset.planbox !== p; }); store.set('jlu-plan' + book, p); };
  $$('[data-plan]').forEach(b => b.onclick = () => plan(b.dataset.plan)); plan(store.get('jlu-plan' + book, '6'));

  /* 复制 */
  $$('[data-copy]').forEach(b => b.onclick = async () => {
    const pre = b.closest('.cd').querySelector('pre');
    try { await navigator.clipboard.writeText(pre.textContent); b.textContent = '已复制'; } catch (e) { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = '已选中，按 Ctrl+C'; }
    setTimeout(() => { b.textContent = '复制'; }, 1800);
  });

  /* 刷题 */
  const rec = store.get('jlu-quiz' + book, {}), qt = $('#q-topic'), qm = $('#q-mode'), ql = $('#q-list'); let queue = [];
  Object.keys(TOPICS).forEach(k => qt.add(new Option(TOPICS[k][0], k)));
  const shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const stat = () => { const ids = QUIZ.map((_, i) => i), did = ids.filter(i => i in rec), ok = did.filter(i => rec[i]); const by = Object.keys(TOPICS).map(k => { const d = did.filter(i => QUIZ[i].t === k); return d.length ? `${TOPICS[k][0]} ${d.filter(i => rec[i]).length}/${d.length}` : ''; }).filter(Boolean); $('#q-stat').textContent = did.length ? `共 ${QUIZ.length} 题，做过 ${did.length} 题，对 ${ok.length} 题，错题本 ${did.length - ok.length} 题。\n${by.join('　')}` : `共 ${QUIZ.length} 题，还没开始。`; };
  function card(i) {
    const q = QUIZ[i], d = document.createElement('div'); d.className = 'q'; const tf = q.o.length === 2, os = tf ? ['对', '错'] : shuf(q.o.slice());
    d.innerHTML = `<p>${mark(q.q)}</p><div class="opts">${os.map(o => `<button>${esc(o)}</button>`).join('')}</div><div class="why" aria-live="polite"></div>`;
    const bs = $$('button', d); bs.forEach((b, n) => b.onclick = () => { const ok = os[n] === q.o[0]; bs.forEach((x, m) => { x.disabled = true; if (os[m] === q.o[0]) x.classList.add('r'); }); if (!ok) b.classList.add('x'); $('.why', d).innerHTML = `<strong>${ok ? '对了。' : '答案是“' + esc(q.o[0]) + '”。'}</strong>${mark(q.w)}${ok ? '' : ` <a href="#${TOPICS[q.t][1]}">回去看${TOPICS[q.t][0]}</a>`}`; rec[i] = ok ? 1 : 0; store.set('jlu-quiz' + book, rec); stat(); });
    return d;
  }
  const more = () => { const b = queue.splice(0, 10); b.forEach(i => ql.append(card(i))); $('#q-more').hidden = !queue.length; };
  const deal = () => { queue = shuf(QUIZ.map((_, i) => i).filter(i => (qt.value ? QUIZ[i].t === qt.value : QUIZ[i].t !== 'emb') && (qm.value === 'all' || (qm.value === 'new' ? !(i in rec) : rec[i] === 0)))); ql.innerHTML = queue.length ? '' : `<p>${qm.value === 'wrong' ? '这里没有错题。' : '这个范围的题都做过了。'}</p>`; more(); stat(); };
  qt.onchange = qm.onchange = deal; $('#q-shuffle').onclick = deal; $('#q-more').onclick = more;
  $('#q-clear').onclick = () => { if (confirm('清空刷题记录和错题本？')) { Object.keys(rec).forEach(k => delete rec[k]); store.set('jlu-quiz' + book, rec); deal(); } };
  deal();
})();
