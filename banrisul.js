/* ---------- Banrisul: conta corrente e investimentos ----------
   mem.inv = {'Banrisul: investimentos':{'aaaa-mm':{d: data, v: saldo bruto, l:[[aplicação, valor]]}}}, do extrato de investimentos.
   Aplicar e resgatar só muda o dinheiro de lugar. O extrato não traz o rendimento do ano mês a mês: a diferença entre o saldo do banco e o que entrou e saiu vira acerto de patrimônio, não receita. */
const BRS='Banrisul', BRI='Banrisul: investimentos';
const brAp=m=>m.k===BRS&&!m.cat&&/^(aplicacao|resgate|vencimento|rendimento do cdb|imposto devolvido)/.test(semA(m.t));
/* o Banrisul é conta de investimento: fica fora do dinheiro do dia a dia, no Contábil e no saldo do DRE */
const kDia=()=>[...new Set(ext().map(m=>m.k))].filter(k=>k!==BRS), INVS=[BRS,BRI];
function brTabs(P,cs,tab){ if(!cs.some(c=>INVS.includes(c)))return ''; const av=temBr()?'':'Saldo posto à mão. Falta importar os extratos do Banrisul. '; const g=Object.values(mem.inv?.[BRI]||{}).sort((a,b)=>a.d<b.d?1:-1)[0];
  return (cs.includes(BRS)?tab(BRS,'Banrisul, conta',mensal(P,BRS),av+'Passagem do dinheiro entre os teus bancos e as aplicações. Não entra no dinheiro do dia a dia.'):'')+(cs.includes(BRI)?tab(BRI,BRI,mensal(P,BRI),g?.l?.length?`Em ${dBR(g.d)}: ${g.l.map(([n,v])=>`${esc(n)}, ${brl(v)}`).join('; ')}. Valores brutos, antes do imposto do resgate. O rendimento até o primeiro extrato está todo no começo do ano, porque o banco não o separa por mês.`:av):'') }
/* no DRE, o que passou entre o dia a dia e os investimentos tem linha própria */
function brDre(p,a){ const põe=(n,v)=>a[n]=r2((a[n]||0)+v), s=p.deb===BRS?1:p.cred===BRS?-1:0; if(!s)return; const c=s>0?p.cred:p.deb; if(c===TRANS){põe('Transferência para contas fora daqui',s*p.v);põe('Aplicado no Banrisul, menos o que voltou',-s*p.v)} else if(/^(Receita|Despesa): /.test(c)||cxOn()&&CARTOES.includes(c))põe('Pago ou recebido direto no Banrisul',-s*p.v) }
/* saldos sem montar todas as partidas: conta = abertura + extrato; aplicações = último saldo do banco, mais o que se moveu depois dele */
function brSaldos(){ const E=ext().filter(m=>m.k===BRS), g=Object.values(mem.inv?.[BRI]||{}).sort((a,b)=>a.d<b.d?1:-1)[0]; return {c:r2((mem.ini?.[BRS]||0)+soma(E,m=>m.v)),i:r2((g?.v||0)-soma(E.filter(m=>(brAp(m)||m.cat==='poup')&&(!g||m.d>g.d)),m=>m.v)),d:[E.map(m=>m.d).sort().at(-1)||'',g?.d||''].sort().at(-1)} }
const temBr=()=>ext().some(m=>m.k===BRS);
/* o saldo posto à mão, de antes dos extratos, sai da conta quando o banco traz os números */
const brVelho=x=>x.k==='Ajuste'&&x.cred===PAT&&(x.deb===BRS&&temBr()||x.deb===BRI&&(temBr()||!!mem.inv?.[BRI]));
function brPoe(P,põe){ const g=mem.inv?.[BRI]; if(!g)return; let ac=0; Object.values(g).sort((a,b)=>a.d<b.d?-1:1).forEach((x,i)=>{ const v=r2(x.v-ac-soma(P.filter(p=>p.d<=x.d),p=>p.deb===BRI?p.v:p.cred===BRI?-p.v:0)); ac=r2(ac+v); põe(i?x.d:ANO_INICIAL+'-01-01',i?'Rendimento dos investimentos':'Já estava aplicado, com o rendimento até '+dBR(x.d),BRI,PAT,v) }) }
const okInv=x=>x&&/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(x.d||'')&&typeof x.v==='number'&&isFinite(x.v)&&x.v>=0;
function poeInv(x){ const g=((mem.inv??={})[x.k]??={}), m=x.d.slice(0,7), a=g[m], novo=!a||x.d>a.d||x.d===a.d&&Math.abs(a.v-x.v)>.004; if(novo)g[m]={d:x.d,v:x.v,l:x.l}; return {n:novo?1:0,t:`${x.k}, ${brl(x.v)} em ${dBR(x.d)}: ${x.l.map(([n,v])=>`${n}, ${brl(v)}`).join('; ')}.${novo?'':' Já estava no aplicativo.'}${x.falhas?' Algum saldo não fecha: compare com o extrato.':''}`} }
function carregaInv(d){ const o=d.inv; if(!o||typeof o!=='object')return; for(const k of [BRI])for(const x of Object.values(o[k]&&typeof o[k]==='object'?o[k]:{}))if(okInv(x)){ const g=((mem.inv??={})[k]??={}), m=x.d.slice(0,7); if(!g[m]||x.d>g[m].d)g[m]={d:x.d,v:x.v,l:(Array.isArray(x.l)?x.l:[]).filter(y=>Array.isArray(y)&&typeof y[1]==='number').map(y=>[String(y[0]).slice(0,60),y[1]])} } }
