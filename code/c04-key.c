#include <reg51.h>

sbit KEY = P1^0;                    /* 按下为 0 */
sbit LED = P1^1;                    /* 低电平亮 */

void delay_ms(unsigned int ms)
{
    unsigned char i;
    while (ms--)
        for (i = 0; i < 120; i++);
}

void main(void)
{
    while (1)
    {
        if (KEY == 0)               /* 发现按下 */
        {
            delay_ms(10);           /* 去抖动 */
            if (KEY == 0)           /* 确实按下 */
            {
                LED = !LED;
                while (KEY == 0);   /* 等松手 */
                delay_ms(10);
            }
        }
    }
}
