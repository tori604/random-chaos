// 「何が起きたか」の記録。音や画面の演出はここを読むだけで、ゲームの処理は音や描画に依存しない
// 読む側がいないとき（ボット同士の早回し）にたまり続けないよう、上限を付ける
import { S } from './state.js';
export const EV_MAX=300;
export function emit(k,o){if(S.ev.length<EV_MAX)S.ev.push({k,...o})}
