const $=s=>document.querySelector(s), {num,r2}=Leitor;
const ANO_INICIAL='2026', VERSAO='25', CHAVE='casa-app-dados';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fx=(n,d=2)=>n==null?'':n.toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const brl=(n,d=2)=>n==null?'–':(n<0?'-':'')+'R$\u00a0'+fx(Math.abs(n),d), pct=(n,d=1)=>(n>0?'+':'')+fx(n*100,d)+'%';
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const mesTxt=r=>MES[+r.slice(5,7)-1]+'/'+r.slice(0,4), dBR=d=>d?d.split('-').reverse().join('/'):'–';
const soma=(a,f=x=>x)=>r2(a.reduce((s,x)=>s+(f(x)||0),0)), lista=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' e '+a.at(-1);
const id=c=>[c.tipo,c.tipo==='outra'?c.nome.trim().toLowerCase():'',c.ref].join('|');
const TIPOS={condominio:'Condomínio',energia:'Energia',gas:'Gás',outra:'Outra conta',agua:'Água dos pais'};
const COR={condominio:'var(--c1)',energia:'var(--c2)',gas:'var(--c3)',outra:'var(--c4)',agua:'var(--c1)'};
let mem={add:{},rem:[]}; try{mem=JSON.parse(localStorage.getItem(CHAVE))||mem}catch{}
let contas=[], aba='casa', ano=null, base='ref', abertas=new Set(), revs=[];
function montar(){ mem.rem=[]; contas=Object.values(mem.add).sort((a,b)=>a.ref<b.ref?-1:a.ref>b.ref?1:0) }
function gravarMem(sujo=true){ if(sujo)mem.sujo=true; let ok=true; try{localStorage.setItem(CHAVE,JSON.stringify(mem))}catch{ok=false;avisar('O navegador não deixou gravar. Use "Salvar backup" antes de fechar.')} navigator.storage?.persist?.().catch(()=>{}); montar(); desenhar(); return ok }
function porConta(c,antigo){ if(antigo&&antigo!==id(c)){delete mem.add[antigo]; mem.rem.push(antigo)} mem.add[id(c)]=c; mem.rem=mem.rem.filter(k=>k!==id(c)) }
let tT; function avisar(t){ document.querySelector('.toast')?.remove(); const d=document.createElement('div'); d.className='toast'; d.setAttribute('role','status'); d.textContent=t; document.body.append(d); clearTimeout(tT); tT=setTimeout(()=>d.remove(),5000) }

/* ---------- campos: conta no próprio campo, calendário e mês ---------- */
/* Número brasileiro. d = casas do campo: num campo de 3 casas "3.528" é 3,528; num inteiro ou em reais é 3528. */
function numBR(s,d=2){ if(s.includes(',')){ if(!/^(\d{1,3}(\.\d{3})+|\d+),\d+$/.test(s))return NaN; return +s.replace(/\./g,'').replace(',','.') }
  if(!s.includes('.'))return /^\d+$/.test(s)?+s:NaN; if(d!==3&&/^\d{1,3}(\.\d{3})+$/.test(s))return +s.replace(/\./g,''); return /^\d+\.\d+$/.test(s)?+s:NaN }
/* Soma, subtrai, multiplica e divide, com parênteses, sem usar eval. Conta incompleta ou divisão por zero dá NaN; vazio dá null. */
function calcular(t,d=2){ const s=String(t??'').replace(/R\$/gi,'').replace(/[×xX]/g,'*').replace(/[÷:]/g,'/').replace(/[−–—]/g,'-').trim(); if(!s)return null;
  const k=s.match(/\d[\d.,]*|[-+*/()]|\S/g); let i=0; const fim=Symbol();
  const fator=()=>{const x=k[i++]; if(x==='-')return -fator(); if(x==='+')return fator(); if(x==='('){const v=soma_(); if(k[i++]!==')')throw fim; return v} const v=/^\d/.test(x||'')?numBR(x,d):NaN; if(!isFinite(v))throw fim; return v};
  const termo=()=>{let v=fator(); while(k[i]==='*'||k[i]==='/')v=k[i++]==='*'?v*fator():v/fator(); return v}, soma_=()=>{let v=termo(); while(k[i]==='+'||k[i]==='-')v=k[i++]==='+'?v+termo():v-termo(); return v};
  try{const v=soma_(); return i<k.length||!isFinite(v)?NaN:v}catch(e){if(e===fim)return NaN;throw e} }
const ehConta=t=>/[-+*/×÷xX:−–()]/.test(String(t).trim().replace(/^[-−–]/,'')), arred=(v,d)=>{const p=10**d;return Math.sign(v)*Math.round(Math.abs(v)*p+1e-7)/p};
/* data-q = casas do campo; data-f = aceita quantidade por extenso (1/4, "2 comprimidos"); data-neg = pode ser negativo */
function valorQ(el){ const d=+el.dataset.q; let v=calcular(el.value,d); if(Number.isNaN(v)&&'f' in el.dataset)v=frac(el.value); if(v==null)return {v:null};
  if(Number.isNaN(v))return {e:ehConta(el.value)?'conta incompleta':'número não entendido'}; if(v<0&&!('neg' in el.dataset))return {e:'não pode ser negativo'};
  if(d===0&&Math.abs(v-Math.round(v))>1e-9)return {e:'precisa ser um número inteiro'}; return {v:'f' in el.dataset&&el.dataset.m==='dia'?v:arred(v,d)} }
const escreveQ=(el,v)=>v==null?'':'f' in el.dataset?(el.dataset.m==='dia'?qtd(v):String(v)).replace('.',','):fx(v,+el.dataset.q);
const campoQ=(d,x='')=>`data-q="${d}" inputmode="decimal" autocomplete="off" ${x}`;
const TEM_MES=(()=>{const i=document.createElement('input');i.type='month';return i.type==='month'})(), MES_ATE=`${+new Date().getFullYear()+1}-12`;
let qEl=null;
function barraQ(){ const b=$('#calc'); if(!qEl||!qEl.isConnected){qEl=null;b.hidden=true;return} b.hidden=false; const r=valorQ(qEl),t=qEl.value.trim(),o=$('#calc-r'); o.textContent=!t?'Dá para fazer conta: 120,50 + 33':r.e?r.e[0].toUpperCase()+r.e.slice(1):ehConta(t)?'= '+escreveQ(qEl,r.v):''; o.classList.toggle('err',!!(t&&r.e)); posQ() }
function posQ(){ if(!qEl)return; const v=visualViewport,b=$('#calc'); b.style.top=Math.round((v?v.offsetTop+v.height:innerHeight)-b.offsetHeight)+'px' }
function fechaQ(el){ const r=valorQ(el); if(r.e)el.setAttribute('aria-invalid','true'); else{el.removeAttribute('aria-invalid'); const n=escreveQ(el,r.v); if(n!==el.value){el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}))}} }
addEventListener('focusin',e=>{ if(!e.target.matches?.('[data-q]'))return; qEl=e.target; barraQ(); setTimeout(()=>{ if(!qEl)return; const f=qEl.getBoundingClientRect().bottom-$('#calc').getBoundingClientRect().top+10; if(f>0)scrollBy(0,f) },350) });
addEventListener('focusout',e=>{ if(e.target===qEl){const el=qEl;qEl=null;barraQ();if(el.isConnected)fechaQ(el)} });
addEventListener('input',e=>{ if(e.target===qEl)barraQ() });
addEventListener('keydown',e=>{ if(e.target===qEl&&(e.key==='Enter'||e.key==='=')){e.preventDefault();fechaQ(qEl);barraQ()} });
visualViewport?.addEventListener('resize',posQ); visualViewport?.addEventListener('scroll',posQ);
$('#calc').onmousedown=e=>e.preventDefault();
$('#calc').onclick=e=>{ const o=e.target.dataset.op,el=qEl; if(!o||!el)return; el.focus({preventScroll:true}); if(o==='=')fechaQ(el); else{ el.setRangeText(o,el.selectionStart,el.selectionEnd,'end'); el.dispatchEvent(new Event('input',{bubbles:true})) } barraQ() };
/* no computador, clicar em qualquer ponto do campo de data abre o calendário; no celular ele já abre no toque */
addEventListener('click',e=>{ if(e.target.matches?.('input[type=date],input[type=month],input[type=time]')&&matchMedia('(pointer:fine)').matches)try{e.target.showPicker()}catch{} });

/* ---------- gráficos ---------- */
let filaG=[];
function graf(o){ const k='g'+filaG.length; filaG.push([k,o]);
  const lg=o.series.length>1?`<div class="leg">${o.series.map(s=>`<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join('')}</div>`:'';
  return lg+`<div class="ch" id="${k}"></div>` }
function passo(m){ const p=10**Math.floor(Math.log10(m)); return [1,2,2.5,5,10].map(x=>x*p).find(x=>m/x<=1)||m }
function pintar(el,o){ if(o.dias)return pintarDia(el,o);
  const W=Math.max(el.clientWidth,260),H=o.alt||250,n=o.rot.length,mL=o.mL||58,mR=12,mT=o.ref?40:22,mB=26;
  const linha=o.modo==='linha',grp=o.modo==='grupo'; const vals=o.series.flatMap(s=>s.d.filter(v=>v!=null));
  let hi,lo=0; if(linha||grp){hi=Math.max(0,...vals)} else {hi=Math.max(0,...o.rot.map((_,i)=>soma(o.series,s=>Math.max(s.d[i]||0,0)))); lo=Math.min(0,...o.rot.map((_,i)=>soma(o.series,s=>Math.min(s.d[i]||0,0))))}
  if(o.ref)hi=Math.max(hi,o.ref.v); if(!hi)hi=1;
  const st=passo(hi/4),T=Math.ceil(hi/st-1e-9)*st,B=lo<0?-Math.ceil(-lo/st)*st:0;
  const Y=v=>mT+(T-v)/(T-B)*(H-mT-mB),bw=(W-mL-mR)/n,X=i=>mL+bw*(i+.5); let s='';
  for(let v=B;v<=T+1e-9;v+=st)s+=`<line x1="${mL}" x2="${W-mR}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--${Math.abs(v)<1e-9?'axis':'line'})"/><text x="${mL-8}" y="${Y(v)+4}" text-anchor="end">${esc(o.eixo(v))}</text>`;
  const barra=(x,w,a,b,cor,arr)=>{ const y0=Math.min(Y(a),Y(b)),h=Math.abs(Y(a)-Y(b)); if(h<.4)return''; const r=arr?Math.min(4,h,w/2):0,cima=b>=a;
    return cima?`<path fill="${cor}" d="M${x} ${y0+h}V${y0+r}Q${x} ${y0} ${x+r} ${y0}H${x+w-r}Q${x+w} ${y0} ${x+w} ${y0+r}V${y0+h}Z"/>`:`<path fill="${cor}" d="M${x} ${y0}V${y0+h-r}Q${x} ${y0+h} ${x+r} ${y0+h}H${x+w-r}Q${x+w} ${y0+h} ${x+w} ${y0+h-r}V${y0}Z"/>` };
  if(linha) o.series.forEach(S=>{ let d='',p=false; S.d.forEach((v,i)=>{ if(v==null){p=false;return} d+=(p?'L':'M')+X(i)+' '+Y(v); p=true });
      s+=`<path d="${d}" fill="none" stroke="${S.cor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      S.d.forEach((v,i)=>{if(v!=null)s+=`<circle cx="${X(i)}" cy="${Y(v)}" r="4.5" fill="${S.cor}" stroke="var(--card)" stroke-width="2"/>`}) });
  else if(grp){ const g=o.series.length,w=Math.min(18,(bw*.72-2*(g-1))/g); o.series.forEach((S,k)=>S.d.forEach((v,i)=>{if(v)s+=barra(X(i)-(g*w+2*(g-1))/2+k*(w+2),w,0,v,S.cor,true)})) }
  else { const w=Math.min(24,bw*.66); o.rot.forEach((_,i)=>{ let a=0,b=0; const pos=o.series.filter(S=>S.d[i]>0);
      pos.forEach((S,k)=>{ const e=k?Math.min(2,Math.abs(Y(a)-Y(a+S.d[i]))/2)*(T-B)/(H-mT-mB):0; s+=barra(X(i)-w/2,w,a+e,a+S.d[i],S.cor,k===pos.length-1); a+=S.d[i] });
      o.series.forEach(S=>{if(S.d[i]<0){s+=barra(X(i)-w/2,w,b,b+S.d[i],S.cor,true);b+=S.d[i]}}) }) }
  if(o.ref)s+=`<line x1="${mL}" x2="${W-mR}" y1="${Y(o.ref.v)}" y2="${Y(o.ref.v)}" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${W-mR}" y="14" text-anchor="end"><tspan style="letter-spacing:1px">- - -</tspan> ${esc(o.ref.t)}</text>`;
  (o.marca||[]).filter((m,k,a)=>!k||(m[0]-a[0][0])*bw>62).forEach(([i,v,t])=>s+=`<text class="v" x="${Math.min(X(i),W-mR-20)}" y="${Y(v)-9}" text-anchor="middle" style="paint-order:stroke;stroke:var(--card);stroke-width:4px">${esc(t)}</text>`);
  const curto=bw<30; o.rot.forEach((r,i)=>s+=`<text x="${X(i)}" y="${H-6}" text-anchor="middle">${esc(curto?r[0].toUpperCase():r)}</text>`);
  o.rot.forEach((r,i)=>{ const t=o.series.filter(S=>S.d[i]!=null).map(S=>S.nome+' '+o.fmt(S.d[i])).join(', '); s+=`<rect class="hit" data-i="${i}" x="${mL+bw*i}" y="${mT}" width="${bw}" height="${H-mT-mB}" tabindex="0" role="img" aria-label="${esc(r+': '+(t||'sem dado'))}"/>` });
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" height="${H}" role="group" aria-label="${esc(o.desc)}">${s}</svg>`;
  const mostra=e=>{ const i=+e.target.dataset.i; if(isNaN(i))return; tira(); const S=o.series.filter(S=>S.d[i]!=null&&S.d[i]!==0),d=document.createElement('div'); d.className='tip';
    d.innerHTML=`<b>${esc(o.rot[i])}</b>`+(S.length?S.map(s=>`<div><span><i style="background:${s.cor}"></i>${esc(s.nome)}</span><b>${esc(o.fmt(s.d[i]))}</b></div>`).join(''):'<div>Sem dado</div>')+(o.total&&S.length>1?`<div><span>Total</span><b>${esc(o.fmt(soma(S,s=>s.d[i])))}</b></div>`:'')+(o.nota?.[i]?`<div class="mut">${esc(o.nota[i])}</div>`:'');
    el.append(d); const k=el.clientWidth/W; d.style.left=Math.max(0,Math.min(X(i)*k+14,el.clientWidth-d.offsetWidth))+'px'; if(X(i)*k+14+d.offsetWidth>el.clientWidth)d.style.left=Math.max(0,X(i)*k-14-d.offsetWidth)+'px'; d.style.top='16px' };
  const tira=()=>el.querySelector('.tip')?.remove();
  el.onpointerover=mostra; el.onfocusin=mostra; el.onpointerleave=tira; el.onfocusout=tira }
const pintarTudo=()=>filaG.forEach(([k,o])=>{const e=document.getElementById(k); if(e)pintar(e,o)});
let larg=0; new ResizeObserver(()=>{if(innerWidth!==larg){larg=innerWidth;pintarTudo()}}).observe(document.body);

/* ---------- seleção ---------- */
const mesDe=c=>(base==='venc'&&c.venc?c.venc:c.ref).slice(0,7);
const hojeMes=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}, passou=i=>ano+'-'+String(i+1).padStart(2,'0')<hojeMes();
const doAno=t=>contas.filter(c=>(!t||c.tipo===t)&&mesDe(c).slice(0,4)===ano);
const serie=(cs,f)=>MES.map((_,i)=>{const x=cs.filter(c=>+mesDe(c).slice(5)===i+1); return x.length?r2(x.reduce((s,c)=>s+(f(c)||0),0)):null});
const kpi=(t,v,s='',h='')=>`<div class="kpi ${h}"><span class="mut sm">${t}</span><b>${v}</b><span class="mut sm">${s}</span></div>`;
const card=(t,n,c,w='')=>`<div class="card ${w}"><h2>${t}</h2>${n?`<p class="mut sm">${n}</p>`:''}${c}</div>`;
const pts=a=>a.length?`<ul class="pts">${a.map(([t,x])=>`<li><b>${t}</b> ${x}</li>`).join('')}</ul>`:'<p class="mut">Nada fora do comum neste ano.</p>';
const vazio=t=>`<div class="card"><h2>Nenhuma conta de ${t} em ${ano}</h2><p class="mut">Importe os PDFs para ver a análise.</p></div>`;
const qt=(n,s)=>`${n} ${s}${n===1?'':'s'}`;
const varia=(x,y)=>Math.abs(x/y-1)<.005?'Consumo praticamente igual':`Consumo ${x<y?'caiu':'subiu'} ${fx(Math.abs(x/y-1)*100,0)}%`;
const maxI=a=>a.reduce((m,v,i)=>v!=null&&(m<0||v>a[m])?i:m,-1), ultI=a=>a.reduce((m,v,i)=>v!=null?i:m,-1);
const marcaExt=(a,f)=>{const m=maxI(a),u=ultI(a); return m<0?[]:[[m,a[m],f(a[m])],...(u-m>1?[[u,a[u],f(a[u])]]:[])]};
const acoes=c=>`<td><button class="lnk" data-ed="${esc(id(c))}">Editar</button><button class="lnk" data-ex="${esc(id(c))}">Excluir</button></td>`;

/* ---------- casa ---------- */
function vCasa(){
  const cs=doAno().filter(c=>c.tipo!=='agua'); if(!cs.length)return vazio('casa');
  const temG=doAno('gas').length>0, nomes=temG?'condomínio, energia e gás':'condomínio e energia', falta=i=>[co[i]==null&&'condomínio',en[i]==null&&'energia',temG&&ga[i]==null&&'gás'].filter(Boolean);
  const co=serie(doAno('condominio'),c=>c.total),en=serie(doAno('energia'),c=>c.total),ga=serie(doAno('gas'),c=>c.total),ou=serie(doAno('outra'),c=>c.total);
  const comp=MES.map((_,i)=>i).filter(i=>co[i]!=null&&en[i]!=null&&(!temG||ga[i]!=null)), tot=i=>r2((co[i]||0)+(en[i]||0)+(ga[i]||0)+(ou[i]||0));
  const tc=soma(co),te=soma(en),tg=soma(ga),to=soma(ou),mc=comp.length?r2(soma(comp,tot)/comp.length):null;
  const fal=(a)=>MES.filter((_,i)=>a[i]==null&&passou(i)), peso=comp.length?soma(comp,i=>co[i])/soma(comp,tot):null;
  const s=[{nome:'Condomínio',cor:COR.condominio,d:co},{nome:'Energia',cor:COR.energia,d:en}]; if(temG)s.push({nome:'Gás',cor:COR.gas,d:ga}); if(to)s.push({nome:'Outras contas',cor:COR.outra,d:ou});
  const cheios=comp.slice().sort((a,b)=>tot(b)-tot(a)); const P=[];
  if(peso)P.push(['O condomínio pesa '+fx(peso*100,0)+'% da despesa.',`${comp.length>1?`Nos ${comp.length} meses completos, foi`:'No mês completo, foi'} ${brl(soma(comp,i=>co[i]))} de condomínio, ${brl(soma(comp,i=>en[i]))} de energia${temG?` e ${brl(soma(comp,i=>ga[i]))} de gás`:''}. Economizar ${temG?'luz ou gás':'luz'} mexe pouco no total da casa.`]);
  const fc=fal(co),fe=fal(en),fg=fal(ga); if(fc.length&&fc.length<12)P.push([fc.length>1?'Faltam boletos do condomínio:':'Falta um boleto do condomínio:',lista(fc)+'. O total do ano ainda não mostra o custo real da casa.']);
  if(fe.length&&fe.length<12)P.push([fe.length>1?'Faltam faturas de energia:':'Falta uma fatura de energia:',lista(fe)+'.']);
  if(temG&&fg.length)P.push(fg.length>1?['Faltam contas de gás:',lista(fg)+'. Esses meses aparecem como parciais e ficam fora da média.']:['Falta uma conta de gás:',lista(fg)+'. Esse mês aparece como parcial e fica fora da média.']);
  if(comp.length>1){const a=comp[0],b=comp.at(-1); P.push([`De ${MES[a]} a ${MES[b]}, o custo mensal foi de ${brl(tot(a))} para ${brl(tot(b))}`,`(${pct(tot(b)/tot(a)-1)}).`])}
  const linhas=MES.map((m,i)=>co[i]==null&&en[i]==null&&ga[i]==null&&ou[i]==null?'':`<tr><td class="l">${m}/${ano}</td><td>${brl(co[i])}</td><td>${brl(en[i])}</td>${temG?`<td>${brl(ga[i])}</td>`:''}${to?`<td>${brl(ou[i])}</td>`:''}<td><b>${brl(tot(i))}</b></td><td class="l">${comp.includes(i)?'':`<span class="flag">falta ${esc(lista(falta(i)))}</span>`}</td></tr>`).join('');
  const lo=doAno('outra');
  return `<div class="grid"><div class="card wide kpis">${kpi('Custo da casa por mês',mc?brl(mc):'–',comp.length?`média de ${comp.length} ${comp.length>1?'meses':'mês'} com ${nomes}`:`importe ${nomes} do mesmo mês`,'hero')}${kpi('Condomínio',brl(tc),`${qt(doAno('condominio').length,'boleto')} em ${ano}`)}${kpi('Energia',brl(te),`${qt(doAno('energia').length,'fatura')} em ${ano}`)}${temG?kpi('Gás',brl(tg),`${doAno('gas').length} ${doAno('gas').length>1?'contas':'conta'} em ${ano}`):''}${to?kpi('Outras contas',brl(to),`${lo.length} ${lo.length>1?'contas':'conta'}`):''}${cheios.length?kpi('Mês completo mais caro',brl(tot(cheios[0])),MES[cheios[0]]+'/'+ano):''}</div>
  ${card('Quanto a casa custou em cada mês',comp.length<12?'Meses incompletos mostram só as contas que já entraram. A média usa só os meses completos.':'',graf({desc:'Colunas empilhadas do total mensal',rot:MES,series:s,fmt:brl,eixo:v=>brl(v,0),total:true,alt:290,ref:mc?{v:mc,t:'média '+brl(mc,0)}:null,nota:MES.map((_,i)=>falta(i).length&&(passou(i)||tot(i))?'Falta '+lista(falta(i)):''),mL:72}),'wide')}
  ${card('O que chama atenção','',pts(P),'wide')}
  ${card('Mês a mês','',`<div class="tw"><table><thead><tr><th class="l">Mês</th><th>Condomínio</th><th>Energia</th>${temG?'<th>Gás</th>':''}${to?'<th>Outras</th>':''}<th>Total</th><th></th></tr></thead><tbody>${linhas}</tbody><tfoot><tr><td class="l">Ano</td><td>${brl(tc)}</td><td>${brl(te)}</td>${temG?`<td>${brl(tg)}</td>`:''}${to?`<td>${brl(to)}</td>`:''}<td>${brl(tc+te+tg+to)}</td><td></td></tr></tfoot></table></div>`,'wide')}
  ${lo.length?card('Outras contas','',`<div class="tw"><table><thead><tr><th class="l">Conta</th><th>Referência</th><th>Vencimento</th><th>Total</th><th></th></tr></thead><tbody>${lo.map(c=>`<tr><td class="l">${esc(c.nome)}</td><td>${mesTxt(c.ref)}</td><td>${dBR(c.venc)}</td><td>${brl(c.total)}</td>${acoes(c)}</tr>`).join('')}</tbody></table></div>`,'wide'):''}</div>` }

/* ---------- condomínio ---------- */
function vCond(){
  const cs=doAno('condominio'); if(!cs.length)return vazio('condomínio');
  const S=(n,k,c)=>({nome:n,cor:`var(--${c})`,d:serie(cs,x=>x[k])}), tt=soma(cs,c=>c.total), m3=soma(cs,c=>c.m3), ag=soma(cs,c=>c.agua);
  const s=[S('Taxa de condomínio','taxa','c1'),S('Água quente','agua','c3'),S('Fundo de reserva','fundo','c4')]; if(cs.some(c=>c.outros))s.push(S('Outros','outros','mut'));
  const pm=serie(cs,c=>c.m3?c.agua/c.m3:null).map(v=>v||null), sm=serie(cs,c=>c.m3), P=[], a=cs[0],b=cs.at(-1);
  if(cs.length>1)P.push([`O boleto foi de ${brl(a.total)} para ${brl(b.total)}`,`entre ${mesTxt(a.ref)} e ${mesTxt(b.ref)} (${pct(b.total/a.total-1)}). Só a taxa variou ${pct(b.taxa/a.taxa-1)}.`]);
  const w=cs.filter(c=>c.m3&&c.agua); if(w.length>1){ const q=c=>c.agua/c.m3,x=w.reduce((m,c)=>q(c)>q(m)?c:m),n=w.reduce((m,c)=>q(c)<q(m)?c:m);
    if(q(x)/q(n)>1.1)P.push(['O preço da água quente muda bastante.',`O m³ custou ${brl(q(n))} em ${mesTxt(n.ref)} e ${brl(q(x))} em ${mesTxt(x.ref)} (${pct(q(x)/q(n)-1,0)}). O boleto não explica o cálculo; vale perguntar à administradora.`]) }
  const parc={}; cs.forEach(c=>c.orc?.cats.forEach(k=>k.itens.forEach(([d,v])=>{const m=d.match(/^(.*?)[\s-]*(\d{1,2})\/(\d{1,2})$/); if(m&&+m[2]<=+m[3]&&+m[3]<=24){const kk=[m[1],m[2],m[3],v].join('|'); (parc[kk]??=[]).push([c,v,m])}})));
  Object.values(parc).filter(x=>x.length>1).forEach(x=>P.push(['Parcela repetida no orçamento:',`"${esc(x[0][2][0])}" aparece em ${lista(x.map(y=>mesTxt(y[0].ref)))}, ${brl(x[0][1])} cada vez. Pode ser erro de numeração ou cobrança a mais do prédio.`]));
  const co=cs.filter(c=>c.orc?.total&&c.taxa); let orc='';
  if(co.length){ const cota=soma(co,c=>c.taxa)/soma(co,c=>c.orc.total), nomes=[...new Set(co.flatMap(c=>c.orc.cats.map(k=>k.nome)))];
    const cat=nomes.map(n=>({n,m:co.map(c=>c.orc.cats.find(k=>k.nome===n)?.sub||0)})).map(k=>({...k,t:soma(k.m)})).sort((x,y)=>y.t-x.t), max=cat[0].t, tg=soma(co,c=>c.orc.total);
    P.push([`A taxa equivale a ${fx(cota*100,3)}% do orçamento do prédio.`,`A maior despesa é "${esc(cat[0].n.toLowerCase())}", com ${fx(cat[0].t/tg*100,0)}% do total: cerca de ${brl(cat[0].t/co.length*cota,0)} por mês da taxa deste apartamento.`]);
    orc=card('Para onde vai a taxa',`Média mensal que cabe a este apartamento, pela proporção entre a taxa e o orçamento (${fx(cota*100,3)}%).`,`<div class="tw"><table><tbody>${cat.map(k=>`<tr><td class="l" style="white-space:normal">${esc(k.n)}</td><td class="l" style="width:42%;min-width:50px"><span style="display:block;height:14px;border-radius:0 4px 4px 0;background:var(--c1);width:${Math.max(1,k.t/max*100)}%"></span></td><td>${brl(k.t/co.length*cota)}</td></tr>`).join('')}</tbody></table></div>`)
    +card('Orçamento do prédio, item a item','Valores do condomínio inteiro. Clique na categoria para abrir os itens.'+(co.length<cs.length?` Sem orçamento completo no boleto: ${lista(cs.filter(c=>!co.includes(c)).map(c=>mesTxt(c.ref)))}.`:''),`<div class="tw"><table><thead><tr><th class="l">Categoria</th>${co.map(c=>`<th>${mesTxt(c.ref)}</th>`).join('')}</tr></thead><tbody>${cat.map(k=>{const ab=abertas.has(k.n); let h=`<tr class="cat"><td class="l"><button data-cat="${esc(k.n)}" aria-expanded="${ab}">${ab?'▾':'▸'} ${esc(k.n)}</button></td>${k.m.map(v=>`<td>${v?fx(v):'–'}</td>`).join('')}</tr>`;
      if(ab){const it=[...new Set(co.flatMap(c=>(c.orc.cats.find(x=>x.nome===k.n)?.itens||[]).map(i=>i[0])))]; h+=it.map(d=>`<tr class="it"><td class="l">${esc(d)}</td>${co.map(c=>{const v=soma((c.orc.cats.find(x=>x.nome===k.n)?.itens||[]).filter(i=>i[0]===d),i=>i[1]);return`<td>${v?fx(v):'–'}</td>`}).join('')}</tr>`).join('')} return h}).join('')}</tbody><tfoot><tr><td class="l">Total</td>${co.map(c=>`<td>${fx(c.orc.total)}</td>`).join('')}</tr></tfoot></table></div>`,'wide') }
  const ts=serie(cs,c=>c.total);
  return `<div class="grid"><div class="card wide kpis">${kpi('Média por boleto',brl(tt/cs.length),`${qt(cs.length,'boleto')}, ${brl(tt)} no total`,'hero')}${kpi('Último boleto',brl(b.total),mesTxt(b.ref))}${kpi('Água quente',fx(m3)+' m³',`${brl(ag)}, média de ${fx(m3/cs.length)} m³`)}${m3?kpi('Preço médio do m³',brl(ag/m3),'água quente'):''}</div>
  ${card('O que compõe cada boleto','',graf({desc:'Composição do boleto por mês',rot:MES,series:s,fmt:brl,eixo:v=>brl(v,0),total:true,marca:marcaExt(ts,v=>brl(v,0)),mL:72}),'wide')}
  ${card('Consumo de água quente','m³ medidos por mês',graf({desc:'Consumo de água quente em metros cúbicos',rot:MES,series:[{nome:'Consumo',cor:'var(--c3)',d:sm}],fmt:v=>fx(v)+' m³',eixo:v=>v.toLocaleString('pt-BR',{maximumFractionDigits:1}),marca:marcaExt(sm,v=>fx(v)),mL:34}))}
  ${card('Preço do m³ de água quente','Valor cobrado dividido pelo consumo',graf({modo:'linha',desc:'Preço do metro cúbico por mês',rot:MES,series:[{nome:'R$ por m³',cor:'var(--c3)',d:pm}],fmt:brl,eixo:v=>brl(v,0),marca:marcaExt(pm,v=>brl(v)),mL:52}))}
  ${card('O que chama atenção','',pts(P))}${orc}
  ${card('Boleto a boleto','',`<div class="tw"><table><thead><tr><th class="l">Referência</th><th>Vencimento</th><th>Taxa</th><th>Água quente</th><th>m³</th><th>R$/m³</th><th>Fundo</th><th>Total</th><th></th></tr></thead><tbody>${cs.map(c=>`<tr><td class="l">${mesTxt(c.ref)}</td><td>${dBR(c.venc)}</td><td>${brl(c.taxa)}</td><td>${brl(c.agua)}</td><td>${fx(c.m3)}</td><td>${c.m3?fx(c.agua/c.m3):'–'}</td><td>${brl(c.fundo)}</td><td><b>${brl(c.total)}</b></td>${acoes(c)}</tr>`).join('')}</tbody></table></div>`,'wide')}</div>` }

/* ---------- energia ---------- */
function vEner(){
  const cs=doAno('energia'); if(!cs.length)return vazio('energia');
  const tt=soma(cs,c=>c.total),kw=soma(cs,c=>c.fat),ts=serie(cs,c=>c.total),kr=serie(cs,c=>c.fat?c.total/c.fat:null).map((v,i)=>{const x=cs.filter(c=>+mesDe(c).slice(5)===i+1);const k=soma(x,c=>c.fat);return k?soma(x,c=>c.total)/k:null});
  const ant=String(+ano-1), hist=base==='ref'&&ant>=ANO_INICIAL?MES.map((_,i)=>{const r=ant+'-'+String(i+1).padStart(2,'0');return contas.find(c=>c.tipo==='energia'&&c.ref===r)?.fat??mem.hist?.[r]??null}):[]; const temH=hist.some(v=>v!=null);
  const fs=serie(cs,c=>c.fat), P=[], mx=cs.reduce((m,c)=>c.total>m.total?c:m), mn=cs.reduce((m,c)=>c.total<m.total?c:m);
  const kwhr=x=>soma(x,c=>c.total)/soma(x,c=>c.fat), s1=cs.filter(c=>+mesDe(c).slice(5)<=6),s2=cs.filter(c=>+mesDe(c).slice(5)>6);
  const par=MES.map((_,i)=>i).filter(i=>fs[i]!=null&&hist[i]!=null); if(par.length){const x=soma(par,i=>fs[i]),y=soma(par,i=>hist[i]);P.push([`${varia(x,y)} sobre ${ant}:`,`${fx(x,0)} kWh contra ${fx(y,0)} nos mesmos meses.`])}
  if(s1.length&&s2.length)P.push([`O kWh saiu de ${brl(kwhr(s1))} no 1º semestre para ${brl(kwhr(s2))} no 2º`,`(${pct(kwhr(s2)/kwhr(s1)-1,0)}), com impostos, bandeira e iluminação pública.${ano==='2026'?' A revisão tarifária de 24/06 teve efeito médio de 20,51%.':''}`]);
  const min=cs.filter(c=>c.med!=null&&c.med<c.fat&&[30,50,100].includes(c.fat)); if(min.length){const f=min[0].fat;P.push([`Cobrança mínima de ${f} kWh em ${lista(min.map(c=>mesTxt(c.ref)))}.`,`O medido foi menor (${lista(min.map(c=>String(c.med)))} kWh). Isso bate com o custo de disponibilidade: ligação trifásica paga no mínimo 100 kWh por mês, bifásica 50 e monofásica 30. ${(q=>cs.some(c=>c.lig===q)?`A fatura confirma: a ligação é ${q}. A cobrança está certa.`:`Confira na fatura se a ligação é ${q}; se for, a cobrança está certa.`)(f===100?'trifásica':f===50?'bifásica':'monofásica')}`])}
  const ate=cs.filter(c=>c.fat<=100),mais=cs.filter(c=>c.fat>100); if(ate.length&&mais.length&&ate.every(c=>!c.cip)&&mais.every(c=>c.cip>0)){const v=mais.map(c=>c.cip);P.push(['Iluminação pública só aparece acima de 100 kWh.',`As ${ate.length} faturas de até 100 kWh vieram sem ela; nas outras custou de ${brl(Math.min(...v))} a ${brl(Math.max(...v))}, subindo com o consumo. Parece faixa de isenção, não esquecimento.`])}
  const bd=cs.filter(c=>c.bandeira>0); if(bd.length)P.push(['Bandeira tarifária pesou pouco:',`${brl(soma(bd,c=>c.bandeira))} em ${qt(bd.length,'fatura')}.`]);
  const D=(n,k,c)=>({nome:n,cor:`var(--${c})`,d:serie(cs,x=>x[k])}); const comp=[D('Energia e uso do sistema','energia','c2'),D('Bandeira','bandeira','c3'),D('Iluminação pública','cip','c4'),D('Bônus de Itaipu','itaipu','c1')]; if(cs.some(c=>c.outros))comp.push({nome:'Outros',cor:'var(--mut)',d:serie(cs,c=>c.outros)});
  return `<div class="grid"><div class="card wide kpis">${kpi('Média por fatura',brl(tt/cs.length),`${qt(cs.length,'fatura')}, ${brl(tt)} no total`,'hero')}${kpi('Consumo faturado',fx(kw,0)+' kWh',`média de ${fx(kw/cs.length,0)} kWh por mês`)}${kpi('Custo médio do kWh',brl(tt/kw),'total dividido pelo faturado')}${kpi('Fatura mais cara',brl(mx.total),`${mesTxt(mx.ref)}; a menor foi ${brl(mn.total)}`)}</div>
  ${card('Valor da fatura','',graf({desc:'Total da fatura por mês',rot:MES,series:[{nome:'Total',cor:'var(--c2)',d:ts}],fmt:brl,eixo:v=>brl(v,0),marca:marcaExt(ts,v=>brl(v,0)),ref:{v:tt/cs.length,t:'média '+brl(tt/cs.length,0)}}))}
  ${card(temH?`Consumo em ${ant} e ${ano}`:'Consumo faturado','kWh faturados por mês',graf({modo:'linha',desc:'Consumo faturado em kWh',rot:MES,series:[...(temH?[{nome:ant,cor:'var(--axis)',d:hist}]:[]),{nome:ano,cor:'var(--c2)',d:fs}],fmt:v=>fx(v,0)+' kWh',eixo:v=>fx(v,0),mL:40}))}
  ${card('Quanto custa cada kWh','Total da fatura dividido pelo consumo faturado',graf({modo:'linha',desc:'Custo por kWh por mês',rot:MES,series:[{nome:'R$ por kWh',cor:'var(--c2)',d:kr}],fmt:brl,eixo:v=>brl(v),marca:marcaExt(kr,brl),mL:60}))}
  ${card('O que compõe cada fatura','',graf({desc:'Composição da fatura por mês',rot:MES,series:comp,fmt:brl,eixo:v=>brl(v,0),total:true}))}
  ${card('O que chama atenção','',pts(P))}
  ${ano==='2026'&&mem.tarifas?card('Tarifa por kWh, sem tributos','Coluna "Tarifa unit." das faturas',`<div class="tw"><table><thead><tr><th class="l">Item</th><th>Jan a jun</th><th>Jul</th><th>Ago a dez</th><th>Variação</th></tr></thead><tbody>${mem.tarifas.map(t=>`<tr><td class="l">${esc(t[0])}</td>${t.slice(1).map(v=>`<td>${fx(v,6)}</td>`).join('')}<td>${pct(t[3]/t[1]-1)}</td></tr>`).join('')}</tbody></table></div><p class="mut sm" style="margin-top:8px">Revisão tarifária a partir de 24/06 (Res. ANEEL 3592/2026).</p>`):''}
  ${card('Fatura a fatura','Medido é a diferença entre as leituras do relógio. Faturado é o que entrou na cobrança.',`<div class="tw"><table><thead><tr><th class="l">Referência</th><th>Vencimento</th><th>Total</th><th>Medido</th><th>Faturado</th><th>Dias</th><th>R$/kWh</th><th class="l">Bandeira</th><th class="l">Observação</th><th></th></tr></thead><tbody>${cs.map(c=>`<tr><td class="l">${mesTxt(c.ref)}</td><td>${dBR(c.venc)}</td><td><b>${brl(c.total)}</b></td><td>${c.med??'–'}</td><td>${c.fat??'–'}</td><td>${c.dias??'–'}</td><td>${c.fat?fx(c.total/c.fat):'–'}</td><td class="l">${esc(c.band||'–')}</td><td class="l w">${c.med!=null&&c.med<c.fat?'<span class="flag">cobrança mínima</span> ':''}${esc(c.obs||'')}</td>${acoes(c)}</tr>`).join('')}</tbody></table></div>`,'wide')}</div>` }

/* ---------- gás ---------- */
function vGas(){
  const cs=doAno('gas'); if(!cs.length)return vazio('gás');
  const tt=soma(cs,c=>c.total),kg=cs.reduce((s,c)=>s+(c.kg||0),0),ts=serie(cs,c=>c.total),pr=serie(cs,c=>c.preco).map((v,i)=>cs.find(c=>+mesDe(c).slice(5)===i+1)?.preco??null),P=[],b=cs.at(-1);
  const H={}; contas.filter(c=>c.tipo==='gas'&&c.hist).forEach(c=>Object.assign(H,c.hist)); const com=new Set(contas.filter(c=>c.tipo==='gas').map(c=>c.ref));
  const chv=MES.map((_,i)=>ano+'-'+String(i+1).padStart(2,'0')), pago=MES.map((_,i)=>{const x=cs.filter(c=>+mesDe(c).slice(5)===i+1);return x.length?x.reduce((s,c)=>s+(c.kg||0),0):null}), so=chv.map((r,i)=>base==='ref'&&pago[i]==null&&!com.has(r)&&H[r]!=null?H[r]:null);
  const fx3=v=>fx(v,3)+' kg', tq=pago.map((v,i)=>v??so[i]), mi=maxI(tq), fal=MES.filter((_,i)=>so[i]!=null), sk=so.reduce((s,v)=>s+(v||0),0);
  if(cs.length>1){const a=cs[0];P.push([`A conta foi de ${brl(a.total)} para ${brl(b.total)}`,`entre ${mesTxt(a.ref)} e ${mesTxt(b.ref)} (${pct(b.total/a.total-1)}).${a.preco===b.preco?` O preço do quilo ficou igual (R$\u00a0${fx(b.preco,3)}); o que subiu foi o consumo.`:` O preço do quilo variou ${pct(b.preco/a.preco-1)}.`}`])}
  const deg=[]; cs.forEach((c,i)=>{const a=cs[i-1]; if(a?.preco&&c.preco&&Math.abs(c.preco/a.preco-1)>.03)deg.push([a,c])});
  if(deg.length)P.push(['Mudanças no preço do quilo:',lista(deg.map(([a,c])=>`${mesTxt(c.ref)} de R$\u00a0${fx(a.preco,3)} para R$\u00a0${fx(c.preco,3)} (${pct(c.preco/a.preco-1,0)})`))+'.']);
  const HA=chv.map(r=>H[(+ano-1)+r.slice(4)]??null), pa=MES.map((_,i)=>i).filter(i=>base==='ref'&&String(+ano-1)>=ANO_INICIAL&&HA[i]!=null&&pago[i]!=null);
  if(pa.length>1){const x=pa.reduce((s,i)=>s+pago[i],0),y=pa.reduce((s,i)=>s+HA[i],0);P.push([`${varia(x,y)} sobre ${+ano-1}:`,`${fx(x)} kg contra ${fx(y)} kg, de ${MES[pa[0]]} a ${MES[pa.at(-1)]}, pelo histórico impresso.`])}
  if(mi>=0)P.push([`O maior consumo foi em ${MES[mi]}:`,`${fx3(tq[mi])}, contra média de ${fx3(tq.reduce((s,v)=>s+(v||0),0)/tq.filter(v=>v!=null).length)} nos meses conhecidos.`]);
  if(fal.length)P.push([`Faltam as contas de ${lista(fal)}.`,`O consumo delas veio do histórico impresso (${fx3(sk)}). Pelo preço atual, dariam cerca de ${brl(sk*b.preco,0)}. É estimativa e não entra em nenhum total.`]);
  return `<div class="grid"><div class="card wide kpis">${kpi('Média por conta',brl(tt/cs.length),`${cs.length} ${cs.length>1?'contas':'conta'}, ${brl(tt)} no total`,'hero')}${kpi('Última conta',brl(b.total),mesTxt(b.ref))}${kpi('Consumo cobrado',fx(kg)+' kg',`média de ${fx(kg/cs.length)} kg por conta`)}${b.preco?kpi('Preço do quilo','R$\u00a0'+fx(b.preco,3),mesTxt(b.ref)):''}</div>
  ${card('Consumo de gás',fal.length?'Quilos por mês. O tom cinza vem do histórico impresso, sem a conta importada.':'Quilos por mês',graf({desc:'Consumo de gás em quilos',rot:MES,series:[{nome:fal.length?'Com conta':'Consumo',cor:'var(--c3)',d:pago},...(fal.length?[{nome:'Só histórico',cor:'var(--axis)',d:so}]:[])],fmt:fx3,eixo:v=>v.toLocaleString('pt-BR',{maximumFractionDigits:1}),marca:marcaExt(tq,v=>fx(v)),mL:34}),'wide')}
  ${card('Valor da conta','',graf({desc:'Total da conta de gás por mês',rot:MES,series:[{nome:'Total',cor:'var(--c3)',d:ts}],fmt:brl,eixo:v=>brl(v,0),marca:marcaExt(ts,brl)}))}
  ${card('Preço do quilo','',graf({modo:'linha',desc:'Preço do quilo de gás por mês',rot:MES,series:[{nome:'R$ por kg',cor:'var(--c3)',d:pr}],fmt:v=>'R$\u00a0'+fx(v,3),eixo:v=>brl(v,0),marca:marcaExt(pr,brl)}))}
  ${card('O que chama atenção','',pts(P),'wide')}
  ${card('Conta a conta','',`<div class="tw"><table><thead><tr><th class="l">Referência</th><th>Vencimento</th><th>Total</th><th>kg</th><th>m³</th><th>R$/kg</th><th>Dias</th><th>Leitura atual</th><th class="l">Situação</th><th class="l">Observação</th><th></th></tr></thead><tbody>${cs.map(c=>`<tr><td class="l">${mesTxt(c.ref)}</td><td>${dBR(c.venc)}</td><td><b>${brl(c.total)}</b></td><td>${fx(c.kg,3)||'–'}</td><td>${fx(c.m3,3)||'–'}</td><td>${fx(c.preco,3)||'–'}</td><td>${c.dias??'–'}</td><td>${fx(c.lidAtu,3)||'–'}</td><td class="l">${c.pago?'✓ paga':'–'}</td><td class="l w">${esc(c.obs||'')}</td>${acoes(c)}</tr>`).join('')}</tbody></table></div>`,'wide')}</div>` }

/* ---------- água dos pais: não entra no custo da casa ---------- */
const quitada=c=>c.pago??contas.some(x=>x.tipo==='agua'&&x.quit?.includes(c.ref));
function vPais(){
  const cs=doAno('agua'); if(!cs.length)return vazio('água dos pais');
  const tt=soma(cs,c=>c.total),ts=serie(cs,c=>c.total),b=cs.at(-1),P=[],ab=cs.filter(c=>!quitada(c)),todas=contas.filter(c=>c.tipo==='agua');
  const H={}; todas.forEach(c=>Object.assign(H,c.hist)); const com=new Set(todas.map(c=>c.ref));
  const pg=MES.map((_,i)=>{const x=cs.filter(c=>+mesDe(c).slice(5)===i+1&&c.m3!=null);return x.length?soma(x,c=>c.m3):null}), so=MES.map((_,i)=>{const r=ano+'-'+String(i+1).padStart(2,'0');return base==='ref'&&!com.has(r)&&H[r]!=null?H[r]:null}), tq=pg.map((v,i)=>v??so[i]);
  const con=tq.filter(v=>v!=null), md=con.length?soma(con)/con.length:null, f0=v=>fx(v,0)+' m³', mi=maxI(tq), fal=MES.filter((_,i)=>so[i]!=null);
  if(ab.length)P.push([`Em aberto: ${lista(ab.map(c=>mesTxt(c.ref)))}.`,`Somam ${brl(soma(ab,c=>c.total))}.`]);
  if(mi>=0&&con.length>1)P.push([`O consumo fica perto de ${fx(md,0)} m³ por mês.`,`O maior foi em ${MES[mi]}, com ${f0(tq[mi])}; o menor, ${f0(Math.min(...con))}.`]);
  const cf=cs.filter(c=>c.faixas?.length), u=cf.at(-1), z=u?.faixas.at(-1);
  if(z&&z[1])P.push(['O que se economiza está na última faixa.',`Na fatura de ${mesTxt(u.ref)}, cada m³ da faixa "${esc(z[0])}" custou ${brl((z[2]+z[3])/z[1])}, com água e esgoto. Um m³ a menos por mês poupa isso.`]);
  cf.forEach((c,i)=>{const a=cf[i-1]; if(a&&a.faixas[0][2]&&c.faixas[0][2]!==a.faixas[0][2])P.push([`A tarifa mudou entre ${mesTxt(a.ref)} e ${mesTxt(c.ref)}:`,`o mínimo de água foi de ${brl(a.faixas[0][2])} para ${brl(c.faixas[0][2])} (${pct(c.faixas[0][2]/a.faixas[0][2]-1)}).`])});
  const dv=cs.filter(c=>c.dev&&c.agua!=null&&Math.abs(c.agua+c.esgoto+(c.serv||0)-c.total)<.02);
  if(dv.length){const u=dv.at(-1),n=dv.length,
    par=dv.map(c=>[c,cs.find(x=>!x.dev&&x.m3===c.m3&&Math.abs(x.total-c.total)<.01)]).filter(p=>p[1]).at(-1);
    P.push([`Desconto do precatório parece não ter sido abatido: ${brl(soma(dv,c=>c.dev))} em ${lista(dv.map(c=>mesTxt(c.ref)))}.`,
    `A Justiça reconheceu o precatório e a Sanepar tem de devolver o valor aos usuários, com 25% de desconto na tarifa mínima (até 5 m³) desde 1º/10/2026. ${n>1?'As faturas informam':'A fatura informa'} ${brl(u.dev)}${n>1?' por mês':''}, mas o total é a soma cheia de água e esgoto.${par?` Com os mesmos ${par[0].m3} m³, ${mesTxt(par[0].ref)} custou igual a ${mesTxt(par[1].ref)}, sem o desconto: ${brl(par[0].total)}.`:''} Confira no extrato do banco quanto foi pago; se saiu o valor cheio, peça a revisão à Sanepar.`]);}
  const S=t=>serie(doAno(t),c=>c.total),x=['condominio','energia','gas'].map(S),ok=MES.map((_,i)=>i).filter(i=>ts[i]!=null&&x.every(a=>a[i]!=null));
  if(ok.length){const cp=soma(ok,i=>soma(x,a=>a[i]))/ok.length,pp=soma(ok,i=>ts[i])/ok.length; P.push([`Tua casa mais a água deles: ${brl(cp+pp)} por mês.`,`Média de ${ok.length} ${ok.length>1?'meses':'mês'} com todas as contas: ${brl(cp)} da casa e ${brl(pp)} da água. Na aba Casa a água deles não entra.`])}
  if(fal.length)P.push([`Faltam as faturas de ${lista(fal)}.`,'O consumo delas veio do histórico impresso; o valor só com a fatura.']);
  return `<div class="grid"><div class="card wide kpis">${kpi('Média por fatura',brl(tt/cs.length),`${cs.length} ${cs.length>1?'faturas':'fatura'}, ${brl(tt)} no total`,'hero')}${kpi('Em aberto',ab.length?brl(soma(ab,c=>c.total)):'Nada',ab.length?`${ab.length} ${ab.length>1?'faturas':'fatura'}`:'tudo pago')}${kpi('Última fatura',brl(b.total),mesTxt(b.ref)+(b.venc?', vence '+dBR(b.venc):''))}${md?kpi('Consumo médio',f0(md),'por mês'):''}${b.prox?kpi('Próxima leitura',dBR(b.prox),'data prevista'):''}</div>
  ${card('Valor da fatura','',graf({desc:'Total da fatura de água por mês',rot:MES,series:[{nome:'Total',cor:COR.agua,d:ts}],fmt:brl,eixo:v=>brl(v,0),marca:marcaExt(ts,v=>brl(v,0)),ref:{v:tt/cs.length,t:'média '+brl(tt/cs.length,0)}}))}
  ${card('Consumo de água',fal.length?'m³ por mês. O tom cinza vem do histórico impresso, sem a fatura.':'m³ por mês',graf({desc:'Consumo de água em metros cúbicos',rot:MES,series:[{nome:fal.length?'Com fatura':'Consumo',cor:COR.agua,d:pg},...(fal.length?[{nome:'Só histórico',cor:'var(--axis)',d:so}]:[])],fmt:f0,eixo:v=>fx(v,0),marca:marcaExt(tq,v=>fx(v,0)),mL:34}))}
  ${card('O que chama atenção','',pts(P),'wide')}
  ${card('Fatura a fatura','Clique na situação para marcar como paga ou em aberto.',`<div class="tw"><table><thead><tr><th class="l">Referência</th><th class="l">Situação</th><th>Total</th><th>Vencimento</th><th>m³</th><th>Leitura</th><th>Lida em</th><th>Água</th><th>Esgoto</th><th>Serviços</th><th></th></tr></thead><tbody>${cs.map(c=>{const q=quitada(c);return `<tr><td class="l">${mesTxt(c.ref)}</td><td class="l"><button class="sit ${q?'ok':''}" data-pg="${esc(id(c))}" aria-pressed="${q}" aria-label="${mesTxt(c.ref)}: ${q?'paga':'em aberto'}">${q?'✓ Paga'+(c.pagoEm?' em '+MES[+c.pagoEm.slice(5,7)-1]:''):'Em aberto'}</button></td><td><b>${brl(c.total)}</b></td><td>${dBR(c.venc)}</td><td>${c.m3??'–'}</td><td>${c.lidAtu??'–'}</td><td>${dBR(c.leit)}</td><td>${brl(c.agua)}</td><td>${brl(c.esgoto)}</td><td>${brl(c.serv)}</td>${acoes(c)}</tr>`}).join('')}</tbody><tfoot><tr><td class="l">Ano</td><td></td><td>${brl(tt)}</td><td></td><td>${fx(soma(cs,c=>c.m3),0)}</td><td colspan="6"></td></tr></tfoot></table></div>`,'wide')}</div>` }

/* ---------- consumo por dia: rateia cada conta pelos dias entre as leituras ---------- */
const DIA=864e5, nD=s=>Math.round(Date.parse(s+'T00:00:00Z')/DIA), sD=n=>new Date(n*DIA).toISOString().slice(0,10), dm=n=>dBR(sD(n)).slice(0,5);
const PORDIA={energia:{nome:'Energia',de:c=>c.med??c.fat,un:'kWh',d:0,dia:v=>fx(v,1)+'\u00a0kWh',nota:'Pelo consumo medido no relógio, não pelo mínimo cobrado.'},
  condominio:{nome:'Água quente',cor:'var(--c3)',de:c=>c.m3,un:'m³',d:2,dia:v=>fx(v*1000,0)+'\u00a0L',nota:'O boleto não traz a data da leitura: vale o mês de exercício onde ela não foi digitada.'},
  gas:{nome:'Gás',cor:'var(--c4)',de:c=>c.kg,un:'kg',d:3,dia:v=>fx(v,3)+'\u00a0kg'},
  agua:{nome:'Água dos pais',de:c=>c.m3,un:'m³',d:0,dia:v=>fx(v*1000,0)+'\u00a0L'}};
/* Período de cada conta: do dia seguinte à leitura anterior até a leitura atual. Sem data impressa, tenta pela conta
   vizinha (a leitura dela mais ou menos os dias); sem isso, usa o mês de exercício. Com data digitada e sem a leitura
   anterior, o começo é estimado em um mês antes. */
function periodos(t){
  const de=PORDIA[t].de, l=contas.filter(c=>c.tipo===t&&de(c)!=null).sort((a,b)=>a.ref<b.ref?-1:1).map(c=>({c,q:de(c),dias:c.dias||null,fim:/^\d{4}-\d\d-\d\d$/.test(c.leit||'')?nD(c.leit):null,calc:false}));
  const mes=r=>+r.slice(0,4)*12+ +r.slice(5,7), viz=(a,b)=>a&&b&&mes(b.c.ref)-mes(a.c.ref)===1;
  l.forEach((p,i)=>{const a=l[i-1]; if(p.fim==null&&p.dias&&viz(a,p)&&a.fim!=null){p.fim=a.fim+p.dias;p.calc=true}});
  for(let i=l.length-2;i>=0;i--){const p=l[i],b=l[i+1]; if(p.fim==null&&viz(p,b)&&b.fim!=null&&b.dias){p.fim=b.fim-b.dias;p.calc=true}}
  l.forEach((p,i)=>{const a=l[i-1]; let est=false; if(p.fim!=null&&!p.dias){ if(viz(a,p)&&a.lida&&p.fim>a.fim)p.dias=p.fim-a.fim; else{const x=new Date(p.fim*DIA),u=new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth(),0)); u.setUTCDate(Math.min(x.getUTCDate(),u.getUTCDate())); p.dias=p.fim-Math.round(u/DIA); est=true} }
    if(p.fim!=null&&p.dias>0){p.lida=true;p.ini=p.fim-p.dias+1;p.base=p.calc?'leitura (calculada)':est?'leitura (início estimado)':'leitura'}
    else{const [y,m]=p.c.ref.split('-').map(Number); p.ini=Math.round(Date.UTC(y,m-1,1)/DIA);p.fim=Math.round(Date.UTC(y,m,0)/DIA);p.dias=p.fim-p.ini+1;p.base='mês de exercício'}
    p.v=p.q/p.dias});
  return l }
function pintarDia(el,o){
  const W=Math.max(el.clientWidth,260),H=210,mL=o.mL,mR=8,mT=20,mB=26,a0=nD(ano+'-01-01'),n=nD((+ano+1)+'-01-01')-a0,hi=Math.max(...o.ps.map(p=>p.v))*o.esc||1,st=passo(hi/4),T=Math.ceil(hi/st-1e-9)*st;
  const X=d=>mL+(d-a0)/n*(W-mL-mR),Y=v=>mT+(T-v)/T*(H-mT-mB); let s='';
  for(let v=0;v<=T+1e-9;v+=st)s+=`<line x1="${mL}" x2="${W-mR}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--${v?'line':'axis'})"/><text x="${mL-8}" y="${Y(v)+4}" text-anchor="end">${v.toLocaleString('pt-BR',{maximumFractionDigits:2})}</text>`;
  o.ps.forEach((p,i)=>{const x=X(Math.max(p.ini,a0)),w=Math.max(1,X(Math.min(p.fim+1,a0+n))-x-2),y=Y(p.v*o.esc); s+=`<rect x="${x}" y="${y}" width="${w}" height="${Math.max(0,Y(0)-y)}" rx="${Math.min(3,w/2)}" fill="${o.cor}"/><rect class="hit" data-i="${i}" x="${x-1}" y="${mT}" width="${w+2}" height="${H-mT-mB}" tabindex="0" role="img" aria-label="${dBR(sD(p.ini))} a ${dBR(sD(p.fim))}: ${o.dia(p.v)} por dia"/>`});
  MES.forEach((m,i)=>{const c=nD(`${ano}-${String(i+1).padStart(2,'0')}-15`); s+=`<text x="${X(c)}" y="${H-6}" text-anchor="middle">${(W-mL-mR)/12<30?m[0].toUpperCase():m}</text>`});
  s+=`<line x1="${mL}" x2="${W-mR}" y1="${Y(o.med*o.esc)}" y2="${Y(o.med*o.esc)}" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${W-mR}" y="12" text-anchor="end"><tspan style="letter-spacing:1px">- - -</tspan> média ${o.dia(o.med)}</text>`;
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" height="${H}" role="group" aria-label="${esc(o.desc)}">${s}</svg>`;
  const tira=()=>el.querySelector('.tip')?.remove(), mostra=e=>{const i=e.target.dataset.i; if(i==null)return; tira(); const p=o.ps[i],d=document.createElement('div'); d.className='tip';
    d.innerHTML=`<b>${dBR(sD(p.ini))} a ${dBR(sD(p.fim))}</b><div><span>Por dia</span><b>${o.dia(p.v)}</b></div><div><span>Total</span><b>${fx(p.q,o.d)} ${o.un}</b></div><div><span>Dias</span><b>${p.dias}</b></div><div class="mut">Pela ${p.base.replace(/^mês/,'conta do mês')}</div>`;
    el.append(d); const x=+e.target.getAttribute('x')*el.clientWidth/W; d.style.left=Math.max(0,Math.min(x,el.clientWidth-d.offsetWidth))+'px'; d.style.top='16px'};
  el.onpointerover=mostra; el.onfocusin=mostra; el.onpointerleave=tira; el.onfocusout=tira }
/* data da leitura digitada na própria tabela */
/* cartões que recolhem pela seta; o aparelho lembra quais ficaram fechados */
let fechados=new Set(); try{fechados=new Set(JSON.parse(localStorage.getItem('casa-app-recolhidos'))||[])}catch{}
const cardR=(k,t,r,n,c)=>`<details class="card wide rec" data-rec="${k}" ${fechados.has(k)?'':'open'}><summary><h2>${t}</h2><span class="mut sm">${r}</span></summary>${n?`<p class="mut sm">${n}</p>`:''}${c}</details>`;
$('#main').addEventListener('toggle',e=>{const k=e.target.dataset?.rec; if(!k||!e.target.isConnected)return; e.target.open?fechados.delete(k):fechados.add(k); try{localStorage.setItem('casa-app-recolhidos',JSON.stringify([...fechados]))}catch{}},true);
const abertasDia=new Set(); let tLeit;
function gravarLeit(el){ clearTimeout(tLeit); const k=el.dataset.leit,v=el.value,c0=contas.find(c=>id(c)===k); if(!c0||(c0.leit||'')===v||(!v&&el.validity?.badInput))return;
  if(v){ const n=nD(v),[y,m]=c0.ref.split('-').map(Number),irmas=contas.filter(c=>c.tipo===c0.tipo&&c!==c0&&c.leit), nega=t=>{avisar(t);el.value=c0.leit||''};
    if(n<Date.UTC(y,m-1,1)/DIA-45||n>Date.UTC(y,m,0)/DIA+45)return nega(`${dBR(v)} fica longe demais de ${mesTxt(c0.ref)}. Confira a data.`);
    const er=irmas.find(c=>c.ref<c0.ref?nD(c.leit)>=n:nD(c.leit)<=n); if(er)return nega(`A leitura de ${mesTxt(er.ref)} foi em ${dBR(er.leit)}. Esta precisa ser ${er.ref<c0.ref?'depois':'antes'}.`) }
  const c=structuredClone(c0),foco=document.activeElement===el; if(v)c.leit=v; else delete c.leit; porConta(c); gravarMem(); avisar(v?`Leitura de ${mesTxt(c.ref)}: ${dBR(v)}.`:`Data de ${mesTxt(c.ref)} apagada.`);
  if(foco)[...document.querySelectorAll('[data-leit]')].find(x=>x.dataset.leit===k)?.focus({preventScroll:true}) }
$('#main').addEventListener('change',e=>{if(e.target.dataset.leit){clearTimeout(tLeit);const el=e.target;tLeit=setTimeout(()=>el.isConnected&&gravarLeit(el),1200)}});
$('#main').addEventListener('focusout',e=>{if(e.target.dataset.leit&&e.target.isConnected){const el=e.target,vai=e.relatedTarget?.dataset?.leit;setTimeout(()=>{if(!el.isConnected)return;gravarLeit(el);if(vai)[...document.querySelectorAll('[data-leit]')].find(x=>x.dataset.leit===vai)?.focus({preventScroll:true})})}});
$('#main').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.leit)gravarLeit(e.target)});
$('#main').addEventListener('toggle',e=>{const t=e.target.dataset?.dia;if(t)e.target.open?abertasDia.add(t):abertasDia.delete(t)},true);
function vDia(){
  const a0=nD(ano+'-01-01'),a1=nD(ano+'-12-31'), T=Object.entries(PORDIA).map(([t,o])=>{const ps=periodos(t).filter(p=>p.fim>=a0&&p.ini<=a1); if(!ps.length)return null;
    const dias=new Map(); ps.forEach(p=>{for(let d=Math.max(p.ini,a0);d<=Math.min(p.fim,a1);d++)dias.set(d,p.v)});
    const mes=MES.map(()=>({q:0,n:0})); dias.forEach((v,d)=>{const m=mes[new Date(d*DIA).getUTCMonth()]; m.q+=v; m.n++}); let s=0; dias.forEach(v=>s+=v);
    return {t,...o,cor:o.cor||COR[t],ps,mes,med:s/dias.size}}).filter(Boolean);
  if(!T.length)return vazio('consumo');
  const dm1=MES.map((_,i)=>new Date(Date.UTC(+ano,i+1,0)).getUTCDate());
  return `<div class="grid"><div class="card wide kpis">${T.map(o=>kpi(o.nome,o.dia(o.med),'por dia, na média de '+ano)).join('')}</div>
  ${T.map(o=>{const mx=o.ps.reduce((m,p)=>p.v>m.v?p:m),mn=o.ps.reduce((m,p)=>p.v<m.v?p:m),esc1=o.un==='m³'?1000:1;
    return card(o.nome+' por dia',`${o.un==='m³'?'Litros':o.un} por dia. Cada barra vai de uma leitura à outra.${o.nota?' '+o.nota:''}`,
    graf({dias:true,ps:o.ps,cor:o.cor,esc:esc1,dia:o.dia,un:o.un,d:o.d,med:o.med,mL:o.t==='gas'?40:36,desc:o.nome+' por dia ao longo do ano',series:[]})
    +(o.ps.length>1?`<p class="sm" style="margin-top:8px">Maior: <b>${o.dia(mx.v)}</b> por dia, de ${dm(mx.ini)} a ${dm(mx.fim)}. Menor: <b>${o.dia(mn.v)}</b>, de ${dm(mn.ini)} a ${dm(mn.fim)}.</p>`:'')
    +`<details class="sm" data-dia="${o.t}" ${abertasDia.has(o.t)?'open':''} style="margin-top:8px"><summary class="mut">Ver conta a conta e digitar a data da leitura</summary><div class="tw"><table><thead><tr><th class="l">Referência</th><th class="l">Data da leitura</th><th>De</th><th>Até</th><th>Dias</th><th>${o.un}</th><th>Por dia</th><th class="l">Base</th></tr></thead><tbody>${o.ps.map(p=>`<tr><td class="l">${mesTxt(p.c.ref)}</td><td class="l"><input type="date" class="dt" data-leit="${esc(id(p.c))}" value="${esc(p.c.leit||'')}" aria-label="Data da leitura de ${mesTxt(p.c.ref)}, ${o.nome}"></td><td>${dBR(sD(p.ini))}</td><td>${dBR(sD(p.fim))}</td><td>${p.dias}</td><td>${fx(p.q,o.d)}</td><td><b>${o.dia(p.v)}</b></td><td class="l">${p.base}</td></tr>`).join('')}</tbody></table></div></details>`)}).join('')}
  ${card('Consumo rateado em cada mês','O consumo de cada dia somado do dia 1º ao último dia do mês. Assim os meses ficam comparáveis, seja qual for o dia da leitura.',`<div class="tw"><table><thead><tr><th class="l">Mês</th>${T.map(o=>`<th>${o.nome} (${o.un})</th>`).join('')}</tr></thead><tbody>${MES.map((m,i)=>T.some(o=>o.mes[i].n)?`<tr><td class="l">${m}/${ano}</td>${T.map(o=>{const x=o.mes[i];return `<td>${x.n?fx(x.q,o.t==='gas'?2:o.t==='energia'?0:1)+(x.n<dm1[i]?` <span class="flag">${x.n} de ${dm1[i]} dias</span>`:''):'–'}</td>`}).join('')}</tr>`:'').join('')}</tbody></table></div>`,'wide')}</div>` }

/* ---------- medicamentos: ficam só no aparelho e no backup ---------- */
const AVISO_DIAS=10, meds=()=>mem.meds??=[], chMed=m=>[m.nome,m.dose||'',m.para||''].join('|').trim().toLowerCase(), hojeN=()=>{const d=new Date();return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DIA)};
/* Lê quantidade como a pessoa escreve: 1, 1/4, ½, 1,5, "2 comprimidos", "3x ao dia", "1 a cada 8 horas". O que não entende volta NaN, nunca um palpite. */
const FR={'½':'1/2','¼':'1/4','¾':'3/4','⅓':'1/3','⅔':'2/3'}, POREXT={um:'1',uma:'1',dois:'2',duas:'2','três':'3',tres:'3',quatro:'4',meio:'1/2',meia:'1/2'};
const frac=s=>{s=String(s??'').toLowerCase().replace(/[½¼¾⅓⅔]/g,c=>' '+FR[c]).replace(/[⁄∕]/g,'/').replace(/\s+/g,' ').trim(); if(!s)return null;
  s=s.replace(/^(\S+)(?=\s|$)/,p=>POREXT[p]||p); const m=s.match(/^(?:(\d+) (?:e )?)?(\d+) ?\/ ?(\d+)|^\d+(?:[.,]\d+)?/); if(!m)return NaN; let r=s.slice(m[0].length).trim();
  const v=m[3]?(+m[1]||0)+m[2]/m[3]:+m[0].replace(',','.'), h=r.match(/(?:^| )(?:a cada|de) (\d+)(?: em \1)? ?(?:h|hs|horas?)\.?$/); let k=1; if(h){k=24/h[1]; if(!Number.isInteger(k))return NaN; r=r.slice(0,h.index).trim()}
  r=r.replace(/^(x|vez(es)?)(?= |$)/,'').trim().replace(/^(de )?(comprimidos?|comp|cps?|cprs?|c[áa]ps(ulas?)?|dr[áa]geas?|unidades?|un|gotas?|doses?)\.?(?= |$)/,'').trim().replace(/^(por|ao|\/) ?dia$|^di[áa]rios?$|^di[áa]rias?$/,'');
  return r||!isFinite(v)?NaN:v*k};
const qtd=v=>({.25:'1/4',.333:'1/3',.5:'1/2',.667:'2/3',.75:'3/4'})[arred(v,3)]||v.toLocaleString('pt-BR',{maximumFractionDigits:2});
const resta=m=>m.est==null?null:Math.max(0,m.est-(m.dia||0)*Math.max(0,hojeN()-nD(m.estEm))), sobra=m=>m.est==null||!m.dia?null:Math.floor(resta(m)/m.dia+1e-9);
/* mudar a dose vale de hoje em diante: antes, acerta o estoque até hoje */
const mudaDia=(m,v)=>{if(m.est!=null){m.est=resta(m);m.estEm=sD(hojeN())} m.dia=v}, DOSES=[.25,.5,1,2,3];
const zerado=m=>resta(m)===0||sobra(m)===0, acaba=m=>{const d=sobra(m);return zerado(m)||d!=null&&d<=AVISO_DIAS},
/* para comprar: primeiro os zerados, depois os que acabam antes, por fim os só marcados */
  ordemC=m=>zerado(m)?-1:sobra(m)??1e9, listaCompra=()=>meds().filter(m=>m.compra||acaba(m)).sort((a,b)=>ordemC(a)-ordemC(b)||a.nome.localeCompare(b.nome,'pt')), precoM=m=>m.precos?.length?r2(m.precos.reduce((s,p)=>s+p.v,0)/m.precos.length):m.preco||null, custo=m=>precoM(m)&&m.cx&&m.dia?precoM(m)/m.cx*m.dia*30:null, pesq=m=>m.precos?.length?m.precos.map(p=>p.d).sort().at(-1):null, nomeM=m=>m.nome+(m.dose?' '+m.dose:'');
const VELHO=60, velha=m=>pesq(m)&&hojeN()-nD(pesq(m))>VELHO;
/* guarda a média do dia no histórico, para ver a variação entre uma pesquisa e outra */
const guardaMedia=m=>{const d=sD(hojeN()); m.medias=(m.medias||[]).filter(x=>x.d!==d); if(m.precos?.length)m.medias.push({d,v:precoM(m)}); if(!m.precos?.length)delete m.precos; if(!m.medias.length)delete m.medias};
/* Horários: "8h e 20h" ou "08:00, 20:00" viram campos de hora; o que não for hora ("após o almoço") passa para a observação. */
function lerHoras(t){ const h=[]; const resto=String(t||'').replace(/\b([01]?\d|2[0-3])(?:[:hH]([0-5]\d)?)(?!\d)/g,(_,a,m)=>{h.push(a.padStart(2,'0')+':'+(m||'00'));return ' '}).replace(/[\s,;]+|\b(e|às|as)\b/g,' ').trim(); return resto?{h,resto:h.length?`Horário: ${t}`:t}:{h:[...new Set(h)].sort(),resto:''} }
const horaI=v=>`<input type="time" data-h value="${esc(v)}" aria-label="Horário">`;
let medEd=null, colando=false, medPr=null;
/* Lista copiada de um aplicativo de notas: "Nome 50 com 30 (observação);", uma por linha. */
function lerLista(t){ const o=[]; for(let l of t.split(/\n|;/)){ l=l.replace(/^[\s\-–•*☐☑✓✔□]*(\[[ xX]?\])?\s*/,'').replace(/[<>]/g,'').trim(); if(!l||/:$/.test(l))continue;
    let q=l.match(/^com\s+(\d+)/i); if(q&&o.length&&!o.at(-1).cx){o.at(-1).cx=+q[1];continue}
    const m={},ob=[]; l=l.replace(/\(([^)]*)\)/g,(_,x)=>{ob.push(x.trim());return ' '}); q=l.match(/^(\d{1,2})\s+(?=[A-Za-zÀ-ú])/); if(q){ob.push(`Na lista estava "${q[1]}" antes do nome`);l=l.slice(q[0].length)}
    q=l.match(/\s+com\s+(\d+)\b.*$/i); if(q){m.cx=+q[1];l=l.slice(0,q.index)} l=l.replace(/\s+/g,' ').trim();
    q=l.match(/^(.*?[^\d\s].*?)\s+(\d+(?:[.,]\d+)?\s*(?:mg|mcg|g|ml|ui|%)?(?:\s+[A-Z]{2,3})?)$/i); if(q){m.nome=q[1];m.dose=q[2]}else m.nome=l; if(ob.length)m.obs=ob.join('. '); if(m.nome)o.push(m) } return o }
function vMeds(){
  const l=meds().map((m,i)=>[m,i]), cp=listaCompra().map(m=>[m]), nz=cp.filter(([m])=>zerado(m)).length, ct=l.filter(([m])=>custo(m)!=null), ord=l.slice().sort(([a],[b])=>ordemC(a)-ordemC(b)||a.nome.localeCompare(b.nome,'pt'));
  const f=(k,t,v,x='')=>`<label>${t}<input data-m="${k}" value="${esc(v??'')}" ${x}></label>`, hs=lerHoras(medEd>=0?meds()[medEd]?.hora:''), e=medEd==null?null:medEd<0?{}:meds()[medEd], num2=v=>v==null?'':String(v).replace('.',',');
  const form=e?`<div class="card wide" id="f-med"><h2>${medEd<0?'Novo medicamento':'Editar '+esc(nomeM(e))}</h2><div class="form">${f('nome','Nome',e.nome)}${f('dose','Dosagem da caixa',e.dose,'placeholder="ex.: 50 mg"')}${f('cx','Unidades por caixa',num2(e.cx),campoQ(0,'data-f'))}${f('dia','Quantas toma por dia',e.dia==null?'':qtd(e.dia).replace(/\./g,''),campoQ(2,'data-f placeholder="ex.: 1, 1/2 ou 3"'))}${f('est','Quantas tenho hoje',e.est==null?'':num2(r2(resta(e))),campoQ(2,'data-f'))}${e.precos?.length?'':f('preco','Preço da caixa (R$)',e.preco==null?'':fx(e.preco),campoQ(2))}${f('para','Para quem',e.para,'list="quem" autocomplete="off"')}${f('obs','Observação',[e.obs,hs.resto].filter(Boolean).join('. '))}<div class="hrs" role="group" aria-label="Horários"><span>Horários</span><div>${(hs.h.length?hs.h:['']).map(horaI).join('')}<button data-mh>+ Horário</button></div></div></div><datalist id="quem">${[...new Set(meds().map(m=>m.para).filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join('')}</datalist><p id="err-med" class="av" role="alert" hidden></p><div class="acts" style="margin-top:12px"><button class="pri" data-ms>Gravar</button><button data-mc>Cancelar</button></div></div>`:'';
  const cola=colando?`<div class="card wide"><h2>Colar lista</h2><p class="mut sm">Uma por linha, como "Nome 50 com 30". Os que já existem são pulados.</p><textarea id="t-lista" rows="8" aria-label="Lista de medicamentos"></textarea><div class="acts" style="margin-top:10px"><button class="pri" data-ml>Incluir</button><button data-mc>Cancelar</button></div></div>`:'';
  const pr=medPr==null?null:meds()[medPr], q=pr&&encodeURIComponent(nomeM(pr)+(pr.cx?` ${qtd(pr.cx)} comprimidos`:'')), an=pr?.medias?.length>1?pr.medias.at(-2):null;
  const precos=pr?`<div class="card wide" id="f-pr"><h2>Preços de ${esc(nomeM(pr))}${pr.cx?`, caixa com ${qtd(pr.cx)}`:''}</h2><p class="mut sm">Pesquise, volte aqui e anote o preço de cada farmácia, sempre da mesma caixa. Ao abrir a pesquisa, o nome do medicamento vai para o site escolhido.</p>
  <div class="acts" style="margin-top:10px"><a class="btn" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q=pre%C3%A7o+farm%C3%A1cia+${q}">Google</a><a class="btn" target="_blank" rel="noopener noreferrer" href="https://consultaremedios.com.br/b/${encodeURIComponent(pr.nome)}">Consulta Remédios</a><a class="btn" target="_blank" rel="noopener noreferrer" href="https://www.cliquefarma.com.br/preco/${encodeURIComponent(nomeM(pr).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-'))}">CliqueFarma</a></div>
  <div class="form"><label>Farmácia<input data-m="farm" list="farms" autocomplete="off"></label><label>Preço da caixa (R$)<input data-m="val" ${campoQ(2)}></label><label>Data da pesquisa<input data-m="dpr" type="date" min="2026-01-01" max="${sD(hojeN())}" value="${sD(hojeN())}"></label></div><p id="err-med" class="av" role="alert" hidden></p><datalist id="farms">${[...new Set(['Drogasil','Droga Raia','Panvel','Nissei','Pague Menos','São João','Ultrafarma',...meds().flatMap(m=>(m.precos||[]).map(p=>p.f))])].map(x=>`<option value="${esc(x)}">`).join('')}</datalist><div class="acts" style="margin-top:12px"><button class="pri" data-pa>Anotar preço</button><button data-mc>Fechar</button></div>
  ${pr.precos?.length?`<div class="tw"><table><thead><tr><th class="l">Farmácia</th><th>Preço</th><th>Anotado em</th><th></th></tr></thead><tbody>${pr.precos.map((p,k)=>[p,k]).sort((a,b)=>a[0].v-b[0].v).map(([p,k])=>`<tr><td class="l">${esc(p.f)}</td><td>${brl(p.v)}</td><td>${dBR(p.d)}</td><td><button class="lnk" data-px="${k}" aria-label="Tirar ${esc(p.f)}">Tirar</button></td></tr>`).join('')}</tbody><tfoot><tr><td class="l">Média</td><td>${brl(precoM(pr))}</td><td></td><td></td></tr></tfoot></table></div>${an?`<p class="mut sm">Média anterior, em ${dBR(an.d)}: ${brl(an.v)} (${pct(precoM(pr)/an.v-1)}).</p>`:''}`:''}</div>`:'';
  const item=([m,i])=>{const d=sobra(m),r=resta(m); const st=d!=null?`<span class="${d<=AVISO_DIAS?'flag':'okl'}">${d?`dá até ${dBR(sD(hojeN()+d-1))} (${qt(d,'dia')})`:'zerado'}</span>`:r===0?'<span class="flag zer">zerado</span>':r!=null?`<span class="mut">tem ${qtd(r)}; informe quantas por dia</span>`:'<span class="mut">sem estoque informado</span>';
    return `<li id="med-${i}"><div class="mt"><b>${esc(m.nome)}</b>${m.dose?` <span>${esc(m.dose)}</span>`:''}${m.para?` <span class="mut sm">· ${esc(m.para)}</span>`:''}</div><p class="mut sm">${[m.cx?`caixa com ${qtd(m.cx)}`:'',m.dia?`${qtd(m.dia)} por dia`:'',m.hora?esc(m.hora):'',d!=null?`tem ${qtd(r2(r))}`:'',custo(m)!=null?brl(custo(m))+' por mês':''].filter(Boolean).join(' · ')}</p>${m.precos?.length?(b=>`<p class="mut sm">Média ${brl(precoM(m))} em ${qt(m.precos.length,'preço')}, de ${dBR(pesq(m))}. Menor: ${brl(b.v)}, ${esc(b.f)}.${velha(m)?' <span class="flag">pesquisa antiga</span>':''}</p>`)(m.precos.reduce((a,b)=>b.v<a.v?b:a)):m.preco?`<p class="mut sm">Caixa: ${brl(m.preco)}</p>`:''}${m.obs?`<p class="mut sm">${esc(m.obs)}</p>`:''}<p class="sm">${st}</p>
    <p class="sm" style="margin-top:8px"><span class="${m.dia?'mut':'flag'}">${m.dia?'Por dia':'Quantas por dia?'}</span></p><div class="doses" role="group" aria-label="Quantas por dia de ${esc(nomeM(m))}">${DOSES.map(v=>`<button data-md="${i}" data-v="${v}" aria-pressed="${m.dia===v}">${qtd(v)}</button>`).join('')}<button data-mo="${i}" aria-pressed="${!!m.dia&&!DOSES.includes(m.dia)}">${m.dia&&!DOSES.includes(m.dia)?qtd(m.dia):'Outra'}</button></div>
    <div class="acts"><button class="sit ${m.compra?'':'ok'}" data-mq="${i}" aria-pressed="${!!m.compra}">${m.compra?'✓ Na lista de compras':'Pôr na lista de compras'}</button><button class="lnk" data-mp2="${i}">Preços</button><button class="lnk" data-mb="${i}">Comprei uma caixa</button><button class="lnk" data-me="${i}">Editar</button><button class="lnk" data-mx="${i}">Excluir</button></div></li>`};
  const pc=cp.filter(([m])=>precoM(m)), tm=ct.length?r2(ct.reduce((s,[m])=>s+custo(m),0)):null, semD=l.filter(([m])=>precoM(m)&&!m.dia), semP=l.filter(([m])=>!precoM(m));
  const orc=l.some(([m])=>precoM(m))?cardR('orc','Orçamento',tm?`${brl(tm)} por mês`:'','Média da caixa dividida pelas unidades, vezes a quantidade por dia, em 30 dias. Não entra no custo da casa.',`<div class="tw"><table><thead><tr><th class="l">Medicamento</th><th>Média da caixa</th><th>Por unidade</th><th>Por dia</th><th>Caixas por mês</th><th>Por mês</th><th>Por ano</th></tr></thead><tbody>${l.filter(([m])=>precoM(m)).sort(([a],[b])=>(custo(b)||0)-(custo(a)||0)||a.nome.localeCompare(b.nome,'pt')).map(([m])=>`<tr><td class="l">${esc(nomeM(m))}</td><td>${brl(precoM(m))}</td><td>${m.cx?brl(precoM(m)/m.cx):'–'}</td><td>${m.dia?qtd(m.dia):'<span class="flag">falta</span>'}</td><td>${m.dia&&m.cx?fx(m.dia*30/m.cx,1):'–'}</td><td><b>${brl(custo(m))}</b></td><td>${custo(m)!=null?brl(custo(m)*365/30):'–'}</td></tr>`).join('')}</tbody><tfoot><tr><td class="l">Total</td><td></td><td></td><td></td><td></td><td>${brl(tm)}</td><td>${tm?brl(tm*365/30):'–'}</td></tr></tfoot></table></div>${semD.length?`<p class="sm" style="margin-top:8px"><b>Fora do total por falta de "quantas por dia":</b> ${esc(lista(semD.map(([m])=>nomeM(m))))}. Toque na quantidade em cada um, na lista abaixo.</p>`:''}${semP.length?`<p class="sm" style="margin-top:8px"><b>Sem preço:</b> ${esc(lista(semP.map(([m])=>nomeM(m))))}.</p>`:''}`):'';
  return `<div class="grid"><div class="card wide"><div class="acts"><button class="pri" data-mn>Incluir medicamento</button><button data-mp>Colar lista</button></div></div>${form}${precos}${cola}
  ${l.length?`<div class="card wide kpis">${kpi('Medicamentos',l.length,'na lista')}${kpi('Acabando',l.filter(([m])=>acaba(m)).length||'Nenhum',`em até ${AVISO_DIAS} dias`)}${kpi('Para comprar',cp.length||'Nada',pc.length?`${brl(soma(pc,([m])=>precoM(m)))}${pc.length<cp.length?` em ${pc.length} com preço`:''}`:'')}${kpi('Orçamento por mês',tm?brl(tm):'–',tm?`${ct.length} de ${l.length} com preço e dose`:'informe quantas por dia')}</div>
  ${cp.length?cardR('compra','Para comprar',`${qt(cp.length,'item').replace('items','itens')}${nz?`, ${qt(nz,'zerado')}`:''}`,'Primeiro os zerados, depois os que acabam em até '+AVISO_DIAS+' dias e os marcados',`<ul class="pts">${cp.map(([m])=>`<li><b>${esc(nomeM(m))}</b>${m.cx?` com ${qtd(m.cx)}`:''}${zerado(m)?' <span class="flag zer">zerado</span>':acaba(m)?` <span class="flag">acaba em ${qt(sobra(m),'dia')}</span>`:''}</li>`).join('')}</ul><div class="acts" style="margin-top:14px"><button data-mk>Copiar lista</button></div>`):''}
  ${orc}
  ${cardR('meds','Meus medicamentos',qt(l.length,'medicamento'),'O estoque baixa sozinho a cada dia, pela quantidade informada. O aplicativo não toca alarme.',`<ul class="meds">${ord.map(item).join('')}</ul>`)}`:`<div class="card wide"><h2>Nenhum medicamento</h2><p class="mut">Inclua um a um ou cole a lista do aplicativo de notas. Tudo fica só neste aparelho e no teu backup.</p></div>`}</div>` }
/* Toque em outro medicamento redesenha a tela: guarda o que está digitado no formulário aberto e devolve depois. */
function cliqueMed(b){ const d=b.dataset,k='mq' in d||'md' in d||'mb' in d?+(d.mq??d.md??d.mb):null,g=k!=null&&(medEd!=null||medPr!=null)?[...document.querySelectorAll('[data-m]')].map(e=>[e.dataset.m,e.value]):[],lt=colando&&$('#t-lista')?.value,hv=g.length?[...document.querySelectorAll('[data-h]')].map(e=>e.value):[];
  acaoMed(b); g.forEach(([n,v])=>{const e=$(`[data-m=${n}]`);if(e&&!(k===medEd&&(n==='dia'||n==='est')))e.value=v}); if(hv.length&&$('[data-mh]')){document.querySelectorAll('[data-h]').forEach(e=>e.remove());$('[data-mh]').insertAdjacentHTML('beforebegin',hv.map(horaI).join(''))} if(k!=null&&lt&&$('#t-lista'))$('#t-lista').value=lt }
function erroMed(t,c){ const e=$('#err-med'),i=$(`[data-m=${c}]`); document.querySelectorAll('#main [aria-invalid]').forEach(x=>x.removeAttribute('aria-invalid')); e.textContent=t; e.hidden=false; i.closest('label').after(e); i.setAttribute('aria-invalid','true'); i.focus({preventScroll:true}); i.scrollIntoView({block:'center'}) }
function mostraMed(i){ const r=$('[data-rec=meds]'); if(r)r.open=true; $('#med-'+i)?.scrollIntoView({block:'center'}) }
function acaoMed(b){ const d=b.dataset,l=meds(),fim=()=>{medEd=null;medPr=null;colando=false;gravarMem()}, sobe=s=>{desenhar();$(s)?.scrollIntoView({block:'center'});$(s)?.focus({preventScroll:true})};
  if('mn' in d){medEd=-1;medPr=null;colando=false;sobe('[data-m=nome]')} else if('mp' in d){colando=true;medPr=null;medEd=null;sobe('#t-lista')} else if('mc' in d){medEd=null;medPr=null;colando=false;desenhar()}
  else if('me' in d){medEd=+d.me;medPr=null;colando=false;sobe(l[medEd].dia?'[data-m=nome]':'[data-m=dia]')}
  else if('mh' in d){b.insertAdjacentHTML('beforebegin',horaI(''));b.previousElementSibling.focus()}
  else if('mo' in d){medEd=+d.mo;medPr=null;colando=false;sobe('[data-m=dia]')}
  else if('md' in d){const i=+d.md,m=l[i],y=b.getBoundingClientRect().top; mudaDia(m,+d.v); gravarMem(); const n=$(`[data-md="${i}"][data-v="${d.v}"]`); scrollBy(0,n.getBoundingClientRect().top-y); n.focus({preventScroll:true}); avisar(`${nomeM(m)}: ${qtd(m.dia)} por dia.${custo(m)!=null?` ${brl(custo(m))} por mês.`:''}`)}
  else if('mp2' in d){medPr=+d.mp2;medEd=null;colando=false;desenhar();$('#f-pr').scrollIntoView({block:'start'})}
  else if('pa' in d){const m=l[medPr],n=$('[data-m=farm]').value.replace(/[<>]/g,'').trim(),q=valorQ($('[data-m=val]')),v=q.v,dp=$('[data-m=dpr]').value||sD(hojeN()); if(!n)return erroMed('Falta o nome da farmácia.','farm'); if(q.e||!(v>0))return erroMed(`Confira o preço${q.e?`: ${q.e}`:''}. Escreva como 45,90.`,'val'); if(dp>sD(hojeN()))return erroMed('A data da pesquisa não pode ser no futuro.','dpr'); m.precos=(m.precos||[]).filter(p=>p.f.toLowerCase()!==n.toLowerCase()); m.precos.push({f:n,v,d:dp}); guardaMedia(m); gravarMem(); avisar(`${n}: ${brl(v)}. Média: ${brl(precoM(m))}.`); $('[data-m=farm]').focus({preventScroll:true})}
  else if('px' in d){const m=l[medPr];m.precos.splice(+d.px,1);guardaMedia(m);gravarMem()}
  else if('mq' in d){const m=l[+d.mq];m.compra=!m.compra;gravarMem();$(`[data-mq="${d.mq}"]`)?.focus({preventScroll:true})}
  else if('mb' in d){const m=l[+d.mb]; if(!m.cx)return avisar('Informe antes quantas unidades vêm na caixa, em Editar.'); m.est=(resta(m)||0)+m.cx;m.estEm=sD(hojeN());m.compra=false;gravarMem();avisar(`${nomeM(m)}: agora tem ${qtd(r2(m.est))}.`)}
  else if('mx' in d){const m=l[+d.mx]; if(confirm(`Excluir ${nomeM(m)}?`)){l.splice(+d.mx,1);fim()}}
  else if('mk' in d){const t=listaCompra().map(m=>nomeM(m)+(m.cx?` com ${qtd(m.cx)}`:'')).join('\n'); (navigator.clipboard?.writeText(t)??Promise.reject()).then(()=>avisar('Lista copiada.'),()=>avisar('O navegador não deixou copiar.'))}
  else if('ml' in d){const n=lerLista($('#t-lista').value),ja=new Set(l.map(chMed)),v=n.filter(m=>!ja.has(chMed(m))&&ja.add(chMed(m))); if(!n.length)return avisar('Não encontrei medicamentos nesse texto.'); l.push(...v); fim(); avisar(`${qt(v.length,'medicamento')} na lista.${n.length>v.length?` Pulei ${n.length-v.length} que já estavam.`:''}`)}
  else if('ms' in d){const g=k=>$(`[data-m=${k}]`).value.replace(/[<>]/g,'').trim(),a=medEd<0?{}:l[medEd],m={...a};  for(const k of ['nome','dose','para','obs']){const v=g(k);if(v)m[k]=v;else delete m[k]} const hh=[...new Set([...document.querySelectorAll('[data-h]')].map(x=>x.value).filter(Boolean))].sort(); if(hh.length)m.hora=hh.join(', ');else delete m.hora;
    for(const [k,t] of [['cx','unidades por caixa'],['dia','quantas por dia'],['est','quantas tenho']]){const q=valorQ($(`[data-m=${k}]`)),v=q.v; if(q.e||v===0&&k!=='est')return erroMed(k==='dia'?'Não entendi quantas toma por dia. Escreva só a quantidade, como 1, 1/2, 1,5 ou 3. Se toma dia sim, dia não, use 1/2. Os miligramas vão em "Dosagem da caixa".':`Confira "${t}": ${q.e||'não pode ser zero'}.`,k); if(v==null)delete m[k];else m[k]=v}
    const p=m.precos?.length?null:g('preco'); if(p==null);else if(p){m.preco=valorQ($('[data-m=preco]')).v;if(!(m.preco>0))return erroMed('Confira o preço, como 45,90.','preco')}else delete m.preco;
    if(!m.nome)return erroMed('Falta o nome.','nome'); if(l.some((x,i)=>i!==medEd&&chMed(x)===chMed(m)))return erroMed('Esse medicamento, com essa dosagem, já está na lista.','nome'); if(m.est==null)delete m.estEm;else m.estEm=sD(hojeN()); const pos=medEd<0?l.length:medEd; l[pos]=m; fim(); mostraMed(pos); avisar(nomeM(m)+' gravado.')} }

/* ---------- assinaturas, renovações e parcelas: ficam só no aparelho e no backup ---------- */
/* {nome, valor, per (meses entre cobranças), prox (data de uma cobrança), onde, obs, varia, cancel, parc, resta,
   rec (é receita), ate (último dia de uma receita temporária), paga (quem devolve o valor de uma despesa: ela aparece também nas receitas)} */
const subs=()=>mem.subs??=[], chSub=s=>[s.nome,s.onde||''].join('|').trim().toLowerCase(), PER={1:'Mensal',3:'Trimestral',6:'Semestral',12:'Anual'}, CURTO={1:'por mês',3:'por trimestre',6:'por semestre',12:'por ano'}, SUB_AVISO=7;
/* soma meses sem perder o dia: 31/01 vira 28/02 e volta a 31/03 */
const maisMes=(d,n)=>{const [a,m,x]=d.split('-').map(Number),t=a*12+m-1+n,y=Math.floor(t/12),k=t%12; return `${y}-${String(k+1).padStart(2,'0')}-${String(Math.min(x,new Date(Date.UTC(y,k+1,0)).getUTCDate())).padStart(2,'0')}`};
/* próxima cobrança a partir de hoje; nas parcelas, cada data que passa desconta uma */
const sit=s=>{ if(!s.prox)return {d:null,resta:s.resta??null,fim:s.parc&&s.resta===0}; const h=sD(hojeN()); if(s.cancel)return {d:s.prox,fim:s.prox<h}; let k=0; while(maisMes(s.prox,k*s.per)<h)k++; const q=s.parc&&s.resta!=null?Math.max(0,s.resta-k):null; const d=maisMes(s.prox,k*s.per); return {d,resta:q,fim:q===0||!!s.ate&&d>s.ate,k} };
const viva=s=>!s.cancel&&!sit(s).fim, porMes=s=>viva(s)?s.valor/s.per:0;
/* todas as cobranças de um período, em ordem */
function cobrancas(de,ate,q=s=>!s.rec){ const o=[]; subs().forEach((s,i)=>{ if(!viva(s)||!s.prox||!q(s))return; const t=sit(s); for(let k=0;;k++){const d=maisMes(s.prox,(t.k+k)*s.per); if(d>ate||s.ate&&d>s.ate||t.resta!=null&&k>=t.resta)break; if(d>=de)o.push({s,i,d})} }); return o.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:b.s.valor-a.s.valor) }
const quando=d=>(n=>n===0?'hoje':n===1?'amanhã':`em ${n} dias`)(nD(d)-hojeN());
const entra=s=>s.rec||!!s.paga;
let subEd=null, subRec=false;
/* as listas são compridas: na primeira vez começam fechadas, só com o total à vista */
try{if(!localStorage.getItem('casa-app-rec-subs')){['s-men','s-anu','s-par','s-fut','s-can'].forEach(k=>fechados.add(k));localStorage.setItem('casa-app-recolhidos',JSON.stringify([...fechados]));localStorage.setItem('casa-app-rec-subs','1')}}catch{}
function vSubs(){
  const l=subs().map((s,i)=>[s,i]), at=l.filter(([s])=>viva(s)&&!s.rec), re=l.filter(([s])=>viva(s)&&entra(s)), as=at.filter(([s])=>!s.parc), pa=at.filter(([s])=>s.parc), tR=r2(re.reduce((t,[s])=>t+porMes(s),0)), can=l.filter(([s])=>!viva(s)), h=sD(hojeN()), prox=cobrancas(h,sD(hojeN()+30)), ja=prox.filter(c=>nD(c.d)-hojeN()<=SUB_AVISO);
  const tB=as.reduce((t,[s])=>t+porMes(s),0), tA=r2(tB), tP=r2(pa.reduce((t,[s])=>t+porMes(s),0)), e=subEd==null?null:subEd<0?{per:1,rec:subRec}:{...subs()[subEd]}; if(e&&subEd>=0&&e.prox){const t=sit(e);e.prox=t.d;if(t.resta!=null)e.resta=t.resta}
  const f=(k,t,v,x='')=>`<label>${t}<input data-s="${k}" value="${esc(v??'')}" ${x}></label>`;
  const form=e?`<div class="card wide" id="f-sub"><h2>${subEd<0?(e.rec?'Nova receita':'Nova assinatura ou parcela'):'Editar '+esc(e.nome)}</h2><div class="form">${f('nome','Nome',e.nome,'autocomplete="off"')}${f('valor',e.rec?'Valor recebido (R$)':'Valor de cada cobrança (R$)',e.valor==null?'':fx(e.valor),campoQ(2))}<label>${e.rec?'Recebimento':'Cobrança'}<select data-s="per">${[...Object.entries(PER),['p','Parcelas ou empréstimo']].map(([k,t])=>`<option value="${k}" ${(e.parc?'p':String(e.per))===k?'selected':''}>${t}</option>`).join('')}</select></label>${f('prox',e.cancel?'Vale até':e.rec?'Próximo recebimento':'Próxima cobrança',e.prox,`type="date" min="${ANO_INICIAL}-01-01" max="${+h.slice(0,4)+10}-12-31"`)}${e.rec?f('ate','Recebe até (só se for temporária)',e.ate,`type="date" min="${ANO_INICIAL}-01-01" max="${+h.slice(0,4)+30}-12-31"`):''}<label data-sr ${e.parc?'':'hidden'}>Parcelas que faltam<input data-s="resta" value="${e.resta??''}" ${campoQ(0)}></label>${f('onde',e.rec?'De quem':'Onde é cobrada',e.onde,'list="ondes" autocomplete="off" '+(e.rec?'':'placeholder="ex.: Google, cartão"'))}${e.rec?'':f('paga','Outra pessoa devolve o valor? Quem?',e.paga,'autocomplete="off" placeholder="em branco se ninguém"')}${f('obs','Observação',e.obs)}<label>O valor<select data-s="varia"><option value="">Fixo</option><option value="1" ${e.varia?'selected':''}>Varia a cada cobrança</option></select></label></div><datalist id="ondes">${[...new Set(['Apple','Google','Cartão','Débito em conta',...subs().filter(s=>!s.rec).map(s=>s.onde).filter(Boolean)])].map(x=>`<option value="${esc(x)}">`).join('')}</datalist><p id="err-sub" class="av" role="alert" hidden></p><div class="acts" style="margin-top:12px"><button class="pri" data-sg>Gravar</button><button data-sc>Fechar</button></div></div>`:'';
  const item=([s,i])=>{const t=sit(s),n=t.d?nD(t.d)-hojeN():null; return `<li id="sub-${i}"><div class="lin"><b>${esc(s.nome)}</b><b class="val">${s.varia?'cerca de ':''}${brl(s.valor)}</b></div><p class="mut sm">${[s.parc?(t.resta!=null&&viva(s)?`${t.resta===1?'falta':'faltam'} ${qt(t.resta,'parcela')}, ${brl(r2(t.resta*s.valor))}`:s.cancel||t.fim?'':'parcelas que faltam: não informado'):CURTO[s.per]+(s.per>1&&viva(s)?`, dá ${brl(s.valor/s.per)} por mês`:''),s.onde?esc(s.onde):'',s.paga?`${esc(s.paga)} devolve`:'',s.ate?`temporária, até ${dBR(s.ate)}`:''].filter(Boolean).join(' · ')}</p>${s.obs?`<p class="mut sm">${esc(s.obs)}</p>`:''}<p class="sm">${s.cancel?`<span class="mut">${s.rec?'Encerrada':'Cancelada'}${t.d?t.fim?`, valeu até ${dBR(t.d)}`:`, vale até ${dBR(t.d)}`:''}</span>`:t.fim?`<span class="okl">${s.rec?'Encerrada':'Quitada'}</span>`:t.d?`<span class="${n<=SUB_AVISO&&!s.rec?'flag':'mut'}">Próxima data: ${dBR(t.d)} (${quando(t.d)})</span>`:'<span class="flag">sem data</span>'}</p><div class="acts">${s.parc?'':`<button class="lnk" data-sk="${i}">${s.cancel?'Reativar':s.rec?'Não recebo mais':'Já cancelei'}</button>`}<button class="lnk" data-se="${i}">Editar</button><button class="lnk" data-sx="${i}" aria-label="Excluir ${esc(s.nome)}">Excluir</button></div></li>`};
  const itemR=([s,i])=>{ if(s.rec)return item([s,i]); const t=sit(s); return `<li><div class="lin"><b>${esc(s.paga)}: ${esc(s.nome)}</b><b class="val">${brl(s.valor)}</b></div><p class="mut sm">${CURTO[s.per]} · devolve esta despesa, que continua em ${s.parc?'"Parcelas e empréstimos"':'assinaturas'}</p><p class="mut sm">${[t.d?`Próxima data: ${dBR(t.d)}`:'',t.resta!=null?`${t.resta===1?'falta':'faltam'} ${qt(t.resta,'parcela')}`:''].filter(Boolean).join(' · ')}</p><div class="acts"><button class="lnk" data-se="${i}">Editar</button></div></li>`};
  const val=(a,b)=>porMes(b[0])-porMes(a[0])||a[0].nome.localeCompare(b[0].nome,'pt'), dt=(a,b)=>(sit(a[0]).d||'9')<(sit(b[0]).d||'9')?-1:1, ul=x=>`<ul class="meds">${x.map(item).join('')}</ul>`;
  const me=as.filter(([s])=>s.per===1).sort(val), an=as.filter(([s])=>s.per>1).sort(dt), anual=an.some(([s])=>s.per!==12)?'Anuais e outros períodos':'Anuais';
  const m0=h.slice(0,7), fut=Array.from({length:12},(_,k)=>maisMes(m0+'-01',k+1).slice(0,7)), todas=l.length?cobrancas(fut[0]+'-01',fut[11]+'-31',()=>true):[], col=(m,q)=>soma(todas.filter(c=>c.d.slice(0,7)===m&&q(c.s)),c=>c.s.valor), cz=v=>v?brl(v):'–', lin=fut.map(m=>[m,col(m,s=>!s.rec&&!s.parc&&s.per===1),col(m,s=>!s.rec&&!s.parc&&s.per>1),col(m,s=>!s.rec&&s.parc),col(m,entra)]), sem=l.filter(([s])=>viva(s)&&!s.prox);
  return `<div class="grid"><div class="card wide"><div class="acts"><button class="pri" data-sn>Incluir assinatura ou parcela</button><button data-sn="r">Incluir receita</button></div></div>${form}
  ${l.length?`<div class="card wide kpis">${kpi('Assinaturas por mês',brl(tA),'as anuais entram divididas por 12','hero')}${kpi('Por ano',brl(r2(tB*12)),`${qt(as.length,'assinatura')}`)}${kpi('Parcelas por mês',tP?brl(tP):'–',pa.length?'hoje; caem quando terminam':'nenhuma')}${kpi('Despesas por mês',brl(r2(tA+tP)),'assinaturas e parcelas')}${tR?kpi('Receitas por mês',brl(tR),re.some(([s])=>s.ate)?'hoje; caem quando terminam':qt(re.length,'entrada'))+kpi(tR>tA+tP?'Sobra por mês':'Fica por tua conta',brl(Math.abs(r2(tA+tP-tR))),'despesas menos receitas'):''}${kpi(`Próximos ${SUB_AVISO} dias`,ja.length?brl(soma(ja,c=>c.s.valor)):'Nada',ja.length?qt(ja.length,'cobrança'):'a cobrar')}</div>
  ${prox.length?cardR('s-prox','Próximas cobranças',`${brl(soma(prox,c=>c.s.valor))} em 30 dias`,'O aviso aparece aqui ao abrir o aplicativo; ele não toca alarme. Para não renovar, cancele alguns dias antes.',`<div class="tw"><table><thead><tr><th class="l">Data</th><th class="l">Cobrança</th><th>Valor</th></tr></thead><tbody>${prox.map(c=>`<tr><td class="l">${dBR(c.d)}<br><span class="${nD(c.d)-hojeN()<=SUB_AVISO?'flag':'mut sm'}">${quando(c.d)}</span></td><td class="l w" style="min-width:0">${esc(c.s.nome)}${c.s.per===12?' <span class="flag">anual</span>':''}${c.s.onde||c.s.paga?`<br><span class="mut sm">${esc([c.s.onde,c.s.paga?c.s.paga+' devolve':''].filter(Boolean).join(' · '))}</span>`:''}</td><td>${brl(c.s.valor)}</td></tr>`).join('')}</tbody></table></div>`):''}
  ${re.length?cardR('s-rec','Receitas',`${brl(tR)} por mês`,'O que entra, inclusive despesas que outra pessoa devolve.',`<ul class="meds">${re.sort(val).map(itemR).join('')}</ul>`):''}
  ${me.length?cardR('s-men','Mensais',`${brl(r2(me.reduce((t,[s])=>t+porMes(s),0)))} por mês`,'Da mais cara para a mais barata.',ul(me)):''}
  ${an.length?cardR('s-anu',anual,`${brl(r2(an.reduce((t,[s])=>t+porMes(s),0)))} por mês`,'Pela data da próxima renovação.',ul(an)):''}
  ${pa.length?cardR('s-par','Parcelas e empréstimos',`${brl(tP)} por mês`,'A cada data que passa, o aplicativo desconta uma parcela.',ul(pa.sort(val))):''}
  ${at.length||re.length?cardR('s-fut','Mês a mês',`${mesTxt(fut[0])} a ${mesTxt(fut[11])}`,'Quanto sai em cada mês, com as anuais no mês da renovação.',`<div class="tw"><table><thead><tr><th class="l">Mês</th><th>Despesas</th>${tR?'<th>Receitas</th><th>Diferença</th>':''}<th>Mensais</th><th>Anuais e outras</th><th>Parcelas</th></tr></thead><tbody>${lin.map(([m,a,b,c,e])=>`<tr><td class="l">${mesTxt(m)}</td><td><b>${brl(r2(a+b+c))}</b></td>${tR?`<td>${cz(e)}</td><td><b>${brl(r2(a+b+c-e))}</b></td>`:''}<td>${cz(a)}</td><td>${cz(b)}</td><td>${cz(c)}</td></tr>`).join('')}</tbody><tfoot><tr><td class="l">12 meses</td><td>${brl(soma(lin,x=>x[1]+x[2]+x[3]))}</td>${tR?`<td>${cz(soma(lin,x=>x[4]))}</td><td>${brl(soma(lin,x=>x[1]+x[2]+x[3]-x[4]))}</td>`:''}${[1,2,3].map(k=>`<td>${cz(soma(lin,x=>x[k]))}</td>`).join('')}</tr></tfoot></table></div>${sem.length?`<p class="sm" style="margin-top:8px"><b>Fora desta tabela por falta de data:</b> ${esc(lista(sem.map(([s])=>s.nome)))}.</p>`:''}`):''}
  ${can.length?cardR('s-can','Canceladas e quitadas',String(can.length),'Não entram nos totais.',ul(can)):''}
  <p class="mut sm wide">Não entra no custo da casa.</p>`:`<div class="card wide"><h2>Nenhuma assinatura</h2><p class="mut">Inclua as assinaturas, renovações anuais e parcelas para ver o custo por mês e as próximas cobranças. Tudo fica só neste aparelho e no teu backup.</p></div>`}</div>` }
function erroSub(t,c){ const e=$('#err-sub'),i=$(`[data-s=${c}]`); document.querySelectorAll('#f-sub [aria-invalid]').forEach(x=>x.removeAttribute('aria-invalid')); e.textContent=t; e.hidden=false; i.closest('label').after(e); i.setAttribute('aria-invalid','true'); i.focus({preventScroll:true}); i.scrollIntoView({block:'center'}) }
function mostraSub(s){ const i=subs().indexOf(s),e=$('#sub-'+i),r=e?.closest('details'); if(r)r.open=true; e?.scrollIntoView({block:'center'}) }
function acaoSub(b){ const d=b.dataset,l=subs(), abre=i=>{subEd=i;desenhar();$('#f-sub').scrollIntoView({block:'start'});$('[data-s=nome]').focus({preventScroll:true})};
  if('sn' in d){subRec=d.sn==='r';abre(-1)} else if('se' in d)abre(+d.se); else if('sc' in d){subEd=null;desenhar()}
  else if('sk' in d){const s=l[+d.sk],t=sit(s); if(s.cancel){delete s.cancel}else{if(t.d)s.prox=t.d;s.cancel=true} subEd=null; gravarMem(); mostraSub(s); avisar(s.cancel?s.rec?`${s.nome}: fora dos totais.`:`${s.nome}: fora dos totais. Isto só anota aqui; o cancelamento é feito em quem cobra.`:`${s.nome}: de volta aos totais.`)}
  else if('sx' in d){const s=l[+d.sx]; if(confirm(`Excluir ${s.nome} daqui?${s.rec?'':' Isto não cancela a assinatura em quem cobra.'}`)){l.splice(+d.sx,1);subEd=null;gravarMem()}}
  else if('sg' in d){const g=k=>$(`[data-s=${k}]`).value.replace(/[<>]/g,'').trim(),a=subEd<0?{}:l[subEd],s={nome:g('nome')},v=valorQ($('[data-s=valor]')),p=g('per'),q=valorQ($('[data-s=resta]')); if(!s.nome)return erroSub('Falta o nome.','nome'); if(v.e||!(v.v>0))return erroSub(`Confira o valor${v.e?`: ${v.e}`:''}. Escreva como 45,90.`,'valor'); s.valor=v.v; s.per=p==='p'?1:+p;
    if($('[data-s=prox]').validity.badInput)return erroSub('Data incompleta.','prox'); if(g('prox'))s.prox=g('prox'); const at=$('[data-s=ate]'); if(at){if(at.validity.badInput)return erroSub('Data incompleta.','ate'); if(at.value){if(!s.prox)return erroSub('Informe também o próximo recebimento.','prox'); if(at.value<s.prox)return erroSub('A data final fica antes do próximo recebimento.','ate'); s.ate=at.value}} if(p==='p'){s.parc=true; if(q.e)return erroSub(`Confira as parcelas que faltam: ${q.e}.`,'resta'); if(q.v!=null)s.resta=q.v}
    if(a.cancel&&!s.parc)s.cancel=true; if(subEd<0?subRec:a.rec)s.rec=true; else if(g('paga'))s.paga=g('paga'); for(const k of ['onde','obs'])if(g(k))s[k]=g(k); if(g('varia'))s.varia=true; if(l.some((x,i)=>i!==subEd&&chSub(x)===chSub(s)))return erroSub('Já existe uma com esse nome e esse lugar de cobrança.','nome'); l[subEd<0?l.length:subEd]=s; subEd=null; gravarMem(); mostraSub(s); avisar(s.nome+' gravada.')} }
$('#main').addEventListener('change',e=>{if(e.target.dataset?.s==='per')$('[data-sr]').hidden=e.target.value!=='p'});
/* só o que o aplicativo conhece, com os tipos certos */
const limpaSub=s=>{ if(!s||typeof s.nome!=='string'||!s.nome.trim()||!(typeof s.valor==='number'&&s.valor>0&&isFinite(s.valor)))return null; const n={nome:s.nome.trim(),valor:s.valor,per:PER[s.per]?+s.per:1}; if(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s.prox||'')&&s.prox>='2020')n.prox=s.prox; for(const k of ['onde','obs','paga'])if(typeof s[k]==='string'&&s[k])n[k]=s[k]; for(const k of ['varia','cancel','parc','rec'])if(s[k]===true)n[k]=true; if(n.parc){n.per=1; if(Number.isInteger(s.resta)&&s.resta>=0)n.resta=s.resta} if(n.rec){delete n.paga; if(/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s.ate||''))n.ate=s.ate} return n };

/* ---------- navegação ---------- */
const ABAS={casa:['Casa',vCasa],condominio:['Condomínio',vCond],energia:['Energia',vEner],gas:['Gás',vGas],pais:['Pais',vPais],dia:['Por dia',vDia],subs:['Assinaturas',vSubs],meds:['Remédios',vMeds],importar:['Importar',null]};
const SEM_CONTA=new Set(['meds','subs']);
$('nav').innerHTML=Object.entries(ABAS).map(([k,[t]])=>`<button role="tab" data-aba="${k}">${t}</button>`).join('');
function desenhar(){
  const anos=[...new Set(contas.map(c=>mesDe(c).slice(0,4)))].sort(); if(!anos.includes(ano))ano=[...new Set(contas.map(c=>c.ref.slice(0,4)))].sort().at(-1)||anos.at(-1)||String(new Date().getFullYear()); if(!anos.length)anos.push(ano);
  $('#f-ano').innerHTML=anos.map(a=>`<option ${a===ano?'selected':''}>${a}</option>`).join('');
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-selected',b.dataset.aba===aba));
  const im=aba==='importar',ps=aba==='pais'; $('#imp').hidden=!im; $('#imp-p').hidden=!ps; $('#conf').hidden=!im&&!ps; if(ps)$('#imp-p').innerHTML=zonaH('agua',ZP.agua); $('#main').hidden=im; $('#filt').hidden=im||SEM_CONTA.has(aba); $('#f-base').parentElement.hidden=aba==='dia';
  $('#pend').hidden=!(mem.sujo&&(contas.length||mem.meds?.length||mem.subs?.length));
  $('#sub').textContent=(n=>`${contas.length-n} contas da casa${n?` e ${n} dos pais`:''} · versão ${VERSAO}`)(contas.filter(c=>c.tipo==='agua').length);
  filaG=[]; if(im)desZonas(); else{ $('#main').innerHTML=!contas.length&&!ps&&!SEM_CONTA.has(aba)?INICIO:ABAS[aba][1](); pintarTudo() } }
const INICIO=`<div class="card"><h2>Nenhuma conta neste aparelho</h2><p class="mut" style="margin:6px 0 14px">Carregue o arquivo com os teus dados ou importe os PDFs. Tudo fica guardado só aqui, neste aparelho.</p><div class="acts"><button class="pri" data-carregar>Carregar meus dados</button><button data-imp>Importar PDF</button></div></div>`;
const irPara=(a,volta)=>{if(!volta&&a!==aba)history.pushState({a},'');aba=a;desenhar();scrollTo(0,0);const n=$('nav'),b=$('nav [aria-selected=true]');n.scrollLeft=b.offsetLeft-n.offsetLeft-(n.clientWidth-b.offsetWidth)/2};
addEventListener('popstate',e=>irPara(e.state?.a||'casa',true));
$('nav').onclick=e=>{const a=e.target.dataset.aba; if(a)irPara(a)};
$('#b-imp').onclick=()=>irPara('importar');
$('#f-ano').onchange=e=>{ano=e.target.value;desenhar()}; $('#f-base').onchange=e=>{base=e.target.value;desenhar()};
$('#main').onclick=e=>{ const b=e.target.closest('button'); if(!b)return; if(aba==='meds')return cliqueMed(b); if(aba==='subs')return acaoSub(b); const d=b.dataset; if('carregar' in d)return $('#b-carregar').click(); if('imp' in d)return irPara('importar');
  if(d.cat){abertas.has(d.cat)?abertas.delete(d.cat):abertas.add(d.cat);desenhar();[...document.querySelectorAll('[data-cat]')].find(x=>x.dataset.cat===d.cat)?.focus()}
  if(d.ed){const c=contas.find(c=>id(c)===d.ed);novaRev({conta:structuredClone(c),avisos:[],arq:'Editar conta',antigo:d.ed});irPara(c.tipo==='agua'?'pais':'importar')}
  if(d.pg){const c=structuredClone(contas.find(c=>id(c)===d.pg)); c.pago=!quitada(c); if(!c.pago)delete c.pagoEm; porConta(c); gravarMem(); [...document.querySelectorAll('[data-pg]')].find(x=>x.dataset.pg===d.pg)?.focus()}
  if(d.ex){const c=contas.find(c=>id(c)===d.ex);if(confirm(`Excluir ${TIPOS[c.tipo].toLowerCase()} de ${mesTxt(c.ref)}?`)){delete mem.add[d.ex];mem.rem.push(d.ex);gravarMem()}} };

/* ---------- salvar cópia ---------- */
$('#b-salvar').onclick=()=>{ if(!contas.length&&!mem.meds?.length&&!mem.subs?.length)return avisar('Ainda não há nada para guardar.');
  const a=new Date(),p=n=>String(n).padStart(2,'0'); mem.seq=(mem.seq||0)+1;
  const nome=`${p(mem.seq)}_CONTAS_DA_CASA_BACKUP_${p(a.getDate())}${p(a.getMonth()+1)}${a.getFullYear()}_${p(a.getHours())}${p(a.getMinutes())}.json`;
  const l=document.createElement('a'); l.href=URL.createObjectURL(new Blob([JSON.stringify({app:'contas-da-casa',seq:mem.seq,gerado:a.toISOString(),contas,meds:mem.meds||[],subs:mem.subs||[],hist:mem.hist||{},tarifas:mem.tarifas||null})],{type:'application/json'}));
  l.download=nome; l.click(); setTimeout(()=>URL.revokeObjectURL(l.href),60000); mem.sujo=false; gravarMem(false); avisar('Backup gerado: '+nome) };
/* aceita o backup .json e também as versões antigas em .html, que trazem os dados dentro */
async function carregar(f){ try{ let t=await f.text(); if(/^\s*</.test(t))t=new DOMParser().parseFromString(t,'text/html').querySelector('#dados')?.textContent||'';
    const d=JSON.parse(t,(k,v)=>typeof v==='string'?v.replace(/[<>]/g,''):v), l=(Array.isArray(d.contas)?d.contas:[]).filter(c=>c&&TIPOS[c.tipo]&&/^\d{4}-(0[1-9]|1[0-2])$/.test(c.ref)&&typeof c.total==='number'&&(c.tipo!=='outra'||typeof c.nome==='string'));
    const ms=(Array.isArray(d.meds)?d.meds:[]).filter(m=>m&&typeof m.nome==='string'&&m.nome).map(m=>{const n={}; for(const k of ['nome','dose','hora','para','obs'])if(typeof m[k]==='string'&&m[k])n[k]=m[k]; for(const k of ['cx','dia','est','preco'])if(typeof m[k]==='number'&&m[k]>=0)n[k]=m[k]; if(n.est!=null){if(/^\d{4}-\d\d-\d\d$/.test(m.estEm||''))n.estEm=m.estEm;else delete n.est} if(m.compra===true)n.compra=true; const dt=x=>/^\d{4}-\d\d-\d\d$/.test(x?.d||'')&&typeof x.v==='number'&&x.v>0;
      if(Array.isArray(m.precos)){const p=m.precos.filter(x=>dt(x)&&typeof x.f==='string'&&x.f).map(({f,v,d})=>({f,v,d}));if(p.length)n.precos=p} if(Array.isArray(m.medias)){const p=m.medias.filter(dt).map(({v,d})=>({v,d}));if(p.length)n.medias=p} return n});
    const novos=meds().map(m=>({...m})), nDose=m=>(m.dose||'').match(/\d+([.,]\d+)?/g)?.join()||'', bx=t=>(t||'').trim().toLowerCase(), /* a mesma caixa, mesmo que a dosagem tenha sido completada: "50" e "50 mg" */ mesmo=(a,b)=>bx(a.nome)===bx(b.nome)&&(!b.para||bx(a.para)===bx(b.para))&&(nDose(a)===nDose(b)||!nDose(a)&&!novos.some(x=>x!==a&&bx(x.nome)===bx(b.nome))), achou=ms.filter(m=>novos.some(x=>mesmo(x,m))), repM=achou.length;
    const ss=[...new Map((Array.isArray(d.subs)?d.subs:[]).map(limpaSub).filter(Boolean).map(s=>[chSub(s),s])).values()], repS=ss.filter(s=>subs().some(x=>chSub(x)===chSub(s))).length;
    if(!l.length&&!ms.length&&!ss.length)throw 0; const rep=l.filter(c=>contas.some(x=>id(x)===id(c))).length;
    const perg=[rep?`${rep} contas do arquivo já estão no aplicativo e vão ser substituídas.`:'',repM?`${repM} medicamentos já estão no aplicativo e vão ser atualizados. O que o arquivo não traz, como quantidade por dia e estoque, fica como está.`:'',repS?`${qt(repS,'assinatura')} do arquivo já ${repS>1?'estão':'está'} no aplicativo e ${repS>1?'vão ser substituídas':'vai ser substituída'}.`:''].filter(Boolean); if(perg.length&&!confirm(perg.join('\n\n')+'\n\nContinuar?'))return;
    const vazia=!contas.length&&!novos.length&&!subs().length; if(ss.length){const n=new Map(subs().map(s=>[chSub(s),s])); ss.forEach(s=>{const a=n.get(chSub(s)); if(a&&s.parc&&s.resta==null&&a.resta!=null)s.resta=sit({...a,cancel:false}).resta; n.set(chSub(s),s)}); mem.subs=[...n.values()]} subEd=null; ms.forEach(m=>{const v=novos.filter(x=>mesmo(x,m)); if(!v.length)novos.push(m); v.forEach(x=>{if(m.dia!=null&&m.est==null&&x.est!=null)mudaDia(x,m.dia); const h=new Map([...(x.medias||[]),...(m.medias||[])].map(y=>[y.d,y])); const dz=x.dose; Object.assign(x,m); if(dz)x.dose=dz; if(h.size)x.medias=[...h.values()].sort((a,b)=>a.d<b.d?-1:1)})}); mem.meds=novos; medEd=medPr=null; l.forEach(c=>mem.add[id(c)]=c); mem.hist={...mem.hist,...d.hist}; if(Array.isArray(d.tarifas))mem.tarifas=d.tarifas; mem.seq=Math.max(mem.seq||0,+d.seq||+d.versao||0); if(vazia)mem.sujo=false;
    ano=null; aba=l.length?'casa':ms.length?'meds':'subs'; if(gravarMem(!vazia))avisar('Carreguei '+lista([l.length?qt(l.length,'conta'):'',ms.length?qt(ms.length,'medicamento'):'',ss.length?qt(ss.length,'assinatura'):''].filter(Boolean))+'.') }catch(e){ if(e)console.error(e); avisar('Não encontrei contas, medicamentos nem assinaturas nesse arquivo. Escolha o backup .json ou uma versão .html das contas.') } }
$('#b-carregar').onclick=()=>$('#arq-dados').click(); $('#arq-dados').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)carregar(f)};

/* ---------- leitura de PDF ---------- */
async function abre(idz){ const q=await fetch(`lib/${idz}.bin`); if(!q.ok)throw Error('leitor não carregou: '+q.status); return new Uint8Array(await new Response((await q.blob()).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) }
const urlJs=async z=>URL.createObjectURL(new Blob([await abre(z)],{type:'text/javascript'}));
let pPdf,pOcr;
const pdfjs=()=>pPdf??=(async()=>{ globalThis.pdfjsWorker=await import(await urlJs('z-pdfw')); return import(await urlJs('z-pdf')) })().catch(e=>{pPdf=null;throw e});
const ocr=()=>pOcr??=(async()=>{ const s=document.createElement('script'); s.src=await urlJs('z-tess'); await new Promise((r,j)=>{s.onload=r;s.onerror=j;document.head.append(s)});
  return Tesseract.createWorker([{code:'por',data:await abre('z-por')}],1,{workerPath:URL.createObjectURL(new Blob([await abre('z-core'),'\n;self.TesseractCore=self.TesseractCore||TesseractCore;\n',await abre('z-tessw')],{type:'text/javascript'})),workerBlobURL:false,corePath:'embutido.js',cacheMethod:'none',gzip:false,errorHandler:e=>console.error(e)}) })().catch(e=>{pOcr=null;throw e});
async function lerPdf(arq,diz){
  const P=await pdfjs(), t=P.getDocument({data:new Uint8Array(await arq.arrayBuffer()),isEvalSupported:false,verbosity:0});
  t.onPassword=(cb,m)=>{const s=prompt(m===2?'Senha incorreta. Senha do PDF:':`O arquivo ${arq.name} pede senha:`); if(s==null){t.destroy()}else cb(s)};
  const d=await t.promise; let its=[],W=595,usou=false;
  for(let n=1;n<=Math.min(d.numPages,6);n++){ const p=await d.getPage(n),v=p.getViewport({scale:1}); if(n===1)W=v.width; const dy=(n-1)*2000;
    let a=(await p.getTextContent()).items.filter(i=>i.str&&i.str.trim()).map(i=>{const q=P.Util.transform(v.transform,i.transform);return{s:i.str,x0:q[4],x1:q[4]+i.width,y:q[5]+dy}});
    const tx=a.map(i=>i.s).join(''), bons=(tx.match(/[A-Za-zÀ-ú0-9]/g)||[]).length;
    if(bons<60||bons/tx.length<.5){ usou=true; diz(`${arq.name}: página ${n} sem texto, passando o OCR…`);
      const k=Math.min(4.2,3500/v.width),vv=p.getViewport({scale:k}),c=document.createElement('canvas'); c.width=vv.width;c.height=vv.height; await p.render({canvasContext:c.getContext('2d'),viewport:vv}).promise;
      const o=await ocr(); await o.setParameters({tessedit_pageseg_mode:'4',user_defined_dpi:String(Math.round(k*72))});
      const r=(await o.recognize(c,{},{blocks:true,text:false,hocr:false,tsv:false})).data;
      a=(r.words||[]).filter(w=>w.text.trim()&&w.confidence>20).map(w=>({s:w.text.replace(/[|_]/g,'')||' ',x0:w.bbox.x0/k,x1:w.bbox.x1/k,y:((w.baseline.y0+w.baseline.y1)/2)/k+dy})) }
    its=its.concat(a) }
  await d.destroy?.(); const r=Leitor.ler(its,W); if(usou)r.avisos.unshift('Lido por OCR: compare os números com o PDF antes de gravar.'); r.ocr=usou; return r }
/* Pula o que é anterior a ANO_INICIAL, o que já está lançado com o mesmo valor e as vias repetidas. Na pasta entra de tudo, então pula também os PDFs que não são conta. */
const jaTem=c=>contas.some(x=>id(x)===id(c)&&x.total===c.total&&(x.venc||!c.venc)), repetida=c=>revs.some(r=>id(r.conta)===id(c)&&r.conta.total===c.total);
const COMPLETA=['leit','dias','prox','venc','lidAnt','lidAtu'];
function completar(c){ const v=contas.find(x=>id(x)===id(c)),k=COMPLETA.filter(k=>c[k]!=null&&v[k]==null); if(!k.length)return false; const n=structuredClone(v); k.forEach(k=>n[k]=c[k]); porConta(n); return true }
let lendo=false,parar=false; $('#b-parar').onclick=()=>{parar=true;$('#b-parar').disabled=true};
async function receber(fs,zona,pasta){ if(lendo)return avisar('Espere terminar a leitura atual.'); if(fs.length===1&&/\.(json|html)$/i.test(fs[0].name))return carregar(fs[0]); fs=[...fs].filter(f=>/\.pdf$/i.test(f.name)||f.type==='application/pdf'); if(!fs.length)return avisar(pasta?'Não há PDF nessa pasta.':'Nenhum PDF nessa seleção.');
  if(pasta&&fs.length>60&&!confirm(`A pasta tem ${fs.length} PDFs. Ler todos pode demorar. Continuar?`))return;
  lendo=true; parar=false; const pula={ja:0,rep:0,nao:[],ant:[]}; let lidos=0,comp=0; $('#b-parar').hidden=fs.length<2; $('#b-parar').disabled=false; $('#pulados').innerHTML='';
  try{
  irPara(zona==='agua'||aba==='pais'?'pais':'importar'); const diz=t=>$('#prog').textContent=t; let ok=0;
  for(const [i,f] of fs.entries()){ if(parar)break; lidos++; diz(`Lendo ${i+1} de ${fs.length}: ${f.name}`);
    try{ const r=await lerPdf(f,diz); const c=r.conta; if(pasta&&c.tipo==='outra'&&!(r.prova&&c.total>0)){pula.nao.push(f.name);continue}
      if(/^\d{4}-\d\d$/.test(c.ref||'')&&c.ref.slice(0,4)<ANO_INICIAL){pula.ant.push(`${f.name} (${nomeZ(c.tipo)}, ${mesTxt(c.ref)})`);continue}
      if(c.ref&&c.total>0&&(c.tipo!=='outra'||c.nome)){ if(jaTem(c)){pula.ja++;if(completar(c))comp++;continue} if(repetida(c)){pula.rep++;continue} }
      if(zona&&r.conta.tipo!==zona){ if(r.conta.tipo==='outra'){r.conta.tipo=zona;delete r.conta.nome;r.avisos.push(`Não reconheci o modelo desta conta de ${nomeZ(zona)}. Complete os campos que faltam.`)} else r.avisos.push(`Você soltou em ${nomeZ(zona)}, mas o PDF é de ${nomeZ(r.conta.tipo)}. Vai ser gravado em ${nomeZ(r.conta.tipo)}${zona==='agua'?', junto das contas da casa':''}.`) } novaRev({...r,arq:f.name}); ok++ }catch(e){ console.error(e); if(pasta){pula.nao.push(f.name);continue} novaRev({conta:zona?{tipo:zona}:{tipo:'outra',nome:''},avisos:['Não consegui abrir este PDF ('+(e?.message||e)+'). Dá para preencher à mão.'],arq:f.name}) } }
  { const falhou=lidos-ok-pula.ja-pula.rep-pula.ant.length, n=(q,s,p)=>q?`${q} ${q>1?p:s}`:'', x=[n(pula.ja,'já lançada','já lançadas'),n(pula.rep,'via repetida','vias repetidas'),n(pula.ant.length,'anterior a '+ANO_INICIAL,'anteriores a '+ANO_INICIAL),n(pula.nao.length,'PDF que não reconheci como conta','PDFs que não reconheci como conta')].filter(Boolean);
    diz(`${parar?`Leitura parada em ${lidos} de ${fs.length} PDFs`:`${fs.length} ${fs.length>1?'PDFs lidos':'PDF lido'}${pasta?' na pasta':''}`}: ${ok?`${ok} ${pasta?(ok>1?'contas novas':'conta nova'):`${ok>1?'contas':'conta'} para conferir`}. Confira e grave.`:'nenhuma conta nova.'}${!pasta&&falhou?` ${falhou} não ${falhou>1?'abriram':'abriu'}: veja abaixo.`:''}${x.length?` Pulei ${lista(x)}.`:''}${comp?` Completei a data da leitura em ${comp} ${comp>1?'delas':'que já estava lançada'}.`:''}`); if(comp)gravarMem();
    $('#pulados').innerHTML=[['não reconhecidos',pula.nao],['anteriores a '+ANO_INICIAL,pula.ant]].map(([t,l])=>l.length?`<details class="mut sm" style="margin-bottom:12px"><summary>Ver os PDFs ${t}</summary><ul>${l.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></details>`:'').join('') }
  }finally{ lendo=false; $('#b-parar').hidden=true } }
/* pasta: pelo botão, onde o navegador permite, ou arrastada no computador */
const TEM_PASTA='webkitdirectory' in document.createElement('input'); $('#b-pasta').hidden=!TEM_PASTA;
$('#b-pasta').onclick=()=>{zonaSel=null;$('#arq-pasta').click()}; $('#arq-pasta').onchange=e=>{const f=[...e.target.files];e.target.value='';if(f.length)receber(f,zonaSel,true)};
async function abrePasta(en){ if(en.isFile)return [await new Promise((r,j)=>en.file(r,j))]; const l=en.createReader(),tudo=[]; for(;;){const p=await new Promise((r,j)=>l.readEntries(r,j)); if(!p.length)break; tudo.push(...p)} const o=[]; for(const x of tudo)o.push(...await abrePasta(x)); return o }
$('#b-arq').onclick=()=>{zonaSel=null;$('#arq').click()}; $('#arq').onchange=e=>{const f=[...e.target.files];e.target.value='';receber(f,zonaSel)};
$('#b-mao').onclick=()=>novaRev({conta:{tipo:'outra',nome:''},avisos:[],arq:'Lançamento à mão'});
const acende=z=>document.querySelectorAll('.drop').forEach(d=>d.classList.toggle('on',d===z)), alvo=e=>e.target.closest?.('.zona')||$('#drop'); addEventListener('dragover',e=>{e.preventDefault();acende(alvo(e))}); addEventListener('dragleave',e=>{if(!e.relatedTarget)acende(null)}); addEventListener('drop',e=>{e.preventDefault();const z=alvo(e).dataset.zona;acende(null);
  const en=[...e.dataTransfer.items].map(i=>i.webkitGetAsEntry?.()).filter(Boolean),fs=[...e.dataTransfer.files];
  if(en.some(x=>x.isDirectory))Promise.all(en.map(abrePasta)).then(l=>receber(l.flat(),z,true)).catch(x=>{console.error(x);avisar('Não consegui abrir essa pasta.')}); else if(fs.length)receber(fs,z)});
/* ---------- tema ---------- */
const mqE=matchMedia('(prefers-color-scheme:dark)'), raiz=document.documentElement, escuro=()=>raiz.dataset.tema?raiz.dataset.tema==='escuro':mqE.matches, rotTema=()=>$('#b-tema').textContent=escuro()?'Tema claro':'Tema escuro';
$('#b-tema').onclick=()=>{raiz.dataset.tema=escuro()?'claro':'escuro';try{localStorage.setItem('contas-tema',raiz.dataset.tema)}catch{}rotTema()}; mqE.onchange=rotTema; rotTema();

/* ---------- conferência ---------- */
/* [chave, rótulo, tipo]: número = casas decimais (padrão 2), 'n' = reais que podem ser negativos, 'd' = calendário, 't' = texto, 'b' = bandeira, 'p' = situação */
const BAND=['Verde','Amarela','Vermelha patamar 1','Vermelha patamar 2','Verde + amarela','Amarela + verde','Amarela + vermelha','Vermelha + amarela'];
const CAMPOS={condominio:[['taxa','Taxa de condomínio (R$)'],['agua','Água quente (R$)'],['fundo','Fundo de reserva (R$)'],['outros','Outros (R$)','n'],['m3','Água quente (m³)'],['lidAnt','Leitura anterior (m³)'],['lidAtu','Leitura atual (m³)'],['leit','Data da leitura','d'],['dias','Dias entre leituras',0]],
 energia:[['fat','Faturado (kWh)',0],['med','Medido (kWh)',0],['leit','Data da leitura','d'],['dias','Dias entre leituras',0],['energia','Energia e uso (R$)'],['bandeira','Bandeira (R$)','n'],['cip','Iluminação pública (R$)'],['itaipu','Bônus de Itaipu (R$, desconto)','n'],['outros','Outros (R$)','n'],['band','Cor da bandeira','b'],['obs','Observação','t']],gas:[['kg','Consumo (kg)',3],['m3','Consumo (m³)',3],['preco','Preço do kg (R$)',3],['leit','Data da leitura','d'],['dias','Dias entre leituras',0],['lidAnt','Leitura anterior (m³)',3],['lidAtu','Leitura atual (m³)',3],['outros','Outros (R$)','n'],['pago','Situação','p'],['obs','Observação','t']],outra:[['obs','Observação','t']],
 agua:[['m3','Consumo (m³)',0],['lidAnt','Leitura anterior (m³)',0],['lidAtu','Leitura atual (m³)',0],['leit','Data da leitura','d'],['dias','Dias entre leituras',0],['prox','Próxima leitura','d'],['agua','Água (R$)'],['esgoto','Esgoto (R$)'],['serv','Serviços (R$)','n'],['dev','Desconto do precatório impresso (R$)'],['pago','Situação','p'],['obs','Observação','t']]};
const ZONAS={condominio:['Condomínio','Boleto da administradora'],energia:['Luz','Fatura da Copel'],gas:['Gás','Conta da Ultragaz']};
const ZP={agua:['Água dos pais','Fatura da Sanepar']}, nomeZ=t=>(ZONAS[t]||ZP[t]||[TIPOS[t]])[0];
function desZonas(){ $('#zonas').innerHTML=Object.entries(ZONAS).map(([t,z])=>zonaH(t,z)).join('') }
function zonaH(t,[n,d]){ const tem=new Set(contas.filter(c=>c.tipo===t&&c.ref.slice(0,4)===ano).map(c=>+c.ref.slice(5))), f=MES.filter((_,i)=>!tem.has(i+1)&&passou(i)), st=i=>tem.has(i+1)?'Lançado':passou(i)?'Falta':'Ainda não chegou';
  return `<div class="drop zona" data-zona="${t}" style="--z:${COR[t]}"><h2>${n}</h2><p class="mut sm">${d}: solte os PDFs aqui</p><button class="pri" data-esc="${t}" aria-label="Escolher PDFs de ${n}">Escolher PDFs</button>${t==='agua'?(TEM_PASTA?'<button class="lnk" data-pasta="agua">Escolher pasta</button>':'')+'<button class="lnk" data-mao="agua">Lançar à mão</button>':''}
  <p class="sm" style="margin-top:14px">${f.length?`${ano}: ${f.length===1?'falta 1 mês':`faltam ${f.length} meses`}`:tem.size===12?`${ano} completo ✓`:`${ano} em dia ✓`}</p><ul class="chips">${MES.map((m,i)=>`<li class="${tem.has(i+1)?'tem':passou(i)?'':'vem'}" title="${st(i)}">${m}<span class="so"> ${st(i).toLowerCase()}</span></li>`).join('')}</ul></div>` }
let zonaSel=null; $('#zonas').onclick=$('#imp-p').onclick=e=>{const t=e.target.dataset.esc; if(t){zonaSel=t;$('#arq').click()} if(e.target.dataset.pasta){zonaSel=e.target.dataset.pasta;$('#arq-pasta').click()} if(e.target.dataset.mao)novaRev({conta:{tipo:'agua'},avisos:[],arq:'Lançamento à mão'})};
let seq=0; function novaRev(r){ r.k=++seq; revs.push(r); desRevs() }
function checar(r){ const c=r.conta,a=[...r.avisos],f=[]; if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(c.ref||''))f.push('referência'); if(!(c.total>0))f.push('total'); if(c.tipo==='outra'&&!c.nome?.trim())f.push('nome da conta'); if(c.tipo==='energia'&&!(c.fat>0))f.push('kWh faturado');
  for(const k in r.bad||{})f.push(`${r.bad[k].t} (${r.bad[k].e})`); if(c.dias!=null&&(c.dias<1||c.dias>99))f.push('dias entre leituras, de 1 a 99');
  if(/^\d{4}-\d\d$/.test(c.ref||'')){const [y,m]=c.ref.split('-').map(Number),i=Date.UTC(y,m-1,1)/DIA,u=Date.UTC(y,m,0)/DIA; if(c.leit&&(nD(c.leit)<i-45||nD(c.leit)>u+45))a.push(`A data da leitura, ${dBR(c.leit)}, fica longe de ${mesTxt(c.ref)}.`); if(c.venc&&(nD(c.venc)<i-31||nD(c.venc)>u+75))a.push(`O vencimento, ${dBR(c.venc)}, fica longe de ${mesTxt(c.ref)}.`)}
  if(c.prox&&c.leit&&c.prox<=c.leit)a.push('A próxima leitura precisa ser depois da data da leitura.');
  const p={condominio:['taxa','agua','fundo','outros'],energia:['energia','bandeira','cip','itaipu','outros'],agua:c.agua!=null||c.esgoto!=null?['agua','esgoto','serv']:null}[c.tipo]; if(p&&c.total){const s=soma(p,k=>c[k]); if(Math.abs(s-c.total)>.02)a.push(`As partes somam ${brl(s)} e o total é ${brl(c.total)}.`)}
  if(c.tipo==='gas'&&c.kg&&c.preco&&c.total&&Math.abs(c.kg*c.preco+(c.outros||0)-c.total)>.02)a.push(`${fx(c.kg,3)} kg × ${fx(c.preco,3)} dá ${brl(c.kg*c.preco)}, e o total é ${brl(c.total)}.`);
  if(c.tipo==='condominio'&&c.m3!=null&&c.lidAnt!=null&&c.lidAtu!=null&&Math.abs(c.lidAtu-c.lidAnt-c.m3)>.011)a.push(`As leituras dão ${fx(c.lidAtu-c.lidAnt)} m³ e o boleto cobra ${fx(c.m3)} m³.`);
  if(c.tipo==='agua'){ if(c.m3!=null&&c.lidAnt!=null&&c.lidAtu!=null&&c.lidAtu-c.lidAnt!==c.m3)a.push(`As leituras dão ${c.lidAtu-c.lidAnt} m³ e a fatura cobra ${c.m3} m³.`);
    if(!f.length&&c.lidAnt!=null){const [y,m]=c.ref.split('-').map(Number),v=contas.find(x=>x.tipo==='agua'&&x.ref===new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,7)); if(v?.lidAtu!=null&&v.lidAtu!==c.lidAnt)a.push(`A leitura anterior (${c.lidAnt}) não bate com a de ${mesTxt(v.ref)} (${v.lidAtu}).`)} }
  if(!f.includes('referência')&&c.ref.slice(0,4)<ANO_INICIAL)a.push(`Esta conta é anterior a ${ANO_INICIAL}.`);
  if(!f.length&&id(c)!==r.antigo&&contas.some(x=>id(x)===id(c)))a.push('Já existe esta conta neste mês. Gravar substitui a anterior.');
  return {a,f} }
const htmlAv=(a,f)=>a.length||f.length?`<div class="av"><ul>${f.length?`<li>Preencha ou corrija: ${esc(lista(f))}.</li>`:''}${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:'';
const FALTA={ref:'referência',total:'total',nome:'nome da conta',fat:'kWh faturado'};
function desRevs(){ $('#revs').innerHTML=revs.map(r=>{ const c=r.conta,{a,f}=checar(r); const falta=k=>f.includes(FALTA[k])||r.bad?.[k]?'aria-invalid="true"':'';
  const inp=(k,t,tp,v='')=>`<label>${t}<input data-c="${k}" ${tp} value="${esc(v)}" ${falta(k)}></label>`, sel=(k,t,l,v)=>`<label>${t}<select data-c="${k}">${l.map(([x,n])=>`<option value="${esc(x)}" ${x===v?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`, dt='type="date" min="2025-01-01" max="2099-12-31"';
  const camp=([k,t,d=2])=>d==='d'?inp(k,t,dt,c[k]):d==='t'?inp(k,t,'type="text"',c[k]):d==='p'?sel(k,t,[['','Não informada'],['1','Paga'],['0','Em aberto']],c.pago==null?'':c.pago?'1':'0'):d==='b'?sel(k,t,[['','Não informada'],...[...new Set([...BAND,c.band].filter(Boolean))].map(x=>[x,x])],c.band||''):inp(k,t,campoQ(d==='n'?2:d,d==='n'?'data-neg':''),r.bad?.[k]?r.bad[k].v:c[k]==null?'':fx(c[k],d==='n'?2:d));
  return `<div class="card rev ${a.length||f.length?'at':''}" data-k="${r.k}"><div class="top"><h3>${esc(r.arq)}</h3>${r.prova?'<span class="okl">✓ Valor confere com o código do boleto</span>':''}</div>
  <div class="form"><label>Tipo<select data-c="tipo">${Object.entries(TIPOS).map(([k,t])=>`<option value="${k}" ${k===c.tipo?'selected':''}>${t}</option>`).join('')}</select></label>${c.tipo==='outra'?inp('nome','Nome da conta','type="text"',c.nome):''}${TEM_MES?inp('ref','Mês de referência',`type="month" min="2025-01" max="${MES_ATE}"`,c.ref):inp('ref','Mês de referência (mm/aaaa)','type="text" inputmode="numeric"',/^\d{4}-\d\d$/.test(c.ref||'')?c.ref.split('-').reverse().join('/'):c.ref)}${camp(['venc','Vencimento','d'])}${camp(['total','Total (R$)'])}${CAMPOS[c.tipo].map(camp).join('')}</div>
  ${c.orc?`<p class="mut sm">Orçamento do prédio lido: ${c.orc.cats.length} categorias, ${c.orc.cats.reduce((s,k)=>s+k.itens.length,0)} itens, total de ${brl(c.orc.total)}.</p>`:''}
  <div class="avs">${htmlAv(a,f)}</div>
  <div class="acts" style="margin-top:14px"><button class="pri" data-g>Gravar</button><button data-d>Descartar</button></div>${r.texto?`<details style="margin-top:10px"><summary class="mut sm">Ver o texto lido do PDF</summary><pre>${esc(r.texto)}</pre></details>`:''}</div>` }).join('');
  $('#todas').hidden=revs.length<2 }
const daRev=e=>revs.find(r=>r.k===+e.target.closest('[data-k]')?.dataset.k);
$('#revs').oninput=e=>{ const r=daRev(e),k=e.target.dataset.c; if(!r||!k)return; const c=r.conta,v=e.target.value.trim();
  if(k==='tipo'){c.tipo=v;r.bad={};r.trocou=true;if(v==='outra')c.nome??=''} else if(k==='ref'){const m=v.match(/^(\d{1,2})\/(\d{4})$/);c.ref=m?`${m[2]}-${m[1].padStart(2,'0')}`:v} else if(k==='pago'){if(v)c.pago=v==='1';else delete c.pago; if(!c.pago)delete c.pagoEm} else if(!('q' in e.target.dataset))c[k]=v; else{const q=valorQ(e.target); r.bad??={}; if(q.e){r.bad[k]={e:q.e,v,t:e.target.closest('label').firstChild.textContent};c[k]=null}else{delete r.bad[k]; c[k]=k==='itaipu'&&q.v>0?-q.v:q.v}}
  if(k==='tipo'){desRevs();document.querySelector(`[data-k="${r.k}"] [data-c="tipo"]`)?.focus();return}
  const el=e.target.closest('.rev'),{a,f}=checar(r); el.querySelector('.avs').innerHTML=htmlAv(a,f); el.classList.toggle('at',!!(a.length||f.length)); el.querySelector('.okl')?.toggleAttribute('hidden',k==='total');
  el.querySelectorAll('input').forEach(i=>f.includes(FALTA[i.dataset.c])||r.bad?.[i.dataset.c]&&i!==qEl?i.setAttribute('aria-invalid','true'):i.removeAttribute('aria-invalid')) };
function gravar(rs){ rs.forEach(r=>{const c=r.conta,an=contas.find(x=>id(x)===id(c)); if(an&&!r.antigo){if(an.leit)c.leit??=an.leit;if(an.dias)c.dias??=an.dias} if(r.trocou){const ok=new Set(['tipo','ref','venc','total','orc',...(c.tipo==='outra'?['nome']:[]),...CAMPOS[c.tipo].map(x=>x[0])]);for(const k in c)if(!ok.has(k))delete c[k]} for(const k in c)if(c[k]==null||c[k]===''&&k!=='nome')delete c[k]; if(c.tipo==='gas'&&!r.antigo&&contas.some(x=>id(x)===id(c)&&x.pago&&x.total===c.total))c.pago=true; if(c.tipo==='agua'){const v=contas.find(x=>id(x)===id(c)&&x.total===c.total); if(v?.pago!=null&&!r.antigo)c.pago??=v.pago; if(v?.pagoEm&&c.pago)c.pagoEm=v.pagoEm} if(c.tipo!=='condominio')delete c.orc; else if(!c.orc){const v=contas.find(x=>id(x)===id(c));if(v?.orc&&v.taxa===c.taxa)c.orc=v.orc} porConta(c,r.antigo); revs=revs.filter(x=>x!==r)}); ano=rs.at(-1).conta.ref.slice(0,4); desRevs(); gravarMem(); avisar(rs.length>1?`${rs.length} contas gravadas.`:`${TIPOS[rs[0].conta.tipo]} de ${mesTxt(rs[0].conta.ref)} gravada.`) }
$('#revs').onclick=e=>{ const r=daRev(e); if(!r)return; if(e.target.matches('[data-d]')){revs=revs.filter(x=>x!==r);desRevs()}
  if(e.target.matches('[data-g]')){const {f}=checar(r); if(f.length)return avisar('Preencha ou corrija: '+lista(f)+'.'); gravar([r]); if(!revs.length&&r.antigo)irPara({outra:'casa',agua:'pais'}[r.conta.tipo]||r.conta.tipo)} };
$('#b-todas').onclick=()=>{ const l=revs.filter(r=>{const {a,f}=checar(r);return !a.length&&!f.length}); if(!l.length)return avisar('Todas têm aviso. Confira e grave uma a uma.'); gravar(l) };
montar(); desenhar();
/* aplicativo deixado aberto de um dia para o outro: refaz o estoque, sem atrapalhar quem está digitando */
let diaTela=hojeN(); addEventListener('visibilitychange',()=>{if(!document.hidden&&hojeN()!==diaTela&&SEM_CONTA.has(aba)&&medEd==null&&medPr==null&&!colando&&subEd==null){diaTela=hojeN();desenhar()}});

/* ---------- aplicativo: uso sem internet e PDFs recebidos pelo "Compartilhar" do celular ---------- */
if(navigator.serviceWorker?.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>avisar('Versão nova baixada. Feche e abra o aplicativo para usar.'));
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(e=>console.error(e));
if(new URLSearchParams(location.search).has('recebido'))(async()=>{ history.replaceState(null,'','./');
  const c=await caches.open('casa-recebidos'),fs=[]; for(const k of await c.keys()){const r=await c.match(k); fs.push(new File([await r.blob()],decodeURIComponent(r.headers.get('x-nome')||'conta.pdf'),{type:'application/pdf'})); await c.delete(k)}
  if(fs.length)receber(fs,null) })().catch(e=>{console.error(e);avisar('Não consegui abrir o PDF compartilhado. Use "Importar PDF".')});
