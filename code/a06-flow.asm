; P1 口接 8 个 LED（低电平亮），每隔约 0.5 秒左移一位，晶振 12MHz
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   MOV   A,#0FEH      ; 1111 1110B，先亮 P1.0
LOOP:   MOV   P1,A         ; 送出去
        LCALL DELAY        ; 等一会儿
        RL    A            ; 循环左移一位
        SJMP  LOOP

; 延时约 0.5 秒：5 × 200 × 250 × 2us
DELAY:  MOV   R7,#5
D1:     MOV   R6,#200
D2:     MOV   R5,#250
D3:     DJNZ  R5,D3        ; 2 个机器周期 = 2us
        DJNZ  R6,D2
        DJNZ  R7,D1
        RET                ; 子程序返回用 RET
        END
