'use strict';
const zlib = require('zlib');
const SIG = Buffer.from([137,80,78,71,13,10,26,10]);
function readPNG(buf){
  if (buf.length<8 || buf.compare(SIG,0,8,0,8)!==0) throw new Error('not a PNG');
  let off=8, w=0,h=0,bd=0,ct=0,il=0; const idat=[];
  while(off<buf.length){
    const len=buf.readUInt32BE(off); const type=buf.toString('ascii',off+4,off+8); off+=8;
    const data=buf.slice(off,off+len); off+=len+4; // skip CRC
    if(type==='IHDR'){ w=data.readUInt32BE(0); h=data.readUInt32BE(4); bd=data[8]; ct=data[9]; il=data[12];
      if(bd!==8) throw new Error('only 8‑bit PNG supported (got '+bd+')');
      if(il!==0) throw new Error('interlaced PNG not supported'); }
    else if(type==='IDAT') idat.push(data);
    else if(type==='IEND') break;
  }
  const ch = ct===6?4:ct===2?3:ct===0?1:ct===4?2:(()=>{throw new Error('unsupported colorType '+ct);})();
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w*ch, out = Buffer.alloc(h*stride);
  let pos=0;
  const pred=(a,b,c)=>{ const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c); return pa<=pb&&pa<=pc?a:(pb<=pc?b:c); };
  for(let y=0;y<h;y++){
    const ft=raw[pos++]; const row=raw.slice(pos,pos+stride); pos+=stride;
    const o=y*stride, prev=o-stride;
    for(let x=0;x<stride;x++){
      const a=x>=ch?out[o+x-ch]:0, b=y>0?out[prev+x]:0, c=(x>=ch&&y>0)?out[prev+x-ch]:0; let v=row[x];
      if(ft===1)v+=a; else if(ft===2)v+=b; else if(ft===3)v+=(a+b)>>1; else if(ft===4)v+=pred(a,b,c);
      out[o+x]=v&255;
    }
  }
  return {width:w,height:h,channels:ch,data:out};
}
module.exports={readPNG};