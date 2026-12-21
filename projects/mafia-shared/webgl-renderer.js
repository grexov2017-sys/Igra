(function(){
"use strict";
var root=typeof window!=="undefined"?window:null,doc=root&&root.document;
if(!root||!doc)return;
var target=doc.querySelector(".table")||doc.querySelector(".field");
if(!target||target.__umWebGLRenderer)return;
target.__umWebGLRenderer=true;
var canvas=doc.createElement("canvas");
canvas.className="um-mafia-webgl";
canvas.setAttribute("aria-hidden","true");
canvas.setAttribute("role","presentation");
canvas.style.cssText="position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0;opacity:.62;";
var oldPosition=target.style.position;
if(root.getComputedStyle(target).position==="static")target.style.position="relative";
target.insertBefore(canvas,target.firstChild);
for(var child=target.firstChild;child;child=child.nextSibling){
 if(child!==canvas&&child.nodeType===1&&root.getComputedStyle(child).position==="static")child.style.position="relative";
}
var gl=null,program=null,buffer=null,raf=0,observer=null,dead=false,lost=false,visible=true,resizeBound=false;
var reduced=root.matchMedia&&root.matchMedia("(prefers-reduced-motion: reduce)").matches;
var start=0;
function shader(type,source){var s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw new Error("shader compile");}return s;}
function setup(){
 if(dead||lost)return;
 try{
  gl=canvas.getContext("webgl",{alpha:true,antialias:true,premultipliedAlpha:false})||canvas.getContext("experimental-webgl");
  if(!gl){canvas.setAttribute("data-renderer","fallback");return;}
  var vs=shader(gl.VERTEX_SHADER,"attribute vec2 a_position; varying vec2 v_uv; void main(){v_uv=a_position*.5+.5;gl_Position=vec4(a_position,0.0,1.0);}");
  var fs=shader(gl.FRAGMENT_SHADER,"precision mediump float; varying vec2 v_uv; uniform vec2 u_size; uniform float u_time; void main(){vec2 p=(v_uv-.5)*vec2(u_size.x/max(1.0,u_size.y),1.0);float d=length(p/vec2(.49,.37));float mask=1.0-smoothstep(.94,1.025,d);float rim=smoothstep(.925,.965,d)*(1.0-smoothstep(1.005,1.035,d));float light=0.5+0.5*sin(u_time*.22+v_uv.x*3.1+v_uv.y*1.7);vec3 deep=vec3(.018,.105,.071);vec3 felt=vec3(.075,.30,.19);vec3 green=mix(deep,vec3(.055,.30,.17),clamp(1.0-d,0.0,1.0));green+=vec3(.018,.035,.021)*light*(1.0-d);vec3 gold=vec3(.72,.50,.19);vec3 color=mix(green,gold,rim*.62);gl_FragColor=vec4(color,mask*.46);}");
  program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error("program link");
  buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.useProgram(program);var loc=gl.getAttribLocation(program,"a_position");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  canvas.setAttribute("data-renderer","webgl");
  resize();draw(0);
  if(!reduced)schedule();
 }catch(e){fallback();}
}
function resize(){
 if(!gl||dead)return;
 var rect=target.getBoundingClientRect(),dpr=Math.min(root.devicePixelRatio||1,2),w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);}
}
function draw(ts){
 if(!gl||dead||lost||!visible)return;
 resize();gl.useProgram(program);gl.uniform2f(gl.getUniformLocation(program,"u_size"),canvas.width,canvas.height);gl.uniform1f(gl.getUniformLocation(program,"u_time"),reduced?0:ts/1000);
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
}
function schedule(){if(!raf&&!dead&&!lost&&visible&&!reduced)raf=root.requestAnimationFrame(function(t){raf=0;draw(t);schedule();});}
function pause(){visible=false;if(raf){root.cancelAnimationFrame(raf);raf=0;}}
function resume(){visible=true;if(!dead&&!lost){draw(0);schedule();}}
function fallback(){pause();if(observer)observer.disconnect();if(resizeBound)root.removeEventListener("resize",resize);if(gl){try{if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);}catch(e){}}gl=null;canvas.setAttribute("data-renderer","fallback");canvas.style.display="none";}
function onLost(e){if(e&&e.preventDefault)e.preventDefault();lost=true;pause();}
function onRestored(){lost=false;gl=null;program=null;buffer=null;setup();}
function destroy(){
 if(dead)return;dead=true;pause();if(observer)observer.disconnect();if(resizeBound)root.removeEventListener("resize",resize);
 doc.removeEventListener("visibilitychange",visibility);root.removeEventListener("pagehide",destroy);canvas.removeEventListener("webglcontextlost",onLost);canvas.removeEventListener("webglcontextrestored",onRestored);
 if(gl){try{if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);}catch(e){}}
 if(canvas.parentNode)canvas.parentNode.removeChild(canvas);if(target.__umWebGLRenderer)delete target.__umWebGLRenderer;target.style.position=oldPosition;
}
function visibility(){if(doc.hidden)pause();else resume();}
canvas.addEventListener("webglcontextlost",onLost,false);canvas.addEventListener("webglcontextrestored",onRestored,false);
doc.addEventListener("visibilitychange",visibility);root.addEventListener("pagehide",destroy,{once:true});
if(root.ResizeObserver){observer=new root.ResizeObserver(resize);observer.observe(target);}else{root.addEventListener("resize",resize);resizeBound=true;}
setup();
})();
