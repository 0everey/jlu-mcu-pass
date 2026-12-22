; 每来一次 INT0（P3.2）下降沿，30H 加 1，并把结果送 P1 口
        ORG   0000H
        LJMP  MAIN
        ORG   0003H        ; INT0 的中断入口
        LJMP  EX0INT
        ORG   0100H
MAIN:   MOV   SP,#60H
        MOV   30H,#0       ; 计数清 0
        SETB  IT0          ; 下降沿触发
        SETB  EX0          ; 允许 INT0
        SETB  EA           ; 开总中断
        SJMP  $

EX0INT: PUSH  ACC          ; 保护现场
        PUSH  PSW
        INC   30H
        MOV   A,30H
        MOV   P1,A
        POP   PSW          ; 恢复现场，顺序相反
        POP   ACC
        RETI
        END
