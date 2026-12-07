// E 金环礼赞：Canvas 用色。与 src/global.css 的 CSS 变量保持一致
export type Rgb = [number, number, number];

export const BG_CENTER = '#b3162a';
export const BG_MID = '#7c0c1c';
export const BG_EDGE = '#43040f';
export const GOLD = '#ffd98a';
/** 姓名投影：把浅色字从红底上托出来 */
export const NAME_SHADOW = 'rgba(32,0,5,.9)';
/** 揭晓时压暗背景用的颜色（不含透明度） */
export const SHADE_RGB = '36,0,6';

export const BALL_TOP: Rgb = [176, 28, 42];
export const BALL_BOTTOM: Rgb = [122, 11, 27];
// 中奖卡上有姓名，底色要压得够深，投屏时才认得清
export const CARD_TOP: Rgb = [176, 24, 42];
export const CARD_BOTTOM: Rgb = [110, 8, 24];
export const LIT_TOP: Rgb = [255, 241, 189];
export const LIT_BOTTOM: Rgb = [234, 165, 52];
export const LIGHT_TEXT: Rgb = [255, 243, 220];
export const DARK_TEXT: Rgb = [122, 10, 20];
