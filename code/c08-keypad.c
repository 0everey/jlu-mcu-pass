#include <reg51.h>

void delay_ms(unsigned int ms)
{
    unsigned char i;
    while (ms--)
        for (i = 0; i < 120; i++);
}

/* 4×4 键盘：P1.0~P1.3 接行，P1.4~P1.7 接列。返回 0~15，没按返回 0xFF */
unsigned char key_scan(void)
{
    unsigned char r, c, v;
    P1 = 0xF0;                      /* 行全输出 0，列写 1 准备读 */
    if ((P1 & 0xF0) == 0xF0) return 0xFF;   /* 列全是 1：没人按 */
    delay_ms(10);                   /* 去抖动 */
    if ((P1 & 0xF0) == 0xF0) return 0xFF;
    for (r = 0; r < 4; r++)         /* 一行一行地拉低 */
    {
        P1 = ~(0x01 << r);
        v = P1 & 0xF0;              /* 读列 */
        if (v != 0xF0)              /* 就在这一行 */
            for (c = 0; c < 4; c++)
                if ((v & (0x10 << c)) == 0)
                    return r * 4 + c;   /* 键号 = 行×4 + 列 */
    }
    return 0xFF;
}

void main(void)
{
    unsigned char k;
    while (1)
    {
        k = key_scan();
        if (k != 0xFF) P2 = k;      /* 键号送 P2 显示 */
    }
}
