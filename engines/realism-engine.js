(function(root){
"use strict";
var PALETTES={
 starter:{hull:"#344e61",metal:"#b9c9d2",trim:"#d7e3e8"},
 copper:{hull:"#7d422b",metal:"#e5a56a",trim:"#f4c38a"},
 arctic:{hull:"#7397a8",metal:"#e0f4ff",trim:"#a8d7e8"},
 emerald:{hull:"#17634f",metal:"#86d9ad",trim:"#c1f3d4"},
 crimson:{hull:"#742b3c",metal:"#f18d9c",trim:"#ffc0c8"},
 royal:{hull:"#75602e",metal:"#f0d48b",trim:"#fff0bd"},
 abyss:{hull:"#202f5b",metal:"#829ce8",trim:"#b5c8ff"},
 phantom:{hull:"#465462",metal:"#d3e2e8",trim:"#effaff"},
 solar:{hull:"#8c5a1b",metal:"#ffdc91",trim:"#fff0bd"},
 legend:{hull:"#38275f",metal:"#d2a4ff",trim:"#f0d7ff"}
};
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function rng(seed){var x=(seed>>>0)||0x9e3779b9;return function(){x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
function quality(input){var core=root.UMRenderCore;return core?core.qualityFor(input):{pixelRatio:1,maxParticles:96,reducedMotion:false,tier:"fallback"};}
function gradient(ctx,x0,y0,x1,y1,stops){var g=ctx.createLinearGradient(x0,y0,x1,y1);stops.forEach(function(s){g.addColorStop(s[0],s[1]);});return g;}
function drawCrystal(ctx,x,y,r,seed,time){
 if(!ctx)return; r=Math.max(2,+r||20);var random=rng(seed||1),sides=6,pts=[];
 for(var i=0;i<sides;i++){var a=-Math.PI/2+i*Math.PI*2/sides;var rr=r*(.78+random()*.22);pts.push([x+Math.cos(a)*rr,y+Math.sin(a)*rr]);}
 ctx.save();ctx.translate(0,Math.sin((time||0)/900+(seed||0))*.7);ctx.shadowColor="#75e8ff";ctx.shadowBlur=r*.45;
 var base=gradient(ctx,x-r,y-r,x+r,y+r,[[0,"#eaffff"],[.28,"#75d9f5"],[.62,"#5276c8"],[1,"#192d66"]]);
 ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);pts.slice(1).forEach(function(p){ctx.lineTo(p[0],p[1]);});ctx.closePath();ctx.fillStyle=base;ctx.fill();ctx.shadowBlur=0;
 for(var j=0;j<sides;j++){var p=pts[j],q=pts[(j+1)%sides];ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.closePath();ctx.fillStyle=j%2?"rgba(255,255,255,.16)":"rgba(115,236,255,.28)";ctx.fill();}
 ctx.strokeStyle="rgba(235,255,255,.82)";ctx.lineWidth=Math.max(1,r*.035);ctx.stroke();ctx.restore();
}
function drawGrass(ctx,x,y,w,h,seed,time){
 if(!ctx)return;var random=rng(seed||17),count=Math.max(5,Math.round(w/4));
 ctx.save();ctx.lineCap="round";
 for(var i=0;i<count;i++){var bx=x+random()*w,ht=h*(.28+random()*.72),lean=(random()-.5)*ht*.55+Math.sin((time||0)/650+bx*.08)*ht*.08;
 var gr=gradient(ctx,bx,y,bx+lean,y-ht,[[0,"#174d2e"],[.55,"#43a85a"],[1,"#b5ef7c"]]);
 ctx.beginPath();ctx.moveTo(bx,y);ctx.quadraticCurveTo(bx+lean*.2,y-ht*.6,bx+lean,y-ht);ctx.strokeStyle=gr;ctx.lineWidth=.8+random()*1.7;ctx.stroke();
 }
 ctx.restore();
}
function drawShip(ctx,x,y,w,h,skin,phase){
 if(!ctx)return;var p=PALETTES[skin]||PALETTES.starter,scale=Math.max(.1,Math.min(w/180,h/110));
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);var t=phase||0;
 ctx.fillStyle="rgba(0,0,0,.32)";ctx.beginPath();ctx.ellipse(0,34,80,13,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle="rgba(70,170,215,.26)";ctx.beginPath();ctx.moveTo(-92,32);ctx.quadraticCurveTo(-40,48,18,37);ctx.quadraticCurveTo(70,30,100,36);ctx.quadraticCurveTo(35,58,-70,48);ctx.closePath();ctx.fill();
 var hull=gradient(ctx,0,-12,0,40,[[0,p.metal],[.2,p.hull],[.72,"#142333"],[1,"#050d18"]]);
 ctx.shadowColor=p.metal;ctx.shadowBlur=9;ctx.fillStyle=hull;ctx.beginPath();ctx.moveTo(-88,0);ctx.lineTo(-69,-20);ctx.lineTo(59,-20);ctx.lineTo(91,-4);ctx.lineTo(71,23);ctx.lineTo(-61,23);ctx.closePath();ctx.fill();ctx.shadowBlur=0;
 ctx.strokeStyle=p.trim;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-77,5);ctx.quadraticCurveTo(0,15,80,3);ctx.stroke();
 ctx.fillStyle=gradient(ctx,-20,-42,15,-18,[[0,"#f1f5f8"],[.45,p.metal],[1,"#5b7182"]]);ctx.fillRect(-28,-34,56,17);ctx.fillRect(-8,-44,17,11);
 ctx.fillStyle="#101d2a";for(var i=0;i<5;i++){ctx.beginPath();ctx.arc(-48+i*23,8,2.1,0,Math.PI*2);ctx.fill();}
 ctx.fillStyle=p.trim;ctx.fillRect(0,-52,2,20);ctx.beginPath();ctx.moveTo(2,-50);ctx.lineTo(25,-42);ctx.lineTo(2,-35);ctx.closePath();ctx.fill();
 ctx.globalAlpha=.6;ctx.strokeStyle="#d6f8ff";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-65,30+Math.sin(t/350)*2);ctx.quadraticCurveTo(0,39,66,29);ctx.stroke();ctx.restore();
}
function drawMatch(ctx,x,y,length,angle,burning,phase){
 if(!ctx)return;ctx.save();ctx.translate(x,y);ctx.rotate(angle||0);var wood=gradient(ctx,0,-2,0,2,[[0,"#f6d79a"],[.48,"#b77a3b"],[1,"#75431e"]]);
 ctx.lineCap="round";ctx.lineWidth=Math.max(2,length*.055);ctx.strokeStyle=wood;ctx.beginPath();ctx.moveTo(-length/2,0);ctx.lineTo(length/2,0);ctx.stroke();
 ctx.fillStyle="#8f2824";ctx.beginPath();ctx.ellipse(length/2,0,length*.075,length*.055,0,0,Math.PI*2);ctx.fill();
 if(burning){var f=1+Math.sin((phase||0)/70)*.13;ctx.shadowColor="#ff8b22";ctx.shadowBlur=length*.3;var flame=gradient(ctx,length/2,-length*.38,length/2,length*.08,[[0,"#fff9c8"],[.32,"#ffd34f"],[.72,"#ff6a1e"],[1,"rgba(230,40,12,0)"]]);ctx.fillStyle=flame;ctx.beginPath();ctx.moveTo(length/2-length*.09,0);ctx.quadraticCurveTo(length/2-length*.16,-length*.18,length/2,-length*.42*f);ctx.quadraticCurveTo(length/2+length*.18,-length*.17,length/2+length*.09,0);ctx.closePath();ctx.fill();}
 ctx.restore();
}
function drawVictory(ctx,x,y,scale,defeat,time){
 if(!ctx)return;scale=scale||1;ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);var glow=defeat?"#ff5e76":"#ffc84d";
 ctx.shadowColor=glow;ctx.shadowBlur=18;ctx.fillStyle=gradient(ctx,-48,-40,48,45,[[0,"#ffb3c8"],[.5,"#f16b94"],[1,"#713b91"]]);
 ctx.beginPath();ctx.moveTo(-38,-6);ctx.bezierCurveTo(-48,-35,-18,-48,-2,-29);ctx.bezierCurveTo(17,-49,48,-31,38,-5);ctx.bezierCurveTo(34,22,18,36,0,38);ctx.bezierCurveTo(-20,34,-36,20,-38,-6);ctx.fill();ctx.shadowBlur=0;
 ctx.strokeStyle="#ffe0ec";ctx.lineWidth=3;for(var i=0;i<7;i++){ctx.beginPath();ctx.arc(-26+(i%4)*17,-19+Math.floor(i/4)*24,8,Math.PI*.15,Math.PI*1.65);ctx.stroke();}
 ctx.fillStyle="#f1b6a1";ctx.beginPath();ctx.ellipse(-54,24,17,10,-.3,0,Math.PI*2);ctx.ellipse(54,24,17,10,.3,0,Math.PI*2);ctx.fill();
 var gold=gradient(ctx,40,-30,68,34,[[0,"#fff1a6"],[.35,"#f4b52f"],[.7,"#a96716"],[1,"#ffdc76"]]);
 ctx.fillStyle=gold;ctx.beginPath();ctx.moveTo(43,-25);ctx.lineTo(88,-25);ctx.lineTo(82,9);ctx.quadraticCurveTo(65,28,49,9);ctx.closePath();ctx.fill();
 ctx.strokeStyle="#f4c34d";ctx.lineWidth=7;ctx.beginPath();ctx.arc(43,-7,14,-Math.PI/2,Math.PI/2);ctx.stroke();ctx.beginPath();ctx.arc(87,-7,14,Math.PI/2,-Math.PI/2);ctx.stroke();
 ctx.fillStyle="#fff0a8";ctx.fillRect(62,11,8,20);ctx.fillRect(49,29,34,7);
 if(!defeat){ctx.globalAlpha=.75;for(var k=0;k<8;k++){var a=(time||0)/500+k*Math.PI/4;ctx.fillStyle=k%2?"#7ce7ff":"#ffe17b";ctx.beginPath();ctx.arc(Math.cos(a)*76,Math.sin(a)*54,3,0,Math.PI*2);ctx.fill();}}
 ctx.restore();
}
function createFire(canvas,options){
 options=options||{};var engine=root.UMAnimationEngine;if(!engine)throw new Error("UMAnimationEngine is required");
 var random=rng(options.seed||41),particles=[],life=Math.max(350,+options.duration||2200),started=0,intensity=clamp(+options.intensity||1,.25,3),renderer;
 renderer=engine.createCanvas(canvas,function(ctx,frame){
 if(!started)started=frame.time;
 var w=frame.width,h=frame.height,limit=Math.min(frame.quality.maxParticles||80,Math.round(70*intensity));
 if(!frame.quality.reducedMotion){for(var n=0;n<Math.ceil(3*intensity);n++)particles.push({x:w*(.35+random()*.3),y:h*.8,vx:(random()-.5)*.8,vy:-(1+random()*2.2),r:2+random()*5,life:1,smoke:random()<.18});}
 ctx.clearRect(0,0,w,h);ctx.save();ctx.globalCompositeOperation="lighter";
 for(var i=particles.length-1;i>=0;i--){var p=particles[i];p.x+=p.vx*frame.delta/16.67;p.y+=p.vy*frame.delta/16.67;p.life-=frame.delta/(p.smoke?life*1.2:life*.72);
 if(p.life<=0||p.y< -10){particles.splice(i,1);continue;}
 var rad=p.r*p.life*(p.smoke?2:1.35),g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,rad);
 if(p.smoke){g.addColorStop(0,"rgba(90,100,115,"+(p.life*.18)+")");g.addColorStop(1,"rgba(40,48,60,0)");}
 else{g.addColorStop(0,"rgba(255,250,195,"+p.life+")");g.addColorStop(.38,"rgba(255,166,35,"+(p.life*.92)+")");g.addColorStop(1,"rgba(230,36,8,0)");}
 ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,rad,0,Math.PI*2);ctx.fill();
 }
 ctx.restore();if(particles.length>limit)particles.splice(0,particles.length-limit);
 if(frame.time-started>=life&&particles.length===0)return false;
 },{onError:options.onError});
 var dispose=renderer.dispose,timer=root.setTimeout(function(){renderer.dispose();},life+1100);renderer.dispose=function(){root.clearTimeout(timer);particles.length=0;dispose.call(renderer);if(canvas&&canvas.parentNode)canvas.parentNode.removeChild(canvas);};return renderer;
}
function mountWelcomeScene(node){
 if(!node||!node.querySelector)return null;
 var svg=node.querySelector(".sp-art"),flight=node.querySelector(".sp-sleigh-flight");
 if(!svg||!flight)return null;
 var q=quality({width:3840,height:2160,dpr:root.devicePixelRatio||1});
 node.classList.add("um-realism-welcome");
 node.setAttribute("data-realism-engine","UMRealismEngine");
 node.setAttribute("data-render-tier",q.tier||"vector");
 svg.setAttribute("shape-rendering","geometricPrecision");
 svg.setAttribute("text-rendering","geometricPrecision");
 svg.setAttribute("preserveAspectRatio","xMidYMid slice");
 svg.style.transform="translateZ(0)";
 flight.setAttribute("data-scene-motion","sleigh-reindeer");
 return {tier:q.tier||"vector",target:"4k-vector",resolutionIndependent:true};
}

function mountWinterMenu(){
 var doc=root.document;if(!doc||!doc.body)return null;
 doc.body.classList.add("um-winter-theme");
 var canvas=doc.getElementById("umWinterMenuFx");
 if(!canvas){canvas=doc.createElement("canvas");canvas.id="umWinterMenuFx";canvas.setAttribute("aria-hidden","true");canvas.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0";doc.body.insertBefore(canvas,doc.body.firstChild);}
 var ctx=canvas.getContext&&canvas.getContext("2d");if(!ctx)return null;
 var dpr=Math.min(2,Math.max(1,root.devicePixelRatio||1)),w=0,h=0,flakes=[],sparkles=[],last=0,stopped=false,raf=0;
 function resize(){w=root.innerWidth||doc.documentElement.clientWidth||800;h=root.innerHeight||doc.documentElement.clientHeight||600;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);var n=Math.min(150,Math.max(45,Math.round(w*h/11500)));flakes=[];sparkles=[];for(var i=0;i<n;i++)flakes.push({x:Math.random()*w,y:Math.random()*h,r:1+Math.random()*3.2,v:.35+Math.random()*1.25,drift:(Math.random()-.5)*.55,a:.25+Math.random()*.62});for(var j=0;j<Math.min(34,Math.round(w/35));j++)sparkles.push({x:Math.random()*w,y:Math.random()*h,r:1+Math.random()*2.2,p:Math.random()*6.28});}
 function cleanup(){stopped=true;if(root.removeEventListener)root.removeEventListener("resize",resize);if(canvas.parentNode)canvas.parentNode.removeChild(canvas);if(doc.body)doc.body.classList.remove("um-winter-theme");}
 function frame(t){if(stopped)return;if(!doc.body||!doc.body.classList.contains("um-winter-theme")||doc.body.getAttribute("data-game")!=="menu"){cleanup();return;}
 if(t-last>32){last=t;ctx.clearRect(0,0,w,h);for(var i=0;i<flakes.length;i++){var f=flakes[i];f.y+=f.v;f.x+=f.drift+Math.sin(t/1800+i)*.22;if(f.y>h+8){f.y=-8;f.x=Math.random()*w;}if(f.x>w+8)f.x=-8;if(f.x< -8)f.x=w+8;ctx.beginPath();ctx.fillStyle="rgba(232,246,255,"+f.a+")";ctx.shadowColor="#bfeaff";ctx.shadowBlur=f.r*3;ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill();}
 ctx.shadowBlur=0;ctx.globalCompositeOperation="lighter";for(var j=0;j<sparkles.length;j++){var p=sparkles[j],a=.18+.48*(.5+.5*Math.sin(t/550+p.p));ctx.beginPath();ctx.fillStyle="rgba(255,218,139,"+a+")";ctx.shadowColor="#ffd477";ctx.shadowBlur=9;ctx.arc(p.x,p.y,p.r*(.75+.3*Math.sin(t/400+p.p)),0,Math.PI*2);ctx.fill();}ctx.globalCompositeOperation="source-over";ctx.shadowBlur=0;}
 raf=root.requestAnimationFrame?root.requestAnimationFrame(frame):root.setTimeout(function(){frame(Date.now());},32);}
 resize();if(root.addEventListener)root.addEventListener("resize",resize,{passive:true});frame(0);
 return {canvas:canvas,stop:function(){if(root.cancelAnimationFrame)root.cancelAnimationFrame(raf);else root.clearTimeout(raf);cleanup();}};
}

var activeWinterGame=null;
function mountWinterGameStage(stage,options){
 options=options||{};stage=stage||(root.document&&root.document.getElementById("stage"));
 if(!stage||!stage.appendChild||!root.document)return null;
 stopWinterGameStage();
 var doc=root.document,host=doc.createElement("div");host.className="um-winter-game-overlay";host.setAttribute("aria-hidden","true");host.setAttribute("data-game-skin",String(options.game||"game"));
 host.style.cssText="position:absolute;inset:0;z-index:8;pointer-events:none;overflow:hidden;contain:strict";
 var canvas=doc.createElement("canvas");canvas.className="um-winter-game-snow";canvas.style.cssText="position:absolute;inset:0;width:100%;height:100%;opacity:.58";
 var garland=doc.createElement("div");garland.className="um-winter-game-garland";
 garland.innerHTML='<svg viewBox="0 0 1200 100" preserveAspectRatio="none" focusable="false" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="umWgWire" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f8dfa0"/><stop offset="1" stop-color="#80552b"/></linearGradient><radialGradient id="umWgGold"><stop stop-color="#fff8d5"/><stop offset=".35" stop-color="#ffd36c"/><stop offset="1" stop-color="#d47b22" stop-opacity="0"/></radialGradient></defs><path d="M-10 5 Q150 80 300 30 T600 34 T900 30 T1210 5" fill="none" stroke="url(#umWgWire)" stroke-width="5"/>'+Array.from({length:25},function(_,i){var x=12+i*49;var y=5+Math.sin(i*.72)*27+Math.abs(Math.cos(i*.72))*14;var color=["#ffdf78","#8be6ff","#ff8c9b","#b6f58a","#d9a8ff"][i%5];return '<g class="um-wg-bulb" style="--bulb-color:'+color+';animation-delay:'+(i%7)*-.19+'s"><path d="M'+x+' '+(y-2)+' l0 9" stroke="#b88b4c" stroke-width="2"/><circle cx="'+x+'" cy="'+(y+12)+'" r="8" fill="'+color+'" opacity=".22"/><circle cx="'+x+'" cy="'+(y+12)+'" r="4.5" fill="'+color+'"/></g>';}).join("")+'</svg>';
 host.appendChild(canvas);host.appendChild(garland);
 var changedPosition=!!(root.getComputedStyle&&root.getComputedStyle(stage).position==="static");if(changedPosition)stage.style.position="relative";
 stage.classList.add("um-winter-game-stage");stage.appendChild(host);
 var ctx=canvas.getContext&&canvas.getContext("2d");if(!ctx){host.remove();stage.classList.remove("um-winter-game-stage");return null;}
 var reduced=!!(root.matchMedia&&root.matchMedia("(prefers-reduced-motion: reduce)").matches);
 var profile=quality({width:stage.clientWidth||root.innerWidth||360,height:stage.clientHeight||root.innerHeight||640,dpr:root.devicePixelRatio||1,reducedMotion:reduced,saveData:root.navigator&&root.navigator.connection&&root.navigator.connection.saveData});
 var w=1,h=1,flakes=[],sparks=[],disposed=false,resizeObserver=null,resizeHandler=null,loop=null;
 function resize(){var rect=stage.getBoundingClientRect?stage.getBoundingClientRect():{width:360,height:640};w=Math.max(1,rect.width);h=Math.max(1,rect.height);var dpr=profile.pixelRatio||1;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);var n=Math.min(90,Math.max(18,Math.round(w*h/15000)),profile.maxParticles||90);flakes=[];sparks=[];for(var i=0;i<n;i++)flakes.push({x:Math.random()*w,y:Math.random()*h,r:.7+Math.random()*2.2,v:.22+Math.random()*.72,drift:(Math.random()-.5)*.24,a:.18+Math.random()*.42});for(var j=0;j<Math.min(16,Math.round(w/35));j++)sparks.push({x:Math.random()*w,y:Math.random()*h,r:.7+Math.random()*1.5,p:Math.random()*6.28});}
 function draw(frame){if(disposed||!host.isConnected)return false;var t=frame.time,dt=Math.min(2,frame.delta/16.67);ctx.clearRect(0,0,w,h);for(var i=0;i<flakes.length;i++){var f=flakes[i];if(!reduced){f.y+=f.v*dt;f.x+=f.drift*dt+Math.sin(t/1600+i)*.08;}if(f.y>h+5){f.y=-5;f.x=Math.random()*w;}ctx.beginPath();ctx.fillStyle="rgba(235,249,255,"+f.a+")";ctx.shadowColor="#bfeaff";ctx.shadowBlur=f.r*2.2;ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill();}ctx.shadowBlur=0;ctx.globalCompositeOperation="lighter";for(var j=0;j<sparks.length;j++){var p=sparks[j],a=reduced?.28:.12+.38*(.5+.5*Math.sin(t/470+p.p));ctx.beginPath();ctx.fillStyle="rgba(255,218,139,"+a+")";ctx.shadowColor="#ffd477";ctx.shadowBlur=7;ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();}ctx.globalCompositeOperation="source-over";ctx.shadowBlur=0;return true;}
 function dispose(){if(disposed)return;disposed=true;if(loop)loop.dispose();if(resizeObserver)resizeObserver.disconnect();if(resizeHandler)root.removeEventListener("resize",resizeHandler);if(host.parentNode)host.parentNode.removeChild(host);stage.classList.remove("um-winter-game-stage");if(changedPosition)stage.style.position="";}
 if(root.ResizeObserver){resizeObserver=new root.ResizeObserver(resize);resizeObserver.observe(stage);}else{resizeHandler=resize;root.addEventListener("resize",resizeHandler,{passive:true});}
 resize();if(!reduced&&root.UMAnimationEngine&&root.UMAnimationEngine.frameLoop)loop=root.UMAnimationEngine.frameLoop(draw);else draw({time:0,delta:16.67});
 activeWinterGame={dispose:dispose,stage:stage,game:options.game||"game"};return activeWinterGame;
}
function stopWinterGameStage(){if(activeWinterGame){activeWinterGame.dispose();activeWinterGame=null;return true;}return false;}

var activeTabletop=null;
function tabletopTexture(ctx,w,h,kind,time){
 if(kind==="solitaire"){
  var f=ctx.createRadialGradient(w*.48,h*.42,Math.min(w,h)*.08,w*.5,h*.5,Math.max(w,h)*.7);
  f.addColorStop(0,"#17634f");f.addColorStop(.55,"#0b493e");f.addColorStop(1,"#06251f");ctx.fillStyle=f;ctx.fillRect(0,0,w,h);
  var rand=rng(731);for(var n=0;n<Math.min(1800,Math.round(w*h/1300));n++){ctx.fillStyle=n%2?"rgba(230,255,231,.025)":"rgba(0,0,0,.045)";ctx.fillRect(rand()*w,rand()*h,1.2,1.2);}
  ctx.strokeStyle="rgba(244,204,117,.48)";ctx.lineWidth=2;ctx.strokeRect(5,5,w-10,h-10);
  var shine=ctx.createLinearGradient(w*(.1+(time%9000)/9000*.7),0,w*(.3+(time%9000)/9000*.7),h);shine.addColorStop(0,"rgba(255,255,255,0)");shine.addColorStop(.5,"rgba(255,255,255,.05)");shine.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=shine;ctx.fillRect(0,0,w,h);return;
 }
 var wood=ctx.createLinearGradient(0,0,w,h);wood.addColorStop(0,"#f1d09a");wood.addColorStop(.22,"#8d542d");wood.addColorStop(.48,"#42271f");wood.addColorStop(.72,"#9b6236");wood.addColorStop(1,"#291b1c");ctx.fillStyle=wood;ctx.fillRect(0,0,w,h);
 var rr=rng(193);for(var z=0;z<Math.max(90,Math.round(w*h/15000));z++){var yy=rr()*h,xx=rr()*w,ll=w*(.04+rr()*.38);ctx.strokeStyle="rgba(255,218,157,.045)";ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(xx,yy);ctx.bezierCurveTo(xx+ll*.28,yy-3,xx+ll*.7,yy+3,xx+ll,yy+(rr()-.5)*7);ctx.stroke();}
 var p=Math.max(7,w*.012);ctx.save();ctx.beginPath();ctx.rect(p,p,w-p*2,h-p*2);ctx.clip();var fg=ctx.createRadialGradient(w*.5,h*.5,1,w*.5,h*.5,Math.max(w,h)*.72);fg.addColorStop(0,"#17634f");fg.addColorStop(1,"#06251f");ctx.fillStyle=fg;ctx.fillRect(p,p,w-p*2,h-p*2);var grain=rng(731);for(var gi=0;gi<Math.min(1800,Math.round(w*h/1500));gi++){ctx.fillStyle=gi%2?"rgba(230,255,231,.025)":"rgba(0,0,0,.045)";ctx.fillRect(p+grain()*(w-p*2),p+grain()*(h-p*2),1.2,1.2);}ctx.restore();
 ctx.strokeStyle="#d8b06b";ctx.lineWidth=Math.max(4,w*.008);ctx.strokeRect(p,p,w-p*2,h-p*2);ctx.strokeStyle="rgba(255,231,173,.55)";ctx.lineWidth=1.5;ctx.strokeRect(p+5,p+5,w-p*2-10,h-p*2-10);
 var bar=Math.max(18,w*.045),cx=w/2,left=p+12,right=w-p-12,usable=(right-left-bar)/2,step=usable/6,top=p+10,bottom=h-p-10,mid=h/2;
 var bg=ctx.createLinearGradient(cx-bar/2,0,cx+bar/2,0);bg.addColorStop(0,"#2b1718");bg.addColorStop(.5,"#a16a3b");bg.addColorStop(1,"#291719");ctx.fillStyle=bg;ctx.fillRect(cx-bar/2,p,bar,h-p*2);
 var points=backgammonGeometry(w,h);for(var pi=0;pi<points.length;pi++){var point=points[pi],x=point.x,base=point.base,tip=point.tip,step=point.step,light=point.light;ctx.beginPath();ctx.moveTo(x-step*.43,base);ctx.lineTo(x+step*.43,base);ctx.lineTo(x,tip);ctx.closePath();var g=ctx.createLinearGradient(x-step*.4,base,x+step*.35,tip);g.addColorStop(0,light?"#e8c18a":"#183a61");g.addColorStop(.55,light?"#b47a4a":"#294d7b");g.addColorStop(1,light?"#74432f":"#101f3b");ctx.fillStyle=g;ctx.fill();ctx.strokeStyle="rgba(255,226,173,.55)";ctx.lineWidth=1;ctx.stroke();}
}
function backgammonGeometry(w,h){
 var p=Math.max(7,w*.012),bar=Math.max(18,w*.045),left=p+12,right=w-p-12,usable=(right-left-bar)/2,step=usable/6,top=p+10,bottom=h-p-10,mid=h/2,out=[];
 for(var row=0;row<2;row++)for(var i=0;i<12;i++){var side=i<6?0:1,idx=i%6,x=side===0?left+idx*step+step/2:left+usable+bar+idx*step+step/2,base=row===0?top:bottom,tip=row===0?Math.min(mid-8,top+h*.34):Math.max(mid+8,bottom-h*.34);out.push({index:row*12+i,row:row,x:x,base:base,tip:tip,step:step,light:(i+row)%2===0});}
 return out;
}
function mountTabletop(node,board,kind){
 if(!board||!board.ownerDocument)return null;stopTabletop();var d=board.ownerDocument,canvas=d.createElement("canvas"),ctx=canvas.getContext&&canvas.getContext("2d");if(!ctx)return null;
 var oldPosition=board.style.position;if(!oldPosition||oldPosition==="static")board.style.position="relative";
 canvas.className="um-tabletop-canvas";canvas.setAttribute("aria-hidden","true");canvas.style.cssText="position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;border-radius:inherit";board.insertBefore(canvas,board.firstChild);board.setAttribute("data-um-tabletop-engine","1.0.0");board.setAttribute("data-um-renderer",kind);
 var w=1,h=1,dpr=1,disposed=false,observer=null,resizeObserver=null,resizeHandler=null,loop=null,frame=0,profile;
 function draw(t){if(disposed||!canvas.isConnected)return false;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);tabletopTexture(ctx,w,h,kind,t||0);return true;}
 function resize(){var r=board.getBoundingClientRect();w=Math.max(1,r.width);h=Math.max(1,r.height);profile=quality({width:w,height:h,dpr:root.devicePixelRatio||1});dpr=Math.max(1,Math.min(4,profile.pixelRatio||1,4096/w,4096/h,Math.sqrt(3840*2160/(w*h))));canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));draw(frame);}
 function dispose(){if(disposed)return;disposed=true;if(loop)loop.dispose();if(resizeObserver)resizeObserver.disconnect();if(observer)observer.disconnect();if(resizeHandler)root.removeEventListener("resize",resizeHandler);if(canvas.parentNode)canvas.parentNode.removeChild(canvas);board.removeAttribute("data-um-tabletop-engine");board.removeAttribute("data-um-renderer");if(!oldPosition||oldPosition==="static")board.style.position=oldPosition;}
 if(root.ResizeObserver){resizeObserver=new root.ResizeObserver(resize);resizeObserver.observe(board);}else{resizeHandler=resize;root.addEventListener("resize",resize,{passive:true});}
 if(root.MutationObserver&&d.body){observer=new root.MutationObserver(function(){if(!board.isConnected)dispose();});observer.observe(d.body,{childList:true,subtree:true});}
 resize();if(root.UMAnimationEngine&&root.UMAnimationEngine.frameLoop&&!(profile&&profile.reducedMotion)){loop=root.UMAnimationEngine.frameLoop(function(f){frame=f.time%9000;return draw(frame);});}
 activeTabletop={dispose:dispose,canvas:canvas,kind:kind,quality:function(){return{width:canvas.width,height:canvas.height,pixelRatio:dpr};}};node.setAttribute("data-um-tabletop",kind);return activeTabletop;
}
function decorateSolitaire(node,board){var r=mountTabletop(node,board,"solitaire");if(!r)return null;for(var i=0;i<board.children.length;i++){if(board.children[i]!==r.canvas){board.children[i].style.position="relative";board.children[i].style.zIndex="1";}}var cards=node.querySelectorAll("[data-sol-col]");for(var j=0;j<cards.length;j++){cards[j].style.boxShadow="0 5px 12px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.95)";cards[j].style.borderRadius="9px";cards[j].style.backfaceVisibility="hidden";}return r;}
function decorateBackgammon(node,board){var r=mountTabletop(node,board,"backgammon");if(!r)return null;for(var i=0;i<board.children.length;i++){if(board.children[i]!==r.canvas){board.children[i].style.position="relative";board.children[i].style.zIndex="1";}}var points=board.querySelectorAll("[data-point-index]");for(var j=0;j<points.length;j++){points[j].style.background="transparent";points[j].style.boxShadow="none";if(points[j].firstChild&&points[j].firstChild.style)points[j].firstChild.style.display="none";}var checkers=board.querySelectorAll("span");for(var k=0;k<checkers.length;k++)checkers[k].style.filter="drop-shadow(0 2px 2px rgba(0,0,0,.7))";return r;}
function stopTabletop(){if(activeTabletop){activeTabletop.dispose();activeTabletop=null;return true;}return false;}

var api={version:"1.4.3",palettes:PALETTES,quality:quality,seeded:rng,drawCrystal:drawCrystal,drawGrass:drawGrass,drawShip:drawShip,drawMatch:drawMatch,drawVictory:drawVictory,createFire:createFire,mountWelcomeScene:mountWelcomeScene,mountWinterMenu:mountWinterMenu,mountWinterGameStage:mountWinterGameStage,stopWinterGameStage:stopWinterGameStage,decorateSolitaire:decorateSolitaire,decorateBackgammon:decorateBackgammon,backgammonGeometry:backgammonGeometry,stopTabletop:stopTabletop};
root.UMRealismEngine=api;
if(root.document&&root.document.getElementById){mountWelcomeScene(root.document.getElementById("splash"));}
})(typeof globalThis!=="undefined"?globalThis:this);
