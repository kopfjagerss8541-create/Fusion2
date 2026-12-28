'use strict';
// GPU surface rendering. The forecast visualization and camera remain in their
// existing coordinate system; only ground rasterization is replaced.
let W3GPU=null,W3GPUUnsupported=false;
function w3SurfaceGPU(){
 if(W3GPU&&!W3GPU.gl.isContextLost())return W3GPU;if(W3GPUUnsupported)return null;
 let canvas=document.createElement('canvas'),gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:true,depth:true});
 if(!gl){W3GPUUnsupported=true;return null}
 const vsrc=`attribute vec4 aPosition;attribute vec4 aColor;attribute vec2 aMerc;attribute vec4 aWeather;attribute float aMaterial;attribute vec4 aFacade;varying vec4 vFacade;varying float vMaterial;varying vec4 vColor;varying vec2 vMerc;varying vec4 vWeather;
 void main(){gl_Position=vec4(aPosition.xyz*aPosition.w,aPosition.w);vColor=aColor;vMerc=aMerc;vWeather=aWeather;vMaterial=aMaterial;vFacade=aFacade;}`;
 const fsrc=`precision highp float;varying vec4 vFacade;varying float vMaterial;varying vec4 vColor;varying vec2 vMerc;varying vec4 vWeather;
 uniform sampler2D uT0,uT1,uT2,uT3,uRadar;uniform vec4 uB0,uB1,uB2,uB3,uBR;uniform vec4 uEnabled;uniform float uRadarOpacity,uShade,uFacadeDetail;
 vec4 tile(sampler2D t,vec4 b){vec2 uv=vMerc*b.xy+b.zw;if(uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0)return vec4(0.0);return texture2D(t,uv);}
 void main(){vec3 c=vColor.rgb;vec4 t;if(vMaterial<0.5||(vMaterial>1.5&&vMaterial<2.5)){if(uEnabled.x>0.5){t=tile(uT0,uB0);c=mix(c,t.rgb,t.a);}if(uEnabled.y>0.5){t=tile(uT1,uB1);c=mix(c,t.rgb,t.a);}if(uEnabled.z>0.5){t=tile(uT2,uB2);c=mix(c,t.rgb,t.a);}if(uEnabled.w>0.5){t=tile(uT3,uB3);c=mix(c,t.rgb,t.a);}}
 if(vMaterial>2.5){
 // Meter-scaled, illustrative architectural details. Anti-alias and fade
 // gradually as the perspective closes or zooms out.
 vec2 cell=fract(vFacade.xy+vec2(0.17,0.06));float edge=min(min(cell.x-.21,.79-cell.x),min(cell.y-.29,.78-cell.y));
 float win=smoothstep(-.06,.07,edge),band=1.0-smoothstep(.025,.09,min(cell.y,1.0-cell.y));
 float sill=(1.0-smoothstep(.02,.07,abs(cell.y-.23)))*smoothstep(.08,.18,cell.x)*(1.0-smoothstep(.82,.92,cell.x));
 float glass=fract(sin(dot(floor(vFacade.xy),vec2(12.9898,78.233))+vFacade.z*61.0)*43758.5453);
 vec3 pane=mix(vec3(.22,.27,.30),vec3(.38,.45,.47),glass*.75+vFacade.w*.20);
 c=mix(c,c*.81,band*.55*uFacadeDetail);c=mix(c,pane,win*.70*uFacadeDetail);c=mix(c,min(vec3(1.0),c*1.18),sill*.35*uFacadeDetail);
 }
 c=clamp(c*mix(1.0,vColor.a,uShade),0.0,1.0);c=mix(c,vWeather.rgb,vWeather.a);if(uRadarOpacity>0.0){t=tile(uRadar,uBR);c=mix(c,t.rgb,t.a*uRadarOpacity);}gl_FragColor=vec4(c,1.0);}`;
 function shader(type,src){let a=gl.createShader(type);gl.shaderSource(a,src);gl.compileShader(a);if(!gl.getShaderParameter(a,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(a));return a}
 try{let program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vsrc));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fsrc));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 let attrs={},uniform={};for(let name of ['aPosition','aColor','aMerc','aWeather','aMaterial','aFacade'])attrs[name]=gl.getAttribLocation(program,name);for(let name of ['uT0','uT1','uT2','uT3','uRadar','uB0','uB1','uB2','uB3','uBR','uEnabled','uShade','uRadarOpacity','uFacadeDetail'])uniform[name]=gl.getUniformLocation(program,name);
 let blank=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,blank);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 W3GPU={canvas,gl,program,attrs,uniform,blank,buf:gl.createBuffer(),textures:new Map(),aniso:gl.getExtension('EXT_texture_filter_anisotropic')||gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic')};return W3GPU;
 }catch(e){console.warn('Terrain GPU initialization failed',e);W3GPUUnsupported=true;return null}
}
function w3SurfaceTex(g,t){
 if(!t?.loaded)return null;let gl=g.gl,o=g.textures.get(t),n=t.loaded;if(o?.n===n)return o.object;if(t.canvas.width>gl.getParameter(gl.MAX_TEXTURE_SIZE)||t.canvas.height>gl.getParameter(gl.MAX_TEXTURE_SIZE))return null;
 let object=o?.object||gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,object);
 try{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,t.canvas);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(g.aniso)gl.texParameterf(gl.TEXTURE_2D,g.aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(g.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 g.textures.set(t,{object,n});return object}catch(e){gl.deleteTexture(object);g.textures.set(t,{object:null,n});return null}
}
function w3SurfaceRGBA(str){let m=String(str).match(/rgba?\(([^)]+)\)/);return m?m[1].split(',').map((x,i)=>i===3?+x:+x/255):[.35,.48,.42,1]}
function w3SurfacePrepare(s,rows,field){
 if(!rows.length)return;let N=rows.length-1;
 for(let r=0;r<=N;r++)for(let c=0;c<=N;c++){
  let v=rows[r][c],l=rows[r][Math.max(0,c-1)],rr=rows[r][Math.min(N,c+1)],up=rows[Math.max(0,r-1)][c],dn=rows[Math.min(N,r+1)][c],
  ex=w3Wrap(rr.lon-l.lon)*111195.08*Math.max(.087,Math.cos(w3Rad(v.lat))),ez=(l.lat-rr.lat)*111195.08,nx=w3Wrap(dn.lon-up.lon)*111195.08*Math.max(.087,Math.cos(w3Rad(v.lat))),nz=(up.lat-dn.lat)*111195.08,
  fac=s.detail?s.terrainExag:(s.terrainExag||1),h1=((rr.raw??rr.h)-(l.raw??l.h))*fac,h2=((dn.raw??dn.h)-(up.raw??up.h))*fac,
  X=h1*nz-ez*h2,Y=ez*nx-ex*nz,Z=ex*h2-h1*nx;if(Y<0){X=-X;Y=-Y;Z=-Z}
  let len=Math.hypot(X,Y,Z)||1,light=(X*-.58+Y*.78+Z*-.23)/len;
  // Smooth normals and per-fragment elevation texture remove hard triangle seams.
  let lit=w3Clamp(.93+(light-.78)*1.48,.37,1.20);v.surfaceColor=w3SurfaceRGBA(w3TerrainRGB(v.raw??v.h));v.surfaceColor[3]=s.terrain||s.view==='globe'?lit:1;
  v.surfaceField=field?w3GroundWeather(s,v.lat,v.lon):[0,0,0,0];
 }
}
function w3DrawSurface(s,ctx,rows,triangles,images,radar,field=false,buildings=[]){
 if(!triangles.length)return false;let g=w3SurfaceGPU();if(!g){s.gpuState='Canvas fallback · GPU unavailable';return false}let gl=g.gl,uniform=g.uniform;
 images=images.filter(t=>t?.loaded).slice(-4);let source=[...images];while(source.length<4)source.push(null);source.push(radar?.loaded?radar:null);
 // All raster tiles must be readable by WebGL. If a provider disallows CORS,
 // preserve the imagery through the existing Canvas fallback, not a blank map.
 let tex=source.map(t=>w3SurfaceTex(g,t));if(source.some((t,i)=>t&&!tex[i])){s.gpuState='Canvas fallback · provider image restrictions';return false}
 const keep=new Set(source.filter(Boolean));for(let [t,o] of g.textures)if(!keep.has(t)){if(o.object)gl.deleteTexture(o.object);g.textures.delete(t)}
 let d=s.detail,la=d?.lat??s.bounds?.la??0,lo=d?.lon??s.bounds?.lo??0,origin=w3Merc(la,lo,0),focal=d?w3LocalFocal(s)*d.mpp:5.8;
 let all=triangles.concat(buildings),min=Infinity,max=-Infinity;for(let t of all)for(let v of t.v){let z=v.p.d;min=Math.min(min,z);max=Math.max(max,z)}
 let scale=Math.max(1e-9,max-min),buf=new Float32Array(all.length*3*19),idx=0;w3SurfacePrepare(s,rows,field);
 for(let t of all)for(let v of t.v){let p=v.p,clipW=Math.max(d?focal*.06:2.5,focal-p.d)/focal,M=w3Merc(v.lat,lo+w3Wrap(v.lon-lo),0),c=v.surfaceColor||[.3,.4,.4,1],w=v.surfaceField||[0,0,0,0];
  buf.set([2*p.x/s.w-1,1-2*p.y/s.h,.92-1.84*(p.d-min)/scale,clipW,c[0],c[1],c[2],c[3],M[0]-origin[0],M[1]-origin[1],...w,v.material||0,...(v.facade||[0,0,0,0])],idx);idx+=19}
 let dpi=Math.min(2.5,window.devicePixelRatio||1,Math.sqrt(7000000/Math.max(1,s.w*s.h))),width=Math.max(1,Math.round(s.w*dpi)),height=Math.max(1,Math.round(s.h*dpi));if(g.canvas.width!==width||g.canvas.height!==height){g.canvas.width=width;g.canvas.height=height}
 gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(g.program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.bindBuffer(gl.ARRAY_BUFFER,g.buf);gl.bufferData(gl.ARRAY_BUFFER,buf,gl.DYNAMIC_DRAW);
 for(let [name,size,offset] of [['aPosition',4,0],['aColor',4,4],['aMerc',2,8],['aWeather',4,10],['aMaterial',1,14],['aFacade',4,15]]){let a=g.attrs[name];gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,76,offset*4)}
 for(let i=0;i<5;i++){let t=source[i],obj=tex[i]||g.blank;gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,obj);let b=t?w3UV(t,la,lo):[0,0];let u=t?[2**t.z/t.canvas.width,2**t.z/t.canvas.height,b[0]/t.canvas.width,b[1]/t.canvas.height]:[0,0,-2,-2];gl.uniform4fv(uniform[i<4?'uB'+i:'uBR'],u);gl.uniform1i(uniform[i<4?'uT'+i:'uRadar'],i)}
 gl.uniform4fv(uniform.uEnabled,source.slice(0,4).map(t=>t?1:0));gl.uniform1f(uniform.uShade,(s.mapStyle==='map'||s.mapStyle==='hybrid')?.40:s.mapStyle==='relief'?1:.80);gl.uniform1f(uniform.uRadarOpacity,source[4]?s.radarOpacity:0);gl.uniform1f(uniform.uFacadeDetail,d?w3Clamp((2.1-d.mpp)/1.8,0,1):0);gl.drawArrays(gl.TRIANGLES,0,buf.length/19);
 ctx.drawImage(g.canvas,0,0,s.w,s.h);s.gpuState='Smooth GPU terrain';return true
}
// Seam-safe fallback for browsers without a working GPU. Overlap only fractions
// of a screen pixel; the true elevations and camera are unchanged.
function w3SeamFill(ctx,p,fill,overlap=.65){let x=p.reduce((a,v)=>a+v.x,0)/p.length,y=p.reduce((a,v)=>a+v.y,0)/p.length;let q=p.map(v=>{let a=v.x-x,b=v.y-y,d=Math.hypot(a,b)||1;return{x:v.x+a/d*overlap,y:v.y+b/d*overlap}});w3Path(ctx,q,fill,null)}
