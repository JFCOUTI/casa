/* ---------- Banrisul: conta corrente e investimentos ----------
   mem.inv = {'Banrisul: investimentos':{'aaaa-mm':{d: data, v: saldo bruto, l:[[aplicação, valor]]}}}, do extrato de investimentos.
   Aplicar e resgatar só muda o dinheiro de lugar. O extrato não traz o rendimento do ano mês a mês: a diferença entre o saldo do banco e o que entrou e saiu vira acerto de patrimônio, não receita. */
const BRS='Banrisul', BRI='Banrisul: investimentos';
const brAp=m=>m.k===BRS&&!m.cat&&/^(aplicacao|resgate|vencimento|rendimento do cdb|imposto devolvido)/.test(semA(m.t));
const temBr=()=>ext().some(m=>m.k===BRS);
/* o saldo posto à mão, de antes dos extratos, sai da conta quando o banco traz os números */
const brVelho=x=>x.k==='Ajuste'&&x.cred===PAT&&(x.deb===BRS&&temBr()||x.deb===BRI&&(temBr()||!!mem.inv?.[BRI]));
function brPoe(P,põe){ const g=mem.inv?.[BRI]; if(!g)return; let ac=0; Object.values(g).sort((a,b)=>a.d<b.d?-1:1).forEach((x,i)=>{ const v=r2(x.v-ac-soma(P.filter(p=>p.d<=x.d),p=>p.deb===BRI?p.v:p.cred===BRI?-p.v:0)); ac=r2(ac+v); põe(i?x.d:ANO_INICIAL+'-01-01',i?'Rendimento dos investimentos':'Já estava aplicado, com o rendimento até '+dBR(x.d),BRI,PAT,v) }) }
const okInv=x=>x&&/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(x.d||'')&&typeof x.v==='number'&&isFinite(x.v)&&x.v>=0;
function poeInv(x){ const g=((mem.inv??={})[x.k]??={}), m=x.d.slice(0,7), a=g[m], novo=!a||x.d>a.d||x.d===a.d&&Math.abs(a.v-x.v)>.004; if(novo)g[m]={d:x.d,v:x.v,l:x.l}; return {n:novo?1:0,t:`${x.k}, ${brl(x.v)} em ${dBR(x.d)}: ${x.l.map(([n,v])=>`${n}, ${brl(v)}`).join('; ')}.${novo?'':' Já estava no aplicativo.'}${x.falhas?' Algum saldo não fecha: compare com o extrato.':''}`} }
function carregaInv(d){ const o=d.inv; if(!o||typeof o!=='object')return; for(const k of [BRI])for(const x of Object.values(o[k]&&typeof o[k]==='object'?o[k]:{}))if(okInv(x)){ const g=((mem.inv??={})[k]??={}), m=x.d.slice(0,7); if(!g[m]||x.d>g[m].d)g[m]={d:x.d,v:x.v,l:(Array.isArray(x.l)?x.l:[]).filter(y=>Array.isArray(y)&&typeof y[1]==='number').map(y=>[String(y[0]).slice(0,60),y[1]])} } }
