(function(root){
"use strict";
function create(canvas,options){
 if(!canvas||!canvas.getContext)throw new TypeError("WebGL2Renderer requires a canvas");
 options=options||{};var gl=canvas.getContext("webgl2",{alpha:options.alpha!==false,antialias:options.antialias!==false,depth:true,stencil:false,powerPreference:"high-performance"});
 if(!gl)return null;
 var disposed=false,resources=[];
 function resize(profile){if(disposed)return;canvas.width=profile.renderWidth;canvas.height=profile.renderHeight;gl.viewport(0,0,canvas.width,canvas.height);}
 function clear(color){if(disposed)return;color=color||[0,0,0,1];gl.clearColor(+color[0]||0,+color[1]||0,+color[2]||0,color[3]===undefined?1:+color[3]);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);}
 function compile(type,source){var shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){var message=gl.getShaderInfoLog(shader)||"Shader compilation failed";gl.deleteShader(shader);throw new Error(message);}resources.push({kind:"shader",value:shader});return shader;}
 function program(vertexSource,fragmentSource){var p=gl.createProgram(),v=compile(gl.VERTEX_SHADER,vertexSource),f=compile(gl.FRAGMENT_SHADER,fragmentSource);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){var message=gl.getProgramInfoLog(p)||"Program link failed";gl.deleteProgram(p);throw new Error(message);}resources.push({kind:"program",value:p});return p;}
 function dispose(){if(disposed)return;disposed=true;resources.forEach(function(r){if(r.kind==="program")gl.deleteProgram(r.value);else gl.deleteShader(r.value);});resources=[];}
 return {gl:gl,resize:resize,clear:clear,compile:compile,program:program,dispose:dispose,get disposed(){return disposed;}};
}
root.WebGL2Renderer={create:create};
})(typeof globalThis!=="undefined"?globalThis:this);
