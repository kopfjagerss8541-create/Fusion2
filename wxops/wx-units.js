'use strict';
// Presentation preferences only. Forecast samples, map coordinates and scientific
// calculations keep their original units; no resampling or forecast refetch for 3D.
const WX_UNIT_KEY='weatherlab-display-units-v1';
let wxUnitPrefs={system:'us',altitude:'ft'};
try{const p=JSON.parse(localStorage.getItem(WX_UNIT_KEY)||'{}');if(['us','metric'].includes(p.system))wxUnitPrefs.system=p.system;if(['ft','mi','m','km'].includes(p.altitude))wxUnitPrefs.altitude=p.altitude}catch{}
const WX_UNIT_NAMES={ft:'feet',mi:'miles',m:'meters',km:'kilometers'};
const WX_HEIGHT_METERS={ft:.3048,mi:1609.344,m:1,km:1000};
const wxHasNumber=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v));
function wxConvert(v,source,difference=false){
 const raw=String(source||'').trim(),u=({inch:'in',inches:'in',meter:'m',metres:'m',meters:'m',feet:'ft',foot:'ft',kilometers:'km',miles:'mi','kmh':'km/h','° F':'°F','° C':'°C'})[raw]||raw,us=wxUnitPrefs.system==='us';let n=wxHasNumber(v)?Number(v):null,f=1,offset=0,out=u;
 const rules={
 '°F':us?['°F',1,0]:['°C',5/9,-32*5/9],
 '°C':us?['°F',9/5,32]:['°C',1,0],
 'mph':us?['mph',1]:['km/h',1.609344],
 'km/h':us?['mph',1/1.609344]:['km/h',1],
 'm/s':us?['mph',2.236936292]:['km/h',3.6],
 'kn':us?['kt',1]:['km/h',1.852],
 'kt':us?['kt',1]:['km/h',1.852],
 'hPa':us?['inHg',.0295299830714]:['hPa',1],
 'mbar':us?['inHg',.0295299830714]:['hPa',1],
 'Pa':us?['inHg',.000295299830714]:['hPa',.01],
 'inHg':us?['inHg',1]:['hPa',33.8638866667],
 'in':us?['in',1]:['mm',25.4],
 'mm':us?['in',1/25.4]:['mm',1],
 'cm':us?['in',1/2.54]:['cm',1],
 'm':us?['ft',1/.3048]:['m',1],
 'ft':us?['ft',1]:['m',.3048],
 'mi':us?['mi',1]:['km',1.609344],
 'km':us?['mi',1/1.609344]:['km',1],
 'm³/s':us?['ft³/s',35.3146667215]:['m³/s',1],
 'm³ s⁻¹':us?['ft³/s',35.3146667215]:['m³/s',1],
 'kg/m³':us?['lb/ft³',.0624279606]:['kg/m³',1]
 };
 if(rules[u]){[out,f,offset=0]=rules[u]}else{out=u}
 return {value:n===null?null:n*f+(difference?0:offset),unit:out,scale:f,offset:difference?0:offset};
}
function wxUnit(source){return wxConvert(null,source).unit}
function wxPrecision(unit,dec=0){return unit==='inHg'?Math.max(2,dec):unit==='in'?Math.max(1,dec):dec}
function wxFormatted(v,source='',dec=0,difference=false){const o=wxConvert(v,source,difference);if(o.value===null)return '—';return o.value.toFixed(wxPrecision(o.unit,dec))+(o.unit?(/^(°|%)/.test(o.unit)?'':' ')+o.unit:'')}
function wxHeightValue(m){return wxHasNumber(m)?Number(m)/WX_HEIGHT_METERS[wxUnitPrefs.altitude]:null}
function wxAltitude(m,precision=null){let v=wxHeightValue(m),u=wxUnitPrefs.altitude;if(v===null)return '—';return v.toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:precision??(['mi','km'].includes(u)?(Math.abs(v)<.1?3:2):0)})+' '+u}
function wxHeightTicks(top){let u=wxUnitPrefs.altitude,step={ft:10000,mi:2,m:3000,km:3}[u],factor=WX_HEIGHT_METERS[u],out=[];for(let v=0;v*factor<=top+1e-6;v+=step)out.push({m:v*factor,label:v.toLocaleString('en-US')+' '+u});return out}
function wxPressureLevel(level,withCustomary=false){return level+' hPa'+(withCustomary&&wxUnitPrefs.system==='us'?' / '+wxFormatted(level,'hPa',2):'')}
function wxFieldUnit(field,source){return /(?:freezing_level_height|geopotential_height|elevation)/.test(field)?wxUnitPrefs.altitude:wxUnit(source)}
function wxFieldValue(v,field,source,dec=0){return /(?:freezing_level_height|geopotential_height|elevation)/.test(field)?wxAltitude(v):wxFormatted(v,source,dec)}
function wxDistance(m){if(!wxHasNumber(m))return '—';return wxUnitPrefs.system==='us'?(m>=160.9344?wxFormatted(m/1609.344,'mi',m<1609.344?2:1):wxFormatted(m,'m',0)):(m>=1000?wxFormatted(m/1000,'km',m%1000===0?0:1):wxFormatted(m,'m',0))}
function wxSourceTemp(v,u){return wxFormatted(v,u==='F'?'°F':'°C',0)}
function wxOfficialWind(s){if(wxUnitPrefs.system==='us')return s||'—';return String(s||'—').replace(/(\d+(?:\.\d+)?)(?=\s*(?:to\s+\d+(?:\.\d+)?\s*)?mph)/gi,n=>String(Math.round(+n*1.609344))).replace(/mph/gi,'km/h')}
function wxCloudAltitudeText(text){return String(text||'').replace(/(\d+(?:\.\d+)?)(?:[–-](\d+(?:\.\d+)?))?\s+km\b/g,(_,a,b)=>{let one=wxAltitude(+a*1000);return b?one.replace(/\s\S+$/,'')+'–'+wxAltitude(+b*1000):one})}
function wxUnitsMarkup(){return '<div class="wx-units-row"><label>Measurements<select data-wxsystem aria-label="Measurement system"><option value="us">U.S. customary</option><option value="metric">Metric</option></select></label><label>Altitude<select data-wxaltitude aria-label="Altitude units"><option value="ft">Feet (ft)</option><option value="mi">Miles (mi)</option><option value="m">Meters (m)</option><option value="km">Kilometers (km)</option></select></label></div>'}
function wxUnitBind(){document.querySelectorAll('[data-wxsystem]').forEach(e=>{e.value=wxUnitPrefs.system;e.onchange=()=>wxSetUnits(e.value, wxUnitPrefs.altitude)});document.querySelectorAll('[data-wxaltitude]').forEach(e=>{e.value=wxUnitPrefs.altitude;e.onchange=()=>wxSetUnits(wxUnitPrefs.system,e.value)});let b=document.getElementById('wxunitbutton');if(b)b.textContent=(wxUnitPrefs.system==='us'?'US':'Metric')+' · '+wxUnitPrefs.altitude}
function wxSetUnits(system,altitude){let previous={...wxUnitPrefs};wxUnitPrefs={system,altitude};try{localStorage.setItem(WX_UNIT_KEY,JSON.stringify(wxUnitPrefs))}catch{}wxUnitBind();if(typeof wxUnitsChanged==='function')wxUnitsChanged(previous)}
function wxUnitInit(){const d=document.getElementById('wxunitdialog'),b=document.getElementById('wxunitbutton'),p=document.getElementById('wxunitfields');if(d&&b&&p){p.innerHTML=wxUnitsMarkup();b.onclick=()=>{wxUnitBind();d.showModal()}}wxUnitBind()}
