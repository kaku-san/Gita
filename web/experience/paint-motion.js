// Control points are in the original 1672 × 941 painting. The renderer samples
// a single continuous surface. No separate characters, alpha seams or holes.
const sin=Math.sin,cos=Math.cos,PI=Math.PI;
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
function weight(x,y,cx,cy,rx,ry,inner=.22) {
  const d=((x-cx)/rx)**2+((y-cy)/ry)**2;
  return d>=1?0:d<inner?1:ease((1-d)/(1-inner));
}

// Each control contributes two precomputed basis fields (x and y).
function deck(x,y){
  const crown=weight(x,y,585,166,216,211,.45);
  const arjun=weight(x,y,1365,190,281,287,.41);
  const gesture=weight(x,y,711,465,240,169,.32)*ease((917-x)/92);
  const palm=gesture*ease((x-488)/300);
  const breath=weight(x,y,509,430,214,288,.35);
  const scarf=weight(x,y,365,519,107,213);
  const chest=weight(x,y,1300,505,319,285,.37);
  const horizon=ease((y-140)/120)*(1-ease((y-350)/66));
  const back=(1-Math.max(arjun,crown,breath,chest,gesture))*horizon;
  const out=[
    [crown*(y-323),-crown*(x-548)],                               // Krishna turns
    [arjun*(y-359),-arjun*(x-1375)],                             // Arjun bows
    [palm*(y-557),-palm*Math.min(295,x-501)],                                // elbow
    [gesture*ease((x-668)/142)*(y-500),-gesture*ease((x-668)/142)*(x-668)],
    [breath*.35,breath],[chest*-.46,chest],
    [scarf,scarf*.4],[weight(x,y,565,56,102,95),0],
    [back*sin(x*.053+y*.029),back*cos(x*.054)],                 // standards
    [back*cos(x*.053+y*.029),-back*sin(x*.054)],
    [0,weight(x,y,894,596,195,80)*sin(x*.034)],                 // reins
    [ease((y-590)/201)*23+arjun*14+chest*12+breath*6+crown*6,0],
    [0,ease((y-590)/201)*12+arjun*9+chest*8+crown*4+breath*4],
    [weight(x,y,890,144,245,140),0]
  ];
  for(const cx of [875,972,1085]){
    const head=weight(x,y,cx,428,66,119,.31)*(1-palm);
    const flank=weight(x,y,cx-14,531,83,127)*(1-gesture);
    out.push([head,0],[0,head+flank*.41]);
  }
  return out;
}
function cosmos(x,y){
  const out=[];
  for(const [cx,cy,r] of [[1131,289,109],[403,316,109],[848,75,90]]){
    const w=weight(x,y,cx,cy,r,r,.05);
    out.push([(y-cy)*w,(cx-x)*w]);
  }
  out.push([0,weight(x,y,1145,213,553,413)],[weight(x,y,721,421,201,282),0],
    [weight(x,y,1464,434,191,302),0],[0,weight(x,y,1295,645,66,34)]);
  return out;
}
export function performance(t,voice,krishna,arjun,travel,dx,dy){
  const gesture=krishna*(.38+.36*sin(t*1.54)+.5*voice);
  const wave=t*3.8;
  const values=[
    .041*sin(t*1.21)+krishna*.038*voice,
    .035*sin(t*1.05+.85)-arjun*(.061+.028*voice),
    .024*sin(t*1.38)+.049*gesture,
    .021*cos(t*2.13)+.019*gesture,
    -4.6*sin(t*1.46)-krishna*voice*3,
    -6*sin(t*1.32+.76)-arjun*voice*3,
    6*sin(t*1.95)+2*sin(t*4.1),5*sin(t*2.44),
    3.6*sin(wave),3.6*cos(wave),3.4*sin(t*(2.9))+travel*3*sin(t*7),dx,dy,8*sin(t*.31)
  ];
  for(let i=0;i<3;i++){
    const phase=i*2.28;
    values.push(5*sin(t*1.73+phase)+2*cos(t*3.45+phase),
      6*sin(t*2.6+phase)+3*cos(t*1.55+phase)+travel*6*sin(t*6.6+phase));
  }
  return values;
}
export function astral(t){
  return [.46*sin(t*.53),-.51*sin(t*.43),.42*sin(t*.6),5*sin(t*1.35),
    11*sin(t*.86),-12*sin(t*.86),4*sin(4*t)];
}

// Build the mapping once. Every frame interpolate a sparse grid rather than
// evaluating all the muscle fields for each pixel on the main thread.
export function createSurface(image,kind,limit){
  const width=Math.min(limit,image.naturalWidth),height=Math.round(width*941/1672);
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  ctx.drawImage(image,0,0,width,height);
  const source=new Uint32Array(ctx.getImageData(0,0,width,height).data.buffer);
  const target=ctx.createImageData(width,height),dest=new Uint32Array(target.data.buffer);
  const cell=16,cols=Math.ceil(width/cell)+1,rows=Math.ceil(height/cell)+1;
  const basis=kind==='deck'?deck:cosmos;
  const nodes=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=i*cell*1672/width,y=j*cell*941/height;
    const edges=ease(Math.min(x,1672-x,y,941-y)/41);
    const fields=basis(x,y),weights=[];
    fields.forEach(([sx,sy],n)=>{
      if(sx||sy)weights.push(n,sx*width/1672*edges,sy*height/941*edges);
    });
    nodes.push(weights);
  }
  const xx=new Float32Array(nodes.length),yy=new Float32Array(nodes.length);
  function render(values){
    for(let i=0;i<nodes.length;i++){
      const w=nodes[i];let dx=0,dy=0;
      for(let k=0;k<w.length;k+=3){const f=values[w[k]];dx+=w[k+1]*f;dy+=w[k+2]*f;}
      xx[i]=-dx;yy[i]=-dy;
    }
    // Two 8-bit channels per operation. Bilinear filtering avoids shimmering
    // crowns and fine embroidery during slow gestures.
    const mask=0xff00ff;
    for(let y=0;y<height;y++){
      const row=(y>>4)*cols,k=(y&15)/cell;
      let x0=0,y0=0;
      for(let x=0,i=row;x<width;x+=cell,i++){
        const x1=xx[i+1]*(1-k)+xx[i+1+cols]*k,y1=yy[i+1]*(1-k)+yy[i+1+cols]*k;
        const end=Math.min(x+cell,width),start=y*width+x;
        if(Math.abs(x0)+Math.abs(y0)+Math.abs(x1)+Math.abs(y1)<.02){
          for(let j=start;j<start+end-x;j++)dest[j]=source[j];
        }else{
          const stepX=1+(x1-x0)/cell,stepY=(y1-y0)/cell;
          let u=x+x0,v=y+y0;
          for(let j=start;j<start+end-x;j++,u+=stepX,v+=stepY){
            const a=Math.min(width-2,Math.max(0,u|0)),b=Math.min(height-2,Math.max(0,v|0));
            const p=b*width+a,fx=Math.max(0,Math.min(256,(u-a)*256|0)),fy=Math.max(0,Math.min(256,(v-b)*256|0));
            const A=source[p],B=source[p+1],C=source[p+width],D=source[p+width+1];
            const ab=(((A&mask)*(256-fx)+(B&mask)*fx)>>>8)&mask;
            const cd=(((C&mask)*(256-fx)+(D&mask)*fx)>>>8)&mask;
            const g=((A&65280)*(256-fx)+(B&65280)*fx)*(256-fy)+((C&65280)*(256-fx)+(D&65280)*fx)*fy;
            dest[j]=0xff000000|((g>>>16)&65280)|((((ab*(256-fy)+cd*fy)>>>8))&mask);
          }
        }
        x0=x1;y0=y1;
      }
    }
    ctx.putImageData(target,0,0);
  }
  return {canvas,render};
}
