// アイテムのアイコン（オリジナルの図形）。同じデータから、画面用のSVGとHUD用のCanvasを描く
// 座標は 32×32。[パス, 塗り] で、塗りは c=アイテムの色 / w=明るい部分 / k=暗い部分
const circle=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${r*2} 0a${r} ${r} 0 1 0 ${-r*2} 0Z`;

const SHAPES={
  dagger:[['M16 3L21 9L19 20H13L11 9Z','c'],['M16 5L17 19H15Z','w'],['M8 20H24V23H8Z','k'],['M14 23H18V29H14Z','c']],
  sword:[['M23 3H29V9L14 24L8 18Z','c'],['M27 5L12 20L11 19Z','w'],['M5 17L8 14L18 24L15 27Z','k'],['M8 21L11 24L6 29L3 26Z','c']],
  twin:[['M3 3H8L24 21L21 24L3 8Z','c'],['M29 3H24L8 21L11 24L29 8Z','c'],['M18 24L24 18L27 21L21 27Z','k'],['M14 24L8 18L5 21L11 27Z','k'],['M24 25L27 22L30 28Z','w'],['M8 25L5 22L2 28Z','w']],
  triple:[['M16 2L19 7V20H13V7Z','c'],['M5 7L8 5L12 20H8Z','c'],['M27 7L24 5L20 20H24Z','c'],['M7 20H25V23H7Z','k'],['M14 23H18V30H14Z','w']],
  axe:[['M13 3H17V30H13Z','k'],['M17 5C27 5 30 10 30 14C30 18 27 23 17 22Z','c'],['M13 8L6 13L13 18Z','c'],['M25 8C28 11 28 17 25 20C27 16 27 12 25 8Z','w']],
  hammer:[['M14 12H18V30H14Z','k'],['M5 4H27V15H5Z','c'],['M7 6H25V8H7Z','w']],
  pick:[['M14 8H18V30H14Z','k'],['M2 15C7 3 25 3 30 15L26 14C21 9 11 9 6 14Z','c'],['M13 6H19V12H13Z','w']],
  bow:[['M8 2C28 7 28 25 8 30V26C22 22 22 10 8 6Z','c'],['M8 4H10V28H8Z','w'],['M3 15H24V17H3Z','k'],['M23 12L30 16L23 20Z','w']],
  feather:[['M27 3C13 4 6 14 8 24L3 29L5 30L10 26C21 25 28 15 27 3Z','c'],['M26 5L9 25L8 24Z','k'],['M22 6C16 8 12 13 11 18C15 14 19 10 22 6Z','w']],
  staff:[['M14 12H18V30H14Z','k'],[circle(16,8,7),'c'],[circle(14,6,2),'w'],['M10 13H22V16H10Z','c']],
  wand:[['M4 26L21 9L24 12L7 29Z','k'],['M23 1L25 6L31 8L25 10L23 16L21 10L16 8L21 6Z','c'],[circle(23,8,2),'w']],
  book:[['M5 3H27V29H5Z','c'],['M9 6H24V26H9Z','k'],['M16 10L21 16L16 22L11 16Z','w'],['M5 3H8V29H5Z','w']],
  orb:[[circle(16,15,11),'c'],[circle(12,11,3.5),'w'],['M8 26H24L26 30H6Z','k']],
  gem:[['M9 5H23L29 13L16 29L3 13Z','c'],['M9 5L16 13L23 5Z','w'],['M3 13H29L16 16Z','k']],
  shard:[['M19 2L25 13L15 30L7 19Z','c'],['M19 2L17 15L7 19Z','w']],
  drop:[['M16 2C22 11 26 16 26 21A10 10 0 1 1 6 21C6 16 10 11 16 2Z','c'],[circle(12,20,3),'w']],
  shield:[['M16 2L29 7L27 20L16 30L5 20L3 7Z','c'],['M14 8H18V23H14Z','w'],['M9 12H23V16H9Z','w']],
  armor:[['M9 3L13 7H19L23 3L30 10L25 15V29H7V15L2 10Z','c'],['M11 12H21L16 21Z','k'],['M7 23H25V25H7Z','w']],
  cloak:[['M16 3C22 3 24 8 24 8L30 29L21 25L16 29L11 25L2 29L8 8C8 8 10 3 16 3Z','c'],[circle(16,8,3),'w'],['M15 11H17V25H15Z','k']],
  hood:[['M16 2C6 3 4 14 4 29H28C28 14 26 3 16 2Z','c'],[circle(16,17,7),'k'],[circle(13,16,1.5),'w'],[circle(19,16,1.5),'w']],
  belt:[['M2 11H30V21H2Z','c'],['M10 8H22V24H10Z','w'],['M13 11H19V21H13Z','k']],
  boot:[['M8 3H19V18L27 21C30 23 30 27 29 29H8Z','c'],['M8 3H19V7H8Z','w'],['M8 25H29V29H8Z','k']],
  hourglass:[['M6 2H26V6H6ZM6 26H26V30H6Z','c'],['M8 6H24L18 16L24 26H8L14 16Z','w'],['M11 24H21L16 18ZM12 9H20L16 14Z','c']],
  necklace:[['M5 3C5 15 11 19 16 19C21 19 27 15 27 3H24C24 12 20 16 16 16C12 16 8 12 8 3Z','w'],['M16 17L23 23L16 31L9 23Z','c'],[circle(16,23,2),'w']],
  hat:[['M18 2L24 22H8Z','c'],['M2 22H30L26 28H6Z','c'],['M9 19H23L24 22H8Z','w'],[circle(18,3,2.5),'w']],
  lantern:[['M11 3H21V6H11Z','k'],['M8 8H24L22 26H10Z','c'],[circle(16,17,4.5),'w'],['M8 6H24V9H8ZM9 25H23V29H9Z','k']],
  sun:[['M16 1L19 8H13ZM16 31L13 24H19ZM1 16L8 13V19ZM31 16L24 19V13ZM5 5L12 8L8 12ZM27 27L20 24L24 20ZM27 5L24 12L20 8ZM5 27L8 20L12 24Z','c'],[circle(16,16,8),'c'],[circle(16,16,4),'w']],
  censer:[['M5 17H27C27 24 22 28 16 28C10 28 5 24 5 17Z','c'],['M9 28H23V31H9Z','k'],['M4 14H28V17H4Z','w'],['M13 12C9 8 17 7 13 2C20 6 12 8 16 12ZM20 12C18 9 23 8 21 5C26 8 20 10 23 12Z','w']],
  heart:[['M16 29C3 20 2 12 6 7C10 3 15 5 16 10C17 5 22 3 26 7C30 12 29 20 16 29Z','c'],['M9 9C7 11 7 14 8 16C9 12 11 10 14 10C13 8 11 8 9 9Z','w']],
  gun:[['M3 10H25L30 13V16H3Z','c'],['M6 16H13L11 28H4Z','k'],['M14 16H30L16 23Z','w'],['M5 7H11V10H5Z','w']],
};

const ICON={
  dirk:['dagger','#cfd8e8'],shard:['shard','#fff1a8'],orb:['orb','#6fe0a0'],cloth:['armor','#c2a67a'],knife:['dagger','#ff9d6b'],ruby:['gem','#ff5a6e'],
  cloak:['cloak','#8a6fd6'],tome:['book','#5b8dff'],feather:['feather','#f3d27e'],rod:['staff','#b06bff'],pick:['pick','#d09a66'],wand:['wand','#d38bff'],
  greatsword:['sword','#dfe8ff'],charm:['necklace','#7fd8ff'],sapphire:['gem','#4f8dff'],tear:['drop','#6fd6ff'],
  recurve:['bow','#d9c08a'],chain:['armor','#aab6cf'],lantern:['lantern','#ffcf70'],executioner:['dagger','#e0525f'],oblivion:['orb','#a04a80'],codex:['book','#3fbfae'],
  vampdirk:['dagger','#c0304a'],wisp:['orb','#8ff0ff'],giantbelt:['belt','#d0704a'],warhammer:['hammer','#c9a24b'],deadwood:['staff','#a8845c'],zephyr:['dagger','#7dffd0'],
  hood:['hood','#6fb06f'],piercer:['sword','#9fe0a0'],chapter:['book','#7a6cff'],catalyst:['orb','#ff8fb0'],frostbuckler:['shield','#9fe8ff'],
  royal:['sword','#ffd54a'],bloodlord:['sword','#ff4f6a'],trinity:['triple','#ffe08a'],feast:['axe','#e0554a'],breaker:['pick','#ff8a3d'],cutblade:['sword','#e0525f'],sealstaff:['staff','#a04a80'],stormbow:['bow','#7fc4ff'],
  angel:['necklace','#fff1b8'],twinblade:['twin','#ff9ec7'],sagehat:['hat','#b06bff'],voidstaff:['staff','#7a4df5'],hellbook:['book','#ff6a2b'],hourglass:['hourglass','#f3d27e'],
  gunblade:['gun','#d0659a'],thornmail:['armor','#6fbf5a'],bulwark:['shield','#b7c3dc'],spiritcloak:['cloak','#5fe0b0'],sunmail:['sun','#ffb347'],censer:['censer','#ffc4de'],
  locket:['heart','#ffd54a'],starstaff:['staff','#7fe0ff'],manablade:['sword','#4f8dff'],eternal:['staff','#7dffb0'],frostheart:['heart','#9fe8ff'],
  boots:['boot','#c2a67a'],sageboots:['boot','#5b8dff'],swiftboots:['boot','#7dffd0'],mageboots:['boot','#b06bff'],berserkboots:['boot','#ff6b4a'],ironboots:['boot','#aab6cf'],steadyboots:['boot','#f3d27e'],
};

const fill=(role,color)=>role==='c'?color:role==='w'?'#f4f8ff':'#4a5478';

export const iconKey=id=>ICON[id]?.join(' ');
export function iconSVG(id){
  const [shape,color]=ICON[id];
  return `<svg class="ic" viewBox="0 0 32 32" aria-hidden="true">${SHAPES[shape].map(([d,r])=>`<path d="${d}" fill="${fill(r,color)}"/>`).join('')}</svg>`;
}
const paths=new Map();
export function drawItemIcon(g,id,x,y,size){
  const [shape,color]=ICON[id];
  g.save();g.translate(x,y);g.scale(size/32,size/32);
  for(const [d,r] of SHAPES[shape]){
    let p=paths.get(d);
    if(!p){p=new Path2D(d);paths.set(d,p)}
    g.fillStyle=fill(r,color);g.fill(p);
  }
  g.restore();
}
