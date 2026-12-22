// 把 Keil C51 写法转成 SDCC 写法，只为了能编译测试；网页上展示的是原来的 Keil 写法
module.exports = function (src) {
  const sfr = { P0: 0x80, P1: 0x90, P2: 0xA0, P3: 0xB0 };
  src = src.replace(/^\s*sfr\s+(\w+)\s*=\s*(0x[0-9A-Fa-f]+)\s*;/gm, (m, n, a) => { sfr[n] = parseInt(a, 16); return `__sfr __at(${a}) ${n};`; });
  src = src.replace(/^\s*sbit\s+(\w+)\s*=\s*(\w+)\s*\^\s*(\d)\s*;/gm, (m, n, p, b) => `__sbit __at(0x${(sfr[p] + +b).toString(16)}) ${n};`);
  return src.replace('#include <reg51.h>', '#include <8051.h>').replace(/#include <intrins.h>/, '')
    .replace(/_nop_\(\)/g, '__asm__("nop")')
    .replace(/\binterrupt\s+(\d)/g, '__interrupt($1)').replace(/\busing\s+(\d)/g, '__using($1)')
    .replace(/\bcode\b(?=\s+\w+\[)/g, '__code').replace(/\bxdata\b/g, '__xdata')
    .replace(/\bbit\s+(?=\w+\s*[=,;)])/g, '__bit ');
};
