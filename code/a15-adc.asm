; ADC0809 接在片外地址 7FF8H~7FFFH（P2.7 片选），EOC 反相后接 INT1（P3.3）
; 用查询法依次采集 8 路，结果放片内 RAM 30H~37H
        ORG   0000H
        LJMP  MAIN
        ORG   0100H
MAIN:   MOV   DPTR,#7FF8H  ; 指向通道 0
        MOV   R0,#30H      ; 结果存放地址
        MOV   R7,#8        ; 8 个通道
        SETB  IT1          ; 下降沿触发，转换结束时 IE1 置 1
LOOP:   CLR   IE1          ; 先清标志
        MOVX  @DPTR,A      ; 写一次就启动转换，A 是多少无所谓
WAIT:   JNB   IE1,WAIT     ; 等转换结束
        MOVX  A,@DPTR      ; 读出结果
        MOV   @R0,A        ; 存起来
        INC   R0
        INC   DPTR         ; 下一个通道
        DJNZ  R7,LOOP
        SJMP  $
        END
