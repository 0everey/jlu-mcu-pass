// 从 p3-heat.c 里取出字模，供测试识别液晶上显示的数字
const s = require('fs').readFileSync(require('path').join(__dirname, '../code/p3-heat.c'), 'utf8');
const m = s.match(/zimo\[10\]\[5\] = \{([\s\S]*?)\};/)[1];
module.exports = [...m.matchAll(/\{([^{}]+)\}/g)].map(x => x[1].split(',').map(y => parseInt(y, 16)));
