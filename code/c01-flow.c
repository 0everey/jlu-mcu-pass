#include <reg51.h>

void delay_ms(unsigned int ms)      /* 大约延时 ms 毫秒，12MHz */
{
    unsigned char i;
    while (ms--)
        for (i = 0; i < 120; i++);
}

void main(void)
{
    unsigned char i;
    while (1)
    {
        for (i = 0; i < 8; i++)     /* 8 个灯轮流亮 */
        {
            P1 = ~(0x01 << i);      /* 低电平点亮，所以取反 */
            delay_ms(500);
        }
    }
}
