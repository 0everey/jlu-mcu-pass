// node test/stm32.js —— 重算主页题库和正文算式；有 gcc 时把正文里的 C 代码配上假的 HAL 编译，并模拟按键
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { QUIZ, TOPICS } = require('../assets/questions32.js');
const root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
let ok = 0, bad = 0; const eq = (n, g, w) => { if (JSON.stringify(g) === JSON.stringify(w)) ok++; else { bad++; console.log(`错 ${n}：得到 ${JSON.stringify(g)}，应为 ${JSON.stringify(w)}`); } };

QUIZ.forEach(q => { eq('选项不重复 ' + q.q, new Set(q.o).size, q.o.length); eq('主题存在 ' + q.q, !!TOPICS[q.t], true); if (q.v) eq(q.q, q.v(), q.o[0]); });
eq('题面不重复', new Set(QUIZ.map(q => q.q)).size, QUIZ.length); eq('复习题 20 题', QUIZ.filter(q => q.t === 'orig').length, 20);
console.log(`题库 ${QUIZ.length} 题，其中 ${QUIZ.filter(q => q.v).length} 题由算式复核`);

const html = rd('index.html'), ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
eq('id 不重复', new Set(ids).size, ids.length);
[...html.matchAll(/href="#([^"]+)"/g)].forEach(m => eq('站内链接 #' + m[1], ids.includes(m[1]), true));
Object.values(TOPICS).forEach(t => eq('题库链接 ' + t[1], ids.includes(t[1]), true));
const { TERMS, findTerm } = require('../assets/terms.js');
[...html.matchAll(/<span class="t">([^<]+)<\/span>/g)].forEach(m => { if (!findTerm(m[1])) eq('点得开 ' + m[1], false, true); }); [...html.matchAll(/<div class="q ask"><p>([\s\S]*?)<\/p>/g)].forEach(m => eq('小题没有吃掉符号', /<b /.test(m[1]), false)); eq('词典名字不重复', new Set(TERMS.map(t => t.name)).size, TERMS.length);
[...html.matchAll(/<div class="q ask">[\s\S]*?<\/div>/g)].forEach(m => eq('小题只有一个正确项', (m[0].match(/data-ok/g) || []).length, 1));
{ // 正文里没有中文解释的英文词：标签、代码块、词典、模拟卷以外都查
  const seen = {}, body = html.slice(html.indexOf('<main>'), html.indexOf('<footer>')).replace(/<section class="ch" id="(words|mock)"[\s\S]*?<\/section>/g, '').replace(/<svg[\s\S]*?<\/svg>|<pre>[\s\S]*?<\/pre>|<span class="t">[^<]*<\/span>|<script[\s\S]*?<\/script>|<[^>]+>/g, ' ').replace(/&\w+;/g, ' ');
  for (const m of body.matchAll(/[A-Za-z_][A-Za-z_0-9]{1,}/g)) seen[m[0]] = (seen[m[0]] || 0) + 1; console.log('没做成可点的英文：' + Object.keys(seen).join(' '));
}
eq('备用页存在', fs.existsSync(path.join(root, '51.html')), true);

// 正文里所有“a ÷ b × c ＝ d”形式的算式都重算一遍
let n = 0; const all = fs.readdirSync(path.join(root, 'stm32')).filter(f => f.endsWith('.txt')).map(f => rd('stm32/' + f)).join('\n').replace(/\*\*|==/g, '');
for (const m of all.matchAll(/(?<![\d.]|[×÷−）)A-Z＋] ?)(\d[\d.]*(?:(?:MHz)? ?[×÷−] ?\d[\d.]*)+)(%?) ?＝ ?(\d[\d.]*)(kHz|ms|MHz|秒|%)?/g)) {
  let s = m[1].replace(/ /g, ''); const mhz = s.includes('MHz'); s = s.replace(/MHz/g, '*1e6').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  let v = Function('return ' + s)(); if (m[2]) v /= 100;
  const unit = { kHz: 1e3, MHz: mhz ? 1e6 : 1, ms: 1, '%': 0.01 }[m[4]] || 1; n++;
  eq('算式 ' + m[0], +(v / unit).toFixed(6), +m[3]);
}
eq('找到的算式够多', n > 25, true); console.log(`正文算式 ${n} 个`);
eq('ADC 例题', (2048 / 4095 * 3.3).toFixed(2), '1.65'); eq('定时例 1', 7200 * 10000 / 72e6, 1); eq('定时例 2', 72 * 1000 / 72e6, 0.001);

// C 代码
const gcc = cp.spawnSync('gcc', ['--version']).status === 0;
if (!gcc) console.log('没有 gcc，跳过 C 代码');
else {
  const blocks = f => [...rd('stm32/' + f).matchAll(/^```c ([^\n]*)\n([\s\S]*?)\n```$/gm)].map(m => ({ t: m[1], s: m[2] }));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jlu-hal-'));
  const hal = `#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
typedef int GPIO_PinState; enum { GPIO_PIN_RESET, GPIO_PIN_SET };
#define GPIOA 0
#define GPIOB 1
#define GPIO_PIN_0 1
#define GPIO_PIN_1 2
#define GPIO_PIN_2 4
#define GPIO_PIN_5 32
typedef struct { int Instance; } TIM_HandleTypeDef, UART_HandleTypeDef, ADC_HandleTypeDef;
enum { TIM2 = 2, USART1 = 11, TIM_CHANNEL_1 = 0 };
static TIM_HandleTypeDef htim2, htim3; static UART_HandleTypeDef huart1; static ADC_HandleTypeDef hadc1; static uint32_t SystemCoreClock;
static double now_ms; static int out[16]; static int ccr_max, ccr_min = 9999;
int key_level(int pin, double t);
static void log_out(int p) { int b = 0; while (!(p >> b & 1)) b++; printf("%d:%d@%.0f ", b, out[b], now_ms); }
static int HAL_GPIO_ReadPin(int g, int p) { (void)g; now_ms += 0.01; if (now_ms > 3000) exit(0); return key_level(p, now_ms); }
static void HAL_GPIO_WritePin(int g, int p, int v) { (void)g; int b = 0; while (!(p >> b & 1)) b++; out[b] = v; }
static void HAL_GPIO_TogglePin(int g, int p) { (void)g; int b = 0; while (!(p >> b & 1)) b++; out[b] ^= 1; log_out(p); }
static void HAL_Delay(uint32_t ms) { now_ms += ms; if (now_ms > 3000) { if (ccr_max) printf("%d %d", ccr_min, ccr_max); exit(0); } }
static void HAL_TIM_Base_Start_IT(TIM_HandleTypeDef *h) { (void)h; }
static void HAL_TIM_PWM_Start(TIM_HandleTypeDef *h, int c) { (void)h; (void)c; }
static void setc(int v) { if (v > ccr_max) ccr_max = v; if (v < ccr_min) ccr_min = v; }
#define __HAL_TIM_SET_COMPARE(h, c, v) setc(v)
static void HAL_UART_Transmit(UART_HandleTypeDef *h, uint8_t *p, int n, int t) { (void)h; (void)t; fwrite(p, 1, n, stdout); }
static void HAL_UART_Receive_IT(UART_HandleTypeDef *h, uint8_t *p, int n) { (void)h; (void)p; (void)n; }
static void HAL_ADC_Start(ADC_HandleTypeDef *h) { (void)h; }
static void HAL_ADC_PollForConversion(ADC_HandleTypeDef *h, int t) { (void)h; (void)t; }
static uint32_t HAL_ADC_GetValue(ADC_HandleTypeDef *h) { (void)h; return 2048; }
static void SystemCoreClockUpdate(void) { SystemCoreClock = 72000000; }
`;
  // 按下 200～700ms，前后各抖 8ms；900ms 有一个 5ms 的干扰；KEY2 在 1500～1600ms 按下
  const keys = `int key_level(int pin, double t) { if (pin == 2) return !(t >= 1500 && t < 1600);
  if ((t >= 200 && t < 208) || (t >= 700 && t < 708)) return (int)t & 1;
  if (t >= 208 && t < 700) return 0;
  if (t >= 900 && t < 905) return 0;
  return 1; }\n`;
  const run = (name, src) => { const c = path.join(dir, name + '.c'), e = path.join(dir, name + '.exe'); fs.writeFileSync(c, hal + src + '\n' + keys); const g = cp.spawnSync('gcc', ['-std=c99', '-Wall', '-Wno-unused', '-o', e, c], { encoding: 'utf8' }); if (g.status !== 0 || g.stderr.trim()) { eq('编译 ' + name, (g.stderr || '').slice(0, 600), ''); return ''; } ok++; return cp.spawnSync(e, { encoding: 'utf8', timeout: 20000 }).stdout.trim(); };
  const wrap = s => `int main(void) {\n${s}\nreturn 0; }`, loop = s => wrap(`while (1) {\n${s}\n}`);
  const near = (s, want) => { const g = [...s.matchAll(/(\d+):(\d)@(\d+)/g)].map(m => [+m[1], +m[2], +m[3]]); return g.length === want.length && g.every((x, i) => x[0] === want[i][0] && x[1] === want[i][1] && Math.abs(x[2] - want[i][2]) <= 25); };
  const code = blocks('10-code.txt'), full = code.find(b => b.s.includes('int main')).s;
  let r = run('key', full); eq('按键：每按一次只翻转一次，抖动和干扰不误触 ' + r, near(r, [[0, 0, 225], [1, 0, 1520]]), true);
  r = run('noprev', full.replace(/key1_prev_state = key1_current;/, '')); eq('漏存状态会反复翻转', r.split(' ').length > 20, true);
  r = run('nodelay', full.replace(/HAL_Delay\(20\);/g, '')); eq('不消抖会多次翻转', r.split(' ').length > 3, true);
  run('hold', loop(code.find(b => b.t === '按住才亮').s));
  r = run('mock', wrap(blocks('14-mock.txt')[0].s).replace(/GPIO_PIN_2/g, 'GPIO_PIN_0')); eq('模拟卷：松开时翻转 ' + r, near(r.split(' ')[0], [[5, 1, 725]]) || near(r, [[5, 1, 725], [5, 0, 925]]), true);
  const h = blocks('17-hal.txt'), get = t => h.find(b => b.t.includes(t)).s;
  r = run('blink', wrap(get('500ms'))); eq('闪烁 ' + r, near(r, [[0, 1, 0], [0, 0, 500], [0, 1, 1000], [0, 0, 1500], [0, 1, 2000], [0, 0, 2500], [0, 1, 3000]]), true);
  run('exti', get('EXTI') + '\nint main(void) { HAL_GPIO_EXTI_Callback(GPIO_PIN_0); return 0; }');
  const split = s => { const i = s.indexOf('\n\nvoid '); return [s.slice(0, i), s.slice(i)]; };
  { const [a, b] = split(get('溢出')); r = run('tim', b + '\n' + wrap(a + '\nhtim2.Instance = TIM2; HAL_TIM_PeriodElapsedCallback(&htim2);')); eq('定时中断翻转', near(r, [[0, 1, 0]]), true); }
  r = run('pwm', wrap(get('占空比'))); eq('呼吸灯 CCR 范围', r, '0 1000');
  r = run('tx', wrap(get('发送'))); eq('串口发送', r, 'Hello');
  { const [a, b] = split(get('回显')); const [d, ...rest] = a.split('\n'); r = run('echo', d + '\n' + b + '\n' + wrap(rest.join('\n') + "\nhuart1.Instance = USART1; rx = 'A'; HAL_UART_RxCpltCallback(&huart1);")); eq('串口回显', r, 'A'); }
  r = run('adc', wrap(get('采样') + '\nprintf("%.2f", volt);')); eq('ADC 换算', r, '1.65');
  r = run('clk', wrap(blocks('11-clock.txt')[0].s + '\nprintf("%u", (unsigned)SystemCoreClock);')); eq('主频变量', r, '72000000');
  fs.readdirSync(dir).forEach(f => fs.unlinkSync(path.join(dir, f))); fs.rmdirSync(dir);
}
console.log(`通过 ${ok}，失败 ${bad}`); process.exit(bad ? 1 : 0);
