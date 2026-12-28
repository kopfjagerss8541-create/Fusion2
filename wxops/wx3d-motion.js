'use strict';
// All directions are derived from the actual forecast wind components, never
// from static radar colors or motion of the illustrative cloud sprites.
const W3_FLOW_COLORS={'10m':'#62f0e2',925:'#71f3c8',850:'#71f3c8',700:'#79d5ff',500:'#79d5ff',300:'#e2b2ff',250:'#e2b2ff',200:'#e2b2ff'};
function w3FlowLevels(s){
 if(s.motionLevel!=='auto')return [s.motionLevel==='10m'?'10m':+s.motionLevel];
 if(w3HasLayer(s,'wind')||['cloud','temperature','humidity'].includes(s.mode)){
  if(s.level!=='all'&&!s.section)return [+s.level];
  if(w3HasLayer(s,'wind')&&s.view==='region'&&!s.detail&&!s.section)return W3_LEVELS;
  return [850,700,300];
 }
 return s.mode==='precipitation'?[700]:['10m'];
}
function w3FlowName(l){return l==='10m'?'Surface · '+wxFormatted(10,'m'):wxPressureLevel(l)}
function w3FlowWind(i,l){
 let k=l==='10m'?'10m':l+'hPa',speed=w3At(i,'wind_speed_'+k),from=w3At(i,'wind_direction_'+k);
 if(speed===null||from===null||l!=='10m'&&w3Height(i,l)===null)return null;
 let a=w3Rad(from+180);return {e:Math.sin(a)*speed,n:Math.cos(a)*speed,speed,dir:(from+180)%360};
}
function w3FlowAt(s,x,z,l){
 if(!s.data||Math.abs(x)>1||Math.abs(z)>1)return null;
 let u=(x+1)/2*(W3_N-1),v=(z+1)/2*(W3_N-1),c=Math.min(W3_N-2,Math.floor(u)),r=Math.min(W3_N-2,Math.floor(v)),a=u-c,b=v-r;
 let ix=[r*W3_N+c,r*W3_N+c+1,(r+1)*W3_N+c,(r+1)*W3_N+c+1],weights=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b],e=0,n=0,total=0;
 ix.forEach((i,j)=>{let w=w3FlowWind(i,l);if(w){e+=w.e*weights[j];n+=w.n*weights[j];total+=weights[j]}});
 if(total<.65)return null;
 e/=total;n/=total;return {e,n,speed:Math.hypot(e,n),dir:(w3Deg(Math.atan2(e,n))+360)%360};
}
function w3FlowCompass(v){return v.speed<.8?'calm':['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(v.dir/22.5)%16]}
function w3WireMotion(s){
 let toggle=w3Get('w3motiontoggle'),level=w3Get('w3motionlevel'),animate=w3Get('w3motionanim');
 toggle.onclick=()=>{if(!w3HasLayer(s,'wind'))return;s.motion=!s.motion;toggle.textContent='➜ Motion: '+(s.motion?'on':'off');toggle.setAttribute('aria-pressed',String(s.motion));if(s.view==='region'&&w3HasLayer(s,'wind'))w3Update();else{w3FlowUI(s);w3Request()}};
 level.onchange=e=>{s.motionLevel=e.target.value;if(!s.motion)toggle.click();w3FlowUI(s);w3Request()};
 animate.onchange=e=>{s.animate=e.target.checked;w3Get('w3anim').checked=s.animate;w3Request()};
}
function w3FlowUI(s){
 let cloud=w3HasLayer(s,'cloud'),wind=w3HasLayer(s,'wind'),cloudButton=w3Get('w3cloudanim'),toggle=w3Get('w3motiontoggle');
 if(cloudButton){cloudButton.hidden=!cloud||!s.modelVisible||s.view!=='region'||s.section;let value='Cloud motion: '+(s.cloudAnimate?'on':'off'),pressed=String(s.cloudAnimate);if(cloudButton.textContent!==value)cloudButton.textContent=value;if(cloudButton.getAttribute('aria-pressed')!==pressed)cloudButton.setAttribute('aria-pressed',pressed)}
 let anim=w3Get('w3anim'),animLabel=w3Get('w3animlabel');if(anim){anim.checked=cloud?s.cloudAnimate:s.animate;anim.disabled=cloud&&s.section}if(animLabel){let label=cloud?'Animate cloud movement':'Animate weather movement';if(animLabel.textContent!==label)animLabel.textContent=label}
 if(toggle)toggle.hidden=!wind||!s.modelVisible;
 let bar=w3Get('w3flowbar'),caption=w3Get('w3flowcaption'),key=w3Get('w3flowkey');if(!bar||!caption||!key)return;bar.hidden=!wind||s.fullscreen;if(!wind){s.flowUIKey='';return}
 bar.classList.toggle('w3-flow-off',!s.motion);let levels=w3FlowLevels(s),projected=!!s.detail||s.view==='globe'||s.section||!w3Atmospheric(s),center=s.detail?{latitude:s.detail.lat,longitude:s.detail.lon}:s.view==='globe'?{latitude:s.glat,longitude:s.glon}:null,q=center?w3GPSLocation(s,center):null;
 let inside=!center||q?.inside,read=levels.map(l=>[l,inside?(center?w3FlowAt(s,q.x,q.z,l):w3FlowWind(s.selected,l)):null]);
 let name=s.motionLevel!=='auto'?'Selected-altitude airflow':s.mode==='cloud'?'Estimated cloud-level flow':s.mode==='precipitation'?'Precipitation steering wind': 'Model airflow';
 let msg=!s.motion?'Motion arrows hidden.':s.view==='region'&&!s.modelVisible?'Model overlay is hidden.':!s.data?'Waiting for forecast wind data…':!inside?'Outside loaded forecast region — select a place to load local winds.':read.some(([,w])=>w)?name+' · '+(center?'map center':'selected sample')+(projected?' · projected onto ground':''):'No valid wind values at selected altitude.';
 let markup=s.motion?read.map(([l,w])=>'<span class="w3-flow-item" style="--flow-color:'+W3_FLOW_COLORS[l]+'"><b>➜ '+w3FlowName(l)+'</b> '+(w?(w.speed<.8?'Calm':w3FlowCompass(w)+' '+wxFormatted(w.speed,'mph')):'—')+'</span>').join('')+'<small>Arrowhead = direction toward; longer arrows = faster wind. Green = lower · blue = middle · violet = upper air. Forecast airflow, not observed cloud, radar or front tracks.</small>':'';
 if(s.flowUIKey!==msg+markup){s.flowUIKey=msg+markup;caption.textContent=msg;key.innerHTML=markup}
}
function w3FlowArrow(s,ctx,a,b,w,l,seed,compact=false){
 if(a?.behind||b?.behind||!a||!b||!Number.isFinite(a.x+b.x+a.y+b.y)||w.speed<.8)return;
 let dx=b.x-a.x,dy=b.y-a.y,mag=Math.hypot(dx,dy);if(mag<.0001)return;
 let length=compact?w3Clamp(10+w.speed*.52,12,32):w3Clamp(19+w.speed*.65,22,68);
 dx=dx/mag*length;dy=dy/mag*length;
 let p={x:a.x-dx*.43,y:a.y-dy*.43},tip={x:a.x+dx*.57,y:a.y+dy*.57};
 if(!w3VisiblePolygon(s,[p,tip],5))return;
 let angle=Math.atan2(dy,dx),size=compact?6:8,head=[tip,{x:tip.x-size*Math.cos(angle-.55),y:tip.y-size*Math.sin(angle-.55)},{x:tip.x-size*Math.cos(angle+.55),y:tip.y-size*Math.sin(angle+.55)}];
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';w3Line(ctx,p,tip,'#071824dd',5);w3Path(ctx,head,'#071824', '#071824',3);let color=W3_FLOW_COLORS[l];w3Line(ctx,p,tip,color,2.5);w3Path(ctx,head,color,null);
 if(s.animate){let f=(s.phase*(.3+w.speed/100)+seed*.137)%1;ctx.beginPath();ctx.arc(p.x+dx*f,p.y+dy*f,compact?2:2.7,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill()}
 ctx.restore();
}
function w3FlowDraw(s,ctx){
 w3FlowUI(s);if(!w3HasLayer(s,'wind')||!s.motion||!s.data||s.view==='region'&&!s.modelVisible)return;
 let levels=w3FlowLevels(s),arrows=[];
 if(s.detail){
  // Ground-projected arrows at the terrain's geographic positions allow the
  // airflow to be read even when cloud altitude is above the close-up camera.
  let nx=s.w<500?3:4,ny=s.h<450?3:4;
  for(let r=0;r<ny;r++)for(let c=0;c<nx;c++){
   let x=s.w*(.12+.76*(c+.5)/nx),y=s.h*(.19+.65*(r+.5)/ny),hit=w3LocalGroundHit(s,x,y);if(!hit)continue;let [lat,lon]=hit,q=w3GPSLocation(s,{latitude:lat,longitude:lon});if(!q?.inside)continue;
   // Stagger different altitudes to keep arrowheads distinguishable.
   for(let [j,l] of levels.entries()){
    let shift=(j-(levels.length-1)/2)*35,hit2=w3LocalGroundHit(s,x+shift,y+(j%2)*13);if(!hit2)continue;let [la,lo]=hit2,q2=w3GPSLocation(s,{latitude:la,longitude:lo}),w=q2?.inside?w3FlowAt(s,q2.x,q2.z,l):null;if(!w||w.speed<.8)continue;
    let distance=s.detail.mpp*35,la2=la+w.n/w.speed*distance/W3_MDEG,lo2=lo+w.e/w.speed*distance/(W3_MDEG*w3LocalScale(la)),a=w3LocalPoint(s,la,lo,w3LocalHeight(s,la,lo),true),b=w3LocalPoint(s,la2,lo2,w3LocalHeight(s,la2,lo2),true);
    w3FlowArrow(s,ctx,a,b,w,l,r*nx+c+j*5,levels.length>1);
   }
  }
 }else if(s.view==='globe'){
  // Loaded regional samples only; never suggest global coverage of local data.
  for(let i of (s.globeZoom<3?[12]:[0,2,4,10,12,14,20,22,24]))for(let [j,l] of levels.entries()){
   let p=s.points[i],w=w3FlowWind(i,l);if(!p||!w||w.speed<.8)continue;let a=w3GProject(s,p.lat,p.lon);if(a.d<.08||!w3VisiblePolygon(s,[a],40))continue;
   let la=p.lat+w.n/w.speed*.13,lo=p.lon+w.e/w.speed*.13/w3LocalScale(p.lat),b=w3GProject(s,la,lo),shift=(j-(levels.length-1)/2)*25;
   a.x+=shift;b.x+=shift;w3FlowArrow(s,ctx,a,b,w,l,i+j*5,true);
  }
 }else{
    // Cross-sections use a map-projected direction so arrows are not confused
  // with vertical motion along the profile.
  for(let i of [0,2,4,10,12,14,20,22,24])for(let l of levels){
   let p=s.points[i],w=w3FlowWind(i,l);if(!p||!w||w.speed<.8)continue;

   let h=(l==='10m'||s.section||!w3Atmospheric(s))?w3GroundHeight(s,p.x,p.z)*(s.terrain?s.terrainExag:0)+10:w3Height(i,l);if(h===null)continue;
   let a=w3Pro(s,p.x,w3Y(h),p.z),b=w3Pro(s,p.x+w.e/w.speed*.14,w3Y(h),p.z-w.n/w.speed*.14);
   arrows.push({a,b,w,l,i});
  }
  arrows.sort((a,b)=>a.a.d-b.a.d);for(let {a,b,w,l,i} of arrows)w3FlowArrow(s,ctx,a,b,w,l,i,levels.length>1);
 }
}
