#include <reg51.h>

void uart_init(void)                /* 9600，11.0592MHz */
{
    TMOD = 0x20;                    /* T1 方式 2 */
    TH1  = 0xFD;
    TL1  = 0xFD;
    PCON = 0x00;                    /* SMOD = 0 */
    SCON = 0x50;                    /* 方式 1，允许接收 */
    TR1  = 1;
}

void send(unsigned char d)
{
    SBUF = d;                       /* 写进去就开始发 */
    while (TI == 0);                /* 等发完 */
    TI = 0;                         /* 软件清 0 */
}

unsigned char receive(void)
{
    while (RI == 0);                /* 等收到 */
    RI = 0;                         /* 软件清 0 */
    return SBUF;
}

void main(void)
{
    unsigned char d;
    uart_init();
    while (1)
    {
        d = receive();              /* 收到什么 */
        send(d);                    /* 就发回什么 */
    }
}
