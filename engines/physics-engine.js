(function(root){
"use strict";
var EPS=1e-8,MAX_FRAME=50,MAX_STEPS=5;
function finite(v,fallback){v=+v;return Number.isFinite(v)?v:(fallback||0);}
function body(options){
 options=options||{};var shape=options.shape==="box"?"box":"circle";
 return {id:options.id||null,shape:shape,x:finite(options.x),y:finite(options.y),vx:finite(options.vx),vy:finite(options.vy),ax:finite(options.ax),ay:finite(options.ay),radius:Math.max(0,finite(options.radius,12)),width:Math.max(0,finite(options.width,24)),height:Math.max(0,finite(options.height,24)),mass:options.static?Infinity:Math.max(EPS,finite(options.mass,1)),invMass:options.static?0:1/Math.max(EPS,finite(options.mass,1)),restitution:Math.max(0,Math.min(1,finite(options.restitution,.25))),friction:Math.max(0,Math.min(1,finite(options.friction,.08))),gravityScale:finite(options.gravityScale,1),static:!!options.static,sensor:!!options.sensor,active:options.active!==false,userData:options.userData||null};
}
function integrate(b,dt,gx,gy){if(!b||!b.active||b.static)return;b.vx+=(gx+b.ax)*dt*b.gravityScale;b.vy+=(gy+b.ay)*dt*b.gravityScale;var damp=Math.max(0,1-b.friction*dt);b.vx*=damp;b.vy*=damp;b.x+=b.vx*dt;b.y+=b.vy*dt;}
function bounds(b,box){if(!b||!b.active||!box||b.static)return;var l=finite(box.x),t=finite(box.y),r=l+Math.max(0,finite(box.width)),bt=t+Math.max(0,finite(box.height)),ex=b.shape==="circle"?b.radius:b.width/2,ey=b.shape==="circle"?b.radius:b.height/2;
 if(b.x-ex<l){b.x=l+ex;if(b.vx<0)b.vx=-b.vx*b.restitution;}
 if(b.x+ex>r){b.x=r-ex;if(b.vx>0)b.vx=-b.vx*b.restitution;}
 if(b.y-ey<t){b.y=t+ey;if(b.vy<0)b.vy=-b.vy*b.restitution;}
 if(b.y+ey>bt){b.y=bt-ey;if(b.vy>0)b.vy=-b.vy*b.restitution;}
}
function circleHit(a,b){var dx=b.x-a.x,dy=b.y-a.y,rr=a.radius+b.radius,d2=dx*dx+dy*dy;if(d2>=rr*rr)return null;var d=Math.sqrt(d2)||EPS;return {normal:{x:dx/d,y:dy/d},penetration:rr-d,point:{x:a.x+dx*(a.radius/d),y:a.y+dy*(a.radius/d)}};}
function boxHit(a,b){var dx=b.x-a.x,px=(a.width+b.width)/2-Math.abs(dx);if(px<=0)return null;var dy=b.y-a.y,py=(a.height+b.height)/2-Math.abs(dy);if(py<=0)return null;return px<py?{normal:{x:dx<0?-1:1,y:0},penetration:px}:{normal:{x:0,y:dy<0?-1:1},penetration:py};}
function resolve(a,b,hit){if(!hit||a.sensor||b.sensor)return false;var sum=a.invMass+b.invMass;if(sum<=0)return false;var n=hit.normal,correction=Math.max(0,hit.penetration-.001)*.82/sum;a.x-=n.x*correction*a.invMass;a.y-=n.y*correction*a.invMass;b.x+=n.x*correction*b.invMass;b.y+=n.y*correction*b.invMass;var rvx=b.vx-a.vx,rvy=b.vy-a.vy,vn=rvx*n.x+rvy*n.y;if(vn>0)return true;var e=Math.min(a.restitution,b.restitution),j=-(1+e)*vn/sum,ix=j*n.x,iy=j*n.y;a.vx-=ix*a.invMass;a.vy-=iy*a.invMass;b.vx+=ix*b.invMass;b.vy+=iy*b.invMass;var tx=rvx-vn*n.x,ty=rvy-vn*n.y,tl=Math.sqrt(tx*tx+ty*ty);if(tl>EPS){tx/=tl;ty/=tl;var jt=-(rvx*tx+rvy*ty)/sum,mu=Math.sqrt(a.friction*b.friction),max=j*mu;jt=Math.max(-max,Math.min(max,jt));a.vx-=jt*tx*a.invMass;a.vy-=jt*ty*a.invMass;b.vx+=jt*tx*b.invMass;b.vy+=jt*ty*b.invMass;}return true;}
function collide(a,b){if(!a||!b||!a.active||!b.active||a.static&&b.static)return false;var hit=a.shape==="circle"&&b.shape==="circle"?circleHit(a,b):a.shape==="box"&&b.shape==="box"?boxHit(a,b):null;if(!hit)return false;return resolve(a,b,hit);}
function world(options){options=options||{};var bodies=[],gravity={x:finite(options.gravityX),y:finite(options.gravityY,600)},acc=0,step=Math.max(1,finite(options.fixedStep,1000/60)),maxSteps=Math.max(1,Math.min(12,finite(options.maxSteps,MAX_STEPS))),disposed=false;
 function add(b){if(disposed)throw new Error("Physics world is disposed");var x=b&&typeof b.shape==="string"&&typeof b.invMass==="number"?b:body(b);bodies.push(x);return x;}
 function remove(b){var i=bodies.indexOf(b);if(i<0)return false;bodies.splice(i,1);return true;}
 function update(delta,box){if(disposed)return 0;acc+=Math.min(MAX_FRAME,Math.max(0,finite(delta)));var count=0;while(acc>=step&&count<maxSteps){var dt=step/1000;for(var i=0;i<bodies.length;i++){integrate(bodies[i],dt,gravity.x,gravity.y);if(box)bounds(bodies[i],box);}for(var a=0;a<bodies.length;a++)for(var b=a+1;b<bodies.length;b++)collide(bodies[a],bodies[b]);acc-=step;count++;}if(count===maxSteps&&acc>=step)acc=0;return count;}
 function clear(){bodies.length=0;acc=0;}
 function dispose(){clear();disposed=true;}
 return {add:add,remove:remove,update:update,clear:clear,dispose:dispose,bodies:bodies,setGravity:function(x,y){gravity.x=finite(x);gravity.y=finite(y);},get disposed(){return disposed;},get accumulator(){return acc;}};
}
root.UMPhysicsEngine={version:"1.0.0",body:body,integrate:integrate,resolveBounds:bounds,collide:collide,createWorld:world};
})(typeof globalThis!=="undefined"?globalThis:this);
