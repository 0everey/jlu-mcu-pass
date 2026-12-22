#include <reg51.h>

/* 共阴段码 0~9 */
unsigned char code tab[10] = {0x3F,0x06,0x5B,0x4F,0x66,0x6D,0x7D,0x07,0x7F,0x6F};
/* 位选：哪一位为 0 哪一位亮 */
unsigned char code wei[4]  = {0xFE,0xFD,0xFB,0xF7};
unsigned char buf[4];

void delay_ms(unsigned int ms)
{
    unsigned char i;
    while (ms--)
        for (i = 0; i < 120; i++);
}

void main(void)
{
    unsigned int num = 1234;
    unsigned char i;
    buf[0] = num / 1000;            /* 千位 */
    buf[1] = num / 100 % 10;        /* 百位 */
    buf[2] = num / 10 % 10;         /* 十位 */
    buf[3] = num % 10;              /* 个位 */
    while (1)
    {
        for (i = 0; i < 4; i++)
        {
            P2 = 0xFF;              /* 先全灭，消除重影 */
            P0 = tab[buf[i]];       /* 送段码 */
            P2 = wei[i];            /* 送位选 */
            delay_ms(2);            /* 每位亮 2ms */
        }
    }
}
