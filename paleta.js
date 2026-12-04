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
    '--ac':P.destaque,'--onac':contraste(P.destaque),'--dark':P.primaria,'--ondark':contraste(P.primaria),'--dark2':mix(P.primaria,P.destaque,.55)};
  for(const k in v)el.style.setProperty(k,v[k]);
  if(el===document.documentElement)el.style.colorScheme=escuro?'dark':'light';
  return v;
}
window.Paleta={PALETAS,aplicar,ok,contraste};
})();
