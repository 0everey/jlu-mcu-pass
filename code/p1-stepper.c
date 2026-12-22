#include <reg51.h>

sfr  P4   = 0xC0;                   /* reg51.h 里没有 P4，自己声明 */
sfr  P4SW = 0xBB;                   /* 把 P4.4、P4.5 设成普通 I/O */
sbit CLK = P4^4;                    /* 数码管：移位时钟 */
sbit DAT = P4^5;                    /* 数码管：数据 */
sbit CE1 = P1^1;                    /* 步进电机驱动 */
sbit CE2 = P1^4;
sbit IN1 = P3^2;
sbit IN2 = P1^0;
sbit S1  = P3^6;                    /* 按下为 0 */

unsigned char step = 0;             /* 现在走到第几拍 */
volatile unsigned char stop = 0;    /* 还要停几拍，0 表示正常转 */

void send(unsigned char d)          /* 送一个段码，高位先出 */
{
    unsigned char i;
    for (i = 0; i < 8; i++)
    {
        CLK = 0;
        DAT = (d & 0x80) ? 1 : 0;
        CLK = 1;                    /* 上升沿移进一位 */
        d <<= 1;
    }
}

void show3(unsigned char d)         /* 三位显示同一个段码 */
{
    send(d); send(d); send(d);
}

void delay10ms(void)
{
    unsigned int i;
    for (i = 0; i < 1000; i++);
}

void timer0(void) interrupt 1       /* 每 41.667ms 进来一次 */
{
    TH0 = 0x5D;                     /* 65536 - 41667 = 5D3DH */
    TL0 = 0x3D;
    if (stop) { stop--; return; }   /* 停转期间只数时间 */
    CE1 = 0; CE2 = 0;
    switch (step)                   /* 顺时针 00→10→11→01 */
    {
        case 0: IN1 = 0; IN2 = 0; break;
        case 1: IN1 = 1; IN2 = 0; break;
        case 2: IN1 = 1; IN2 = 1; break;
        case 3: IN1 = 0; IN2 = 1; break;
    }
    CE1 = 1; CE2 = 1;
    step++;
    if (step == 4) step = 0;
}

void main(void)
{
    P4SW = 0x30;
    show3(0xFF);                    /* 共阳：FFH 全灭 */
    TMOD = 0x01;                    /* T0 定时，方式 1 */
    TH0 = 0x5D;
    TL0 = 0x3D;
    ET0 = 1;
    EA  = 1;
    TR0 = 1;
    while (1)
    {
        if (S1 == 0)
        {
            delay10ms();            /* 去抖动 */
            if (S1 == 0)
            {
                stop = 24;          /* 24 拍 × 41.667ms = 1 秒 */
                show3(0xC0);        /* 显示 000 */
                while (stop);       /* 等这一秒过去 */
                show3(0xFF);        /* 熄灭，电机自动恢复转动 */
                while (S1 == 0);    /* 等松手 */
                delay10ms();
            }
        }
    }
}
