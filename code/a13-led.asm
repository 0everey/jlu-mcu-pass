; S1 接 P3.3（INT1），P1.1 接 LED（低电平亮）；每按一次 S1，进 INT1 中断点亮 LED
        ORG   0000H
        LJMP  MAIN
        ORG   0013H        ; INT1 的中断入口
        LJMP  EX1INT
        ORG   0100H
MAIN:   MOV   SP,#60H
        SETB  P1.1         ; 先让 LED 灭
        SETB  IT1          ; 下降沿触发
        SETB  EX1          ; 允许 INT1
        SETB  EA           ; 开总中断
        SJMP  $

EX1INT: CLR   P1.1         ; 点亮 LED
        RETI
        END
