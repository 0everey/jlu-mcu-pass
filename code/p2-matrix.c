#include <reg51.h>

sbit XDAT = P0^0;                   /* 列数据 */
sbit XCLK = P0^1;                   /* 列移位时钟 */
sbit XLAT = P0^2;                   /* 列锁存 */
sbit YDAT = P0^3;                   /* 行数据 */
sbit YEN  = P0^4;                   /* 行输出允许，低有效 */
sbit YCLK = P0^5;                   /* 行移位时钟 */
sbit YLAT = P0^6;                   /* 行锁存 */
sbit XEN  = P0^7;                   /* 列输出允许，低有效 */
sbit S1   = P3^6;                   /* 按下为 0 */

void delay(unsigned int t) { while (t--); }

void main(void)
{
    unsigned int pic = 0xF000;      /* 最左边 4 列亮：1111 0000 0000 0000 */
    unsigned int d;
    unsigned char r, i;
    bit old = 1;                    /* 上一帧按键的状态 */

    YEN = 0;
    while (1)
    {
        for (r = 0; r < 16; r++)    /* 逐行扫描，扫完 16 行是一帧 */
        {
            d = (r >= 6 && r <= 9) ? pic : 0;   /* 只有中间 4 行有图 */
            XEN = 1;                /* 换行时先关显示，防止重影 */
            for (i = 0; i < 16; i++)    /* 送 16 列，最右列先送 */
            {
                XCLK = 0;
                XDAT = (d & 1) ? 1 : 0;
                XCLK = 1;
                d >>= 1;
            }
            YCLK = 0;
            YDAT = (r == 0) ? 0 : 1;    /* 一个 0 从第 0 行往下走 */
            YCLK = 1;
            XLAT = 0; YLAT = 0;
            XLAT = 1; YLAT = 1;     /* 上升沿一起锁存输出 */
            XEN = 0;                /* 打开显示 */
            delay(50);
        }
        if (old == 1 && S1 == 0)    /* 刚刚按下 */
        {
            pic >>= 4;              /* 右移四列 */
            if (pic == 0) pic = 0xF000;     /* 移出去了就回到最左 */
        }
        old = S1;                   /* 一帧约几十毫秒，顺便去抖动 */
    }
}
