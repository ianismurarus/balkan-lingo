// Tema aleasă, înainte să se vadă ceva pe ecran.
try{const x=JSON.parse(localStorage.getItem('reci-setari')).theme;if(x)document.documentElement.dataset.theme=x}catch{}
