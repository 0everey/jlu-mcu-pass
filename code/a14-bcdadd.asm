; 两个 4 位十进制数（压缩 BCD 码）相加
; 加数 1：30H（高）31H（低）；加数 2：40H（高）41H（低）；和：50H（高）51H（低）
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   MOV   A,31H        ; 先加低字节
        ADD   A,41H
        DA    A            ; 十进制调整，紧跟在加法后面
        MOV   51H,A
        MOV   A,30H        ; 再加高字节
        ADDC  A,40H        ; 要带上低字节的进位
        DA    A
        MOV   50H,A
        SJMP  $
        END
