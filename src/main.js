import { SET, saveSettings } from './settings.js';
import { AIM, SPELL_AIM } from './aim.js';
import { ctx, CW, CH } from './render/canvas.js';
import { S, TUNE, mouse } from './state.js';
import { BUSHES, canSee, bushAt } from './vision.js';
import { update, dealDamage ,mkMinion} from './combat.js';
import { SP, clickTarget, nearestEnemy } from './util.js';
import { AUGS, applyAug, rollAugs } from './augments.js';
import * as combat from './combat.js';
import * as mech from './mech.js';
import { draw, project, glInfo } from './render/scene.js';
import { chooseAug, startGame, endGame, initUI, randomizePick } from './ui.js';
import { initInput } from './input.js';
import { initShop, refreshShop } from './shop.js';
import * as store from './store.js';
import * as economy from './economy.js';
import { ITEMS, BUILDS } from './items.js';
import { useItem } from './itemEffects.js';
import { SPELLS } from './spells.js';
import { HEROES } from './heroes.js';
import * as sound from './sound.js';
import './style.css';

initUI();initInput();initShop();

let last=performance.now();
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;
  try{if(S.running&&!S.paused&&!S.augOpen&&!S.over)update(dt);if(S.running){sound.playEvents(S.ev.splice(0));draw();refreshShop()}else{ctx.fillStyle='#070b18';ctx.fillRect(0,0,CW,CH)}}catch(err){console.error(err)}
  requestAnimationFrame(loop)}
requestAnimationFrame(loop);
window.__game={sound,nearestEnemy,clickTarget,BUSHES,canSee,bushAt,mouse,mkMinion,BUILDS,ITEMS,store,TUNE,SET,saveSettings,AIM,SPELL_AIM,economy,AUGS,applyAug,rollAugs,glInfo,get units(){return S.units},get HER(){return S.HER},update,startGame,endGame,get player(){return S.player},chooseAug,project,SPELLS,randomizePick,dealDamage,combat,mech,HEROES,spOf:SP,S,TUNE,store,ITEMS,useItem,get state(){return{gameT:S.gameT,score:S.score,over:S.over,augOpen:S.augOpen}}};
