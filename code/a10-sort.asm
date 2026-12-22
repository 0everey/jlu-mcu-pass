; 片内 RAM 30H 开始的 8 个无符号数，从小到大排序（冒泡法）
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   MOV   R7,#7        ; 外层：8 个数最多 7 轮
OUTER:  MOV   R0,#30H      ; 每轮都从头开始
        MOV   R6,#7        ; 内层：两两比较 7 次
INNER:  MOV   A,@R0        ; 前一个
        INC   R0
        MOV   B,@R0        ; 后一个
        CJNE  A,B,CMP
CMP:    JC    NEXT         ; 前 < 后，不用动
        MOV   @R0,A        ; 大的放后面
        DEC   R0
        MOV   @R0,B        ; 小的放前面
        INC   R0           ; 指回后一个
NEXT:   DJNZ  R6,INNER
        DJNZ  R7,OUTER
        SJMP  $
        END
