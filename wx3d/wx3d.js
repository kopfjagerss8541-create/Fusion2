'use strict';
// WeatherLab 3D. Real point-sampled GFS pressure-level guidance in a
// perspective scene, with separate observed radar imagery and globe navigation.
const W3_N=5, W3_LEVELS=[925,850,700,500,300,250,200], W3_MODES={
 cloud:{label:'Model clouds',var:'cloud_cover',units:'%',min:0,max:100,scale:['#152b3a','#607c92','#f0f5fc'],help:'Cloud shapes visualize forecast cloud cover at pressure surfaces. They drift along the wind at each altitude; motion is accelerated for readability and is not a tracked or time-accurate cloud trajectory. Shapes are illustrative, not observed clouds, cloud genera or measured storm volumes.'},
 wind:{label:'Wind vectors',var:'wind_speed',units:' mph',min:0,max:160,scale:['#4cd8d5','#99e576','#f8cf57','#ee657d'],help:'Arrows point in the direction the modeled wind travels. Length and color represent speed; animated pulses show direction, not a forecast particle trajectory. Compare levels for wind shear.'},
 temperature:{label:'Air temperature',var:'temperature',units:'°F',min:-90,max:110,scale:['#9c73d9','#518bd8','#4ad6db','#e8ed87','#f4ab58','#e0554f'],help:'Temperature on pressure-level surfaces. Each surface uses the modeled geopotential height, not a fixed altitude. Warm/cold gradients are clues to air masses, not definitive front positions.'},
 humidity:{label:'Relative humidity',var:'relative_humidity',units:'%',min:0,max:100,scale:['#a45b33','#e3b875','#4dafbe','#5ae2da','#ecffff'],help:'Relative humidity at pressure levels. High humidity can favor clouds when air is saturated; RH alone is not a direct observation of cloud or precipitation.'},
 precipitation:{label:'Rain / snow amount',var:'precipitation',units:' in',min:0,max:.5,scale:['#143149','#32b6b4','#58ce74','#efdb55','#f08b53','#e34786'],help:'Color on the ground represents modeled hourly liquid-equivalent precipitation, including melted snow. It is a forecast amount, not radar intensity, snow depth or storm height. No vertical rain height is inferred.'},
 pressure:{label:'Sea-level pressure',var:'pressure_msl',units:' hPa',min:970,max:1050,scale:['#aa6edb','#628cce','#4acdd0','#e1de7a','#ec865e'],help:'Surface mean sea-level pressure; low and high pressure gradients can aid synoptic identification. This is not an analyzed front map.'},
 cape:{label:'Instability / CAPE',var:'cape',units:' J/kg',min:0,max:3500,scale:['#233744','#41c1c6','#62d480','#ead456','#ef8b54','#d65069'],help:'Model convective available potential energy, an estimate of potential buoyancy. CAPE alone does not imply a thunderstorm or severe weather.'},
 terrain:{label:'Terrain relief',var:'elevation',units:' m',min:0,max:3500,scale:['#426d50','#75935b','#b4a16c','#bcaaa0','#f2eeea'],help:'Real elevation samples from Mapzen/AWS terrain tiles, rendered as a shaded 3D mesh. Colors in elevation style show altitude above mean sea level. Water is flattened at sea level. Radar, if enabled, is independently draped over this terrain.'}
};
const W3_SURFACE=['temperature_2m','relative_humidity_2m','wind_speed_10m','wind_direction_10m','pressure_msl','precipitation','cape','cloud_cover','cloud_cover_low','cloud_cover_mid','cloud_cover_high'];
let w3=null;
function w3ModeValue(mode,v,dec){const m=W3_MODES[mode];return mode==='terrain'?wxAltitude(v):wxFormatted(v,m.units,dec??(mode==='precipitation'?2:0))}
function w3ModeUnit(mode){return mode==='terrain'?wxUnitPrefs.altitude:wxUnit(W3_MODES[mode].units)}
function w3UpdateUnitControls(s){
 const span=w3Get('w3span');if(span)for(const o of span.options){const n=Number(o.value),desc=n===5?'neighborhood imagery':n===10?'detailed imagery':n<=100?'local detail':n===200?'local':n<=800?'regional':n===1600?'synoptic':'continental';o.textContent=wxFormatted(n,'km',n<25?1:0)+' · '+desc}
 for(const id of ['w3level','w3motionlevel']){const select=w3Get(id);if(!select)continue;for(const o of select.options){const l=Number(o.value);if(!W3_LEVELS.includes(l))continue;const m=w3Height(s.selected,l);o.textContent=wxPressureLevel(l)+' · '+(m===null?'height unavailable':wxAltitude(m)+' MSL')}}
}
function w3RefreshUnits(){let s=w3;if(!s)return;s.geoCache=null;if(s.detail){s.detail.uiKey='';s.detail.cache=null}w3Update();if(s.hover)w3Hover(s.hover);w3Request()}
function w3Cleanup(){if(!w3)return;w3.dead=true;if(w3.loop)clearInterval(w3.loop);clearTimeout(w3.motionTimer);if(w3.raf)cancelAnimationFrame(w3.raf);if(w3.observer)w3.observer.disconnect();if(w3.abort)w3.abort.abort();if(w3.gpsUnsub)w3.gpsUnsub();clearTimeout(w3.hdTimer);clearTimeout(w3.geoTimer);w3LocalDispose(w3);w3ExitFullscreen(w3,true);w3=null}
const w3Get=id=>document.getElementById(id);
const w3Clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const w3Wrap=x=>((x+180)%360+360)%360-180;
const w3Rad=x=>x*Math.PI/180;
const w3Deg=x=>x*180/Math.PI;
const w3Valid=v=>typeof v==='number'&&Number.isFinite(v);
function w3Page(){
  const p=wxPlace(wxPrefs.place)?wxPrefs.place:{name:'Charlotte',admin1:'North Carolina',country:'United States',latitude:35.227,longitude:-80.843};
  if(!wxPlace(wxPrefs.place)){wxPrefs.place=p;wxSave()}
  w3={dead:false,place:p,span:800,mode:'cloud',layers:new Set(['cloud']),labels:true,mapLabels:true,scaleLabels:true,buildings:true,northLock:false,modelOpacity:.62,radarOpacity:.82,cutaway:false,hd:null,hdKey:'',hdGen:0,hdSig:'',hdTimer:null,camera:null,view:'region',lead:0,level:'all',yaw:-.49,tilt:.61,zoom:1,exag:1.2,panX:0,panY:0,gpanX:0,gpanY:0,panMode:false,dem:null,demState:'loading',demVersion:0,groundCache:null,groundTriangles:[],mapStyle:'hybrid',modelVisible:true,baseId:0,baseCache:{},globeBaseId:0,globeCache:{},fullscreen:false,terrainExag:1,dragging:false,hover:null,glon:p.longitude,glat:p.latitude,globeZoom:1,terrain:true,radar:false,warnings:false,warningData:null,warningLoading:false,section:false,sectionAxis:'ew',animate:true,cloudAnimate:true,cloudTime:0,cloudClock:null,motion:true,motionLevel:'auto',grid:true,selected:12,data:null,tiles:null,radarTiles:null,globalTiles:null,loadId:0,phase:0,projected:[],lastFrame:0,loading:false};
  main.innerHTML=head('Weather operations','3D Weather','Explore Earth and the vertical structure of the atmosphere using live forecast data, real geographic imagery and independently sourced radar.')+
  '<div class="w3-root" id="w3root">'+wxControls()+
  '<div class="w3-toolbar" id="w3toolbar"><button class="tab active" id="w3region">Regional atmosphere</button><button class="tab" id="w3globe">3D Earth navigator</button><div class="w3-toolbar-links"><button class="secondary" data-go="maps">2D weather maps</button><button class="secondary" data-go="maps/satellite">Weather satellite</button><button class="secondary" data-go="alerts">Official alerts</button></div><button class="secondary w3-fullbtn" id="w3fullscreen" aria-pressed="false" title="Expand map to fill the screen">⛶ Full screen</button></div><div class="w3-basemapbar" id="w3basemapbar"><div class="w3-basemapgroup" role="group" aria-label="Map background"><span>Map background</span><button data-w3base="hybrid" aria-pressed="true">Map</button><button data-w3base="satellite" aria-pressed="false">Satellite</button><button data-w3base="relief" aria-pressed="false">Terrain</button></div><div class="w3-fulltools"><button id="w3labels" class="secondary" aria-pressed="true" title="Toggle all scene annotations, including map names, altitude and pressure">Labels: on</button><button id="w3gps" class="secondary w3-gpsbutton">◎ Locate me</button><button id="w3fit" class="secondary" title="Fit scene to screen">Fit view</button><button id="w3modeltoggle" class="secondary w3-regionalonly" aria-pressed="true">Model overlay: on</button><button id="w3side" class="secondary" aria-pressed="false" title="Look horizontally across 3D terrain and atmospheric layers">Side view</button><button id="w3cloudanim" class="secondary w3-cloudanim" aria-pressed="true" title="Animate cloud movement using modeled winds">Cloud motion: on</button><button id="w3motiontoggle" class="secondary" aria-pressed="true" title="Show modeled air and cloud movement">➜ Motion: on</button><button id="w3showcontrols" class="secondary w3-fullonly" aria-expanded="false">Controls</button><button id="w3showlegend" class="secondary w3-fullonly w3-regionalonly" aria-expanded="false">Legend</button></div></div>'+
  '<div class="w3-layout"><div class="w3-mainstage"><div class="w3-viewport"><canvas class="w3-stage" id="w3canvas" tabindex="0" aria-label="Interactive 3D weather terrain. Drag to rotate, pan mode to move, scroll at pointer to zoom; tap sample to inspect."></canvas><div class="w3-overlay"><div class="w3-chip" id="w3placechip">'+esc(wxLabel(p))+'</div><div class="w3-chip" id="w3modechip">Forecast guidance</div></div><div class="w3-canvasfoot"><span id="w3basecredit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></span> · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo/GFS</a> · <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Terrain Tiles</a><span id="w3radarcredit"></span> · <a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OSM</a></div><div class="w3-basechip" id="w3basechip" role="status">Loading map background…</div><div class="w3-gpschip" id="w3gpschip" role="status">GPS off · tap Locate me</div><div class="w3-opacityquick w3-regionalonly"><label for="w3opacityquick">Model opacity <strong id="w3opacitypct">62%</strong></label><input type="range" id="w3opacityquick" min="10" max="100" value="62" step="2" aria-label="Model layer opacity"></div><button class="w3-heading" id="w3north" title="Reset heading to true north without changing zoom or tilt" aria-label="Reset heading to true north"><span class="w3-rose" id="w3rose"><span class="w3-northletter">N</span><span class="w3-eastletter">E</span><span class="w3-southletter">S</span><span class="w3-westletter">W</span><i class="w3-northneedle"></i></span><span class="w3-bearing" id="w3bearing">N · 000°</span><small>North reset</small></button><div class="w3-corner"><button id="w3zoomin" aria-label="Zoom in">+</button><button id="w3zoomout" aria-label="Zoom out">−</button><button id="w3pan" aria-label="Toggle pan mode" aria-pressed="false" title="Pan / move map">✥</button><button id="w3top" aria-label="Change 3D camera tilt" title="Tilt between oblique and near-overhead 3D views">◩</button><button id="w3reset" aria-label="Reset camera">⟳</button><button id="w3fullcorner" aria-label="Full screen" title="Full screen">⛶</button></div><div class="w3-detail-note" id="w3detailnote" hidden></div><div class="w3-hover" id="w3hover">Move over terrain to read elevation</div></div><div id="w3flowbar" class="w3-flowbar"><div class="w3-flow-main"><strong>➜ Weather movement</strong><span id="w3flowcaption">Waiting for model winds…</span></div><div class="w3-flow-controls"><label for="w3motionlevel">Wind altitude</label><select id="w3motionlevel"><option value="auto">Auto · weather layer</option><option value="10m">Surface · 10 m</option>'+W3_LEVELS.map(l=>'<option value="'+l+'">'+l+' hPa</option>').join('')+'</select><label class="w3-motion-animate"><input type="checkbox" id="w3motionanim" checked> Animate</label></div><div id="w3flowkey" class="w3-flow-key"></div></div><div class="w3-directlegend w3-regionalonly" id="w3directlegend"></div>'+
  '<div class="w3-status" id="w3status" role="status">Loading weather model samples…</div><div class="w3-timebox w3-regionalonly" id="w3timeline"><div><strong id="w3valid">Loading…</strong><small>Model valid time (UTC)</small></div><div><label for="w3time" class="wx-label">Forecast hour</label><input type="range" id="w3time" aria-label="Forecast lead hours" min="0" max="48" step="1" value="0"><div class="w3-times"><span>Now</span><span>+12h</span><span>+24h</span><span>+36h</span><span>+48h</span></div></div><div class="w3-controlsrow"><button class="secondary" id="w3prev" aria-label="Previous forecast hour">‹ Hour</button><button class="primary" id="w3play">Play</button><button class="secondary" id="w3next" aria-label="Next forecast hour">Hour ›</button></div></div>'+
  '<div class="w3-panel w3-regionalonly"><div class="w3-titlebar"><h2 id="w3legendtitle">Cloud layers</h2><span id="w3sourcebadge" class="layer-badge forecast">Model guidance</span></div><div id="w3legend" class="w3-key"></div><p id="w3help"></p><small>Regional grid: 25 sampled locations; values between points are visual interpolations. The vertical scale is exaggerated for visibility. Click a grid sample to inspect its exact values.</small><div id="w3summary" style="margin-top:12px"></div></div></div>'+
  '<aside class="w3-sidebar" id="w3controls"><div class="w3-panel"><h2>View controls</h2>'+wxUnitsMarkup()+'<div class="field"><label for="w3pitch">3D camera angle <strong id="w3pitchvalue">35°</strong></label><input id="w3pitch" type="range" min="0" max="78" value="35" step="1" aria-label="Camera angle above the horizon"><small>0° = complete side view · 78° = near overhead</small></div><div class="field w3-regionalonly"><label for="w3span">Region width</label><select id="w3span"><option value="5">5 km · neighborhood imagery</option><option value="10">10 km · detailed imagery</option><option value="25">25 km · local detail</option><option value="50">50 km · local detail</option><option value="100">100 km · local detail</option><option value="200">200 km · local</option><option value="400">400 km · regional</option><option value="800" selected>800 km · regional</option><option value="1600">1,600 km · synoptic</option><option value="3200">3,200 km · continental</option></select></div><div class="field w3-regionalonly"><label for="w3exag">Atmosphere vertical scale</label><input id="w3exag" aria-label="Vertical exaggeration" type="range" min=".4" max="2" value="1.2" step=".1"><small id="w3exagtext">1.2× visual height</small></div><div class="field w3-regionalonly"><label for="w3terrainexag">Terrain relief exaggeration</label><input id="w3terrainexag" type="range" min="1" max="4" step=".25" value="1"><small id="w3terrainexagtext">1× relative to atmosphere scale</small></div><div class="field w3-regionalonly"><label for="w3mapstyle">Ground appearance</label><select id="w3mapstyle"><option value="hybrid">Map + shaded terrain</option><option value="satellite">Satellite / aerial imagery + terrain</option><option value="relief">Elevation colors + shaded terrain</option><option value="map">Map without hillshade</option></select></div><div id="w3demstatus" class="w3-demstatus w3-regionalonly">Loading elevation data…</div><div class="w3-geokey" aria-label="Geographic map reference"><strong>Map reference</strong><div><span><i class="w3-georoad"></i> Roads</span><span><i class="w3-geowater"></i> Rivers &amp; water</span><span><i class="w3-geoboundary"></i> Boundaries</span><span><i class="w3-geopeak">▲</i> Peaks</span></div><small id="w3geostatus" role="status">Loading geographic reference…</small></div><div class="w3-visibility"><strong>Scene visibility</strong><label class="w3-check"><input type="checkbox" id="w3alllabels" checked> All scene labels</label><label class="w3-check"><input type="checkbox" id="w3maplabels" checked> Geographic names &amp; road labels</label><label class="w3-check"><input type="checkbox" id="w3scalelabels" checked> Altitude &amp; pressure rulers</label><label class="w3-check"><input type="checkbox" id="w3buildings" checked> 3D buildings</label><small id="w3buildingstatus" role="status">Zoom in to see mapped footprints, architectural roofs and façades. Detail is estimated where source tags are missing. <a href="https://wiki.openstreetmap.org/wiki/Simple_3D_Buildings" target="_blank" rel="noopener">OSM building data</a>.</small><label class="w3-check"><input type="checkbox" id="w3northlock"> Keep north up</label></div><label class="w3-check w3-regionalonly"><input type="checkbox" id="w3cutaway"> Show terrain cutaway edges</label><div class="w3-gpscontrols"><strong>Device location</strong><p id="w3gpsdetail" role="status">GPS off. Location is requested only with your permission.</p><button class="secondary" id="w3gpsstop" hidden>Stop GPS</button></div><p id="w3gestures">Drag to orbit and tilt. Scroll at the pointer or pinch around your fingers to zoom there. Use the pan button or Shift + drag to move the view. Tap terrain to inspect the nearest model point.</p><button class="secondary w3-regionalonly" id="w3refresh" style="margin-top:10px;width:100%">Refresh forecast</button></div>'+
  '<div class="w3-panel w3-regionalonly"><h2>Weather layers</h2><small>Toggle any combination. Each active layer has its own legend.</small><div class="w3-layerlist">'+Object.entries(W3_MODES).map(([k,m])=>'<button class="w3-layer '+(k==='cloud'?'active':'')+'" data-w3mode="'+k+'">'+esc(m.label)+'</button>').join('')+'</div><div class="field" id="w3levelbox"><label for="w3level">Pressure level</label><select id="w3level"><option value="all">All levels · layered atmosphere</option>'+W3_LEVELS.map(l=>'<option value="'+l+'">'+l+' hPa</option>').join('')+'</select></div><div id="w3sectionbox"><label class="w3-check"><input id="w3section" type="checkbox"> Vertical atmospheric cross-section</label><div class="field" id="w3axisbox" hidden><label for="w3axis">Section direction through selected point</label><select id="w3axis"><option value="ew">West to east</option><option value="ns">North to south</option></select></div></div><label class="w3-check"><input id="w3terrain" type="checkbox" checked> Real 3D terrain relief</label><label class="w3-check"><input id="w3grid" type="checkbox" checked> Show model points and altitude scale</label><label class="w3-check"><input id="w3anim" type="checkbox" checked> <span id="w3animlabel">Animate cloud movement</span></label><label class="w3-check"><input id="w3radar" type="checkbox"> Latest observed U.S. radar</label><div id="w3radarstatus"></div><label class="field">Radar opacity<input type="range" id="w3radaropacity" min=".15" max="1" step=".05" value=".82" aria-label="Radar opacity"></label><label class="w3-check"><input id="w3warnings" type="checkbox"> Current NWS warning polygons</label><div id="w3warningstatus"></div><small>Radar reflects latest available observations, not forecast-hour radar; hidden automatically at future leads.</small></div>'+
  '<div class="w3-panel"><h2>Read the atmosphere</h2><p>Use the model to see how wind, temperature, moisture and pressure change with altitude. Compare observed radar with model guidance and verify severe weather with official warnings.</p><div class="buttons" style="margin-top:12px"><button class="secondary" data-go="learn">Meteorology lessons</button><button class="secondary" data-go="radar">Radar interpretation</button></div></div></aside></div>'+
  '<div id="w3inspect" class="w3-regionalonly"></div><div class="tip">This is a regional model-based 3D visualization, not a verified storm reconstruction or flight/weather safety product. Radar is a two-dimensional observation draped onto the map. Source models and radar coverage may differ. Use official NWS alerts and forecasts for hazardous weather.</div></div>';
  wxUnitBind();wireLinks();wxWireLocation(p=>{w3.place=p;w3.glon=p.longitude;w3.glat=p.latitude;w3UpdatePlaceUI();w3Switch('region');w3Load()});
  const s=w3, c=w3Get('w3canvas');s.canvas=c;s.ctx=c.getContext('2d',{alpha:false});
  if(!s.ctx){w3Get('w3status').textContent='3D canvas unavailable on this device.';return}
  w3Get('w3gps').onclick=w3GPSCenter;w3Get('wxgeo').onclick=w3GPSCenter;w3Get('w3gpsstop').onclick=wxGPSStop;s.gpsUnsub=wxGPSListen(w3GPSUI);wxGPSAuto();w3Get('w3fit').onclick=()=>{w3LocalDispose(s);w3SyncBaseUI();s.zoom=s.globeZoom=1;s.panX=s.panY=s.gpanX=s.gpanY=0;w3Request()};w3Get('w3opacityquick').oninput=e=>{s.modelOpacity=+e.target.value/100;w3Get('w3opacitypct').textContent=e.target.value+'%';w3Request()};w3Get('w3radaropacity').oninput=e=>{s.radarOpacity=+e.target.value;w3Request()};w3Get('w3cutaway').onchange=e=>{s.cutaway=e.target.checked;w3Request()};w3Get('w3region').onclick=()=>w3Switch('region');w3Get('w3globe').onclick=()=>w3Switch('globe');
  w3Get('w3span').onchange=e=>{s.span=+e.target.value;w3Load()};w3Get('w3refresh').onclick=()=>w3Load(true);
  w3Get('w3exag').oninput=e=>{s.exag=+e.target.value;w3Get('w3exagtext').textContent=s.exag.toFixed(1)+'× visual height';w3Request()};
  w3Get('w3terrainexag').oninput=e=>{s.terrainExag=+e.target.value;w3Get('w3terrainexagtext').textContent=String(s.terrainExag)+'× relative to atmosphere scale';w3TerrainStatus();w3Request()};w3Get('w3mapstyle').onchange=e=>w3SetBase(e.target.value);$$('[data-w3base]').forEach(b=>b.onclick=()=>w3SetBase(b.dataset.w3base));w3Get('w3modeltoggle').onclick=()=>{s.modelVisible=!s.modelVisible;w3SyncBaseUI();w3Update()};w3Get('w3fullscreen').onclick=w3ToggleFullscreen;w3Get('w3fullcorner').onclick=w3ToggleFullscreen;w3Get('w3showcontrols').onclick=()=>w3FullscreenPanel('controls');w3Get('w3showlegend').onclick=()=>w3FullscreenPanel('legend');s.fullListener=()=>{if(s.fullscreen&&s.nativeFull&&document.fullscreenElement!==w3Get('w3root'))w3ExitFullscreen(s)};document.addEventListener('fullscreenchange',s.fullListener);s.fullKey=e=>{if(e.key==='Escape'&&s.fullscreen&&!s.nativeFull){e.preventDefault();w3ExitFullscreen(s)}};document.addEventListener('keydown',s.fullKey);w3Get('w3pan').onclick=()=>{s.panMode=!s.panMode;w3Get('w3pan').setAttribute('aria-pressed',String(s.panMode));s.canvas.classList.toggle('is-pan',s.panMode)};
  w3Get('w3level').onchange=e=>{s.level=e.target.value;w3Update()};w3Get('w3time').oninput=e=>w3SetLead(+e.target.value);
  w3Get('w3prev').onclick=()=>w3SetLead(s.lead-1);w3Get('w3next').onclick=()=>w3SetLead(s.lead+1);
  w3Get('w3play').onclick=()=>{if(s.loop){clearInterval(s.loop);s.loop=null;w3Get('w3play').textContent='Play'}else{w3Get('w3play').textContent='Pause';s.loop=setInterval(()=>w3SetLead(s.lead===48?0:s.lead+1),850)}};
  $$('[data-w3mode]').forEach(b=>b.onclick=()=>{const mode=b.dataset.w3mode;if(s.layers.has(mode)){s.layers.delete(mode);if(mode==='terrain'&&s.mapStyle==='relief')w3SetBase(s.previousBase||'satellite')}else{s.layers.add(mode);s.mode=mode;s.modelVisible=true;if(mode==='terrain'){s.previousBase=s.mapStyle;w3SetBase('relief')}}if(!s.layers.has(s.mode))s.mode=[...s.layers].at(-1)||'cloud';s.groundCache=null;if(s.detail)s.detail.cache=null;w3SyncBaseUI();w3Update()});
  w3Get('w3terrain').onchange=e=>{s.terrain=e.target.checked;w3TerrainStatus();w3Legend();w3Request()};w3Get('w3grid').onchange=e=>{s.grid=e.target.checked;w3Legend();w3Request()};w3Get('w3anim').onchange=e=>{if(w3HasLayer(s,'cloud')){s.cloudAnimate=e.target.checked;s.cloudClock=null;w3FlowUI(s)}else{s.animate=e.target.checked;w3Get('w3motionanim').checked=s.animate}w3Request()};
  w3Get('w3section').onchange=e=>{s.section=e.target.checked;w3Update()};w3Get('w3axis').onchange=e=>{s.sectionAxis=e.target.value;w3Update()};w3Get('w3warnings').onchange=e=>{s.warnings=e.target.checked;if(s.warnings&&(!s.warningData||Date.now()-s.warningTime>300000))w3LoadWarnings();w3Update()};
  w3Get('w3radar').onchange=e=>{s.radar=e.target.checked;if(s.radar&&(!s.radarTiles||Date.now()-s.radarTiles.created>300000))w3LoadRadar();w3Update()};
  w3Get('w3zoomin').onclick=()=>w3Zoom(1.2,s.pointer?.x,s.pointer?.y);w3Get('w3zoomout').onclick=()=>w3Zoom(1/1.2,s.pointer?.x,s.pointer?.y);
  w3Get('w3top').onclick=()=>{let tilt=s.detail?.tilt??s.tilt;w3SetPitch(s,tilt<.12?.64:tilt>1.1?.64:1.30)};
  w3Get('w3side').onclick=()=>w3SetPitch(s,(s.detail?.tilt??(s.view==='region'?s.tilt:1))<.015?.64:0);
  w3Get('w3pitch').oninput=e=>w3SetPitch(s,w3Rad(+e.target.value));
  w3Get('w3cloudanim').onclick=()=>{s.cloudAnimate=!s.cloudAnimate;s.cloudClock=null;w3FlowUI(s);w3Request()};
  w3Get('w3reset').onclick=()=>{w3LocalDispose(s);w3SyncBaseUI();s.yaw=s.northLock?0:-.49;s.tilt=.61;s.zoom=1;s.globeZoom=1;s.panX=s.panY=s.gpanX=s.gpanY=0;s.glon=s.place.longitude;s.glat=s.place.latitude;w3Request()};
  w3GeoWire(s);w3WireScene(s);w3WireMotion(s);w3WireCanvas(s);s.observer=new ResizeObserver(()=>w3Request());s.observer.observe(c);
  w3Update();w3Load();
}
function w3UpdatePlaceUI(){
 const s=w3;if(!s)return;w3Get('w3placechip').textContent=wxLabel(s.place);
 // Native weather controls can be rebuilt without destroying the scene.
 let box=w3Get('wxcity');if(box)box.value=s.place.name||'Selected point';
 const pl=w3Get('wxlocation');if(pl){pl.innerHTML='<strong>'+esc(wxLabel(s.place))+'</strong><small>'+esc(wxCoord(s.place))+'</small><button class="secondary" id="wxsave">'+(wxPrefs.saved.some(x=>wxSame(x,s.place))?'Saved ✓':'Save location')+'</button>'}
 const results=w3Get('wxsearchresults');if(results)results.innerHTML='';
 wxWireLocation(p=>{if(!w3)return;w3.place=p;w3.glon=p.longitude;w3.glat=p.latitude;w3UpdatePlaceUI();w3Switch('region');w3Load()});w3Get('wxgeo').onclick=w3GPSCenter;
}
function w3Switch(view){let s=w3;if(!s)return;if(s.view!==view)w3ClearHD(s);s.view=view;w3Get('w3root').classList.toggle('w3-globemode',view==='globe');w3Get('w3globe').classList.toggle('active',view==='globe');w3Get('w3region').classList.toggle('active',view==='region');if(view==='globe'){if(s.loop){clearInterval(s.loop);s.loop=null;w3Get('w3play').textContent='Play'}w3Get('w3modechip').textContent='Earth navigator';w3Get('w3gestures').textContent='Drag to rotate Earth. Click a visible location to load its 3D regional forecast.';w3Get('w3hover').textContent='Click a visible location';w3Get('w3status').textContent='Choose a visible location to explore a regional atmosphere. Map imagery supports latitudes to 85°; weather regions to 78°.';w3LoadGlobe();w3SyncBaseUI();w3Request()}else{w3Get('w3hover').textContent='Hover terrain to read elevation';w3Get('w3gestures').textContent='Drag to orbit and tilt. Scroll at the pointer or pinch around your fingers to zoom there. Use the pan button or Shift + drag to move the view. Tap terrain to inspect the nearest model point.';w3LoadMap(s,s.loadId);w3SyncBaseUI();w3Update()}}
function w3Bounds(p,span){const la=w3Clamp(+p.latitude,-78,78),lo=+p.longitude,dy=Math.min(span/2/111.195,Math.min(82-la,la+82)),dx=Math.min(79,span/2/(111.195*Math.max(.16,Math.cos(w3Rad(la)))));return {north:la+dy,south:la-dy,west:lo-dx,east:lo+dx,la,lo}}
function w3Coords(b,x,z){return [b.north-(z+1)/2*(b.north-b.south),b.west+(x+1)/2*(b.east-b.west)]}
function w3Grid(b){let arr=[];for(let r=0;r<W3_N;r++)for(let c=0;c<W3_N;c++){let x=2*c/(W3_N-1)-1,z=2*r/(W3_N-1)-1,[lat,lon]=w3Coords(b,x,z);arr.push({x,z,lat,lon:w3Wrap(lon),lonRaw:lon})}return arr}
function w3Status(str,bad=false){let e=w3Get('w3status');if(e){e.textContent=str;e.classList.toggle('error',bad)}}
async function w3Load(keepDetail=false){
 const s=w3;if(!s||s.dead)return;if(!keepDetail)w3LocalDispose(s);
 let id=++s.loadId;s.loading=true;s.data=null;s.tiles=null;s.radarTiles=null;s.bounds=w3Bounds(s.place,s.span);let key=[s.bounds.north,s.bounds.south,s.bounds.west,s.bounds.east].join(',');if(s.boundsKey!==key){s.boundsKey=key;s.panX=s.panY=0;s.zoom=1;s.dem=null;s.demState='loading';s.demVersion++;s.groundCache=null;s.baseCache={};w3ClearHD(s)} s.points=w3Grid(s.bounds);s.selected=12;s.lead=0;if(s.abort)s.abort.abort();s.abort=new AbortController();
 let touch=s.abort,timeout=setTimeout(()=>touch.abort(),25000);
 w3Get('w3time').value=0;w3Get('w3valid').textContent='Loading…';w3Get('w3inspect').innerHTML='';w3Status('Loading 25 regional forecast sample columns…');w3Get('w3summary').innerHTML='';w3Request();w3LoadMap(s,id);if(!s.dem)w3LoadDEM(s,id);else w3TerrainStatus();if(s.radar)w3LoadRadar();
 const vars=[...W3_SURFACE,...W3_LEVELS.flatMap(l=>['temperature','relative_humidity','cloud_cover','wind_speed','wind_direction','geopotential_height'].map(x=>x+'_'+l+'hPa'))];
 try{
 const url=WX_ENDPOINT+'?'+new URLSearchParams({latitude:s.points.map(p=>p.lat.toFixed(5)).join(','),longitude:s.points.map(p=>p.lon.toFixed(5)).join(','),hourly:vars.join(','),models:'gfs_seamless',forecast_days:'3',timezone:'GMT',temperature_unit:'fahrenheit',wind_speed_unit:'mph',precipitation_unit:'inch'});
 let res=await fetch(url,{signal:touch.signal});let d=await res.json();if(!res.ok)throw Error(d.reason||'HTTP '+res.status);if(!Array.isArray(d)||d.length!==s.points.length||!d.some(x=>x.hourly?.time?.length))throw Error('Missing regional forecast data');
 if(w3!==s||id!==s.loadId)return;
 let now=new Date().toISOString().slice(0,13),h=d[12].hourly||d[0].hourly;let first=h.time.findIndex(x=>x.slice(0,13)>=now);if(first<0)first=0;
 s.data=d;s.first=first;s.loading=false;w3Status('25 locations loaded · NOAA GFS guidance via Open-Meteo · '+W3_LEVELS.length+' pressure levels');w3Update();
 }catch(e){if(w3!==s||id!==s.loadId)return;s.loading=false;s.data=null;w3Status('Model data unavailable: '+String(e.message||'network error').slice(0,190)+'. The map can still be explored; no synthetic forecast is displayed.',true);w3Request();w3Get('w3inspect').innerHTML=''}finally{clearTimeout(timeout)}
}
function w3At(i,k,lead=w3?.lead||0){let s=w3,d=s?.data?.[i],h=d?.hourly;if(!h)return null;let j=Math.max(0,s.first+lead),v=h[k]?.[j];return w3Valid(v)?v:null}
function w3Elev(i){const e=w3?.data?.[i]?.elevation;return w3Valid(e)?Math.max(0,e):0}
function w3Height(i,l){const key='geopotential_height_'+l+'hPa',raw=w3At(i,key),unit=String(w3?.data?.[i]?.hourly_units?.[key]||'').toLowerCase();if(raw===null)return null;let v=raw;if(unit==='ft'||unit.includes('feet')||unit.includes('foot'))v*=.3048;else if(unit==='km')v*=1000;else if(unit!=='m'&&!unit.includes('metre')&&!unit.includes('meter')&&unit!=='gpm')return null;return v>=w3Elev(i)-10?v:null}
function w3ValTime(){let h=w3?.data?.[12]?.hourly||w3?.data?.[0]?.hourly;return h?.time?.[Math.min(h.time.length-1,(w3?.first||0)+(w3?.lead||0))]||null}
function w3SetLead(n){if(!w3)return;w3.lead=w3Clamp(n,0,48);w3Get('w3time').value=w3.lead;w3Update()}
function w3Update(){
 let s=w3;if(!s||s.dead)return;
 let m=W3_MODES[s.mode],multi=w3Atmospheric(s);$$('[data-w3mode]').forEach(b=>{let on=w3HasLayer(s,b.dataset.w3mode);b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});w3Get('w3levelbox').hidden=!multi||s.section;w3Get('w3sectionbox').hidden=!multi;w3Get('w3axisbox').hidden=!s.section;w3Get('w3legendtitle').textContent=s.layers.size?s.layers.size>1?'Combined forecast layers':m.label:'No active forecast layers';w3Get('w3sourcebadge').textContent=s.mode==='terrain'?'Terrain elevation':'Model guidance';w3Get('w3sourcebadge').className='layer-badge '+(s.mode==='terrain'?'observed':'forecast');w3UpdateUnitControls(s);w3Get('w3legend').innerHTML=s.mode==='wind'&&s.motion&&!s.section?'<span style="color:#71f3c8">➜ Lower air</span><span style="color:#79d5ff">➜ Middle air</span><span style="color:#e2b2ff">➜ Upper air</span>':'<span>'+esc(w3ModeValue(s.mode,m.min))+'</span><div class="w3-gradient" style="background:linear-gradient(90deg,'+m.scale.join(',')+')"></div><span>'+esc(w3ModeValue(s.mode,m.max))+'</span>';w3Get('w3help').textContent=s.mode==='wind'&&s.motion&&!s.section?'Motion arrows identify altitude by color; length and moving pulses indicate speed and direction toward. Turn Motion off to view the original speed-colored vectors.':s.section&&multi?'Vertical cross-section through the selected point, '+(s.sectionAxis==='ew'?'west to east':'north to south')+'. Colors interpolate the actual '+m.label.toLowerCase()+' samples between pressure surfaces. '+(s.mode==='wind'?'In cross-section view, colors show wind speed rather than arrows.':'')+' '+m.help:m.help;
 if(s.view==='region'){w3Get('w3modechip').textContent=(s.radar&&s.lead===0?'Radar observed'+(s.modelVisible?' + ':' · '):'')+(s.modelVisible?'Model guidance':'Model overlay hidden');w3Get('w3placechip').textContent=wxLabel(s.place);let t=w3ValTime();w3Get('w3valid').textContent=t?t.replace('T',' ')+'Z':s.loading?'Loading…':'No model data';if(!s.loading&&s.data)w3Status('25 forecast sample columns · '+wxFormatted(s.span,'km',s.span<25?1:0)+' nominal width · '+(s.lead===0?'current model hour':'+'+s.lead+' h forecast')+' · pressure-surface heights above mean sea level');}
 w3Get('w3radarcredit').innerHTML=s.radar&&s.lead===0?' · <a href="https://mesonet.agron.iastate.edu/docs/nexrad_composites/" target="_blank" rel="noopener">IEM/NWS radar</a>':'';
 if(s.radar){w3Get('w3radarstatus').innerHTML='<small>'+esc(s.lead?'Radar hidden at future time.':s.radarTiles?.loaded?'Latest radar mosaic; CONUS coverage only.':s.radarTiles?.done?'Radar imagery unavailable for this extent.':'Loading radar imagery…')+'</small>'}else w3Get('w3radarstatus').innerHTML='';
 w3WarningStatus();w3Legend();w3MultiSummary(s);w3FlowUI(s);w3TerrainStatus();w3SyncBaseUI();w3GPSUI(wxGPS);if(s.data){w3Summary();w3Inspect()}else if(s.mode==='terrain'&&s.dem)w3Summary();if(!s.layers.size)w3Get('w3summary').innerHTML='';w3Request();
}
function w3Summary(){
 let s=w3,m=W3_MODES[s.mode],vals=[];
 if(['cloud','wind','temperature','humidity'].includes(s.mode)){let levels=s.level==='all'||s.section?W3_LEVELS:[+s.level];let ids=s.section?(s.sectionAxis==='ew'?Array.from({length:W3_N},(_,i)=>Math.floor(s.selected/W3_N)*W3_N+i):Array.from({length:W3_N},(_,i)=>i*W3_N+s.selected%W3_N)):s.points.map((_,i)=>i);for(let i of ids)for(let l of levels){const v=w3At(i,m.var+'_'+l+'hPa');if(v!==null&&w3Height(i,l)!==null)vals.push(v)}}else for(let i=0;i<s.points.length;i++){let v=s.mode==='terrain'?w3Elev(i):w3At(i,m.var);if(v!==null)vals.push(v)}
 if(s.mode==='terrain'&&s.dem)vals=Array.from(s.dem.heights).filter(Number.isFinite).map(v=>Math.max(0,v));let d=s.mode==='precipitation'?2:0;w3Get('w3summary').innerHTML=vals.length?'<div class="w3-detailgrid">'+wxMetric('Minimum',w3ModeValue(s.mode,Math.min(...vals),d))+wxMetric('Maximum',w3ModeValue(s.mode,Math.max(...vals),d))+wxMetric('Samples',String(vals.length))+(s.mode==='terrain'?wxMetric('Source',s.dem?'DEM':'Model elevation'):wxMetric('Lead','+'+s.lead+' h'))+'</div>':'<p>No valid data for this model product or level.</p>';
}
// Real geographic raster layers. The images are projected in triangles onto
// the terrain and globe; no pixel colors are interpreted as weather values.
function w3Merc(lat,lon,z){let n=256*2**z,l=w3Rad(w3Clamp(lat,-85.05112878,85.05112878));return [(lon+180)/360*n,(1-Math.asinh(Math.tan(l))/Math.PI)/2*n]}
function w3TileImage(url){return new Promise(resolve=>{let done=false,timer=setTimeout(()=>finish(null),12500);function finish(img){if(done)return;done=true;clearTimeout(timer);resolve(img)}function load(cors){let im=new Image;if(cors)im.crossOrigin='anonymous';im.onload=()=>finish(im);im.onerror=()=>{if(cors&&!done)load(false);else finish(null)};im.src=url}load(true)})}
const W3_GIBS='https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/';
function w3TileURL(kind,z,x,y,legacy=false){
 if(kind==='radar')return 'https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/'+z+'/'+x+'/'+y+'.png';
 if(kind==='eox')return 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/GoogleMapsCompatible/'+z+'/'+y+'/'+x+'.jpg';
 if(kind==='frortho')return 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX='+z+'&TILEROW='+y+'&TILECOL='+x+'&FORMAT=image/jpeg';
 if(kind==='ncortho')return 'https://services.nconemap.gov/secure/rest/services/Imagery/t_Orthoimagery_Latest/ImageServer/tile/'+z+'/'+y+'/'+x;
 if(kind==='usgs')return 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/'+z+'/'+y+'/'+x;
 if(kind==='nasa'||kind==='nasarelief')return W3_GIBS+(kind==='nasa'?'BlueMarble_NextGeneration':'BlueMarble_ShadedRelief_Bathymetry')+'/default/'+(legacy?'EPSG3857_500m':'GoogleMapsCompatible_Level8')+'/'+z+'/'+y+'/'+x+'.jpeg';
 return 'https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png';
}
function w3TileExtent(bounds,z){let [x0,y0]=w3Merc(bounds.north,bounds.west,z),[x1,y1]=w3Merc(bounds.south,bounds.east,z),minx=Math.floor(x0/256),miny=Math.max(0,Math.floor(y0/256)),maxx=Math.ceil(x1/256)-1,maxy=Math.min(2**z-1,Math.ceil(y1/256)-1);return {minx,miny,maxx,maxy,nx:maxx-minx+1,ny:maxy-miny+1}}
async function w3Texture(bounds,z,kind,valid,callback){
 let e=w3TileExtent(bounds,z);while(e.nx*e.ny>42&&z>0)e=w3TileExtent(bounds,--z);
 let {minx,miny,maxx,maxy,nx,ny}=e;if(nx<1||ny<1||nx*ny>42)return null;
 const canv=document.createElement('canvas');canv.width=nx*256;canv.height=ny*256;const cx=canv.getContext('2d');if(!cx)return null;const tex={canvas:canv,z,x:minx*256,y:miny*256,loaded:0,total:nx*ny,done:false,created:Date.now(),kind};callback(tex);
 let jobs=[];for(let y=miny;y<=maxy;y++)for(let x=minx;x<=maxx;x++){let wrap=((x%(2**z))+2**z)%(2**z);jobs.push((async()=>{let img=await w3TileImage(w3TileURL(kind,z,wrap,y));if(!img&&valid()&&(kind==='nasa'||kind==='nasarelief'))img=await w3TileImage(w3TileURL(kind,z,wrap,y,true));if(img&&valid()){let ox=(x-minx)*256,oy=(y-miny)*256;cx.drawImage(img,ox,oy,256,256);
 // Some aerial mosaics encode missing coverage as an opaque pure-black mask.
 // Reveal the next available imagery or terrain only for large no-data regions.
 if(kind==='usgs'||kind==='ncortho'||kind==='frortho'){try{let im=cx.getImageData(ox,oy,256,256),d=im.data,n=0;for(let i=0;i<d.length;i+=4)if(d[i]===0&&d[i+1]===0&&d[i+2]===0)n++;if(n>800){for(let i=0;i<d.length;i+=4)if(d[i]===0&&d[i+1]===0&&d[i+2]===0)d[i+3]=0;cx.putImageData(im,ox,oy);tex.holes=(tex.holes||0)+1}}catch{}}
 tex.loaded++;w3Request()}})())}
 await Promise.all(jobs);tex.done=true;if(valid()){callback(tex);w3Request()}return tex;
}
function w3MapZoom(span){return w3Clamp(Math.round(Math.log2(40075/span*2.3)),2,16)}
function w3RegionKind(s){if(s.mapStyle==='relief')return 'relief';if(s.mapStyle!=='satellite')return 'map';let b=s.bounds;return b?w3ImageryKind(b):'eox'}
function w3GlobeKind(s){return s.mapStyle==='satellite'||w3HideStreetRaster(s)?'nasa':s.mapStyle==='relief'?'nasarelief':'map'}
function w3LoadMap(s,id){
 if(!s.bounds)return;let kind=w3RegionKind(s),key=++s.baseId;
 s.tiles=null;s.baseUnderlay=null;if(kind==='relief'){w3SyncBaseUI();w3Request();return}
 let valid=()=>w3===s&&s.loadId===id&&s.baseId===key;
 const underlay=(t)=>{if(!valid()||!['usgs','ncortho','frortho'].includes(kind)||!t?.loaded||!t.holes&&t.loaded>=t.total)return;w3Texture(s.bounds,Math.min(13,w3MapZoom(s.span)),'eox',valid,u=>{if(valid()){s.baseUnderlay=u;w3SyncBaseUI();w3Request()}})};
 let cached=s.baseCache[kind];if(cached?.done&&cached.loaded){s.tiles=cached;underlay(cached);w3SyncBaseUI();w3Request();return}
 const load=(k)=>w3Texture(s.bounds,Math.min(w3MaxTileZoom(k),w3MapZoom(s.span)),k,valid,t=>{if(valid()){s.tiles=t;if(t.done&&t.loaded)s.baseCache[kind]=t;w3SyncBaseUI();w3Request()}});
 load(kind).then(t=>{if(valid()&&['usgs','eox','ncortho','frortho'].includes(kind)&&!t?.loaded)load(kind==='eox'?'nasa':'eox');else underlay(t)});
}
function w3LoadRadar(){let s=w3,id=s.loadId;if(!s.bounds)return;w3Texture(s.bounds,Math.min(9,w3MapZoom(s.span)),'radar',()=>w3===s&&s.loadId===id,t=>{if(w3===s&&id===s.loadId){s.radarTiles=t;w3Update()}})}
function w3LoadGlobe(){let s=w3,kind=w3GlobeKind(s),key=++s.globeBaseId;let cache=s.globeCache[kind];s.globalTiles=null;
 if(cache?.done&&cache.loaded){s.globalTiles=cache;w3SyncBaseUI();w3Request();return}
 w3Texture({north:85,south:-85,west:-180,east:180},2,kind,()=>w3===s&&s.globeBaseId===key&&w3GlobeKind(s)===kind,t=>{if(w3===s&&s.globeBaseId===key&&w3GlobeKind(s)===kind){s.globalTiles=t;if(t.done&&t.loaded)s.globeCache[kind]=t;w3SyncBaseUI();w3Request()}});
}
function w3SetBase(style){let s=w3;if(!s)return;let prev=s.mapStyle;if(prev!==style)w3ClearHD(s);s.mapStyle=style;if(style==='relief'&&s.view==='region'&&!s.terrain){s.terrain=true;w3Get('w3terrain').checked=true;w3TerrainStatus()}w3SyncBaseUI();if(prev!==style){if(s.view==='globe')w3LoadGlobe();else w3LoadMap(s,s.loadId)}w3Legend();w3Request()}
function w3SyncBaseUI(){
 let s=w3;if(!s)return;let globe=s.view==='globe',tex=globe?s.globalTiles:s.tiles,kind=globe?w3GlobeKind(s):w3RegionKind(s),active=s.mapStyle==='map'?'hybrid':s.mapStyle;
 $$('[data-w3base]').forEach(b=>{b.classList.toggle('active',b.dataset.w3base===active);b.setAttribute('aria-pressed',String(b.dataset.w3base===active))});
 w3Get('w3mapstyle').value=s.mapStyle;let mt=w3Get('w3modeltoggle');mt.textContent='Model overlay: '+(s.modelVisible?'on':'off');mt.setAttribute('aria-pressed',String(s.modelVisible));
 let chosen=tex?.kind||kind,credit=chosen==='frortho'?w3IGNCredit():chosen==='ncortho'?w3NCCredit():chosen==='usgs'?'<a href="https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer" target="_blank" rel="noopener">Imagery: USGS National Map / USDA</a>':chosen==='eox'?w3EOXCredit():chosen==='nasa'||chosen==='nasarelief'?'<a href="https://earthdata.nasa.gov/" target="_blank" rel="noopener">NASA GIBS / ESDIS</a>':chosen==='relief'?'<a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen / AWS elevation</a>':'<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>';
 if(s.baseUnderlay?.loaded&&!globe&&s.mapStyle==='satellite')credit+=' · '+w3EOXCredit();if(s.hd?.loaded&&s.hd.kind!==chosen)credit+=' · '+(s.hd.kind==='eox'?w3EOXCredit():s.hd.kind==='usgs'?'<a href="https://www.usgs.gov/the-national-map">USGS National Map / USDA</a>':'');w3Get('w3basecredit').innerHTML=credit;
 let label=chosen==='frortho'?'IGN France aerial imagery':chosen==='ncortho'?'NC OneMap aerial imagery':chosen==='usgs'?'USGS aerial imagery':chosen==='eox'?'Sentinel-2 cloudless 2024':chosen==='nasa'?'NASA Blue Marble satellite':chosen==='nasarelief'?'NASA shaded relief globe':chosen==='relief'?'Elevation-colored 3D terrain':'Street map';
 let chip=w3Get('w3basechip');chip.textContent=(w3HideStreetRaster(s)&&!globe?'Label-free vector map':label)+(chosen==='relief'?(s.dem?' · actual DEM':s.demState==='unavailable'?' · detailed DEM unavailable':' · elevation loading'):tex?.done?(tex.loaded===0?' · imagery unavailable; terrain fallback':tex.loaded<tex.total?' · partial coverage':''): ' · loading…');
 if(s.mapStyle==='satellite'&&tex?.done&&tex.loaded)chip.textContent+=' · archived ground imagery';if(s.hd?.loaded){let lat=globe?s.glat:s.place.latitude,mpp=156543.03*Math.cos(w3Rad(lat))/2**s.hd.z;chip.textContent+=' · detail tiles ~'+(wxConvert(mpp,'m').value.toFixed(mpp>=10?0:1))+' '+wxUnit('m')+'/px (source varies)'}else if(s.hdPending)chip.textContent+=' · refining imagery…';if(s.detail){s.detail.uiKey='';w3LocalSync(s);}
}
function w3UV(tex,lat,lon){let p=w3Merc(lat,lon,tex.z),w=256*2**tex.z;if(tex.canvas.width<w)p[0]+=Math.round((tex.x+tex.canvas.width/2-p[0])/w)*w;return [p[0]-tex.x,p[1]-tex.y]}
function w3Tri(ctx,img,uv,p,overlap=0){
 // Affine mapping within a projected triangle. Subdivision approximates the
 // perspective transformation without requiring external WebGL libraries.
 let [a,b,c]=uv,[A,B,C]=p,den=a[0]*(b[1]-c[1])+b[0]*(c[1]-a[1])+c[0]*(a[1]-b[1]);if(Math.abs(den)<.001)return;
 let aa=(A.x*(b[1]-c[1])+B.x*(c[1]-a[1])+C.x*(a[1]-b[1]))/den,cc=(A.x*(c[0]-b[0])+B.x*(a[0]-c[0])+C.x*(b[0]-a[0]))/den,ee=(A.x*(b[0]*c[1]-c[0]*b[1])+B.x*(c[0]*a[1]-a[0]*c[1])+C.x*(a[0]*b[1]-b[0]*a[1]))/den;
 let bb=(A.y*(b[1]-c[1])+B.y*(c[1]-a[1])+C.y*(a[1]-b[1]))/den,dd=(A.y*(c[0]-b[0])+B.y*(a[0]-c[0])+C.y*(b[0]-a[0]))/den,ff=(A.y*(b[0]*c[1]-c[0]*b[1])+B.y*(c[0]*a[1]-a[0]*c[1])+C.y*(a[0]*b[1]-b[0]*a[1]))/den;
 ctx.save();ctx.beginPath();let mid={x:(A.x+B.x+C.x)/3,y:(A.y+B.y+C.y)/3},clip=[A,B,C].map(q=>{let d=Math.hypot(q.x-mid.x,q.y-mid.y)||1;return {x:q.x+(q.x-mid.x)/d*overlap,y:q.y+(q.y-mid.y)/d*overlap}});ctx.moveTo(clip[0].x,clip[0].y);ctx.lineTo(clip[1].x,clip[1].y);ctx.lineTo(clip[2].x,clip[2].y);ctx.closePath();ctx.clip();ctx.transform(aa,bb,cc,dd,ee,ff);ctx.drawImage(img,0,0);ctx.restore();
}
function w3Path(ctx,p,fill,stroke,width=1){ctx.beginPath();p.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));if(fill)ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function w3Line(ctx,a,b,color,width=1){w3Path(ctx,[a,b],null,color,width)}
function w3Text(ctx,t,x,y,color='#c8e9ee',size=12,align='left'){ctx.font='600 '+size+'px system-ui,sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(t,x,y)}
function w3Color(m,v,a=1){let f=w3Clamp((v-m.min)/(m.max-m.min),0,1)*(m.scale.length-1),i=Math.min(m.scale.length-2,Math.floor(f)),q=f-i;let r=m.scale[i],s=m.scale[i+1],rgb=[1,3,5].map(j=>Math.round(parseInt(r.slice(j,j+2),16)*(1-q)+parseInt(s.slice(j,j+2),16)*q));return 'rgba('+rgb.join(',')+','+a+')'}
function w3SetPitch(s,tilt){
 tilt=w3Clamp(tilt,0,1.36);
 if(s.view==='globe'&&!s.detail){
  let point=w3GlobeCoordsAt(s,s.w/2,s.h/2)||[s.glat,s.glon];w3LocalStart(s,point,Math.min(W3_LOCAL_ENTER,w3LocalMpp(s)),s.w/2,s.h/2)
 }
 if(s.detail){s.detail.tilt=tilt;s.detail.cache=null}else{s.tilt=tilt;s.groundCache=null}
 w3CameraUI(s);w3Request()
}
function w3CameraUI(s){
 const globe=s.view==='globe'&&!s.detail,tilt=s.detail?.tilt??s.tilt,angle=Math.round(w3Deg(tilt)),side=w3Get('w3side'),pitch=w3Get('w3pitch'),label=w3Get('w3pitchvalue');
 if(side){let value=!globe&&angle===0?'Side view · 0°':'Side view',pressed=String(!globe&&angle===0);if(side.textContent!==value)side.textContent=value;if(side.getAttribute('aria-pressed')!==pressed)side.setAttribute('aria-pressed',pressed)}
 if(pitch&&label){if(+pitch.value!==angle)pitch.value=angle;let value=globe?'Zoom to tilt':angle+'°';if(label.textContent!==value)label.textContent=value;pitch.disabled=globe}
}
function w3Request(){let s=w3;if(!s||s.dead||s.raf)return;clearTimeout(s.motionTimer);s.raf=requestAnimationFrame(t=>{s.raf=0;if(w3!==s||s.dead)return;w3Render(t);if(s.data&&s.modelVisible&&!s.dragging&&(w3CloudRunning(s)||w3HasLayer(s,'wind')&&s.animate&&s.view==='region')){s.motionTimer=setTimeout(()=>{if(w3===s&&!s.dead)w3Request()},w3CloudRunning(s)?32:65)}})}
function w3Fit(s){let c=s.canvas,r=c.getBoundingClientRect(),d=Math.min(2.5,window.devicePixelRatio||1,Math.sqrt(7000000/Math.max(1,r.width*r.height))),w=Math.max(1,Math.round(r.width)),h=Math.max(1,Math.round(r.height));if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}s.ctx.setTransform(d,0,0,d,0,0);s.w=w;s.h=h}
function w3Render(t){let s=w3;if(!s?.ctx)return;w3Fit(s);let ctx=s.ctx,w=s.w,h=s.h;s.lastFrame=t;s.phase=t/1000;w3CloudTick(s,t);w3CameraUI(s);w3HeadingUI(s);let g=ctx.createRadialGradient(w*.53,h*.34,8,w*.53,h*.50,w*.7);g.addColorStop(0,'#193f4d');g.addColorStop(.57,'#0b2433');g.addColorStop(1,'#050e19');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);if(s.detail){w3ArchitectRequest(s);w3LocalDraw(s,ctx);w3FlowDraw(s,ctx);w3GeoDraw(s,ctx,'labels');if(s.view==='region'&&s.detail.mpp>5)w3Scale(s,ctx);w3LocalGPS(s,ctx);w3GeoRequest(s);return}if(s.view==='globe')w3DrawGlobe(s,ctx,w,h);else{s.camera=w3Camera(s);w3DrawRegion(s,ctx,w,h)}w3FlowDraw(s,ctx);w3GeoDraw(s,ctx,'labels');w3Scale(s,ctx);w3DrawGPS(s,ctx);w3ScheduleHD(s);w3GeoRequest(s)}
function w3HasLayer(s,k){return s.layers?s.layers.has(k):s.mode===k}
function w3Active(s){return s.modelVisible?[...s.layers]:[]}
function w3Atmospheric(s){return w3Active(s).some(k=>['cloud','wind','temperature','humidity'].includes(k))}
function w3Raw(s,x,y,z){let cs=Math.cos(s.yaw),sn=Math.sin(s.yaw),a=cs*x-sn*z,b=sn*x+cs*z,cy=y-.52*s.exag,depth=b*Math.cos(s.tilt)+cy*Math.sin(s.tilt),up=cy*Math.cos(s.tilt)-b*Math.sin(s.tilt),persp=5.8/Math.max(2.5,5.8-depth);return {x:a*persp,y:-up*persp,d:depth}}
function w3Camera(s){
 let top=s.w<550?108:90,bottom=s.w<550?82:75,side=s.w<550?22:46,atm=w3Atmospheric(s),maxGround=(s.dem?.max??2000)*(s.terrain?s.terrainExag:0),ymax=w3Y(Math.max(atm?w3AltitudeTop(s):0,maxGround)),points=[];
 for(let x of [-1.13,1.13])for(let z of [-1.13,1.13])for(let y of [s.cutaway?-.025:0,ymax])points.push(w3Raw(s,x,y,z));
 let minx=Math.min(...points.map(p=>p.x)),maxx=Math.max(...points.map(p=>p.x)),miny=Math.min(...points.map(p=>p.y)),maxy=Math.max(...points.map(p=>p.y)),usableH=Math.max(120,s.h-top-bottom),scale=Math.min((s.w-side*2)/Math.max(.3,maxx-minx),usableH/Math.max(.20,maxy-miny))*.98;
 return {cx:s.w/2,cy:top+usableH/2,scale:Math.max(12,scale),mx:(minx+maxx)/2,my:(miny+maxy)/2}
}
function w3Pro(s,x,y,z){if(s.detail&&s.bounds){let [lat,lon]=w3Coords(s.bounds,x,z);return w3LocalPoint(s,lat,lon,y/(.105*s.exag)*1000)}let q=w3Raw(s,x,y,z),c=s.camera||{cx:s.w*.5,cy:s.h*.48,scale:Math.min(s.w/3.45,s.h/3.3),mx:0,my:0};return {x:c.cx+s.panX+(q.x-c.mx)*c.scale*s.zoom,y:c.cy+s.panY+(q.y-c.my)*c.scale*s.zoom,d:q.d}}
function w3Y(m){return m/1000*.105*w3.exag}
function w3ElevInterpolated(x,z){let s=w3;if(!s.terrain)return 0;if(s.detail&&s.bounds){let [lat,lon]=w3Coords(s.bounds,x,z);return w3LocalHeight(s,lat,lon)}let h=w3DEMValue(s,x,z);if(h!==null)return Math.max(0,h)*s.terrainExag;if(!s.data)return 0;let fx=w3Clamp((x+1)/2*(W3_N-1),0,W3_N-1),fz=w3Clamp((z+1)/2*(W3_N-1),0,W3_N-1),c=Math.min(W3_N-2,Math.floor(fx)),r=Math.min(W3_N-2,Math.floor(fz)),u=fx-c,v=fz-r;return ((1-u)*(1-v)*w3Elev(r*W3_N+c)+u*(1-v)*w3Elev(r*W3_N+c+1)+(1-u)*v*w3Elev((r+1)*W3_N+c)+u*v*w3Elev((r+1)*W3_N+c+1))*s.terrainExag}
function w3Ground(s,ctx){w3DrawTerrain(s,ctx)}
function w3AltitudeTop(s){const heights=s.data?W3_LEVELS.map(l=>w3Height(s.selected,l)).filter(Number.isFinite):[];return Math.max(13500,...heights.map(h=>h+650))}
function w3Scale(s,ctx){
 if(!s.labels||!s.scaleLabels||!s.grid||!w3Atmospheric(s)||s.view!=='region'||!s.points?.[s.selected])return;
 const pt=s.points[s.selected],max=w3AltitudeTop(s),proj=h=>w3Pro(s,pt.x,w3Y(h),pt.z),base=proj(0),top=proj(max);
 const left=s.w<500?72:86,right=s.w-(s.w<500?83:155),ymin=s.w<500?110:105,ymax=s.h-97;
 if(right-left<80||ymax-ymin<100)return;
 // Keep the axes fixed in screen space. At visible vertical scale the ruler uses
 // the selected model column projection; if that column leaves the viewport,
 // switch to an explicitly marked, proportional MSL profile.
 let fallback=base.behind||top.behind||!Number.isFinite(base.y+top.y)||base.y<ymin||top.y>ymax||top.y<ymin||base.y>ymax||base.y-top.y<100;
 const py=h=>fallback?ymax-(h/max)*(ymax-ymin):proj(h).y;
 const y0=py(0),yt=py(max);
 ctx.save();
 for(let x of [left,right])w3Line(ctx,{x,y:y0},{x,y:yt},'#a1d0daab',1.1);
 w3Text(ctx,fallback?'MSL profile':'MSL altitude',left-7,yt-12,'#bfe6ed',11,'right');
 w3Text(ctx,'Pressure',right+7,yt-12,'#ffe8be',11);
 let ticks=[];
 for(const tick of wxHeightTicks(max)){let y=py(tick.m);if(y<ymin||y>ymax||ticks.some(t=>Math.abs(t-y)<15))continue;ticks.push(y);w3Line(ctx,{x:left-7,y},{x:left,y},'#b1d9df',1);w3Text(ctx,tick.label,left-10,y,'#c5e5e8',11,'right')}
 let prev=-Infinity;
 if(s.data)for(let {l,h,y} of w3PressureLevels(s).map(l=>({l,h:w3Height(s.selected,l)})).filter(o=>o.h!==null).map(o=>({...o,y:py(o.h)})).sort((a,b)=>a.y-b.y)){
  if(y<ymin||y>ymax)continue;
  ctx.setLineDash([3,6]);w3Line(ctx,{x:left,y},{x:right,y},'#dfc78c45',.8);ctx.setLineDash([]);
  for(let x of [left,right]){ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fillStyle='#ffe3a2';ctx.fill()}
  let yy=Math.min(ymax,Math.max(y,prev+16));if(yy-prev<11)continue;prev=yy;
  const label=wxPressureLevel(l)+(s.w<500?'':' · '+wxAltitude(h)),size=s.w<500?11:12;ctx.font='600 '+size+'px system-ui';let tw=ctx.measureText(label).width;
  if(yy!==y)w3Line(ctx,{x:right,y},{x:right+5,y:yy},'#e2c894a0',.8);
  ctx.fillStyle='#092331e8';ctx.fillRect(right+4,yy-9,tw+6,18);w3Text(ctx,label,right+7,yy,'#ffe8be',size);
 }
 ctx.restore();
}
function w3PressureLevels(s){return s.level==='all'||s.section?W3_LEVELS:[+s.level]}
function w3DrawRegion(s,ctx,w,h,onlyAtmos=false){if(!onlyAtmos){w3Ground(s,ctx);w3GeoDraw(s,ctx,'lines');w3DrawWarnings(s,ctx);s.projected=[];}if(!s.bounds)return;
 let drawables=[];
 function add(depth,fn){drawables.push({depth,fn})}
 if(s.data&&s.modelVisible)for(const mode of w3Active(s)){let m=W3_MODES[mode];if(onlyAtmos&&['pressure','precipitation','cape','terrain'].includes(mode))continue;
  if(s.section&&['cloud','temperature','humidity','wind'].includes(mode)){w3CrossSection(s,ctx,add,m,mode)}else if(mode==='cloud'){w3CloudVolume(s,ctx,add)}else if(['temperature','humidity'].includes(mode)){
   for(let l of w3PressureLevels(s))for(let r=0;r<W3_N-1;r++)for(let c=0;c<W3_N-1;c++){
    let ids=[r*W3_N+c,r*W3_N+c+1,(r+1)*W3_N+c+1,(r+1)*W3_N+c],vals=ids.map(i=>w3At(i,m.var+'_'+l+'hPa')),hs=ids.map(i=>w3Height(i,l));if(vals.some(v=>v===null)||hs.some(v=>v===null))continue;let avg=vals.reduce((a,v)=>a+v,0)/4;if(mode==='cloud'&&avg<3)continue;
    let ps=ids.map((i,j)=>w3Pro(s,s.points[i].x,w3Y(hs[j]),s.points[i].z));if(ps.some(p=>p.behind))continue;let a=mode==='cloud'?w3Clamp(avg/100*.75,.025,.8):(s.layers.size>1?.23:s.level==='all'?.38:.74);
    add(ps.reduce((x,p)=>x+p.d,0)/4,()=>{w3Path(ctx,ps,w3Color(m,avg,a),mode==='cloud'?'rgba(210,235,242,'+a*.65+')':'#e2fbff35',.65);if(mode==='cloud'&&avg>20){let q=ps.reduce((a,b)=>({x:a.x+b.x/4,y:a.y+b.y/4}),{x:0,y:0});let rad=Math.max(3,Math.min(20,Math.abs(ps[0].x-ps[2].x)*.11));let g=ctx.createRadialGradient(q.x,q.y,0,q.x,q.y,rad);g.addColorStop(0,'rgba(249,254,255,'+a*.8+')');g.addColorStop(1,'rgba(234,250,255,0)');ctx.fillStyle=g;ctx.fillRect(q.x-rad,q.y-rad,rad*2,rad*2)}})
   }
  }else if(mode==='wind'&&!s.motion){
    for(let l of w3PressureLevels(s))for(let i=0;i<s.points.length;i++){let hgt=w3Height(i,l),speed=w3At(i,'wind_speed_'+l+'hPa'),dir=w3At(i,'wind_direction_'+l+'hPa');if(hgt===null||speed===null||dir===null||speed<.1)continue;let point=s.points[i],ang=w3Rad(dir+180),len=.075+Math.min(.25,speed/160*.23),dx=Math.sin(ang)*len,dz=-Math.cos(ang)*len,a=w3Pro(s,point.x,w3Y(hgt),point.z),b=w3Pro(s,point.x+dx,w3Y(hgt),point.z+dz),color=w3Color(m,speed,.92);if(a.behind||b.behind)continue;
      add((a.d+b.d)/2,()=>{let angle=Math.atan2(b.y-a.y,b.x-a.x),sz=5,pa={x:b.x-sz*Math.cos(angle-.56),y:b.y-sz*Math.sin(angle-.56)},pb={x:b.x-sz*Math.cos(angle+.56),y:b.y-sz*Math.sin(angle+.56)};w3Line(ctx,a,b,color,2.0);w3Path(ctx,[b,pa,pb],color,null);if(s.animate){let f=(s.phase*(.22+speed/160*.75)+i*.13+l*.003)%1;ctx.beginPath();ctx.arc(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,2.2,0,Math.PI*2);ctx.fillStyle='#f0ffff';ctx.fill()}})
    }
  }else if(mode==='precipitation'){
   w3SurfaceField(s,ctx,add,m);
  }else if(['pressure','cape'].includes(mode)){
   for(let r=0;r<W3_N-1;r++)for(let c=0;c<W3_N-1;c++){let ids=[r*W3_N+c,r*W3_N+c+1,(r+1)*W3_N+c+1,(r+1)*W3_N+c],val=ids.map(i=>mode==='terrain'?w3Elev(i):w3At(i,m.var));if(val.some(v=>v===null))continue;let avg=val.reduce((a,b)=>a+b,0)/4,p=ids.map(i=>w3Pro(s,s.points[i].x,w3Y(w3ElevInterpolated(s.points[i].x,s.points[i].z))+.009,s.points[i].z));if(mode==='terrain'&&s.radar&&s.lead===0)continue;add(p.reduce((a,b)=>a+b.d,0)/4,()=>w3Path(ctx,p,w3Color(m,avg,mode==='terrain'?.13:s.layers.size>1?.30:.53),'#c4f9f84d',.8))}
  }
 }
 drawables.sort((a,b)=>a.depth-b.depth);ctx.save();ctx.globalAlpha=s.modelOpacity;drawables.forEach(d=>d.fn());ctx.restore();if(onlyAtmos)return;
 for(let i=0;i<(s.points||[]).length;i++){let pt=s.points[i],p=w3Pro(s,pt.x,w3Y(w3ElevInterpolated(pt.x,pt.z))+.018,pt.z);s.projected.push({i,x:p.x,y:p.y});if(!s.grid&&i!==s.selected)continue;ctx.beginPath();ctx.arc(p.x,p.y,i===s.selected?5.5:2.8,0,Math.PI*2);ctx.fillStyle=i===s.selected?'#f5d47b':'#b6edf7';ctx.fill();if(i===s.selected){ctx.strokeStyle='#fff9dc';ctx.lineWidth=1.5;ctx.stroke();if(s.labels)w3Text(ctx,'Selected',p.x+9,p.y+12,'#ffe6ad',12)}}
 if(!s.data&&s.modelVisible){w3Text(ctx,s.loading?'Loading model atmosphere…':'No forecast volume available',w/2,Math.max(60,h*.16),'#d2e8ee',15,'center')}
}
function w3GProject(s,lat,lon){let L=w3Rad(lon-s.glon),P=w3Rad(lat),C=w3Rad(s.glat),sin=Math.sin(P),cos=Math.cos(P),a=cos*Math.sin(L),b=Math.cos(C)*sin-Math.sin(C)*cos*Math.cos(L),d=Math.sin(C)*sin+Math.cos(C)*cos*Math.cos(L),r=Math.min(s.w,s.h)*.405*s.globeZoom;return {x:s.w/2+s.gpanX+a*r,y:s.h/2+s.gpanY-b*r,d}}
function w3DrawGlobe(s,ctx,w,h){
 let r=Math.min(w,h)*.405*s.globeZoom,cx=w/2+s.gpanX,cy=h/2+s.gpanY;
 let halo=ctx.createRadialGradient(cx,cy,r*.85,cx,cy,r*1.085);halo.addColorStop(0,'rgba(29,157,194,0)');halo.addColorStop(.82,'rgba(62,178,222,.20)');halo.addColorStop(1,'rgba(62,178,222,0)');ctx.fillStyle=halo;ctx.beginPath();ctx.arc(cx,cy,r*1.085,0,Math.PI*2);ctx.fill();
 ctx.save();ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.clip();ctx.fillStyle='#234c61';ctx.fillRect(0,0,w,h);
 let tex=s.globalTiles;if(!w3HideStreetRaster(s)||tex?.kind!=='map')w3GlobeRaster(s,ctx,tex);w3GeoDraw(s,ctx,'lines');
 // Visible graticules supply positional context even when tiles are unavailable.
 const grid=(pts)=>{let group=[];function flush(){if(group.length>1)w3Path(ctx,group,null,'#a0d3d765',.75);group=[]}for(let p of pts){if(p.d>=0)group.push(p);else flush()}flush()};
 if(s.labels)for(let lat=-60;lat<=60;lat+=30)grid(Array.from({length:121},(_,i)=>w3GProject(s,lat,-180+i*3)));
 if(s.labels)for(let lon=-180;lon<180;lon+=30)grid(Array.from({length:61},(_,i)=>w3GProject(s,-90+i*3,lon)));
 let shade=ctx.createRadialGradient(cx-r*.27,cy-r*.27,r*.2,cx,cy,r*1.03);shade.addColorStop(0,'rgba(255,255,255,.05)');shade.addColorStop(.72,'rgba(6,24,37,.03)');shade.addColorStop(1,'rgba(2,15,24,.64)');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);ctx.restore();
 ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.strokeStyle='#5abcdb8c';ctx.lineWidth=1.5;ctx.stroke();
 let p=w3GProject(s,+s.place.latitude,+s.place.longitude);if(p.d>0){ctx.beginPath();ctx.arc(p.x,p.y,6,0,Math.PI*2);ctx.fillStyle='#ffe79d';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#fefbe5';ctx.stroke();if(s.labels)w3Text(ctx,s.place.name||'Selected region',p.x+10,p.y-11,'#fff5d0',12)}
 if(s.globeZoom<2)w3Text(ctx,'Select a region anywhere on Earth',w/2,Math.max(45,h*.10),'#c6e9ee',14,'center');
 if(s.labels)w3Text(ctx,'Center '+s.glat.toFixed(s.globeZoom>15?4:1)+'° / '+w3Wrap(s.glon).toFixed(s.globeZoom>15?4:1)+'°',w/2,h*.93,'#abcfda',12,'center');
 if(!tex?.loaded)w3Text(ctx,tex?.done?'Map imagery unavailable':'Loading globe imagery…',w/2,h*.88,'#dbe5e9',12,'center')
}
function w3GlobePick(x,y){let s=w3;if(s.detail){let hit=w3LocalGroundHit(s,x,y);if(!hit){toast('Choose visible terrain to load a regional forecast.');return}let [lat,lon]=hit;if(Math.abs(lat)>78){toast('Regional model coverage is limited to 78° S–78° N.');return}let p={name:'Map point '+lat.toFixed(5)+'°, '+w3Wrap(lon).toFixed(5)+'°',latitude:lat,longitude:w3Wrap(lon)};s.place=p;wxPrefs.place=p;wxSave();w3UpdatePlaceUI();w3Switch('region');w3Load(true);return}let r=Math.min(s.w,s.h)*.405*s.globeZoom,X=(x-s.w/2-s.gpanX)/r,Y=(s.h/2+s.gpanY-y)/r,rho=Math.hypot(X,Y);if(rho>1)return;let C=Math.asin(w3Clamp(rho,0,1)),lat0=w3Rad(s.glat),lon0=w3Rad(s.glon),lat,lon;if(rho<1e-6){lat=s.glat;lon=s.glon}else{lat=w3Deg(Math.asin(Math.cos(C)*Math.sin(lat0)+Y*Math.sin(C)*Math.cos(lat0)/rho));lon=w3Deg(lon0+Math.atan2(X*Math.sin(C),rho*Math.cos(lat0)*Math.cos(C)-Y*Math.sin(lat0)*Math.sin(C)))}
 if(Math.abs(lat)>78){toast('Regional weather is supported between 78°S and 78°N. Select a lower latitude.');return}
 lat=w3Clamp(lat,-78,78);lon=w3Wrap(lon);let p={name:'Map point '+lat.toFixed(2)+'°, '+lon.toFixed(2)+'°',latitude:lat,longitude:lon};s.place=p;wxPrefs.place=p;wxSave();w3UpdatePlaceUI();w3Switch('region');w3Load()
}
function w3Zoom(f,atX,atY){let s=w3;if(!s)return;atX=Number.isFinite(atX)?atX:s.w*.5;atY=Number.isFinite(atY)?atY:s.h*.5;if(w3LocalZoom(s,f,atX,atY))return;let globe=s.view==='globe',z=globe?'globeZoom':'zoom',px=globe?'gpanX':'panX',py=globe?'gpanY':'panY',cx=globe?s.w*.5:s.camera?.cx??s.w*.5,cy=globe?s.h*.5:s.camera?.cy??s.h*.48,old=s[z],next=w3Clamp(old*f,globe?.75:.55,globe?2000:100000),ratio=next/old;atX=Number.isFinite(atX)?atX:s.w*.5;atY=Number.isFinite(atY)?atY:s.h*.5;s[px]=atX-cx-(atX-cx-s[px])*ratio;s[py]=atY-cy-(atY-cy-s[py])*ratio;s[z]=next;w3Request()}
function w3WireCanvas(s){let c=s.canvas,pts=new Map(),start=null,drag=false,pinch=null,pinchCenter=null,forcePan=false;
 function xy(e){let r=c.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 function pan(dx,dy){if(s.detail){w3LocalPan(s,dx,dy);return}if(s.view==='globe'){s.gpanX+=dx;s.gpanY+=dy}else{s.panX+=dx;s.panY+=dy}}
 c.addEventListener('contextmenu',e=>e.preventDefault());
 c.addEventListener('pointerdown',e=>{c.focus({preventScroll:true});let p=xy(e);pts.set(e.pointerId,p);try{c.setPointerCapture(e.pointerId)}catch{}if(pts.size===1){start=p;drag=false;forcePan=e.shiftKey||e.button===2||e.button===1}if(pts.size===2){let a=[...pts.values()];pinch=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);pinchCenter={x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};drag=true;s.dragging=true}});
 c.addEventListener('pointermove',e=>{let p=xy(e);s.pointer=p;if(!pts.has(e.pointerId)){w3Hover(p);return}let old=pts.get(e.pointerId);pts.set(e.pointerId,p);if(pts.size===2){let a=[...pts.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),center={x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};if(pinch>0&&pinchCenter){w3Zoom(d/pinch,pinchCenter.x,pinchCenter.y);pan(center.x-pinchCenter.x,center.y-pinchCenter.y)}pinch=d;pinchCenter=center;w3Request();return}if(start&&Math.hypot(p.x-start.x,p.y-start.y)>5)drag=true;if(!drag)return;s.dragging=true;let dx=p.x-old.x,dy=p.y-old.y;if(s.detail){if(s.panMode||forcePan)pan(dx,dy);else{if(!s.northLock)s.detail.yaw+=dx*.009;s.detail.tilt=w3Clamp(s.detail.tilt+dy*.007,0,1.36)}w3Request();return}if(s.panMode||forcePan)pan(dx,dy);else if(s.view==='globe'){s.glon=w3Wrap(s.glon-dx*.42/s.globeZoom);s.glat=w3Clamp(s.glat+dy*.42/s.globeZoom,-80,80)}else{if(!s.northLock)s.yaw+=dx*.009;s.tilt=w3Clamp(s.tilt+dy*.007,0,1.36)}w3Request()});
 function release(e){if(!pts.has(e.pointerId))return;let p=xy(e),wasOne=pts.size===1;pts.delete(e.pointerId);if(!pts.size&&wasOne&&!drag&&e.type==='pointerup'&&e.button===0){if(s.view==='globe')w3GlobePick(p.x,p.y);else{let hit=w3GroundPick(s,p.x,p.y);if(hit){let d=s.points.map((pt,i)=>({i,d:Math.hypot(pt.x-hit.x,pt.z-hit.z)})).sort((a,b)=>a.d-b.d)[0];s.selected=d.i;w3Update();w3Hover(p)}else if(s.detail){let hit=w3LocalGroundHit(s,p.x,p.y);if(!hit){toast('Select visible ground, not sky.');return}let [lat,lon]=hit;if(Math.abs(lat)<=78){s.place={name:'Map point '+lat.toFixed(5)+'°, '+w3Wrap(lon).toFixed(5)+'°',latitude:lat,longitude:w3Wrap(lon)};wxPrefs.place=s.place;wxSave();w3UpdatePlaceUI();w3Load(true)}else toast('Forecast model coverage ends at 78° latitude.')}else{let a=s.projected.map(v=>({...v,d:Math.hypot(v.x-p.x,v.y-p.y)})).sort((a,b)=>a.d-b.d)[0];if(a&&a.d<30){s.selected=a.i;w3Update()}else toast('Tap visible terrain or a weather sample.')}}}if(!pts.size){start=null;pinch=null;pinchCenter=null;s.dragging=false;w3Request()}}
 c.addEventListener('pointerup',release);c.addEventListener('pointercancel',release);c.addEventListener('pointerleave',()=>{s.pointer=null;let el=w3Get('w3hover');if(el)el.textContent='Hover terrain to read elevation'});c.addEventListener('wheel',e=>{e.preventDefault();let p=xy(e);s.pointer=p;w3Zoom(Math.exp(w3Clamp(-e.deltaY*(e.deltaMode===1?.045:e.deltaMode===2?.65:.0022),-2.5,2.5)),p.x,p.y)},{passive:false});
 c.addEventListener('keydown',e=>{let known=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-'];if(!known.includes(e.key))return;e.preventDefault();if(e.key==='+'||e.key==='=')return w3Zoom(1.15,s.pointer?.x,s.pointer?.y);if(e.key==='-')return w3Zoom(1/1.15,s.pointer?.x,s.pointer?.y);let delta=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1,lr=e.key==='ArrowLeft'||e.key==='ArrowRight';if(s.detail){if(e.shiftKey||s.panMode)pan(lr?-delta*35:0,lr?0:-delta*35);else if(lr){if(!s.northLock)s.detail.yaw+=delta*.16;}else s.detail.tilt=w3Clamp(s.detail.tilt+delta*.12,0,1.36);w3Request();return}if(e.shiftKey||s.panMode)pan(lr?-delta*35:0,lr?0:-delta*35);else if(s.view==='globe'){if(lr)s.glon=w3Wrap(s.glon+delta*10);else s.glat=w3Clamp(s.glat+delta*10,-80,80)}else{if(lr){if(!s.northLock)s.yaw+=delta*.16;}else s.tilt=w3Clamp(s.tilt+delta*.12,0,1.36)}w3Request()})
}
function w3Inspect(){
 let s=w3,box=w3Get('w3inspect');if(!box||!s?.data)return;let i=s.selected,pt=s.points[i],m=s.data[i];if(!m||!pt)return;let vals=[['Surface temperature',wxV(w3At(i,'temperature_2m'),'°F')],['Surface wind',wxV(w3At(i,'wind_speed_10m'),' mph')],['Sea-level pressure',wxV(w3At(i,'pressure_msl'),' hPa',1)],['Hourly precip.',wxV(w3At(i,'precipitation'),' in',2)],['Surface humidity',wxV(w3At(i,'relative_humidity_2m'),'%')],['CAPE',wxV(w3At(i,'cape'),' J/kg')],['Cloud cover',wxV(w3At(i,'cloud_cover'),'%')],['Model elevation',wxAltitude(m.elevation)+' MSL']];
 let rows=W3_LEVELS.map(l=>[wxPressureLevel(l,true),w3Height(i,l),w3At(i,'temperature_'+l+'hPa'),w3At(i,'relative_humidity_'+l+'hPa'),w3At(i,'cloud_cover_'+l+'hPa'),w3At(i,'wind_speed_'+l+'hPa'),w3At(i,'wind_direction_'+l+'hPa')]);
 let opts=s.points.map((p,j)=>'<option value="'+j+'" '+(j===i?'selected':'')+'>'+p.lat.toFixed(2)+'°, '+p.lon.toFixed(2)+'°'+(j===12?' · center':'')+'</option>').join('');
 box.innerHTML='<div class="w3-insights"><section class="w3-panel"><h2>Selected atmospheric column</h2><div class="field"><label for="w3sample">Sample location</label><select id="w3sample">'+opts+'</select></div><p>Requested '+pt.lat.toFixed(3)+'°, '+pt.lon.toFixed(3)+'° · model grid '+wxNum(m.latitude,3)+'°, '+wxNum(m.longitude,3)+'°</p><div class="w3-detailgrid">'+vals.map(v=>wxMetric(...v)).join('')+'</div><div class="buttons"><button class="secondary" id="w3pointopen">Open this point in Weather center</button></div></section><section class="w3-panel"><h2>Vertical temperature & moisture</h2><canvas id="w3profile" class="w3-sectioncanvas" aria-label="Temperature and relative humidity vertical profiles at selected point"></canvas><div class="w3-key"><span style="color:#ecc66b">● Temperature</span><span style="color:#6bdeee">● Relative humidity</span></div><p>Model geopotential height is displayed above mean sea level (MSL). A pressure surface is not a fixed altitude: its height varies with weather, location and forecast time. Levels below terrain are omitted. Compare changes in wind direction and speed with altitude to investigate shear.</p></section></div><section class="w3-panel" style="margin-top:14px"><h2>Atmospheric sounding data</h2><p>Model values at '+esc(w3ValTime()?.replace('T',' ')||'unknown')+' UTC, not an observed radiosonde.</p>'+wxTable(['Pressure level','Height MSL ('+wxUnitPrefs.altitude+')','Temp','RH','Cloud cover','Wind','From'],rows.map(r=>r[1]===null?[r[0],'Below ground / missing','—','—','—','—','—']:[r[0],wxAltitude(r[1]),wxV(r[2],'°F'),wxV(r[3],'%'),wxV(r[4],'%'),wxV(r[5],' mph'),wxV(r[6],'°')]))+'</section>';
 w3Get('w3sample').onchange=e=>{s.selected=+e.target.value;w3Update()};w3Get('w3pointopen').onclick=()=>{wxPrefs.place={name:'3D sample '+pt.lat.toFixed(2)+'°, '+pt.lon.toFixed(2)+'°',latitude:pt.lat,longitude:pt.lon};wxSave();go('live')};w3ProfilePlot(rows);
}
function w3ProfilePlot(rows){let c=w3Get('w3profile');if(!c)return;let rect=c.getBoundingClientRect(),w=Math.max(300,Math.round(rect.width)),h=220,d=Math.min(2,devicePixelRatio||1);c.width=w*d;c.height=h*d;let x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);x.fillStyle='#0a1d2a';x.fillRect(0,0,w,h);let l=79,r=w-18,t=17,b=h-25,py=v=>b-v/w3AltitudeTop(w3)*(b-t),pt=v=>l+(v+90)/200*(r-l),pr=v=>l+v/100*(r-l);for(let tick of wxHeightTicks(w3AltitudeTop(w3))){let y=py(tick.m);w3Line(x,{x:l,y},{x:r,y},'#365261',.8);w3Text(x,tick.label,l-4,y,'#a3b9c4',10,'right')}for(let [val,i] of [[-90,0],[-40,1],[10,2],[60,3],[110,4]]){let xx=pt(val);w3Text(x,wxFormatted(val,'°F'),xx,h-12,'#e9ca87',10,'center');w3Text(x,i*25+'%',xx,8,'#7ee2e7',10,'center')}for(let [key,f,col] of [[2,pt,'#efc66b'],[3,pr,'#6bdeee']]){let list=[];for(let row of rows){if(row[1]!==null&&row[key]!==null)list.push({x:w3Clamp(f(row[key]),l,r),y:py(row[1])});else{if(list.length>1)w3Path(x,list,null,col,2);list=[]}}if(list.length>1)w3Path(x,list,null,col,2);list.forEach(p=>{x.beginPath();x.arc(p.x,p.y,2.3,0,Math.PI*2);x.fillStyle=col;x.fill()})}}
function w3CrossSection(s,ctx,add,m,mode=s.mode){
 let ids=s.sectionAxis==='ew'?Array.from({length:W3_N},(_,i)=>Math.floor(s.selected/W3_N)*W3_N+i):Array.from({length:W3_N},(_,i)=>i*W3_N+s.selected%W3_N);
 for(let r=0;r<W3_LEVELS.length-1;r++)for(let c=0;c<W3_N-1;c++){
  let a=ids[c],b=ids[c+1],l=W3_LEVELS[r],h=W3_LEVELS[r+1],v=[[a,l],[b,l],[b,h],[a,h]],hs=v.map(([i,lv])=>w3Height(i,lv)),values=v.map(([i,lv])=>w3At(i,m.var+'_'+lv+'hPa'));if(hs.some(x=>x===null)||values.some(x=>x===null))continue;
  let avg=values.reduce((a,b)=>a+b,0)/4,p=v.map(([i,lv],j)=>w3Pro(s,s.points[i].x,w3Y(hs[j]),s.points[i].z));add(p.reduce((a,b)=>a+b.d,0)/4,()=>{w3Path(ctx,p,w3Color(m,avg,.8),'#e2fbff69',.7);if(s.labels&&s.zoom>1.35){let q={x:p.reduce((a,b)=>a+b.x,0)/4,y:p.reduce((a,b)=>a+b.y,0)/4};w3Text(ctx,w3ModeValue(mode,avg),q.x,q.y,'#f1fbff',10,'center')}})
 }
}
async function w3LoadWarnings(){
 const s=w3;if(!s||s.warningLoading)return;s.warningLoading=true;s.warningError=false;w3WarningStatus();
 try{let d=await wxNws(NWS+'/alerts/active?status=actual');if(w3!==s)return;s.warningData=(d.features||[]).filter(f=>f.geometry&&/warning|watch|advisory/i.test(f.properties?.event||''));s.warningTime=Date.now()}
 catch{if(w3!==s)return;s.warningError=true}
 finally{if(w3===s){s.warningLoading=false;w3WarningStatus();w3Request()}}
}
function w3ClipRing(points){
 // Clip wire polygons to the regional geographic rectangle.
 let p=points;
 for(let [axis,side] of [[0,-1],[0,1],[1,-1],[1,1]]){if(!p.length)break;let z=[],inside=v=>side*v[axis]<=1,prev=p[p.length-1];for(let v of p){let a=inside(prev),b=inside(v);if(a!==b){let f=(side-prev[axis])/(v[axis]-prev[axis]);z.push([prev[0]+(v[0]-prev[0])*f,prev[1]+(v[1]-prev[1])*f])}if(b)z.push(v);prev=v}p=z}
 return p;
}
function w3WarnRings(s){
 if(!s.warningData||!s.bounds)return [];let b=s.bounds,arr=[];
 for(let f of s.warningData){let g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];for(let poly of polys){let raw=poly[0]||[];if(raw.length<3)continue;let ring=raw.map(([lon,lat])=>{let near=b.lo+w3Wrap(lon-b.lo);return [2*(near-b.west)/(b.east-b.west)-1,2*(b.north-lat)/(b.north-b.south)-1]});let clipped=w3ClipRing(ring);if(clipped.length>=3)arr.push({ring:clipped,event:f.properties?.event||'Official alert',id:f.id})}}
 return arr;
}
function w3WarningStatus(){
 let s=w3,e=w3Get('w3warningstatus');if(!s||!e)return;
 if(!s.warnings){e.innerHTML='';return}
 if(s.lead){e.innerHTML='<small>Current warning polygons hidden at future times.</small>';return}
 if(s.warningLoading){e.innerHTML='<small>Loading official active alerts…</small>';return}
 if(s.warningError){e.innerHTML='<small>Official alerts unavailable. Check <a href="https://www.weather.gov/" target="_blank" rel="noopener">NWS</a>.</small>';return}
 if(s.warningData){let a=w3WarnRings(s),names=[...new Set(a.map(x=>x.event))];e.innerHTML='<small>'+esc(a.length?names.join(' · ')+' ('+a.length+' intersecting geometries).':'No intersecting alert polygons returned. Alerts without geometry may not appear.')+'</small>'}
}
function w3DrawWarnings(s,ctx){
 if(!s.warnings||s.lead||!s.warningData)return;for(let f of w3WarnRings(s)){let p=f.ring.map(([x,z])=>w3Pro(s,x,w3Y(w3ElevInterpolated(x,z))+(s.detail?0:.018),z)),warn=/warning/i.test(f.event);w3Path(ctx,p,warn?'#ff873b40':'#ffdc6040',warn?'#ff9c64':'#fbe486',2)}
}

// Terrain elevation: public Mapzen Terrain Tiles, Terrarium RGB, actual metres.
// Weather data and DEM are intentionally independent grids.
function w3TileBounds(b,z){let [x0,y0]=w3Merc(b.north,b.west,z),[x1,y1]=w3Merc(b.south,b.east,z),minx=Math.floor(x0/256),miny=Math.max(0,Math.floor(y0/256)),maxx=Math.ceil(x1/256)-1,maxy=Math.min(2**z-1,Math.ceil(y1/256)-1);return {minx,miny,maxx,maxy,n:(maxx-minx+1)*(maxy-miny+1)}}
function w3DEMImage(url){return new Promise(resolve=>{let img=new Image(),timer=setTimeout(()=>resolve(null),12500);img.crossOrigin='anonymous';img.onload=()=>{clearTimeout(timer);resolve(img)};img.onerror=()=>{clearTimeout(timer);resolve(null)};img.src=url})}
async function w3LoadDEM(s,id){
 s.demState='loading';w3TerrainStatus();let b=s.bounds,z=w3Clamp(Math.round(Math.log2(40075/s.span*4)),3,12),tb=w3TileBounds(b,z);while(tb.n>36&&z>2)tb=w3TileBounds(b,--z);
 const map=new Map(),tileCanvas=document.createElement('canvas');tileCanvas.width=tileCanvas.height=256;
 let ctx=tileCanvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;
 const jobs=[];
 for(let y=tb.miny;y<=tb.maxy;y++)for(let x=tb.minx;x<=tb.maxx;x++){let xx=((x%(2**z))+2**z)%(2**z),yy=y;let u='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+z+'/'+xx+'/'+yy+'.png';jobs.push(w3DEMImage(u).then(im=>{if(!im||w3!==s||s.loadId!==id)return;try{ctx.clearRect(0,0,256,256);ctx.drawImage(im,0,0,256,256);let pixels=ctx.getImageData(0,0,256,256).data;map.set(x+','+yy,pixels)}catch{}}))}
 await Promise.all(jobs);
 if(w3!==s||s.loadId!==id)return;
 let N=193,heights=new Float32Array(N*N);heights.fill(NaN);let valid=0;
 for(let r=0;r<N;r++)for(let c=0;c<N;c++){let [lat,lon]=w3Coords(b,2*c/(N-1)-1,2*r/(N-1)-1),[px,py]=w3Merc(lat,lon,z),tx=Math.min(tb.maxx,Math.max(tb.minx,Math.floor(px/256))),ty=Math.min(tb.maxy,Math.max(tb.miny,Math.floor(py/256))),ix=w3Clamp(Math.floor(px-tx*256),0,255),iy=w3Clamp(Math.floor(py-ty*256),0,255),d=map.get(tx+','+ty),i=(iy*256+ix)*4;if(!d||d[i+3]===0)continue;let h=d[i]*256+d[i+1]+d[i+2]/256-32768;if(h>=-12000&&h<=9000){heights[r*N+c]=h;valid++}}
 if(valid>=N*N*.98){s.dem={n:N,heights,valid,source:'Mapzen / AWS Terrain Tiles',zoom:z,max:heights.reduce((a,h)=>Number.isFinite(h)?Math.max(a,h):a,0)};s.demState='ready';s.demVersion++;w3TerrainStatus();w3SyncBaseUI();w3Legend();if(s.mode==='terrain')w3Summary();w3Request();return}
 // If the public raster endpoint is inaccessible, request a genuine elevation
 // grid from Open-Meteo rather than inventing landforms.
 try{
  const n=9,lat=[],lon=[];for(let r=0;r<n;r++)for(let c=0;c<n;c++){let p=w3Coords(b,2*c/(n-1)-1,2*r/(n-1)-1);lat.push(p[0].toFixed(5));lon.push(w3Wrap(p[1]).toFixed(5))}
  let result=await wxFetch('https://api.open-meteo.com/v1/elevation?'+new URLSearchParams({latitude:lat.join(','),longitude:lon.join(',')}));if(w3!==s||s.loadId!==id)return;
  let vals=result.elevation;if(!Array.isArray(vals)||vals.length!==n*n||!vals.every(Number.isFinite))throw Error('DEM unavailable');
  s.dem={n,heights:Float32Array.from(vals),valid:n*n,source:'Open-Meteo elevation API (fallback)',max:Math.max(...vals)};s.demState='fallback';s.demVersion++;w3TerrainStatus();w3SyncBaseUI();w3Legend();if(s.mode==='terrain')w3Summary();w3Request();
 }catch{if(w3!==s||s.loadId!==id)return;s.demState='unavailable';s.demVersion++;w3TerrainStatus();w3SyncBaseUI();w3Legend();w3Request()}
}
function w3DEMValue(s,x,z){let dem=s?.dem;if(!dem)return null;let n=dem.n,u=w3Clamp((x+1)/2*(n-1),0,n-1),v=w3Clamp((z+1)/2*(n-1),0,n-1),c=Math.min(n-2,Math.floor(u)),r=Math.min(n-2,Math.floor(v)),fx=u-c,fz=v-r,h=dem.heights,a=h[r*n+c],b=h[r*n+c+1],d=h[(r+1)*n+c],e=h[(r+1)*n+c+1];if(![a,b,d,e].every(Number.isFinite))return null;return (a*(1-fx)+b*fx)*(1-fz)+(d*(1-fx)+e*fx)*fz}
function w3TerrainStatus(){let s=w3,e=w3Get('w3demstatus');if(!s||!e)return;if(!s.terrain){e.innerHTML='<strong>Terrain flattened</strong><small>Enable real 3D terrain to view relief.</small>';return}if(s.dem){let vals=Array.from(s.dem.heights).filter(Number.isFinite).map(v=>Math.max(0,v)),lo=Math.min(...vals),hi=Math.max(...vals);e.innerHTML='<strong>'+esc(s.dem.source)+'</strong><small>'+s.dem.valid.toLocaleString()+' elevation samples · '+wxAltitude(lo)+' – '+wxAltitude(hi)+' MSL · '+s.dem.n+' × '+s.dem.n+' grid. '+(s.terrainExag!==1?'Terrain-only exaggeration is active; apparent overlap with atmospheric levels is illustrative.':'Water and below-sea elevations are flattened at sea level; regional vertical scale is illustrative.')+'</small>'}else e.innerHTML='<strong>'+esc(s.demState==='loading'?'Loading real terrain…':'Detailed terrain unavailable')+'</strong><small>'+esc(s.demState==='loading'?'Downloading elevation raster tiles independently of the weather model.':'Showing coarse model elevation if available, not a detailed DEM.')+'</small>'}
function w3GroundHeight(s,x,z){let h=w3DEMValue(s,x,z);return h===null?null:Math.max(0,h)}
function w3TerrainRGB(h){let m=W3_MODES.terrain;return w3Color(m,Math.max(0,h),1)}
function w3DrawTerrain(s,ctx){
 let b=s.bounds;if(!b)return;
 // Reuse a rasterized base when only the wind animation or atmospheric data changes.
 const cacheKey=[s.w,s.h,s.yaw,s.tilt,s.zoom,s.panX,s.panY,s.exag,s.terrainExag,s.terrain,s.grid,s.modelVisible,s.mode,s.camera?.scale,s.camera?.mx,s.camera?.my,s.mapStyle,s.labels,s.mapLabels,s.demVersion,s.baseUnderlay?.created,s.baseUnderlay?.loaded,s.tiles?.created,s.tiles?.loaded,s.hd?.created,s.hd?.loaded,s.cutaway,s.radarOpacity,s.radarTiles?.created,s.radarTiles?.loaded,s.radar&&s.lead===0,s.data?1:0,s.dragging].join('|');
 if(s.groundCache?.key===cacheKey){ctx.drawImage(s.groundCache.canvas,0,0,s.w,s.h);s.groundTriangles=s.groundCache.triangles;return}
 const canvas=document.createElement('canvas'),dpi=Math.min(2.5,window.devicePixelRatio||1,Math.sqrt(7000000/Math.max(1,s.w*s.h)));canvas.width=Math.round(s.w*dpi);canvas.height=Math.round(s.h*dpi);let xctx=canvas.getContext('2d');if(!xctx)return;xctx.setTransform(dpi,0,0,dpi,0,0);
 const N=s.terrain&&s.dem?(s.dragging?28:(s.zoom>1.8?104:88)):(s.terrain&&s.data?24:16),vertices=[],patch=[];
 for(let r=0;r<=N;r++){let row=[];for(let c=0;c<=N;c++){let x=2*c/N-1,z=2*r/N-1,raw=w3GroundHeight(s,x,z),h=w3ElevInterpolated(x,z),xyz=w3Pro(s,x,w3Y(h),z),[lat,lon]=w3Coords(b,x,z);row.push({x,z,h,raw:raw??(s.terrainExag?h/s.terrainExag:h),lat,lon,p:xyz})}vertices.push(row)}
 // Detailed side walls follow the DEM boundary instead of a flat rectangular slab.
 let edge=[...vertices[0],...vertices.slice(1).map(row=>row[N]),...vertices[N].slice(0,N).reverse(),...vertices.slice(1,N).reverse().map(row=>row[0])];
 if(s.cutaway)for(let i=0;i<edge.length;i++){let a=edge[i],b2=edge[(i+1)%edge.length],pa=w3Pro(s,a.x,-.022,a.z),pb=w3Pro(s,b2.x,-.022,b2.z);patch.push({side:true,v:[a,b2],p:[a.p,b2.p,pb,pa],d:(a.p.d+b2.p.d+pa.d+pb.d)/4})}
 for(let r=0;r<N;r++)for(let c=0;c<N;c++){let a=vertices[r][c],bb=vertices[r][c+1],cc=vertices[r+1][c+1],dd=vertices[r+1][c];for(let v of [[a,bb,cc],[a,cc,dd]]){let p=v.map(q=>q.p),d=p.reduce((a,q)=>a+q.d,0)/3;patch.push({v,p,d})}}
 patch.sort((a,b)=>a.d-b.d);let pick=[];
 const radar=s.radar&&s.lead===0&&s.radarTiles?.loaded;
 let visible=patch.filter(q=>!q.side&&w3VisiblePolygon(s,q.p,12)),gpu=false;
 if(s.cutaway)for(let q of patch)if(q.side&&w3VisiblePolygon(s,q.p,12))w3Path(xctx,q.p,'#173745',null);
 try{gpu=w3DrawSurface(s,xctx,vertices,visible,(s.mapStyle==='relief'||w3HideStreetRaster(s))?[]:[s.baseUnderlay,s.tiles,s.hd],radar?s.radarTiles:null)}catch(e){console.warn('Terrain rendering fallback',e)}
 if(gpu)pick=visible;else for(let q of patch){let {v,p}=q;if(!w3VisiblePolygon(s,p,12))continue;if(q.side){w3Path(xctx,p,'#193a46','#2d5360',.4);continue}
  let avg=v.reduce((a,t)=>a+t.raw,0)/3;let col=w3TerrainRGB(avg);
  // Slope-based illumination computed from actual DEM geometry, exaggerated for readability.
  let A=v[0],B=v[1],C=v[2],dx1=B.x-A.x,dz1=B.z-A.z,dy1=(B.h-A.h)*.00035*s.exag,dx2=C.x-A.x,dz2=C.z-A.z,dy2=(C.h-A.h)*.00035*s.exag;
  let nx=dy1*dz2-dz1*dy2,ny=dz1*dx2-dx1*dz2,nz=dx1*dy2-dy1*dx2;if(ny<0){nx=-nx;ny=-ny;nz=-nz}let nn=Math.hypot(nx,ny,nz)||1,lit=(nx*-.55+ny*.78+nz*-.29)/nn;lit=w3Clamp(lit,-.4,1);
  w3SeamFill(xctx,p,s.mapStyle==='map'?'#3a606b':col);
  if(s.baseUnderlay?.loaded&&s.mapStyle==='satellite'){let uv=v.map(t=>w3UV(s.baseUnderlay,t.lat,t.lon));w3Tri(xctx,s.baseUnderlay.canvas,uv,p,.65)}
  if(s.tiles?.loaded&&s.mapStyle!=='relief'&&!w3HideStreetRaster(s)){let uv=v.map(t=>w3UV(s.tiles,t.lat,t.lon));xctx.globalAlpha=s.mapStyle==='hybrid'?.90:1;w3Tri(xctx,s.tiles.canvas,uv,p,.38);xctx.globalAlpha=1}
  if(s.hd?.loaded&&s.mapStyle!=='relief'&&!w3HideStreetRaster(s)){let uv=v.map(t=>w3UV(s.hd,t.lat,t.lon));if(w3TextureIntersects(s.hd,uv)){w3Tri(xctx,s.hd.canvas,uv,p,.38)}}
  if(s.mapStyle!=='map'&&s.terrain){let shade=w3Clamp(.78-lit,-.3,.68);if(shade>0)w3SeamFill(xctx,p,'rgba(3,19,24,'+(shade*(s.mapStyle==='satellite'?.39:.62)).toFixed(3)+')');else if(shade<0)w3SeamFill(xctx,p,'rgba(255,244,211,'+(-shade*.5).toFixed(3)+')')}
  if(radar){let uv=v.map(t=>w3UV(s.radarTiles,t.lat,t.lon));xctx.globalAlpha=s.radarOpacity;w3Tri(xctx,s.radarTiles.canvas,uv,p);xctx.globalAlpha=1}
  pick.push({v,p,d:q.d});
 }
 if(s.grid&&s.labels){for(let j=0;j<W3_N;j++){let d=2*j/(W3_N-1)-1,a=[],bb=[];for(let i=0;i<=32;i++){let v=2*i/32-1;a.push(w3Pro(s,d,w3Y(w3ElevInterpolated(d,v))+.007,v));bb.push(w3Pro(s,v,w3Y(w3ElevInterpolated(v,d))+.007,d))}w3Path(xctx,a,null,'#a5d5d565',.75);w3Path(xctx,bb,null,'#a5d5d565',.75)}}
 w3Path(xctx,edge.map(v=>v.p).concat(edge[0].p),null,'#95c8cc77',.85);
 if(s.labels)for(let [label,x,z] of [['N',0,-1],['S',0,1],['E',1,0],['W',-1,0]]){let p=w3Pro(s,x*1.10,w3Y(w3ElevInterpolated(x,z)),z*1.10);w3Text(xctx,label,p.x,p.y,'#d9f3f4',14,'center')}
 s.groundCache={key:cacheKey,canvas,triangles:pick};s.groundTriangles=pick;ctx.drawImage(canvas,0,0,s.w,s.h)
}
function w3GroundPick(s,x,y){
 if(s.detail){let g=w3LocalGroundHit(s,x,y);if(!g)return null;let [lat,lon]=g,q=w3GPSLocation(s,{latitude:lat,longitude:lon});return q?.inside?q:null}let best=null;for(let t of s.groundTriangles||[]){let [a,b,c]=t.p;if(x<Math.min(a.x,b.x,c.x)||x>Math.max(a.x,b.x,c.x)||y<Math.min(a.y,b.y,c.y)||y>Math.max(a.y,b.y,c.y))continue;let det=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);if(Math.abs(det)<.0001)continue;let a1=((b.y-c.y)*(x-c.x)+(c.x-b.x)*(y-c.y))/det,b1=((c.y-a.y)*(x-c.x)+(a.x-c.x)*(y-c.y))/det,c1=1-a1-b1;if(a1>=-.00001&&b1>=-.00001&&c1>=-.00001){let v=t.v,p={x:v[0].x*a1+v[1].x*b1+v[2].x*c1,z:v[0].z*a1+v[1].z*b1+v[2].z*c1,d:a.d*a1+b.d*b1+c.d*c1};if(!best||p.d>best.d)best=p}}
 return best
}
function w3Hover(p){let s=w3,e=w3Get('w3hover');if(!s||!e||!s.bounds)return;if(s.detail){let g=w3LocalGroundHit(s,p.x,p.y);if(!g){e.textContent='Sky · no terrain at this pointer';return}let [lat,lon]=g,h=w3LocalSample(s,lat,lon);e.textContent=lat.toFixed(5)+'°, '+w3Wrap(lon).toFixed(5)+'° · '+(h===null?'Elevation loading':wxAltitude(h)+' MSL');return}if(s.view!=='region'){e.textContent='Click a visible location';return}let h=w3GroundPick(s,p.x,p.y);if(!h){e.textContent='Hover terrain to read elevation';return}let [lat,lon]=w3Coords(s.bounds,h.x,h.z),msl=w3GroundHeight(s,h.x,h.z);e.textContent=lat.toFixed(3)+'°, '+w3Wrap(lon).toFixed(3)+'° · '+(msl===null?'Elevation unavailable':wxAltitude(msl)+' MSL')}
function w3SampleSurface(s,x,z,field){let n=W3_N,u=w3Clamp((x+1)/2*(n-1),0,n-1),v=w3Clamp((z+1)/2*(n-1),0,n-1),c=Math.min(n-2,Math.floor(u)),r=Math.min(n-2,Math.floor(v)),fx=u-c,fz=v-r,a=w3At(r*n+c,field),b=w3At(r*n+c+1,field),d=w3At((r+1)*n+c,field),e=w3At((r+1)*n+c+1,field);if([a,b,d,e].some(h=>h===null))return null;return (a*(1-fx)+b*fx)*(1-fz)+(d*(1-fx)+e*fx)*fz}
function w3SurfaceField(s,ctx,add,m){let N=s.dragging?12:24;for(let r=0;r<N;r++)for(let c=0;c<N;c++){let x0=2*c/N-1,x1=2*(c+1)/N-1,z0=2*r/N-1,z1=2*(r+1)/N-1,val=w3SampleSurface(s,(x0+x1)/2,(z0+z1)/2,'precipitation');if(val===null||val<.003)continue;let p=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(([x,z])=>w3Pro(s,x,w3Y(w3ElevInterpolated(x,z))+.012,z));add(p.reduce((a,q)=>a+q.d,0)/4,()=>w3Path(ctx,p,w3Color(m,val,.77),null))}}
function w3Hash(a){let x=Math.sin(a*78.233+91.71)*43758.5453;return x-Math.floor(x)}
const W3_CLOUD_SPRITES=[];
function w3CloudSprite(seed){let id=Math.floor(w3Hash(seed)*12);if(W3_CLOUD_SPRITES[id])return W3_CLOUD_SPRITES[id];let c=document.createElement('canvas');c.width=224;c.height=128;let g=c.getContext('2d');for(let i=0;i<10;i++){let a=id*137+i*19,x=48+w3Hash(a+1)*126,y=35+w3Hash(a+2)*63,r=16+w3Hash(a+3)*30;g.save();g.translate(x,y);g.scale(1.24,.83);let d=g.createRadialGradient(-r*.23,-r*.35,1,0,0,r);d.addColorStop(0,'rgba(250,254,255,.79)');d.addColorStop(.45,'rgba(215,231,239,.62)');d.addColorStop(.82,'rgba(151,181,195,.19)');d.addColorStop(1,'rgba(151,181,195,0)');g.fillStyle=d;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill();g.restore()}W3_CLOUD_SPRITES[id]=c;return c}
function w3CloudRunning(s){return s.cloudAnimate&&s.view==='region'&&w3HasLayer(s,'cloud')&&s.modelVisible&&!s.section&&!!s.data&&(!s.detail||s.detail.mpp>5)}
function w3CloudTick(s,t){
 if(w3CloudRunning(s)&&s.cloudClock!==null)s.cloudTime+=(Math.max(0,Math.min(120,t-s.cloudClock)))/1000;
 s.cloudClock=w3CloudRunning(s)?t:null;
}
// Each cloud is animated in geographic x/z, at its own pressure surface.
// Smooth staggered fading replenishes the illustrative density field.
function w3CloudDrift(s,x,z,l,seed,cell){
 let w=w3FlowAt(s,x,z,l);
 if(!w||w.speed<.5)return {x,z,alpha:1};
 const span=Math.max(5,s.span),clock=w3Clamp(span*1.25,8,1000),kmsec=1.609344/3600,
 ew=Math.max(1,111.195*Math.cos(w3Rad(s.bounds.la))*(s.bounds.east-s.bounds.west)),ns=Math.max(1,111.195*(s.bounds.north-s.bounds.south)),
 vx=w.e*kmsec*clock*2/ew,vz=-w.n*kmsec*clock*2/ns,mag=Math.hypot(vx,vz);
 if(mag<1e-8)return {x,z,alpha:1};
 let travel=cell*.72,p=(s.cloudTime*mag/travel+w3Hash(seed+2813))%1,offset=travel*(p-.5),nx=x+vx/mag*offset,nz=z+vz/mag*offset;
 let smooth=f=>{f=w3Clamp(f,0,1);return f*f*(3-2*f)},fade=smooth(p/.12)*smooth((1-p)/.12)*smooth((1.06-Math.max(Math.abs(nx),Math.abs(nz)))/.10);
 return {x:nx,z:nz,alpha:fade};
}
function w3CloudVolume(s,ctx,add){
 const n=W3_N,levels=w3PressureLevels(s);
 for(let l of levels)for(let r=0;r<n-1;r++)for(let c=0;c<n-1;c++){
  let ids=[r*n+c,r*n+c+1,(r+1)*n+c+1,(r+1)*n+c],coverage=ids.map(i=>w3At(i,'cloud_cover_'+l+'hPa')),height=ids.map(i=>w3Height(i,l));if(coverage.some(v=>v===null)||height.some(v=>v===null))continue;let avg=coverage.reduce((a,v)=>a+v,0)/4;if(avg<5)continue;
  let count=Math.max(1,Math.round(1+avg*.045)),bx=2*c/(n-1)-1,bz=2*r/(n-1)-1,cell=2/(n-1);
  for(let i=0;i<count;i++){
   let seed=l*31+r*313+c*137+i*17,jx=.08+.84*w3Hash(seed),jz=.08+.84*w3Hash(seed+1),x=bx+jx*cell,z=bz+jz*cell,h=(height[0]*(1-jx)+height[1]*jx)*(1-jz)+(height[3]*(1-jx)+height[2]*jx)*jz,y=w3Y(h),
   drift=w3CloudDrift(s,x,z,l,seed,cell),p=w3Pro(s,drift.x,y,drift.z),edge=w3Pro(s,drift.x+cell*.28,y,drift.z),size=w3Clamp(Math.hypot(edge.x-p.x,edge.y-p.y)*(1.6+avg/100),12,160),a=w3Clamp(.25+avg/145,.28,.92)*drift.alpha,sprite=w3CloudSprite(seed);
   if(a<.01||p.behind||edge.behind||p.x+size<0||p.x-size>s.w||p.y+size*.5<0||p.y-size*.5>s.h)continue;
   add(p.d,()=>{ctx.save();ctx.globalAlpha*=a;ctx.drawImage(sprite,p.x-size,p.y-size*.54,size*2,size*1.08);ctx.restore()})
  }
 }
}
const W3_RADAR_SWATCHES=[[0,'#9098b4'],[10,'#4568a6'],[20,'#43d67e'],[30,'#0b840e'],[40,'#ffe200'],[50,'#f80000'],[60,'#ffeaff'],[70,'#a400f7'],[80,'#04adb0'],[90,'#013030']];
const W3_READABLE={
 cloud:['Thin / scattered','Partly covered','Dense / overcast','Cloud shapes move with modeled winds at their altitude. Motion is illustrative and accelerated, not observed or time-accurate.'],
 wind:['Calmer','Moderate','Strong','Arrow direction = where wind travels; longer arrows / warmer colors = faster wind.'],
 temperature:['Very cold','Cool to mild','Warm / hot','Color is air temperature (°F), not heat index.'],
 humidity:['Dry','Moist','Near saturation','Color is relative humidity, not rainfall chance.'],
 precipitation:['Little / none','Increasing','Heavy amount','Ground shading shows forecast liquid-equivalent accumulation per hour.'],
 pressure:['Lower pressure','Typical range','Higher pressure','Ground colors show mean sea-level pressure in hPa.'],
 cape:['Little instability','Increasing instability','High potential buoyancy','CAPE cannot predict thunderstorms by itself.'],
 terrain:['Sea level / lowlands','Hills','High elevations','Relief is real digital elevation; terrain-only exaggeration changes appearance, not actual metres.']
};
function w3ScaleHTML(vals,unit){return '<div class="w3-swatches">'+vals.map(([n,c])=>'<div><i style="background:'+c+'"></i><span>'+esc(n)+'</span></div>').join('')+'</div><small class="w3-unit">'+esc(unit)+'</small>'}
function w3Legend(){let s=w3,e=w3Get('w3directlegend');if(!s||!e)return;let m=W3_MODES[s.mode],r=W3_READABLE[s.mode],values=m.scale.map((col,i)=>{let v=m.min+(m.max-m.min)*i/(m.scale.length-1);return [s.mode==='terrain'?Number(wxHeightValue(v).toFixed(['mi','km'].includes(wxUnitPrefs.altitude)?2:0)):wxConvert(v,m.units).value.toFixed(wxPrecision(w3ModeUnit(s.mode),s.mode==='precipitation'?2:0)),col]});
 if(s.mode==='cloud'&&!s.section)values=[[0,'#152b3a'],[25,'#526675'],[50,'#8d9da7'],[75,'#cbdae1'],[100,'#f0f5fc']];
 let source=s.mode==='terrain'?'Elevation · '+(s.dem?s.dem.source:'terrain source pending'):'Forecast model · '+m.label;
 let content=w3Active(s).filter(k=>k!=='terrain').map(k=>w3LayerLegend(s,k)).join('<div class="w3-leg-separator"></div>');
 if(s.mapStyle==='relief'){let tm=W3_MODES.terrain;content+=(content?'<div class="w3-leg-separator"></div>':'')+'<div class="w3-legend-head"><strong>Terrain elevation · '+esc(s.dem?.source||'elevation loading')+'</strong><span class="w3-badge observed">TERRAIN</span></div>'+w3ScaleHTML(tm.scale.map((c,i)=>[Number(wxHeightValue(tm.max*i/(tm.scale.length-1)).toFixed(['mi','km'].includes(wxUnitPrefs.altitude)?2:0)),c]),wxUnitPrefs.altitude+' MSL')+'<div class="w3-words"><span>Lowland</span><span>Hills</span><span>High elevation</span></div><p>Colors show actual elevation above sea level; relief is visually exaggerated.</p>'}else{content+=(content?'<div class="w3-leg-separator"></div>':'')+'<p>'+ (s.mapStyle==='satellite'?'Satellite / aerial background shows archived ground imagery, not live cloud observations.':'Street map colors show geographic features, not weather.')+'</p>';}
 if(!s.modelVisible||!s.layers.size)content+='<p>Model overlay is off. Radar and warnings, if enabled, are independent observations.</p>';
 if(s.radar&&s.lead===0)content+='<div class="w3-leg-separator"></div><div class="w3-legend-head"><strong>Live NEXRAD reflectivity (radar)</strong><span class="w3-badge observed">OBSERVED</span></div>'+w3ScaleHTML(W3_RADAR_SWATCHES,'dBZ · radar return strength')+'<div class="w3-words"><span>Weak returns</span><span>Strong returns</span><span>Very high reflectivity</span></div><p>Green is generally weaker than yellow and red. White, pink and purple are stronger returns on this IEM scale. Reflectivity is not a direct rain rate or proof of hail. <a href="https://mesonet.agron.iastate.edu/GIS/rasters.php?rid=2" target="_blank" rel="noopener">Official color table</a>.</p>';
 content+='<div class="w3-leg-separator"></div><div class="w3-symbols">'+(s.grid?'<span><i class="w3dot blue"></i> Forecast sample location</span><span><i class="w3dot gold"></i> Selected point'+(s.modelVisible?' / pressure level':'')+'</span>'+(s.modelVisible?'<span><i class="w3line"></i> Altitude scale ('+wxUnitPrefs.altitude+' MSL)</span><span><b>hPa</b> Pressure identifier · gold guides align with actual selected-column heights</span>':'')+'':'<span><i class="w3dot gold"></i> Selected forecast point</span>')+(s.warnings&&s.lead===0?'<span><i class="w3outline orange"></i> Official warning</span><span><i class="w3outline yellow"></i> Watch / advisory</span>':'')+'<span><b>N E S W</b> Compass directions</span></div>';
 content+='<div class="w3-leg-separator"></div><div class="w3-symbols"><span><i class="w3dot gps"></i> Current device location</span><span><i class="w3gpsring"></i> Reported location accuracy area</span></div>';e.innerHTML=content
}

// Full-screen instrument: native browser fullscreen where supported, and a viewport
// overlay for iOS Safari / installed web apps that do not expose element fullscreen.
function w3ToggleFullscreen(){
 const s=w3,root=w3Get('w3root');if(!s||!root)return;if(s.fullscreen){w3ExitFullscreen(s);return}
 s.fullscreen=true;s.nativeFull=false;s.prevOverflow=document.body.style.overflow;s.prevScroll=window.scrollY;
 document.body.style.overflow='hidden';root.classList.add('w3-fullscreen');s.fullInert=[];for(let node=root;node&&node!==document.body;node=node.parentElement){for(let sib of node.parentElement?.children||[]){if(sib!==node&&!sib.inert){sib.inert=true;s.fullInert.push(sib)}}}
 s.fullControls=false;s.fullLegend=false;
 // Keep the same live timeline and handlers; relocate into the control drawer.
 let tl=w3Get('w3timeline');s.timelineParent=tl.parentNode;s.timelineNext=tl.nextSibling;w3Get('w3controls').prepend(tl);
 w3FullscreenSync(s);
 if(typeof root.requestFullscreen==='function'&&document.fullscreenEnabled){try{let req=root.requestFullscreen();Promise.resolve(req).then(()=>{if(w3===s&&s.fullscreen){s.nativeFull=document.fullscreenElement===root;w3Request()}else if(document.fullscreenElement===root)document.exitFullscreen?.().catch(()=>{})}).catch(()=>{})}catch{}}
 w3Request()
}
function w3FullscreenPanel(panel){let s=w3;if(!s?.fullscreen)return;let prop=panel==='controls'?'fullControls':'fullLegend';s[prop]=!s[prop];if(window.innerWidth<760&&s[prop])s[panel==='controls'?'fullLegend':'fullControls']=false;w3FullscreenSync(s);w3Request()}
function w3FullscreenSync(s){
 let root=w3Get('w3root');if(!root)return;root.classList.toggle('w3-full-controls',s.fullscreen&&s.fullControls);root.classList.toggle('w3-full-legend',s.fullscreen&&s.fullLegend);
 let btn=w3Get('w3fullscreen'),corner=w3Get('w3fullcorner');btn.textContent=s.fullscreen?'✕ Exit full screen':'⛶ Full screen';btn.setAttribute('aria-pressed',String(s.fullscreen));corner.setAttribute('aria-label',s.fullscreen?'Exit full screen':'Full screen');corner.title=s.fullscreen?'Exit full screen':'Full screen';corner.textContent=s.fullscreen?'×':'⛶';w3Get('w3showcontrols').setAttribute('aria-expanded',String(!!s.fullControls));w3Get('w3showlegend').setAttribute('aria-expanded',String(!!s.fullLegend))
}
function w3ExitFullscreen(s,cleanup=false){if(!s)return;let root=w3Get('w3root');
 if(s.fullscreen){s.fullscreen=false;s.nativeFull=false;root?.classList.remove('w3-fullscreen','w3-full-controls','w3-full-legend');let tl=w3Get('w3timeline');if(tl&&s.timelineParent){s.timelineParent.insertBefore(tl,s.timelineNext&&s.timelineNext.parentNode===s.timelineParent?s.timelineNext:null)}document.body.style.overflow=s.prevOverflow||'';for(let el of s.fullInert||[])el.inert=false;s.fullInert=[];if(document.fullscreenElement===root&&document.exitFullscreen){try{Promise.resolve(document.exitFullscreen()).catch(()=>{})}catch{}}if(!cleanup){w3FullscreenSync(s);window.scrollTo(0,s.prevScroll||0);w3Request()}}
 if(cleanup){document.removeEventListener('fullscreenchange',s.fullListener);document.removeEventListener('keydown',s.fullKey)}
}

// Adaptive detail: request only tiles intersecting the displayed terrain, after the
// camera rests. Retain the regional overview while finer imagery downloads.
function w3EOXCredit(){return '<a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024) · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a>'}
function w3MaxTileZoom(kind){return ({map:19,usgs:21,ncortho:20,frortho:20,eox:14,nasa:8,nasarelief:8,radar:9})[kind]||12}
function w3VisiblePolygon(s,p,pad=0){return p.length>0&&!p.some(q=>q.behind||!Number.isFinite(q.x)||!Number.isFinite(q.y))&&!(Math.max(...p.map(q=>q.x)) < -pad || Math.min(...p.map(q=>q.x)) > s.w+pad || Math.max(...p.map(q=>q.y)) < -pad || Math.min(...p.map(q=>q.y)) > s.h+pad)}
function w3TextureIntersects(tex,uv){return !(Math.max(...uv.map(q=>q[0]))<0||Math.min(...uv.map(q=>q[0]))>tex.canvas.width||Math.max(...uv.map(q=>q[1]))<0||Math.min(...uv.map(q=>q[1]))>tex.canvas.height)}
function w3ClearHD(s){if(!s)return;clearTimeout(s.hdTimer);s.hdTimer=null;s.hd=null;s.hdKey='';s.hdSig='';s.hdGen++;s.hdPending=false}
function w3GlobeCoordsAt(s,x,y){let r=Math.min(s.w,s.h)*.405*s.globeZoom,X=(x-s.w/2-s.gpanX)/r,Y=(s.h/2+s.gpanY-y)/r,rho=Math.hypot(X,Y);if(rho>.9999)return null;let C=Math.asin(w3Clamp(rho,0,1)),lat0=w3Rad(s.glat),lon0=w3Rad(s.glon);if(rho<1e-7)return [s.glat,s.glon];return [w3Deg(Math.asin(Math.cos(C)*Math.sin(lat0)+Y*Math.sin(C)*Math.cos(lat0)/rho)),w3Deg(lon0+Math.atan2(X*Math.sin(C),rho*Math.cos(lat0)*Math.cos(C)-Y*Math.sin(lat0)*Math.sin(C)))]}
function w3DetailCandidate(s){
 let globe=s.view==='globe',kind=globe?w3GlobeKind(s):w3RegionKind(s),base=globe?s.globalTiles:s.tiles,b,z;
 if(globe){if(s.globeZoom<1.7||!base?.loaded)return null;let pts=[];for(let r=0;r<=8;r++)for(let c=0;c<=8;c++){let a=w3GlobeCoordsAt(s,s.w*c/8,s.h*r/8);if(a)pts.push([w3Clamp(a[0],-85,85),s.glon+w3Wrap(a[1]-s.glon)])}if(pts.length<3)return null;let lats=pts.map(p=>p[0]),lons=pts.map(p=>p[1]),spanLat=Math.max(...lats)-Math.min(...lats),spanLon=Math.max(...lons)-Math.min(...lons);if(spanLon>140)return null;b={north:Math.min(85,Math.max(...lats)+spanLat*.12),south:Math.max(-85,Math.min(...lats)-spanLat*.12),west:Math.min(...lons)-spanLon*.12,east:Math.max(...lons)+spanLon*.12};if(kind==='nasa')kind=w3ImageryKind(b);z=Math.min(w3MaxTileZoom(kind),Math.max(3,Math.ceil(Math.log2(360/Math.max(.000001,b.east-b.west)*s.w/256))+1))
 }else{if(!s.bounds||kind==='relief'||!base?.loaded||!s.groundTriangles?.length)return null;
  // Match the real source of the overview if it fell back to NASA.
  kind=base.kind||kind;let minLat=Infinity,maxLat=-Infinity,minLon=Infinity,maxLon=-Infinity;
  for(let t of s.groundTriangles){if(!w3VisiblePolygon(s,t.p,30))continue;for(let v of t.v){minLat=Math.min(minLat,v.lat);maxLat=Math.max(maxLat,v.lat);minLon=Math.min(minLon,v.lon);maxLon=Math.max(maxLon,v.lon)}}
  if(!Number.isFinite(minLat)||maxLon-minLon<1e-7)return null;let dy=(maxLat-minLat)*.08,dx=(maxLon-minLon)*.08;b={north:Math.min(s.bounds.north,maxLat+dy),south:Math.max(s.bounds.south,minLat-dy),west:Math.max(s.bounds.west,minLon-dx),east:Math.min(s.bounds.east,maxLon+dx)};
  z=Math.min(w3MaxTileZoom(kind),Math.max(base.z+1,Math.ceil(Math.log2(360/Math.max(.0001,b.east-b.west)*s.w/256))+1));
 }
 let e=w3TileExtent(b,z);while(e.nx*e.ny>42&&z>0)e=w3TileExtent(b,--z);if(z<=base.z&&kind===base.kind||e.nx*e.ny<1||e.nx*e.ny>42)return null;let key=[s.view,kind,z,e.minx,e.miny,e.maxx,e.maxy,s.loadId].join(':');return {b,z,kind,key}
}
function w3ScheduleHD(s){
 if(s.detail)return;if(s.dragging){clearTimeout(s.hdTimer);s.hdTimer=null;s.hdSig='';return}
 let sig=[s.view,s.mapStyle,s.w,s.h,s.zoom,s.globeZoom,s.yaw,s.tilt,s.panX,s.panY,s.glat,s.glon,s.gpanX,s.gpanY,s.baseId,s.globeBaseId,s.tiles?.loaded,s.globalTiles?.loaded,s.demVersion,s.modelVisible,s.mode].join('|');
 if(sig===s.hdSig)return;s.hdSig=sig;clearTimeout(s.hdTimer);
 s.hdTimer=setTimeout(()=>{s.hdTimer=null;if(w3!==s||s.dead||s.dragging)return;let a=w3DetailCandidate(s);if(!a||a.key===s.hdKey)return;s.hdKey=a.key;let generation=++s.hdGen;s.hdPending=true;w3SyncBaseUI();const valid=()=>w3===s&&!s.dead&&s.hdGen===generation&&s.hdKey===a.key;
 w3Texture(a.b,a.z,a.kind,valid,t=>{if(!valid())return;if(t.done){s.hdPending=false;if(t.loaded)s.hd=t;w3SyncBaseUI();w3Request()}}).catch(()=>{if(valid()){s.hdPending=false;w3SyncBaseUI()}})
 },320)
}
// Device position is shown independently of the forecast sample and is never fabricated.
function w3GPSCenter(){let s=w3;if(!s)return;wxGPSConnect(f=>{if(w3!==s||s.dead)return;if(s.detail){s.detail.lat=f.latitude;s.detail.lon=f.longitude;let h=w3LocalSample(s,f.latitude,f.longitude);if(h!==null)s.detail.ref=h;if(s.view==='region'){s.place={name:'My location',latitude:f.latitude,longitude:f.longitude};wxPrefs.place=s.place;w3UpdatePlaceUI();w3Load(true)}w3Request();w3GPSUI(wxGPS);return}if(s.view==='globe'){s.glon=f.longitude;s.glat=w3Clamp(f.latitude,-80,80);s.gpanX=s.gpanY=0;w3Request();w3GPSUI(wxGPS);return}
 if(Math.abs(f.latitude)>78){toast('This location is outside the regional model view. Opening the globe.');w3Switch('globe');s.glon=f.longitude;s.glat=w3Clamp(f.latitude,-80,80);s.gpanX=s.gpanY=0;w3Request();return}
 let p={name:'My location',latitude:f.latitude,longitude:f.longitude};s.place=p;wxPrefs.place=p;s.glon=f.longitude;s.glat=f.latitude;s.panX=s.panY=0;s.zoom=1;w3UpdatePlaceUI();w3Load();w3GPSUI(wxGPS)
 })}
function w3GPSLocation(s,f){if(!s.bounds||!f)return null;let b=s.bounds,lon=b.lo+w3Wrap(f.longitude-b.lo),x=(lon-b.west)/(b.east-b.west)*2-1,z=(b.north-f.latitude)/(b.north-b.south)*2-1;return {x,z,inside:x>=-1&&x<=1&&z>=-1&&z<=1,lon}}
function w3GPSUI(g){let s=w3;if(!s)return;let chip=w3Get('w3gpschip'),btn=w3Get('w3gps'),detail=w3Get('w3gpsdetail'),stop=w3Get('w3gpsstop');if(!chip||!btn)return;let label=wxGPSText();if(g.fix&&s.view==='region'&&s.bounds&&!w3GPSLocation(s,g.fix)?.inside)label+=' · outside region';chip.textContent=label;chip.classList.toggle('has-fix',!!g.fix);btn.textContent=g.fix?'◎ Recenter GPS':g.state==='waiting'?'◎ Locating…':'◎ Locate me';if(detail)detail.textContent=g.fix?g.fix.latitude.toFixed(5)+'°, '+g.fix.longitude.toFixed(5)+'° · '+label+' · fix '+new Date(g.fix.time).toLocaleTimeString():'GPS shows the device-provided position after permission. '+label;if(stop)stop.hidden=!g.active&&!g.fix;w3Request()}
function w3DrawGPS(s,ctx){let f=wxGPS.fix;if(!f)return;let p;
 if(s.view==='globe'){p=w3GProject(s,f.latitude,f.longitude);if(p.d<0)return}
 else{let q=w3GPSLocation(s,f);if(!q?.inside)return;let x=q.x,z=q.z,y=w3Y(w3ElevInterpolated(x,z))+.03;p=w3Pro(s,x,y,z);if(f.accuracy>0){let pts=[],b=s.bounds,dy=f.accuracy/111195,dx=dy/Math.max(.05,Math.cos(w3Rad(f.latitude)));for(let i=0;i<=48;i++){let a=i*Math.PI*2/48,lat=f.latitude+dy*Math.cos(a),lon=f.longitude+dx*Math.sin(a),r=w3GPSLocation(s,{latitude:lat,longitude:lon});if(r.inside)pts.push(w3Pro(s,r.x,w3Y(w3ElevInterpolated(r.x,r.z))+.035,r.z))}if(pts.length>3)w3Path(ctx,pts,'rgba(31,140,255,.17)','#4da9ffb0',1.4)}}
 if(p.x<-20||p.x>s.w+20||p.y<-20||p.y>s.h+20)return;ctx.save();ctx.beginPath();ctx.arc(p.x,p.y,13,0,Math.PI*2);ctx.fillStyle='rgba(28,148,255,.22)';ctx.fill();ctx.beginPath();ctx.arc(p.x,p.y,7,0,Math.PI*2);ctx.fillStyle='#2398ff';ctx.fill();ctx.strokeStyle='#ffffff';ctx.lineWidth=2.2;ctx.stroke();if(!s.labels){ctx.restore();return}const text='GPS'+(f.accuracy==null?'':' ±'+wxDistance(f.accuracy));ctx.font='600 12px system-ui';let tw=ctx.measureText(text).width,xx=Math.min(s.w-tw-20,p.x+13),yy=Math.max(18,p.y-16);ctx.fillStyle='#071b2ce8';ctx.fillRect(xx-5,yy-10,tw+10,20);ctx.fillStyle='#d7f0ff';ctx.textBaseline='middle';ctx.fillText(text,xx,yy);ctx.restore()
}
