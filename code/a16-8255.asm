; 8255 的 A、B、C、控制口地址为 7FFCH~7FFFH
; A 口输入（接 8 个开关），B 口输出（接 8 个 LED），让 LED 跟着开关变
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   MOV   DPTR,#7FFFH  ; 指向控制口
        MOV   A,#90H       ; 1001 0000B：A 口输入，B、C 口输出，都是方式 0
        MOVX  @DPTR,A      ; 写控制字
LOOP:   MOV   DPTR,#7FFCH  ; 指向 A 口
        MOVX  A,@DPTR      ; 读开关
        INC   DPTR         ; 指向 B 口 7FFDH
        MOVX  @DPTR,A      ; 送 LED
        SJMP  LOOP
        END
