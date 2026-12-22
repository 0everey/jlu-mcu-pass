; 双机通信的接收方：晶振 11.0592MHz，9600，中断方式收 10 个字节存到 30H 开始
        ORG   0000H
        LJMP  MAIN
        ORG   0023H        ; 串口的中断入口
        LJMP  SINT
        ORG   0100H
MAIN:   MOV   SP,#60H
        MOV   TMOD,#20H    ; 和发送方设置完全一样
        MOV   TH1,#0FDH
        MOV   TL1,#0FDH
        MOV   PCON,#00H
        SETB  TR1
        MOV   SCON,#50H    ; 方式 1，REN=1 允许接收
        MOV   R0,#30H
        MOV   R7,#10
        SETB  ES           ; 允许串口中断
        SETB  EA
        SJMP  $

SINT:   JNB   RI,EXIT      ; 不是接收引起的就退出
        CLR   RI           ; RI 必须软件清 0
        MOV   A,SBUF       ; 读出收到的字节
        MOV   @R0,A
        INC   R0
        DJNZ  R7,EXIT
        CLR   ES           ; 收满 10 个，关掉串口中断
EXIT:   RETI
        END
