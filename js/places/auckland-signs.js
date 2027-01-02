// More shop signs for Auckland, so that the same board is rarely seen twice along a street. Each is written as in js/signs.js:
// [layout, texts, fonts, colours, years out in the weather 0-1, extras]. The shops are invented.
// After changing any words, cut the fonts again: tools/sign-fonts.py.
export const MORE = {
  long: [
    ['halves', ['老地方餃子館', 'OLD PLACE DUMPLINGS', '餃子  ·  鍋貼  ·  涼菜'], ['song', 'caps'], ['#f4efe2', '#8f1712', '#1f4a3a', '#f4efe2'], 0.3],
    ['plain', ['Tāwhiri Books & Maps', 'NEW  ·  USED  ·  RARE'], ['serif', 'thin'], ['#1f2f3c', '#e9dcb8', '#e9dcb8'], 0.1, { f: 0.5, edge: 1 }],
    ['mark', ['MAUNGAWHAU PHARMACY', '藥房  ·  PRESCRIPTIONS  ·  TRAVEL VACCINES'], ['soft', 'hei'], ['#f7f8f5', '#1f6a52', '#1f8a5f'], 0.1, { i: 'cross' }],
    ['over', ['阿婆茶餐廳', "GRANDMA LAM'S CANTONESE CAFE", 'MILK TEA  ·  CONGEE'], ['song', 'hei'], ['#1f6f63', '#ffe9b0', '#ffe9b0'], 0.35],
    ['wood', ['Kōwhai & Crumb', 'BAKERY'], ['fat', 'thin'], ['#d9c19a', '#3a2a1c', '#3a2a1c', '#cdb28a'], 0.1, { v: 1 }],
    ['busy', ['MUMBAI SPICE BAZAAR', 'RICE  ·  LENTILS  ·  SWEETS  ·  FRESH CURRY LEAVES  ·  INCENSE  ·  BANGLES', 'OPEN'], ['soft', 'soft'], ['#f2a51c', '#7a1f4a', '#7a1f4a', '#fff4d8'], 0.35],
    ['glow', ['明月 KTV', 'PRIVATE ROOMS  ·  OPEN LATE'], ['hei', 'caps'], ['#141022', '#ff6ad0', '#6ad8ff'], 0.05],
    ['plain', ['THE CAPTAIN FISHERY', 'FISH & CHIPS  ·  BURGERS  ·  EST. 1971'], ['tight', 'caps'], ['#f3f5f3', '#1b4f8a', '#c8342b'], 0.65, { f: 0.54 }],
    ['stack', ['LITTLE', 'HANOI', 'BÁNH MÌ PHỞ & GRILL', 'bún chả  ·  cà phê GRILL', 'bún bò  ·  cà phê'], ['deco', 'caps', 'pen'], ['#f6e7c4', '#1c5a48', '#c8402a'], 0.15],
    ['mark', ['Spoke & Sons', 'BICYCLES  ·  SINCE 1982'], ['west', 'type'], ['#233a2c', '#f0e4c4', '#e0a13a'], 0.3, { i: 'wheel' }],
    ['plain', ['moana hair', ''], ['thin'], ['#e9ded6', '#2c2a2a', '#2c2a2a'], 0, { f: 0.42, sp: 0.14 }],
    ['halves', ['석쇠구이', 'STONE & SMOKE', 'KOREAN CHARCOAL GRILL'], ['han', 'tight'], ['#1b1b1d', '#f3f0e6', '#c9862a', '#171717'], 0.1],
    ['brushed', ['渝味小面', 'CHONGQING NOODLE BAR'], ['brush', 'caps'], ['#e9e2d2', '#fff6e0', '#a5241c'], 0.2],
    ['plain', ['Dominion Fabrics & Curtains', 'UPHOLSTERY  ·  ALTERATIONS'], ['slab', 'thin'], ['#efe9dd', '#6a2438', '#6a2438'], 0.45, { f: 0.5 }],
    ['mark', ['Roma Pizza Kitchen', 'WOOD FIRED  ·  EAT IN OR TAKEAWAY'], ['fat', 'caps'], ['#20563a', '#fbf3df', '#e9b23a'], 0.25, { i: 'slice' }],
    ['plain', ['K ROAD GUITARS & KEYS', 'REPAIRS  ·  LESSONS  ·  HIRE'], ['pen', 'caps'], ['#26262a', '#f2c83a', '#f2f0e8'], 0.3, { f: 0.5 }],
    ['over', ['東海超市', 'EAST SEA SUPERMARKET', ''], ['hei', 'soft'], ['#c8201c', '#fff3c4', '#ffffff'], 0.3],
    ['wood', ['fern & flour', 'PASTA  ·  WINE  ·  SMALL PLATES'], ['script2', 'thin'], ['#4a3a2c', '#f2e4c8', '#f2e4c8', '#40322a'], 0.1],
  ],
  hang: [
    ['plain', ['珍珠奶茶', 'BUBBLE TEA'], ['hei', 'soft'], ['#f7e3d0', '#8a3f2a', '#8a3f2a'], 0.05, { f: 0.5 }],
    ['mark', ['Flat White', 'ALL DAY BRUNCH'], ['script', 'thin'], ['#2b2f33', '#f5f1e8', '#d9a860'], 0.05, { i: 'cup' }],
    ['stack', ['NAILS', '& BROWS', 'WALK IN'], ['deco', 'caps'], ['#f2d3dc', '#8a2f52', '#8a2f52'], 0.1, { at: 0.5 }],
    ['plain', ['書法 · 藝術', 'ART SUPPLIES & FRAMING'], ['song', 'thin'], ['#f5f2ea', '#26262a', '#b8321f'], 0.2, { f: 0.48 }],
    ['wood', ['Hunt & Gather', 'VINTAGE CLOTHING'], ['slab', 'type'], ['#7a5436', '#fbeed4', '#fbeed4', '#6e4a2e'], 0.2],
    ['plain', ['ROTI CANAI HOUSE', 'MALAYSIAN KITCHEN'], ['tight', 'caps'], ['#0f5f8a', '#ffe08a', '#ffffff'], 0.3, { f: 0.5 }],
    ['glow', ['RAMEN', '深夜食堂'], ['neon', 'hei'], ['#101418', '#ffb04a', '#ff6a5a'], 0.05],
    ['mark', ['GREEN DRAGON', 'FRUIT  ·  VEGE  ·  FLOWERS'], ['caps', 'caps'], ['#eef3e4', '#1f6a34', '#1f6a34'], 0.35, { i: 'leaf' }],
    ['plain', ['Gelato', 'made here'], ['fat', 'script2'], ['#bfe3df', '#c8406a', '#c8406a'], 0.05, { f: 0.56 }],
    ['stripes', ['CUTS'], ['tight'], ['#f2efe6', '#1f2f4a', '#1f2f4a', '#b3262a'], 0.15],
  ],
};
