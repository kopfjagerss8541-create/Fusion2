'use strict';
// Real OSM footprint geometry. Roof shapes/materials/levels are enriched from
// OSM tags when available. Untagged roofs and facade details are illustrative,
// not survey-grade or photographic building models.
function w3BuildingEarclip(ring){
 const n=ring.length;if(n<3||n>500)return [];
 let ids=Array.from({length:n},(_,i)=>i),area=0;const cross=(a,b,c)=>(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
 for(let i=0;i<n;i++){let a=ring[i],b=ring[(i+1)%n];area+=a[1]*b[0]-b[1]*a[0]}if(area<0)ids.reverse();
 let out=[],limit=n*n;while(ids.length>3&&limit--){let found=false;for(let i=0;i<ids.length;i++){let a=ids[(i+ids.length-1)%ids.length],b=ids[i],c=ids[(i+1)%ids.length],A=ring[a],B=ring[b],C=ring[c];if(cross(A,B,C)<=1e-16)continue;let inside=false;for(let id of ids){if(id===a||id===b||id===c)continue;let P=ring[id];if(cross(A,B,P)>1e-16&&cross(B,C,P)>1e-16&&cross(C,A,P)>1e-16){inside=true;break}}if(inside)continue;out.push([a,b,c]);ids.splice(i,1);found=true;break}if(!found)break}
 if(ids.length===3)out.push(ids);return out
}
const W3_EIFFEL={lat:48.85837,lon:2.294481};
const W3_ARCH_CACHE=new Map();
let W3_ARCH_LAST=0;
function w3ArchitectRequest(s){
 const d=s.detail;if(!d||!s.buildings||s.dragging||d.mpp>2.4||Math.abs(d.lat)>80)return;
 // One small, cached OSM query after a settled camera move, never every frame.
 const size=.008,ls=size/w3LocalScale(d.lat),y=Math.floor(d.lat/size),x=Math.floor(d.lon/ls),key=[y,x,ls.toFixed(3)].join(':');
 if(s.archKey===key)return;s.archKey=key;clearTimeout(s.archTimer);
 const apply=result=>{if(w3!==s||s.dead||s.archKey!==key)return;s.archData=result;s.archRevision=(s.archRevision||0)+1;s.buildCache=null;if(s.detail)s.detail.cache=null;w3Request()};
 const cached=W3_ARCH_CACHE.get(key);if(cached&&Date.now()-cached.time<1800000){apply(cached.data);return}
 if(s.archData){s.archData=null;s.archRevision=(s.archRevision||0)+1}
 s.archTimer=setTimeout(async()=>{
  if(w3!==s||s.dead||s.archKey!==key||s.dragging){if(s.archKey===key)s.archKey=null;return}
  if(Date.now()-W3_ARCH_LAST<10000){s.archKey=null;return}W3_ARCH_LAST=Date.now();
  let b=[y*size-size*.28,x*ls-ls*.28,(y+1)*size+size*.28,(x+1)*ls+ls*.28].map(n=>n.toFixed(5)).join(',');
  let q='[out:json][timeout:12];(way["building"]('+b+');way["building:part"]('+b+'););out tags geom;';
  try{let response=await fetch('https://overpass-api.de/api/interpreter?data='+encodeURIComponent(q),{signal:AbortSignal.timeout(17000)});
   if(!response.ok)throw Error('OSM architecture unavailable');const json=await response.json(),grid=new Map(),step=.0004;
   for(let o of (json.elements||[]).slice(0,14000)){if(!o.geometry||o.geometry.length<4)continue;let t=o.tags||{},p=o.geometry.map(v=>[v.lat,v.lon]);if(p[0][0]!==p.at(-1)[0]||p[0][1]!==p.at(-1)[1])continue;p.pop();
    let lat=p.reduce((a,v)=>a+v[0],0)/p.length,lon=p.reduce((a,v)=>a+v[1],0)/p.length,area=Math.abs(w3BuildingArea(p,lat,lon)),k=Math.floor(lat/step)+':'+Math.floor(lon/step);if(area<2)continue;
    if(!grid.has(k))grid.set(k,[]);grid.get(k).push({lat,lon,area,t,p})
   }
   let data={grid,step};W3_ARCH_CACHE.set(key,{time:Date.now(),data});while(W3_ARCH_CACHE.size>18)W3_ARCH_CACHE.delete(W3_ARCH_CACHE.keys().next().value);apply(data);
  }catch{W3_ARCH_CACHE.set(key,{time:Date.now()-1500000,data:null});apply(null)}
 },850);
}
function w3BuildingArea(ring,la,lo){let a=0;for(let i=0;i<ring.length;i++){let p=ring[i],q=ring[(i+1)%ring.length];a+=(p[1]-lo)*(q[0]-la)-(q[1]-lo)*(p[0]-la)}return a*W3_MDEG*W3_MDEG*w3LocalScale(la)/2}
function w3ArchitectureMatch(s,f){
 const data=s.archData;if(!data)return null;let {grid,step}=data,y=Math.floor(f.la/step),x=Math.floor(f.lo/step),best=null,score=Infinity;
 for(let j=-1;j<=1;j++)for(let i=-2;i<=2;i++)for(let a of grid.get((y+j)+':'+(x+i))||[]){let d=w3LocalOffset({lat:f.la,lon:f.lo},a.lat,a.lon),dist=Math.hypot(d.e,d.n),ratio=a.area/Math.abs(f.area);if(dist>Math.min(22,Math.max(4,Math.sqrt(a.area)*.30))||ratio<.55||ratio>1.8)continue;let error=dist+Math.abs(Math.log(ratio))*10;if(error<score){best=a;score=error}}
 return best
}
function w3ArchNumber(v){if(v===undefined||v===null||v==='')return NaN;let m=String(v).trim().match(/^([\d.]+)\s*(m|ft|')?$/i);return m?Number(m[1])*(m[2]==='ft'||m[2]==="'"?.3048:1):NaN}
function w3ArchColor(v,fallback){let a=String(v||'').trim().toLowerCase(),names={white:'#d7d6ce',grey:'#969898',gray:'#969898',black:'#383c40',brown:'#98775e',red:'#ae5a47',beige:'#c5b59d',yellow:'#c7b17d',green:'#6e8777',blue:'#718e9c',silver:'#aeb4b7',cream:'#d7cbab',tan:'#c2b099',terracotta:'#ae624b'};
 a=names[a]||a;if(/^#[\da-f]{3}$/i.test(a))a='#'+a.slice(1).split('').map(v=>v+v).join('');return /^#[\da-f]{6}$/i.test(a)?[1,3,5].map(i=>parseInt(a.slice(i,i+2),16)/255).concat(1):fallback
}
function w3ArchRoof(f,t){
 const d={lat:f.la,lon:f.lo},xy=f.ring.map(p=>{let q=w3LocalOffset(d,p[0],p[1]);return [q.e,q.n]});
 let axis=[1,0],longest=0;for(let i=0;i<xy.length;i++){let a=xy[i],b=xy[(i+1)%xy.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>longest){longest=l;axis=[(b[0]-a[0])/l,(b[1]-a[1])/l]}}
 let dir=Number(t['roof:direction']);if(t['roof:direction']!==undefined&&Number.isFinite(dir)){let a=w3Rad(dir);axis=[Math.cos(a),Math.sin(a)]}
 if(t['roof:orientation']==='across')axis=[-axis[1],axis[0]];
 const basis=p=>[p[0]*axis[0]+p[1]*axis[1],-p[0]*axis[1]+p[1]*axis[0]],coords=xy.map(basis);
 const minX=Math.min(...coords.map(v=>v[0])),maxX=Math.max(...coords.map(v=>v[0])),minY=Math.min(...coords.map(v=>v[1])),maxY=Math.max(...coords.map(v=>v[1])),cx=(maxX+minX)/2,cy=(maxY+minY)/2,hx=Math.max(.5,(maxX-minX)/2),hy=Math.max(.5,(maxY-minY)/2);
 let shape=String(t['roof:shape']||'').toLowerCase();const tagged=!!shape,small=Math.abs(f.area)<1800;
 // Missing roof tags: low/mid-rise conventional structures get an illustrative
 // pitched roof; high-rise and large commercial roofs stay flat.
 if(!shape)shape=small&&f.height-f.min<28&&f.height-f.min>=4&&Math.min(hx,hy)>1.8?(Math.abs(f.area)>260?'hipped':'gabled'):'flat';
 if(shape==='pyramidal')shape='pyramid';if(!['flat','gabled','half-hipped','hipped','pyramid','skillion','round','dome','onion','mansard','gambrel','saltbox'].includes(shape))shape='flat';
 let rh=w3ArchNumber(t['roof:height']),rl=w3ArchNumber(t['roof:levels']),angle=w3ArchNumber(t['roof:angle']);if(!Number.isFinite(rh))rh=Number.isFinite(rl)?rl*2.7:Number.isFinite(angle)?Math.min(hx,hy)*Math.tan(w3Rad(angle)):Math.min(4.6,Math.min(hx,hy)*.45,(f.height-f.min)*.30);
 rh=shape==='flat'?0:w3Clamp(rh,0,Math.max(0,f.height-f.min-.7));
 const local=co=>{let q=w3LocalOffset(d,co[0],co[1]);return basis([q.e,q.n])},relief=co=>{let [x,y]=local(co),u=Math.abs((x-cx)/hx),v=Math.abs((y-cy)/hy),g=Math.max(0,1-v),hip=Math.max(0,Math.min(g,(1-u)*hx/hy));let z=0;
  switch(shape){case 'flat':break;case 'gabled':case 'saltbox':z=g;break;case 'hipped':z=hip;break;case 'half-hipped':z=Math.min(g,Math.max(0,(1-u)*3+.32));break;case 'pyramid':z=Math.max(0,1-Math.max(u,v));break;case 'skillion':z=w3Clamp((y-minY)/(2*hy),0,1);break;case 'round':z=Math.sqrt(Math.max(0,1-v*v));break;case 'dome':case 'onion':z=Math.sqrt(Math.max(0,1-u*u-v*v));break;case 'mansard':case 'gambrel':z=Math.min(1,(shape==='mansard'?hip:g)*2.4);break}return rh*w3Clamp(z,0,1)
 };
 // Clip triangulated faces along the ridge; both wall tops and roof edges
 // sample the same line so gables meet their roof without cracks.
 const split=(poly,dim,val)=>{const side=p=>local(p)[dim]-val,clip=sign=>{let o=[];for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length],A=side(a)*sign,B=side(b)*sign;if(A>=-1e-7)o.push(a);if(A*B<-1e-12){let t=A/(A-B);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}return o};return [clip(1),clip(-1)].filter(p=>p.length>=3)};
 const cuts=[];if(rh){if(shape!=='skillion')cuts.push([1,cy]);if(!['gabled','saltbox','skillion','round','gambrel'].includes(shape))cuts.push([0,cx]);if(shape==='round'||shape==='dome'||shape==='onion'||shape==='mansard'||shape==='gambrel')cuts.push([1,cy-hy*.52],[1,cy+hy*.52]);if(['hipped','mansard','half-hipped'].includes(shape)&&hx>hy)cuts.push([0,minX+hy],[0,maxX-hy])}
 return {shape,tagged,rh,relief,local,cuts,split}
}
function w3EiffelTriangles(s,add,vertex){
 const a=W3_EIFFEL,d=s.detail,dist=w3LocalOffset(d,a.lat,a.lon);if(Math.hypot(dist.e,dist.n)>Math.max(900,s.w*d.mpp*2.5))return false;
 const h=w3LocalHeight(s,a.lat,a.lon),ex=Math.max(1,s.terrainExag),rot=Math.PI/4,cv=Math.cos(rot),sv=Math.sin(rot),iron=[.49,.39,.29,1],light=[.65,.52,.36,1],dark=[.32,.26,.20,1];
 const v=(q,col)=>vertex(w3LocalGeo(a,q[0]*cv-q[1]*sv,q[0]*sv+q[1]*cv),h+q[2]/ex,col,1);
 function quad(a,b,c,d,col){let p=[a,b,c,d].map(q=>v(q,col));add([p[0],p[1],p[2]]);add([p[0],p[2],p[3]])}
 function beam(a,b,w,col=iron){let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1,U=Math.hypot(dx,dy)>1e-6?[-dy/Math.hypot(dx,dy)*w/2,dx/Math.hypot(dx,dy)*w/2,0]:[w/2,0,0],V=[(dy*U[2]-dz*U[1])/l,(dz*U[0]-dx*U[2])/l,(dx*U[1]-dy*U[0])/l],corner=(p,i,j)=>p.map((x,k)=>x+U[k]*i+V[k]*j),A=[corner(a,-1,-1),corner(a,1,-1),corner(a,1,1),corner(a,-1,1)],B=[corner(b,-1,-1),corner(b,1,-1),corner(b,1,1),corner(b,-1,1)];for(let i=0;i<4;i++){let j=(i+1)%4;quad(A[i],A[j],B[j],B[i],i%2?col:col.map((q,k)=>k===3?q:q*.77))}}
 const sq=(x,y,z,r)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*r,y+j*r,z]);
 function deck(z,r,thick){let a=sq(0,0,z,r),b=sq(0,0,z+thick,r);quad(...b,light);for(let i=0;i<4;i++){let j=(i+1)%4;quad(a[i],a[j],b[j],b[i],i%2?iron:dark);beam(b[i],b[j],.85,light)}}
 function lattice(levels,center,mainWidth){let old=null;for(let [z,r,half] of levels){let [x,y]=center(r),now=sq(x,y,z,half);for(let i=0;i<4;i++){let j=(i+1)%4;beam(now[i],now[j],mainWidth*.58);if(old){beam(old[i],now[i],mainWidth);beam(old[i],now[j],mainWidth*.43);beam(old[j],now[i],mainWidth*.43)}}old=now}}
 for(let sx of [-1,1])for(let sy of [-1,1])lattice([[0,49,12],[15,43,10],[30,36,8],[44,29,7],[57,24,6],[73,19,5],[91,14,4],[115,8,3]],r=>[sx*r,sy*r],2.0);
 // Open arches under the first platform; two bowed braces per face.
 for(let side=0;side<4;side++){const p=(u,z)=>side===0?[u,-39,z]:side===1?[39,u,z]:side===2?[u,39,z]:[-39,u,z];let last=null;for(let i=0;i<=12;i++){let u=-48+i*8,z=7+35*Math.sqrt(Math.max(0,1-(u/48)**2)),q=p(u,z);if(last)beam(last,q,1.9);last=q}}
 deck(57,33,4);deck(115,19,4);
 lattice([[119,0,15],[140,0,13],[162,0,11],[184,0,9],[206,0,7.3],[228,0,5.5],[250,0,4.5],[273,0,4]],()=>[0,0],1.25);
 deck(276,7,3.8);deck(284,5.3,4);lattice([[288,0,3],[300,0,2],[312,0,1.2]],()=>[0,0],.9);beam([0,0,310],[0,0,330],1.1,light);return true
}
function w3BuildingTriangles(s){
 const status=w3Get('w3buildingstatus'),d=s.detail;
 if(!s.buildings||!d||d.mpp>9){if(status)status.textContent=!s.buildings?'3D buildings off.':'Zoom in to street / neighborhood scale.';return []}
 w3ArchitectRequest(s);
 const key=[s.geoReady,s.archRevision,d.lat,d.lon,d.mpp,d.ref,d.yaw,d.tilt,s.w,s.h,s.terrain,s.terrainExag,d.dem?.z,d.dem?.tiles.size,d.usgsDEM?.key,s.mapStyle,s.dragging].join('|');
 if(s.buildCache?.key===key)return s.buildCache.tris;
 let candidates=[],seen=new Set(),b=w3LocalBounds(s,.14),eiffelDist=w3LocalOffset(d,W3_EIFFEL.lat,W3_EIFFEL.lon),nearEiffel=Math.hypot(eiffelDist.e,eiffelDist.n)<Math.max(900,s.w*d.mpp*2.5);
 for(let f of s.geoFeatures||[]){if(f.layer!=='building'||f.hide3d||!Number.isFinite(f.height)||f.height<=0||f.height>1000)continue;
  for(let path of f.paths){let ring=path.slice();if(ring.length>2&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1])ring.pop();ring=ring.filter((p,i)=>i===0||Math.hypot(p[0]-ring[i-1][0],p[1]-ring[i-1][1])>1e-9);if(ring.length<3)continue;
   let la=ring.reduce((a,p)=>a+p[0],0)/ring.length,lo=d.lon+w3Wrap(ring.reduce((a,p)=>a+p[1],0)/ring.length-d.lon);if(la>b.north||la<b.south||lo<b.west||lo>b.east)continue;
   if(nearEiffel){let off=w3LocalOffset(W3_EIFFEL,la,lo);if(Math.hypot(off.e,off.n)<91&&f.height>10)continue}
   let id=[la.toFixed(6),lo.toFixed(6),f.height].join(':');if(seen.has(id))continue;seen.add(id);
   let h=w3LocalHeight(s,la,lo),p=w3LocalPoint(s,la,lo,h,true);if(p.behind||p.x< -s.w*.65||p.x>s.w*1.65||p.y< -s.h*.65||p.y>s.h*1.65)continue;
   let area=w3BuildingArea(ring,la,lo);if(area>=0)continue;
   candidates.push({ring,h,la,lo,area,height:f.height,min:Math.min(f.height,Math.max(0,f.minHeight||0)),colour:f.colour,score:Math.hypot(p.x-s.w/2,p.y-s.h/2)})
  }
 }
 candidates.sort((a,b)=>a.score-b.score);
 const limit=s.dragging?260:1250,tris=[];let count=0,tagged=0,lattice=false;
 const vertex=(co,alt,col,material,uv=[0,0,0,0])=>({lat:co[0],lon:co[1],h:alt,p:w3LocalPoint(s,co[0],co[1],alt,true),surfaceColor:col,surfaceField:[0,0,0,0],material,facade:uv});
 // Retain triangles crossing the edge of the view if their vertices remain in
 // front of the near plane. The depth buffer handles occlusion.
 const add=v=>{let p=v.map(q=>q.p);if(p.every(q=>!q.behind)&&w3VisiblePolygon(s,p,4))tris.push({v,p,d:p.reduce((a,q)=>a+q.d,0)/3,building:true})};
 for(let f of candidates.slice(0,limit)){
  let arch=w3ArchitectureMatch(s,f),t=arch?.t||{};if(arch){f.ring=arch.p;tagged++}
  let known=w3ArchNumber(t.height),levels=w3ArchNumber(t['building:levels']),roofLevels=w3ArchNumber(t['roof:levels']),minH=w3ArchNumber(t.min_height);if(Number.isFinite(known)&&known>0&&known<1000)f.height=known;else if(Number.isFinite(levels)&&levels>0&&levels<200)f.height=levels*3.1+(Number.isFinite(roofLevels)?roofLevels*2.7:0);
  if(Number.isFinite(minH))f.min=w3Clamp(minH,0,f.height);if(f.height-f.min<.5)continue;
  let {ring,h,height,min}=f,ex=Math.max(1,s.terrainExag),base=h+min/ex,shape=w3ArchRoof(f,t),eave=h+(height-shape.rh)/ex,top=co=>eave+shape.relief(co)/ex;
  let seed=Math.abs(Math.sin(f.la*872.3+f.lo*138.3)*4567.432)%1,palette=[[.74,.71,.66,1],[.67,.65,.60,1],[.75,.74,.70,1],[.60,.61,.59,1],[.81,.78,.71,1],[.68,.70,.71,1]],wallCol=w3ArchColor(t['building:colour']||t['building:color']||f.colour,palette[Math.floor(seed*palette.length)]),roofCol=w3ArchColor(t['roof:colour']||t['roof:color'],seed>.67?[.49,.42,.37,1]:seed>.35?[.48,.51,.52,1]:[.62,.58,.54,1]);
  const floor=Number.isFinite(levels)&&levels>0?w3Clamp((height-shape.rh-min)/levels,2.4,5):3.25,spacing=height>45?3.4:2.7,detail=d.mpp<3&&!s.dragging?1:0;
  const roofMat=shape.rh===0&&s.mapStyle==='satellite'?2:1;
  for(let i=0;i<ring.length;i++){let j=(i+1)%ring.length,a=ring[i],b=ring[j],e=w3LocalOffset({lat:a[0],lon:a[1]},b[0],b[1]),mag=Math.hypot(e.e,e.n)||1,shade=.70+.30*w3Clamp((e.n*.65-e.e*.76)/mag+.5,0,1),col=wallCol.map((v,k)=>k===3?1:v*shade),ts=[0,1];
   for(let [dim,val] of shape.cuts){let A=shape.local(a)[dim]-val,B=shape.local(b)[dim]-val;if(A*B<-1e-10)ts.push(A/(A-B))}ts.sort((a,b)=>a-b);
   for(let k=0;k<ts.length-1;k++){let ta=ts[k],tb=ts[k+1];if(tb-ta<1e-6)continue;let A=[a[0]+(b[0]-a[0])*ta,a[1]+(b[1]-a[1])*ta],B=[a[0]+(b[0]-a[0])*tb,a[1]+(b[1]-a[1])*tb],mat=detail&&mag>2.1&&height-min>2.4?3:1,uv=(u,z)=>[u*mag/spacing,(z-base)*ex/floor,seed,height>45?1:0],v0=vertex(A,base,col,mat,uv(ta,base)),v1=vertex(B,base,col,mat,uv(tb,base)),v2=vertex(B,top(B),col,mat,uv(tb,top(B))),v3=vertex(A,top(A),col,mat,uv(ta,top(A)));add([v0,v1,v2]);add([v0,v2,v3])}
  }
  for(let ids of w3BuildingEarclip(ring)){if(!shape.rh){add(ids.map(i=>vertex(ring[i],top(ring[i]),roofCol,roofMat)));continue}let polys=[ids.map(i=>ring[i])];for(let [dim,val] of shape.cuts)polys=polys.flatMap(p=>shape.split(p,dim,val));for(let poly of polys){
   // A center sample reveals crown/dome/hip facets even for triangular roofs.
   let co=poly.reduce((a,p)=>[a[0]+p[0]/poly.length,a[1]+p[1]/poly.length],[0,0]),center=vertex(co,top(co),roofCol,roofMat);
   for(let j=0;j<poly.length;j++){let a=poly[j],b=poly[(j+1)%poly.length],q=w3LocalOffset({lat:a[0],lon:a[1]},b[0],b[1]),r=w3LocalOffset({lat:a[0],lon:a[1]},co[0],co[1]),dh=(top(b)-top(a))*ex,dr=(top(co)-top(a))*ex,X=dh*r.n-q.n*dr,Y=q.n*r.e-q.e*r.n,Z=q.e*dr-dh*r.e,sgn=Y<0?-1:1,lit=w3Clamp(.68+.32*sgn*(X*-.58+Y*.78+Z*-.23)/(Math.hypot(X,Y,Z)||1),.45,1);
    let col=roofCol.map((c,k)=>k===3?1:c*lit);add([vertex(a,top(a),col,roofMat),vertex(b,top(b),col,roofMat),{...center,surfaceColor:col}])
   }
  }}count++;
 }
 if(nearEiffel)lattice=w3EiffelTriangles(s,add,vertex);
 if(status)status.textContent=count||lattice?[count.toLocaleString()+' mapped structures',tagged?tagged+' OSM-tagged geometries':'estimated architectural detail',lattice?'Eiffel Tower · open lattice model':'','Roofs and façades may be illustrative.'].filter(Boolean).join(' · '):s.geoReady?'No mapped building geometry in this view.':'Loading mapped building geometry…';
 s.buildCache={key,tris,count};return tris
}
function w3BuildingFallback(s,ctx,triangles){
 for(let t of triangles.slice().sort((a,b)=>a.d-b.d)){let c=t.v[0].surfaceColor;w3Path(ctx,t.p,'rgb('+c.slice(0,3).map(v=>Math.round(v*255)).join(',')+')',null)}
}
