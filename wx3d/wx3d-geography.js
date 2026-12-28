'use strict';
// OpenMapTiles / OpenStreetMap geographic reference: read MVT vector geometry
// independently of imagery and weather. No API key, no fabricated place names.
const W3_GEO_STYLE='https://tiles.openfreemap.org/styles/liberty';
const W3_GEO_LAYERS=new Set(['place','mountain_peak','water_name','waterway','boundary','transportation','transportation_name','park','poi','aerodrome_label','building','water']);
let w3GeoSourcePromise=null;
const w3GeoTileCache=new Map();
class W3Pbf{
 constructor(buffer){this.b=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);this.i=0;this.end=this.b.length}
 v(){let n=0,m=1;for(let k=0;k<10&&this.i<this.end;k++){let b=this.b[this.i++];n+=(b&127)*m;if(!(b&128))return n;m*=128}throw Error('Invalid vector tile')}
 zig(){let n=this.v();return n%2?-(n+1)/2:n/2}
 bytes(){let n=this.v(),i=this.i;this.i+=n;if(this.i>this.end)throw Error('Invalid vector tile length');return this.b.subarray(i,i+n)}
 str(){return new TextDecoder().decode(this.bytes())}
 skip(w){if(w===0)this.v();else if(w===1)this.i+=8;else if(w===2)this.bytes();else if(w===5)this.i+=4;else throw Error('Unsupported protobuf wire type');if(this.i>this.end)throw Error('Invalid vector tile')}
 value(){let r=new W3Pbf(this.bytes());while(r.i<r.end){let t=r.v(),f=Math.floor(t/8),w=t%8;if(f===1)return r.str();if(f===2||f===3){let n=f===2?4:8;if(r.i+n>r.end)return null;let d=new DataView(r.b.buffer,r.b.byteOffset+r.i,n);return n===4?d.getFloat32(0,true):d.getFloat64(0,true)}if(f>=4&&f<=7){let a=f===6?r.zig():r.v();return f===7?!!a:a}r.skip(w)}return null}
}
function w3GeoDecode(buf,z,tx,ty){
 let tile=new W3Pbf(buf),out=[],span=2**z;
 const coords=(x,y,extent)=>{let X=(tx+x/extent)/span,Y=(ty+y/extent)/span;return [w3Deg(Math.atan(Math.sinh(Math.PI*(1-2*Y)))),X*360-180]};
 while(tile.i<tile.end){let tag=tile.v(),f=Math.floor(tag/8),wire=tag%8;if(f!==3||wire!==2){tile.skip(wire);continue}let layer=new W3Pbf(tile.bytes()),name='',extent=4096,keys=[],values=[],raw=[];
  while(layer.i<layer.end){let tag=layer.v(),id=Math.floor(tag/8),w=tag%8;if(id===1)name=layer.str();else if(id===2)raw.push(layer.bytes());else if(id===3)keys.push(layer.str());else if(id===4)values.push(layer.value());else if(id===5)extent=layer.v();else layer.skip(w)}
  if(!W3_GEO_LAYERS.has(name)||!extent||(name==='building'&&z<13))continue;
  for(let bytes of raw){let feat=new W3Pbf(bytes),tags=[],type=0,geom=null;
   while(feat.i<feat.end){let tag=feat.v(),id=Math.floor(tag/8),w=tag%8;if(id===2){let r=new W3Pbf(feat.bytes());while(r.i<r.end)tags.push(r.v())}else if(id===3)type=feat.v();else if(id===4)geom=feat.bytes();else feat.skip(w)}
   if(!geom||!type)continue;let pr={};for(let i=0;i+1<tags.length;i+=2){let k=keys[tags[i]];if(k)pr[k]=values[tags[i+1]]}
   let label=String(pr['name:en']||pr.name_en||pr.name||pr['name:latin']||pr.ref||'').trim().slice(0,120),cls=String(pr.class||''),rank=Number(pr.rank)||8;
   if(['poi','park','mountain_peak','place','water_name','aerodrome_label','transportation_name'].includes(name)&&!label)continue;
   if(name==='poi'&&!['peak','volcano','viewpoint','station','airport','hospital','university','townhall','museum','attraction','dam','camp_site'].includes(cls)&&z<14)continue;
   if(name==='transportation'&&type!==2||pr.brunnel==='tunnel'||name==='transportation_name'&&type===1)continue;
   // Bound feature cost on the very densest city tiles.
   let r=new W3Pbf(geom),x=0,y=0,paths=[],line=null,points=0;
   while(r.i<r.end&&points<12000){let cmd=r.v(),op=cmd%8,count=Math.floor(cmd/8);if(!count||count>12000)throw Error('Invalid geometry');if(op===1||op===2){for(let j=0;j<count;j++){x+=r.zig();y+=r.zig();if(op===1||!line){line=[];paths.push(line)}let p=coords(x,y,extent);if(Number.isFinite(p[0])&&Number.isFinite(p[1]))line.push(p);points++}}else if(op===7){if(line?.length)line.push(line[0]);}else break}
   if(paths.length)out.push({layer:name,cls,label,rank,type,paths,height:Number(pr.render_height),minHeight:Number(pr.render_min_height)||0,hide3d:pr.hide_3d===true||pr.hide_3d==='true'||pr.hide_3d===1,colour:pr.colour,admin:Number(pr.admin_level)||0,ele:Number(pr.ele),disputed:!!pr.disputed,ref:pr.ref||'',network:pr.network||''});
  }
 }
 return out;
}
async function w3GeoSource(){
 if(w3GeoSourcePromise)return w3GeoSourcePromise;
 w3GeoSourcePromise=(async()=>{let style=await fetch(W3_GEO_STYLE,{signal:AbortSignal.timeout(15000)});if(!style.ok)throw Error('Map reference style unavailable');let json=await style.json(),src=Object.values(json.sources||{}).find(a=>a.type==='vector');if(!src)throw Error('No vector source');let tilejson=src;if(src.url){let r=await fetch(new URL(src.url,W3_GEO_STYLE),{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Map tile metadata unavailable');tilejson=await r.json()}let url=tilejson.tiles?.[0];if(!url)throw Error('Missing tile template');return {url,max:Math.min(14,tilejson.maxzoom??14),min:tilejson.minzoom??0,scheme:tilejson.scheme||'xyz'};})().catch(e=>{w3GeoSourcePromise=null;throw e});return w3GeoSourcePromise;
}
function w3GeoView(s){
 let d=s.detail,globe=s.view==='globe'&&!d,center=[d?.lat??(globe?s.glat:s.place.latitude),d?.lon??(globe?s.glon:s.place.longitude)],mpp=w3LocalMpp(s),z=Math.max(1,Math.min(19,Math.log2(156543.0339*Math.max(.087,Math.cos(w3Rad(center[0])))/Math.max(.01,mpp)))),b;
 if(d)b=w3LocalBounds(s,.04);
 else if(globe){if(s.globeZoom<=2.0)b={north:85,south:-85,west:center[1]-180,east:center[1]+180};else{let pts=[];for(let r=0;r<=6;r++)for(let c=0;c<=6;c++){let a=w3GlobeCoordsAt(s,s.w*c/6,s.h*r/6);if(a)pts.push([a[0],center[1]+w3Wrap(a[1]-center[1])])}if(pts.length<2)b={north:85,south:-85,west:center[1]-180,east:center[1]+180};else b={north:Math.min(85,Math.max(...pts.map(a=>a[0]))+1),south:Math.max(-85,Math.min(...pts.map(a=>a[0]))-1),west:Math.min(...pts.map(a=>a[1]))-1,east:Math.max(...pts.map(a=>a[1]))+1};}}
 else {if(!s.bounds)return null;b=s.bounds;if(s.zoom>1.3&&s.groundTriangles?.length){let north=-Infinity,south=Infinity,west=Infinity,east=-Infinity;for(let t of s.groundTriangles){if(!w3VisiblePolygon(s,t.p,45))continue;for(let v of t.v){north=Math.max(north,v.lat);south=Math.min(south,v.lat);west=Math.min(west,v.lon);east=Math.max(east,v.lon)}}if(north-south>.00001)b={north,south,west,east};}}
 return {b,z,center,mpp};
}
function w3GeoRequest(s){
 if(s.dragging||!s.w||!s.h)return;
 let d=s.detail,sig=[s.view,s.w,s.h,s.span,s.place?.latitude,s.place?.longitude,s.zoom,s.yaw,s.tilt,s.panX,s.panY,s.globeZoom,s.glat,s.glon,s.gpanX,s.gpanY,d?.lat,d?.lon,d?.mpp,d?.yaw,d?.tilt,s.demVersion,d?.dem?.z,d?.dem?.tiles.size].join('|');if(s.geoRequestCamera===sig&&(s.geoJob||s.geoReady))return;s.geoRequestCamera=sig;let v=w3GeoView(s);if(!v)return;let zz=w3Clamp(Math.ceil(v.z),1,14),e=w3TileExtent(v.b,zz);
 while((e.nx*e.ny>32||e.nx>12||e.ny>12)&&zz>1)e=w3TileExtent(v.b,--zz);
 let stamp=[zz,e.minx,e.maxx,e.miny,e.maxy].join(':');if(s.geoJob===stamp||s.geoReady===stamp)return;clearTimeout(s.geoTimer);s.geoJob=stamp;
 s.geoTimer=setTimeout(async()=>{if(w3!==s||s.dead||s.geoJob!==stamp)return;let status=w3Get('w3geostatus');if(status)status.textContent='Loading geographic reference…';let gen=s.geoGen=(s.geoGen||0)+1;
 try{let meta=await w3GeoSource();if(w3!==s||s.geoGen!==gen)return;let z=Math.min(zz,meta.max),ex=w3TileExtent(v.b,z),jobs=[];
 for(let y=ex.miny;y<=ex.maxy;y++)for(let x=ex.minx;x<=ex.maxx;x++)if(y>=0&&y<2**z)jobs.push({z,x:((x%2**z)+2**z)%2**z,y});
 let unique=[...new Map(jobs.map(c=>[c.z+'/'+c.x+'/'+c.y,c])).values()],expected=unique.length,list=[],success=0;
 async function work(){while(unique.length&&w3===s&&s.geoGen===gen&&s.geoJob===stamp){let q=unique.shift(),key=q.z+'/'+q.x+'/'+q.y,features=w3GeoTileCache.get(key);
 if(!features){try{let y=meta.scheme==='tms'?2**q.z-1-q.y:q.y,url=meta.url.replace('{z}',q.z).replace('{x}',q.x).replace('{y}',y),response=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!response.ok)continue;features=w3GeoDecode(await response.arrayBuffer(),q.z,q.x,q.y);w3GeoTileCache.set(key,features);while(w3GeoTileCache.size>100)w3GeoTileCache.delete(w3GeoTileCache.keys().next().value)}catch{continue}}
 success++;if(features.length)list.push(...features);
 }}
 await Promise.all(Array.from({length:4},work));if(w3!==s||s.geoGen!==gen||s.geoJob!==stamp)return;if(!success)throw Error('Reference tiles unavailable');
 s.geoFeatures=list;s.geoReady=stamp;s.buildCache=null;if(s.detail)s.detail.cache=null;s.geoSourceZoom=z;s.geoCache=null;s.geoStatus=success===expected?'Geographic reference ready':'Partial geographic coverage';if(status)status.textContent=s.geoStatus+' · zoom '+z;w3Request();
 }catch(e){if(w3!==s||s.geoGen!==gen)return;s.geoStatus='Reference data unavailable · Map view has raster labels';if(status)status.textContent=s.geoStatus;setTimeout(()=>{if(w3===s&&s.geoJob===stamp){s.geoJob=null;s.geoRequestCamera=null;s.geoReady=null;w3Request()}},45000);}
 },280)
}
function w3GeoProject(s,lat,lon){
 if(s.detail){let p=w3LocalPoint(s,lat,lon,w3LocalHeight(s,lat,lon),true);return p.behind?null:p;}
 if(s.view==='globe'){let p=w3GProject(s,lat,lon);return p.d>.015?p:null}
 let q=w3GPSLocation(s,{latitude:lat,longitude:lon});if(!q?.inside)return null;return w3Pro(s,q.x,w3Y(w3ElevInterpolated(q.x,q.z)),q.z)
}
function w3GeoLineClass(f,z){
 if(f.layer==='boundary')return f.admin&&f.admin<=10?{color:f.admin<=4?'#ffdf9dbb':'#eed9b58c',width:f.admin<=4?1.65:.95,dash:f.admin<=4?[7,4]:[3,4]}:null;
 if(f.layer==='waterway')return f.cls==='river'||f.cls==='canal'||z>=12?{color:'#86d9ffdc',width:f.cls==='river'?1.6:.9}:null;
 if(f.layer!=='transportation')return null;let major=['motorway','trunk','primary'],medium=['secondary','tertiary'],local=['minor','residential','service','track','path','rail'];if(!major.includes(f.cls)&&!(z>=9&&medium.includes(f.cls))&&!(z>=13&&local.includes(f.cls)))return null;
 if(f.cls==='rail')return {color:'#e2d5c1a0',width:1,dash:[3,3]};return {color:major.includes(f.cls)?'#f9ca83ca':medium.includes(f.cls)?'#ddd5b9c0':'#e0d9c88c',width:major.includes(f.cls)?1.5:medium.includes(f.cls)?1.05:.6}
}
function w3GeoLabelStyle(f,z){
 let c=f.cls,layer=f.layer;
 if(!f.label)return null;
 if(layer==='place'){let p={continent:[1,16],country:[2,15],state:[4,13],province:[4,13],city:[5,15],town:[9,14],village:[11,12],hamlet:[15,11],suburb:[13,12],borough:[12,12],quarter:[14,11],neighbourhood:[15,11],island:[12,12]}[c]||[16,11];let min={continent:0,country:0,state:3,province:3,city:3,town:6,village:9,hamlet:12,suburb:10,borough:10,quarter:12,neighbourhood:13,island:7}[c]??12;if(z<min)return null;return{priority:p[0]+Math.min(f.rank,80)*.015,size:p[1],color:'#fff5df',type:c==='country'||c==='state'||c==='province'||c==='continent'?'area':'place'}}
 if(layer==='mountain_peak'&&z>=6)return{priority:11+Math.min(f.rank,80)*.035,size:12,color:'#ffe8bd',type:'peak'};
 if(layer==='water_name'||layer==='waterway'&&z>=8)return{priority:10+Math.min(f.rank,40)*.035,size:12,color:'#a7e9ff',type:'water'};
 if(layer==='park'&&z>=9)return{priority:17,size:12,color:'#c2efad',type:'park'};
 if(layer==='aerodrome_label'&&z>=9)return{priority:16,size:12,color:'#e6d6ff',type:'air'};
 if(layer==='transportation_name'&&z>=8){let major=['motorway','trunk','primary'].includes(c),secondary=['secondary','tertiary'].includes(c);if(!major&&!(secondary&&z>=10)&&z<13)return null;return{priority:major?14:secondary?18:24,size:11,color:major?'#ffdd9b':'#f7f2e9',type:'road'}}
 if(layer==='poi'&&z>=15)return{priority:30,size:11,color:'#e2f2e4',type:'poi'};
 if(layer==='boundary'&&z>=5)return{priority:13,size:12,color:'#ffddad',type:'area'};
 return null
}
function w3GeoAnchor(s,f){
 let best=null,score=-1;for(let line of f.paths){if(line.length===1){let p=w3GeoProject(s,...line[0]);if(p&&p.x>0&&p.x<s.w&&p.y>0&&p.y<s.h)return p;continue}
 // Pick the longest visible projected segment, not the center of an
 // administrative polygon or a point outside the displayed viewport.
 let prev=null;for(let co of line){let p=w3GeoProject(s,...co);if(p&&prev){let x=(p.x+prev.x)/2,y=(p.y+prev.y)/2;if(x>=8&&x<s.w-8&&y>=10&&y<s.h-12){let d=Math.hypot(p.x-prev.x,p.y-prev.y);if(d>score&&d<s.w*.8){score=d;best={x,y,d:(p.d+prev.d)/2}}}}prev=p}
 }return best
}
function w3GeoCache(s){
 let d=s.detail;let key=[s.labels,s.mapLabels,s.buildings,wxUnitPrefs.altitude,s.geoReady,s.w,s.h,s.span,s.place?.latitude,s.place?.longitude,s.view,s.mapStyle,s.demVersion,d?.dem?.z,d?.dem?.tiles.size,d?.lat,d?.lon,d?.mpp,d?.ref,d?.yaw,d?.tilt,s.terrain,s.terrainExag,s.exag,s.yaw,s.tilt,s.zoom,s.panX,s.panY,s.globeZoom,s.glat,s.glon,s.gpanX,s.gpanY,s.modelVisible].join('|');
 if(s.geoCache?.key===key)return s.geoCache;let v=w3GeoView(s);if(!v)return null;let feature=s.geoFeatures||[],z=v.z,make=()=>{let c=document.createElement('canvas'),dpi=Math.min(2,window.devicePixelRatio||1);c.width=Math.round(s.w*dpi);c.height=Math.round(s.h*dpi);let x=c.getContext('2d');x.setTransform(dpi,0,0,dpi,0,0);return {c,x}},line=make(),label=make();
 let lu=line.x,lc=label.x,labels=[],seen=new Set(),isMap=(s.mapStyle==='hybrid'||s.mapStyle==='map')&&!w3HideStreetRaster(s);lu.lineJoin='round';lu.lineCap='round';
 // Georeferenced lines are painted below weather; labels are painted last.
 // The street raster already contains road linework and may be used without vector service.
 if(w3HideStreetRaster(s)){for(let f of feature){if(f.layer!=='water')continue;lu.beginPath();for(let ring of f.paths){let p=ring.map(co=>w3GeoProject(s,...co)).filter(Boolean);if(p.length<3||!w3VisiblePolygon(s,p,10))continue;p.forEach((q,i)=>i?lu.lineTo(q.x,q.y):lu.moveTo(q.x,q.y));lu.closePath()}lu.fillStyle='#2e7791';lu.fill('evenodd')}}
 if(!isMap){for(let f of feature){if(s.detail&&s.buildings&&s.detail.mpp<9&&!w3HideStreetRaster(s)&&f.layer==='transportation')continue;let st=w3GeoLineClass(f,z);if(!st)continue;lu.strokeStyle=st.color;lu.lineWidth=st.width;lu.setLineDash(st.dash||[]);lu.beginPath();for(let path of f.paths){let prev=null;for(let p of path){let q=w3GeoProject(s,...p);if(q&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&Math.abs(q.x)<s.w*5&&Math.abs(q.y)<s.h*5){if(prev&&Math.hypot(q.x-prev.x,q.y-prev.y)<Math.max(s.w,s.h)*1.5)lu.lineTo(q.x,q.y);else lu.moveTo(q.x,q.y);prev=q}else prev=null}}lu.stroke()}}
 if(s.labels&&s.mapLabels)for(let f of feature){let sty=w3GeoLabelStyle(f,z);if(!sty)continue;if(isMap&&['road','poi','park','water'].includes(sty.type)&&(d?.tilt??s.tilt)>.75)continue;let p=w3GeoAnchor(s,f);if(!p)continue;let text=sty.type==='peak'?(f.cls==='volcano'?'△ ':'▲ ')+f.label+(Number.isFinite(f.ele)&&f.ele>0?' · '+wxAltitude(f.ele):''):f.label;
 if(sty.type==='area')text=text.toUpperCase();let id=sty.type+':'+text+':'+Math.round(p.x/75)+':'+Math.round(p.y/75);if(seen.has(id))continue;seen.add(id);if(p.x<5||p.x>s.w-5||p.y<92||p.y>s.h-70)continue;labels.push({p,sty,text})}
 labels.sort((a,b)=>a.sty.priority-b.sty.priority||a.text.length-b.text.length);
 let boxes=[],repeat=new Map(),max=Math.min(260,Math.round(s.w*s.h/4500)),count=0;lc.textBaseline='middle';lc.textAlign='center';lc.lineJoin='round';for(let {p,sty,text} of labels){if(count>=max)break;let repeatKey=sty.type+':'+text,prev=repeat.get(repeatKey)||[],spacing=sty.type==='water'?260:sty.type==='road'?190:sty.type==='park'?300:100000;if(prev.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<spacing))continue;let weight=sty.type==='area'?'700':'600';lc.font=weight+' '+sty.size+'px system-ui,sans-serif';let width=lc.measureText(text).width+14,h=sty.size+9,x=Math.max(width/2+3,Math.min(s.w-width/2-3,p.x)),y=p.y,rect={x:x-width/2,y:y-h/2,r:x+width/2,b:y+h/2};if(rect.r>s.w||boxes.some(q=>rect.x<q.r&&rect.r>q.x&&rect.y<q.b&&rect.b>q.y))continue;boxes.push(rect);repeat.set(repeatKey,[...prev,p]);count++;
 if(sty.type==='place'&&sty.priority<9){lc.beginPath();lc.arc(p.x,y+sty.size*.85,2.1,0,Math.PI*2);lc.fillStyle='#f4ead6';lc.fill()}
 lc.strokeStyle='#09202aee';lc.lineWidth=3.5;lc.strokeText(text,x,y);lc.fillStyle=sty.color;lc.fillText(text,x,y);
 }
 return s.geoCache={key,lines:line.c,labels:label.c,count}
}
function w3GeoDraw(s,ctx,part){if(part==='labels'&&(!s.labels||!s.mapLabels))return;let data=w3GeoCache(s);if(data)ctx.drawImage(data[part],0,0,s.w,s.h)}
function w3GeoWire(s){
 let toggle=w3Get('w3labels'),status=w3Get('w3geostatus');
 if(toggle)toggle.onclick=()=>{s.labels=!s.labels;toggle.textContent='Map labels: '+(s.labels?'on':'off');toggle.setAttribute('aria-pressed',String(s.labels));if(status)status.textContent=s.labels?(s.geoStatus||'Loading geographic reference…'):'Geographic reference hidden';s.geoCache=null;w3Request()};
}
