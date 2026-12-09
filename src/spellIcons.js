// サブスペルのアイコン（オリジナルの簡単な図形）。HUDと開始画面で使う
export function drawSpellIcon(g,id,x,y,r){
  g.save();g.translate(x,y);g.scale(r/10,r/10);
  g.lineCap='round';g.lineJoin='round';
  const poly=(color,pts)=>{g.fillStyle=color;g.beginPath();pts.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.closePath();g.fill()};
  const line=(color,w,pts)=>{g.strokeStyle=color;g.lineWidth=w;g.beginPath();pts.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.stroke()};
  if(id==='flash'){
    poly('#ffe98a',[[0,-10],[2.5,-2.5],[10,0],[2.5,2.5],[0,10],[-2.5,2.5],[-10,0],[-2.5,-2.5]]);
    poly('#ffffff',[[0,-4],[4,0],[0,4],[-4,0]]);
  }else if(id==='ghost'){
    line('#9fd8ff',2.2,[[-9,-5],[1,-5]]);line('#9fd8ff',2.2,[[-10,0],[-1,0]]);line('#9fd8ff',2.2,[[-8,5],[1,5]]);
    line('#ffffff',3,[[3,-7],[9,0],[3,7]]);
  }else if(id==='heal'){
    poly('#7dffb0',[[-3,-9],[3,-9],[3,-3],[9,-3],[9,3],[3,3],[3,9],[-3,9],[-3,3],[-9,3],[-9,-3],[-3,-3]]);
  }else if(id==='ignite'){
    g.fillStyle='#ff6a2b';g.beginPath();g.moveTo(1,-10);g.bezierCurveTo(2,-4,8,-2,7,3);g.bezierCurveTo(6,12,-8,12,-7,2);g.bezierCurveTo(-7,-1,-4,-2,-4,-5);g.bezierCurveTo(-1,-3,-1,-6,1,-10);g.fill();
    g.fillStyle='#ffd24a';g.beginPath();g.moveTo(0,-1);g.bezierCurveTo(5,4,3,8,0,8);g.bezierCurveTo(-4,8,-4,4,0,-1);g.fill();
  }else if(id==='snowball'){
    g.fillStyle='#f4fbff';g.beginPath();g.arc(2,0,7,0,7);g.fill();
    g.fillStyle='#b9d8f5';g.beginPath();g.arc(3.5,2,3.5,0,7);g.fill();
    line('#9fd8ff',1.8,[[-10,-4],[-6,-4]]);line('#9fd8ff',1.8,[[-10,3],[-7,3]]);
  }
  g.restore();
}
