// Confere se o mesmo indicador aparece igual em todas as telas. Uso: python3 -m http.server 8765 & node testes/consistencia.js
const {chromium}=require('playwright');
const PER=[['dezembro',"S.per='mes'"],['novembro',"S.per='custom';S.cf=Date.UTC(2026,10,1);S.ct=Date.UTC(2026,10,30)"],['outubro',"S.per='custom';S.cf=Date.UTC(2026,9,1);S.ct=Date.UTC(2026,9,31)"],['7 dias',"S.per='7d'"],['ano',"S.per='ano'"]];
const FIL=[['Digna',"S.f.marca=new Set(['pd']);S.f.funil=new Set()"],['Venda de plano',"S.f.marca=new Set(['pd']);S.f.funil=new Set([VDP()])"],['Todas',"S.f.marca=new Set();S.f.funil=new Set()"],['Parque',"S.f.marca=new Set(['pp']);S.f.funil=new Set()"]];
const num=s=>s==null?null:+(String(s).replace(/[^\d,-]/g,'').replace(',','.'));
(async()=>{const b=await chromium.launch(),x=await b.newContext({viewport:{width:1440,height:900}});let erros=0,n=0;
await x.route('**/*',async r=>{if(r.request().resourceType()!=='document')return r.continue();const q=await r.fetch();r.fulfill({response:q,body:(await q.text()).replace('const VDP=()=>','window.__e=s=>eval(s);const VDP=()=>')})});
await Promise.all(FIL.map(async([fn,f])=>{const p=await x.newPage();p.on('pageerror',e=>{erros++;console.log('ERRO JS',fn,e.message)});await p.goto((process.argv[2]||'http://localhost:8765/')+'?x='+encodeURIComponent(fn));await p.waitForTimeout(4500);
 const tela=async(per,t)=>{await p.evaluate(s=>window.__e(s),`(()=>{${per};${f};S.f.camp=new Set();S.tab='${t}';refresh()})()`);await p.waitForTimeout(t==='televendas'?700:250);
  return p.evaluate(()=>({h1:document.querySelector('#main h1')?.innerText||'',txt:document.querySelector('#main').innerText,c:Object.fromEntries([...document.querySelectorAll('#main .card')].map(c=>[c.querySelector('.l')?.innerText,c.querySelector('.v')?.innerText])),tot:[...document.querySelectorAll('#main tr.tot')].map(r=>[...r.cells].map(c=>c.innerText))}))};
 for(const [pn,per] of PER){const o=await tela(per,'visao-geral');const Q=num(o.c['Leads qualificados (CRM + RD Conversas)']),I=o.c['Investimento em mídia'],crm=num(o.c['Leads qualificados no RD Station CRM']);
  const eq=(nome,v,w,tol=0)=>{n++;if(!(Math.abs(v-w)<=tol)){erros++;console.log('DIFERENTE',fn,pn,nome,v,'x',w)}};
  eq('título',num(o.h1.split(' leads')[0]),Q);const mg=/([\d.]+) de [\d.]+ previstos/.exec(o.txt.replace(/\s+/g,' '));if(mg)eq('meta',num(mg[1]),Q);
  const sr=await p.evaluate(()=>window.__e("(()=>{const [a,b]=range();const g=S.gran;S.gran='dia';const k=buckets(a,b).out;S.gran=g;return [k.reduce((t,x)=>t+qAll(x.a,x.b),0),k.reduce((t,x)=>t+tvLeads(x.a,x.b),0),K(a,b).ltv,vendaT=k.reduce((t,x)=>t+K(x.a,x.b).vend,0),K(a,b).vend]})()".replace('vendaT=','')));eq('soma dos dias',sr[0],Q);eq('conversas por dia',sr[1],sr[2]);eq('vendas por dia',sr[3],sr[4]);
  if(pn==='novembro'){const an=await p.evaluate(()=>[...document.querySelectorAll('#k-qint')].map(e=>e.innerText)[0]);const o2=await p.evaluate(()=>window.__e('qAll(Date.UTC(2026,9,1),Date.UTC(2026,10,1))'));eq('mês anterior na comparação',num(/antes ([\d.]+)/.exec(an)[1]),o2)}
  const qf=await tela(per,'qualificacao');eq('Qualificação',num(qf.h1.split(' leads')[0]),Q);
  const fu=await tela(per,'funil');const m=/Funil geral[\s\S]*?Qualificados[\s\S]*?topo\s+([\d.]+)/.exec(fu.txt);if(m)eq('Funil geral',num(m[1]),Q);
  const mi=await tela(per,'midia');const T=mi.tot.find(r=>r[0]==='Total');if(T&&fn!=='Todas')eq('Origens, CRM',num(T[2]),crm);
  await p.evaluate(()=>window.__e("S.drill='qual'"));const dt=await tela(per,'detalhamento');eq('Detalhamento, CRM',num(dt.h1.split(' neg')[0]),crm);
  const me=await tela(per,'meta'),go=await tela(per,'google');eq('Meta + Google',(num(me.c['Investimento'])||0)+(num(go.c['Investimento'])||0),num(I)||0,2);
  if(fn!=='Parque'){const tv=await tela(per,'televendas');eq('Televendas, investimento',num(tv.c['Investido em anúncios']),fn==='Todas'?num(tv.c['Investido em anúncios']):num(I),1);
   eq('Televendas, custo por qualificado',num(tv.c['Custo por qualificado']),num(o.c['Custo por qualificado']),.02);eq('Televendas, custo por venda',num(tv.c['Custo de mídia por venda']),num(o.c['Custo de mídia por venda']),.02);
   eq('Televendas, vendas',num(tv.c['Vendas de plano novo']),num(o.c['Vendas']));const pt=/([\d.]+) receptivo · ([\d.]+) ativo · ([\d.]+) retorno/.exec(tv.txt);eq('Televendas, partes',num(pt[1])+num(pt[2])+num(pt[3]),num(tv.c['Qualificados no RD Conversas']));eq('Televendas, RD Conversas',num(tv.c['Qualificados no RD Conversas']),num(o.c['Leads qualificados no RD Conversas']))}
  console.log(fn,pn,'| qualificados',Q,'CRM',crm,'| invest.',I,'| vendas',o.c['Vendas'],'| CPL',o.c['CPL'],'| CPQ',o.c['Custo por qualificado'],'| taxa',o.c['Taxa de qualificação (CRM + RD Conversas)'])}}));
console.log(erros?`${erros} diferenças em ${n} conferências`:`OK: ${n} conferências iguais`);await b.close();process.exit(erros?1:0)})()
