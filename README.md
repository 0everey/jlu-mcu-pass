# 吉大南湖通信工程：单片机重修（STM32），几小时冲及格

在线看：<https://0everey.github.io/jlu-mcu-pass/>

给零基础、要重修吉林大学通信工程学院《单片机原理及其应用》（本科正课期末笔试）的同学。主页按学生手里的《单片机复习题2》整理，考的是 **STM32、CubeMX 和 HAL 库**。

- 6 小时、3 小时、1 小时三张时间表
- 必背内容，打印出来一面 A4
- 复习题四块逐一讲：20 道选择、7 道问答、按键代码注释、时钟树和 SYSCLK
- 76 道自测题，一套自编模拟卷
- 时钟树、定时器和 PWM、波特率计算器

以前写的 8051 内容在备用页 [51.html](https://0everey.github.io/jlu-mcu-pass/51.html)，老师明确说考 51 才需要看。

## 要知道的

- 这不是学校官方资料，不保证考题一致，也不保证及格。
- 复习题原文件没有放进仓库，这里是换了说法的讲解，图是重画的。
- C 代码配上模拟的 HAL 函数编译、运行过，没有在真实开发板上跑。
- 任课老师划的重点优先于这里的内容。

发现错误请提 issue。

## 改内容

主页正文在 `stm32/`，备用页正文在 `src/`，51 程序在 `code/`。改完运行：

```sh
node tools/build.js   # 生成 index.html、offline.html、51.html 和 assets/data.js
node test/stm32.js    # 核对主页题库、算式；有 gcc 时编译并模拟运行 C 代码
node test/site.js     # 核对备用页题库、算式和内联汇编
node test/run.js      # 跑 code/ 里的 51 程序；设置 SDCC 和 TMPDIR_C 后也测 C51
```

## 打不开 GitHub 时

下载 `offline.html`，这一个文件就是完整的主页，断网也能用。电脑双击打开，手机用浏览器打开。
