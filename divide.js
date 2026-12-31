/* ---------- divisão de uma nota entre categorias ----------
   A nota guarda a categoria de cada item em cs, na mesma ordem de it ('' = a categoria da compra), e dl:false quando a linha do DRE não acompanha.
   O lançamento continua um só na fatura, no extrato e na conciliação: a divisão entra no DRE, nas médias, nas categorias e na busca, e sempre soma o valor do lançamento. */
const rtParc=/\b\d\d?( DE |\/)\d\d?\b/i;
/* peso de cada categoria. O que a nota tem além dos itens lidos fica na categoria da compra; desconto no total se reparte por todos */
function rtPesos(n,S){ if(!Array.isArray(n.cs)||!n.it?.length)return null; const W=new Map(), so=r2(soma(n.it,x=>x[3])); n.it.forEach((x,i)=>{const c=S.has(n.cs[i])?n.cs[i]:''; if(x[3]>0)W.set(c,r2((W.get(c)||0)+x[3]))}); if(n.v-so>.004)W.set('',r2((W.get('')||0)+n.v-so)); return [...W.keys()].some(Boolean)?[...W]:null }
/* reparte v em centavos: a última parte, a maior, fecha a conta */
function rtParte(v,W){ const t=soma(W,x=>x[1]), l=[...W].sort((a,b)=>a[1]-b[1]); let r=v; return l.map(([c,w],i)=>{const x=i===l.length-1?r2(r):r2(v*w/t); r=r2(r-x); return [c,x]}).filter(x=>x[1]) }
const rtLin=(k,c)=>{ if(!MENS.includes(k)||/viaj|viage/i.test(c.split('|')[0]))return k; const l=mfLinha(...c.split('|')); return MENS.includes(l)?l:k };
/* devolve (partida, linha, valor) => [{k,v,p}]. A parte da nota leva p.mfx, a categoria, e p.nt, a nota. Com duas compras iguais no mesmo dia, só a primeira é a da nota */
function rtMapa(){ const um=(p,k,v)=>[{k,v,p}]; if(!mfOn())return um; const S=new Set(mem.mf.c.filter(x=>x[3]==='d').map(x=>mfK(x[0],x[1]))), L=new Map(), U=new Map(); for(const n of notas())if(n.lk&&n.cs){const W=rtPesos(n,S); if(W)for(const l of ntLks(n))L.has(l.k)?L.get(l.k).push({n,W,l}):L.set(l.k,[{n,W,l}])} if(!L.size)return um;
  return (p,k,v)=>{ if(ehRec(p))return um(p,k,v); const pc=rtParc.test(p.t), d=L.get(chN(p))?.find(d=>(!d.l.a||d.l.a===p.cred)&&(pc||!U.has(d.l)||U.get(d.l)===p)); if(!d)return um(p,k,v); if(!pc)U.set(d.l,p); return rtParte(v,d.W).map(([c,x])=>c?{k:d.n.dl===false?k:rtLin(k,c),v:x,p:{...p,mfx:c,nt:d.n}}:{k,v:x,p}) } }
const rtItens=(n,c)=>n.it.filter((x,i)=>n.cs?.[i]===c);
/* nas listas de categorias, no DRE e na busca: a parte mostra os itens e leva à nota */
const rtForm=p=>{ const i=notas().indexOf(p.nt), l=rtItens(p.nt,p.mfx); return `<div style="margin-top:8px"><p class="mut sm">Parte da nota de ${esc(p.nt.n)}, ${dBR(p.nt.d)}, em ${esc(mfNome(p.mfx))}.</p><ul class="sm">${l.slice(0,30).map(x=>`<li style="border:0;padding:2px 0"><div class="lin"><span>${esc(x[0])}</span><span class="val">${brl(x[3])}</span></div></li>`).join('')}</ul><div class="acts" style="margin-top:8px"><button data-rta="${i}">Abrir a nota</button><button data-cc>Fechar</button></div></div>` };

/* tela: dentro da nota guardada */
let rtE=null; const rtCh=t=>semA(t).replace(/[^a-z0-9]+/g,' ').trim().slice(0,80);
/* sugestão: o que ele já escolheu para esse item, ou a categoria do remédio */
const rtSug=x=>{ const S=new Set(mfOn()?mem.mf.c.filter(c=>c[3]==='d').map(c=>mfK(c[0],c[1])):[]), a=mem.mf?.i?.[rtCh(x[0])], b=x[4]&&meds().find(m=>nomeM(m)===x[4])?.mf; return S.has(a)?a:S.has(b)?b:'' };
const rtSub=n=>[...new Set((n.cs||[]).filter(Boolean))];
function rtAbre(i){ const n=notas()[i]; rtE={i,it:n.it.map(x=>[...x]),cs:n.cs?[...n.cs]:n.it.map(rtSug),sel:new Set(),c:'',s:'',dl:n.dl!==false,sug:!n.cs&&n.it.some(x=>rtSug(x))} }
function rtTela(i,P){ const n=notas()[i]; if(!mfOn())return ''; if(rtE?.i!==i){ const c=rtSub(n); return `${c.length?`<p class="mut sm" style="margin-top:8px">Dividida: ${rtRes(n).map(([c,v])=>`${c?esc(mfNome(c)):'categoria da compra'} ${brl(v)}`).join('; ')}.${n.lk?'':' Passa a valer quando a nota for ligada a um lançamento.'}</p>`:''}<div class="acts" style="margin-top:8px"><button data-rto="${i}">${c.length?'Mudar a divisão':'Dividir entre categorias'}</button></div>` }
  const E=rtE, m={...n,it:E.it,cs:E.cs}, so=r2(soma(E.it,x=>x[3])), falta=r2(n.v-so), p=n.lk&&P.find(p=>chN(p)===n.lk), da=p&&mfDaCompra(p), cs=mfCats('d'), R=rtRes(m), q=E.sel.size;
  return `<div id="f-rt" style="margin-top:12px"><h3 class="sm">Dividir entre categorias</h3>${E.sug?'<p class="mut sm">Os itens que você já classificou antes vieram preenchidos.</p>':''}
  ${E.it.length?`<label class="lt todos"><input type="checkbox" data-rtt ${q===E.it.length?'checked':''}><span><b>Todos os itens</b> <span class="mut sm">${E.it.length}</span></span></label><ul class="meds">${E.it.map((x,j)=>`<li><div class="lin"><label class="lt"><input type="checkbox" data-rtm="${j}" ${E.sel.has(j)?'checked':''}><span>${esc(x[0])}<br><span class="mut sm">${E.cs[j]?esc(mfNome(E.cs[j])):'categoria da compra'}</span></span></label><b class="val">${brl(x[3])}</b></div></li>`).join('')}</ul>
  ${q?`<div class="form" style="margin-top:8px"><label>Categoria<select data-rtc>${opt('','Escolher',!E.c)}${cs.map(c=>opt(c,c,c===E.c)).join('')}</select></label><label>Subcategoria<select data-rts ${E.c?'':'disabled'}>${opt('','Escolher',!E.s)}${E.c?mfSubs(E.c).map(s=>opt(s,s,s===E.s)).join(''):''}</select></label></div>
  <div class="acts" style="margin-top:8px"><button class="pri" data-rtp ${E.c&&E.s?'':'disabled'}>Pôr em ${q===1?'1 item':q+' itens'}</button><button data-rtl>Voltar à categoria da compra</button><button data-rtr>Excluir da nota</button></div>`:'<p class="mut sm">Marque os itens que vão para outra categoria.</p>'}`:'<p class="mut sm">Esta nota não tem itens lidos. Acrescente os que quiser separar.</p>'}
  <details class="nt-it" ${E.ac||!E.it.length?'open':''}><summary>Acrescentar item</summary><div class="form"><label>Item<input data-rtn autocomplete="off" maxlength="80"></label><label>Valor (R$)<input data-rtv ${campoD()}></label></div><div class="acts" style="margin-top:8px"><button data-rti>Acrescentar</button></div></details>
  <h3 class="sm" style="margin-top:14px">Como fica</h3><ul class="meds">${R.map(([c,v])=>`<li><div class="lin"><span>${c?esc(mfNome(c)):`Categoria da compra${da?': '+esc(mfNome(da)):''}`}</span><b class="val">${brl(v)}</b></div></li>`).join('')}<li><div class="lin"><b>Total da nota</b><b class="val">${brl(n.v)}</b></div></li></ul>
  ${E.it.length&&falta>.02?`<p class="mut sm">Os itens somam ${brl(so)}. Os ${brl(falta)} que faltam ficam na categoria da compra.</p>`:falta<-.02?`<p class="mut sm">Os itens somam ${brl(so)}, mais que o total. A diferença, que costuma ser desconto, foi repartida por todos.</p>`:''}
  <label class="opF"><input type="checkbox" data-rtd ${E.dl?'checked':''}> No DRE e no orçamento, pôr cada parte na linha da sua categoria</label>${n.lk?'':'<p class="mut sm">Esta nota ainda não está ligada a um lançamento. A divisão fica guardada e passa a valer quando você ligar.</p>'}
  <p class="flag" id="err-rt" style="white-space:normal" role="alert" hidden></p><div class="acts" style="margin-top:12px"><button class="pri" data-rtg>Gravar divisão</button>${n.cs?'<button data-rtz>Desfazer a divisão</button>':''}<button data-rtx>Cancelar</button></div></div>` }
const rtRes=n=>{ const S=new Set(mem.mf.c.map(x=>mfK(x[0],x[1]))), W=rtPesos(n,S); return W?rtParte(n.v,W).sort((a,b)=>b[1]-a[1]):[['',n.v]] };
const mfDaCompra=p=>{ const r=linhaD(p,valSubs(),itensB()); return r?mfUso()(p,r[0]):'' };
/* redesenha sem perder o lugar na tela */
function rtPinta(sel){ const y=scrollY; desenhar(); scrollTo(0,y); if(sel)$(sel)?.focus({preventScroll:true}) }
function acaoRt(b){ const d=b.dataset, E=rtE, er=t=>{const e=$('#err-rt');e.textContent=t;e.hidden=false};
  if('rta' in d){ntAb=+d.rta;rtE=null;mfEd=null;fechados.delete('nt-l');irPara('notas');$(`[data-na="${d.rta}"]`)?.scrollIntoView({block:'center'});return true}
  if('rto' in d){rtAbre(+d.rto);rtPinta();$('#f-rt')?.scrollIntoView({block:'start'});return true}
  if(!E||!Object.keys(d).some(k=>/^rt[plrigzx]$/.test(k)))return false; const n=notas()[E.i];
  if('rtx' in d){rtE=null;rtPinta(`[data-rto="${E.i}"]`)}
  else if('rtp' in d){E.sel.forEach(j=>E.cs[j]=mfK(E.c,E.s));E.sel.clear();rtPinta('[data-rtt]')}
  else if('rtl' in d){E.sel.forEach(j=>E.cs[j]='');E.sel.clear();rtPinta('[data-rtt]')}
  else if('rtr' in d){const f=(_,j)=>!E.sel.has(j);E.it=E.it.filter(f);E.cs=E.cs.filter(f);E.sel.clear();rtPinta('[data-rtt]')}
  else if('rti' in d){ const t=$('[data-rtn]').value.replace(/[<>]/g,' ').replace(/\s+/g,' ').trim(), q=valorQ($('[data-rtv]')); if(!t)return er('Escreva o nome do item.'),true; if(q.e||!(q.v>0))return er('Informe o valor do item.'),true; const x=[t,1,q.v,q.v]; E.it.push(x);E.cs.push(rtSug(x));E.sel.add(E.it.length-1);E.ac=true;rtPinta('[data-rtn]') }
  else if('rtz' in d){refaz(()=>{delete n.cs;delete n.dl});rtE=null;gravarMem();avisar('Divisão desfeita. A compra voltou inteira para a categoria dela.')}
  else if('rtg' in d){ if(!E.cs.some(Boolean))return er('Marque os itens, escolha a categoria e toque em "Pôr".'),true; const I=mem.mf.i??={}; E.it.forEach((x,j)=>{const k=rtCh(x[0]); if(k.length>2){if(E.cs[j])I[k]=E.cs[j];else delete I[k]}});
    refaz(()=>{n.it=E.it;n.cs=E.cs;if(E.dl)delete n.dl;else n.dl=false}); rtE=null; gravarMem(); avisar(n.lk?'Divisão gravada. Já vale nas categorias, no DRE e nas médias.':'Divisão gravada. Passa a valer quando a nota for ligada.') }
  return true }
function mudaRt(e){ const E=rtE, x=e.target, d=x.dataset; if(!E||aba!=='notas')return; if('rtm' in d){x.checked?E.sel.add(+d.rtm):E.sel.delete(+d.rtm);rtPinta(`[data-rtm="${d.rtm}"]`)} else if('rtt' in d){E.sel=new Set(x.checked?E.it.keys():[]);rtPinta('[data-rtt]')} else if('rtc' in d){E.c=x.value;const s=E.c?mfSubs(E.c):[];E.s=s.length===1?s[0]:'';rtPinta('[data-rts]')} else if('rts' in d){E.s=x.value;rtPinta('[data-rtp]')} else if('rtd' in d)E.dl=x.checked }
