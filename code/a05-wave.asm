; 晶振 12MHz，用 T0 方式 1 中断，在 P1.0 输出周期 100ms 的方波
        ORG   0000H
        LJMP  MAIN
        ORG   000BH        ; T0 的中断入口
        LJMP  T0INT
        ORG   0100H
MAIN:   MOV   SP,#60H      ; 栈挪到安全的地方
        MOV   TMOD,#01H    ; T0 定时，方式 1
        MOV   TH0,#3CH     ; 50ms 的初值 3CB0H
        MOV   TL0,#0B0H
        SETB  ET0          ; 允许 T0 中断
        SETB  EA           ; 开总中断
        SETB  TR0          ; 启动 T0
        SJMP  $            ; 主程序等中断

T0INT:  MOV   TH0,#3CH     ; 方式 1 必须重装初值
        MOV   TL0,#0B0H
        CPL   P1.0         ; 每 50ms 翻转一次，周期就是 100ms
        RETI               ; 中断返回用 RETI
        END
