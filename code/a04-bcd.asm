; 把 A 中的二进制数（0~255）拆成百、十、个位，分别放 40H、41H、42H
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   MOV   A,#0EAH      ; 例：0EAH = 234
        MOV   B,#100
        DIV   AB           ; 商在 A（百位），余数在 B
        MOV   40H,A        ; 存百位
        MOV   A,B          ; 余数拿回来
        MOV   B,#10
        DIV   AB           ; 商是十位，余数是个位
        MOV   41H,A
        MOV   42H,B
        SJMP  $
        END
