/* Paletas de cores do cardápio — usadas no cardápio do cliente e no painel.
   Cada paleta tem 4 cores: primaria (topo, capa e rodapé), destaque (botões e selos),
   fundo (fundo da página) e texto (letras). As demais cores saem misturando essas. */
(function(){
const PALETAS=[
  {nome:'Brasa',primaria:'#1c1917',destaque:'#d9480f',fundo:'#ffffff',texto:'#1c1917'},
  {nome:'Noite dourada',primaria:'#0c0c0c',destaque:'#c9a227',fundo:'#141414',texto:'#f5f0e6'},
  {nome:'Oliva',primaria:'#2f3a1f',destaque:'#7c9a2e',fundo:'#f7f6ee',texto:'#1f2414'},
  {nome:'Mar',primaria:'#0b2a3c',destaque:'#0e9fb3',fundo:'#f4f9fb',texto:'#0b2a3c'},
  {nome:'Vinho',primaria:'#3b0d1a',destaque:'#b4234a',fundo:'#fbf6f4',texto:'#2a0a13'},
  {nome:'Café',primaria:'#3e2a1e',destaque:'#b07a46',fundo:'#f8f3ec',texto:'#2b1d14'},
  {nome:'Pimenta',primaria:'#151515',destaque:'#e11d2e',fundo:'#ffffff',texto:'#111111'},
  {nome:'Rosé',primaria:'#4a1d2f',destaque:'#e0608a',fundo:'#fff5f7',texto:'#3a1626'},
  {nome:'Limão',primaria:'#102a1f',destaque:'#65a30d',fundo:'#fbfdf5',texto:'#102a1f'},
  {nome:'Lavanda',primaria:'#2a2140',destaque:'#7c4ddb',fundo:'#f8f6fc',texto:'#221a36'},
  {nome:'Areia',primaria:'#2d2a26',destaque:'#d9692f',fundo:'#f6efe4',texto:'#2d2a26'},
  {nome:'Oceano noturno',primaria:'#06141f',destaque:'#38bdf8',fundo:'#0b1b28',texto:'#e6f2fa'},
  {nome:'Esmeralda',primaria:'#062a22',destaque:'#10b981',fundo:'#f3faf7',texto:'#062a22'},
  {nome:'Sol',primaria:'#2a1a05',destaque:'#f59e0b',fundo:'#fffaf0',texto:'#2a1a05'},
  {nome:'Grafite',primaria:'#111827',destaque:'#2563eb',fundo:'#f9fafb',texto:'#111827'},
  {nome:'Terracota',primaria:'#3a1c12',destaque:'#c2410c',fundo:'#fdf6f0',texto:'#3a1c12'}
];
const ok=h=>/^#[0-9a-fA-F]{6}$/.test(h||'');
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const hex=a=>'#'+a.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
const mix=(a,b,t)=>{const x=rgb(a),y=rgb(b);return hex(x.map((v,i)=>v+(y[i]-v)*t));};
const lum=h=>{const c=rgb(h).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*c[0]+.7152*c[1]+.0722*c[2];};
const contraste=h=>lum(h)>.45?'#141414':'#ffffff';
/* Converte a paleta em variáveis CSS e aplica no elemento (padrão: a página toda) */
function aplicar(p,el){
  el=el||document.documentElement;
  const P={primaria:ok(p.primaria)?p.primaria:'#1c1917',destaque:ok(p.destaque)?p.destaque:'#d9480f',fundo:ok(p.fundo)?p.fundo:'#ffffff',texto:ok(p.texto)?p.texto:'#1c1917'};
  const escuro=lum(P.fundo)<.2;
  const v={'--bg':P.fundo,'--ink':P.texto,'--card':mix(P.fundo,P.texto,escuro?.07:.045),'--line':mix(P.fundo,P.texto,.13),'--mute':mix(P.texto,P.fundo,.42),
    '--ac':P.destaque,'--onac':contraste(P.destaque),'--dark':P.primaria,'--ondark':contraste(P.primaria),'--dark2':mix(P.primaria,P.destaque,hsl(P.destaque)[1]<.1?.12:.55)};
  for(const k in v)el.style.setProperty(k,v[k]);
  if(el===document.documentElement)el.style.colorScheme=escuro?'dark':'light';
  return v;
}

/* ---------- escanear paleta pela logo ---------- */
const hsl=h=>{let[r,g,b]=rgb(h).map(v=>v/255);const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2;let H=0,S=0;
  if(mx!==mn){const d=mx-mn;S=l>.5?d/(2-mx-mn):d/(mx+mn);H=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;H/=6;}return[H,S,l];};
const deHsl=(H,S,L)=>{if(!S)return hex([L*255,L*255,L*255]);const q=L<.5?L*(1+S):L+S-L*S,p=2*L-q,f=t=>{t=(t+1)%1;return t<1/6?p+(q-p)*6*t:t<.5?q:t<2/3?p+(q-p)*(2/3-t)*6:p;};return hex([f(H+1/3)*255,f(H)*255,f(H-1/3)*255]);};
const razao=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
/* ajusta a luminosidade até ter contraste suficiente com o fundo */
function legivel(cor,fundo,min){let[H,S,L]=hsl(cor);const escuro=lum(fundo)<.2;for(let i=0;i<40&&razao(deHsl(H,S,L),fundo)<min;i++)L=Math.max(0,Math.min(1,L+(escuro?.025:-.025)));return deHsl(H,S,L);}
function coresDaImagem(img){
  const N=96,c=document.createElement('canvas'),w=img.naturalWidth||img.width,h=img.naturalHeight||img.height,k=N/Math.max(w,h);
  c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,c.width,c.height);
  const d=g.getImageData(0,0,c.width,c.height).data,W=c.width,H_=c.height;
  const borda=[];let transp=0,tot=0;
  for(let y=0;y<H_;y++)for(let x=0;x<W;x++){if(x&&y&&x<W-1&&y<H_-1)continue;const i=(y*W+x)*4;tot++;if(d[i+3]<128)transp++;else borda.push([d[i],d[i+1],d[i+2]]);}
  let fundo=null;if(transp<tot*.5&&borda.length){const m=j=>borda.map(p=>p[j]).sort((a,b)=>a-b)[borda.length>>1];fundo=[m(0),m(1),m(2)];}
  const px=[];for(let i=0;i<d.length;i+=4){if(d[i+3]<128)continue;const p=[d[i],d[i+1],d[i+2]];if(fundo&&Math.hypot(p[0]-fundo[0],p[1]-fundo[1],p[2]-fundo[2])<40)continue;px.push(p);}
  const base=px.length>=20?px:borda.length?borda:[[0,0,0]];
  // k-means simples (5 grupos)
  const K=Math.min(5,base.length);let cent=[];for(let j=0;j<K;j++)cent.push(base[Math.floor((j+.5)*base.length/K)].slice());
  let lab=new Array(base.length).fill(0);
  for(let it=0;it<10;it++){const soma=cent.map(()=>[0,0,0,0]);
    base.forEach((p,i)=>{let b=0,bd=Infinity;cent.forEach((q,j)=>{const dd=(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2;if(dd<bd){bd=dd;b=j;}});lab[i]=b;soma[b][0]+=p[0];soma[b][1]+=p[1];soma[b][2]+=p[2];soma[b][3]++;});
    cent=cent.map((q,j)=>soma[j][3]?[soma[j][0]/soma[j][3],soma[j][1]/soma[j][3],soma[j][2]/soma[j][3]]:q);}
  const cont=cent.map(()=>0);lab.forEach(j=>cont[j]++);
  const grupos=cent.map((q,j)=>({cor:hex(q),peso:cont[j]/base.length})).filter(x=>x.peso>.02).sort((a,b)=>b.peso-a.peso);
  // junta cores quase iguais
  const unicas=[];for(const x of grupos){if(!unicas.some(u=>Math.hypot(...rgb(u.cor).map((v,i)=>v-rgb(x.cor)[i]))<38))unicas.push(x);else unicas.find(u=>Math.hypot(...rgb(u.cor).map((v,i)=>v-rgb(x.cor)[i]))<38).peso+=x.peso;}
  return{fundo:fundo?hex(fundo):null,cores:unicas};
}
/* ---------- cor da marca: gera 2 paletas premium a partir de uma cor (e uma cor de apoio opcional) ---------- */
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
function daMarca(cor,apoio){
  if(!ok(cor))cor='#1f5c4a';
  const[H,S]=hsl(cor);const Sd=cl(S,.28,.5);
  let ap=null;if(ok(apoio)){const[Ha,Sa]=hsl(apoio);const dh=Math.min(Math.abs(Ha-H),1-Math.abs(Ha-H));if(Sa>.2&&dh>.06)ap=apoio;}
  const Ht=ap?hsl(ap)[0]:H;
  // profunda: o corpo todo no tom da marca, bem fechado, com letras creme
  const fP=deHsl(H,Sd,.14);
  const dP=ap?legivel(deHsl(hsl(ap)[0],cl(hsl(ap)[1],.4,.7),cl(hsl(ap)[2],.55,.68)),fP,4.5):legivel('#d6bf93',fP,4.5); // sem cor de apoio: champanhe
  const profunda={nome:'Marca · profunda',primaria:deHsl(H,Sd,.09),destaque:dP,fundo:fP,texto:deHsl(Ht,ap?.35:.18,.94)};
  // suave: fundo claro levemente tingido, detalhes no tom fechado da marca
  const fS=deHsl(ap?Ht:H,ap?.3:.22,.965);
  const suave={nome:'Marca · suave',primaria:deHsl(H,Sd,.14),destaque:legivel(deHsl(H,cl(S,.35,.6),.3),fS,5),fundo:fS,texto:deHsl(H,Sd,.12)};
  return[profunda,suave];
}
function paletasDaImagem(img){
  const{fundo,cores}=coresDaImagem(img);const todas=(fundo?[{cor:fundo,peso:1}]:[]).concat(cores);
  // destaque: a cor mais viva e presente; se a logo for preto e branco, usa um tom neutro elegante
  const vivas=cores.map(x=>{const[,S,L]=hsl(x.cor);return{...x,S,L,nota:S*(1-Math.abs(L-.5)*1.4)*Math.sqrt(x.peso)};}).filter(x=>x.S>.22&&x.L>.12&&x.L<.9).sort((a,b)=>b.nota-a.nota);
  const mono=!vivas.length;
  if(!mono){
    // cor da marca: o fundo colorido da logo (quando houver) ou a cor mais forte; apoio = a próxima cor viva
    let marca=null,apoio=null;
    if(fundo){const[,Sf,Lf]=hsl(hex(rgb(fundo)));if(Sf>.2&&Lf>.06&&Lf<.85)marca=fundo;}
    if(marca)apoio=vivas[0].cor;else{marca=vivas[0].cor;apoio=vivas[1]?.cor||null;}
    return{paletas:daMarca(marca,apoio),cores:todas.slice(0,6).map(x=>x.cor),mono};
  }
  let destaque=mono?null:vivas[0].cor;
  // primária: a cor mais escura da logo (ou do fundo dela); se não houver, escurece o destaque
  const escuras=todas.filter(x=>lum(x.cor)<.12).sort((a,b)=>b.peso-a.peso);
  let primaria=escuras[0]?.cor||(destaque?(()=>{const[H,S]=hsl(destaque);return deHsl(H,Math.min(S,.55),.13);})():'#141414');
  if(mono){const claras=todas.filter(x=>lum(x.cor)>.5).sort((a,b)=>b.peso-a.peso);destaque=claras[0]?.cor||'#c9a227';}
  const[Hp,Sp]=hsl(primaria);
  const out=[];
  // 1) clara
  {const fundoC=destaque&&!mono?(()=>{const[H]=hsl(destaque);return deHsl(H,.35,.975);})():'#ffffff';const texto=deHsl(Hp,Math.min(Sp,.3),.1);
   out.push({nome:'Da logo · clara',primaria,destaque:legivel(mono&&lum(destaque)>.5?primaria:destaque,fundoC,3),fundo:fundoC,texto});}
  // 2) escura
  {const fundoE=deHsl(Hp,Math.min(Sp,.35),.07),texto=deHsl(Hp,Math.min(Sp,.15),.94);
   out.push({nome:'Da logo · escura',primaria:deHsl(Hp,Math.min(Sp,.4),.045),destaque:legivel(destaque,fundoE,3),fundo:fundoE,texto});}
  // 3) com o fundo da própria logo, quando ele é colorido
  if(fundo){const[,Sf,Lf]=hsl(fundo);if(Sf>.25&&Lf>.15&&Lf<.85){const texto=contraste(fundo)==='#ffffff'?'#ffffff':'#141414';
    out.push({nome:'Cor da logo',primaria:deHsl(hsl(fundo)[0],Sf,Math.max(.1,Lf*.45)),destaque:legivel(destaque&&destaque!==fundo?destaque:primaria,fundo,2.5),fundo,texto});}}
  return{paletas:out,cores:todas.slice(0,6).map(x=>x.cor),mono};
}

/* ---------- tema claro / escuro mantendo a identidade da paleta ---------- */
const ehEscuro=p=>lum(ok(p.fundo)?p.fundo:'#ffffff')<.2;
function tema(p,qual){
  const prim=ok(p.primaria)?p.primaria:'#1c1917',dest=ok(p.destaque)?p.destaque:'#d9480f';const[Hp,Sp]=hsl(prim);
  if(qual==='escuro'){
    const fundo=deHsl(Hp,Math.min(Sp,.3),.075);
    return{...p,primaria:lum(prim)<.03?prim:deHsl(Hp,Math.min(Sp,.4),.045),fundo,texto:deHsl(Hp,Math.min(Sp,.12),.94),destaque:legivel(dest,fundo,3)};
  }
  const fundo='#ffffff';
  return{...p,primaria:lum(prim)<.2?prim:deHsl(Hp,Math.min(Sp,.5),.14),fundo,texto:deHsl(Hp,Math.min(Sp,.3),.1),destaque:legivel(dest,fundo,3)};
}
/* temas neutros (preto e branco, sem cor da marca) */
const NEUTROS={
  claro:{nome:'Claro',primaria:'#000000',destaque:'#141414',fundo:'#ffffff',texto:'#141414'},
  escuro:{nome:'Escuro',primaria:'#000000',destaque:'#f5f5f5',fundo:'#0e0e0e',texto:'#f5f5f5'}
};
const neutroDe=p=>{for(const k in NEUTROS){const n=NEUTROS[k];if(['primaria','destaque','fundo','texto'].every(c=>String(p[c]||'').toLowerCase()===n[c]))return k;}return null;};
window.Paleta={PALETAS,NEUTROS,daMarca,neutroDe,aplicar,ok,contraste,paletasDaImagem,tema,ehEscuro};
})();
