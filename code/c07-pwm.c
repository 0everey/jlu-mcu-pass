#include <reg51.h>

sbit PWM = P1^1;                    /* 高电平时电机通电 */
unsigned char t = 0;                /* 0~99，一个周期 100 格 */
unsigned char duty = 30;            /* 占空比 30% */

void main(void)
{
    TMOD = 0x02;                    /* T0 方式 2，自动重装 */
    TH0  = 156;                     /* 256-100：12MHz 下每 100us 中断一次 */
    TL0  = 156;
    ET0  = 1;
    EA   = 1;
    TR0  = 1;
    while (1);                      /* 改 duty 就能调速 */
}

void timer0(void) interrupt 1
{
    t++;
    if (t >= 100) t = 0;            /* 周期 100 × 100us = 10ms */
    if (t < duty) PWM = 1;          /* 前 duty 格通电 */
    else          PWM = 0;          /* 其余时间断电 */
}
