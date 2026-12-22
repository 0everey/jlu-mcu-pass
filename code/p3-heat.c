#include <reg51.h>
#include <intrins.h>
#define TARGET 40                   /* 目标温度，单位：度 */

sbit RS   = P3^5;                   /* 液晶：1 数据，0 命令 */
sbit RW   = P3^4;                   /* 液晶：1 读，0 写 */
sbit E    = P3^3;                   /* 液晶：使能 */
sbit CS1  = P1^7;                   /* 液晶：左半屏 */
sbit CS2  = P1^6;                   /* 液晶：右半屏 */
sbit HEAT = P1^1;                   /* 1 加热，0 停止 */
sbit DQ   = P1^4;                   /* 温度传感器 DS18B20 */
sbit S1   = P3^6;                   /* 按下为 0 */

unsigned char cnt = 0;              /* 数 50ms */
unsigned int  sec = 0;              /* 加热了多少秒 */
bit heating = 0;                    /* 1 表示正在加热 */

/* 0~9 的字模，每个字 5 列，每列 8 点 */
unsigned char code zimo[10][5] = {
    {0x3E,0x51,0x49,0x45,0x3E}, {0x00,0x42,0x7F,0x40,0x00},
    {0x42,0x61,0x51,0x49,0x46}, {0x21,0x41,0x45,0x4B,0x31},
    {0x18,0x14,0x12,0x7F,0x10}, {0x27,0x45,0x45,0x45,0x39},
    {0x3C,0x4A,0x49,0x49,0x30}, {0x01,0x71,0x09,0x05,0x03},
    {0x36,0x49,0x49,0x49,0x36}, {0x06,0x49,0x49,0x29,0x1E}};

void delay(unsigned int t) { while (t--); }

/* ---------- 液晶 ---------- */
void lcd_write(bit dat, unsigned char d)    /* dat=1 写数据，0 写命令 */
{
    RS = dat;
    RW = 0;
    P2 = d;
    E = 1;
    delay(5);
    E = 0;                          /* 下降沿写入 */
    delay(5);
}

void lcd_pos(unsigned char page, unsigned char col)
{
    lcd_write(0, 0xB8 + page);      /* 第几页（0~7） */
    lcd_write(0, 0x40 + col);       /* 第几列（0~63） */
}

void lcd_init(void)
{
    unsigned char p, c;
    CS1 = 1; CS2 = 1;               /* 左右两半一起操作 */
    lcd_write(0, 0x3F);             /* 开显示 */
    for (p = 0; p < 8; p++)         /* 清屏 */
    {
        lcd_pos(p, 0);
        for (c = 0; c < 64; c++) lcd_write(1, 0x00);
    }
    CS2 = 0;                        /* 以后只用左半屏 */
}

void lcd_num(unsigned char page, unsigned int n)    /* 显示三位数 */
{
    unsigned char k, i, w[3];
    w[0] = n / 100;
    w[1] = n / 10 % 10;
    w[2] = n % 10;
    lcd_pos(page, 0);
    for (k = 0; k < 3; k++)
    {
        for (i = 0; i < 5; i++) lcd_write(1, zimo[w[k]][i]);
        lcd_write(1, 0x00);         /* 字间空一列 */
    }
}

/* ---------- 温度传感器 ---------- */
void ds_reset(void)
{
    DQ = 0; delay(60);              /* 拉低 480us 以上 */
    DQ = 1; delay(60);              /* 等它应答完 */
}

void ds_write(unsigned char d)      /* 低位先写 */
{
    unsigned char i;
    for (i = 0; i < 8; i++)
    {
        EA = 0;                     /* 时序很短，不许被打断 */
        DQ = 0; _nop_(); _nop_();
        if (d & 1) DQ = 1;
        delay(6);
        DQ = 1;
        EA = 1;
        d >>= 1;
    }
}

unsigned char ds_read(void)         /* 低位先读 */
{
    unsigned char i, d = 0;
    for (i = 0; i < 8; i++)
    {
        d >>= 1;
        EA = 0;
        DQ = 0; _nop_(); _nop_();
        DQ = 1; _nop_(); _nop_();   /* 放手，让它输出 */
        if (DQ) d |= 0x80;
        EA = 1;
        delay(6);
    }
    return d;
}

unsigned char get_temp(void)        /* 返回整数温度，只管 0 度以上 */
{
    unsigned char lo, hi;
    ds_reset(); ds_write(0xCC); ds_write(0x44);     /* 启动转换 */
    while (ds_read() == 0);         /* 转换中读到 0，完成后读到 1 */
    ds_reset(); ds_write(0xCC); ds_write(0xBE);     /* 读结果 */
    lo = ds_read();
    hi = ds_read();
    return (hi << 4) | (lo >> 4);   /* 去掉 4 位小数，剩整数 */
}

/* ---------- 定时：数秒，顺便看按键 ---------- */
void timer0(void) interrupt 1       /* 50ms 一次 */
{
    TH0 = 0x3C;
    TL0 = 0xB0;
    if (S1 == 0 && heating == 0)    /* 按下 S1，开始加热 */
    {
        heating = 1;
        HEAT = 1;
        cnt = 0;
        sec = 0;
    }
    if (heating)
    {
        cnt++;
        if (cnt == 20) { cnt = 0; sec++; }
    }
}

void main(void)
{
    unsigned char t;
    unsigned int  s;
    HEAT = 0;                       /* 上电先关加热 */
    lcd_init();
    TMOD = 0x01;
    TH0 = 0x3C;
    TL0 = 0xB0;
    ET0 = 1;
    EA  = 1;
    TR0 = 1;
    while (1)
    {
        t = get_temp();
        if (heating && t >= TARGET) /* 到了就关 */
        {
            HEAT = 0;
            heating = 0;
        }
        EA = 0; s = sec; EA = 1;    /* 16 位变量，读的时候关中断 */
        lcd_num(0, t);              /* 第 1 行：当前温度 */
        lcd_num(2, TARGET);         /* 第 2 行：目标温度 */
        lcd_num(4, s);              /* 第 3 行：加热时间（秒） */
    }
}
