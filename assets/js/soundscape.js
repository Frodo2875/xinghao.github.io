// Coordinates follow the painted details in the 1672 x 941 watercolours.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const {sin, cos, PI} = Math;

  function paintScene(ctx, scene) {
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
    if (scene === "rally") {
      // The two panes to the left of the players. Keep moving light behind the frames.
      const panes = new Path2D("M1 284 L284 296 L284 418 L1 427Z M307 298 L445 304 L446 365 L401 414 L309 417Z");
      const leaf = new Path2D("M0 9 Q-3 2 -12 0 L-6 -2 L-7 -8 L-2 -5 L1 -13 L4 -6 L10 -8 L8 -2 L12 0 Q4 3 0 9");
      return t => {
        ctx.save();
        ctx.clip(panes);
        for (let i=0;i<4;i++) {
          const x=((t*(135+i*19)+137*i)%620)-75;
          const y=396-i*8-x*.022;
          light(x,y,29,.65,"255,115,65");
          light(x,y,7,.95);
          ctx.fillStyle="rgba(255,184,107,.52)";
          ctx.fillRect(x-42,y-1,42,2);
        }
        ctx.restore();
        for (let i=0;i<5;i++) {
          const u=(t/(9+i)+i*.382)%1;
          ctx.save();
          ctx.translate(66+i*73+sin(10*u+i)*37+u*35,114+u*304+sin(12*u)*10);
          ctx.rotate(sin(u*9+i)*.98+i);
          ctx.scale(.85,.64+.31*sin(t*2+i));
          ctx.fillStyle="rgba(255,147,47,"+(.92*sin(PI*u))+")";
          ctx.fill(leaf);
          ctx.restore();
        }
        for(const [x,y] of [[1113,65],[1590,116]]) {
          light(x,y,175,.17+.06*sin(1.35*t+x));
        }
        // Reflections, dust in the lamplight and a glint on the painted bounce.
        for(let i=0;i<44;i++) {
          const u=(i*.618+t*(.036+i%5*.006))%1;
          const x=(i*197)%1672+17*sin(i+t*.72);
          const y=920-u*804;
          if((x>442&&x<810 || x>980&&x<1360)&&y<440)continue;
          light(x,y,3+i%6,.82*sin(PI*u)**2);
        }
        const u=(t/3.5)%1;
        if(u<.43) {
          const p=u/.43;
          spark(950-183*p,712+149*p**3,6,sin(p*PI));
        }
        spark(768,862,10+10*Math.exp(-(((u-.43)*15)**2)),.55+.39*cos((u-.43)*PI*2));
        light(154,658,86,.17+.11*sin(1.3*t));
        for(const x of [325,460,895,1396]) light(x,842,56,.13+.09*sin(t*1.4+x));
      };
    }

    if (scene === "seedling") {
      const stars=[[97,58],[480,81],[411,30],[594,121],[621,221],[1567,102],[231,136],[281,163],[1379,182],[376,178],[103,249]];
      // A few wind-borne seeds drift on either side of the still figure.
      const fluff=new Path2D();
      for(let i=-6;i<=6;i++){
        fluff.moveTo(0,0);
        fluff.lineTo(20*sin(i*.22),-18*cos(i*.22));
      }
      fluff.moveTo(0,0);
      fluff.quadraticCurveTo(3,11,-3,26);
      return t=>{
        stars.forEach(([x,y],i)=>{
          const a=(.5+.5*sin(1.25*t+i*5.7))**3;
          light(x,y,i===1?99:35,a*.46);
          spark(x,y,i===1?29:11,a);
        });
        for(let i=0;i<44;i++) {
          const x=(i*247+15)%1672;
          if(x>648&&x<1160)continue;
          spark(x,15+(i*97)%265,2+i%5,(.5+.5*sin(i+t*(1+i%4*.37)))**3);
        }
        const pulse=.5+.5*sin(t*1.24);
        light(1032,466,79+45*pulse,.25+.35*pulse);
        light(710,468,102,.16+.14*sin(t*1.24-.8));
        spark(628,473,7,.48+.47*sin(2.4*t));
        for(const [x,y] of [[494,858],[626,870],[733,895],[1350,739],[1394,704]]) {
          light(x,y,44,.33+.31*sin(1.65*t+x));
        }
        for(let i=0;i<6;i++){
          const u=(i*.371+t/(14+i*1.6))%1;
          const x=(i%2?1422:89)+168*u+113*sin(i)+24*sin(10*u+i);
          const y=668-570*u+24*cos(i+u*11);
          ctx.save();
          ctx.translate(x,y);
          ctx.rotate(.46+.36*sin(t*.74+i));
          const size=.46+.12*(i%4);
          ctx.scale(size,size);
          ctx.globalAlpha=.84*sin(PI*u);
          ctx.strokeStyle="#ffecc2";
          ctx.lineWidth=1.45;
          ctx.stroke(fluff);
          light(0,0,22,.62);
          light(-3,26,5,.98);
          ctx.restore();
        }
      };
    }

    const night=scene==="starlight";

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
    return t => {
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
    const paint=paintScene(ctx,figure.dataset.scene);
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
      ctx.clearRect(0,0,canvas.width,canvas.height);
      paint(time);
    }
    function sync() {
      cancelAnimationFrame(frame);
      const active=!reduce.matches && !document.hidden && (!!zoom || (visible && img.complete && img.naturalWidth>0));
      canvas.hidden=!active;
      if(active) frame=requestAnimationFrame(draw);
    }
    reduce.addEventListener("change",sync);
    document.addEventListener("visibilitychange",sync);
    img.addEventListener("load",sync);
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(figure);
    img.addEventListener("article-preview", event=>{
      zoom=event.detail;
      if (zoom) {
        document.body.append(canvas);
        canvas.className="soundscape-zoom";
      } else {
        img.after(canvas);
        canvas.className="";
        canvas.removeAttribute("style");
      }
      sync();
    });
    sync();
  });
})();
