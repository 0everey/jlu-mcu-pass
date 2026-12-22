; 片内 RAM 30H 开始的 10 个无符号数，找最大值放 40H
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   MOV   R0,#30H
        MOV   R7,#9        ; 10 个数只需要比 9 次
        MOV   A,@R0        ; 先假设第一个最大
LOOP:   INC   R0           ; 指向下一个
        MOV   B,@R0        ; 取出来放 B
        CJNE  A,B,CMP      ; 比较：A 小于 B 时 CY=1
CMP:    JNC   NEXT         ; CY=0，A 不小于 B，不用换
        MOV   A,B          ; CY=1，B 更大，换成 B
NEXT:   DJNZ  R7,LOOP
        MOV   40H,A        ; 存最大值
        SJMP  $
        END
