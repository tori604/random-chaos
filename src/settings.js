// 設定（localStorage に保存する。読めない・書けない環境でも動く）
// castMode：'preview'＝キーを押している間、範囲を表示し、離したときに発動 / 'instant'＝押した瞬間に発動
// rangeAlways：通常攻撃の射程の円を、常にうっすら表示する
const KEY='randomChaos.settings';
export const SET={castMode:'preview',rangeAlways:false};
try{
  const o=JSON.parse(localStorage.getItem(KEY)||'{}');
  if(o.castMode==='instant'||o.castMode==='preview')SET.castMode=o.castMode;
  if(typeof o.rangeAlways==='boolean')SET.rangeAlways=o.rangeAlways;
}catch(e){}
export function saveSettings(){try{localStorage.setItem(KEY,JSON.stringify(SET))}catch(e){}}
