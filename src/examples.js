// 网页仿真器里的示例：ram 是运行前先填进片内 RAM 的数
module.exports = [
  { id: 'demo', title: '入门：三条指令认识 A 和 RAM', src: `; 一条一条点“单步”，看右边哪个格子变了
        ORG   0000H
        MOV   A,#25H       ; A 变成 25H
        MOV   30H,A        ; 抄到片内 RAM 30H
        MOV   R0,#30H      ; R0 里放的是地址
        ADD   A,@R0        ; A 加上 30H 单元里的数
        MOV   31H,A        ; 结果 4AH 放 31H
        SJMP  $
        END
` },
  { id: 'psw', title: '例题：加法后的 CY、AC、OV、P', src: `        ORG   0000H
        MOV   A,#85H
        MOV   R0,#30H
        MOV   30H,#0AEH
        ADD   A,@R0        ; 85H + AEH，看 PSW 怎么变
        SJMP  $
        END
` },
  { id: 'stack', title: '例题：堆栈先进后出', src: `        ORG   0000H
        MOV   SP,#60H
        MOV   A,#12H
        MOV   B,#34H
        PUSH  ACC          ; SP 先加 1，再存
        PUSH  B
        POP   ACC          ; 先取出再 SP 减 1，后进先出
        POP   B            ; A 和 B 交换了
        SJMP  $
        END
` },
  { id: 'loop', title: '例题：循环执行多少次', src: `        ORG   0000H
        MOV   R2,#5
        CLR   A
LOOP:   ADD   A,R2         ; 5+4+3+2+1
        DJNZ  R2,LOOP
        MOV   30H,A
        SJMP  $
        END
` },
  { id: 'a01-move', title: '数据搬家（片内到片外）', ram: { 48: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16] } },
  { id: 'a02-sum', title: '10 个数求和', ram: { 48: [200, 100, 50, 25, 12, 6, 3, 90, 80, 70] } },
  { id: 'a03-max', title: '找最大值', ram: { 48: [12, 200, 7, 99, 255, 3, 180, 66, 21, 40] } },
  { id: 'a04-bcd', title: '拆百位、十位、个位' },
  { id: 'a10-sort', title: '冒泡排序', ram: { 48: [90, 12, 200, 7, 55, 180, 3, 66] } },
  { id: 'a12-count', title: '统计正数、负数、零', ram: { 48: [5, 0x80, 0, 0xFF, 7, 0, 0x7F, 0x90, 1, 0xFE] } },
  { id: 'a14-bcdadd', title: '十进制（BCD）加法', ram: { 48: [0x27, 0x86], 64: [0x15, 0x47] } },
  { id: 'a07-seg', title: '查表送数码管', ram: { 48: [5] } },
  { id: 'a06-flow', title: '流水灯（带延时子程序）' },
  { id: 'a05-wave', title: 'T0 中断输出方波' },
  { id: 'a13-led', title: 'INT1 中断点亮 LED（点“按下 INT1”）' },
  { id: 'a08-int0', title: 'INT0 计数（点“按下 INT0”）' }
];
