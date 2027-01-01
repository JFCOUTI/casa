/* ---------- o que está por vir e já tem nome: assinaturas, parcelas, remédios e compras já feitas no cartão ----------
   Cada um guarda a sua categoria: assinatura e parcela em s.mf, remédio em m.mf, compra no cartão em mem.mf.l.
   Aqui viram "partidas" de mentira, com fu, para usar as mesmas telas de classificação. */
const FUK=['assin','parc','remed'], okMf=v=>typeof v==='string'&&/^[^|]{1,60}\|[^|]{1,60}$/.test(v);
const fuP=(id,o,t,d,v,tp)=>({t,d,v,deb:'Despesa: '+t,cred:'',fu:{id,o,tp}});
/* assinaturas, parcelas e remédios de cada mês, com as mesmas regras do previsto */
function futuros(ms){ const I=[], an=[...new Set(ms.map(m=>m.slice(0,4)))], tem=new Set(ms);
  for(const a of an)for(const c of cobPr(a)){ const s=c.s, m=mesPr(s,c.d); if(s.rec||s.paga||subFora(s)||!tem.has(m)||m.slice(0,4)!==a)continue; I.push({k:s.parc?'parc':'assin',v:s.valor,m,p:fuP('s'+chSub(s),s,s.nome,c.d,s.valor,s.parc?'parcela':'assinatura')}) }
  if(!foraO('remed')&&necL('remed')!=='d')for(const m of ms)for(const x of meds()){const v=r2(custo(x)||0); I.push({k:'remed',v,m,p:fuP('m'+chMed(x),x,nomeM(x),m+'-01',v,v?'remédio, por mês':'remédio, sem preço ou dose')})}
  for(const o of emprFolha())for(const m of ms.slice().sort().slice(0,o.q))I.push({k:'empr',v:o.v,m,p:{...o.p,r:null,fu:{id:'e'+mfCh(o.p),r:true,src:o.p,tp:'empréstimo em folha'}}});
  return I }
/* empréstimos descontados em folha: o último contracheque comum diz quanto vem todo mês; o quadro de dívidas, até quando */
function emprFolha(){ const as=valSubs(), B=itensB(), h=hojeMes(), G=new Map(), L=partidas().filter(p=>p.cred===CTR&&p.m<=h&&!/\b13\b|abono/i.test(p.t)&&linhaD(p,as,B)?.[0]==='empr'), u=L.map(p=>p.m).sort().at(-1); for(const p of L.filter(p=>p.m===u)){const k=mfCh(p),g=G.get(k); if(g){if(p.v>g.p.v)g.p=p;g.v=r2(g.v+p.v)}else G.set(k,{p,v:p.v})}
  return [...G.values()].map(g=>{const x=divs().filter(d=>!d.s).map(dvSit).find(x=>x&&Math.abs(x.v+x.tx-g.v)<g.v*.06); return {...g,q:x?x.q:12}}) }
/* parcelas que estão no teu nome mas outra pessoa paga: só para classificar, fora dos totais */
const futOutros=ms=>[...new Set(ms.map(m=>m.slice(0,4)))].flatMap(a=>cobPr(a).filter(c=>c.s.paga&&!c.s.rec).map(c=>({c,m:mesPr(c.s,c.d)})).filter(x=>ms.includes(x.m)&&x.m.slice(0,4)===a)).map(({c,m})=>({k:'parc',v:c.s.valor,m,p:fuP('s'+chSub(c.s),c.s,c.s.nome,c.d,c.s.valor,'quem paga: '+c.s.paga)}));
/* parcela no texto da fatura: "02 DE 04" na Caixa e "Parcela 2/4" no Nubank, que troca a data a cada mês */
const parcD=x=>{ let m=x.t.match(/ (\d\d) DE (\d\d)\b/); if(m)return {n:+m[1],N:+m[2],k:[x.k,dBco(x),m[2],p4(x.tb||x.t)].join('|')}; m=x.t.match(/^(.*) - Parcela (\d+)\/(\d+)$/); return m?{n:+m[2],N:+m[3],k:[x.k,m[3],semA(m[1])].join('|')}:null };
const mesmaC=x=>{const q=parcD(x); return q?lanc().filter(y=>cartR(y)&&!y.quem&&Math.abs(y.v-x.v)<.05&&parcD(y)?.k===q.k):[x]};
/* a parcela já cadastrada na aba Assinaturas não entra de novo */
const naSubs=x=>{const t=semA(x.t).replace(/[^a-z0-9]/g,''); return subs().some(s=>s.parc&&viva(s)&&semA(s.nome).split(/[^a-z0-9]+/).some(w=>w.length>4&&t.includes(w)))};
/* compras já feitas no cartão que pesam depois deste mês: o que está em fatura a vencer e as parcelas que ainda não vieram */
function futCart(P,ms){ const I=[], dv=rtMapa(), põe=(k,v,m,p)=>dv(p,k,v).forEach(x=>I.push({k:x.k,v:x.v,m,p:x.p})), tem=new Set(ms), as=valSubs(), B=itensB(), cx=cxOn(), O=cx?pagoEm(P):null, U=new Map();
  for(const p of P){ const x=p.c; if(!x||x.quem)continue; const r=linhaD(p,as,B); if(!r)continue;
    if(cx)(O.get(x)||[]).filter(y=>y.fut&&tem.has(y.m)).forEach(y=>põe(r[0],r2(r[1]*y.v/x.v),y.m,p));
    else if(tem.has(p.m))põe(r[0],r[1],p.m,p);
    const z=parcD(x); if(z&&x.v>0&&!(as(p)?.parc)&&!naSubs(x)){const l=U.get(z.k)??U.set(z.k,[]).get(z.k), a=l.find(a=>Math.abs(a.p.v-p.v)<.05); if(!a)l.push({p,n:z.n,N:z.N,k:r[0]}); else if(z.n>a.n)Object.assign(a,{p,n:z.n,k:r[0]})} }
  for(const l of U.values())for(const {p,n,N,k} of l)for(let i=n+1;i<=N;i++){ const x=p.c, m=cx?pgDia(x.k,mesMenos((x.f||x.d).slice(0,7),n-i)+(x.f||x.d).slice(7)).slice(0,7):mesMenos(p.m,n-i); if(tem.has(m))põe(k,p.v,m,{...p,r:null,fu:{id:'c'+chDe(x),x,src:p,tp:`parcela ${i} de ${N} no cartão`}}) }
  return I }
const proxMs=()=>Array.from({length:12},(_,i)=>mesMenos(hojeMes(),-1-i));
/* a cobrança que chegou é de qual assinatura ou parcela? */
const subDe=(p,k,as)=>(k==='assin'||k==='parc')&&!p.lin&&!p.fu&&as(p)||null;
/* grava ou tira (v vazio) a categoria de um item futuro */
function fuPoe(p,v){ const f=p.fu; if(f.r){const R=mem.mf.r??={},k=mfCh(f.src); if(v)R[k]=v;else delete R[k]} else if(f.x){ const L=mem.mf.l??={}; mesmaC(f.x).forEach(x=>{const k=chDe(x); if(v)L[k]=v;else L[k]='-'}) } else if(v)f.o.mf=v; else delete f.o.mf }
/* no DRE: o previsto de cada linha pelas categorias, com a diferença para o que está no previsto */
function prevCat(k,ms,A,de){ if(!A||!FUK.includes(k)||k==='remed'&&modoMeds()==='media')return null; const G=new Map(), l=futuros(ms).filter(x=>x.k===k); l.forEach(x=>{const v=de(x.p,k); G.set(v,r2((G.get(v)||0)+x.v))}); return {l,G,dif:r2(valD(A,k)-soma(l,x=>x.v))} }
const difN=(k,d)=>k==='remed'&&d<0&&modoMeds()==='aba'?'Abatido no contracheque':'Diferença para o previsto gravado';
const fuVer=()=>{mfPer='fut';mfCat=mfSub=mfEd=null;mfSel.clear();irPara('cat')};
const fuBt='<button data-fuv>Classificar o que está por vir</button>';
