(() => {
  // Port to the browser of the Python renderer's defining feature: every 3D-ish
  // surface is rasterized into colored, material-specific ASCII cells.
  const canvas = document.querySelector('#bouquet');
  const ctx = canvas.getContext('2d', { alpha: false });
  const pauseButton = document.querySelector('#pause');
  const restartButton = document.querySelector('#restart');
  const TAU = Math.PI * 2;
  const INTRO = 4;
  const LOOP = 11;
  const TOKENS = [
    [' ', ' ', ' '], ['~;', 'lily()', 'bloom{}lily()'], ['i;', 'ij', '01'],
    ['(;)', 'rose()', 'rose(){}'], [';,', 'leaf;', 'leaf()'],
    [':;', 'wrap=', 'paper[]='], ['=-', 'bow()', 'ribbon[]'],
    ['\\/', 'fly()', 'morpho{}'], ['o', 'o', '@'],
  ];
  const palette = {
    lily: [[255,242,248], [250,98,168], [214,14,100], [122,0,44], [190,216,84]],
    rose: [[244,150,150], [128,34,52], [250,230,188], [146,98,56]],
    leaf: [[104,166,74], [16,46,26]], paper: [[246,164,184], [150,62,92]],
    ribbon: [[255,236,226], [176,120,124]], butterfly: [[120,222,255], [26,120,246], [22,34,86]]
  };
  let cssW = 0, cssH = 0, cols = 0, rows = 0, cellW = 9.2, cellH = 11.5;
  let elapsed = 0, previous = 0, paused = false, frame = 0;

  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const smooth = (a, b, x) => { const q = clamp((x-a)/(b-a)); return q*q*(3-2*q); };
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const box = canvas.getBoundingClientRect(); cssW = box.width; cssH = box.height;
    canvas.width = Math.max(1, Math.floor(cssW*dpr)); canvas.height = Math.max(1, Math.floor(cssH*dpr));
    ctx.setTransform(dpr,0,0,dpr,0,0);
    // Match the original console-like renderer's fixed character grid.
    const scale = Math.max(.7, cssW / 620);
    cellW = 9.2 * scale;
    cellH = 11.5 * scale;
    cols = Math.ceil(cssW / cellW); rows = Math.ceil(cssH / cellH);
    ctx.font=`bold ${10*scale}px Consolas, "Courier New", monospace`;
  }
  new ResizeObserver(resize).observe(canvas); resize();

  function newGrid() {
    const n=cols*rows;
    return {depth:new Float32Array(n).fill(Infinity), rgb:new Float32Array(n*3), mat:new Uint8Array(n), hits:new Uint8Array(n)};
  }
  function setCell(g,c,r,z,mat,rgb) {
    c=Math.floor(c); r=Math.floor(r);
    if(c<0||c>=cols||r<0||r>=rows) return;
    const i=r*cols+c;
    if(z>g.depth[i]+.045) return;
    if(z<g.depth[i]-.045){g.depth[i]=z;g.mat[i]=mat;g.hits[i]=0;g.rgb[i*3]=0;g.rgb[i*3+1]=0;g.rgb[i*3+2]=0;}
    const k=i*3; g.rgb[k]+=rgb[0];g.rgb[k+1]+=rgb[1];g.rgb[k+2]+=rgb[2];g.hits[i]++;
    if(z<=g.depth[i]+.001) g.mat[i]=mat;
  }
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const norm=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n)};
  function project(p,cam) {
    const [x,y,z]=p, cy=Math.cos(cam.yaw), sy=Math.sin(cam.yaw), ct=Math.cos(cam.tilt), st=Math.sin(cam.tilt);
    const X=x*cy+z*sy, Z=-x*sy+z*cy;
    const Y=y*ct-Z*st, D=17-(y*st+Z*ct);
    const f=1080/6.7*cam.zoom;
    return [cols*.5+(X-cam.panX)*f/D, rows*.5-(Y-cam.panY)*f/D, D];
  }
  function rotateY(p,yaw){const c=Math.cos(yaw),s=Math.sin(yaw);return[p[0]*c+p[2]*s,p[1],-p[0]*s+p[2]*c]}
  function rotateX(p,a){const c=Math.cos(a),s=Math.sin(a);return[p[0],p[1]*c-p[2]*s,p[1]*s+p[2]*c]}
  function shade(base,nrm,p) {
    const n=norm(nrm), view=norm([-p[0],17-p[1],-p[2]]);
    const key=norm([-.5,.68,.54]), rim=norm([.8,.35,.1]);
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const diffuse=Math.max(0,(dot(n,key)+.35)/1.35), edge=Math.max(0,dot(n,rim))*.13;
    const l=.5+.5*diffuse+edge;
    return base.map(v=>clamp((v*l+Math.pow(Math.max(0,dot(n,norm([key[0]+view[0],key[1]+view[1],key[2]+view[2]]))),24)*30),0,255));
  }
  function surfPoint(center, tangent, bitangent, u, v) {
    return [center[0]+tangent[0]*u+bitangent[0]*v,center[1]+tangent[1]*u+bitangent[1]*v,center[2]+tangent[2]*u+bitangent[2]*v];
  }
  function petal(g,cam,center,angle,length,width,base,phase,open,mat=1) {
    const dir=[Math.cos(angle),Math.sin(angle),0], across=[-Math.sin(angle),Math.cos(angle),0];
    const steps=Math.max(10,Math.floor(length/(cellH*.55))), sides=11;
    for(let a=0;a<=steps;a++){
      const s=a/steps, bloom=clamp(open);
      const L=length*(.24+.76*bloom), W=width*(.42+.58*bloom)*(Math.sin(Math.PI*(.08+.84*s))**.55);
      for(let b=-sides;b<=sides;b++){
        const v=b/sides, u=s*L;
        const lift=.12*Math.sin(s*Math.PI)+.09*(1-v*v)*Math.sin(s*Math.PI);
        const p=surfPoint(center,dir,across,u,v*W);
        p[2]+=lift;
        const normal=norm([across[0]*v*.25,across[1]*v*.25,1]);
        let tint=base;
        const throat=(1-smooth(.06,.35,s))*Math.exp(-Math.pow(v*2.2,2));
        const vein=.85+.15*Math.cos(v*26+s*4+phase);
        tint=tint.map(x=>x*vein*(1-throat*.35));
        if(mat===1 && s>.18 && s<.67 && Math.sin(s*210+v*51+phase)> .975 && Math.abs(v)<.82) tint=[122,0,44];
        const q=project(p,cam); setCell(g,q[0],q[1],q[2],mat,shade(tint,normal,p));
      }
    }
  }
  function line(g,cam,a,b,mat,rgb,thick=1){
    const A=project(a,cam),B=project(b,cam),n=Math.max(1,Math.ceil(Math.hypot(B[0]-A[0],B[1]-A[1])*1.7));
    for(let i=0;i<=n;i++){const t=i/n;for(let d=0;d<thick;d++){setCell(g,A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t+d,A[2]+(B[2]-A[2])*t,mat,rgb)}}
  }
  function flower(g,cam,center,phase,open,zoomFactor=1){
    const r=.34*zoomFactor, len=1.22*r, wid=.33*r;
    for(let ring=0;ring<2;ring++)for(let k=0;k<6;k++){
      const a=TAU*k/6+ring*.52+phase*.025;
      const c=[center[0]+Math.cos(a)*.08*r,center[1]+Math.sin(a)*.08*r,center[2]+(ring?-.06:.025)];
      petal(g,cam,c,a,len*(ring?1:.78),wid,palette.lily[ring?0:1],phase+k,open,1);
    }
    // Six curved filaments and anthers, as in the source model.
    for(let k=0;k<7;k++){
      const a=TAU*k/6+.18, pistil=k===6, reach=r*(pistil?.52:.43), z=center[2]+.13;
      const base=[center[0],center[1],z], tip=[center[0]+Math.cos(a)*reach,center[1]+Math.sin(a)*reach,z+.04];
      line(g,cam,base,tip,2,[224,226,172],1);
      const q=project(tip,cam);setCell(g,q[0],q[1],q[2]-.01,2,pistil?[150,70,110]:[164,60,16]);
    }
    for(let k=0;k<18;k++){const a=k*2.4+phase, s=.42+(k%4)*.1, p=[center[0]+Math.cos(a)*len*s,center[1]+Math.sin(a)*len*s,center[2]+.1];const q=project(p,cam);setCell(g,q[0],q[1],q[2]-.02,8,[235,250,255]);}
  }
  function rose(g,cam,c,phase,cream=false){
    const col=cream?palette.rose[2]:palette.rose[0], size=.43;
    for(let layer=2;layer>=0;layer--){const count=7+layer*3,rad=size*(.18+layer*.21);for(let i=0;i<count;i++){const a=TAU*i/count+layer*.36+phase*.03;petal(g,cam,[c[0]+Math.cos(a)*rad*.4,c[1]+Math.sin(a)*rad*.4,c[2]+layer*.04],a,size*.42,rad*.23,col,phase+i,.98,3)}}
  }
  function makeScene(g,seconds){
    const phase=TAU*((seconds-INTRO)/LOOP%1), intro=clamp(seconds/INTRO), opening=smooth(.52,1,intro*1.3);
    const u=((seconds-INTRO)/LOOP%1+1)%1;
    const close=Math.max(smooth(.12,.19,u)*(1-smooth(.28,.35,u)),smooth(.72,.79,u)*(1-smooth(.88,.95,u)));
    const yaw=phase+.9*Math.sin(phase)+Math.PI/6;
    const cam={yaw,tilt:Math.PI/6,zoom:1+2.0*close,panX:0,panY:-1.05+3.72*close};
    const flowerCenters=[[-1.05,2.0,-.2],[0,3.1,.05],[1.0,2.0,-.35]];
    // Main cluster and stems, wrapping and ribbon, all sampled into character cells.
    const baseY=-1.35;
    flowerCenters.forEach((c,i)=>{
      const sway=Math.sin(seconds*.65+i*2)*.05, head=[c[0]+sway,c[1],c[2]];
      line(g,cam,[0,baseY,0],head,4,[45,95,55],1);
      flower(g,cam,head,phase+i*1.7,opening,i===1?1+1.45*close:1);
      if(i<2) rose(g,cam,[c[0]*.4,1.0,c[2]+.25],phase+i,false);
      for(let j=0;j<3;j++){
        const y=-.95+j*.52, side=(j%2?1:-1)*(.25+j*.05), leaf=[side,y,.05+j*.12];
        line(g,cam,[0,y-.18,0],leaf,4,[39,91,49],1);
        for(let t=0;t<7;t++){const p=[leaf[0]+side*t*.045,leaf[1]+t*.095,leaf[2]+.02];const q=project(p,cam);setCell(g,q[0],q[1],q[2],4,t%3?[80,131,64]:[25,62,37]);}
      }
    });
    // paper cone silhouette
    for(let y=0;y<38;y++){
      const v=y/37, half=(.80-.48*v), center=[0,-1.53-v*2.2,0];
      for(let x=-half;x<=half;x+=.035){const p=[x,center[1],.1],q=project(p,cam);setCell(g,q[0],q[1],q[2],5,v>.85?palette.paper[1]==='#963e5c'?[150,62,92]:[150,62,92]:[191,105,129]);}
    }
    const rimL=project([-.82,-1.55,.13],cam),rimR=project([.82,-1.55,.13],cam);
    line(g,cam,[-.82,-1.53,.14],[.82,-1.53,.14],6,[246,164,184],1);
    // butterfly flapping above/right of bouquet
    const bx=.72+.22*Math.sin(seconds*.8), by=2.65+.23*Math.cos(seconds*.9), flap=Math.sin(seconds*30);
    for(const side of [-1,1]){
      const a=side*(.35+flap*.35), wing=[bx+side*.12,by+.05, .28];
      const q=project(wing,cam);setCell(g,q[0],q[1],q[2],7,[26,120,246]);
      for(let t=0;t<8;t++){const p=project([wing[0]+side*.035*t,wing[1]+Math.sin(t*.5+a)*.035,wing[2]+.005],cam);setCell(g,p[0],p[1],p[2]-.01,7,[120,222,255]);}
    }
    const body=project([bx,by,.34],cam);setCell(g,body[0],body[1],body[2]-.02,7,[235,235,225]);
  }
  function render(){
    const g=newGrid();
    ctx.fillStyle='#050505';ctx.fillRect(0,0,cssW,cssH);
    makeScene(g,elapsed);
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
      const i=r*cols+c,h=g.hits[i];if(!h)continue;
      const m=g.mat[i], lum=(g.rgb[i*3]+g.rgb[i*3+1]+g.rgb[i*3+2])/(3*h), tier=lum>155?2:lum>57?1:0;
      const token=TOKENS[m][tier], idx=(c+5*r)%token.length, ch=token[idx];if(ch===' ')continue;
      const k=i*3, rr=Math.min(255,g.rgb[k]/h),gg=Math.min(255,g.rgb[k+1]/h),bb=Math.min(255,g.rgb[k+2]/h);
      ctx.fillStyle=`rgb(${rr|0},${gg|0},${bb|0})`;
      ctx.fillText(ch,c*cellW,r*cellH);
    }
    frame=requestAnimationFrame(render);
  }
  ctx.font='bold 10px Consolas, "Courier New", monospace';ctx.textBaseline='top';ctx.textAlign='left';
  pauseButton.addEventListener('click',()=>{paused=!paused;pauseButton.textContent=paused?'▶':'Ⅱ';pauseButton.setAttribute('aria-label',paused?'Reanudar animación':'Pausar animación')});
  restartButton.addEventListener('click',()=>{elapsed=0});
  function tick(now){if(!paused){if(previous)elapsed+=Math.min(.05,(now-previous)/1000);previous=now;}else previous=now;requestAnimationFrame(tick)}
  requestAnimationFrame(tick);requestAnimationFrame(render);
})();
