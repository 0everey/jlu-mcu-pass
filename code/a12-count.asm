; 片内 RAM 30H 开始的 10 个有符号数，统计正数、负数、零的个数
; 正数个数放 40H，负数个数放 41H，零的个数放 42H
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   MOV   40H,#0
        MOV   41H,#0
        MOV   42H,#0
        MOV   R0,#30H
        MOV   R7,#10
LOOP:   MOV   A,@R0
        JZ    ZERO         ; 等于 0
        JB    ACC.7,NEG    ; 最高位是 1，负数
        INC   40H          ; 剩下的是正数
        SJMP  NEXT
NEG:    INC   41H
        SJMP  NEXT
ZERO:   INC   42H
NEXT:   INC   R0
        DJNZ  R7,LOOP
        SJMP  $
        END
