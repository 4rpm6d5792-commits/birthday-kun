

(function(){
  'use strict';
  try {
  var section=document.getElementById('p02');
  if(!section) return;
  var inner=document.getElementById('p02-inner');
  var stage=section.querySelector('.p02-stage');
  var progress=null;
  var flash=document.getElementById('p02-flash');
  var chargeFill=document.getElementById('p02-charge-fill');
  var watermark=section.querySelector('.p02-watermark');
  var ticket=document.getElementById('p02-ticket');
  var hint=document.getElementById('p02-hint');
  var resetBtn=document.getElementById('p02-reset');
  var canvas=document.getElementById('p02-canvas');
  if(!ticket||!canvas) return;
  var reduce=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var ctx=canvas.getContext('2d');
  var W=0,H=0,DPR=1,parts=[],bursts=[],raf=null,running=false;
  var mouse={x:-9999,y:-9999};
  var palette=['#FF5C8A','#FF8FAB','#FFB3C6','#FFFFFF','#FFC2D1'];
  var popped=0;

  function sizeCanvas(){
    DPR=Math.min(window.devicePixelRatio||1,2);
    W=section.clientWidth||window.innerWidth;H=section.clientHeight||window.innerHeight;
    canvas.width=Math.max(1,Math.floor(W*DPR));canvas.height=Math.max(1,Math.floor(H*DPR));
    canvas.style.width=W+'px';canvas.style.height=H+'px';
    if(ctx)ctx.setTransform(DPR,0,0,DPR,0,0);
  }
  function makePart(burst,x,y){
    var a=Math.random()*Math.PI*2,sp=burst?(1+Math.random()*3.4):(0.12+Math.random()*0.35);
    return {x:x!==undefined?x:Math.random()*W, y:y!==undefined?y:Math.random()*H,
      r:burst?(1.5+Math.random()*2.5):(0.8+Math.random()*1.8),
      vx:Math.cos(a)*sp, vy:burst?Math.sin(a)*sp-0.5:(0.1+Math.random()*0.25),
      life:burst?1:0.4+Math.random()*0.5, decay:burst?0.012+Math.random()*0.012:0,
      c:palette[Math.floor(Math.random()*palette.length)], petal:Math.random()<0.4, rot:Math.random()*Math.PI};
  }
  function seed(){
    var n=window.innerWidth<768?90:170;
    parts=[];bursts=[];
    for(var i=0;i<n;i++) parts.push(makePart(false));
  }
  function burstAt(x,y,n,pop){
    for(var i=0;i<(n||40);i++) bursts.push(makePart(true,x,y));
    if(!pop)return;
    
    for(var k=0;k<6;k++){
      var a=Math.random()*Math.PI*2;
      bursts.push({x:x,y:y,r:3+Math.random()*3,vx:Math.cos(a)*(2+Math.random()*3),vy:Math.sin(a)*(2+Math.random()*3)-0.5,
        life:1,decay:0.02,c:palette[Math.floor(Math.random()*palette.length)],shard:true,rot:Math.random()*Math.PI});
    }
    bursts.push({x:x,y:y,ring:true,r:6,life:1,decay:0.035,vx:0,vy:0,rot:0,c:'#FF5C8A'});
    for(var j=0;j<parts.length;j++){
      var p=parts[j],dx=p.x-x,dy=p.y-y,d=Math.sqrt(dx*dx+dy*dy);
      if(d<140&&d>0){p.x+=dx/d*26;p.y+=dy/d*26;}
    }
  }
  function burstTicket(){
    var r=ticket.getBoundingClientRect(),cr=canvas.getBoundingClientRect();
    burstAt(r.left-cr.left+r.width/2,r.top-cr.top+r.height/2,60);
  }
  
  function confettiRain(){
    for(var i=0;i<80;i++){
      bursts.push({x:Math.random()*W,y:-10-Math.random()*60,
        r:1.5+Math.random()*2.5,vx:(Math.random()-0.5)*1.2,vy:1.2+Math.random()*2,
        life:1,decay:0.008+Math.random()*0.008,
        c:palette[Math.floor(Math.random()*palette.length)],
        petal:true,rot:Math.random()*Math.PI});
    }
  }
  
  function floatText(x,y,text){
    var s=document.createElement('span');
    s.className='p02-float';s.textContent=text;
    s.style.left=x+'px';s.style.top=y+'px';
    section.appendChild(s);
    setTimeout(function(){s.remove();},950);
  }
  function draw(){
    ctx.clearRect(0,0,W,H);
    var all=parts.concat(bursts);
    for(var i=0;i<all.length;i++){
      var p=all[i];
      if(p.decay){p.life-=p.decay;if(p.life<=0) continue;}
      var dx=p.x-mouse.x,dy=p.y-mouse.y,d=Math.sqrt(dx*dx+dy*dy);
      if(!p.ring&&d<120&&d>0){p.x+=dx/d*0.6;p.y+=dy/d*0.6;}
      ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,p.life));
      ctx.translate(p.x,p.y);
      if(p.ring){ctx.strokeStyle=p.c;ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.stroke();}
      else if(p.shard){ctx.rotate(p.rot);ctx.strokeStyle=p.c;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*1.2);ctx.stroke();}
      else{ctx.fillStyle=p.c;if(p.petal){ctx.rotate(p.rot);ctx.beginPath();ctx.ellipse(0,0,p.r*1.6,p.r,0,0,Math.PI*2);ctx.fill();}else{ctx.beginPath();ctx.arc(0,0,p.r,0,Math.PI*2);ctx.fill();}}
      ctx.restore();
    }
  }
  
  var surge=0;
  function tick(){
    raf=null;
    if(!running||(window.__isChapterActive&&!window.__isChapterActive('p02'))){stop();return;}
    for(var i=0;i<parts.length;i++){
      var p=parts[i];p.x+=p.vx;p.y-=(p.vy+surge);p.rot+=0.01;
      if(p.y<-4){p.y=H+4;p.x=Math.random()*W;}
      if(p.x<-4)p.x=W+4;if(p.x>W+4)p.x=-4;
    }
    if(surge>0.01)surge*=0.96;else surge=0;
    for(var j=bursts.length-1;j>=0;j--){
      var b=bursts[j];
      if(b.ring){b.r+=4;}
      
      else if(!b.trail){b.x+=b.vx;b.y+=b.vy;b.vy+=0.02;b.rot+=0.05;b.x+=Math.sin(Date.now()*0.003+b.rot)*0.8;b.vx*=0.95;}
      else{b.y-=0.3;}
      if(b.life<=0) bursts.splice(j,1);
    }
    draw();raf=requestAnimationFrame(tick);
  }
  function start(){if(running||reduce||!ctx)return;running=true;raf=requestAnimationFrame(tick);}
  function stop(){
    running=false;
    if(raf){cancelAnimationFrame(raf);raf=null;}
    bursts=[];
    if(window.__clearAndShrinkCanvas)window.__clearAndShrinkCanvas(canvas,ctx);
  }
  function syncCanvasTop(){ canvas.style.top = section.scrollTop + 'px'; }
  section.addEventListener('scroll', syncCanvasTop, {passive:true});
  
  var lastTrail=0;
  section.addEventListener('pointermove',function(e){
    if(!running)return;
    var r=canvas.getBoundingClientRect();mouse.x=e.clientX-r.left;mouse.y=e.clientY-r.top;
    if(reduce)return;
    var now=Date.now();
    if(now-lastTrail>40&&bursts.length<200){
      lastTrail=now;
      bursts.push({x:mouse.x,y:mouse.y,r:1.2+Math.random()*1.4,vx:0,vy:0,
        life:0.7,decay:0.02,c:palette[Math.floor(Math.random()*palette.length)],
        petal:Math.random()<0.5,rot:Math.random()*Math.PI,trail:true});
    }
  });
  section.addEventListener('pointerleave',function(){mouse.x=-9999;mouse.y=-9999;});

  var chars=section.querySelectorAll('.p02-title .ch');
  function lightChars(on){
    chars.forEach(function(c,i){
      setTimeout(function(){c.classList.toggle('lit',on);},on?i*90:0);
    });
  }
  var pulsed=false;
  function pulseStage(){
    if(reduce||!stage||pulsed)return;
    pulsed=true;
    setTimeout(function(){
      if(!window.__isChapterActive||!window.__isChapterActive('p02'))return;
      stage.classList.add('pulse');
      setTimeout(function(){stage.classList.remove('pulse');},1000);
    },900);
  }
  section.classList.add('is-in');

  var rotY=0,rotX=0,autoT=0,dragging=false,sx=0,sy=0,moved=0,downAt=0,velX=0,velY=0,inertia=false,flipDeg=0;
  function applyRot(){
    ticket.style.transform='rotateY('+flipDeg+'deg) rotateX('+rotX.toFixed(1)+'deg) rotateY('+rotY.toFixed(1)+'deg)';
    var gx=((rotY+18)/36*100).toFixed(1),gy=((rotX+18)/36*100).toFixed(1);
    ticket.style.setProperty('--glare-x',gx+'%');
    ticket.style.setProperty('--glare-y',gy+'%');
  }
  function autoRot(){
    if(reduce||dragging||!inertia)return;
    autoT+=0.016;
    if(inertia){
      rotY+=velX;rotX+=velY;
      rotX=Math.max(-18,Math.min(18,rotX));
      velX*=0.92;velY*=0.92;
      if(Math.abs(velX)<0.05&&Math.abs(velY)<0.05)inertia=false;
    }else{
      rotY=Math.sin(autoT*0.5)*14;rotX=Math.sin(autoT*0.33)*5;
    }
    applyRot();
  }
  var rotRAF=null;
  function rotLoop(){
    rotRAF=null;
    if(!window.__isChapterActive||!window.__isChapterActive('p02'))return;
    autoRot();
    if(inertia)rotRAF=requestAnimationFrame(rotLoop);
  }
  function startRot(){if(reduce||rotRAF||!inertia)return;rotRAF=requestAnimationFrame(rotLoop);}
  function stopRot(){if(rotRAF)cancelAnimationFrame(rotRAF);rotRAF=null;}

  var chargeStart=0,chargeRAF=null,lastTap=0;
  function stopCharge(){
    if(chargeRAF)cancelAnimationFrame(chargeRAF);chargeRAF=null;
    if(stage)stage.classList.remove('charging');
    if(chargeFill)chargeFill.style.width='0%';
  }
  function chargeLoop(){
    var c=Math.min(1,(Date.now()-chargeStart)/650);
    if(chargeFill)chargeFill.style.width=(c*100).toFixed(0)+'%';
    if(c>0.3&&stage)stage.classList.add('charging');
    if(c<1&&dragging&&moved<8)chargeRAF=requestAnimationFrame(chargeLoop);
  }
  ticket.addEventListener('contextmenu',function(e){e.preventDefault();});
  ticket.addEventListener('pointerdown',function(e){
    dragging=true;moved=0;downAt=Date.now();sx=e.clientX;sy=e.clientY;
    try{ticket.setPointerCapture(e.pointerId);}catch(err){}
    if(!reduce){chargeStart=Date.now();chargeRAF=requestAnimationFrame(chargeLoop);}
  });
  ticket.addEventListener('pointermove',function(e){
    if(!dragging)return;
    var dx=e.clientX-sx,dy=e.clientY-sy;moved=Math.max(moved,Math.abs(dx)+Math.abs(dy));
    if(moved>8)stopCharge();
    rotY+=dx*0.25;rotX-=dy*0.25;
    velX=dx*0.25;velY=-dy*0.25;
    rotX=Math.max(-18,Math.min(18,rotX));
    sx=e.clientX;sy=e.clientY;applyRot();
  });
  function endDrag(){
    if(!dragging)return;dragging=false;
    var hold=Date.now()-downAt;
    var charged=hold>=650&&moved<8;
    stopCharge();
    if(moved>=8){inertia=true;startRot();return;}
    inertia=false;
    var now=Date.now();
    if(now-lastTap<350){lastTap=0;confettiRain();return;}
    lastTap=now;
    if(charged){
      if(!section.classList.contains('lights-on'))toggleLights();
      burstTicket();
      if(flash){flash.style.opacity='0.35';setTimeout(function(){flash.style.opacity='0';},120);}
      if(hint)hint.innerHTML='光已集满，<b>场景示例</b> 去窗边';
      return;
    }
    // Single activation is handled by click, including keyboard and assistive input.
  }
  ticket.addEventListener('click',function(e){
    if(e.detail && (moved>=8 || Date.now()-downAt>=650 || lastTap===0))return;
    toggleLights();
  });
  ticket.addEventListener('pointerup',endDrag);
  ticket.addEventListener('pointercancel',function(){dragging=false;inertia=false;stopCharge();});
  ticket.addEventListener('keydown',function(e){
    if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleLights();}
    else if(e.key==='ArrowLeft'){e.preventDefault();inertia=false;rotY-=15;applyRot();}
    else if(e.key==='ArrowRight'){e.preventDefault();inertia=false;rotY+=15;applyRot();}
  });
  
  var soundOn=true;
  var soundBtn=document.getElementById('p02-sound');
  function clink(){
    if(!soundOn)return;
    try{
      var audioCtx=window.__getAudioContext?window.__getAudioContext():null;
      if(!audioCtx)return;
      var t=audioCtx.currentTime;
      var o=audioCtx.createOscillator(),g=audioCtx.createGain();
      o.type='sine';o.frequency.setValueAtTime(1800,t);
      o.frequency.exponentialRampToValueAtTime(900,t+0.12);
      g.gain.setValueAtTime(0.12,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.18);
      o.connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+0.2);
      var h=audioCtx.createOscillator(),hg=audioCtx.createGain();
      h.type='sine';h.frequency.setValueAtTime(110,t);
      hg.gain.setValueAtTime(0.0001,t);
      hg.gain.exponentialRampToValueAtTime(0.05,t+0.08);
      hg.gain.exponentialRampToValueAtTime(0.0001,t+0.9);
      h.connect(hg).connect(audioCtx.destination);h.start(t);h.stop(t+0.95);
    }catch(err){}
  }
  if(soundBtn){
    soundBtn.addEventListener('click',function(){
      soundOn=!soundOn;
      soundBtn.setAttribute('aria-pressed',soundOn?'true':'false');
      if(soundOn)clink();
    });
  }
  function toggleLights(){
    var on=!section.classList.contains('lights-on');
    clink();
    section.classList.toggle('lights-on',on);
    ticket.classList.toggle('flipped',on);
    
    inertia=false;rotX=rotY=0;flipDeg=on?180:0;applyRot();
    
    if(on){
      surge=2.4;
      if(flash){flash.style.opacity='0.5';setTimeout(function(){flash.style.opacity='0';},180);}
    }
    ticket.setAttribute('aria-pressed',on?'true':'false');
    hint.innerHTML=on?'票面亮了，<b>示例文字</b>':'轻触玻璃票，<b>章节示例</b>；按住让光充满票面，双击放彩带';
    lightChars(on);
    if(stage){stage.classList.remove('wobble');void stage.offsetWidth;stage.classList.add('wobble');}
    if(on)burstTicket();
  }

  
  var balloons=section.querySelectorAll('.p02-balloon');
  var dots=section.querySelectorAll('.p02-dots i');
  balloons.forEach(function(b,i){
    b.addEventListener('click',function(){
      if(b.classList.contains('popped')||b.classList.contains('squash'))return;
      
      b.classList.add('squash');
      setTimeout(function(){
      b.classList.remove('squash');
      b.classList.add('popped');
      if(dots[i])dots[i].classList.add('hit');
      var r=b.getBoundingClientRect(),cr=canvas.getBoundingClientRect(),sr=section.getBoundingClientRect();
      var cx=r.left-cr.left+r.width/2,cy=r.top-cr.top+r.height/2;
      burstAt(cx,cy,36,true);
      floatText(r.left-sr.left+r.width/2,r.top-sr.top+section.scrollTop+r.height/2-30,'+1');
      balloons.forEach(function(ob){ 
        if(!ob.classList.contains('popped')){
          ob.classList.remove('jump');void ob.offsetWidth;ob.classList.add('jump');
        }
      });
      popped++;
      if(popped>=balloons.length){
        section.classList.add('all-popped');
        resetBtn.classList.add('show');
        hint.innerHTML='3 个气球都戳爆了，<b>示例标题</b>';
      }
      },60);
    });
  });
  resetBtn.addEventListener('click',function(){
    balloons.forEach(function(b){b.classList.remove('popped');b.classList.remove('squash');});
    dots.forEach(function(d){d.classList.remove('hit');});
    popped=0;section.classList.remove('all-popped');resetBtn.classList.remove('show');
    hint.innerHTML='气球回来了，<b>示例文字</b>';
    var r=resetBtn.getBoundingClientRect(),cr=canvas.getBoundingClientRect();
    burstAt(r.left-cr.left+r.width/2,r.top-cr.top+r.height/2,30);
  });

  
  var swatches=section.querySelectorAll('.p02-swatch');
  swatches.forEach(function(s){
    s.addEventListener('click',function(){
      swatches.forEach(function(x){x.setAttribute('aria-pressed','false');});
      s.setAttribute('aria-pressed','true');
      section.style.setProperty('--accent',s.dataset.accent);
      section.style.setProperty('--accent-soft',s.dataset.soft);
      section.style.setProperty('--accent-light',s.dataset.light);
      palette=[s.dataset.accent,s.dataset.soft,s.dataset.light,'#FFFFFF','#FFC2D1'];
      var r=s.getBoundingClientRect(),cr=canvas.getBoundingClientRect();
      burstAt(r.left-cr.left+r.width/2,r.top-cr.top+r.height/2,24);
      if(flash){flash.style.opacity='0.3';setTimeout(function(){flash.style.opacity='0';},150);}
    });
  });

  
  section.addEventListener('pointerdown',function(e){
    if(e.target.closest('.p02-ticket,.p02-balloon,.p02-swatch,.p02-reset,button'))return;
    var r=canvas.getBoundingClientRect();
    burstAt(e.clientX-r.left,e.clientY-r.top,18);
  });

  if(window.__registerChapter){
    window.__registerChapter('p02',{
      enter:function(){
        section.classList.add('is-in');
        syncCanvasTop();
        sizeCanvas();
        if(!parts.length)seed();
        if(reduce){draw();}else{start();startRot();}
      },
      leave:function(){
        stop();stopRot();stopCharge();dragging=false;
      },
      resize:function(){sizeCanvas();if(reduce)draw();}
    });
  }
  } catch(e){}
})();
