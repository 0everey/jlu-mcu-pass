#include <reg51.h>

unsigned char n0 = 0, n1 = 0, nt = 0;

void int_init(void)
{
    TMOD = 0x01;                    /* T0 定时，方式 1 */
    TH0  = 0x3C;                    /* 12MHz 下 50ms */
    TL0  = 0xB0;
    IT0  = 1;                       /* INT0 下降沿触发 */
    IT1  = 1;                       /* INT1 下降沿触发 */
    EX0  = 1;                       /* 允许 INT0 */
    ET0  = 1;                       /* 允许 T0 */
    EX1  = 1;                       /* 允许 INT1 */
    EA   = 1;                       /* 总开关最后开 */
    TR0  = 1;                       /* 启动 T0 */
}

void ex0_isr(void) interrupt 0 { n0++; }
void t0_isr(void)  interrupt 1 { TH0 = 0x3C; TL0 = 0xB0; nt++; }
void ex1_isr(void) interrupt 2 { n1++; }

void main(void)
{
    int_init();
    while (1);
}
