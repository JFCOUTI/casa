try{const t=localStorage.getItem('contas-tema');if(t)document.documentElement.dataset.tema=t}catch{}
try{const f=+localStorage.getItem('contas-letra');if(f>=.8&&f<=1.5)document.documentElement.style.setProperty('--f',f)}catch{}
