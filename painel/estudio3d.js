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

  /* ---------- ajustar um .glb escaneado (app do celular) ---------- */
  function lerGLB(ab){const dv=new DataView(ab);if(dv.getUint32(0,true)!==0x46546C67)throw new Error('naoglb');
    let o=12,json=null,bin=null;while(o<ab.byteLength){const len=dv.getUint32(o,true),tipo=dv.getUint32(o+4,true);const ch=new Uint8Array(ab,o+8,len);
      if(tipo===0x4E4F534A)json=JSON.parse(new TextDecoder().decode(ch));else if(tipo===0x004E4942)bin=ch.slice();o+=8+len;}
    if(!json)throw new Error('naoglb');return{json,bin:bin||new Uint8Array(0)};}
  function escreverGLB(json,bin){let js=new TextEncoder().encode(JSON.stringify(json));const jp=(4-js.length%4)%4,J=new Uint8Array(js.length+jp);J.set(js);J.fill(0x20,js.length);
    const bp=(4-bin.length%4)%4,B=new Uint8Array(bin.length+bp);B.set(bin);const tem=bin.length>0;
    const total=12+8+J.length+(tem?8+B.length:0),dv=new DataView(new ArrayBuffer(total));let q=0;const u=x=>{dv.setUint32(q,x,true);q+=4;};
    u(0x46546C67);u(2);u(total);u(J.length);u(0x4E4F534A);new Uint8Array(dv.buffer,q,J.length).set(J);q+=J.length;
    if(tem){u(B.length);u(0x004E4942);new Uint8Array(dv.buffer,q,B.length).set(B);}return new Blob([dv.buffer],{type:'model/gltf-binary'});}
  const I4=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  const mul=(a,b)=>{const r=new Array(16);for(let c=0;c<4;c++)for(let l=0;l<4;l++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+l]*b[c*4+k];r[c*4+l]=s;}return r;};
  function trs(n){if(n.matrix)return n.matrix.slice();const[t0,t1,t2]=n.translation||[0,0,0],[x,y,z,w]=n.rotation||[0,0,0,1],[s0,s1,s2]=n.scale||[1,1,1];
    return[(1-2*(y*y+z*z))*s0,2*(x*y+z*w)*s0,2*(x*z-y*w)*s0,0, 2*(x*y-z*w)*s1,(1-2*(x*x+z*z))*s1,2*(y*z+x*w)*s1,0, 2*(x*z+y*w)*s2,2*(y*z-x*w)*s2,(1-2*(x*x+y*y))*s2,0, t0,t1,t2,1];}
  const ponto=(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];
  function caixa(json,raiz){const mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];
    const visita=(ni,M)=>{const n=json.nodes[ni],W=mul(M,trs(n));
      if(n.mesh!=null)for(const pr of json.meshes[n.mesh].primitives){const a=json.accessors[pr.attributes.POSITION];if(!a||!a.min||!a.max)continue;
        for(let k=0;k<8;k++){const c=[k&1?a.max[0]:a.min[0],k&2?a.max[1]:a.min[1],k&4?a.max[2]:a.min[2]],w=ponto(W,c);for(let j=0;j<3;j++){mn[j]=Math.min(mn[j],w[j]);mx[j]=Math.max(mx[j],w[j]);}}}
      for(const f of n.children||[])visita(f,W);};
    for(const ni of raiz)visita(ni,I4());if(!isFinite(mn[0]))throw new Error('vazio');return{mn,mx};}
  const rotX=a=>{const c=Math.cos(a),s=Math.sin(a);return[1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1];};
  const rotY=a=>{const c=Math.cos(a),s=Math.sin(a);return[c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1];};
  const rotZ=a=>{const c=Math.cos(a),s=Math.sin(a);return[c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1];};
  /* lado de cima automático: prato é largo e baixo, então o eixo mais curto vira o "para cima" */
  function eixoCima(json){const sc=json.scenes[json.scene||0];const{mn,mx}=caixa(json,sc.nodes);const d=[mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2]];
    return d[1]<=d[0]*0.9&&d[1]<=d[2]*0.9?'y':d[2]<=d[0]&&d[2]<=d[1]?'z':d[0]<=d[1]&&d[0]<=d[2]?'x':'y';}
  async function encolheTexturas(json,bin,max=2048){
    if((json.buffers||[]).length!==1||json.buffers[0].uri||!json.images?.length)return bin;
    const troca={};
    for(const im of json.images){if(im.bufferView==null||!/^image\/(png|jpeg)$/.test(im.mimeType||''))continue;const v=json.bufferViews[im.bufferView];
      const bytes=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
      try{const bmp=await createImageBitmap(new Blob([bytes],{type:im.mimeType}));const k=Math.min(1,max/Math.max(bmp.width,bmp.height));
        if(k>=1&&bytes.length<1.5e6)continue;const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
        const png=im.mimeType==='image/png',b=await new Promise(r=>c.toBlob(r,png?'image/png':'image/jpeg',.86));if(b&&b.size<bytes.length)troca[im.bufferView]=new Uint8Array(await b.arrayBuffer());}catch(e){}}
    if(!Object.keys(troca).length)return bin;
    const partes=[];let off=0;
    json.bufferViews.forEach((v,i)=>{const pad=(4-off%4)%4;if(pad){partes.push(new Uint8Array(pad));off+=pad;}
      const b=troca[i]||bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);partes.push(b);v.byteOffset=off;v.byteLength=b.length;off+=b.length;});
    const nb=new Uint8Array(off);let o=0;for(const p of partes){nb.set(p,o);o+=p.length;}json.buffers[0].byteLength=nb.length;return nb;}
  /* gira, apoia na mesa, centraliza e põe no tamanho real (diâmetro maior = diametroCm) */
  async function ajustaGLB(ab,{cima='auto',virar=false,giro=0,diametroCm=27,texMax=2048}={}){
    const{json,bin:bin0}=lerGLB(ab);const req=json.extensionsRequired||[];
    const sc=json.scenes?.[json.scene||0];if(!sc?.nodes?.length)throw new Error('vazio');
    const up=cima==='auto'?eixoCima(json):cima;
    let R=up==='z'?rotX(-Math.PI/2):up==='x'?rotZ(Math.PI/2):I4();
    if(virar)R=mul(rotX(Math.PI),R);if(giro)R=mul(rotY(giro*Math.PI/2),R);
    const raiz=sc.nodes.slice();const tmp={...json,nodes:[...json.nodes,{matrix:R,children:raiz}]};
    const{mn,mx}=caixa(tmp,[tmp.nodes.length-1]);const larg=Math.max(mx[0]-mn[0],mx[2]-mn[2]);if(!(larg>0))throw new Error('vazio');
    const s=(diametroCm/100)/larg,cx=(mn[0]+mx[0])/2,cz=(mn[2]+mx[2])/2;
    const M=mul([s,0,0,0,0,s,0,0,0,0,s,0,-cx*s,-mn[1]*s,-cz*s,1],R);
    json.nodes.push({name:'Prato (Pratô)',matrix:M,children:raiz});sc.nodes=[json.nodes.length-1];
    const bin=await encolheTexturas(json,bin0,texMax);
    const blob=escreverGLB(json,bin);
    return{blob,cima:up,altCm:(mx[1]-mn[1])*s*100,largCm:diametroCm,compactado:req.length>0};}

  /* ---------- prato 3D com volume: IA de profundidade (Depth Anything V2 Small, Apache-2.0) rodando no navegador ---------- */
  const ORT_BASE='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
  let iaP=null;
  const carregaScript=src=>new Promise((ok,er)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>er(new Error('script'));document.head.appendChild(s);});
  function carregaIA(url,onP){
    if(iaP)return iaP;
    iaP=(async()=>{
      if(!window.ort)await carregaScript(ORT_BASE+'ort.wasm.min.js');
      ort.env.wasm.wasmPaths=ORT_BASE;ort.env.wasm.numThreads=1;
      const r=await fetch(url);if(!r.ok)throw new Error('modelo');
      const tot=+r.headers.get('content-length')||27e6,leitor=r.body?.getReader();let buf;
      if(leitor){const partes=[];let n=0;for(;;){const{done,value}=await leitor.read();if(done)break;partes.push(value);n+=value.length;onP&&onP(Math.min(1,n/tot));}
        buf=new Uint8Array(n);let o=0;for(const p of partes){buf.set(p,o);o+=p.length;}}
      else buf=new Uint8Array(await r.arrayBuffer());
      return ort.InferenceSession.create(buf,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
    })();
    iaP.catch(()=>{iaP=null;});return iaP;}
  const N_IA=518;
  async function profundidade(sess,quadrado){
    const c=document.createElement('canvas');c.width=c.height=N_IA;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(quadrado,0,0,N_IA,N_IA);
    const d=g.getImageData(0,0,N_IA,N_IA).data,A=N_IA*N_IA,x=new Float32Array(3*A),M=[.485,.456,.406],S=[.229,.224,.225];
    for(let i=0;i<A;i++)for(let k=0;k<3;k++)x[k*A+i]=(d[i*4+k]/255-M[k])/S[k];
    const nome=sess.inputNames[0],out=await sess.run({[nome]:new ort.Tensor('float32',x,[1,3,N_IA,N_IA])});
    return out[sess.outputNames[0]].data;}
  /* altura relativa ao prato: tira a inclinação (plano ajustado na faixa perto da borda) e normaliza */
  function relevo(dep,N=N_IA){
    const c=(N-1)/2,R=N/2;const pts=[];
    for(let y=0;y<N;y+=3)for(let x=0;x<N;x+=3){const r=Math.hypot(x-c,y-c)/R;if(r>.80&&r<.95)pts.push([x,y,dep[y*N+x]]);}
    // mínimos quadrados z = a x + b y + k
    let sxx=0,sxy=0,sx=0,syy=0,sy=0,n=0,sxz=0,syz=0,sz=0;for(const[x,y,z]of pts){sxx+=x*x;sxy+=x*y;sx+=x;syy+=y*y;sy+=y;n++;sxz+=x*z;syz+=y*z;sz+=z;}
    const m=[[sxx,sxy,sx],[sxy,syy,sy],[sx,sy,n]],v=[sxz,syz,sz];
    const det=a=>a[0][0]*(a[1][1]*a[2][2]-a[1][2]*a[2][1])-a[0][1]*(a[1][0]*a[2][2]-a[1][2]*a[2][0])+a[0][2]*(a[1][0]*a[2][1]-a[1][1]*a[2][0]);
    const D=det(m)||1,col=(i)=>m.map((l,j)=>l.map((x,k)=>k===i?v[j]:x));const a=det(col(0))/D,b=det(col(1))/D,k=det(col(2))/D;
    const h=new Float32Array(N*N),dentro=[];
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=y*N+x,r=Math.hypot(x-c,y-c)/R;let v_=dep[i]-(a*x+b*y+k);if(r>=1)v_=0;h[i]=v_;if(r<.95)dentro.push(v_);}
    dentro.sort((p,q)=>p-q);const base=dentro[Math.floor(dentro.length*.08)],topo=dentro[Math.floor(dentro.length*.995)]-base||1;
    // suaviza (2 passadas de média 5x5) e normaliza 0..1, zerando perto da borda
    let o=new Float32Array(N*N);for(let i=0;i<h.length;i++)o[i]=Math.max(0,(h[i]-base)/topo);
    for(let p=0;p<2;p++){const t=new Float32Array(N*N);for(let y=0;y<N;y++)for(let x=0;x<N;x++){let s=0,q=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=N||yy>=N)continue;s+=o[yy*N+xx];q++;}t[y*N+x]=s/q;}o=t;}
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const r=Math.hypot(x-c,y-c)/R,f=r>=.985?0:r>.93?(.985-r)/.055:1;o[y*N+x]=Math.min(1,o[y*N+x])*f*f*(3-2*f);}
    return o;}
  function amostra(hm,N,u,v){const x=Math.max(0,Math.min(N-1.001,u*(N-1))),y=Math.max(0,Math.min(N-1.001,v*(N-1))),x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=y0*N+x0;
    return hm[i]*(1-fx)*(1-fy)+hm[i+1]*fx*(1-fy)+hm[i+N]*(1-fx)*fy+hm[i+N+1]*fx*fy;}
  function glbRelevo({jpeg,diametro,base,alturaMax,hm,N=N_IA}){
    const R=diametro/2,NR=90,NS=180,pT=[],uT=[],iT=[];
    pT.push(0,base+alturaMax*amostra(hm,N,.5,.5),0);uT.push(.5,.5);
    for(let r=1;r<=NR;r++)for(let s=0;s<NS;s++){const a=s/NS*Math.PI*2,rr=r/NR*R,x=Math.cos(a)*rr,z=Math.sin(a)*rr,u=.5+x/(2*R),v=.5+z/(2*R);pT.push(x,base+alturaMax*amostra(hm,N,u,v),z);uT.push(u,v);}
    const id=(r,s)=>r===0?0:1+(r-1)*NS+((s%NS)+NS)%NS;
    for(let s=0;s<NS;s++)iT.push(0,id(1,s+1),id(1,s));
    for(let r=1;r<NR;r++)for(let s=0;s<NS;s++){const a=id(r,s),b=id(r,s+1),c=id(r+1,s),d=id(r+1,s+1);iT.push(a,b,c,b,d,c);}
    // normais por média das faces
    const nT=new Float32Array(pT.length);for(let t=0;t<iT.length;t+=3){const[i0,i1,i2]=[iT[t]*3,iT[t+1]*3,iT[t+2]*3];
      const ux=pT[i1]-pT[i0],uy=pT[i1+1]-pT[i0+1],uz=pT[i1+2]-pT[i0+2],vx=pT[i2]-pT[i0],vy=pT[i2+1]-pT[i0+1],vz=pT[i2+2]-pT[i0+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const i of[i0,i1,i2]){nT[i]+=nx;nT[i+1]+=ny;nT[i+2]+=nz;}}
    for(let i=0;i<nT.length;i+=3){const l=Math.hypot(nT[i],nT[i+1],nT[i+2])||1;nT[i]/=l;nT[i+1]/=l;nT[i+2]/=l;}
    // lateral e fundo
    const pL=[],nL=[],iL=[];
    for(let s=0;s<=NS;s++){const a=s/NS*Math.PI*2,c=Math.cos(a),z=Math.sin(a),nn=Math.hypot(1,.15);pL.push(c*R,base,z*R,c*R*.97,0,z*R*.97);nL.push(c/nn,.15/nn,z/nn,c/nn,.15/nn,z/nn);}
    for(let s=0;s<NS;s++){const a=s*2;iL.push(a,a+2,a+1,a+1,a+2,a+3);}
    const b0=pL.length/3;pL.push(0,0,0);nL.push(0,-1,0);for(let s=0;s<=NS;s++){const a=s/NS*Math.PI*2;pL.push(Math.cos(a)*R*.97,0,Math.sin(a)*R*.97);nL.push(0,-1,0);}
    for(let s=1;s<=NS;s++)iL.push(b0,b0+s,b0+s+1);
    return montaGLB([{pos:pT,nor:Array.from(nT),uv:uT,idx:iT,mat:0},{pos:pL,nor:nL,idx:iL,mat:1}],jpeg);}
  function montaGLB(prims,jpeg){
    const partes=[],views=[],acc=[];let off=0;
    const add=(ta,target)=>{const pad=(4-(off%4))%4;if(pad){partes.push(new Uint8Array(pad));off+=pad;}const bytes=new Uint8Array(ta.buffer,ta.byteOffset,ta.byteLength);partes.push(bytes);const v={buffer:0,byteOffset:off,byteLength:bytes.byteLength};if(target)v.target=target;views.push(v);off+=bytes.byteLength;return views.length-1;};
    const mm=a=>{const mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];for(let i=0;i<a.length;i+=3)for(let j=0;j<3;j++){mn[j]=Math.min(mn[j],a[i+j]);mx[j]=Math.max(mx[j],a[i+j]);}return{min:mn,max:mx};};
    const vec=(arr,t,n,m)=>{const v=add(new Float32Array(arr),34962);const a={bufferView:v,componentType:5126,count:arr.length/n,type:t};if(m)Object.assign(a,mm(arr));acc.push(a);return acc.length-1;};
    const idx=arr=>{const big=arr.reduce((m,x)=>x>m?x:m,0)>65535;const v=add(big?new Uint32Array(arr):new Uint16Array(arr),34963);acc.push({bufferView:v,componentType:big?5125:5123,count:arr.length,type:'SCALAR'});return acc.length-1;};
    const primitives=prims.map(p=>{const at={POSITION:vec(p.pos,'VEC3',3,true),NORMAL:vec(p.nor,'VEC3',3)};if(p.uv)at.TEXCOORD_0=vec(p.uv,'VEC2',2);return{attributes:at,indices:idx(p.idx),material:p.mat};});
    const vImg=add(jpeg);const tot=off+((4-(off%4))%4);
    const json={asset:{version:'2.0',generator:'Pratô Cardápio'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:'prato'}],meshes:[{primitives}],
      materials:[{name:'foto',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.7}},{name:'borda',pbrMetallicRoughness:{baseColorFactor:[.95,.94,.92,1],metallicFactor:0,roughnessFactor:.5}}],
      textures:[{source:0,sampler:0}],samplers:[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}],images:[{bufferView:vImg,mimeType:'image/jpeg'}],accessors:acc,bufferViews:views,buffers:[{byteLength:tot}]};
    const bin=new Uint8Array(tot);let o=0;for(const p of partes){bin.set(p,o);o+=p.byteLength;}
    return escreverGLB(json,bin);}
  async function modeloComIA(img,{cx=.5,cy=.5,raio=.5,diametroCm=27,alturaCm=5,baseCm=1.2,iaUrl,onP}={}){
    const sess=await carregaIA(iaUrl,p=>onP&&onP('baixando',p));
    onP&&onP('analisando',0);
    const tex=textura(img,cx,cy,raio);
    const dep=await profundidade(sess,tex);onP&&onP('montando',0);
    const hm=relevo(dep);
    const jpg=await new Promise(r=>tex.toBlob(r,'image/jpeg',.88));
    return glbRelevo({jpeg:new Uint8Array(await jpg.arrayBuffer()),diametro:diametroCm/100,base:baseCm/100,alturaMax:alturaCm/100,hm});}
  window.Estudio3D={analisa,quadros,modeloDaFoto,ajustaGLB,modeloComIA,carregaIA,webpOk};
})();
