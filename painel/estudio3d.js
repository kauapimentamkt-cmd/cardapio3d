/* Estúdio 3D do Pratô: tudo roda no navegador do restaurante.
   - giro 360° a partir de um vídeo do prato girando (detecta sozinho onde a volta fecha)
   - modelo para "Ver na minha mesa" (GLB em tamanho real) a partir de uma foto de cima */
(function(){
  const esperaEv=(el,ev)=>new Promise((ok,er)=>{const a=()=>{l();ok();},b=()=>{l();er(new Error('vídeo'));},l=()=>{el.removeEventListener(ev,a);el.removeEventListener('error',b);};el.addEventListener(ev,a);el.addEventListener('error',b);});
  const webpOk=(()=>{try{const c=document.createElement('canvas');c.width=c.height=2;return c.toDataURL('image/webp').startsWith('data:image/webp');}catch(e){return false;}})();
  const blobDe=(c,q)=>new Promise(r=>c.toBlob(r,webpOk?'image/webp':'image/jpeg',q));

  /* ---------- vídeo ---------- */
  async function abreVideo(file){
    const v=document.createElement('video');v.muted=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';v.crossOrigin='anonymous';
    v.src=URL.createObjectURL(file);
    await Promise.race([esperaEv(v,'loadeddata'),new Promise((_,er)=>setTimeout(()=>er(new Error('tempo')),20000))]);
    if(!isFinite(v.duration)){v.currentTime=1e9;await esperaEv(v,'seeked').catch(()=>{});v.currentTime=0;await esperaEv(v,'seeked').catch(()=>{});}
    try{await v.play();v.pause();}catch(e){}
    if(!v.videoWidth||!isFinite(v.duration))throw new Error('formato');
    return v;
  }
  const vaiPara=(v,t)=>new Promise(ok=>{const h=()=>{v.removeEventListener('seeked',h);ok();};v.addEventListener('seeked',h);v.currentTime=Math.max(0,Math.min(t,v.duration-0.04));setTimeout(h,4000);});

  /* lê o vídeo em baixa resolução, acha onde a volta completa e devolve miniaturas para a prévia */
  async function analisa(file,onP){
    const v=await abreVideo(file),dur=v.duration;
    if(dur<1.5)throw new Error('curto');
    const passo=Math.max(1/10,dur/140),n=Math.floor(dur/passo)+1;
    const W=200,H=Math.round(W*v.videoHeight/v.videoWidth),c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});
    const sw=32,sh=Math.max(8,Math.round(32*H/W)),cs=document.createElement('canvas');cs.width=sw;cs.height=sh;const gs=cs.getContext('2d',{willReadFrequently:true});
    const thumbs=[],assin=[];
    for(let k=0;k<n;k++){const t=k*passo;await vaiPara(v,t);g.drawImage(v,0,0,W,H);
      const im=new Image();im.src=c.toDataURL('image/jpeg',.7);thumbs.push({t,im});
      gs.drawImage(c,W*.15,H*.15,W*.7,H*.7,0,0,sw,sh);const d=gs.getImageData(0,0,sw,sh).data,a=new Float32Array(sw*sh);
      for(let i=0;i<a.length;i++)a[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;assin.push(a);onP&&onP((k+1)/n);}
    const dist=(a,b)=>{let s=0;for(let i=0;i<a.length;i++){const x=a[i]-b[i];s+=x*x;}return s/a.length;};
    const d0=assin.map(a=>dist(assin[0],a));
    let fim=n-1,melhor=Infinity;const ini=Math.floor(n*.35);
    for(let k=ini;k<n;k++)if(d0[k]<melhor){melhor=d0[k];fim=k;}
    const media=d0.slice(1).reduce((s,x)=>s+x,0)/Math.max(1,n-1);
    const achou=melhor<media*.45;
    URL.revokeObjectURL(v.src);
    return{dur,thumbs,fimT:achou?thumbs[fim].t:dur,achou,razao:v.videoWidth/v.videoHeight};
  }

  /* extrai os quadros finais em alta e devolve os blobs */
  async function quadros(file,fimT,total,onP){
    const v=await abreVideo(file),W=Math.min(1280,v.videoWidth),H=Math.round(W*v.videoHeight/v.videoWidth);
    const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');const out=[];
    for(let k=0;k<total;k++){await vaiPara(v,fimT*k/total);g.drawImage(v,0,0,W,H);out.push(await blobDe(c,.8));onP&&onP((k+1)/total);}
    URL.revokeObjectURL(v.src);return{blobs:out,ext:webpOk?'webp':'jpg',tipo:webpOk?'image/webp':'image/jpeg'};
  }

  /* ---------- GLB a partir da foto ---------- */
  function textura(img,cx,cy,raio,lado=1024){
    // cx,cy,raio em fração da imagem (0..1, raio relativo ao menor lado)
    const c=document.createElement('canvas');c.width=c.height=lado;const g=c.getContext('2d');
    g.fillStyle='#f4f2ee';g.fillRect(0,0,lado,lado);
    const m=Math.min(img.naturalWidth||img.width,img.naturalHeight||img.height),r=raio*m,sx=cx*(img.naturalWidth||img.width)-r,sy=cy*(img.naturalHeight||img.height)-r;
    g.save();g.beginPath();g.arc(lado/2,lado/2,lado/2,0,Math.PI*2);g.clip();g.drawImage(img,sx,sy,2*r,2*r,0,0,lado,lado);g.restore();
    return c;
  }
  function glb({jpeg,diametro,altura}){
    const R=diametro/2,h=altura,S=72;
    // primitiva 1: tampo com a foto
    const pT=[0,h,0],nT=[0,1,0],uT=[.5,.5],iT=[];
    for(let s=0;s<=S;s++){const a=s/S*Math.PI*2,x=Math.cos(a)*R,z=Math.sin(a)*R;pT.push(x,h,z);nT.push(0,1,0);uT.push(.5+x/(2*R),.5+z/(2*R));}
    for(let s=1;s<=S;s++)iT.push(0,s+1,s);
    // primitiva 2: lateral e fundo (cor lisa)
    const pL=[],nL=[],iL=[];
    for(let s=0;s<=S;s++){const a=s/S*Math.PI*2,c=Math.cos(a),z=Math.sin(a);pL.push(c*R,h,z*R,c*R*.97,0,z*R*.97);const nn=Math.hypot(1,.15);nL.push(c/nn,.15/nn,z/nn,c/nn,.15/nn,z/nn);}
    for(let s=0;s<S;s++){const a=s*2;iL.push(a,a+2,a+1,a+1,a+2,a+3);}
    const b0=pL.length/3;pL.push(0,0,0);nL.push(0,-1,0);
    for(let s=0;s<=S;s++){const a=s/S*Math.PI*2;pL.push(Math.cos(a)*R*.97,0,Math.sin(a)*R*.97);nL.push(0,-1,0);}
    for(let s=1;s<=S;s++)iL.push(b0,b0+s,b0+s+1);
    // buffer binário
    const partes=[],views=[],acc=[];let off=0;
    const add=(ta,target)=>{const pad=(4-(off%4))%4;if(pad){partes.push(new Uint8Array(pad));off+=pad;}const bytes=new Uint8Array(ta.buffer,ta.byteOffset,ta.byteLength);partes.push(bytes);
      const v={buffer:0,byteOffset:off,byteLength:bytes.byteLength};if(target)v.target=target;views.push(v);off+=bytes.byteLength;return views.length-1;};
    const minmax=a=>{const mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];for(let i=0;i<a.length;i+=3)for(let j=0;j<3;j++){mn[j]=Math.min(mn[j],a[i+j]);mx[j]=Math.max(mx[j],a[i+j]);}return{min:mn,max:mx};};
    const vec=(arr,tipo,n,mm)=>{const v=add(new Float32Array(arr),34962);const a={bufferView:v,componentType:5126,count:arr.length/n,type:tipo};if(mm)Object.assign(a,minmax(arr));acc.push(a);return acc.length-1;};
    const idx=arr=>{const v=add(new Uint16Array(arr),34963);acc.push({bufferView:v,componentType:5123,count:arr.length,type:'SCALAR'});return acc.length-1;};
    const aPT=vec(pT,'VEC3',3,true),aNT=vec(nT,'VEC3',3),aUT=vec(uT,'VEC2',2),aIT=idx(iT);
    const aPL=vec(pL,'VEC3',3,true),aNL=vec(nL,'VEC3',3),aIL=idx(iL);
    const vImg=add(jpeg);
    const tot=off+((4-(off%4))%4);
    const json={asset:{version:'2.0',generator:'Pratô Cardápio'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:'prato'}],
      meshes:[{primitives:[{attributes:{POSITION:aPT,NORMAL:aNT,TEXCOORD_0:aUT},indices:aIT,material:0},{attributes:{POSITION:aPL,NORMAL:aNL},indices:aIL,material:1}]}],
      materials:[{name:'foto',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.75}},{name:'borda',pbrMetallicRoughness:{baseColorFactor:[.95,.94,.92,1],metallicFactor:0,roughnessFactor:.5}}],
      textures:[{source:0,sampler:0}],samplers:[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}],images:[{bufferView:vImg,mimeType:'image/jpeg'}],
      accessors:acc,bufferViews:views,buffers:[{byteLength:tot}]};
    let js=new TextEncoder().encode(JSON.stringify(json));const jpad=(4-(js.length%4))%4;
    const jsP=new Uint8Array(js.length+jpad);jsP.set(js);jsP.fill(0x20,js.length);
    const bin=new Uint8Array(tot);let o=0;for(const p of partes){bin.set(p,o);o+=p.byteLength;}
    const total=12+8+jsP.length+8+bin.length,out=new DataView(new ArrayBuffer(total));let q=0;
    const u32=x=>{out.setUint32(q,x,true);q+=4;};
    u32(0x46546C67);u32(2);u32(total);u32(jsP.length);u32(0x4E4F534A);new Uint8Array(out.buffer,q,jsP.length).set(jsP);q+=jsP.length;
    u32(bin.length);u32(0x004E4942);new Uint8Array(out.buffer,q,bin.length).set(bin);
    return new Blob([out.buffer],{type:'model/gltf-binary'});
  }
  async function modeloDaFoto(img,{cx=.5,cy=.5,raio=.5,diametroCm=27,alturaCm=1.6}={}){
    const c=textura(img,cx,cy,raio);const jpg=await new Promise(r=>c.toBlob(r,'image/jpeg',.88));
    const buf=new Uint8Array(await jpg.arrayBuffer());
    return glb({jpeg:buf,diametro:diametroCm/100,altura:alturaCm/100});
  }
  window.Estudio3D={analisa,quadros,modeloDaFoto,webpOk};
})();
