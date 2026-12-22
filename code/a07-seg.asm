; P1 口接一个共阴数码管，把 30H 里的数字（0~9）显示出来
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   MOV   A,30H        ; 要显示的数字
        MOV   DPTR,#TAB    ; DPTR 指向表头
        MOVC  A,@A+DPTR    ; 查表：取第 A 个段码
        MOV   P1,A         ; 送数码管
        SJMP  MAIN         ; 一直刷新
TAB:    DB 3FH,06H,5BH,4FH,66H   ; 0 1 2 3 4
        DB 6DH,7DH,07H,7FH,6FH   ; 5 6 7 8 9
        END
