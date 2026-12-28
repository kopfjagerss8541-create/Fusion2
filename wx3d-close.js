'use strict';
// Local tangent-plane camera with metre-based scale and independent imagery/DEM LOD.
// It keeps the forecast grid untouched: zooming does not invent neighborhood forecasts.
const W3_EARTH_R=6371008.8, W3_MDEG=111195.08, W3_MIN_MPP=.065, W3_LOCAL_ENTER=150;
const w3LocalScale=(lat)=>Math.max(.087,Math.cos(w3Rad(lat)));
function w3LocalThreshold(s){return s.view==='globe'?W3_LOCAL_ENTER:Math.min(W3_LOCAL_ENTER,s.span*1000/(Math.max(300,s.w)*1.2))}
function w3LocalMpp(s){return s.detail?.mpp??(s.view==='globe'?W3_EARTH_R/(Math.min(s.w,s.h)*.405*s.globeZoom):s.span*1000/(2*(s.camera?.scale||Math.max(20,s.w/3))*s.zoom))}
function w3LocalGeo(d,east,south){return [w3Clamp(d.lat-south/W3_MDEG,-84.97,84.97),d.lon+east/(W3_MDEG*w3LocalScale(d.lat))]}
function w3LocalOffset(d,lat,lon){return {e:w3Wrap(lon-d.lon)*W3_MDEG*w3LocalScale(d.lat),n:(d.lat-lat)*W3_MDEG}}
function w3LocalSample(s,lat,lon){
 const precise=w3USGSSample(s,lat,lon);if(precise!==null)return precise;const d=s.detail,stack=[d?.dem,...(d?.olderDEM||[])].filter(Boolean);
 for(const dem of stack){let [px,py]=w3Merc(lat,d.lon+w3Wrap(lon-d.lon),dem.z),x=Math.floor(px),y=Math.floor(py),u=px-x,v=py-y;
  function h(xx,yy){const tx=Math.floor(xx/256),ty=Math.floor(yy/256),data=dem.tiles.get(tx+','+ty);if(!data)return null;let i=((yy-ty*256)*256+xx-tx*256)*4;if(!data[i+3])return null;let val=data[i]*256+data[i+1]+data[i+2]/256-32768;return val>=-12000&&val<=9000?Math.max(0,val):null}
  const sample=(xx,yy)=>{let v=h(xx,yy);if(v===null)return null;let adj=[h(xx-1,yy),h(xx+1,yy),h(xx,yy-1),h(xx,yy+1)].filter(Number.isFinite).sort((a,b)=>a-b);if(adj.length===4){let med=(adj[1]+adj[2])/2,spacing=156543.03*w3LocalScale(lat)/2**dem.z;if(adj[3]-adj[0]<Math.max(8,spacing*.7)&&Math.abs(v-med)>Math.max(15,spacing*1.7))return med}return v};const a=sample(x,y),b=sample(x+1,y),c=sample(x,y+1),e=sample(x+1,y+1);
  if([a,b,c,e].every(Number.isFinite))return (a*(1-u)+b*u)*(1-v)+(c*(1-u)+e*u)*v;if(a!==null)return a;
 }
 if(s.bounds){let q=w3GPSLocation(s,{latitude:lat,longitude:lon});if(q?.inside)return w3GroundHeight(s,q.x,q.z)}
 return null;
}
function w3LocalHeight(s,lat,lon){if(!s.terrain&&s.view==='region')return 0;return w3LocalSample(s,lat,lon)??s.detail?.ref??0}
// Perspective orbit camera, not an overhead orthographic map. Ground rays
// and projection use the same camera so cursor-centered zoom remains stable.
function w3LocalFocal(s){return Math.max(s.h*1.9,s.w*.68,400)}
// As the camera approaches the horizontal, raise its target above terrain.
// At exactly zero pitch this becomes a level, elevated camera, not a flat map.
function w3LocalAim(s){let d=s.detail,f=w3Clamp(1-d.tilt/.46,0,1);return Math.max(1.8,s.h*d.mpp*.19)*f*f}
function w3LocalPoint(s,lat,lon,height,ground=false){
 const d=s.detail,q=w3LocalOffset(d,lat,lon),cs=Math.cos(d.yaw),sn=Math.sin(d.yaw),a=cs*q.e-sn*q.n,b=sn*q.e+cs*q.n,
 ref=(s.terrain||s.view==='globe')?d.ref:0,hh=(height-ref)*(ground?s.terrainExag:1)-w3LocalAim(s),st=Math.sin(d.tilt),ct=Math.cos(d.tilt),
 focal=w3LocalFocal(s),distance=focal*d.mpp,depth=b*ct+hh*st,denom=distance-depth,scale=focal/Math.max(distance*.06,denom);
 return {x:s.w/2+a*scale,y:s.h/2+(b*st-hh*ct)*scale,d:depth,behind:denom<=distance*.06};
}
function w3LocalAt(s,x,y,ground=true){
 const d=s.detail,cs=Math.cos(d.yaw),sn=Math.sin(d.yaw),st=Math.sin(d.tilt),ct=Math.cos(d.tilt),ref=(s.terrain||s.view==='globe')?d.ref:0,aim=w3LocalAim(s),
 focal=w3LocalFocal(s),distance=focal*d.mpp,X=(x-s.w/2)/focal,Y=(y-s.h/2)/focal;
 let hh=-aim,g;
 for(let k=0;k<(ground?12:1);k++){
  let denom=st+Y*ct,b=denom>1e-7?w3Clamp((Y*distance+hh*(ct-Y*st))/denom,-distance*2.8,distance*.90):-distance*2.8;
  let a=X*(distance-b*ct-hh*st);
  g=w3LocalGeo(d,cs*a+sn*b,-sn*a+cs*b);
  if(!ground)break;
  let h=(w3LocalHeight(s,g[0],g[1])-ref)*s.terrainExag-aim;
  if(Math.abs(h-hh)<d.mpp*.025)break;
  hh+=(h-hh)*.75;
 }
 return g;
}
// A sky ray has no geographic ground hit. Keep a finite far-plane fallback
// for tile selection, but never report that fallback as a clicked ground point.
function w3LocalGroundHit(s,x,y){
 let g=w3LocalAt(s,x,y),p=w3LocalPoint(s,g[0],g[1],w3LocalHeight(s,g[0],g[1]),true);
 return !p.behind&&Math.hypot(p.x-x,p.y-y)<Math.max(14,s.h*.02)?g:null
}
function w3LocalHold(s,point,x,y){
 let d=s.detail;if(!point)return;
 for(let i=0;i<5;i++){let now=w3LocalAt(s,x,y),lat=d.lat+point[0]-now[0],lon=d.lon+w3Wrap(point[1]-now[1]);d.lat=w3Clamp(lat,-84.9,84.9);d.lon=lon;}
}
function w3LocalPan(s,dx,dy){
 let d=s.detail,point;
 if(d.tilt<.46){let a=-dx*d.mpp,b=-dy*d.mpp/Math.max(.25,Math.sin(d.tilt)),cs=Math.cos(d.yaw),sn=Math.sin(d.yaw);point=w3LocalGeo(d,cs*a+sn*b,-sn*a+cs*b)}
 else point=w3LocalAt(s,s.w/2-dx,s.h/2-dy);
 d.lat=point[0];d.lon=point[1];let h=w3LocalSample(s,d.lat,d.lon);if(h!==null)d.ref=h;w3Request()
}
function w3LocalDispose(s){if(!s?.detail)return;const d=s.detail;clearTimeout(d.timer);d.gen++;s.panMode=!!d.priorPan;s.detail=null;s.camera=null;s.canvas?.classList.toggle('is-pan',s.panMode);w3Get('w3pan')?.setAttribute('aria-pressed',String(s.panMode));let m=w3Get('w3modechip');if(m)m.textContent=s.view==='globe'?'Earth navigator':(s.radar&&s.lead===0?'Radar observed · ':'')+(s.modelVisible?'Model guidance':'Model overlay hidden');w3Get('w3root')?.classList.remove('w3-closemode');if(w3Get('w3detailnote'))w3Get('w3detailnote').hidden=true}
function w3LocalStart(s,point,mpp,x,y){
 let d=s.detail={lat:w3Clamp(point[0],-84.9,84.9),lon:point[1],mpp:w3Clamp(mpp,W3_MIN_MPP,300),yaw:s.view==='globe'||s.northLock?0:s.yaw,tilt:s.view==='globe'?.64:w3Clamp(s.tilt,0,1.36),ref:0,priorPan:s.panMode,tiles:s.hd?.loaded?[s.hd]:[],working:null,dem:null,radar:null,gen:0,signature:'',timer:null,cache:null};
 let h=w3LocalSample(s,d.lat,d.lon);if(h!==null)d.ref=h;w3ClearHD(s);s.panMode=true;s.canvas?.classList.add('is-pan');w3Get('w3pan')?.setAttribute('aria-pressed','true');if(d.tilt>=.46)w3LocalHold(s,point,x,y);w3Get('w3root')?.classList.add('w3-closemode');w3Request();
}
function w3LocalReturn(s,x,y,point,next){
 let d=s.detail,lat=d.lat,lon=w3Wrap(d.lon),yaw=d.yaw,tilt=d.tilt;w3LocalDispose(s);
 if(s.view==='globe'){
  s.glat=w3Clamp(lat,-84.9,84.9);s.glon=lon;s.globeZoom=w3Clamp(W3_EARTH_R/(Math.min(s.w,s.h)*.405*next),.75,2000);s.gpanX=s.gpanY=0;let p=w3GProject(s,point[0],point[1]);s.gpanX=x-p.x;s.gpanY=y-p.y;
 }else{
  // If the detail camera has traveled beyond the forecast extent, reload a region
  // centered on it rather than snapping the user back to an unrelated location.
  let q=w3GPSLocation(s,{latitude:lat,longitude:lon});
  if(!q?.inside||Math.abs(q.x)>.92||Math.abs(q.z)>.92){s.place={name:'Map center '+lat.toFixed(4)+'°, '+lon.toFixed(4)+'°',latitude:lat,longitude:lon};wxPrefs.place=s.place;w3UpdatePlaceUI();w3Load();s.yaw=yaw;s.tilt=w3Clamp(tilt,0,1.36);}
  s.yaw=yaw;s.tilt=w3Clamp(tilt,0,1.36);s.camera=w3Camera(s);s.zoom=w3Clamp(s.span*1000/(2*s.camera.scale*next),.55,100000);s.panX=s.panY=0;let p0=w3GPSLocation(s,{latitude:point[0],longitude:point[1]});if(p0){let p=w3Pro(s,p0.x,w3Y(w3ElevInterpolated(p0.x,p0.z)),p0.z);s.panX=x-p.x;s.panY=y-p.y;}
 }
 w3SyncBaseUI();w3Request();
}
function w3LocalZoom(s,f,x,y){
 if(!Number.isFinite(f)||f<=0)return true;
 const d=s.detail,threshold=w3LocalThreshold(s),next=w3Clamp(w3LocalMpp(s)/f,W3_MIN_MPP,1e8);
 if(d){let point=w3LocalGroundHit(s,x,y);if(next>threshold*1.4){w3LocalReturn(s,x,y,point||[d.lat,d.lon],next);return true}if(d.mpp===next)return true;d.mpp=next;if(point)w3LocalHold(s,point,x,y);w3Request();return true}
 if(f<=1||next>threshold)return false;
 let point;
 if(s.view==='globe')point=w3GlobeCoordsAt(s,x,y)||w3GlobeCoordsAt(s,s.w/2,s.h/2)||[s.glat,s.glon];
 else{let q=w3GroundPick(s,x,y)||w3GroundPick(s,s.w/2,s.h/2);point=q?w3Coords(s.bounds,q.x,q.z):[s.place.latitude,s.place.longitude]}
 w3LocalStart(s,point,next,x,y);return true;
}
function w3LocalBounds(s,pad=.20){
 let d=s.detail,w=s.w,h=s.h,pts=[[-w*pad,-h*pad],[w*(1+pad),-h*pad],[w*(1+pad),h*(1+pad)],[-w*pad,h*(1+pad)]].map(p=>w3LocalAt(s,p[0],p[1],false));
 let lat=pts.map(p=>p[0]),lon=pts.map(p=>d.lon+w3Wrap(p[1]-d.lon));
 return {north:Math.min(85,Math.max(...lat)),south:Math.max(-85,Math.min(...lat)),west:Math.min(...lon),east:Math.max(...lon)};
}
function w3LocalKind(s,b){if(s.mapStyle==='relief')return 'relief';if(s.mapStyle!=='satellite')return 'map';return w3ImageryKind(b)}
function w3LocalZ(s,b,kind,max){
 let d=s.detail,scale=156543.0339*w3LocalScale(d.lat),z=w3Clamp(Math.ceil(Math.log2(scale/(d.mpp/Math.min(1.6,window.devicePixelRatio||1)))),2,max),e=w3TileExtent(b,z);
 while(e.nx*e.ny>40&&z>1)e=w3TileExtent(b,--z);return {z,key:[kind,z,e.minx,e.miny,e.maxx,e.maxy].join(':'),e};
}
// NAIP export returns a single georeferenced high-resolution photo for the viewport.
// Unlike the overview cache, it supports the original aerial mosaic at street scale.
function w3LocalPhotoJob(s,b){
 let d=s.detail,z=w3Clamp(Math.ceil(Math.log2(156543.03*w3LocalScale(d.lat)/Math.max(.16,d.mpp/1.25))),3,21),x,y,x2,y2,w,h;
 do{let a=w3Merc(b.north,b.west,z),bb=w3Merc(b.south,b.east,z);x=Math.floor(a[0]);y=Math.floor(a[1]);x2=Math.ceil(bb[0]);y2=Math.ceil(bb[1]);w=x2-x;h=y2-y;if(w<=3072&&h<=3072&&w*h<=6500000)break;z--;}while(z>2);
 // Round to 128px blocks for reuse during short pans, within the service limits.
 let step=64,n=256*2**z;x=Math.floor(x/step)*step;y=Math.max(0,Math.floor(y/step)*step);x2=Math.ceil(x2/step)*step;y2=Math.min(n,Math.ceil(y2/step)*step);w=x2-x;h=y2-y;
 let merc=40075016.68557849,xy=(v,vert=false)=>(vert?.5-v/n:v/n-.5)*merc;
 let bbox=[xy(x),xy(y2,true),xy(x2),xy(y,true)].map(v=>v.toFixed(3)).join(',');
 return {z,x,y,w,h,key:['naip',z,x,y,w,h].join(':'),bbox};
}
async function w3LocalPhoto(job,valid,kind='usgs'){
 let url=kind==='frortho'?'https://data.geopf.fr/wms-r?'+new URLSearchParams({SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetMap',LAYERS:'ORTHOIMAGERY.ORTHOPHOTOS',STYLES:'',CRS:'EPSG:3857',BBOX:job.bbox,WIDTH:job.w,HEIGHT:job.h,FORMAT:'image/jpeg'}):(kind==='ncortho'?'https://services.nconemap.gov/secure/rest/services/Imagery/Orthoimagery_Latest/ImageServer/exportImage?':'https://apps.geo.fpac.usda.gov/geo-imagery/rest/services/naip/conus_naip/ImageServer/exportImage?')+new URLSearchParams({bbox:job.bbox,bboxSR:'3857',imageSR:'3857',size:job.w+','+job.h,format:'jpg',adjustAspectRatio:'false',interpolation:'RSP_BilinearInterpolation',f:'image'});
 let im=await w3TileImage(url);if(!im||!valid()||im.naturalWidth!==job.w||im.naturalHeight!==job.h)return null;
 // The ImageServer uses a Web Mercator bbox, matched exactly to our virtual raster.
 return {canvas:im,z:job.z,x:job.x,y:job.y,loaded:1,total:1,done:true,created:Date.now(),kind:kind==='ncortho'?'ncortho':kind==='frortho'?'frortho':'naip',native:kind==='ncortho'?'NC 6-inch source':'Source detail varies'};
}
function w3LocalTextureCovers(t,d){if(!t?.loaded)return false;let p=w3UV(t,d.lat,d.lon);return p[0]>=0&&p[1]>=0&&p[0]<t.canvas.width&&p[1]<t.canvas.height}
function w3LocalRemember(d,t){if(!t?.loaded)return;d.tiles=[t,...d.tiles.filter(old=>old!==t&&w3LocalTextureCovers(old,d)).sort((a,b)=>b.z-a.z)].slice(0,3);d.cache=null}
function w3LocalSync(s){
 let d=s.detail;if(!d)return;let kind=w3LocalKind(s,w3LocalBounds(s)),active=[d.near,d.working,...d.tiles].filter(t=>w3LocalTextureCovers(t,d)&&(kind==='relief'?false:kind==='map'?t.kind==='map':t.kind!=='map')).sort((a,b)=>b.z-a.z)[0],scale=w3LocalMpp(s),wx=w3Get('w3basechip'),foot=w3Get('w3basecredit'),note=w3Get('w3detailnote');
 let label=kind==='relief'?'3D elevation':active?.kind==='frortho'?'IGN France aerial imagery':active?.kind==='ncortho'?'NC OneMap / 6-inch aerial imagery':active?.kind==='naip'?'USDA NAIP aerial imagery':active?.kind==='usgs'?'USGS aerial imagery':active?.kind==='eox'?'Sentinel-2 cloudless imagery':active?.kind==='nasa'?'NASA Blue Marble':kind==='map'?'Street map':'Satellite imagery';
 let uiKey=[kind,active?.kind,active?.z,d.pending,d.dem?.z,d.usgsDEM?.key,d.usgsUnavailable,d.demPending,s.gpuState,s.view,s.modelVisible,wxUnitPrefs.system,wxUnitPrefs.altitude,Math.round(scale*1000),Math.round(w3Deg(d.tilt)),s.radar,s.lead].join('|');if(d.uiKey===uiKey&&w3Get('w3modechip')?.textContent.includes('close-up'))return;d.uiKey=uiKey;let mpp=active?156543.03*w3LocalScale(d.lat)/2**active.z:null,format=n=>n>=10?Math.round(n):n.toFixed(n<1?2:1);
 if(wx){wx.textContent=(w3HideStreetRaster(s)?'Label-free vector map':label)+' · '+format(wxConvert(scale,'m').value)+' '+wxUnit('m')+'/px view'+(mpp!==null?' · raster '+format(wxConvert(mpp,'m').value)+' '+wxUnit('m')+'/px'+(scale<mpp/1.6?' (overzoom)':'')+(active.kind==='naip'?' · native source varies':''):'')+(d.pending?' · refining…':kind!=='relief'&&!active?' · imagery loading / unavailable':'');}
 if(foot){let credits=new Set([kind, ...d.tiles.map(t=>t.kind),d.working?.kind,d.near?.kind,s.view==='region'&&s.mapStyle==='satellite'&&s.baseUnderlay?.loaded?'eox':null]);foot.innerHTML=[...credits].filter(Boolean).map(k=>k==='frortho'?w3IGNCredit():k==='ncortho'?'<a href="https://www.nconemap.gov/pages/imagery">NC OneMap / NC CGIA &amp; NC 911 Board</a>':k==='naip'?'<a href="https://naip-usdaonline.hub.arcgis.com/">USDA NAIP</a>':k==='usgs'?'<a href="https://www.usgs.gov/the-national-map">USGS National Map / USDA</a>':k==='eox'?w3EOXCredit():k==='nasa'?'<a href="https://earthdata.nasa.gov/">NASA GIBS / ESDIS</a>':k==='map'?'<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>':'').filter(Boolean).join(' · ')||'Mapzen / AWS terrain elevation';if(d.usgsDEM)foot.innerHTML+=' · <a href="https://www.usgs.gov/3d-elevation-program">USGS 3DEP</a>'}
 if(note){note.hidden=false;note.textContent=(s.view==='region'?'3D perspective · '+Math.round(w3Deg(d.tilt))+'° above horizon · drag to pan; pan off to orbit.':'3D perspective · '+Math.round(w3Deg(d.tilt))+'° above horizon · drag to pan; pan off to orbit.')+(d.usgsDEM?' · USGS 3DEP bare-earth DEM':d.dem?' · DEM z'+d.dem.z+(s.gpuState?' · '+s.gpuState:'')+(d.usgsUnavailable?' · 3DEP fallback':d.usgsKey&&!d.usgsDEM?' · requesting 3DEP':''):d.demPending?' · loading terrain…':' · detailed elevation not available yet')}
 const mode=w3Get('w3modechip');if(mode)mode.textContent=s.view==='globe'?'3D Earth · close-up':(s.modelVisible?'3D guidance · close-up':'3D terrain · close-up');
}
async function w3LocalDEM(s,d,b,job,valid){
 let z=job.z,e=job.e,tiles=new Map(),scratch=document.createElement('canvas');scratch.width=scratch.height=256;let c=scratch.getContext('2d',{willReadFrequently:true});if(!c)return;
 const tasks=[];for(let y=e.miny;y<=e.maxy;y++)for(let x=e.minx;x<=e.maxx;x++){let tx=((x%2**z)+2**z)%2**z;tasks.push(w3DEMImage('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+z+'/'+tx+'/'+y+'.png').then(im=>{if(!im||!valid())return;try{c.clearRect(0,0,256,256);c.drawImage(im,0,0,256,256);tiles.set(x+','+y,c.getImageData(0,0,256,256).data)}catch{}}))}
 await Promise.all(tasks);if(!valid())return;if(!tiles.size&&z>5){let ez=w3TileExtent(b,z-1);return w3LocalDEM(s,d,b,{z:z-1,e:ez},valid)}if(tiles.size){if(d.dem){d.olderDEM=[d.dem,...(d.olderDEM||[])].slice(0,2)}d.dem={z,tiles};let ref=w3LocalSample(s,d.lat,d.lon);if(ref!==null)d.ref=ref;d.cache=null}d.demPending=false;w3Request();
}
function w3LocalSchedule(s){
 const d=s.detail;if(!d||s.dragging)return;
 const b=w3LocalBounds(s,.08),usgs=w3USGSDEMJob(s,b),kind=w3LocalKind(s,b),photo=['usgs','ncortho','frortho'].includes(kind)&&d.mpp<22?w3LocalPhotoJob(s,b):null,image=w3LocalZ(s,b,kind,kind==='usgs'?20:w3MaxTileZoom(kind)),dem=w3LocalZ(s,b,'dem',15),radar=s.view==='region'&&s.radar&&s.lead===0?w3LocalZ(s,b,'radar',9):null;
 let sig=[kind,photo?.key||image.key,dem.key,usgs?.key,radar?.key||'off'].join('|');if(sig===d.signature)return;d.signature=sig;clearTimeout(d.timer);
 d.timer=setTimeout(()=>{
  if(w3!==s||s.detail!==d)return;
  if(kind!=='relief'&&d.imageKey!==(photo?.key||image.key)){
   d.imageKey=photo?.key||image.key;let gen=d.imageGen=(d.imageGen||0)+1;d.pending=true;
   const valid=()=>w3===s&&s.detail===d&&d.imageGen===gen;
   const load=(k,z)=>w3Texture(b,z,k,valid,t=>{if(!valid())return;d.working=t;d.cache=null;if(t.done&&t.loaded)w3LocalRemember(d,t);w3Request()});
   (async()=>{try{
    // Request the original aerial mosaic first at close scale. If it fails,
    // descend through valid cached aerial levels rather than replacing a sharper
    // existing photo with lower-resolution satellite imagery.
    const baseKind=(kind==='ncortho'?'usgs':kind),fallback=(kind==='ncortho'||photo)&&!d.tiles.some(t=>w3LocalTextureCovers(t,d))?load(baseKind,Math.min(16,image.z)):Promise.resolve(null);
    let t=photo?await w3LocalPhoto(photo,valid,kind):null;if(!valid())return;
    if(t){d.working=t;w3LocalRemember(d,t);w3Request();return;}
    for(let z=image.z;z>=Math.max(3,image.z-4);z--){t=await load(kind,z);if(!valid())return;if(t?.loaded>=t?.total*.5)break}
    await fallback;if(!valid())return;
    if(valid()&&!t?.loaded&&kind!=='map'&&!d.tiles.some(t=>w3LocalTextureCovers(t,d))){let k=['usgs','ncortho','frortho'].includes(kind)?'eox':'nasa';t=await load(k,Math.min(w3MaxTileZoom(k),image.z));if(valid()&&!t?.loaded&&k!=='nasa')await load('nasa',Math.min(8,image.z))}
   }finally{if(valid()){d.pending=false;d.cache=null;w3Request()}}})()

  }else if(kind==='relief'){d.imageGen=(d.imageGen||0)+1;d.pending=false;d.working=null;d.imageKey=null;d.tiles=[];d.near=null;d.nearGen=(d.nearGen||0)+1;d.cache=null}
  if(kind!=='relief'&&d.mpp<140&&d.tilt<.84){
   let pts=[[.18,.40],[.82,.40],[.18,.96],[.82,.96]].map(q=>w3LocalAt(s,s.w*q[0],s.h*q[1]));let lats=pts.map(q=>q[0]),lons=pts.map(q=>d.lon+w3Wrap(q[1]-d.lon)),fb={north:Math.max(...lats),south:Math.min(...lats),west:Math.min(...lons),east:Math.max(...lons)},fz=Math.min(w3MaxTileZoom(kind),image.z+2),fe=w3TileExtent(fb,fz);
   while(fe.nx*fe.ny>18&&fz>image.z)fe=w3TileExtent(fb,--fz);
   let fk=[kind,fz,fe.minx,fe.maxx,fe.miny,fe.maxy].join(':');
   if(fz>image.z&&fe.nx*fe.ny>0&&fe.nx*fe.ny<=18&&d.nearKey!==fk){d.nearKey=fk;let gen=d.nearGen=(d.nearGen||0)+1;(()=>{const valid=()=>w3===s&&s.detail===d&&d.nearGen===gen;const fallback=()=>w3Texture(fb,fz,kind,valid,t=>{if(t.done&&t.loaded){d.near=t;d.cache=null;w3Request()}});if(['usgs','ncortho','frortho'].includes(kind)&&d.mpp<22)w3LocalPhoto(w3LocalPhotoJob(s,fb),valid,kind).then(t=>{if(!valid())return;if(t){d.near=t;d.cache=null;w3Request()}else fallback()});else fallback()})()}
  }
  if(usgs)w3USGSDEM(s,d,usgs);if(d.demKey!==dem.key){d.demKey=dem.key;let gen=d.demGen=(d.demGen||0)+1;d.demPending=true;w3LocalDEM(s,d,b,dem,()=>w3===s&&s.detail===d&&d.demGen===gen)}
  if(radar&&d.radarKey!==radar.key){d.radarKey=radar.key;let gen=d.radarGen=(d.radarGen||0)+1;w3Texture(b,radar.z,'radar',()=>w3===s&&s.detail===d&&d.radarGen===gen,t=>{d.radar=t;d.cache=null;w3Request()})}
 },150);
}
function w3LocalTerrain(s,ctx){
 const d=s.detail,b=w3LocalBounds(s,.26),dpr=Math.min(2.5,window.devicePixelRatio||1,Math.sqrt(7000000/Math.max(1,s.w*s.h))),radar=s.view==='region'&&s.radar&&s.lead===0?d.radar:null;
 let fallback=s.view==='globe'?s.globalTiles:s.tiles,kind=w3LocalKind(s,b),compatible=t=>t&&(kind==='map'?t.kind==='map'&&!w3HideStreetRaster(s):kind!=='relief'&&t.kind!=='map'&&t.kind!=='nasarelief'),images=[s.view==='region'?s.baseUnderlay:null,fallback,...d.tiles.slice().reverse(),d.working,d.near].filter((t,i,arr)=>compatible(t)&&t.loaded&&arr.indexOf(t)===i);
 if(s.hd?.loaded&&compatible(s.hd))images.push(s.hd);images.sort((a,b)=>a.z-b.z);
 const key=[s.w,s.h,d.lat,d.lon,d.mpp,d.yaw,d.tilt,d.ref,s.terrain,s.terrainExag,s.mapStyle,s.dragging,s.demVersion,s.modelVisible,[...s.layers].join(','),s.labels,s.mapLabels,s.buildings,s.geoReady,s.archRevision,d.usgsDEM?.key,s.lead,s.radarOpacity,d.dem?.z,d.dem?.tiles.size,s.modelOpacity,d.near?.created,d.near?.loaded,radar?.created,radar?.loaded,...images.map(t=>t.created+':'+t.loaded),s.data?1:0].join('|');
 if(d.cache?.key===key){ctx.drawImage(d.cache.canvas,0,0,s.w,s.h);return}
 let c=document.createElement('canvas');c.width=Math.round(s.w*dpr);c.height=Math.round(s.h*dpr);let x=c.getContext('2d');if(!x)return;x.setTransform(dpr,0,0,dpr,0,0);
 const N=s.dragging?32:(s.gpuState?.includes('fallback')?64:d.mpp<12?140:110),verts=[],tris=[],field=s.view==='region'&&w3Active(s).some(k=>['precipitation','pressure','cape'].includes(k)),m=W3_MODES[s.mode];
 let low=d.tilt<.46,focal=w3LocalFocal(s),distance=focal*d.mpp,aim=w3LocalAim(s),far=-distance*2.8,st=Math.sin(d.tilt),ct=Math.cos(d.tilt),farY=s.h/2+focal*(far*st+aim*ct)/(distance-far*ct+aim*st),y0=Math.max(-s.h*.26,farY);
 for(let r=0;r<=N;r++){let row=[];for(let col=0;col<=N;col++){
  let g=low?w3LocalAt(s,s.w*(-.26+1.52*col/N),y0+(s.h*1.26-y0)*r/N,false):[b.north+(b.south-b.north)*r/N,b.west+(b.east-b.west)*col/N],lat=g[0],lon=g[1],h=w3LocalHeight(s,lat,lon),p=w3LocalPoint(s,lat,lon,h,true);
  row.push({lat,lon,h,p})
 }verts.push(row)}
 for(let r=0;r<N;r++)for(let col=0;col<N;col++){let a=verts[r][col],bb=verts[r][col+1],cc=verts[r+1][col+1],dd=verts[r+1][col];for(let v of [[a,bb,cc],[a,cc,dd]]){let p=v.map(q=>q.p);if(p.every(q=>!q.behind)&&w3VisiblePolygon(s,p,2))tris.push({v,p,d:p.reduce((a,q)=>a+q.d,0)/3})}}
 let buildings=w3BuildingTriangles(s),gpu=false;try{gpu=w3DrawSurface(s,x,verts,tris,images,radar,field,buildings)}catch(e){console.warn('Terrain rendering fallback',e);s.gpuState='Canvas fallback'}
 if(!gpu){tris.sort((a,b)=>a.d-b.d);for(let {v,p} of tris){let avg=v.reduce((a,t)=>a+t.h,0)/3;
  w3SeamFill(x,p,kind==='map'?'#40616b':w3TerrainRGB(avg));
  for(let t of images){let uv=v.map(q=>w3UV(t,q.lat,q.lon));if(w3TextureIntersects(t,uv))w3Tri(x,t.canvas,uv,p,.65)}
  if(s.terrain||s.view==='globe'){let A=v[0],B=v[1],C=v[2],e1=w3LocalOffset({lat:A.lat,lon:A.lon},B.lat,B.lon),e2=w3LocalOffset({lat:A.lat,lon:A.lon},C.lat,C.lon),y1=(B.h-A.h)*s.terrainExag,y2=(C.h-A.h)*s.terrainExag,nx=y1*e2.n-e1.n*y2,ny=e1.n*e2.e-e1.e*e2.n,nz=e1.e*y2-y1*e2.e;if(ny<0){nx=-nx;ny=-ny;nz=-nz}let lit=(nx*-.45+ny*.83+nz*-.26)/(Math.hypot(nx,ny,nz)||1),shade=w3Clamp(.83-lit,0,.58);if(shade>0)w3SeamFill(x,p,'rgba(3,19,24,'+(shade*(kind==='relief'?.85:.40)).toFixed(3)+')')}
  if(field){let c=w3GroundWeather(s,v.reduce((a,t)=>a+t.lat,0)/3,v.reduce((a,t)=>a+t.lon,0)/3);if(c[3])w3Path(x,p,'rgba('+c.slice(0,3).map(a=>Math.round(a*255)).join(',')+','+c[3]+')',null)}
  if(radar?.loaded){let uv=v.map(q=>w3UV(radar,q.lat,q.lon));if(w3TextureIntersects(radar,uv)){x.globalAlpha=s.radarOpacity;w3Tri(x,radar.canvas,uv,p);x.globalAlpha=1}}
 }
 }if(!gpu)w3BuildingFallback(s,x,buildings);d.cache={key,canvas:c};ctx.drawImage(c,0,0,s.w,s.h)
}
function w3LocalDraw(s,ctx){
 w3LocalTerrain(s,ctx);w3GeoDraw(s,ctx,'lines');
 if(s.view==='region'){
  w3DrawWarnings(s,ctx);s.projected=[];
  if(s.data&&w3Atmospheric(s)&&s.detail.mpp>5)w3DrawRegion(s,ctx,s.w,s.h,true);
  // Existing sampled point markers remain tied to their real geographic coordinates.
  for(let i=0;i<(s.points||[]).length;i++){let pt=s.points[i],p=w3LocalPoint(s,pt.lat,pt.lon,w3LocalHeight(s,pt.lat,pt.lon),true);if(!w3VisiblePolygon(s,[p],12))continue;s.projected.push({i,x:p.x,y:p.y});if(!s.grid&&i!==s.selected)continue;ctx.beginPath();ctx.arc(p.x,p.y,i===s.selected?5:2.5,0,Math.PI*2);ctx.fillStyle=i===s.selected?'#ffd77d':'#b6edf7';ctx.fill();if(i===s.selected){ctx.strokeStyle='#fff3bd';ctx.stroke();if(s.labels)w3Text(ctx,'Selected',p.x+8,p.y+10,'#fff1bc',12)}}
 }else{let p=w3LocalPoint(s,s.place.latitude,s.place.longitude,w3LocalHeight(s,s.place.latitude,s.place.longitude),true);if(w3VisiblePolygon(s,[p],20)){ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fillStyle='#ffd77d';ctx.fill();ctx.strokeStyle='#fff3bd';ctx.stroke();if(s.labels)w3Text(ctx,s.place.name||'Selected point',p.x+10,p.y-10,'#fff1bc',12)}}
 // Metric ground-width scale and compass are readable at every camera altitude.
 let target=s.detail.mpp*Math.min(140,s.w*.25),power=10**Math.floor(Math.log10(target)),len=[1,2,5,10].map(a=>a*power).filter(v=>v<=target).pop()||power,px=len/s.detail.mpp;
 ctx.save();ctx.fillStyle='#082332d9';ctx.fillRect(12,s.h-125,px+20,33);ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(22,s.h-105);ctx.lineTo(22+px,s.h-105);ctx.moveTo(22,s.h-109);ctx.lineTo(22,s.h-101);ctx.moveTo(22+px,s.h-109);ctx.lineTo(22+px,s.h-101);ctx.stroke();w3Text(ctx,(d=>d.tilt<.46?'~ ':'')(s.detail)+wxDistance(len),22+px/2,s.h-115,'#fff',11,'center');ctx.restore();
 w3LocalSync(s);w3LocalSchedule(s)
}
function w3LocalGPS(s,ctx){let f=wxGPS.fix;if(!f)return;let p=w3LocalPoint(s,f.latitude,f.longitude,w3LocalHeight(s,f.latitude,f.longitude),true);if(!w3VisiblePolygon(s,[p],30))return;let acc=f.accuracy;if(acc>0&&acc/s.detail.mpp<Math.max(s.w,s.h)*3){let ring=[];for(let i=0;i<=48;i++){let a=i*Math.PI*2/48,lat=f.latitude+acc/W3_MDEG*Math.cos(a),lon=f.longitude+acc/(W3_MDEG*w3LocalScale(f.latitude))*Math.sin(a);ring.push(w3LocalPoint(s,lat,lon,w3LocalHeight(s,lat,lon),true))}w3Path(ctx,ring,'#2398ff25','#72c1ffb0',1.5)}ctx.beginPath();ctx.arc(p.x,p.y,7,0,Math.PI*2);ctx.fillStyle='#2398ff';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();if(s.labels)w3Text(ctx,'GPS'+(acc==null?'':' ±'+wxDistance(acc)),p.x+12,p.y-12,'#e2f5ff',12)}
// Geographic mesh density follows the visible hemisphere instead of reusing
// 2.5-degree triangles when the globe is enlarged.
function w3GlobeRaster(s,ctx,tex){
 if(!tex?.loaded)return;
 let rect=null;if(s.globeZoom>3){let pts=[];for(let r=0;r<=8;r++)for(let c=0;c<=8;c++){let p=w3GlobeCoordsAt(s,s.w*c/8,s.h*r/8);if(p)pts.push([p[0],s.glon+w3Wrap(p[1]-s.glon)])}if(pts.length>15){let la=pts.map(p=>p[0]),lo=pts.map(p=>p[1]),a=Math.min(...la),b=Math.max(...la),x=Math.min(...lo),y=Math.max(...lo);if(y-x<140&&b-a<120){let dy=(b-a)*.18,dx=(y-x)*.18;rect={south:Math.max(-85,a-dy),north:Math.min(85,b+dy),west:x-dx,east:y+dx}}}}
 let step=s.dragging?10:5,N=rect?(s.dragging?14:32):null,b=rect||{south:-85,north:85,west:-180,east:180},rows=N||Math.ceil((b.north-b.south)/step),cols=N||Math.ceil((b.east-b.west)/step),tiles=[tex,s.hd].filter(t=>t?.loaded);
 for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){let lat=b.south+(b.north-b.south)*j/rows,lat2=b.south+(b.north-b.south)*(j+1)/rows,lon=b.west+(b.east-b.west)*k/cols,lon2=b.west+(b.east-b.west)*(k+1)/cols,a=[[lat,lon],[lat,lon2],[lat2,lon2],[lat2,lon]],p=a.map(q=>w3GProject(s,...q));if(!w3VisiblePolygon(s,p,2))continue;for(let ids of [[0,1,2],[0,2,3]])if(ids.every(i=>p[i].d>=0)){for(let t of tiles){let uv=ids.map(i=>w3UV(t,...a[i]));if(w3TextureIntersects(t,uv))w3Tri(ctx,t.canvas,uv,ids.map(i=>p[i]),.55)}}}
}

function w3LocalCompass(s,ctx){
 const d=s.detail,x=s.w-48,y=s.h-142,h=d.ref,origin=w3LocalPoint(s,d.lat,d.lon,h,true),north=w3LocalPoint(s,d.lat+30*d.mpp/W3_MDEG,d.lon,h,true),angle=d.tilt<.12?Math.atan2(-Math.cos(d.yaw),Math.sin(d.yaw)):Math.atan2(north.y-origin.y,north.x-origin.x);
 ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.arc(0,0,24,0,2*Math.PI);ctx.fillStyle='#092331d9';ctx.fill();ctx.strokeStyle='#78afbb';ctx.stroke();ctx.rotate(angle);w3Path(ctx,[{x:18,y:0},{x:-6,y:-6},{x:-2,y:0},{x:-6,y:6}],'#f4d57e','#0b2430',1);ctx.rotate(-angle);w3Text(ctx,'N',Math.cos(angle)*31,Math.sin(angle)*31,'#fff1c2',11,'center');ctx.restore()
}
