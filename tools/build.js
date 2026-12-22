// 把正文（简化标记）、code/ 里的示例、tools/svg.js 的图拼成网页
// stm32/ → index.html 和 offline.html（主页）；src/ → 51.html（备用页）
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), rd = p => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const { D, PINS } = require('./svg.js');
const EX = require('../src/examples.js');
const { TERMS, markTerms } = require('../assets/terms.js');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const ASM = 'MOV MOVX MOVC PUSH POP XCH XCHD SWAP ADD ADDC SUBB INC DEC MUL DIV DA ANL ORL XRL CLR CPL SETB RL RLC RR RRC AJMP LJMP SJMP JMP JZ JNZ JC JNC JB JNB JBC CJNE DJNZ ACALL LCALL RET RETI NOP ORG DB DW DS EQU BIT END'.split(' ');
const CK = 'void unsigned char int long bit sbit sfr code data idata xdata interrupt using if else for while do switch case break return volatile define include uint8_t uint16_t uint32_t float sizeof'.split(' ');
function hl(src, lang) {
  const re = lang === 'c' ? /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|(\b0x[0-9A-Fa-f]+\b|\b\d+\b)|(\b[A-Za-z_]\w*\b)/g : /(;[^\n]*)|(#?\b[0-9][0-9A-Fa-f]*[HBD]?\b)|(\b[A-Za-z_]\w*\b)/g;
  let o = '', i = 0;
  for (const m of src.matchAll(re)) {
    o += esc(src.slice(i, m.index)); i = m.index + m[0].length;
    const c = m[1] ? 'c' : m[2] ? 'n' : (lang === 'c' ? CK.includes(m[3]) : ASM.includes(m[3].toUpperCase())) ? 'k' : '';
    o += c ? `<span class="${c}">${esc(m[0])}</span>` : esc(m[0]);
  }
  return o + esc(src.slice(i));
}
const EXIDS = require('../src/examples.js').map(e => e.id);
const codeBox = (src, lang, title, id) => `<div class="cd"><div class="hd"><span>${inline(title || (lang === 'c' ? 'C 语言' : '汇编'))}</span><span>${id && lang === 'asm' && EXIDS.includes(id) ? `<button class="btn" data-sim="${id}">单步看它怎么跑</button> ` : ''}<button class="btn" data-copy>复制</button></span></div><pre>${hl(src.replace(/\n+$/, ''), lang)}</pre></div>`;
function inline(s) {
  const keep = []; const k = h => { keep.push(h); return `\u0001${keep.length - 1}\u0002`; };
  s = s.replace(/`([^`]+)`/g, (_, c) => k(`<code>${esc(c)}</code>`)).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => k(`<a href="${u}"${/^http/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${esc(t)}</a>`));
  s = s.replace(/<(br|\/?sup|\/?sub|\/?small)>/g, m => k(m));
  s = esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/==(.+?)==/g, '<b class="kw">$1</b>');
  return s.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[i]);
}
const used = new Set();
function md(lines) {
  const o = []; let i = 0;
  const until = (end, open) => { const b = []; let d = 0; for (i++; i < lines.length; i++) { if (lines[i].trim() === end) { if (!d) break; d--; } else if (lines[i].startsWith(open)) d++; b.push(lines[i]); } if (i >= lines.length) throw Error('没有收尾：' + end + ' ' + b[0]); i++; return b; };
  while (i < lines.length) {
    const l = lines[i]; let m;
    if (!l.trim()) { i++; continue; }
    if ((m = l.match(/^:::(\w+) ?(.*)$/))) { const b = until(':::', ':::'); o.push(`<div class="box ${m[1]}">${m[2] ? `<b>${inline(m[2])}</b>` : ''}${md(b)}</div>`); continue; }
    if ((m = l.match(/^\?\?\? (.+)$/))) { const b = until('???', '??? '); o.push(`<details><summary>${inline(m[1])}</summary><div class="in">${md(b)}</div></details>`); continue; }
    if ((m = l.match(/^```(\w+) ?(.*)$/))) { const b = []; for (i++; lines[i] !== '```'; i++) b.push(lines[i]); i++; o.push(m[1] === 'text' ? `<div class="cd"><pre>${esc(b.join('\n'))}</pre></div>` : codeBox(b.join('\n'), m[1], m[2])); continue; }
    if ((m = l.match(/^\{\{(asm|c):([\w-]+)(?:\|(.*))?\}\}$/))) { used.add(m[2]); o.push(codeBox(rd(`code/${m[2]}.${m[1]}`), m[1], m[3], m[2])); i++; continue; }
    if ((m = l.match(/^\{\{svg:(\w+)(?:\|(.*))?\}\}$/))) { o.push(m[1] === 'dip' ? D.dip() : `<figure><div class="fw">${D[m[1]]()}</div>${m[2] ? `<figcaption>${inline(m[2])}</figcaption>` : ''}</figure>`); i++; continue; }
    if ((m = l.match(/^\{\{ask:(.+)\}\}$/))) { // 小题：题目|正确项|错误项…|解释；按钮次序按题面长度轮换，免得正确项总在同一处
      const f = m[1].split('|'); if (f.length < 4) throw Error('小题不完整：' + l); const q = f.shift(), why = f.pop(), k = q.length % f.length, os = f.slice(k).concat(f.slice(0, k));
      o.push(`<div class="q ask"><p>${inline(q)}</p><div class="opts">${os.map(x => `<button${x === f[0] ? ' data-ok' : ''}>${inline(x)}</button>`).join('')}</div><div class="why" aria-live="polite" data-why="${esc(why).replace(/"/g, '&quot;')}"></div></div>`); i++; continue;
    }
    if (l === '{{words}}') { o.push('<label class="find">查一个词<input type="text" id="w-find" placeholder="比如 PWM，或者 中断" autocomplete="off"></label>' + [...new Set(TERMS.map(t => t.group))].map(g => `<h3>${g}</h3><div class="tw"><table class="words"><thead><tr><th>英文</th><th>中文</th><th>白话</th></tr></thead><tbody>${TERMS.filter(t => t.group === g).map(t => `<tr><td class="nt"><code>${esc(t.name)}</code></td><td>${esc(t.zh)}</td><td class="nt">${esc(t.say)}</td></tr>`).join('')}</tbody></table></div>`).join('')); i++; continue; }
    if ((m = l.match(/^\{\{bits:(.+)\}\}$/))) { o.push('<div class="bits">' + m[1].split(',').map((b, n) => `<span><small>D${7 - n}</small>${esc(b.trim())}</span>`).join('') + '</div>'); i++; continue; }
    if ((m = l.match(/^(##|###) (.+)$/))) { o.push(`<h${m[1].length + 1}>${inline(m[2])}</h${m[1].length + 1}>`); i++; continue; }
    if (l[0] === '|') {
      const r = []; for (; i < lines.length && lines[i][0] === '|'; i++) r.push(lines[i].replace(/^\||\|\s*$/g, '').split(/(?<!\\)\|/).map(x => x.trim().replace(/\\\|/g, '|')));
      const head = r[1] && r[1].every(x => /^:?-+:?$/.test(x)); const body = head ? r.slice(2) : r;
      if (head) body.forEach(x => { if (x.length !== r[0].length) throw Error('表格列数不齐：' + x.join('|')); });
      o.push(`<div class="tw"><table>${head ? `<thead><tr>${r[0].map(x => `<th>${inline(x)}</th>`).join('')}</tr></thead>` : ''}<tbody>${body.map(x => `<tr>${x.map(y => `<td>${inline(y)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue;
    }
    if (/^- /.test(l)) { const b = []; for (; i < lines.length && /^- /.test(lines[i]); i++) b.push(`<li>${inline(lines[i].slice(2))}</li>`); o.push(`<ul>${b.join('')}</ul>`); continue; }
    if (/^\d+\. /.test(l)) { const b = []; for (; i < lines.length && /^\d+\. /.test(lines[i]); i++) b.push(`<li>${inline(lines[i].replace(/^\d+\. /, ''))}</li>`); o.push(`<ol class="step">${b.join('')}</ol>`); continue; }
    if (l[0] === '<') { const b = []; for (; i < lines.length && lines[i].trim(); i++) b.push(lines[i]); o.push(b.join('\n').replace('{{DIP}}', () => D.dip())); continue; }
    const b = []; for (; i < lines.length && lines[i].trim() && !/^(:::|\?\?\?|```|\{\{|##|\||- |\d+\. |<)/.test(lines[i]); i++) b.push(inline(lines[i]));
    if (!b.length) throw Error('看不懂的行：' + l);
    o.push(`<p>${b.join('<br>')}</p>`);
  }
  return o.join('\n');
}

function page(k) {
const ch = fs.readdirSync(path.join(root, k.dir)).filter(f => /^\d\d-.*\.txt$/.test(f)).sort().map(f => {
  const [h, ...b] = rd(k.dir + '/' + f).split('\n'); const [id, title, min] = h.split('|');
  try { const h = md(b); return { id, title, min: +min, html: k.terms && id !== 'words' ? markTerms(h) : h }; } catch (e) { e.message = f + '：' + e.message; throw e; }
});
const nav = ch.map((c, i) => `<li><input type="checkbox" data-done="${c.id}" aria-label="学完：${c.title}"><a href="#${c.id}">${i + 1}. ${c.title}</a>${c.min ? `<small>${c.min} 分</small>` : ''}</li>`).join('');
const body = ch.map((c, i) => `<section class="ch" id="${c.id}"><h2>${i + 1}. ${c.title}${c.min ? `<small>约 ${c.min} 分钟</small>` : ''}</h2>\n${c.html}\n<label class="done"><input type="checkbox" data-done="${c.id}">这一章学完了${ch[i + 1] ? `<a href="#${ch[i + 1].id}">下一章：${ch[i + 1].title}</a>` : ''}</label></section>`).join('\n\n');
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${k.title}</title>
<meta name="description" content="${k.desc}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect x='8' y='4' width='16' height='24' rx='2' fill='%230b5b3b'/%3E%3Cpath d='M3 9h5M3 16h5M3 23h5M24 9h5M24 16h5M24 23h5' stroke='%23b8893a' stroke-width='3'/%3E%3C/svg%3E">
<script>try{var t=localStorage.getItem('jlu-theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
<link rel="stylesheet" href="assets/style.css">
</head>
<body data-book="${k.book}">
<div class="mtop"><b>${k.short}</b><button class="btn" id="menu" aria-expanded="false" aria-controls="side">目录</button></div>
<div class="layout">
<nav class="side" id="side" aria-label="目录">
<b class="t">${k.side}</b>
<div class="bar"><i id="bar"></i></div><div class="pct" id="pct">勾选已学完的章节</div>
<ol>${nav}</ol>
<div class="tools"><button class="btn" id="theme">切换深浅色</button><button class="btn" data-print>打印一页纸</button></div>
</nav>
<main>
<header class="top">
<h1>${k.h1}</h1>
<p class="lead">${k.lead}</p>
</header>
${body}
<footer>${k.foot}内容有错请到 <a href="https://github.com/0everey/jlu-mcu-pass/issues" target="_blank" rel="noopener">GitHub</a> 指出。</footer>
</main>
</div>
${k.js.map(j => `<script src="assets/${j}.js"></script>`).join('\n')}
</body>
</html>
`;
fs.writeFileSync(path.join(root, k.out), html);
console.log(`${k.out}：${ch.length} 章，${(html.length / 1024).toFixed(0)}K 字符`);
return html;
}

const stm = page({
  dir: 'stm32', out: 'index.html', book: 'stm32', terms: true, js: ['terms', 'questions32', 'app', 'app32'],
  title: '吉大单片机重修：STM32 期末速成', desc: '给零基础的吉林大学通信工程本科生：STM32、CubeMX、HAL 库期末笔试速成。按复习题讲选择、问答、代码注释和时钟树，带刷题和模拟卷。',
  short: '单片机重修·STM32', side: '单片机重修<br>STM32 速成', h1: '单片机重修，从零看懂',
  lead: '给吉大南湖校区通信工程本科的《单片机原理及其应用》。不用背，不用会英文：先看生活里的例子，再学卷子上怎么写。带点状下划线的英文，点一下就有中文。',
  foot: '按学生手里的复习题整理，不是官方资料，不保证考题一致。'
});
page({
  dir: 'src', out: '51.html', book: '51', js: ['data', 'questions', 'mcs51', 'app', 'app51'],
  title: '备用页：51 单片机期末速成', desc: '8051 单片机期末笔试速成：必背一页纸、各题型写法、例题、刷题和模拟卷。',
  short: '备用页·51 单片机', side: '备用页<br>51 单片机', h1: '备用页：51 单片机',
  lead: '<strong>先确认你考不考这个。</strong>手里的《单片机复习题2》考的是 STM32，一道 51 的题都没有，请先看 <a href="index.html">STM32 主页</a>。老师明确说考 51，才需要看这一页。',
  foot: '整理自公开的教学大纲、期末回忆和常见题型，不是官方资料，不保证考题一致。'
});
fs.writeFileSync(path.join(root, 'assets/data.js'), '// 由 tools/build.js 生成\nwindow.PINS=' + JSON.stringify(PINS) + ';\nwindow.EXAMPLES=' + JSON.stringify(EX.map(e => ({ ...e, src: e.src || rd(`code/${e.id}.asm`) }))) + ';\n');
// 单文件版：样式和脚本全部写进一个 html，断网双击也能打开；备用页指到线上
const asset = p => fs.readFileSync(path.join(root, p), 'utf8');
const offline = stm
  .replace(/<link rel="stylesheet" href="([^"]+)">/, (_, p) => '<style>\n' + asset(p) + '</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, p) => '<script>\n' + asset(p).replace(/<\/script/gi, '<\\/script') + '</script>')
  .replace(/href="51\.html"/g, 'href="https://0everey.github.io/jlu-mcu-pass/51.html" target="_blank" rel="noopener"');
if (/(src|href)="assets\//.test(offline)) throw Error('单文件版还有外部资源');
fs.writeFileSync(path.join(root, 'offline.html'), offline);
const unused = fs.readdirSync(path.join(root, 'code')).map(f => f.replace(/\.\w+$/, '')).filter(f => !used.has(f));
if (unused.length) console.log('没用到的示例：' + unused.join(' '));
