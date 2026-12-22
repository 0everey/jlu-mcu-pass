// 词典：页面里的英文都从这里取中文解释。每条：[匹配写法（正则）, 词典里显示的名字, 中文, 白话解释, 分组]
// tools/build.js 用它给正文加可点的下划线，网页里的刷题区也用它
(function (g) {
  const T = [
    // 芯片和引脚
    ['STM32F103|STM32F1|STM32H7|STM32', 'STM32', '一种单片机', '意法半导体公司（ST）做的芯片。32 是说它一次能处理 32 位的数。', '芯片和引脚'],
    ['ARM Cortex-M', 'ARM Cortex-M', '内核的名字', '芯片里负责“想”的那部分，由 ARM 公司设计。看到 STM32 问内核，就选它。', '芯片和引脚'],
    ['CPU', 'CPU', '处理器', '芯片里负责“想”的部分，按程序一步一步干活。', '芯片和引脚'],
    ['RAM', 'RAM', '内存', '临时记东西的地方，断电就忘。', '芯片和引脚'],
    ['F1|F4|H7', 'F1、F4、H7', 'STM32 的型号', '像手机分标准版和高配版。F1 是常见的入门款，H7 是高配。', '芯片和引脚'],
    ['Cortex-M', 'Cortex-M', '内核的名字', 'ARM 公司设计的，STM32 里负责“想”的部分。', '芯片和引脚'],
    ['Intel|Microchip|Atmel|ARM', 'ARM、Intel、Atmel、Microchip', '芯片公司的名字', 'STM32 的内核是 ARM 设计的，另外几个是选择题里的错误选项。', '芯片和引脚'],
    ['8051|AVR|PIC', '8051、AVR、PIC', '别家的单片机', '和 STM32 不是一家，选择题里拿来当错误选项。', '芯片和引脚'],
    ['GPIO', 'GPIO', '通用输入输出', '就是芯片的普通引脚。输入是听外面，输出是对外说。', '芯片和引脚'],
    ['P([AB])(\\d+)', 'PA0、PB1 这类', '引脚的门牌号', '字母是组，数字是号。PA0 就是 A 组 0 号脚。', '芯片和引脚'],
    ['GPIO([AB])', 'GPIOA、GPIOB', '引脚的组', 'GPIOA 是 A 组，GPIOB 是 B 组。', '芯片和引脚'],
    ['GPIO_PIN_(\\d+)', 'GPIO_PIN_0', '引脚的号', '后面的数字就是几号脚。', '芯片和引脚'],
    ['GPIO_PIN_SET', 'GPIO_PIN_SET', '高电平，也就是 1', '脚上有电，约 3.3V。', '芯片和引脚'],
    ['GPIO_PIN_RESET', 'GPIO_PIN_RESET', '低电平，也就是 0', '脚上没电，约 0V。这里的 RESET 不是重启。', '芯片和引脚'],
    ['LED\\d?', 'LED', '小灯', 'LED1 是 1 号灯，LED2 是 2 号灯。', '芯片和引脚'],
    ['KEY\\d?', 'KEY', '按键', 'KEY1 是 1 号按键。', '芯片和引脚'],
    ['Pull-up', 'Pull-up', '上拉', '用一个小电阻把脚拉到有电，没人按按键时就读到 1。', '芯片和引脚'],
    ['USB', 'USB', '就是手机电脑上的 USB', '芯片没有它也能运行，所以不属于最小系统。', '芯片和引脚'],
    ['BOOT', 'BOOT', '启动配置脚', '决定芯片上电后从哪里开始执行程序。', '芯片和引脚'],
    ['SWD', 'SWD', '下载调试接口', '把程序装进芯片用的那几根线。', '芯片和引脚'],
    // 代码
    ['HAL', 'HAL', '现成的函数库', 'ST 公司写好的一堆函数，你直接用。代码里 HAL_ 开头的都是它，读的时候可以跳过这几个字母。', '代码里的词'],
    ['HAL_GPIO_ReadPin', 'HAL_GPIO_ReadPin', '读引脚', 'Read 是读，Pin 是脚。结果是 1 或 0。', '代码里的词'],
    ['HAL_GPIO_WritePin', 'HAL_GPIO_WritePin', '写引脚', 'Write 是写。让某只脚变成 1 或 0。', '代码里的词'],
    ['HAL_GPIO_TogglePin', 'HAL_GPIO_TogglePin', '翻转引脚', 'Toggle 是翻转。1 变 0，0 变 1，灯就换一次状态。', '代码里的词'],
    ['HAL_Delay', 'HAL_Delay', '等一会儿', 'Delay 是延时。括号里的数是毫秒，1000 毫秒等于 1 秒。', '代码里的词'],
    ['HAL_GPIO_EXTI_Callback', 'HAL_GPIO_EXTI_Callback', '引脚中断来了就执行这里', 'Callback 是“事情发生后自动来叫你”。', '代码里的词'],
    ['HAL_TIM_PeriodElapsedCallback', 'HAL_TIM_PeriodElapsedCallback', '定时时间到了就执行这里', '定时器数满一圈，芯片自动跑进来执行。', '代码里的词'],
    ['HAL_UART_RxCpltCallback', 'HAL_UART_RxCpltCallback', '串口收完了就执行这里', 'Rx 是收，Cplt 是完成。', '代码里的词'],
    ['HAL_TIM_Base_Start_IT', 'HAL_TIM_Base_Start_IT', '启动定时器，并打开中断', 'Start 是启动，IT 是中断。', '代码里的词'],
    ['HAL_TIM_PWM_Start', 'HAL_TIM_PWM_Start', '启动 PWM 输出', 'Start 是启动。', '代码里的词'],
    ['__HAL_TIM_SET_COMPARE', '__HAL_TIM_SET_COMPARE', '改 CCR 的值', '也就是改一圈里亮几格，灯变亮或变暗。', '代码里的词'],
    ['HAL_UART_Transmit', 'HAL_UART_Transmit', '串口发送', 'Transmit 是发送。', '代码里的词'],
    ['HAL_UART_Receive_IT', 'HAL_UART_Receive_IT', '用中断方式接收串口数据', 'Receive 是接收，IT 是中断。', '代码里的词'],
    ['HAL_ADC_Start', 'HAL_ADC_Start', '开始量电压', 'Start 是启动。', '代码里的词'],
    ['HAL_ADC_PollForConversion', 'HAL_ADC_PollForConversion', '等电压量完', 'Conversion 是转换。', '代码里的词'],
    ['HAL_ADC_GetValue', 'HAL_ADC_GetValue', '取出量到的数', 'Get 是取，Value 是数值。', '代码里的词'],
    ['Read', 'Read', '读', '看看引脚现在是 1 还是 0。', '代码里的词'],
    ['Write', 'Write', '写', '让引脚变成 1 或 0。', '代码里的词'],
    ['Toggle', 'Toggle', '翻转', '1 变 0，0 变 1。', '代码里的词'],
    ['Delay', 'Delay', '延时，等一会儿', '括号里的数是毫秒。', '代码里的词'],
    ['SET', 'SET', '1，高电平', '在 GPIO_PIN_SET 里就是 1。', '代码里的词'],
    ['RESET', 'RESET', '0，低电平', '在 GPIO_PIN_RESET 里就是 0。', '代码里的词'],
    ['Start|Stop', 'Start、Stop', '启动、停止', '函数名里看到 Start 是开，Stop 是停。', '代码里的词'],
    ['Init', 'Init', '初始化', '用之前的准备工作。', '代码里的词'],
    ['Transmit|Receive', 'Transmit、Receive', '发送、接收', '串口的函数名里常见。', '代码里的词'],
    ['Get|Set', 'Get、Set', '取、设置', 'Get 是拿出来，Set 是放进去。', '代码里的词'],
    ['Callback', 'Callback', '回调函数', '事情发生后，芯片自动来执行的那段代码。', '代码里的词'],
    ['BEGIN|END', 'BEGIN、END', '开始、结束', '自己的代码写在这两行中间。', '代码里的词'],
    ['uint8_t|uint16_t|uint32_t', 'uint8_t', '存数字的小盒子', '定义一个变量。数字 8、16、32 表示盒子大小，考试不用细究。', '代码里的词'],
    ['int main\\(void\\)|main', 'main', '程序从这里开始', '芯片上电后，从 main 的大括号里往下执行。', '代码里的词'],
    ['while', 'while', '一直重复', 'while (1) 就是大括号里的事反复做，不停。', '代码里的词'],
    ['if', 'if', '如果', '括号里的条件成立，才做大括号里的事。', '代码里的词'],
    ['else', 'else', '否则', '前面的“如果”不成立时做这里。', '代码里的词'],
    ['for', 'for', '重复若干次', '括号里写着从几数到几。', '代码里的词'],
    ['key(\\d)_prev_state|key_prev|prev', 'key1_prev_state', '上一次的样子', 'prev 是“上一次”，state 是状态。记着上次看按键时是 1 还是 0。', '代码里的词'],
    ['key(\\d)_current|key_current|current', 'key1_current', '现在的样子', 'current 是“现在”。刚刚读到的 1 或 0。', '代码里的词'],
    ['USER CODE BEGIN|USER CODE END|USER CODE', 'USER CODE BEGIN / END', '你写代码的格子', 'BEGIN 是开始，END 是结束。写在两行中间，CubeMX 重新生成时不会擦掉。', '代码里的词'],
    ['TODO', 'TODO', '待填', '题目在这里等你写注释。', '代码里的词'],
    ['SystemCoreClock', 'SystemCoreClock', '现在的主频', '一个变量，存着芯片一秒跳多少下。', '代码里的词'],
    ['SystemCoreClockUpdate', 'SystemCoreClockUpdate', '刷新主频这个变量', 'Update 是更新。', '代码里的词'],
    ['htim\\d?|TIM\\d?', 'TIM2、htim2', '几号定时器', 'TIM 是定时器，后面的数字是编号。', '代码里的词'],
    ['TIM_CHANNEL_\\d', 'TIM_CHANNEL_1', '定时器的通道', '一个定时器能管好几路输出，这是第几路。', '代码里的词'],
    ['huart\\d?', 'huart1', '几号串口', '后面的数字是编号。', '代码里的词'],
    ['hadc\\d?', 'hadc1', '几号 ADC', '后面的数字是编号。', '代码里的词'],
    // 时钟
    ['MHz', 'MHz', '一秒多少百万下', '72MHz 就是一秒跳 7200 万下。', '时钟'],
    ['kHz', 'kHz', '一秒多少千下', '1kHz 就是一秒 1000 下，1MHz 等于 1000kHz。', '时钟'],
    ['Hz', 'Hz', '一秒多少下', '频率的单位，读“赫兹”。', '时钟'],
    ['HSI', 'HSI', '内部高速时钟', 'I 想成“里面”。芯片自带的鼓手，不用外接零件，准头一般。', '时钟'],
    ['HSE', 'HSE', '外部高速时钟', 'E 想成“外面”。外接一个晶振，准。', '时钟'],
    ['CSI', 'CSI', '内部省电时钟', '芯片自带，跳得慢，省电。', '时钟'],
    ['LSE', 'LSE', '外部低速时钟', 'L 是低速。频率 32.768kHz，给日历时钟用。', '时钟'],
    ['PLL', 'PLL', '变速箱', '正式名字是锁相环。作用是把频率变高，考试叫“倍频”。', '时钟'],
    ['PLLCLK', 'PLLCLK', '变速箱出来的时钟', 'CLK 就是时钟。', '时钟'],
    ['SYSCLK', 'SYSCLK', '系统时钟', 'SYS 是系统，CLK 是时钟。芯片真正用的节拍，题目就是让你算它。', '时钟'],
    ['HCLK', 'HCLK', '给 CPU 和内存的时钟', '从 SYSCLK 再分出来，不分频时两个一样大。', '时钟'],
    ['DIVM1?', 'DIVM', '先除的那个数', 'DIV 是除。进变速箱前先除以它。', '时钟'],
    ['DIVN1?', 'DIVN', '乘的那个数', '图上写着 ×，在变速箱里乘以它。', '时钟'],
    ['DIVP1?', 'DIVP', '出来后再除的那个数', '乘完以后除以它，得到 PLLCLK。', '时钟'],
    ['DIVQ1|DIVR1', 'DIVQ1、DIVR1', '变速箱的另外两个出口', '给别的部件用，算 SYSCLK 时不用管。', '时钟'],
    ['Input frequency', 'Input frequency', '外部晶振的频率', 'Input 是输入，frequency 是频率。', '时钟'],
    ['PLL Source Mux', 'PLL Source Mux', '选谁进变速箱', 'Source 是来源，Mux 是“几个里选一个”的开关。', '时钟'],
    ['System Clock Mux', 'System Clock Mux', '选谁当系统时钟', 'Mux 是“几个里选一个”的开关。', '时钟'],
    ['RCC', 'RCC', '管时钟和复位的部分', '在 CubeMX 里，要先到这里把外部晶振打开。', '时钟'],
    ['Crystal/Ceramic Resonator', 'Crystal/Ceramic Resonator', '外接晶振', '在 CubeMX 里选它，表示板子上焊了晶振。', '时钟'],
    ['Clock Configuration', 'Clock Configuration', '时钟配置页', 'Clock 是时钟，Configuration 是配置。', '时钟'],
    ['Enable CSS|CSS', 'CSS', '时钟安全系统', '外部晶振坏了，自动换成内部时钟。', '时钟'],
    ['AHB', 'AHB', '芯片里的一条主干道', 'CPU 和内存在这条路上传数据。', '时钟'],
    // 定时器
    ['PSC', 'PSC', '预分频器：几拍算一下', '节拍太快时，让它每隔几拍才数一下。填的数要比拍数少 1。', '定时器'],
    ['ARR', 'ARR', '自动重装值：数到几响铃', '数到它就满一圈，从 0 重来。填的数要比下数少 1。', '定时器'],
    ['CCR', 'CCR', '比较值：一圈里亮几格', '决定占空比，也就是灯有多亮、电机多有劲。', '定时器'],
    ['PWM', 'PWM', '飞快地开开关关', '正式名字是脉冲宽度调制。用开的时间长短，做出半亮、慢转的效果。', '定时器'],
    ['ms', 'ms', '毫秒', '1 秒等于 1000 毫秒。', '定时器'],
    ['μs', 'μs', '微秒', '1 毫秒等于 1000 微秒。', '定时器'],
    // 通信
    ['UART|USART\\d?', 'UART、USART', '串口', '两块芯片用两根线说话，一根发，一根收。', '通信'],
    ['TX|USART1_TX', 'TX', '发送脚', 'T 是发。要接到对方的 RX。', '通信'],
    ['RX', 'RX', '接收脚', 'R 是收。要接到对方的 TX。', '通信'],
    ['ODR|IDR', 'ODR、IDR', '引脚的输出、输入寄存器', '存着引脚的 1 和 0，和串口、调光没关系，常当错误选项。', '通信'],
    ['CAN', 'CAN', '汽车上常用的一种通信', '这里只当错误选项出现。', '通信'],
    ['BRR', 'BRR', '波特率寄存器', '填一个数，决定串口一秒传多少位。', '通信'],
    ['SPI', 'SPI', '四根线的通信，快', '有一根线专门打拍子，所以叫同步。', '通信'],
    ['I²C', 'I²C', '两根线的通信', '一根打拍子，一根传数据，靠地址点名。', '通信'],
    ['SCL', 'SCL', 'I²C 打拍子的线', 'CL 就是时钟（Clock）。', '通信'],
    ['SDA', 'SDA', 'I²C 传数据的线', 'DA 就是数据（Data）。', '通信'],
    ['SCK', 'SCK', 'SPI 打拍子的线', 'CK 就是时钟（Clock）。', '通信'],
    ['MOSI', 'MOSI', 'SPI 主机发、从机收的线', 'M 是主机，O 是出。', '通信'],
    ['MISO', 'MISO', 'SPI 主机收、从机发的线', 'M 是主机，I 是进。', '通信'],
    ['CS', 'CS', '片选：点名的线', '哪块芯片的这根线被拉低，就是在和谁说话。', '通信'],
    ['FIFO', 'FIFO', '排队的信箱', '先到的数据先出去。', '通信'],
    // 帮手
    ['EXTI\\d?', 'EXTI', '外部中断', 'EXT 想成“外面”。引脚上电平一变，就按响门铃叫 CPU。', '帮手'],
    ['NVIC', 'NVIC', '管门铃的人', '正式名字是嵌套向量中断控制器。开哪个中断、谁先谁后，都归它管。', '帮手'],
    ['DMA', 'DMA', '搬运工', '正式名字是直接内存访问。搬数据不用 CPU 动手。', '帮手'],
    ['ADC', 'ADC', '电压变数字', 'A 是电压这种连续的量，D 是数字。从左往右念就是 A 变 D。', '帮手'],
    ['DAC', 'DAC', '数字变电压', 'D 是数字，A 是电压。D 变 A，和 ADC 反过来。', '帮手'],
    // 软件
    ['STM32CubeMX|CubeMX', 'CubeMX', '点鼠标配置芯片的软件', '选脚、调时钟，它替你写好开头那部分代码。不能编译，也不能下载。', '电脑软件'],
    ['STM32CubeIDE|CubeIDE', 'STM32CubeIDE', '写代码、编译、下载的软件', 'ST 公司自己出的。', '电脑软件'],
    ['Keil MDK|Keil', 'Keil', '写代码、编译、下载的软件', '学校里常用。', '电脑软件'],
    ['IAR', 'IAR', '写代码、编译、下载的软件', '和 Keil 是同类。', '电脑软件'],
    ['IDE', 'IDE', '写代码的软件', 'Keil、IAR、STM32CubeIDE 都是。编译和下载靠它。', '电脑软件']
  ];
  const all = T.map(t => ({ re: new RegExp('^(?:' + t[0] + ')$'), src: t[0], name: t[1], zh: t[2], say: t[3], group: t[4] }));
  // 长的写在前面先匹配，免得 PLL 抢走 PLLCLK
  const alts = all.flatMap(t => t.src.split('|')).sort((a, b) => b.length - a.length).map(s => s.replace(/\((?!\?)(?!void)/g, '(?:'));
  const word = new RegExp('(?<=\\d)(?:MHz|kHz|Hz|ms|μs)(?![A-Za-z0-9_])|(?<![A-Za-z0-9_./#-])(?:' + alts.join('|') + ')(?![A-Za-z0-9_]|-[A-Za-z])', 'g');
  const SKIP = /^(a|button|svg|select|option|label|h4|input|script)$/;
  g.TERMS = all;
  g.findTerm = w => all.find(t => t.re.test(w));
  // 给一段 html 里的英文套上可点的标签；链接、按钮、图里的不动
  g.markTerms = html => {
    let skip = 0;
    return html.split(/(<[^>]+>)/).map(p => {
      if (p[0] === '<') { const m = p.match(/^<(\/?)([a-z0-9]+)/i); if (m && SKIP.test(m[2]) && m[2] !== 'input') skip += m[1] ? -1 : 1; return p; }
      return skip ? p : p.replace(word, w => `<span class="t">${w}</span>`);
    }).join('');
  };
})(typeof window === 'undefined' ? module.exports : window);
