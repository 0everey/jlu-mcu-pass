#include <reg51.h>

sbit LED = P1^0;
unsigned char cnt = 0;              /* 数中断次数 */

void main(void)
{
    TMOD = 0x01;                    /* T0 定时，方式 1 */
    TH0 = (65536 - 50000) / 256;    /* 50ms 的初值，12MHz */
    TL0 = (65536 - 50000) % 256;
    ET0 = 1;                        /* 允许 T0 中断 */
    EA  = 1;                        /* 开总中断 */
    TR0 = 1;                        /* 启动 T0 */
    while (1);                      /* 等中断 */
}

void timer0(void) interrupt 1       /* T0 的中断号是 1 */
{
    TH0 = (65536 - 50000) / 256;    /* 方式 1 要重装初值 */
    TL0 = (65536 - 50000) % 256;
    cnt++;
    if (cnt == 20)                  /* 20 × 50ms = 1 秒 */
    {
        cnt = 0;
        LED = !LED;                 /* 每秒翻转一次 */
    }
}
