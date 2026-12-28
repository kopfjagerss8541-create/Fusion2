'use strict';
// Decode the uncompressed single-band floating point GeoTIFF returned from
// USGS 3DEP. Unsupported encodings fail closed to existing Terrarium data.
function w3FloatTIFF(buffer){
 const dv=new DataView(buffer);if(dv.byteLength<16)throw Error('Invalid TIFF');const little=dv.getUint16(0,false)===0x4949;
 if(!little&&dv.getUint16(0,false)!==0x4d4d||dv.getUint16(2,little)!==42)throw Error('Not a TIFF');
 const u16=i=>dv.getUint16(i,little),u32=i=>dv.getUint32(i,little),ifd=u32(4),n=u16(ifd),tags={};
 const sizes={1:1,3:2,4:4,11:4,12:8};for(let j=0;j<n;j++){let i=ifd+2+j*12,t=u16(i),type=u16(i+2),count=u32(i+4),size=sizes[type];if(!size||count>1e6||count<1)continue;let off=size*count<=4?i+8:u32(i+8);if(off+size*count>dv.byteLength)continue;let a=[];for(let k=0;k<count;k++){let p=off+k*size;a.push(type===1?dv.getUint8(p):type===3?u16(p):type===4?u32(p):type===11?dv.getFloat32(p,little):dv.getFloat64(p,little))}tags[t]=a}
 const w=tags[256]?.[0],h=tags[257]?.[0],bits=tags[258]?.[0],fmt=tags[339]?.[0]??1,compression=tags[259]?.[0]??1,samples=tags[277]?.[0]??1,offsets=tags[273],counts=tags[279];
 if(!w||!h||w*h>3000000||bits!==32||fmt!==3||compression!==1||samples!==1||!offsets||!counts)throw Error('Unsupported DEM encoding');
 let data=new Float32Array(w*h);data.fill(NaN);let pos=0;for(let j=0;j<offsets.length;j++){let off=offsets[j],count=counts[j];if(off+count>dv.byteLength)throw Error('Invalid strip');for(let k=0;k<count&&pos<data.length;k+=4){let v=dv.getFloat32(off+k,little);data[pos++]=Number.isFinite(v)&&v>=-12000&&v<=9000?v:NaN}}
 if(pos!==w*h)throw Error('Incomplete DEM');return {w,h,data};
}
function w3USGSBounds(b){return b.south>=18&&b.north<=72&&b.west>=-180&&b.east<=-60}
function w3USGSDEMJob(s,b){
 if(!w3USGSBounds(b)||s.detail.mpp>35)return null;
 let d=s.detail,z=w3Clamp(Math.round(Math.log2(156543.03*w3LocalScale(d.lat)/Math.max(1,d.mpp*1.7))),8,18),[x,y]=w3Merc(b.north,b.west,z),[x2,y2]=w3Merc(b.south,b.east,z);
 let step=64;x=Math.floor(x/step)*step;y=Math.floor(y/step)*step;x2=Math.ceil(x2/step)*step;y2=Math.ceil(y2/step)*step;
 let span=256*2**z,w=x2-x,h=y2-y,f=Math.max(1,w/512,h/512);if(w<1||h<1)return null;
 let size=[Math.max(32,Math.ceil(w/f)),Math.max(32,Math.ceil(h/f))],m=40075016.68557849,box=[(x/span-.5)*m,(.5-y2/span)*m,(x2/span-.5)*m,(.5-y/span)*m];
 return {key:[z,x,y,x2,y2,...size].join(':'),z,x,y,x2,y2,size,box}
}
async function w3USGSDEM(s,d,job){
 if(!job||d.usgsKey===job.key)return;d.usgsKey=job.key;let gen=d.usgsGen=(d.usgsGen||0)+1;
 try{let url='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?'+new URLSearchParams({bbox:job.box.join(','),bboxSR:'3857',imageSR:'3857',size:job.size.join(','),format:'tiff',pixelType:'F32',compression:'None',adjustAspectRatio:'false',interpolation:'RSP_BilinearInterpolation',f:'image'});let r=await fetch(url,{signal:AbortSignal.timeout(28000)});if(!r.ok)throw Error('3DEP unavailable');let data=w3FloatTIFF(await r.arrayBuffer());if(w3!==s||s.detail!==d||d.usgsGen!==gen)return;d.usgsDEM={...job,...data};let ref=w3USGSSample(s,d.lat,d.lon);if(ref!==null)d.ref=ref;d.cache=null;s.buildCache=null;d.uiKey='';w3Request()}catch(e){if(w3===s&&s.detail===d&&d.usgsGen===gen){console.info('3DEP terrain fallback:',e.message);d.usgsUnavailable=true;d.uiKey='';w3Request()}}
}
function w3USGSSample(s,lat,lon){
 let d=s.detail,g=d?.usgsDEM;if(!g)return null;let [x,y]=w3Merc(lat,d.lon+w3Wrap(lon-d.lon),g.z),u=(x-g.x)/(g.x2-g.x)*g.w-.5,v=(y-g.y)/(g.y2-g.y)*g.h-.5;
 if(u<0||v<0||u>=g.w-1||v>=g.h-1)return null;
 let a=Math.floor(u),b=Math.floor(v),f=u-a,t=v-b,A=g.data[b*g.w+a],B=g.data[b*g.w+a+1],C=g.data[(b+1)*g.w+a],D=g.data[(b+1)*g.w+a+1];if(![A,B,C,D].every(Number.isFinite))return null;
 return Math.max(0,(A*(1-f)+B*f)*(1-t)+(C*(1-f)+D*f)*t)
}
