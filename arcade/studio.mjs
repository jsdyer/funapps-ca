// Studio is a drawing API. It knows nothing about scores, time steps, inputs,
// win conditions or which game is running. A stage belongs to one canvas.
import {drawCoast,drawLandmark} from './coast.mjs';

const pigments = {
  postcard: ['#183a48','#fff3cd','#c54430','#f4b441','#248983','#164d68'],
  pixel:    ['#160f33','#fff8de','#ff5159','#ffd54a','#09bdae','#33316e'],
  paper:    ['#213b50','#fff6dc','#dc6044','#ecae44','#419583','#20506a']
};
const surface=(width,height)=>{
  const el=document.createElement('canvas');
  el.width=Math.max(1,Math.round(width));
  el.height=Math.max(1,Math.round(height));
  return el;
};

// Reproducible flecks of printing ink or flecks in the paper stock. Stamp a
// small tile, never sample or rescan the player's canvas.
function stock(paper){
  const sheet=surface(160,160),c=sheet.getContext('2d');
  let seed=13;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let i=0;i<2700;i++){
    c.fillStyle=rnd()<.49?'#4a23181c':'#fffee639';
    c.fillRect(rnd()*160,rnd()*160,paper?rnd()*2+.45:1.1,rnd()+.5);
  }
  if(!paper){
    c.fillStyle='#471a1610';
    for(let y=0;y<160;y+=4)for(let x=y%8/2;x<160;x+=4)c.fillRect(x,y,1.25,1.25);
  }
  return sheet;
}

export function paintSky(c,w,h,weather,pixel){
  if(weather==='clear')return;
  const snow=weather==='snow';
  let seed=1955;
  const rnd=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296);
  const count=Math.min(190,Math.max(18,Math.round(w*h/(snow?3800:6500))));
  c.save();
  c.fillStyle=snow?'#fffdf6':'#fff1a7';
  for(let i=0;i<count;i++){
    const x=Math.floor(rnd()*w), y=Math.floor(rnd()*h*(snow?1:.37));
    const r=1+rnd()*(snow?1.55:1.2);
    c.globalAlpha=.44+rnd()*.53;
    if(!snow && i%6===0){
      c.fillRect(x-2*r,y-r*.5,4*r,r);
      c.fillRect(x-r*.5,y-2*r,r,4*r);
    }else if(pixel)c.fillRect(x,y,3,3);
    else{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
  }
  c.restore();
}

function tools(c,look,coast){
  const [ink,cream,red,gold,teal,navy]=pigments[look.style];
  const paper=look.style==='paper', pixel=look.style==='pixel';
  function print(fill,outline,width){
    if(fill){
      if(paper){
        c.save();
        // Offset the *shape*, not the whole frame. The dark folded edge sits
        // behind the stock. Fine details can use ordinary canvas commands.
        c.translate(1.7,3.1);
        c.fillStyle='rgba(26,20,38,.27)';
        c.fill(current);
        c.restore();
      }
      c.fillStyle=fill;c.fill(current);
      if(paper){
        c.strokeStyle='#fffae780';c.lineWidth=1.2;c.stroke(current);
      }
    }
    if(outline && width!==0){
      c.lineWidth=pixel?Math.max(2,width??2):width??1.4;
      c.strokeStyle=outline;c.stroke(current);
    }
  }
  let current;
  function path(points,closed){
    current=new Path2D();
    current.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++)current.lineTo(points[i][0],points[i][1]);
    if(closed)current.closePath();
  }
  return {
    ink,cream,red,gold,teal,navy,
    rect(x,y,w,h,fill,outline,width){
      current=new Path2D();current.rect(x,y,w,h);print(fill,outline,width);
    },
    oval(x,y,rx,ry,fill,outline,width){
      current=new Path2D();current.ellipse(x,y,Math.abs(rx),Math.abs(ry),0,0,2*Math.PI);
      print(fill,outline,width);
    },
    poly(points,fill,outline,width){path(points,true);print(fill,outline,width);},
    line(points,color,width=1.5){path(points,false);print(null,color,width);},
    coast,
    landmark(object,x,y,height){drawLandmark(c,x,y,height,look,object);}
  };
}

export function createStudio(){
  let coastCanvas,coastKey,pixels,paperTile,inkTile;
  return {
    draw(ctx,w,h,look,paint){
      if(!(w>0&&h>0))return;
      const pixel=look.style==='pixel';
      const scale=Math.min(.5,400/Math.max(w,h));
      const pw=Math.ceil(w*scale),ph=Math.ceil(h*scale);
      if(pixel&&(!pixels||pixels.width!==pw||pixels.height!==ph))pixels=surface(pw,ph);
      const c=pixel?pixels.getContext('2d'):ctx;
      const drawBackground=(place,x,y,width,height)=>{
        if(width<=0||height<=0)return;
        const key=[place,width,height,look.style,look.time,look.weather,pixel?scale:devicePixelRatio].join('/');
        if(coastKey!==key){
          const d=pixel?scale:Math.min(devicePixelRatio||1,2,2400/Math.max(width,height));
          const sheet=surface(width*d,height*d),b=sheet.getContext('2d');
          b.scale(sheet.width/width,sheet.height/height);
          drawCoast(b,width,height,look,place);
          paintSky(b,width,height,look.weather,pixel);
          coastCanvas=sheet;coastKey=key;
        }
        c.drawImage(coastCanvas,x,y,width,height);
      };
      c.save();
      try{
        if(pixel){
          c.setTransform(pw/w,0,0,ph/h,0,0);
          c.clearRect(0,0,w,h);
          c.imageSmoothingEnabled=false;
        }
        c.lineJoin=pixel?'miter':'round';
        paint(c,tools(c,look,drawBackground));
        if(!pixel){
          const tile=look.style==='paper'?(paperTile??=stock(true)):(inkTile??=stock(false));
          c.fillStyle=c.createPattern(tile,'repeat');
          c.fillRect(0,0,w,h);
        }
      }finally{c.restore();}
      if(pixel){
        ctx.save();ctx.imageSmoothingEnabled=false;
        ctx.drawImage(pixels,0,0,w,h);ctx.restore();
      }
    }
  };
}
