'use strict';
// Independent display controls. Compass is an instrument, not a map annotation.
function w3HideStreetRaster(s){return (s.mapStyle==='map'||s.mapStyle==='hybrid')&&(!s.labels||!s.mapLabels)}
function w3WireScene(s){
 let previousKind;const sync=()=>{let master=w3Get('w3alllabels');master.checked=s.labels;w3Get('w3maplabels').checked=s.mapLabels;w3Get('w3scalelabels').checked=s.scaleLabels;w3Get('w3maplabels').disabled=!s.labels;w3Get('w3scalelabels').disabled=!s.labels;let b=w3Get('w3labels');b.textContent='Labels: '+(s.labels?'on':'off');b.setAttribute('aria-pressed',String(s.labels));s.geoCache=null;s.groundCache=null;if(s.detail)s.detail.cache=null;if(s.view==='globe'&&!s.detail&&previousKind&&previousKind!==w3GlobeKind(s))w3LoadGlobe();previousKind=w3GlobeKind(s);w3Request()};
 const toggle=()=>{s.labels=!s.labels;sync()};
 w3Get('w3labels').onclick=toggle;
 w3Get('w3alllabels').onchange=e=>{s.labels=e.target.checked;sync()};
 w3Get('w3maplabels').onchange=e=>{s.mapLabels=e.target.checked;sync()};
 w3Get('w3scalelabels').onchange=e=>{s.scaleLabels=e.target.checked;sync()};
 w3Get('w3buildings').onchange=e=>{s.buildings=e.target.checked;if(s.detail)s.detail.cache=null;s.buildCache=null;s.geoRequestCamera=null;w3Request()};
 w3Get('w3north').onclick=()=>w3NorthReset(s);
 w3Get('w3northlock').onchange=e=>{s.northLock=e.target.checked;if(s.northLock)w3NorthReset(s)};
 sync()
}
function w3NorthReset(s){
 if(s.detail){s.detail.yaw=0;s.detail.cache=null}else if(s.view==='region'){s.yaw=0;s.groundCache=null}
 w3HeadingUI(s);w3Request()
}
function w3HeadingUI(s){
 const yaw=s.detail?.yaw??(s.view==='globe'?0:s.yaw),bearing=(360-w3Deg(yaw)%360)%360,rose=w3Get('w3rose'),read=w3Get('w3bearing');if(!rose||!read)return;
 const heading=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(bearing/22.5)%16],str=heading+' · '+String(Math.round(bearing)%360).padStart(3,'0')+'°';
 const rot='rotate('+w3Deg(yaw).toFixed(2)+'deg)';if(rose.style.transform!==rot)rose.style.transform=rot;if(read.textContent!==str)read.textContent=str;
}
function w3LayerLegend(s,k){
 const m=W3_MODES[k],r=W3_READABLE[k],values=k==='cloud'&&!s.section?[[0,'#152b3a'],[25,'#526675'],[50,'#8d9da7'],[75,'#cbdae1'],[100,'#f0f5fc']]:m.scale.map((col,i)=>{let v=m.min+(m.max-m.min)*i/(m.scale.length-1);return [wxConvert(v,m.units).value.toFixed(wxPrecision(w3ModeUnit(k),k==='precipitation'?2:0)),col]});
 if(k==='wind'&&s.motion&&!s.section)return '<div class="w3-legend-head"><strong>Wind vectors · direction and altitude</strong><span class="w3-badge forecast">MODEL</span></div><p>Green: lower air · blue: middle air · violet: upper air. Arrow length indicates speed. Turn Motion off for speed-colored vectors.</p>';
 return '<div class="w3-legend-head"><strong>'+esc(m.label)+'</strong><span class="w3-badge forecast">MODEL</span></div>'+w3ScaleHTML(values,w3ModeUnit(k)+(k==='precipitation'?' / hour':''))+'<div class="w3-words">'+r.slice(0,3).map(t=>'<span>'+esc(t)+'</span>').join('')+'</div><p>'+esc(r[3].replace('°F',wxUnit('°F')).replace('in hPa','in '+wxUnit('hPa')))+'</p>'
}
function w3MultiSummary(s){
 if(!s.layers.size){w3Get('w3legend').innerHTML='';w3Get('w3help').textContent='Select a weather layer to view model guidance.';return}if(s.layers.size===1)return;
 w3Get('w3legend').innerHTML='<div class="w3-active-layers">'+[...s.layers].map(k=>'<span>'+esc(W3_MODES[k].label)+'</span>').join('')+'</div>';
 w3Get('w3help').textContent='Layers are drawn together. Translucent overlapping fields may mix colors; toggle one layer at a time for an exact color-scale reading. Summary below: '+W3_MODES[s.mode].label+'.';
}
// Blend surface quantities in order, with lower opacity when several are shown.
function w3GroundWeather(s,lat,lon){
 if(!s.data||s.view!=='region'||!s.modelVisible)return [0,0,0,0];
 let q=w3GPSLocation(s,{latitude:lat,longitude:lon});if(!q?.inside)return [0,0,0,0];
 let out=[0,0,0,0],active=w3Active(s).filter(k=>['precipitation','pressure','cape'].includes(k));
 for(const k of active){let m=W3_MODES[k],v=w3SampleSurface(s,q.x,q.z,m.var);if(v===null||(k==='precipitation'&&v<.003))continue;let c=w3SurfaceRGBA(w3Color(m,v,s.modelOpacity*(active.length>1?.30:.62))),a=c[3],alpha=a+out[3]*(1-a);for(let i=0;i<3;i++)out[i]=(c[i]*a+out[i]*out[3]*(1-a))/alpha;out[3]=alpha}return out
}

function w3ImageryKind(b){
 if(b.south>=33.8&&b.north<=36.6&&b.west>=-84.35&&b.east<=-75.3)return 'ncortho';
 if(b.south>=41.2&&b.north<=51.2&&b.west>=-5.25&&b.east<=8.35)return 'frortho';
 return b.south>=24&&b.north<=50&&b.west>=-125&&b.east<=-66?'usgs':'eox'
}
function w3IGNCredit(){return '<a href="https://cartes.gouv.fr/" target="_blank" rel="noopener">© IGN France / Géoplateforme orthophotos</a>'}
function w3NCCredit(){return '<a href="https://www.nconemap.gov/pages/imagery" target="_blank" rel="noopener">NC OneMap / NC CGIA &amp; NC 911 Board</a>'}
