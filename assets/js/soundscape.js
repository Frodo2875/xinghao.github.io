// Coordinates follow the painted staves in the two 1672 x 941 watercolours.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const {sin, cos, PI} = Math;

  function paintScene(ctx, night) {
    const ribbon = night
      ? "M132 225 C50 129 279 80 305 112 M572 277 C698 248 794 180 905 211 S1059 312 1175 280"
      : "M722 799 C853 736 853 697 715 671 M432 605 C262 548 75 605 123 455 M71 393 C-22 318 27 254 110 236 M24 152 C-36 63 260 -18 363 38";
    // Fade at the edges where the ribbon passes behind a painted card.
    const tracks = ribbon.split(/ (?=M)/).map(segment => {
      const path=document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d",segment);
      return {path, length:path.getTotalLength()};
    });
    const stars = night
      ? [[50,94],[158,43],[231,314],[70,328],[485,165],[606,315],[707,66],[799,22],[975,341],[1080,151],[1376,297],[1458,96],[1540,180],[1578,45]]
      : [[53,161],[262,25],[163,472],[303,607],[718,760],[839,752],[764,835],[796,117],[1101,202]];
    const light = (x,y,r,opacity,colour="255,200,107") => {
      const g = ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0, "rgba("+colour+","+opacity+")");
      g.addColorStop(1, "rgba("+colour+",0)");
      ctx.fillStyle=g;
      ctx.fillRect(x-r,y-r,r*2,r*2);
    };
    function spark(x,y,r,a) {
      light(x,y,3.2*r,.48*a);
      ctx.fillStyle = "rgba(255,246,207,"+a+")";
      ctx.beginPath();
      for (let i=0;i<8;i++) {
        const angle=i*PI/4, radius=i%2 ? .21*r : r;
        ctx.lineTo(x+radius*cos(angle),y+1.35*radius*sin(angle));
      }
      ctx.closePath();
      ctx.fill();
    }
    return t => {
      ctx.clearRect(0,0,1672,941);
      stars.forEach(([x,y],i)=>{
        const pulse=(.5+.5*sin(t*(1.2+i%4*.37)+i*4))**3;
        light(x,y,25+19*pulse,.28*pulse);
        spark(x,y,5+10*pulse,pulse);
      });
      // Small pinpoints move along the score with a soft wake.
      for(let i=0;i<36;i++) {
        const phase=(t*(.048+.009*(i%5))+i*.618)%1;
        const track=tracks[i%tracks.length];
        const p=track.path.getPointAtLength(track.length*phase);
        const y=p.y+sin(i*32+t*1.1)*(night?13:19);
        const a=(.5+.48*sin(i+t*2.3))*Math.min(1,phase*10,(1-phase)*10);
        light(p.x,y,10+10*a,.45*a);
        spark(p.x,y,2+4*a,a);
      }
      if (night) {
        light(361,188,204,.14+.09*sin(t*1.32));
        for(let i=0;i<68;i++) {
          const x=(i*349+85)%1650, y=(i*127+31)%(x>1110?115:385);
          const a=(.5+.5*sin(i*12+t*(.9+i%3*.6)))**4;
          spark(x,y,2+a*5,a*.9);
        }
        // One brief meteor at alternating positions, well above the figure.
        const flight=(t+1)%8;
        if(flight<1.45) {
          const u=flight/1.45, x=(Math.floor((t+1)/8)%2?1520:1080)-410*u, y=10+164*u;
          const g=ctx.createLinearGradient(x,y,x+163,y-65);
          g.addColorStop(0,"rgba(255,247,215,"+sin(u*PI)+")");
          g.addColorStop(1,"rgba(184,219,255,0)");
          ctx.fillStyle=g;
          ctx.beginPath(); ctx.moveTo(x-2,y-2); ctx.lineTo(x+163,y-65); ctx.lineTo(x+1,y+2); ctx.fill();
          spark(x,y,6,sin(PI*u));
        }
      } else {
        light(749,809,105,.18+.13*sin(2.1*t));
        // Rising steam and reflected sunset shimmer.
        for(let i=0;i<30;i++) {
          const u=(t*.23+i/30)%1;
          const x=349+u*17*sin(u*9-t*1.4)+u*9*sin(i*13+t);
          light(x,715-114*u,9+22*u,.13*sin(PI*u),"255,237,214");
        }
        for(let i=0;i<32;i++) {
          const x=804+42*sin(i*1.9)+5*sin(t+i), y=411+(i*47)%119;
          ctx.fillStyle="rgba(255,194,96,"+(.22+.21*sin(i+t*2.1))+")";
          ctx.fillRect(x,y,8+7*cos(t+i),2.6);
        }
      }
    };
  }

  document.querySelectorAll(".soundscape").forEach(figure=>{
    const img=figure.querySelector("img");
    const canvas=figure.querySelector("canvas");
    const ctx=canvas.getContext("2d");
    if (!ctx) return;
    const paint=paintScene(ctx,figure.dataset.scene==="starlight");
    canvas.width=1672;
    canvas.height=941;
    let visible=false, zoom=null, frame=0, last=0, time=0;
    function draw(now) {
      frame=requestAnimationFrame(draw);
      if (zoom) {
        const box=zoom.getBoundingClientRect();
        canvas.style.transform="translate("+box.left+"px,"+box.top+"px)";
        canvas.style.width=box.width+"px";
        canvas.style.height=box.height+"px";
      }
      if(now-last<32) return;
      time+=Math.min(65,now-last)/1000;
      last=now;
      paint(time);
    }
    function sync() {
      cancelAnimationFrame(frame);
      const active=!reduce.matches && !document.hidden && (visible || !!zoom) && img.complete && img.naturalWidth>0;
      canvas.hidden=!active;
      if(active) frame=requestAnimationFrame(draw);
    }
    reduce.addEventListener("change",sync);
    document.addEventListener("visibilitychange",sync);
    img.addEventListener("load",sync);
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(figure);
    img.addEventListener("medium-zoom:opened",()=>{
      zoom=document.querySelector("body > .medium-zoom-image--opened");
      if(!zoom) return;
      document.body.append(canvas);
      canvas.className="soundscape-zoom";
      sync();
    });
    img.addEventListener("medium-zoom:close",()=>{
      zoom=null;
      img.after(canvas);
      canvas.className="";
      canvas.removeAttribute("style");
      sync();
    });
    sync();
  });
})();
