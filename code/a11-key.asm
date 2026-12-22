; P1.0 接按键（按下为 0），P1.1 接 LED（低电平亮），每按一次 LED 翻转
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   SETB  P1.0         ; 读引脚之前先写 1
        JB    P1.0,MAIN    ; 没按，继续等
        LCALL DELAY        ; 延时 10ms 去抖动
        JB    P1.0,MAIN    ; 又变成 1，说明是抖动
        CPL   P1.1         ; 真的按下了，翻转 LED
WAIT:   JNB   P1.0,WAIT    ; 等松手
        LCALL DELAY        ; 松手也去抖动
        SJMP  MAIN

DELAY:  MOV   R7,#20       ; 20 × 250 × 2us = 10ms
D1:     MOV   R6,#250
D2:     DJNZ  R6,D2
        DJNZ  R7,D1
        RET
        END
