; 晶振 11.0592MHz，波特率 9600，把片内 RAM 30H 开始的 10 个字节从串口发出去
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   MOV   TMOD,#20H    ; T1 方式 2，做波特率发生器
        MOV   TH1,#0FDH    ; 9600 的初值
        MOV   TL1,#0FDH
        MOV   PCON,#00H    ; SMOD=0
        SETB  TR1          ; 启动 T1
        MOV   SCON,#50H    ; 串口方式 1，允许接收
        MOV   R0,#30H
        MOV   R7,#10
LOOP:   MOV   A,@R0
        MOV   SBUF,A       ; 写 SBUF 就开始发送
WAIT:   JNB   TI,WAIT      ; TI=0 说明还没发完
        CLR   TI           ; TI 必须软件清 0
        INC   R0
        DJNZ  R7,LOOP
        SJMP  $
        END
