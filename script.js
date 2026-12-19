(() => {
  const canvas = document.querySelector('#bouquet');
  const ctx = canvas.getContext('2d');
  const pauseButton = document.querySelector('#pause');
  let width = 0, height = 0, elapsed = 0, paused = false, last = 0;
  const TAU = Math.PI * 2;
  const flowers = [
    {x:.31,y:.36,r:.105,type:'lily',color:'#fff0f5',phase:.2},
    {x:.51,y:.25,r:.115,type:'lily',color:'#fce8f2',phase:2.2},
    {x:.70,y:.36,r:.102,type:'lily',color:'#fff0f5',phase:4.1},
    {x:.40,y:.44,r:.077,type:'rose',color:'#f18da9',phase:1.1},
    {x:.61,y:.45,r:.082,type:'rose',color:'#f4b3a2',phase:3.4},
  ];
  const fit = () => {
    const rect = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width*dpr); canvas.height = Math.round(rect.height*dpr);
    width = rect.width; height = rect.height; ctx.setTransform(dpr,0,0,dpr,0,0);
  };
  addEventListener('resize', fit); fit();
  const color = (hex, a=1) => { const n=parseInt(hex.slice(1),16); return `rgba(${n>>16},${(n>>8)&255},${n&255},${a})`; };
  function petal(x,y,rx,ry,angle,fill,alpha=1){
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle); ctx.globalAlpha=alpha;
    const g=ctx.createRadialGradient(0,-ry*.22,1,0,0,ry*1.2); g.addColorStop(0,'#fff'); g.addColorStop(.28,fill); g.addColorStop(1,'#bb476f');
    ctx.fillStyle=g; ctx.beginPath(); ctx.moveTo(0,0); ctx.bezierCurveTo(-rx*.75,-ry*.25,-rx*.78,-ry*.95,0,-ry); ctx.bezierCurveTo(rx*.78,-ry*.95,rx*.75,-ry*.25,0,0); ctx.fill();
    ctx.strokeStyle='#fff8'; ctx.lineWidth=.7; ctx.beginPath();ctx.moveTo(0,-ry*.1);ctx.quadraticCurveTo(0,-ry*.55,0,-ry*.88);ctx.stroke();ctx.restore();
  }
  function bloom(f,t){
    const sway=Math.sin(t*.65+f.phase)*.045, x=(f.x+sway)*width, y=f.y*height, r=f.r*Math.min(width,height);
    const opening=Math.min(1,Math.max(.08,(t-1.1)/2.5));
    ctx.save(); ctx.translate(x,y); ctx.rotate(Math.sin(t*.4+f.phase)*.06);
    if(f.type==='rose'){
      for(let layer=2;layer>=0;layer--){let count=7+layer*3, rad=r*(.18+layer*.21);for(let i=0;i<count;i++){let a=TAU*i/count+layer*.35+t*.025;petal(Math.cos(a)*rad*.42,Math.sin(a)*rad*.42,rad*.55,rad*.85,a+Math.PI/2,f.color,opening)}}
      ctx.fillStyle='#9d4860';ctx.beginPath();ctx.arc(0,0,r*.17,0,TAU);ctx.fill();
    } else {
      for(let ring=0;ring<2;ring++)for(let i=0;i<6;i++){let a=TAU*i/6+ring*.48+t*.018;let len=r*(ring?1:.78);petal(Math.cos(a)*r*.1,Math.sin(a)*r*.1,len*.37,len*(ring?.94:.78),a-Math.PI/2,f.color,opening)}
      for(let i=0;i<6;i++){let a=TAU*i/6+t*.02;ctx.strokeStyle='#eee6a8';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(Math.cos(a)*r*.12,Math.sin(a)*r*.12,Math.cos(a)*r*.42,Math.sin(a)*r*.42);ctx.stroke();ctx.fillStyle='#b66a39';ctx.beginPath();ctx.ellipse(Math.cos(a)*r*.43,Math.sin(a)*r*.43,2,3,a,0,TAU);ctx.fill()}
      ctx.fillStyle='#d7d58a';ctx.beginPath();ctx.arc(0,0,3,0,TAU);ctx.fill();
    }
    // Rocío brillante sobre los pétalos.
    for(let i=0;i<4;i++){let a=i*2.4+f.phase;ctx.fillStyle='#fff9';ctx.shadowColor='#c5f7ff';ctx.shadowBlur=7;ctx.beginPath();ctx.arc(Math.cos(a)*r*.43,Math.sin(a)*r*.43,1.5,0,TAU);ctx.fill();ctx.shadowBlur=0}
    ctx.restore();
  }
  function leaf(x,y,scale,angle,t){ctx.save();ctx.translate(x*width,y*height);ctx.rotate(angle+Math.sin(t*.8+x*9)*.06);ctx.scale(scale,scale);let g=ctx.createLinearGradient(-18,0,18,0);g.addColorStop(0,'#183c2b');g.addColorStop(.5,'#6d9a61');g.addColorStop(1,'#23442c');ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-15,-18,-35,-47,-2,-59);ctx.bezierCurveTo(14,-43,16,-18,0,0);ctx.fill();ctx.strokeStyle='#b0c48a88';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(1,-28,-2,-56);ctx.stroke();ctx.restore()}
  function drawStems(t){
    const baseX=.5*width, baseY=.69*height;
    flowers.forEach((f,i)=>{let tx=f.x*width,ty=f.y*height;ctx.strokeStyle='#426447';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(baseX,baseY);ctx.quadraticCurveTo(baseX+(tx-baseX)*.45,baseY-80,tx,ty+10);ctx.stroke();
      leaf(.48+i*.015,.60-i*.035,.48,(-.8+i*.36),t);leaf(.53-i*.012,.55-i*.026,.4,(2.2-i*.4),t);});
    // Papel de envolver y cinta
    ctx.fillStyle='#5d243c';ctx.beginPath();ctx.moveTo(.34*width,.59*height);ctx.lineTo(.66*width,.59*height);ctx.lineTo(.56*width,.79*height);ctx.lineTo(.5*width,.83*height);ctx.lineTo(.44*width,.79*height);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#d68aa1';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(.35*width,.60*height);ctx.lineTo(.65*width,.60*height);ctx.lineTo(.56*width,.78*height);ctx.stroke();
    ctx.fillStyle='#e5aebc';ctx.beginPath();ctx.ellipse(.5*width,.67*height,.075*width,.018*height,0,0,TAU);ctx.fill();
    ctx.beginPath();ctx.moveTo(.5*width,.67*height);ctx.bezierCurveTo(.43*width,.63*height,.39*width,.68*height,.45*width,.70*height);ctx.bezierCurveTo(.48*width,.71*height,.49*width,.68*height,.5*width,.67*height);ctx.bezierCurveTo(.57*width,.63*height,.61*width,.68*height,.55*width,.70*height);ctx.bezierCurveTo(.52*width,.71*height,.51*width,.68*height,.5*width,.67*height);ctx.fill();
  }
  function butterfly(t){let x=(.53+Math.sin(t*.8)*.13)*width,y=(.30+Math.cos(t*.9)*.09)*height, flap=Math.sin(t*12)*.65;ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(t*.7)*.25);for(let side of [-1,1]){ctx.fillStyle='#3389ff';ctx.strokeStyle='#9fe9ff';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(side*8,-2,12,7,side*flap,0,TAU);ctx.ellipse(side*7,7,9,5,-side*flap,0,TAU);ctx.fill();ctx.stroke()}ctx.fillStyle='#e8edf0';ctx.fillRect(-1,-5,2,15);ctx.restore()}
  function asciiTexture(t){
    ctx.save();ctx.globalAlpha=.12;ctx.font='10px monospace';ctx.fillStyle='#ffc3d9';
    for(let i=0;i<40;i++){let f=flowers[i%flowers.length], x=f.x*width+(Math.sin(i*14+t*.7)*f.r*width),y=f.y*height+(Math.cos(i*9+t*.6)*f.r*height);ctx.fillText(['lily()','~;','ij','rose()','o'][i%5],x,y)}ctx.restore();
  }
  function render(now){requestAnimationFrame(render);if(!last)last=now;if(!paused)elapsed+=Math.min(.05,(now-last)/1000);last=now;ctx.clearRect(0,0,width,height);
    // aura suave y estrellitas
    let glow=ctx.createRadialGradient(width*.5,height*.46,4,width*.5,height*.46,width*.43);glow.addColorStop(0,'#d14f7b25');glow.addColorStop(1,'#d14f7b00');ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
    drawStems(elapsed);flowers.forEach(f=>bloom(f,elapsed));butterfly(elapsed);asciiTexture(elapsed);
    for(let i=0;i<26;i++){let x=(i*97.3%width),y=(i*179.7+elapsed*(8+i%5))%height;ctx.fillStyle=`rgba(255,220,235,${.15+.35*(.5+.5*Math.sin(elapsed*2+i))})`;ctx.fillRect(x,y,1.2,1.2)}
  }
  pauseButton.addEventListener('click',()=>{paused=!paused;pauseButton.textContent=paused?'▶':'Ⅱ';pauseButton.setAttribute('aria-label',paused?'Reanudar animación':'Pausar animación')});
  document.querySelector('#restart').addEventListener('click',()=>{elapsed=0;});
  requestAnimationFrame(render);
})();
