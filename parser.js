/* Leitor de contas: recebe palavras posicionadas {s,x0,x1,y} em pontos e largura da página */
const Leitor=(()=>{
const DIN='-?\\d{1,3}(?:\\.\\d{3})*,\\d{2}(?!\\d)-?';
const num=s=>{ if(s==null)return null; s=String(s).replace(/[R$\s]/g,''); if(!s)return null; let neg=/-$|^-/.test(s); s=s.replace(/-/g,'');
  if(s.includes(',')) s=s.replace(/\./g,'').replace(',','.'); else if(!/^\d+\.\d{1,2}$/.test(s)) s=s.replace(/\./g,'');
  const n=parseFloat(s); return isNaN(n)?null:(neg?-n:n)};
const r2=n=>Math.round(n*100)/100;
const iso=(d,m,a)=>`${a}-${m}-${d}`;
const semAc=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function linhas(its,tol=3){ const o=[...its].sort((a,b)=>a.y-b.y||a.x0-b.x0),L=[];
  for(const i of o){ const u=L[L.length-1]; if(u&&Math.abs(i.y-u.y)<=tol)u.its.push(i); else L.push({y:i.y,its:[i]}) }
  for(const l of L){ l.its.sort((a,b)=>a.x0-b.x0); l.x0=l.its[0].x0; l.t=l.its.map(i=>i.s.trim()).filter(Boolean).join(' ').replace(/\s+/g,' ') }
  return L }
/* linha digitável: boleto bancário (47 dígitos) ou convênio/concessionária (48) */
const m10=s=>{let k=0,p=2;for(let i=s.length-1;i>=0;i--){let v=+s[i]*p;k+=v>9?v-9:v;p=3-p}return(10-k%10)%10};
function codigo(t){
  let m=t.match(/(\d{5})\.?\s?(\d{5})\s+(\d{5})\.?\s?(\d{6})\s+(\d{5})\.?\s?(\d{6})\s+(\d)\s+(\d{14})(?!\d)/);
  if(m){ const c=[m[1]+m[2],m[3]+m[4],m[5]+m[6]]; const ok=c.every(x=>m10(x.slice(0,-1))===+x.slice(-1));
    const f=+m[8].slice(0,4),v=+m[8].slice(4)/100; let venc=null;
    if(f){ const base=f>=9000?Date.UTC(1997,9,7)+f*864e5:Date.UTC(2025,1,22)+(f-1000)*864e5; venc=new Date(base).toISOString().slice(0,10) }
    return {ok,valor:v||null,venc} }
  m=t.match(/(?<!\d)(8\d{10})[\s.-]*(\d)\s+(\d{11})[\s.-]*(\d)\s+(\d{11})[\s.-]*(\d)\s+(\d{11})[\s.-]*(\d)(?!\d)/);
  if(m){ const d=m[1]+m[3]+m[5]+m[7]; const mod10='67'.includes(d[2]); const ok=!mod10||[1,3,5,7].every(i=>m10(m[i])===+m[i+1]);
    return {ok,valor:'68'.includes(d[2])?+d.slice(4,15)/100:null,venc:null} }
  return null }
function orcamento(its,W,y0,y1){
  const cats=[]; let cur=null,total=null; const pega=n=>{let c=cats.find(c=>c.nome===n); if(!c)cats.push(c={nome:n,itens:[]}); return c};
  const reV=new RegExp('^(.*?)\\s*('+DIN+')$');
  col: for(const [a,b] of [[0,.4*W],[.4*W,.74*W]]){
    for(const l of linhas(its.filter(i=>i.x0>=a&&i.x0<b&&i.y>y0+3&&i.y<y1-3))){
      const t=l.t; if(/^MENSAGEM/i.test(t)) continue col;
      const m=t.match(reV);
      if(m){ const v=num(m[2]),d=m[1].replace(/\s*-\s*$/,'').trim();
        if(/^Total Geral/i.test(d)){total=v;continue}
        if(d&&cur)cur.itens.push([d,v]) }
      else if(t.length>4&&t===t.toUpperCase()&&/[A-Z]{4}/.test(semAc(t))&&!/[\d:]/.test(t)) cur=pega(t);
      else if(cur&&cur.itens.length&&a===0) cur.itens[cur.itens.length-1][0]+=' '+t } }
  const AC={funcionarios:'funcionários',bancarias:'bancárias',poupancas:'poupanças'}; const nm=s=>{s=s.toLowerCase().replace(/funcionarios|bancarias|poupancas/g,x=>AC[x]);return s[0].toUpperCase()+s.slice(1)};
  return {total,cats:cats.filter(c=>c.itens.length).map(c=>({nome:nm(c.nome),itens:c.itens,sub:r2(c.itens.reduce((a,i)=>a+i[1],0))}))} }
function condominio(its,W,txt,L){
  const c={tipo:'condominio'},av=[]; const H=L.find(l=>/PREVIS.O DE OR.AMENTO/i.test(l.t)),K=L.find(l=>/COMPOSI..O DA ARRECADA/i.test(l.t));
  let m=txt.match(/(?:OR.AMENTO|ARRECADA..O)\s*[-–—]\s*(\d{2})\/(\d{4})/i); if(m)c.ref=`${m[2]}-${m[1]}`;
  if(K){ const P=L.find(l=>l.y>K.y&&/^Pagador/i.test(l.t)); let outros=0;
    for(const l of linhas(its.filter(i=>(i.x0<.5*W||i.x0<.555*W&&new RegExp('^'+DIN+'$').test(i.s.trim()))&&i.y>K.y+3&&i.y<(P?P.y-2:K.y+90)))){
      const v=l.t.match(new RegExp('('+DIN+')$')); if(!v)continue; const n=num(v[1]);
      if(/Condom.nio.{0,4}Ref|^Taxa de Cond/i.test(l.t)&&c.taxa==null)c.taxa=n;
      else if(/.gua Quente/i.test(l.t)){c.agua=n; const q=l.t.match(/\(\s*(\d+,\d+)\s*m/i); if(q)c.m3=num(q[1])}
      else if(/Fundo de/i.test(l.t))c.fundo=n; else outros+=n }
    c.outros=r2(outros) }
  m=txt.match(/\bAnt(?:erior)?:?\s*(\d+,\d+)/i); if(m)c.lidAnt=num(m[1]); m=txt.match(/Atual:?\s*(\d+,\d+)/i); if(m)c.lidAtu=num(m[1]);
  if(H&&K){ const o=orcamento(its,W,H.y,K.y); if(o.cats.length){
    const s=r2(o.cats.reduce((a,k)=>a+k.itens.reduce((x,i)=>x+i[1],0),0));
    if(o.total!=null&&Math.abs(s-o.total)<=.05) c.orc=o; else av.push(o.total==null?'O orçamento do prédio veio sem o Total Geral e ficou de fora. O boleto pode ser gravado mesmo assim.':'O orçamento do prédio não fechou com o Total Geral impresso e ficou de fora. O boleto pode ser gravado mesmo assim.') } }
  if(c.m3==null&&c.lidAnt!=null&&c.lidAtu!=null)c.m3=r2(c.lidAtu-c.lidAnt);
  c.total=r2((c.taxa||0)+(c.agua||0)+(c.fundo||0)+(c.outros||0))||null;
  m=txt.match(/Ap.s o (\d\d)\/(\d\d)\/(\d{4})/i); if(m)c.venc=iso(m[1],m[2],m[3]);
  return {c,av} }
function energia(txt,L){
  const c={tipo:'energia'},av=[]; const um=new RegExp(DIN,'g');
  const val=re=>{let s=null;for(const l of L){const m=l.t.match(re);if(!m)continue;const v=l.t.slice(m.index+m[0].length).replace(/^.*?\bkWh\s+[\d.]+(?:,\d+)?\s+-?\d+,\d{4,6}(?=\s)/i,'').match(um);if(v)s=(s||0)+num(v[0])}return s==null?null:r2(s)};
  let m=txt.match(/(?<![\d\/])(\d{2})\/(\d{4})\s+(\d{2})\/(\d{2})\/(\d{4})\s+R?\$?\s*([\d.]+,\d{2})/);
  if(m){c.ref=`${m[2]}-${m[1]}`;c.venc=iso(m[3],m[4],m[5]);c.total=num(m[6])}
  else{ m=txt.match(/REF[^\n]{0,40}?(\d{2})\/(\d{4})/i)||txt.match(/(?<![\d\/])(0[1-9]|1[0-2])\/(20\d\d)(?!\d)/); if(m)c.ref=`${m[2]}-${m[1]}`;
    m=txt.match(/vencimento[\s\S]{0,120}?(\d\d)\/(\d\d)\/(\d{4})/i); if(m)c.venc=iso(m[1],m[2],m[3]);
    m=txt.match(/total a pagar[\s\S]{0,120}?R?\$?\s*(\d[\d.]*,\d{2})/i); if(m)c.total=num(m[1]) }
  const te=val(/ENERGIA EL[A-Z.]* CONSUMO/i),us=val(/ENERGIA EL[A-Z.]* USO (?:DO )?SIST[A-Z.]*/i);
  if(te!=null||us!=null)c.energia=r2((te||0)+(us||0));
  c.bandeira=val(/ENERGIA CONS[A-Z.]* B[A-Z.]*\s*(?:AMARELA|VERM\w*|ESC\w*)?(?:\s*P\d)?/i)||0;
  c.cip=val(/(?:CONT\w*\.? )?ILUM\w*\.? P[UÚ]B\w*/i)||0;
  const it=val(/ITAIPU/i); c.itaipu=it?-Math.abs(it):0;
  m=txt.match(/ENERGIA EL[A-Z.]* CONSUMO\s*(?:kWh)?\s*(\d+)(?![\d,.])/i); if(m)c.fat=+m[1];
  for(const l of L){ const q=l.t.match(/kWh.*?(?<![\d,.])(\d{1,6})\s+(\d{1,6})\s+(\d+(?:,\d+)?)\s+(\d{1,5})\s*$/i);
    if(q&&Math.abs(Math.abs(q[2]-q[1])*num(q[3])-q[4])<1.5){c.med=+q[4];break} }
  if(c.med==null&&c.fat!=null){c.med=c.fat;av.push('Não achei a leitura do medidor; repeti o consumo faturado. Confira.')}
  m=txt.match(/(\d\d)\/(\d\d)\/(\d{4})\s+(\d\d)\/(\d\d)\/(\d{4})\s+(\d{2})(?!\d)/); if(m&&+m[7]>=15&&+m[7]<=60){c.dias=+m[7];c.leit=iso(m[4],m[5],m[6])}
  m=txt.match(/\b(mono|bi|tri)f[aá]sic/i); if(m)c.lig=m[1].toLowerCase()+'fásica';
  c.band=[...new Set((txt.match(/VERDE|AMARELA|VERMELHA/gi)||[]).map(s=>s[0].toUpperCase()+s.slice(1).toLowerCase()))].join(' + ')||(c.bandeira?'':'Verde');
  if(c.total!=null&&c.energia!=null)c.outros=r2(c.total-c.energia-c.bandeira-c.cip-c.itaipu); else c.outros=0;
  if(c.outros)av.push('Há uma diferença entre os itens reconhecidos e o total; ficou em "Outros".');
  return {c,av} }
/* a Ultragaz mistura ponto e vírgula decimais: o último separador é sempre o decimal */
const dec=s=>{const i=Math.max(s.lastIndexOf('.'),s.lastIndexOf(','));return i<0?+s:+(s.slice(0,i).replace(/[.,]/g,'')+'.'+s.slice(i+1))};
function gas(txt){
  const c={tipo:'gas'},av=[]; let m=txt.match(/\d\d\/(\d\d)\/(\d{4})\s+(\d\d)\/(\d{4})\s+(\d\d)\/(\d\d)\/(\d{4})\s+(\d+(?:[.,]\d+)*)(?![\d,.])/);
  if(m){c.ref=`${m[2]}-${m[1]}`;c.venc=iso(m[5],m[6],m[7]);c.total=dec(m[8]);
    /* a referência acompanha o mês de emissão; em jan/2026 a Ultragaz imprimiu 12/2025 */
    if(m[1]!==m[3]||m[2]!==m[4]){c.obs=`Impressa como ${m[3]}/${m[4]}, emitida em ${m[1]}/${m[2]}`;av.push(c.obs+'. Usei o mês da emissão.')} }
  if(/BOLETO PAGO/i.test(txt))c.pago=true;
  const h=[...txt.matchAll(/(\d\d)\/(\d\d)\/(\d{4})\s+(\d+,\d{3})\s+(\d+,\d{3})\s+(\d+,\d{3})\s+(\d+,\d{3})/g)].map(x=>({d:iso(x[1],x[2],x[3]),a:dec(x[4]),b:dec(x[5]),m3:dec(x[6]),kg:dec(x[7])})).sort((a,b)=>a.d<b.d?1:-1);
  if(h[0]){ c.leit=h[0].d;c.lidAnt=h[0].a;c.lidAtu=h[0].b;c.m3=h[0].m3;c.kg=h[0].kg;
    if(c.ref){ const [y,k]=c.ref.split('-').map(Number); c.hist=Object.fromEntries(h.slice(1).map((x,i)=>[new Date(Date.UTC(y,k-2-i,1)).toISOString().slice(0,7),x.kg])) } }
  else av.push('Não consegui ler o histórico de consumo.');
  m=txt.match(/(?<![\d.,])(\d[.,]\d{1,3})\s+(\d{1,3}[.,]\d{2,4})\s+\d+[.,]\d{3}\s+\d+[.,]\d{3}/); if(m)c.preco=dec(m[2]);
  m=txt.match(/(?<![\d.,\/])(\d{2})\s+\d{3,8}\s+\d\d\/\d\d\/\d{4}/); if(m)c.dias=+m[1];
  if(c.kg&&c.preco&&c.total)c.outros=Math.abs(c.total-c.kg*c.preco)<.02?0:r2(c.total-c.kg*c.preco); else c.outros=0;
  m=txt.match(/Desconto Comercial\D*?(-?\d+,\d{2})/i); if(m&&Math.abs(Math.abs(num(m[1]))+c.outros)<.02)c.obs=[c.obs,'Desconto comercial de R$ '+m[1].replace('-','')].filter(Boolean).join('. ');
  else if(c.outros)av.push('O total difere de quilos × preço; a diferença ficou em "Outros".');
  return {c,av} }
function agua(txt){
  const c={tipo:'agua'},av=[],D='(\\d\\d)\\/(\\d\\d)\\/(\\d{4})';
  let m=txt.match(new RegExp('(?<![\\d\\/])(\\d{2})\\s+'+D+'\\s+(\\d+)\\s+(\\d+)\\s+(\\d+)\\s+(\\d{2})\\/(\\d{4})'));
  if(m){c.dias=+m[1];c.leit=iso(m[2],m[3],m[4]);c.lidAnt=+m[5];c.lidAtu=+m[6];c.m3=+m[7];c.ref=`${m[9]}-${m[8]}`} else av.push('Não consegui ler a leitura e o consumo.');
  m=txt.match(new RegExp(D+'\\s+('+DIN+')\\s+('+DIN+')\\s+('+DIN+')\\s+('+DIN+')'));
  if(m){c.prox=iso(m[1],m[2],m[3]);c.agua=num(m[4]);c.esgoto=num(m[5]);c.serv=num(m[6]);c.total=num(m[7])}
  m=txt.match(new RegExp('(?<![\\d\\/])(\\d{2})\\/(\\d{4})\\s+'+D+'\\s+('+DIN+')')); if(m){c.ref??=`${m[2]}-${m[1]}`;c.venc=iso(m[3],m[4],m[5]);c.total??=num(m[6])}
  const L=txt.split('\n'), h=L.findIndex(l=>/^(\d\d\/\d\d\s+){5,}\d\d\/\d\d$/.test(l.trim()));
  if(h>=0){const a=L[h].trim().split(/\s+/),b=(L[h+1]||'').trim().split(/\s+/); if(a.length===b.length&&b.every(x=>/^(\d+|-+)$/.test(x)))c.hist=Object.fromEntries(a.map((x,i)=>['20'+x.slice(3)+'-'+x.slice(0,2),b[i]]).filter(x=>/\d/.test(x[1])).map(([k,v])=>[k,+v]))}
  /* na fatura de dezembro a Sanepar imprime a próxima leitura com o ano velho */
  if(c.prox&&c.leit&&c.prox<c.leit)c.prox=(+c.prox.slice(0,4)+1)+c.prox.slice(4);
  if(/FATURA PAGA/i.test(txt))c.pago=true;
  m=txt.match(new RegExp('DEV\\w*\\.? PRECAT[^\\n]*?R\\$\\s*('+DIN+')','i')); if(m)c.dev=num(m[1]);
  c.quit=[]; L.forEach(l=>{const q=l.trim().match(/^(20\d\d)\s+((?:PAGO|X|-+)(?:\s+(?:PAGO|X|-+)){11})$/); if(q)q[2].split(/\s+/).forEach((s,i)=>{if(s==='PAGO')c.quit.push(`${q[1]}-${String(i+1).padStart(2,'0')}`)})});
  c.faixas=L.map(l=>l.trim().match(new RegExp('^(.*?(?:M3|M.NIMO))\\s+(\\d+)\\s+(?:'+DIN+'\\s+)?('+DIN+')\\s+('+DIN+')$','i'))).filter(Boolean).map(x=>[x[1].replace(/^RES\s+/i,'').toLowerCase(),+x[2],num(x[3]),num(x[4])]);
  return {c,av} }
const NOMES=['Compagas','Claro','Vivo','TIM','Sky','Ligga','Net','IPTU','Netflix','Unimed'];
function outra(txt){
  const c={tipo:'outra',nome:NOMES.find(n=>new RegExp('\\b'+n+'\\b','i').test(txt))||''};
  let m=txt.match(/vencimento[\s\S]{0,160}?(\d\d)\/(\d\d)\/(\d{4})/i); if(m)c.venc=iso(m[1],m[2],m[3]);
  m=txt.match(/(?:total a pagar|valor do documento|valor total|total da fatura)[\s\S]{0,160}?(\d[\d.]*,\d{2})/i); if(m)c.total=num(m[1]);
  m=txt.match(/(?:refer.ncia|m.s\/ano|ref\.?)[\s\S]{0,60}?(?<![\d\/])(0[1-9]|1[0-2])\/(20\d\d)/i); if(m)c.ref=`${m[2]}-${m[1]}`;
  return {c,av:['Modelo de conta sem leitor próprio: peguei só vencimento, valor e referência. Confira.']} }
/* fatura de cartão do Nubank: as compras vêm em blocos, um por pessoa, com o subtotal impresso */
const MES={JAN:'01',FEV:'02',MAR:'03',ABR:'04',MAI:'05',JUN:'06',JUL:'07',AGO:'08',SET:'09',OUT:'10',NOV:'11',DEZ:'12'};
function fatura(txt){
  if(!/TRANSA..ES\s+DE \d\d [A-Z]{3}/.test(txt)||!/Nu Pagamentos|Nubank/i.test(txt))return null;
  const m=txt.match(/FATURA\s+(\d\d) ([A-Z]{3}) (20\d\d)/)||txt.match(/vencimento:?\s*(\d\d) ([A-Z]{3}) (20\d\d)/i); if(!m||!MES[m[2]])return null;
  const venc=iso(m[1],MES[m[2]],m[3]), V='([−–-]?)R\\$\\s?(\\d[\\d.]*,\\d{2})', val=(s,n)=>(s?-1:1)*num(n), g=[]; let dentro=false, cur=null;
  const reI=new RegExp('^(\\d\\d) ([A-Z]{3}) (?:[•·.*\\s]+(\\d{4}) )?(.+?) '+V+'$'), reT=new RegExp('^(Compras de .+?|Pagamentos.*?|[^\\d=:]{4,60}?) '+V+'$');
  for(const t of txt.split('\n')){ if(/TRANSA..ES\s+DE \d\d/.test(t)){dentro=true;continue} if(!dentro)continue;
    let x=t.match(reI); if(x&&MES[x[2]]){ if(!cur)continue; const a=+m[3]-(MES[x[2]]>MES[m[2]]?1:0); cur.itens.push({d:iso(x[1],MES[x[2]],a),t:x[4].trim(),v:val(x[5],x[6]),...(x[3]?{c:x[3]}:{})}); continue }
    x=t.match(reT); if(x&&g.at(-1)?.nome===x[1].trim())continue; /* o título se repete quando o bloco troca de página */ if(x)g.push(cur={nome:x[1].trim(),impresso:val(x[2],x[3]),itens:[]}) }
  /* todas as linhas da fatura, menos os pagamentos, para o módulo Contábil */
  const lanc=g.flatMap(x=>x.itens.filter(i=>!/^Pagamento em /.test(i.t)).map(i=>({k:'Cartão Nubank',d:i.d,t:i.t,v:i.v,f:venc,...(/^Compras de /.test(x.nome)?{quem:x.nome.replace(/^Compras de /,'')}:{})})));
  const V1=n=>{const y=txt.match(new RegExp(n+'\\s+([−–-]?)R\\$\\s?(\\d[\\d.]*,\\d{2})'));return y?val(y[1],y[2]):null}, ant=V1('Fatura anterior'), pg=V1('Pagamento recebido'), tt=txt.match(/no valor de\s+R\$\s?(\d[\d.]*,\d{2})/), bate=ant!=null&&pg!=null&&tt?Math.abs(ant+pg+lanc.reduce((a,i)=>a+i.v,0)-num(tt[1]))<.006:null;
  return {venc,ref:venc.slice(0,7),lanc:{k:'Cartão Nubank',f:venc,rows:lanc,bate},grupos:g.filter(x=>/^Compras de /.test(x.nome)).map(x=>({p:x.nome.replace(/^Compras de /,''),impresso:x.impresso,soma:r2(x.itens.reduce((s,i)=>s+i.v,0)),itens:x.itens}))} }
/* extratos de conta: Caixa (PDF com texto, ou imagem lida por OCR) e Nubank (PDF e CSV) */
const VAL='(\\d{1,3}(?:\\.\\d{3})*,\\d{2})';
function extCaixa(L,txt){
  /* o título muda conforme o caminho no aplicativo do banco: "Extrato por período" ou "Extrato da conta" */
  if(!/Extrato por per.odo/i.test(txt)&&!(/Extrato da conta/i.test(txt)&&/Hist.rico/i.test(txt)&&/Favorecido/i.test(txt))||!/Saldo/i.test(txt))return null;
  /* conta poupança (operação 013 ou 1288) não é a conta corrente */
  if(/Conta:?\s+\d{4}\s*\/\s*(013|1288)\b/i.test(txt))return null;
  const o=[], tit=txt.match(/Cliente:?\s+([A-ZÀ-Ú][A-ZÀ-Ú ]{6,})/), M=new RegExp('^[^\\d]?'+VAL+'([CD])?$'), novo=/Favorecido/i.test(txt); let falhas=0;
  const cab=L.find(l=>/Hist.rico/i.test(l.t)&&/Favorecido/i.test(l.t)), favX=cab?.its.find(i=>/Favorecido/i.test(i.s))?.x0??null;
  const re=new RegExp('^(\\d\\d)\\/(\\d\\d)\\/(20\\d\\d)\\s+(\\d{6})\\s+(.+?)\\s+'+VAL+'\\s*([CD])\\s+'+VAL+'\\s*([CD])$');
  for(const l of L){ const sa=novo&&l.t.match(new RegExp('SALDO ANTERIOR.*?'+VAL+'\\s*([CD])')); if(sa){o.ini=(sa[2]==='D'?-1:1)*num(sa[1]);continue}
    const c=l.t.match(/^(\d\d)\/(\d\d)\/(20\d\d)/); if(!c)continue;
    if(!novo){ const m=l.t.match(re); if(!m){if(!/SALDO/i.test(l.t)&&/\d,\d\d/.test(l.t)&&!/at[ée]/i.test(l.t))falhas++;continue} if(/SALDO DIA/i.test(m[5]))continue;
      /* a data é a do lançamento; o documento traz dia, hora e minuto do movimento */
      let d=iso(m[1],m[2],m[3]),h=null; const [,D,H,N]=m[4].match(/(\d\d)(\d\d)(\d\d)/); if(+D>=1&&+D<=31&&+H<24&&+N<60&&m[4]!=='000000'){ const b=Date.parse(d+'T00:00:00Z'); for(let k=0;k<7;k++){const x=new Date(b-k*864e5).toISOString().slice(0,10); if(x.slice(8)===D){d=x;h=H+':'+N;break}} }
      o.push({k:'Caixa',d,...(h?{h}:{}),t:m[5],v:(m[7]==='D'?-1:1)*num(m[6]),s:(m[9]==='D'?-1:1)*num(m[8])}); continue }
    /* formato novo, quase sempre em imagem: separa as palavras pela posição das colunas */
    const ws=l.its.flatMap(i=>{const a=i.s.trim().split(/\s+/);return a.map((s,k)=>({s,x:i.x0+(i.x1-i.x0)*k/a.length,f:i.x0+(i.x1-i.x0)*(k+1)/a.length}))}), hr=l.t.match(/(\d\d):(\d\d):(\d\d)/), n=ws.findIndex(w=>/^[\dOo]{6}$/.test(w.s)); if(!hr||n<0){if(/\d,\d\d/.test(l.t))falhas++;continue}
    const din=[]; ws.forEach((w,k)=>{const m=w.s.replace(/[.,]{2}/g,'.').match(M); if(m&&k>n){const cd=m[2]||(/^[CD]$/.test(ws[k+1]?.s||'')?ws[k+1].s:null); din.push({k,x:w.x,cd,v:num(m[1])})}});
    const z=ws.slice(n+1,din.length?din[0].k:ws.length), dia=/SALDO D/i.test(l.t), t=z.filter(w=>favX==null||w.x<favX-6).map(w=>w.s.replace(/^[^A-Za-zÀ-ú]+/,'')).filter(s=>/[A-Za-z]/.test(s)).join(' ')||'Movimento', q=favX==null?'':z.filter(w=>w.x>=favX-6&&/^[A-Za-zÀ-ú]/.test(w.s)&&!/\d{3}|^[CD]$/.test(w.s)).map(w=>w.s.replace(/[!|]+$/,'')).join(' ');
    o.push({k:'Caixa',d:iso(c[1],c[2],c[3]),...(hr[0]!=='00:00:00'?{h:hr[1]+':'+hr[2]}:{}),t,...(q&&!dia?{q}:{}),din,dia}) }
  let a=o;
  if(novo){ const dois=o.filter(x=>x.din.length===2).map(x=>x.din[1].x).sort((x,y)=>x-y), col=dois[dois.length>>1], sg=y=>y&&y.cd?(y.cd==='D'?-1:1)*y.v:null;
    for(const x of o){ const [u,w]=x.din; x.v=x.s=null; if(w){x.v=sg(u);x.s=sg(w)} else if(u&&col!=null){if(Math.abs(u.x-col)<35)x.s=sg(u);else x.v=sg(u)} if(x.dia)x.v=0; if(x.v!=null&&/^(PIX ENV|PAGAMENTO|PAG )/i.test(x.t))x.v=-Math.abs(x.v); if(x.v!=null&&/^PIX RECEB/i.test(x.t))x.v=Math.abs(x.v) }
    a=[...o].reverse(); if(o.ini!=null)a.unshift({v:0,s:o.ini,dia:true,d:a[0]?.d});
    /* o saldo corrente repõe o que o OCR não enxergou */
    for(let volta=0;volta<a.length;volta++){ let mudou=false; for(let i=0;i<a.length;i++){ const x=a[i],b=a[i-1],y=a[i+1]; if(x.s==null&&x.v!=null&&b&&b.s!=null){x.s=r2(b.s+x.v);mudou=true} else if(x.s==null&&y&&y.s!=null&&y.v!=null){x.s=r2(y.s-y.v);mudou=true} else if(x.v==null&&x.s!=null&&b&&b.s!=null){x.v=r2(x.s-b.s);mudou=true} else if(x.s==null&&i===0&&y&&y.s!=null&&y.v!=null){x.s=r2(y.s-y.v);mudou=true} } if(!mudou)break } }
  /* e confere a leitura: cada linha tem de levar ao saldo seguinte */
  const ruim=i=>i>0&&i<a.length&&(a[i].v==null||a[i].s==null||Math.abs(a[i-1].s+a[i].v-a[i].s)>.009), dig=x=>Math.abs(x).toFixed(2), perto=(x,y)=>{x=dig(x);y=dig(y); return x.length===y.length&&[...x].filter((c,i)=>c!==y[i]).length<=2};
  for(let i=1;i<a.length;i++){ if(!ruim(i))continue; if(a[i].v==null||a[i-1].s==null){falhas++;continue} const n=r2(a[i-1].s+a[i].v), v=r2(a[i].s-a[i-1].s), y=a[i+1]; if(y&&y.v!=null&&y.s!=null&&Math.abs(n+y.v-y.s)<.009){a[i].s=n;continue} if(!a[i].dia&&(perto(v,a[i].v)||v===-a[i].v)){a[i].v=v;continue} falhas++; if(a[i].dia)a[i].s=a[i].s??n }
  return {k:'Caixa',titular:tit?tit[1].trim():null,falhas,saldo:true,rows:a.filter(x=>x.v&&!x.dia).map(({s,din,dia,...x})=>x)} }
const quemPix=s=>{const m=s.match(/pelo Pix\s*-?\s*(.+?)\s*-\s*(?:•|\d|-|$)/)||s.match(/pelo Pix\s*-?\s*([^•-]+)/); return m?m[1].trim():null}, histPix=s=>/pelo Pix/.test(s)?s.match(/^.*?pelo Pix/)[0]:s.replace(/\s+-\s+.*$/,'').trim();
/* conta global da AstroPay, em reais. As datas vêm como mês/dia. Cada compra é paga com saldo em outra moeda, trocado na hora:
   entra uma "compensação" e sai a compra, por isso o saldo em reais fica zerado */
function extAstro(L,txt){ if(!/astropay|Astro Institui..o de Pagamento/i.test(txt)||!/Hist.rico de transa/i.test(txt))return null; const K='Conta Global AstroPay', mo=txt.match(/\b([A-Z]{3}) Declara..o/)?.[1]||'', M=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  const pe=txt.match(/(\d{1,2}) ([a-zç]+)\.? (20\d\d)\s*[-–]\s*(\d{1,2}) ([a-zç]+)\.? (20\d\d)/i), it=txt.match(/Titular da conta\s*\n\s*(.+)/i); if(!pe||!mo)return {k:K,rows:[],falhas:1};
  const mi=M.indexOf(pe[2].slice(0,3).toLowerCase())+1, mf=M.indexOf(pe[5].slice(0,3).toLowerCase())+1, a1=+pe[3], z=n=>String(n).padStart(2,'0'), ini=a1+'-'+z(mi)+'-'+z(pe[1]), fim=pe[6]+'-'+z(mf)+'-'+z(pe[4]), V='(-?\\d{1,3}(?:\\.\\d{3})*,\\d{2})', re=new RegExp('^(\\d\\d)\\/(\\d\\d) (.+?) '+V+' '+V+'$'), nv=s=>(s[0]==='-'?-1:1)*num(s.replace('-',''));
  const val=(m,d)=>{for(const a of [a1,+pe[6]]){const x=a+'-'+m+'-'+d; if(x>=ini&&x<=fim)return x} return null}; let sl=null, falhas=0; const rows=[], T=[], v2=new RegExp('^'+V+' '+V+'$');
  /* nome comprido: a data e o nome ficam numa linha, os valores na outra e o resto do nome embaixo */
  let p=null; for(const l of L){ const t=l.t.replace(/\s+/g,' ').trim(); if(re.test(t)){if(p)falhas++;p=null;T.push(t);continue} if(/^\d\d\/\d\d /.test(t)){if(p)falhas++;p=t;continue} if(p&&v2.test(t)){T.push(p+' '+t);p=null;continue} if(/^(Transfer.ncia )?Pix$/i.test(t)&&T.length){T[T.length-1]=T.at(-1).replace(new RegExp(' '+V+' '+V+'$'),x=>' '+t+x)} } if(p)falhas++;
  const gl={i:0,f:0,c:0,t:[],o:[]}, mov=[], de=[]; let pri=true, cash=0;
  for(const t of T){ const m=t.match(re); const s=nv(m[5]); if(/^Saldo (Inicial|Final)$/i.test(m[3])){ if(sl!=null&&Math.abs(s-sl)>.004)falhas++; sl=s; if(pri){gl.i=s;pri=false} gl.f=s; continue }
    const d=val(m[1],m[2])||val(m[2],m[1]); let v=nv(m[4]); if(!d){falhas++;continue}
    const cp=/INTERNAL_COMPENSATION/i.test(m[3]), cb=m[3].match(/^C.mbio de moeda (\S+) \S+ (\S+)/i), dv=sl==null?v:r2(s-sl);
    /* o extrato esconde frações de centavo na troca: vale a diferença entre os saldos */ if(Math.abs(dv-v)>.004){ if(Math.abs(dv-v)<.015&&(cp||cb||mo!=='BRL'))v=cp||cb||mo==='BRL'?dv:v;else falhas++ } sl=s; if(!v)continue;
    if(mo!=='BRL'){ if(cp){gl.c++;gl.o.push([d,v]);continue} if(cb){ const [a,b]=[cb[1],cb[2]]; if(a==='BRL'||b==='BRL'){gl.c++;gl.t.push([d,Math.abs(v),a==='BRL'?1:-1])} else if(b===mo){de.push([d,v,a])} else if(a===mo)gl.o.push([d,v,b]); continue } if(/^Cashback$/i.test(m[3])){cash+=v;continue} }
    if(cp||cb){rows.push({k:K,d,t:cp?'Saldo em outra moeda usado na compra':`Câmbio de ${cb[1]} para ${cb[2]}`,q:'Outras moedas',v});continue}
    const tp=m[3].match(/^(.+?) (Transfer.ncia Pix|Pagamento de conta|Pagamento com QR|Subscri..o)$/i); (mo==='BRL'?rows:mov).push({k:K,d,t:tp?tp[2]:'Compra no cartão',q:(tp?tp[1]:m[3].replace(/^[\w.]+ ?\* ?/,'')).trim(),v}) }
  if(mo!=='BRL'){ if(cash)mov.push({d:fim,v:r2(cash),t:'Cashback do mês',q:'Cashback'}); return {k:K,moeda:mo,titular:it?it[1].trim():null,falhas,saldo:true,rows:mov.map(({d})=>({d})),per:ini.slice(0,7),gl,mov:mov.map(({d,v,t,q})=>({d,v,t,q})),de} }
  return {k:K,titular:it?it[1].trim():null,falhas,saldo:true,rows,per:ini.slice(0,7)} }
/* conta global da Nomad, em dólar: vale o preço em reais impresso ao lado; sem ele, o dólar médio do próprio extrato. Compra cancelada não entra */
function extNomad(L,txt){ if(!/Demonstrativo de transa..es da conta dep.sito/i.test(txt)||!/Community Federal/i.test(txt))return null; const K='Conta Global Nomad', us=s=>{const v=num(s.replace(/[^\d.,]/g,'')); return v}, pe=txt.match(/(\d{1,2}) de ([a-zç]+) de (20\d\d) at. (\d{1,2}) de ([a-zç]+) de (20\d\d)/i), M=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'], it=txt.match(/Cliente:\s*([A-ZÀ-Ú][A-ZÀ-Ú ]+?)(?=\s+Banco:|\s*\n)/), sa=txt.match(/^\s*(-?)\s*US\$ ([\d.]*\d,\d\d)\s*$/m), T=[]; let c=null, falhas=0;
  for(const l of L){ const t=l.t.replace(/\s+/g,' ').trim(), m=t.match(/^(.+?) (\d\d)\/(\d\d)\/(20\d\d) - (\d\d:\d\d)\s*([-−–+]?)\s*US\$ ([\d.]*\d,\d\d)(.*)$/); if(m){T.push(c={q:m[1],d:iso(m[2],m[3],m[4]),h:m[5],s:m[6]&&m[6]!=='+'?-1:1,u:us(m[7]),x:m[8]});continue} if(/^(Demonstrativo|Este . um relat|das transa|validade perante)/i.test(t)){c=null;continue} if(c)c.x+=' '+t }
  if(!pe||!sa||!T.length)return {k:K,rows:[],falhas:1}; const ok=T.filter(x=>/Conclu.do/i.test(x.x)&&!/Cancelad/i.test(x.x)), nao=T.filter(x=>/Cancelad|Recusad|Negad/i.test(x.x)); falhas=T.length-ok.length-nao.length;
  ok.forEach(x=>{const r=x.x.match(/R\$ ([\d.]*\d,\d\d)/); if(r)x.r=us(r[1])}); const cr=ok.filter(x=>x.r), dol=cr.length?cr.reduce((a,x)=>a+x.r,0)/cr.reduce((a,x)=>a+x.u,0):0; if(ok.some(x=>!x.r)&&!dol)falhas+=ok.length;
  const rows=ok.filter(x=>x.r||dol).map(x=>({k:K,d:x.d,h:x.h,t:x.s<0?'Compra no cartão'+(x.r?'':', valor estimado pelo dólar'):'Entrada em dólar',q:x.q.replace(/^Compra /i,'').replace(/^[\w.]+ ?\* ?(?=\w{4})/,'').trim(),v:x.s*(x.r||r2(x.u*dol))})), fim=r2((sa[1]?-1:1)*us(sa[2])*dol), z=n=>String(n).padStart(2,'0'), ini=pe[3]+'-'+z(M.indexOf(pe[2].slice(0,3).toLowerCase())+1)+'-'+z(pe[1]), v0=r2(fim-rows.reduce((a,x)=>a+x.v,0));
  if(v0&&rows.length)rows.unshift({k:K,d:ini,t:'Saldo que já estava na conta',q:'Saldo anterior',v:v0}); return {k:K,titular:it?it[1].trim():null,falhas,rows,per:ini.slice(0,7),nao:nao.length} }
/* Banrisul: extrato da conta corrente. O dia só vem na primeira linha dele, o nome do Pix vem na linha de baixo e o sinal de menos vem no fim */
const HBR=[[/^APL(?:ICACAO)? CDB ?(\d*)$/,m=>'Aplicação em CDB'+(m[1]?' '+m[1]:'')],[/^(?:APLICACAO|APL FUN(?:DO)?) (.+)$/,m=>'Aplicação no fundo '+m[1][0]+m[1].slice(1).toLowerCase()],[/^FUNDO (.+)$/,(m,v)=>(v<0?'Aplicação no':'Resgate do')+' fundo '+m[1][0]+m[1].slice(1).toLowerCase()],[/^RESGATE CDB/,()=>'Resgate de CDB'],[/^VENCIMENTO CDB/,()=>'Vencimento de CDB'],[/^REEMB IR/,()=>'Imposto devolvido do CDB'],[/^REND CDB/,()=>'Rendimento do CDB automático'],[/^PIX RECEBIDO/,()=>'Pix recebido'],[/^PIX/,(m,v)=>v<0?'Pix enviado':'Pix recebido'],[/^PAGAMENTO BOLETO/,()=>'Pagamento de boleto'],[/^PGTO CARTAO/,()=>'Pagamento do cartão de crédito']];
function extBanri(L,txt){ if(!/B ?A ?N ?R ?I ?S ?U ?L/.test(txt)||!/MOVIMENTOS DA CONTA CORRENTE/i.test(txt))return null; const MB={JAN:'01',FEV:'02',MAR:'03',ABR:'04',MAI:'05',JUN:'06',JUL:'07',AGO:'08',SET:'09',OUT:'10',NOV:'11',DEZ:'12'}, V='(\\d{1,3}(?:\\.\\d{3})*,\\d\\d)(-?)', val=(a,s)=>(s?-1:1)*num(a), pe=txt.match(/PERIODO:\s*([A-ZÇ]{3})[A-ZÇ]*\s*\/\s*(20\d\d)/), o=[]; let per=pe&&MB[pe[1]]?pe[2]+'-'+MB[pe[1]]:null, mes=per, dia=null, ini=null, s=null, falhas=0, viu=false;
  for(const l of L){ const t=l.t; let m; if(/MOVIMENTOS DA CONTA CORRENTE/i.test(t)){viu=true;continue} if(!viu)continue; if(/EMITIDO AS/i.test(t))break;
    if(m=t.match(new RegExp('^SALDO ANT EM \\S+ '+V+'$'))){ini=s=val(m[1],m[2]);continue} if(m=t.match(/MOVIMENTOS ([A-Z]{3})\/(20\d\d)/)){mes=m[2]+'-'+MB[m[1]];per??=mes;dia=null;continue}
    if(m=t.match(new RegExp('^SALDO NA DATA '+V+'$'))){if(s==null||Math.abs(s-val(m[1],m[2]))>.009){falhas++;s=val(m[1],m[2])}continue} if(m=t.match(/^NOME: (.+)$/)){if(o.length)o.at(-1).q=m[1].trim();continue}
    m=t.match(new RegExp('^(?:(\\d\\d) )?(\\S.*?) (\\S+) '+V+'$')); if(!m){if(/\d,\d\d-?$/.test(t))falhas++;continue} if(m[1])dia=m[1]; if(!dia||!mes){falhas++;continue}
    const v=val(m[4],m[5]), h=HBR.find(([r])=>r.test(m[2])); s=r2((s??0)+v); o.push({k:'Banrisul',d:mes+'-'+dia,t:h?h[1](m[2].match(h[0]),v):m[2][0]+m[2].slice(1).toLowerCase().replace(/\biof\b/,'IOF'),v}) }
  o.forEach(x=>{if(/^Iof/.test(x.t))x.t='IOF'+x.t.slice(3)}); const tit=txt.match(/NOME\.*:\s*([A-ZÀ-Ú][A-ZÀ-Ú ]{6,})/); return {k:'Banrisul',titular:tit?tit[1].trim():null,falhas,saldo:true,rows:o,per,...(ini!=null?{ini}:{})} }
/* Banrisul: extrato de investimentos. De cada aplicação vale o saldo bruto do resumo do mês; o resumo geral repete o mesmo valor */
function invBanri(L,txt){ if(!/Extrato de Investimentos/i.test(txt)||!/banrisul/i.test(txt))return null; const D='(\\d\\d)/(\\d\\d)/(20\\d\\d)', R='(-?)R\\$ ?(\\d{1,3}(?:\\.\\d{3})*,\\d\\d)', l=[]; let nome='',on=false,c=0,d='',falhas=0;
  for(const {t} of L){ let m; if(/^(CDB( .+)?|RDB( .+)?|LC[IA]( .+)?|Banrisul .+)$/.test(t)&&!/R\$|S\.?\/?A/.test(t)){nome=t;continue} if(/^Resumo do m.s/i.test(t)){on=true;c=0;continue} if(/^(Resumo geral|Movimentos do m.s|Detalhamento)/i.test(t)){on=false;continue} if(!on)continue;
    if(m=t.match(new RegExp('^Saldo bruto \\('+D+'\\) '+R+'$'))){const v=num(m[5]), q=iso(m[1],m[2],m[3]); l.push([nome,v]); if(q>d)d=q; on=false; if(/CDB/.test(nome)&&Math.abs(c-v)>.011)falhas++; continue}
    if(m=t.match(new RegExp('^(?:Saldo anterior.*|Aplica..es|Resgates? bruto|Rendimento no m.s) '+R+'$')))c=r2(c+(m[1]?-1:1)*num(m[2])) }
  return l.length?{k:'Banrisul: investimentos',inv:{k:'Banrisul: investimentos',d,v:r2(l.reduce((a,x)=>a+x[1],0)),l,falhas},rows:[],falhas}:null }
function extNu(L,txt){
  if(!/Movimenta..es/i.test(txt)||!/Total de entradas/i.test(txt))return null; const o=[]; let on=false,d=null,sg=0,cur=null,tot={},pula=false; const tit=L.find(l=>/^[A-ZÀ-Ú][\wÀ-ú]+( [\wÀ-ú]+){1,8}$/.test(l.t)&&!/Total|Saldo|Extrato/i.test(l.t));
  for(const l of L){ const t=l.t; if(/^Tem alguma d.vida|^O saldo l.quido|^Nu Financeira/.test(t)){pula=true;continue} if(/VALORES EM R\$/.test(t)){pula=false;continue} if(/^Movimenta/.test(t)){on=true;continue} if(!on||pula)continue;
    const m=t.match(/^(\d\d) ([A-Z]{3}) (20\d\d)\b\s*(.*)$/); let r=t; if(m&&MES[m[2]]){d=iso(m[1],MES[m[2]],m[3]);r=m[4];cur=null}
    const x=r.match(new RegExp('^Total de (entradas|sa.das)\\s*([+−–-])?\\s*'+VAL+'$')); if(x){sg=x[1]==='entradas'?1:-1;cur=null;(tot[d]??={})[sg]=num(x[3]);continue} if(!r||!d||!sg)continue;
    const y=r.match(new RegExp('^(.+?)\\s+'+VAL+'$')); if(y)o.push(cur={k:'Nubank',d,v:sg*num(y[2]),raw:y[1]}); else if(cur)cur.raw+=' '+r }
  let falhas=0; for(const dd in tot)for(const s in tot[dd])if(Math.abs(o.filter(x=>x.d===dd&&Math.sign(x.v)===+s).reduce((a,x)=>a+x.v,0)-s*tot[dd][s])>.009)falhas++;
  return {k:'Nubank',titular:tit?tit.t:null,falhas,saldo:true,rows:o.map(({raw,...x})=>({...x,t:histPix(raw),...(quemPix(raw)?{q:quemPix(raw)}:{})}))} }
/* fatura do cartão do Nubank em CSV: date,title,amount (às vezes com category). O valor vem como "1.234,56" ou 1234.56; negativo é crédito */
const pagN=t=>/^pagamento (recebido|em )/i.test(t);
function csvCartao(l){ const sep=x=>{const o=[];let a='',q=false;for(const c of x){if(c==='"')q=!q;else if(c===','&&!q){o.push(a);a=''}else a+=c}o.push(a);return o}, h=sep(l[0]).map(x=>x.trim().toLowerCase()), [i,j,k]=['date','title','amount'].map(x=>h.indexOf(x)); if(i<0||j<0||k<0)return null; let falhas=0; const rows=[],pg=[];
  for(const x of l.slice(1)){ const c=sep(x), d=/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec((c[i]||'').trim())?.[0], z=(c[k]||'').replace(/[\s\u00a0]|R\$/g,'').replace(/[−–]/,'-'), v=/,\d{1,2}$/.test(z)?+z.replace(/\./g,'').replace(',','.'):+z, t=(c[j]||'').replace(/[<>]/g,'').replace(/\s+/g,' ').trim(); if(!d||!z||!isFinite(v)||!t){falhas++;continue} if(v)(pagN(t)?pg:rows).push({d,t,v:r2(v)}) } return {cartaoN:{tipo:'csv',rows,pg,falhas}} }
function csv(s){ const l=s.replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim()); if(/^"?date"?,/i.test(l[0]||''))return csvCartao(l); if(!/^Data,Valor,Identificador,Descri/i.test(l[0]||''))return null; let falhas=0; const rows=[];
  for(const x of l.slice(1)){ const m=x.match(/^(\d\d)\/(\d\d)\/(20\d\d),(-?\d+(?:\.\d+)?),[^,]*,"?(.*?)"?$/); if(!m){falhas++;continue} const q=quemPix(m[5]); if(+m[4])rows.push({k:'Nubank',d:iso(m[1],m[2],m[3]),v:r2(+m[4]),t:histPix(m[5]),...(q?{q}:{})}) } return {k:'Nubank',titular:null,falhas,rows} }
/* extrato em OFX, o formato que os bancos exportam para programas de finanças. As marcas podem vir sem fechar. aviso = por que não serve */
function ofx(s){ if(!/<OFX>/i.test(s))return null; const de=t=>t.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#0?39;|&apos;/g,"'").replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/[<>]/g,'').replace(/\s+/g,' ').trim(), g=(b,t)=>de(b.match(new RegExp('<'+t+'>([^<\\r\\n]*)','i'))?.[1]||''), org=g(s,'ORG');
  if((s.match(/<(CC)?STMTRS>/gi)||[]).length>1)return {aviso:'traz mais de uma conta. Exporte uma conta por arquivo.'}; if(/<CCSTMTRS>/i.test(s)){ if(g(s,'FID').replace(/^0+/,'')!=='260'&&!/^NU /i.test(g(s,'ORG')))return {aviso:'é a fatura de outro cartão. Em OFX e CSV, leio só a do Nubank. Importe a fatura em PDF.'}; let falhas=0; const rows=[],pg=[];
    for(const b of s.split(/<STMTTRN>/i).slice(1)){ const x=b.split(/<\/STMTTRN>|<\/BANKTRANLIST>|<LEDGERBAL>/i)[0], d=g(x,'DTPOSTED').match(/^(20\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/), z=g(x,'TRNAMT'), v=Number(/,\d{1,2}$/.test(z)?z.replace(/\./g,'').replace(',','.'):z), t=g(x,'MEMO')||g(x,'NAME'), id=g(x,'FITID'); if(!d||!z||!isFinite(v)||!t){falhas++;continue} if(v)(pagN(t)?pg:rows).push({d:d[1]+'-'+d[2]+'-'+d[3],t,v:r2(-v),...(id?{id}:{})}) } return {cartaoN:{tipo:'ofx',rows,pg,falhas}} }
  if(!/<STMTRS>/i.test(s))return {aviso:'não achei movimentos neste OFX.'};
  const bk=(g(s,'BANKID')||g(s,'FID')).replace(/\D/g,'').replace(/^0+/,''), k=bk==='260'||/^NU /i.test(org)?'Nubank':bk==='104'||/caixa econ/i.test(org)?'Caixa':''; if(!k)return {aviso:`é do banco ${org||bk||'não informado'}. O OFX serve para a conta do Nubank e a da Caixa.`};
  if(/^(SAVINGS|MONEYMRKT)$/i.test(g(s,'ACCTTYPE')))return {aviso:'é de poupança. O OFX serve só para a conta corrente.'}; if(!/^(BRL)?$/i.test(g(s,'CURDEF')))return {aviso:'não está em reais.'};
  let falhas=0; const rows=[]; for(const b of s.split(/<STMTTRN>/i).slice(1)){ const x=b.split(/<\/STMTTRN>|<\/BANKTRANLIST>|<LEDGERBAL>/i)[0], d=g(x,'DTPOSTED').match(/^(20\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/), vt=g(x,'TRNAMT'), v=Number(/,\d{1,2}$/.test(vt)?vt.replace(/\./g,'').replace(',','.'):vt), m=g(x,'MEMO')||g(x,'NAME'); if(!d||!vt||!isFinite(v)){falhas++;continue} if(!v)continue; const q=quemPix(m)||(k==='Caixa'&&g(x,'MEMO')&&g(x,'NAME')!==m?g(x,'NAME'):''); rows.push({k,d:d[1]+'-'+d[2]+'-'+d[3],v:r2(v),t:histPix(m),...(q?{q}:{})}) }
  return {k,titular:null,falhas,rows,...(rows.length?{}:{per:g(s,'DTSTART').replace(/^(\d{4})(\d\d).*/,'$1-$2')})} }
/* fatura do cartão da Caixa: cada lançamento termina em D (débito) ou C (crédito) e a soma tem de dar o total impresso */
function cartaoCaixa(txt){
  if(!/VALOR TOTAL DESTA FATURA/i.test(txt)||!/cart.es caixa/i.test(txt))return null;
  const m=txt.match(/VALOR TOTAL DESTA FATURA[\s\S]{0,200}?R\$ ?(\d[\d.]*,\d{2})/i)||txt.match(/total desta fatura R\$ ?(\d[\d.]*,\d{2})/i), vs=txt.match(/VENCIMENTO[\s\S]{0,160}?(\d\d)\/(\d\d)\/(20\d\d)/i); if(!m||!vs)return null;
  const f=iso(vs[1],vs[2],vs[3]), rows=[]; let tot=0;
  for(const t of txt.split('\n')){ const x=t.match(/(?:^|\s)(\d\d)\/(\d\d) (\S.*?) ?(\d{1,3}(?:\.\d{3})*,\d{2}) ?([DC])$/), y=!x&&t.match(/(ANUIDADE DIFERENCIADA).*? (\d{1,3}(?:\.\d{3})*,\d{2}) ?([DC])$/); if(!x&&!y)continue;
    const v=(( x?x[5]:y[3])==='C'?-1:1)*num(x?x[4]:y[2]); tot+=v; if(!v||x&&/TOTAL DA FATURA ANTERIOR|OBRIGADO PELO PAGAMENTO/i.test(x[3]))continue;
    rows.push({k:'Visa Caixa',d:x?iso(x[1],x[2],+vs[3]-(x[2]>vs[2]?1:0)):f,t:(x?x[3].replace(/ \d[\d.]*,\d\d$/,''):y[1]).trim(),v,f}) }
  return {k:'Visa Caixa',f,rows,bate:Math.abs(tot-num(m[1]))<.006} }
/* contracheque: uma página por demonstrativo; vencimentos menos descontos tem de dar o líquido impresso */
function contracheque(L){
  const tudo=L.map(l=>l.t).join('\n'); if(!/DEMONSTRATIVO/i.test(tudo)||!/VENCIMENTOS/i.test(tudo)||!/SAL.RIO|F.RIAS/i.test(tudo)||!/DESCONTOS/i.test(tudo))return null;
  const bl=[[]]; for(const l of L){ bl.at(-1).push(l.t); if(/A PARTIR DE \d\d\/\d\d\/20\d\d/i.test(l.t))bl.push([]) }
  const rows=[]; let bate=true, n=0;
  for(const b of bl){ const d=b.at(-1)?.match(/A PARTIR DE (\d\d)\/(\d\d)\/(20\d\d)/i); if(!d)continue; n++; let s=0; const r=[];
    for(const t of b){ const x=t.match(/^(\d{3,4}A?) (.+?) (?:(?:\d{1,3}(?:,\d+)?\s?[DHA]|\d{3}\/\d{3}) )?(\d{1,3}(?:\.\d{3})*,\d{2})$/); if(!x)continue;
      const c=x[1], neg=!/^1(421|00A|22A)$/.test(c)&&(/^1\d{3}A?$/.test(c)||/^0[789]/.test(c)||/^80\d\d$/.test(c)||/^807A$/.test(c)), v=(neg?-1:1)*num(x[3]); s+=v;
      if(/ADIANT\.CR.DITO/i.test(x[2]))continue; /* adiantamento que já caiu na conta: é transferência, não desconto */ r.push({k:'Contracheque',d:iso(d[1],d[2],d[3]),t:x[2],v}) }
    if(!r.length||!b.some(t=>(t.match(/\d[\d.]*,\d{2}/g)||[]).some(y=>Math.abs(num(y)-s)<.006)))bate=false; rows.push(...r) }
  return n&&rows.length?{k:'Contracheque',rows,bate}:null }
/* planilha de evolução do contrato de empréstimo da Caixa */
/* consulta de contratos de fundação de previdência: 0,80% ao mês mais correção, que sai da comparação da parcela de hoje com a original */
function empFund(txt){ if(!/Tipo Contrato:/i.test(txt)||!/Percentual Juros/i.test(txt))return null; const t=txt.replace(/\s+/g,' '), a=(r,re)=>{const m=t.match(new RegExp(r+':? ?'+re,'i'));return m}, D='(\\d\\d)/(\\d\\d)/(20\\d\\d)', dt=m=>m?iso(m[1],m[2],m[3]):null, n=r=>{const m=a(r,VAL);return m?num(m[1]):null}, k=r=>{const m=a(r,'(\\d+)');return m?+m[1]:null};
  const nu=k('Detalhes do Contrato')??k('Contrato'), prz=k('N.mero total de parcelas'), pg=k('N.mero de parcelas pagas'), pri=dt(a('Data primeiro Desconto',D)), ji=t.match(/Percentual Juros:? ?(\d+,\d+) ?%/i), sm=t.match(new RegExp('Valor Devedor em '+D+':? ?'+VAL,'i')), tx=n('Valor Taxa Tx.Adm/Risc Parcela')||0, ap=n('Valor Aproximado Parcela com Tx.Adm/Risc'), val=n('Valor Total'), lib=n('Valor Cr.dito'); if(!prz||pg==null||!pri||!ji||!sm||!ap)return {erro:true};
  const i=parseFloat(ji[1].replace(',','.')), v=r2(ap-tx), q=prz-pg, o=val?val*(i/100)/(1-Math.pow(1+i/100,-prz)):0, cm=o&&pg>=12?Math.round((Math.pow(v/o,12/pg)-1)*1000)/10:0, pt=pri.split('-').map(Number), M=pt[0]*12+pt[1]-1+pg, y=Math.floor(M/12), u=new Date(Date.UTC(y,M%12+1,0)).getUTCDate();
  return {ct:{num:String(nu??''),ini:dt(a('Data Cr.dito',D)),val,lib,prz,pri,tx,saldo:num(sm[4]),em:iso(sm[1],sm[2],sm[3])},i,v,q,prox:q?iso(String(Math.min(pt[2],u)).padStart(2,'0'),String(M%12+1).padStart(2,'0'),y):null,ok:q>=0,nome:'Empréstimo da fundação',...(cm>.5&&cm<50?{cm}:{})} }
/* a aba Parcelas da mesma consulta: juros, correção e taxas que cada mês cobrou de verdade */
function empHist(txt){ const c=txt.match(/Parcelas do Contrato: ?(\d+)/i); if(!c||!/Valor Corre..o/i.test(txt))return null; const N='(-?'+VAL.slice(1), R=[...txt.matchAll(new RegExp('^(\\d\\d)/(\\d\\d)/(20\\d\\d) '+Array(8).fill(N).join(' ')+'$','gm'))].map(m=>{const v=m.slice(4).map(num); return {d:iso(m[1],m[2],m[3]),s:v[0],p:v[1],c:v[2],j:v[3],t:r2(v[4]+v[5]),a:v[7]}}).sort((a,b)=>a.d<b.d?-1:1); if(!R.length)return {erro:true};
  const S=k=>r2(R.reduce((t,r)=>t+r[k],0)), u=R.slice(-12), f=u.reduce((t,r)=>t*(1+r.c/r.s),1), ok=R.every(r=>Math.abs(r.p-r.c-r.j-r.t-r.a)<.06);
  return {hist:true,ok,num:c[1],tx:R.at(-1).t,cm:Math.max(0,Math.round((Math.pow(f,12/u.length)-1)*1000)/10),hs:{n:R.length,p:S('p'),j:S('j'),c:S('c'),t:S('t'),a:S('a'),em:R.at(-1).d}} }
function emprestimo(txt){ if(!/Planilha de Evolu..o do Contrato/i.test(txt))return null; const D='(\\d\\d)/(\\d\\d)/(20\\d\\d)', dt=m=>m?iso(m[1],m[2],m[3]):null, t=txt.replace(/\s+/g,' '), a=(re)=>t.match(re);
  const nu=a(/(\d{2}\.\d{4}\.\d{3}\.\d{7}-\d\d)/), em=a(new RegExp('Posi..o da d.vida em '+D,'i')), dc=a(new RegExp('Vencimento do contrato '+D,'i')), vs=a(new RegExp('\\(valor l.quido\\) R\\$ '+VAL+' R\\$ '+VAL+' R\\$ '+VAL+' R\\$ '+VAL,'i')), pz=a(/Prazo de Amortiza..o (\d+) parcelas/i), tx=a(/(\d+,\d+)% a\.m\.? (\d+,\d+)% a\.a\.? (\d+,\d+)% (\d+,\d+)%/i), sd=a(new RegExp('Saldo devedor: R\\$ '+VAL,'i')), pc=v=>parseFloat(v.replace(',','.'));
  const P=[...txt.matchAll(new RegExp('^(\\d{1,3}) Parcela (\\S+) '+D,'gm'))].map(m=>({n:+m[1],s:m[2],d:iso(m[3],m[4],m[5])})), F=P.filter(p=>/^(A|Venc|Em|Atra)/i.test(p.s)&&!/^Antec/i.test(p.s)); if(!em||!vs||!tx||!P.length)return {erro:true};
  return {ct:{num:nu?nu[1]:'',ini:dt(dc),val:num(vs[2]),lib:num(vs[3]),prz:pz?+pz[1]:P.length,pri:P[0].d,cet:pc(tx[4]),saldo:sd?num(sd[1]):null,em:dt(em)},i:pc(tx[1]),v:num(vs[4]),q:F.length,prox:F.length?F[0].d:null,ok:P.length===(pz?+pz[1]:-1)} }
/* extrato do vale (Pluxee): a data numa linha, depois nome e valor, e embaixo o tipo do vale e a hora */
function valeExt(L,txt){ if(!/pluxee|sodexo/i.test(txt)||!/Extrato atualizado em/i.test(txt))return null; const MS=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'], tv=s=>/refei/i.test(s)?'ref':/aliment/i.test(s)?'ali':'';
  const T=L.map(l=>l.t.trim()), em=txt.match(/atualizado em\s+(\d\d)\/(\d\d)\/(20\d\d)\s+(\d\d:\d\d)/i), k=T.slice(0,8).map(s=>/^(Refei|Aliment)\S*$/i.test(s)?tv(s):'').find(Boolean)||'', p1=T.findIndex(s=>/^\d{1,2} (de )?[a-zç]+ (de )?20\d\d$/i.test(s)), sl=T.slice(0,p1<0?12:p1).join(' ').match(/(-?)\s*R\$\s*(-?[\d.]+,\d\d)/), rows=[]; let d='', a=null, falhas=0;
  for(const s of T){ let m=s.match(/^(\d{1,2}) (?:de )?([a-zç]+) (?:de )?(20\d\d)$/i); if(m){const i=MS.indexOf(m[2].slice(0,3).toLowerCase()); if(i>=0){d=m[3]+'-'+String(i+1).padStart(2,'0')+'-'+m[1].padStart(2,'0');a=null;continue}}
    if(m=s.match(/^(.*?)\s*([-+−–])\s*R\$\s*([\d.]+,\d\d)$/)){ const v=num(m[3]); if(!d||!(v>0)||!m[1]){falhas++;a=null;continue} a={d,v,q:m[1].trim(),tp:m[2]!=='+'?'g':/disponibiliza|cr.dito|recarga|benef/i.test(m[1])?'c':'e',k:''}; rows.push(a); continue }
    if(a&&(m=s.match(/^(.*?)\s*(\d\d:\d\d)$/))&&!/PDF gerado/i.test(s)){a.h=m[2];a.k=tv(m[1]);a=null} }
  rows.forEach(r=>{r.k||=k}); const ok=rows.filter(r=>r.k); falhas+=rows.length-ok.length; return em&&k?{k,em:em[3]+'-'+em[2]+'-'+em[1],h:em[4],saldo:sl?(sl[1]?-1:1)*num(sl[2]):null,rows:ok,falhas}:null }
function ler(its,W){
  const L=linhas(its),txt=L.map(l=>l.t).join('\n'), vx=valeExt(L,txt); if(vx)return {conta:{tipo:'outra',nome:''},avisos:[],prova:false,texto:txt,vale:vx}; const fa=fatura(txt); if(fa)return {conta:{tipo:'outra',nome:'',ref:fa.ref,venc:fa.venc},avisos:[],prova:false,texto:txt,fatura:fa};
  const lc=cartaoCaixa(txt)||contracheque(L); if(lc)return {conta:{tipo:'outra',nome:''},avisos:[],prova:false,texto:txt,lanc:lc};
  const em=emprestimo(txt)||empHist(txt)||empFund(txt); if(em)return {conta:{tipo:'outra',nome:''},avisos:[],prova:false,texto:txt,emp:em};
  const ex=extAstro(L,txt)||extNomad(L,txt)||extBanri(L,txt)||invBanri(L,txt)||extCaixa(L,txt)||extNu(L,txt); if(ex)return {conta:{tipo:'outra',nome:''},avisos:[],prova:false,texto:txt,extrato:ex};
  const nf=nota(L.map(l=>l.t)); if(nf&&(nf.sv&&!/PREVIS.O DE OR.AMENTO|COMPOSI..O DA ARRECADA|CONDOM.NIO|GLP GRANEL|kWh/i.test(txt)||nf.ch&&!/kWh|CONDOM.NIO/i.test(txt)||!/PREVIS.O DE OR.AMENTO|COMPOSI..O DA ARRECADA|SANEPAR|ULTRAGAZ|GLP GRANEL|Consumo de G.s|kWh/i.test(txt)))return {conta:{tipo:'outra',nome:''},avisos:[],prova:false,texto:txt,nota:nf};
  const r=/PREVIS.O DE OR.AMENTO|COMPOSI..O DA ARRECADA/i.test(txt)?condominio(its,W,txt,L):/SANEPAR/i.test(txt)&&/FAIXAS DE CONSUMO|ESGOTO/i.test(txt)?agua(txt):/ULTRAGAZ|GLP GRANEL|Consumo de G.s/i.test(txt)?gas(txt):/kWh/i.test(txt)?energia(txt,L):outra(txt);
  const k=codigo(txt),c=r.c;
  if(k&&k.ok){ if(k.venc){ if(c.venc&&c.venc!==k.venc)r.av.push(`Vencimento lido (${c.venc}) difere do código do boleto (${k.venc}).`); c.venc=c.venc||k.venc }
    if(k.valor){ if(c.total!=null&&Math.abs(c.total-k.valor)>.009){ r.av.push(`O valor lido (${c.total.toFixed(2)}) difere do código do boleto (${k.valor.toFixed(2)}). Ficou o do código.`); c.total=k.valor } else { c.total=k.valor; r.prova=true } } }
  if(!r.prova&&c.total!=null&&!(txt.match(new RegExp(DIN,'g'))||[]).some(x=>num(x)===c.total)&&!txt.split(/\s+/).includes(String(c.total)))r.av.push('O total calculado não aparece escrito no PDF. Algum valor pode ter sido lido errado.');
  if(!c.ref&&c.venc){c.ref=c.venc.slice(0,7);r.av.push('Referência não encontrada; usei o mês do vencimento.')}
  if(c.tipo==='condominio')for(const k of ['taxa','agua','fundo'])if(c[k]==null)r.av.push(`Não consegui ler: ${{taxa:'taxa',agua:'água quente',fundo:'fundo de reserva'}[k]}.`);
  return {conta:c,avisos:r.av,prova:!!r.prova,texto:txt} }
/* fotos da tela do cartão da Caixa. Fatura aberta: data e valor numa linha, nome embaixo. Compras aprovadas: nome e valor, depois data e hora.
   ws = palavras do OCR {s,x0,x1,y,azul}; H = altura da imagem; hoje = aaaa-mm-dd */
function fotoCartao(ws,H,hoje){
  const L=[]; [...ws].sort((a,b)=>a.y-b.y).forEach(w=>{const l=L.at(-1); if(l&&Math.abs(l.y-w.y)<H*.006)l.w.push(w); else L.push({y:w.y,w:[w]})});
  L.forEach(l=>{l.w.sort((a,b)=>a.x0-b.x0); l.t=l.w.map(w=>w.s).join(' ').replace(/\s+/g,' ').trim()});
  const o=[], V=/(\d{1,3}(?:\.\d{3})*,\d{2})\D{0,2}$/, nome=s=>s.replace(/[<>|]/g,'').replace(/^[^A-Za-zÀ-ú0-9]+|[^A-Za-zÀ-ú0-9*]+$/g,'').trim(); let falhas=0;
  L.forEach((l,i)=>{ const v=l.t.match(V);
    const a=l.t.match(/^\D{0,2}(\d\d)\/(\d\d)(?!\/)\b/); if(a&&+a[1]>0&&+a[1]<32&&+a[2]>0&&+a[2]<13){
      if(!v||v.index<4){if(l.y<H*.88)falhas++;return}
      let y=+hoje.slice(0,4), d=iso(a[1],a[2],String(y)); if(d>hoje)d=iso(a[1],a[2],String(y-1));
      const n=L[i+1], ok=n&&n.y-l.y<H*.045&&!/^\D{0,2}\d\d\/\d\d\b/.test(n.t); let t=ok?nome(n.t):''; if(!t&&l.y<H*.88)falhas++;
      /* a tela tira a pontuação que a fatura traz */ t=t.replace(/^APPLE COM BILL$/i,'APPLE.COM/BILL').replace(/^PAYPAL (?=\w)/i,'PAYPAL *');
      const p=t.match(/^(.*\S) (\d\d) ?(\d\d)$/); if(p&&+p[2]>0&&+p[2]<=+p[3]&&+p[3]>1)t=`${p[1]} ${p[2]} DE ${p[3]}`;
      o.push({d,t:t||'Compra no cartão',v:(l.w.filter(w=>/\d,\d/.test(w.s)).at(-1)?.azul?-1:1)*num(v[1])}); return }
    const b=l.t.match(/^(\d\d)-(\d\d)-(20\d\d)\b/); if(b){ const c=L.slice(Math.max(0,i-3),i).reverse().find(x=>/R\S{0,2} ?\d/.test(x.t)&&V.test(x.t)&&l.y-x.y<H*.09); const ap=L.slice(Math.max(0,i-2),i).find(x=>/Aprovad|Negad|Cancelad|Estornad|Recusad/i.test(x.t)); if(ap&&!/Aprovad/i.test(ap.t))return; if(!c){if(l.y>H*.2)falhas++;return}
      o.push({d:iso(b[1],b[2],b[3]),t:nome(c.t.replace(/\s*R\S{0,2} ?\d[\d.,]*\D*$/,''))||'Compra no cartão',v:num(c.t.match(V)[1]),pd:true}) } });
  return {rows:o.filter(x=>x.v),falhas} }
/* QR Code da nota. Todos trazem a chave; o de emissão sem internet e o do SAT trazem também o dia e o valor */
function qrNota(t){ t=String(t||'').trim(); let s=t; try{s=decodeURIComponent(t)}catch{} const ch=chaveN(s); if(!ch)return null; const r={ch,am:`20${ch.slice(2,4)}-${ch.slice(4,6)}`,cj:ch.slice(6,20),d:'',h:'',v:null,url:/^https?:\/\/([a-z0-9-]+\.)*gov\.br\//i.test(t)&&t.length<=700?t:''}, din=x=>/^\d+([.,]\d{1,2})?$/.test(x||'')&&parseFloat(x.replace(',','.'))||null, p=s.slice(s.indexOf(ch)+44).split('|'); let m;
  if(ch.slice(20,22)==='59'&&(m=(p[1]||'').match(/^(20\d\d)(\d\d)(\d\d)(\d\d)(\d\d)/))){r.d=`${m[1]}-${m[2]}-${m[3]}`;r.h=`${m[4]}:${m[5]}`;r.v=din(p[2])}
  else if(/^[23]$/.test(p[1])&&p.length>=6&&/^(0?[1-9]|[12]\d|3[01])$/.test(p[3])&&/^\d+[.,]\d\d$/.test(p[4])){r.d=`${r.am}-${p[3].padStart(2,'0')}`;r.v=din(p[4])}
  else if(m=s.match(/[?&]vNF=([\d.,]+)/i)){ r.v=din(m[1]); const x=s.match(/[?&]dhEmi=([0-9a-f]{20,})/i), y=x&&x[1].replace(/../g,z=>String.fromCharCode(parseInt(z,16))).match(/^(20\d\d-\d\d-\d\d)T(\d\d:\d\d)/); if(y){r.d=y[1];r.h=y[2]} }
  return r }
/* nota fiscal: recebe as linhas de texto. forca = o usuário disse que é nota, mesmo sem os títulos */
const UFN='AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO', UFC=new Set('11 12 13 14 15 16 17 21 22 23 24 25 26 27 28 29 31 32 33 35 41 42 43 50 51 52 53'.split(' '));
function chaveN(t){ for(const m of t.matchAll(/\d(?:[\s.\-]{0,3}\d){43,}/g)){ const s=m[0].replace(/\D/g,''); for(let i=0;i+44<=s.length;i++){ const c=s.slice(i,i+44); if(!UFC.has(c.slice(0,2))||!/^(55|59|65)$/.test(c.slice(20,22))||!/^(0[1-9]|1[0-2])$/.test(c.slice(4,6)))continue; let k=0,p=2; for(let j=42;j>=0;j--){k+=+c[j]*p;p=p===9?2:p+1} const dv=k%11<2?0:11-k%11; if(dv===+c[43])return c } } return '' }
/* desconto por item: a foto troca muito 5 por 6. Entre as leituras possíveis de bruto, desconto e líquido, fica a que, somada, dá o valor pago com menos trocas */
function troca56(x){ const t=x.toFixed(2), p=[...t].map((c,i)=>/[56]/.test(c)?i:-1).filter(i=>i>=0).slice(-4), o=[]; for(let b=0;b<1<<p.length;b++){const c=[...t]; let n=0; p.forEach((i,j)=>{if(b>>j&1){c[i]=c[i]==='5'?'6':'5';n++}}); o.push([Math.round(+c.join('')*100),n])} return o }
function fecha(it,al,v){ const C=it.map(y=>{ const a=al.get(y); if(!a||!a.l&&!a.d)return [[Math.round(y[3]*100),0]]; const l=new Map(a.l?troca56(a.l):[]), g=new Map(); if(a.d)for(const [x,n] of a.g.flatMap(troca56))for(const [d,m] of troca56(a.d))if(x>d)g.set(x-d,Math.min(g.get(x-d)??9,n+m));
    return [...new Set([...l.keys(),...g.keys()])].map(k=>[k,(a.l?l.get(k)??3:1)+(a.d?g.get(k)??3:1)]).sort((x,y)=>x[1]-y[1]).slice(0,24) });
  const T=Math.round((v||0)*100); let S=new Map([[0,[0,null,0]]]); if(T>0&&it.length<=60)for(const c of C){ const N=new Map(); for(const [s,e] of S)for(const [k,n] of c){const q=s+k; if(q<=T&&(N.get(q)?.[0]??1e9)>e[0]+n)N.set(q,[e[0]+n,e,k])} S=N } else S=new Map();
  let e=S.get(T); if(e&&e[0]<=3*it.length){ for(let i=it.length-1;i>=0;i--){it[i][3]=e[2]/100;e=e[1]} } else for(const y of it){const a=al.get(y); if(a?.l&&!a.d&&a.l<y[3])y[3]=a.l}
  for(const y of it)if(al.get(y)?.l||al.get(y)?.d)y[2]=r2(y[3]/y[1]) }
/* nota de serviço (NFS-e, a DANFSe nacional e as das prefeituras) e recibo de saúde: o texto vem em rótulos, com o valor ao lado ou na linha de baixo */
function servico(L){ const U=L.map(s=>semAc(s).toUpperCase()), up=U.join('\n'), rec=/RECEITA SAUDE|RECIBO (ELETRONICO )?(DE )?(PRESTACAO DE )?SERVICOS? DE SAUDE/.test(up); if(!rec&&!/\bDANFSE\b|\bNFS-?E\b|NOTA FISCAL (ELETRONICA )?(DE )?(PRESTACAO DE )?SERVI/.test(up)||/\bNFC-?E\b|\bDANFE\b/.test(up))return null;
  const ms=s=>(s.match(/\d{1,3}(?:\.\d{3})+,\d{2}(?!\d)|\d+,\d{2}(?!\d)/g)||[]).map(num), acha=(re,de=0,ate=U.length)=>{for(let i=de;i<ate;i++)if(re.test(U[i]))return i;return -1};
  /* texto do rótulo: depois dos dois pontos ou, sem eles, a linha seguinte */
  const val=(re,de,ate)=>{ for(let i=de;i<ate;i++){ const m=U[i].match(re); if(!m)continue; const r=L[i].slice(m.index+m[0].length), c=r.match(/^[^:]{0,30}:\s*(.*)$/); let t=c?c[1]:''; if(!t.trim())t=L[i+1]||''; t=t.replace(/\S+@\S+.*/,'').replace(/\s*\b(CPF|CNPJ|Inscri[cç]|E-?mail|Endere[cç]o|CRM|Telefone|Munic[ií]pio|CEP|Fone)\b.*$/i,'').replace(/\s*\d{2,3}\.\d{3}\.\d{3}[\/-].*$/,'').replace(/^[\s:\-]+|[\s:\-]+$/g,''); if(t.length>=3)return t } return '' };
  const ip=Math.max(0,acha(/PRESTADOR|EMITENTE|PROFISSIONAL/)), i2=acha(/TOMADOR|PAGADOR|BENEFICIARIO|INTERMEDIARIO|DISCRIMINA|SERVICO PRESTADO/,ip+1), fi=i2<0?U.length:i2;
  const n=val(/RAZAO SOCIAL|\bNOME(?! FANTASIA| DE FANTASIA| DO PAGADOR| DO TOMADOR| DO BENEF)/,ip,fi)||val(/NOME (DE )?FANTASIA/,ip,fi)||val(/NOME DO PROFISSIONAL|NOME DO PRESTADOR/,0,U.length), loc=val(/ENDERECO/,ip,fi);
  const din=(re,ult)=>{ for(let i=0;i<U.length;i++){ const m=U[i].match(re); if(!m)continue; for(let j=0;j<3&&i+j<U.length;j++){ const l=ms(j?U[i+j]:U[i].slice(m.index)); if(l.length){const x=ult&&j?l.at(-1):l[0]; if(x>0)return x; break} } } return null };
  const lq=din(/VALOR L.QUIDO/,true), v=lq??din(/VALOR TOTAL D[AO]S? (NFS|NOTA|RECIBO|SERVI)/,true)??din(/VALOR (D[AO]S?|TOTAL) (TOTAL )?(D[AO]S? )?SERVI/)??(rec?din(/\bVALOR\b/):null)??din(/VALOR TOTAL/,true); if(!v&&!n)return null;
  const RD=/(?<!\d)(0[1-9]|[12]\d|3[01])[\/.\-](0[1-9]|1[0-2])[\/.\-](20\d\d)(?!\d)(?:\D{0,6}([01]\d|2[0-3]):([0-5]\d))?/g, dts=s=>[...s.matchAll(RD)].map(m=>({d:iso(m[1],m[2],m[3]),h:m[4]?m[4]+':'+m[5]:''})), dia=re=>{for(let i=0;i<U.length;i++){const m=U[i].match(re); if(!m)continue; for(let j=0;j<3&&i+j<U.length;j++){const l=dts(j?U[i+j]:U[i].slice(m.index)); if(l.length)return l.find(x=>x.h)||l.at(-1)}} return null};
  const dd=(rec?dia(/DATA (DO |DE )?(PAGAMENTO|RECEBIMENTO|ATENDIMENTO)/):null)||dia(/EMISS/)||dia(/COMPET/)||dts(up)[0], nu=up.match(/N(?:UMERO|O|º|°)\.? D[AO] (?:NFS-?E|NOTA|RECIBO)[^\d\n]{0,60}\n?[^\d\n]{0,10}(\d{1,15})(?![\d\/])/)?.[1]||'';
  const k=acha(/DISCRIMINACAO|DESCRICAO D[OA]S? SERVICO/), ds=[]; if(k>=0){ const c=L[k].split(':').slice(1).join(':').trim(); if(c)ds.push(c); for(let i=k+1;i<L.length&&ds.length<3&&!/VALOR|R\$|CODIGO|TRIBUT|\bISS|RETEN|LOCAL D|MUNICIPIO/.test(U[i]);i++)ds.push(L[i]) }
  return {n:n.slice(0,80),d:dd?.d||'',h:dd?.h||'',loc:loc.slice(0,140),v:v||null,pg:'',ch:'',it:v?[[ds.join(' ').replace(/\s+/g,' ').slice(0,120)||'Serviço',1,v,v]]:[],ok:v>0&&(rec||lq!=null||ms(up).filter(x=>x===v).length>1),pt:9,...(rec?{rc:1,it:[],sr:ds.join(' ').replace(/\s+/g,' ').slice(0,120)}:{sv:1}),nu,doc:docN(L.slice(ip,fi).join('\n')),pac:val(/BENEFICIARIO/,0,U.length).replace(/^nome:?\s*/i,'').slice(0,60)} }
/* CPF ou CNPJ escrito com pontuação */
const docN=s=>{const m=s.match(/\d{2}\.\d{3}\.\d{3}\s?\/\s?\d{4}\s?-\s?\d{2}|\d{3}\.\d{3}\.\d{3}\s?-\s?\d{2}/); return m?m[0].replace(/\D/g,''):''};
/* recibo do Receita Saúde (Receita Federal): número, data e valor no alto; depois cada rótulo com o CPF numa linha e o nome na outra */
function recSaude(L){ const U=L.map(s=>semAc(s).toUpperCase().trim()), up=U.join('\n'); if(!/RECEITA SAUDE/.test(up))return null;
  const R=/^(PAGADOR|BENEFICIARIO|PROFISSIONAL|DATA D[OE] ATENDIMENTO.*|EMISSAO|DESCRICAO)\s*:?$/, i0=U.findIndex(s=>R.test(s)), bl=re=>{const i=U.findIndex(s=>R.test(s)&&re.test(s)); if(i<0)return []; let j=i+1; while(j<U.length&&!R.test(U[j]))j++; return L.slice(i+1,j)}, P=bl(/^PROFISSIONAL/); if(i0<0||!P.length)return null;
  const topo=U.slice(0,i0).join('\n'), RD=/(?<!\d)(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\/(20\d\d)(?!\d)/, dt=s=>{const m=s.match(RD); return m?iso(m[1],m[2],m[3]):''}, vm=topo.match(/R\$\s*(\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2})/), v=vm?num(vm[1]):null; if(!(v>0))return null;
  const nome=b=>(b.map(s=>s.replace(/\d{3}\.?\d{3}\.?\d{3}\s?-\s?\d{2}/,'').replace(/^[\W_]+|[\W_]+$/g,'')).find(s=>s.length>=4&&!/\d/.test(s))||'').slice(0,80), A=bl(/^DATA D/), sr=[...A,...bl(/^DESCRICAO/)].map(s=>s.replace(new RegExp(RD,'g'),'').replace(/^[\s\-–—:]+|[\s\-–—:]+$/g,'')).filter(Boolean).join('; ').slice(0,120);
  return {n:nome(P),d:dt(topo)||dt(A.join(' ')),h:'',loc:'',v,pg:'',ch:'',it:[],ok:true,pt:9,rc:1,sr,nu:(topo.match(/\d{3}\.\d{3}\.\d{2}\.\d{4,6}/)||[''])[0],doc:docN(P.join('\n')),pac:(nome(bl(/^BENEFICIARIO/))||nome([...bl(/^PAGADOR/)].reverse())).slice(0,60),...(/\bCANCELAD[OA]\b/.test(up)?{cancel:1}:{})} }
/* recibo comum de profissional, digitado: "Recebi de ... a importância de R$ ..., referente a ..." */
function recibo(L){ const T=L.join('\n'), up=semAc(T).toUpperCase(), U=up.split('\n'); if(!/\bRECEB(I|EMOS)\b/.test(up)||!/\bRECIBO\b|IMPORTANCIA|QUANTIA|VALOR DE/.test(up)||/CUPOM FISCAL|BOLETO|SACADO|\bDANF/.test(up)||codigo(T)?.ok)return null;
  const V=[...up.matchAll(/R\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(,\d{2})?(?!\d)/g)].map(m=>num(m[1]+(m[2]||',00'))).filter(x=>x>0), v=V[0]||null; if(!v)return null;
  const M=['JANEIRO','FEVEREIRO','MARCO','ABRIL','MAIO','JUNHO','JULHO','AGOSTO','SETEMBRO','OUTUBRO','NOVEMBRO','DEZEMBRO'], e=[...up.matchAll(/(\d{1,2})[º°O]?\s+DE\s+([A-Z]+)\s+DE\s+(20\d\d)/g)].filter(m=>M.includes(m[2])).at(-1), q=[...up.matchAll(/(?<!\d)(0?[1-9]|[12]\d|3[01])[\/.\-](0?[1-9]|1[0-2])[\/.\-](20\d\d)(?!\d)/g)].at(-1), z=x=>String(x).padStart(2,'0'), d=e?iso(z(e[1]),z(M.indexOf(e[2])+1),e[3]):q?iso(z(q[1]),z(q[2]),q[3]):'';
  const tira=s=>s.replace(/\s*[-–,|]?\s*\b(CRM|CRO|CRP|CREFITO|CRFA|CPF|CNPJ|RQE)\b.*$/i,'').replace(/^[\W_]+|[\W_]+$/g,''), ir=U.findIndex(s=>/\bRECEB(I|EMOS)\b/.test(s)); let n='';
  const j=U.findIndex((s,i)=>i!==ir&&/^\W*DRA?\b\.?\s+[A-Z]{3}/.test(s)); if(j>=0)n=tira(L[j]); if(!n){ const c=U.findIndex((s,i)=>i!==ir&&/\b(CRM|CRO|CRP|CREFITO|CRFA|CPF|CNPJ)\b/.test(s)); if(c>=0)n=tira(L[c]).length>=5?tira(L[c]):tira(L[c-1]||'') }
  const um=T.replace(/\s+/g,' '), sr=(um.match(/refer(?:ente|ência)\s+(?:a[os]?|à[s]?)?\s*(.{4,120}?)(?:\.\s|\.$|,\s*(?:pelo|do qual|dando)|\s+(?:Cidade|Data)\b|$)/i)||[])[1]||'', pac=(um.match(/paciente:?\s+([A-ZÀ-Ú][A-Za-zÀ-ú ]{4,58}?)(?=[,.;:\d]|\s+(?:CPF|em|no|na)\b|$)/)||[])[1]||'', fora=U.map((s,i)=>i===ir?'':s).join('\n');
  return {n:n.slice(0,80),d,h:'',loc:'',v,pg:/\bPIX\b/.test(up)?'pix':/DINHEIRO/.test(up)?'din':'',ch:'',it:[],ok:V.filter(x=>x===v).length>1,pt:6+(d?1:0)+(n?1:0),rc:1,sr:sr.replace(/[\s,;.]*\b(d[oa] )?paciente\b.*/i,'').trim(),pac:pac.trim(),doc:docN(fora)} }
function nota(L,forca,chQ){ { const s=!chQ&&(recSaude(L)||servico(L)||forca&&recibo(L)); if(s)return s } const txt=L.join('\n'), up=semAc(txt).toUpperCase(), U=up.split('\n'), ch=chQ||chaveN(txt); if(!ch&&!forca&&!(/\bDANFE\b|NFC-?E\b|CUPOM FISCAL|DOCUMENTO AUXILIAR D[AE]|\bDANFSE\b|\bNFS-?E\b/.test(up)&&!codigo(txt)?.ok))return null;
  const MO=/\d{1,3}(?:\.\d{3})+,\d{2}(?!\d)|\d+,\d{2}(?!\d)/g, ms=s=>(s.match(MO)||[]).map(num), ult=(re,nao)=>{for(let i=0;i<U.length;i++){ if(!re.test(U[i])||nao?.test(U[i]))continue; for(let j=0;j<3&&i+j<U.length;j++){const v=ms(U[i+j].slice(j?0:U[i].search(re)));if(v.length)return v.at(-1);if(j&&/[A-Z]{4}/.test(U[i+j])&&!/R\$/.test(U[i+j])&&j>1)break} } return null}, TR=/TRIB|ITENS|DESCONT|TROCO|IMPOSTO|PRODUTOS|ICMS|LEI /;
  let v=ult(/[O0]R\s*A\s*PAGAR|VALOR PAGO/,/TRIB/)??ult(/VALOR TOTAL DA NOTA|V\.? ?TOTAL DA NOTA|VALOR L.QUIDO DA NF/)??ult(/VAL[O0]R\s*T[O0]TAL|VLR\.? TOTAL|TOTAL\s*R\$|TOTAL GERAL/,TR)??ult(/^\s*T[O0]TAL\b/,TR)??ult(/VALOR (DO|DOS|TOTAL DO) SERVI/);
  /* data: a de emissão, ou a que combina com o mês da chave */
  const am=ch?`20${ch.slice(2,4)}-${ch.slice(4,6)}`:'', D=[...up.matchAll(/(?<!\d)(0[1-9]|[12]\d|3[01])[\/.\-](0[1-9]|1[0-2])[\/.\-](20\d\d|\d\d)(?!\d)(?:[^\d\n]{0,12}([01]\d|2[0-3])[:;.h]([0-5]\d)(?:[:;.]\d\d)?)?/g)].map(m=>({d:iso(m[1],m[2],m[3].length===2?'20'+m[3]:m[3]),h:m[4]?m[4]+':'+m[5]:'',em:/EMISS/.test(up.slice(Math.max(0,m.index-60),m.index+m[0].length+15))})).filter(x=>x.d>='2020');
  /* mesmo dia e mês, com o ano lido errado: vale o ano da chave */ if(am&&!D.some(x=>x.d.startsWith(am)))D.forEach(x=>{if(x.d.slice(5,7)===am.slice(5))x.d=am+x.d.slice(7)});
  const dd=D.find(x=>am&&x.d.startsWith(am)&&x.h)||D.find(x=>am&&x.d.startsWith(am))||(am?null:D.find(x=>x.em&&x.h)||D.find(x=>x.h)||D.find(x=>x.em)||D[0]); let h=dd?.h||''; if(dd&&!h){const o=D.find(x=>x.d===dd.d&&x.h), m=up.match(/HORA[^\d\n]{0,25}\n?[^\d\n]{0,10}([01]\d|2[0-3]):([0-5]\d)/); h=o?.h||(m?m[1]+':'+m[2]:'')}
  /* loja e endereço */
  let n=(txt.match(/RECEBEMOS DE\s+(.+?),?\s+(?:OS|AS)\s+(?:PRODUTOS|MERCADORIAS|SERVI)/i)||[])[1]||''; const ruim=/^\W*(CNPJ|CPF|I\.?E\b|INSC|DANFE|DOCUMENTO|NFC|NOTA|CUPOM|EXTRATO|CONSUMIDOR|CODIGO|COD\b|QTD|VALOR|TOTAL|RUA|R\.|AV|ROD|FONE|TEL|EMISS|SERIE|WWW|HTTP|VIA )/, letras=s=>(s.match(/[A-Z]/g)||[]).length, ci=U.findIndex(s=>/\d{2}[.,]?\d{3}[.,]?\d{3}\s*\/\s*\d{4}\s*-?\s*\d{2}/.test(s));
  if(!n){ const Z=L.slice(0,ci>=0?ci+3:8), k=Z.findIndex((s,i)=>/\b(LTDA|EIRELI|S\.? ?\/?A\b|\bME\b|EPP|COMERCIO|FARMACIA|DROGARIA|SUPERMERCAD)/.test(U[i])&&!ruim.test(U[i])), q=k>=0?k:Z.findIndex((s,i)=>letras(U[i])>=4&&!ruim.test(U[i])); if(q>=0)n=Z[q]; else if(ci>=0){n=L[ci]} }
  n=n.replace(/\b(CNPJ|CPF|I\.?E\.?|INSC).*$/i,'').replace(/^[^A-Za-zÀ-ú0-9]+|[^A-Za-zÀ-ú0-9.)]+$/g,'').replace(/\s*\d{2}[.,]?\d{3}[.,]?\d{3}\s*\/.*$/,'').replace(/^\d+\s+(?=[A-Z])/,'').replace(/\b(Ltda|EIRELI|EPP|ME)\.?\s+\S{1,2}$/i,'$1').slice(0,80);
  const cab=U.slice(0,Math.max(12,ci+7)), er=cab.findIndex(s=>/^\W*(RUA|R\.? |AV\b|AV\.|AVENIDA|ROD\b|RODOVIA|TRAVESSA|ALAMEDA|PRACA|ESTRADA|BR ?\d)/.test(s)), ec=cab.findIndex(s=>new RegExp('[A-Z]{3,}\\s*[-/,]\\s*('+UFN+')\\b').test(s)), loc=[...new Set([er,ec].filter(i=>i>=0))].map(i=>L[i].replace(/\b(CNPJ|FONE|TEL|CEP|I\.?E)\b.*$/i,'').replace(/^.*\bCNP\S*[\s\d.,()\/-]*/i,'').replace(/^\W+|[^A-Za-zÀ-ú0-9)]+$/g,'').replace(/(\s*,)+\s*/g,', ')).filter(Boolean).join(', ').slice(0,140);
  /* forma de pagamento */
  const F=[['vale',/VALE[ -]?(REFEI|ALIMENT)|\bVR\b|\bVA\b/],['cred',/CART.O (DE )?CR.DITO|CREDITO/],['deb',/CART.O (DE )?D.BITO|\bDEBITO/],['pix',/\bPIX\b/],['din',/DINHEIRO/]], pi=U.findIndex(s=>/FORMA (DE )?PAG|PAGAMENTO/.test(s)), pz=pi>=0?U.slice(pi,pi+6):U.filter(s=>ms(s).length), fs=F.filter(([,r])=>pz.some(s=>r.test(s)&&!/NAO|CODIGO/.test(s))), pg=fs.length===1?fs[0][0]:'';
  /* duas ou mais formas: valem se a soma delas, menos o troco, aparecer na nota como total */
  let pgs=null; { const l=(pi>=0?pz.slice(1):pz).filter(s=>!/TROCO|NAO|CODIGO/.test(s)&&ms(s).length).map(s=>{const f=F.find(([,r])=>r.test(s)); return f&&{t:f[0],...(f[0]==='vale'?{k:/REFEI|\bVR\b/.test(s)?'ref':'ali'}:{}),v:ms(s).at(-1)}}).filter(x=>x?.v>0), tr=ms(U.find(s=>/TROCO/.test(s)&&ms(s).length)||'').at(-1)||0, dn=l.find(x=>x.t==='din'); if(dn&&tr>0&&tr<dn.v)dn.v=r2(dn.v-tr); const t=r2(l.reduce((a,x)=>a+x.v,0));
    const tt=ult(/VAL[O0]R\s*T[O0]TAL|VLR\.? TOTAL|TOTAL\s*R\$|TOTAL GERAL/,TR); if(l.length===1&&(l[0].t==='din'&&tr>0&&tt===t||l[0].t==='vale'&&v===l[0].v&&tt>v&&!U.some(s=>/DESCONTO/.test(s)&&ms(s).some(x=>x>0))))v=tt; if(l.length>1&&(v===t||U.some(s=>/TOTAL|PAGAR/.test(s)&&!/TRIB/.test(s)&&ms(s).includes(t)))){v=t;pgs=l} else if(l.length===1&&l[0].t==='vale'&&v>l[0].v+.004)pgs=[l[0],{t:'',v:r2(v-l[0].v)}] }
  /* itens */
  const it=[], un='(?:UN|UND|UNID|UM|PC|PCT|CX|CXA|KG|G|L|LT|ML|FR|FD|BD|DZ|MT|M|PT|SC|TB|BIS|AMP|VD|GF|LA|EMB)', V='(\\d+(?:\\.\\d{3})*,\\d{2,4})', Q='(\\d+(?:[.,]\\d{1,4})?)', qn=s=>{const x=parseFloat(s.replace(',','.'));return x>0?x:1}, limpa=s=>s.replace(/^\W+/,'').replace(/^(?:\d{1,3}\s+)?(?:\d{3,14}\s+)?/,'').replace(/[\s\-.:*]+$/,'').trim();
  const fim=U.findIndex((s,i)=>i>3&&(/QTD.{0,12}ITENS|FORMA (DE )?PAG|VAL[O0]R A PAGAR/.test(s)||/^\W*(VALOR )?TOTAL\b/.test(s)&&ms(s).length>0)), ini=U.findIndex(s=>/(COD|ITEM|#).{0,12}DESC|DESCRICAO.{0,30}(QT|UN|VL)|DADOS DOS PRODUTOS/.test(s)), danfe=/VALOR TOTAL DA NOTA/.test(up), T=L.slice(ini>=0?ini+1:ci>=0?ci+1:0,danfe||fim<0?undefined:fim); let pend='';
  const rA=new RegExp('^(.{3,}?)\\s+'+Q+'\\s*'+un+'\\s*[xX*]?\\s*(?:R\\$)?\\s*'+V+'\\s+(?:.{0,10}?\\s)?(?:R\\$)?\\s*(\\d+(?:\\.\\d{3})*,\\d{2})\\s*[A-Z]?\\W*$','i'), rB=new RegExp('^\\W*(?:\\d{1,3}\\s+)?(?:\\d{7,14}\\s+)?'+Q+'\\s*'+un+'?\\s*[xX*]\\s*(?:R\\$)?\\s*'+V+'\\D{0,12}\\s(\\d+(?:\\.\\d{3})*,\\d{2})\\s*[A-Z]?\\W*$','i'), rB2=new RegExp('^\\W*'+Q+'\\s*'+un+'\\s+'+V+'\\s+(\\d+(?:\\.\\d{3})*,\\d{2})\\s*[A-Z]?\\W*$','i'), rD=new RegExp('^(\\S+)\\s+(.+?)\\s+\\d{8}\\s+\\d{2,4}\\s+\\d[.,]?\\d{3}\\s+[A-Z]{1,4}\\d*\\s+'+Q.replace('{1,4}','{1,6}')+'\\s+(\\d[\\d.]*,\\d{2,10})\\s+(\\d[\\d.]*,\\d{2})\\b'), rW=/Qtde?\.?:?\s*(\d+(?:[.,]\d+)?)\s*UN:?\s*\S+\s*Vl\.?\s*Unit\.?:?\s*(\d+(?:[.,]\d+)?)/i, junta=(d,q,u,t)=>{d=limpa(d); if(d.length>=3&&t>0){ /* preço que não fecha com o total do item foi lido errado: vale o total dividido pela quantidade */ const y=[d.slice(0,120),q,r2(u&&Math.abs(u*q-t)<=.02+.005*q?u:t/q),t]; it.push(y); al.set(y,{g:[...new Set([t,r2(u*q)])].filter(x=>x>0),d:null,l:null})}}, al=new Map();
  for(let i=0;i<T.length;i++){ const s=T[i], S=semAc(s).toUpperCase(); let m; if(/^\W*VA[LI][O0]R L.QUIDO\b/.test(S)&&it.length){const x=ms(s).at(-1), a=al.get(it.at(-1)); if(x>0&&a)a.l=x; continue} if(/^\W*(DESCONTO|ACRESCIMO)/.test(S)&&it.length){const x=ms(s).at(-1), y=it.at(-1); if(x&&/^\W*DESC/.test(S)&&al.get(y))al.get(y).d=x; if(x&&x<y[3]&&/^\W*DESC/.test(S)&&!/TOTAL/.test(S)){y[3]=r2(y[3]-x);y[2]=r2(y[3]/y[1])} continue}
    if(m=s.match(rD))junta(m[2],qn(m[3]),num(m[4]),num(m[5])); else if(m=s.match(rW)){ /* o total vem na mesma linha ou nas de baixo, conforme a cópia: vale o que fecha com quantidade x preço, sem entrar no item seguinte */ const e=r2(qn(m[1])*qn(m[2])), na=ms(s.slice(m.index+m[0].length)), px=[]; for(let j=i+1;j<Math.min(i+4,T.length)&&!rW.test(T[j]);j++)px.push(...ms(T[j])); const t=[...na,...px].find(x=>Math.abs(x-e)<.02)??na[0]??px[0]??e; junta((pend||s.split(/Qtd/i)[0]).replace(/\(C.digo.*$/i,''),qn(m[1]),qn(m[2]),t); pend=''}
    else if(!danfe&&(m=s.match(rB)||s.match(rB2))&&pend){junta(pend,qn(m[1]),num(m[2]),num(m[3])); pend=''} else if(!danfe&&(m=s.match(rA))){junta(m[1],qn(m[2]),num(m[3]),num(m[4])); pend=''} else if(!ms(s).length&&letras(S)>=4&&!/^\W*(COD|ITEM|QT|CNPJ|TOTAL|VL|VALOR)/.test(S))pend=s; }
  let so=r2(it.reduce((a,x)=>a+x[3],0)); if(v==null&&it.length>0&&forca&&ms(up).includes(so))v=so;
  const so0=so; if([...al.values()].some(a=>a.l||a.d)){fecha(it,al,v);so=r2(it.reduce((a,x)=>a+x[3],0))}
  /* cupom sem a unidade e com ponto nos centavos: só aceita os itens se quantidade x preço fechar com o total */
  if(!it.length&&!danfe&&v>0){ const o=[]; for(const s of T){ const m=s.match(/^(.{3,}?)\s+(\d{1,3}(?:[.,]\d{1,3})?)\s+(\d{1,5}[.,]\d{2})(?!\d)/); if(m){const d=limpa(m[1]), q=qn(m[2]), u=qn(m[3]); if(d.length>=3)o.push([d.slice(0,120),q,u,r2(q*u)])} } if(o.length&&Math.abs(o.reduce((a,x)=>a+x[3],0)-v)<.011){it.push(...o); so=v} }
  const pago=pi>=0?U.slice(pi,pi+7).flatMap(s=>ms(s.replace(/(\d)[ .](\d\d)\W*$/,'$1,$2'))):[], dsc=U.some(s=>/DESCONTO|ESCONTOS/.test(s)&&ms(s).some(x=>x>0)), ok=v>0&&(ch&&danfe||Math.abs(so0-v)<.011&&!(dsc&&/[O0]R T[O0]TAL/.test(up)&&!/A PAGAR/.test(up))||pgs?.length>1&&pgs.every(x=>x.t)||pago.includes(v)&&ms(up).filter(x=>x===v).length>1), d=dd?.d||'';
  return {n,d,h,loc,v:v||null,pg,...(pgs?{pgs}:{}),ch,it,ok,pt:(ch?3:0)+(v?2:0)+(ok?2:0)+(d?1:0)+(it.length?1:0)} }
return {ler,csv,ofx,num,r2,codigo,fotoCartao,nota,qrNota}
})();
if(typeof module!=='undefined')module.exports=Leitor;
