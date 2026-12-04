/* Pix "copia e cola" (BR Code estático, padrão EMV do Banco Central) */
(function(){
  const limpa=(t,n)=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9 ]/g,'').replace(/\s+/g,' ').trim().toUpperCase().slice(0,n);
  const campo=(id,v)=>id+String(v.length).padStart(2,'0')+v;
  function crc16(s){let c=0xFFFF;for(let i=0;i<s.length;i++){c^=s.charCodeAt(i)<<8;for(let j=0;j<8;j++)c=(c&0x8000)?((c<<1)^0x1021)&0xFFFF:(c<<1)&0xFFFF;}return c.toString(16).toUpperCase().padStart(4,'0');}
  function chaveNormal(tipo,chave){let k=String(chave||'').trim();
    if(tipo==='telefone'){const d=k.replace(/\D/g,'');k='+'+(d.length<=11?'55'+d:d);}
    else if(tipo==='cpf'||tipo==='cnpj')k=k.replace(/\D/g,'');
    else if(tipo==='email')k=k.toLowerCase();
    else if(tipo==='aleatoria')k=k.toLowerCase();
    return k;}
  function valida(tipo,chave){const k=String(chave||'').trim(),d=k.replace(/\D/g,'');
    if(!k)return 'Informe a chave Pix.';
    if(tipo==='cpf'&&d.length!==11)return 'CPF precisa ter 11 números.';
    if(tipo==='cnpj'&&d.length!==14)return 'CNPJ precisa ter 14 números.';
    if(tipo==='telefone'&&(d.length<10||d.length>13))return 'Celular precisa ter DDD + número.';
    if(tipo==='email'&&!/^\S+@\S+\.\S+$/.test(k))return 'E-mail inválido.';
    if(tipo==='aleatoria'&&!/^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(k))return 'A chave aleatória tem 32 letras e números (com ou sem traços).';
    return '';}
  function codigo(pix,valor,txid){
    const mai=campo('00','br.gov.bcb.pix')+campo('01',chaveNormal(pix.tipo,pix.chave));
    const tx=String(txid||'').replace(/[^A-Za-z0-9]/g,'').slice(0,25)||'***';
    const s=campo('00','01')+campo('26',mai)+campo('52','0000')+campo('53','986')+(valor>0?campo('54',(+valor).toFixed(2)):'')
      +campo('58','BR')+campo('59',limpa(pix.nome,25)||'RECEBEDOR')+campo('60',limpa(pix.cidade,15)||'BRASIL')+campo('62',campo('05',tx))+'6304';
    return s+crc16(s);}
  const TIPOS={cpf:'CPF',cnpj:'CNPJ',telefone:'Celular',email:'E-mail',aleatoria:'Chave aleatória'};
  window.Pix={codigo,valida,chaveNormal,crc16,TIPOS};
})();
