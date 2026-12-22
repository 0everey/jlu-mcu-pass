; 片内 RAM 30H 开始的 10 个无符号数求和，和的高字节放 40H，低字节放 41H
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   MOV   R0,#30H      ; 指向第一个数
        MOV   R7,#10       ; 10 个数
        MOV   R6,#0        ; R6 存和的高字节
        CLR   A            ; A 存和的低字节
LOOP:   ADD   A,@R0        ; 加上当前这个数
        JNC   NEXT         ; 没进位就跳过
        INC   R6           ; 有进位，高字节加 1
NEXT:   INC   R0           ; 指向下一个数
        DJNZ  R7,LOOP
        MOV   40H,R6       ; 存高字节
        MOV   41H,A        ; 存低字节
        SJMP  $
        END
