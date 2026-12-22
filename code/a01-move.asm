; 把片内 RAM 30H 开始的 16 个字节，搬到片外 RAM 1000H 开始的地方
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   MOV   R0,#30H      ; R0 指向源（片内）
        MOV   DPTR,#1000H  ; DPTR 指向目的（片外）
        MOV   R7,#16       ; 一共 16 个
LOOP:   MOV   A,@R0        ; 取一个
        MOVX  @DPTR,A      ; 存一个（片外必须用 MOVX）
        INC   R0           ; 源往后挪
        INC   DPTR         ; 目的往后挪
        DJNZ  R7,LOOP      ; 没搬完就继续
        SJMP  $            ; 停在这里
        END
