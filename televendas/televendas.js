/* BI Televendas como módulo: roda sozinho (televendas/index.html?solo=1) ou dentro do BI Comercial (aba Televendas). */
window.TV = (() => {

let ROOT = document.body, OPT = {};
const $ = (s) => ROOT.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const nf = new Intl.NumberFormat("pt-BR"), nf1 = new Intl.NumberFormat("pt-BR", {maximumFractionDigits: 1, minimumFractionDigits: 1});
const N = (v) => v == null ? "—" : nf.format(Math.round(v));
const PC = (v) => v == null || !isFinite(v) ? "—" : nf1.format(v * 100) + "%";
const ratio = (a, b) => b ? a / b : null;

const CLASSES = [
  ["qualificado", "Qualificado", "var(--green)"],
  ["nao_qualificado", "Não qualificado", "var(--amber)"],
  ["revisar", "Revisar", "var(--navy)"],
  ["excluido", "Excluído", "var(--red)"],
  ["sem_texto_cliente", "Sem texto", "var(--grey)"]
];
const CL = Object.fromEntries(CLASSES.map(([k, l, c]) => [k, {l, c}]));
const ENTRADAS = [["contato novo", "Primeira conversa no RD", "var(--blue)"], ["retorno", "Já conversou antes", "var(--navy)"]];
const FONTE = {cv: "RD Conversas", crm: "RD Station CRM", ga: "Google Ads", meta: "Meta Ads", rdm: "RD Marketing"};
const fonte = (...ks) => `<span class="src">${ks.map((k) => `<i class="${k}">${FONTE[k]}</i>`).join("")}</span>`;
const FORA_TV = new Set(["Aluska Gomes", "Lindiane Lima", "Cauã Sousa", "Elaine Fabíola", "Ellen Fernandes", "Ellen Clecia", "Larissa Gabrielly Felipe Araujo", "Jose Nascimento", "Rayane Melo", "Natália", "Vaneide Araújo da Silva", "Roseane Santos", "Daniele Gomes", "Adriano Macedo", "Adriano Macedo Alves"]); // atendentes de outros setores
const MESMO_AT = {"Vilani Gomes": "Vilani Gomes da Silva", "Magna": "Magna Fidelis", "Ildete Brito": "Ildete Brito Dantas"};
const RECEP = (r) => r.ini === "cliente" || r.ini === "bot";
let GA = null, MA = null, VENDAS = [], PL = {}, SEG = null, TELS = null;
const b64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
async function abrirSeg(senha) {
  if (!SEG || !senha || !crypto.subtle) return false;
  try {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveKey"]);
    const k = await crypto.subtle.deriveKey({name: "PBKDF2", salt: b64(SEG.sal), iterations: SEG.it, hash: "SHA-256"}, base, {name: "AES-GCM", length: 256}, false, ["decrypt"]);
    TELS = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: b64(SEG.iv)}, k, b64(SEG.ct))));
    for (const r of DADOS) if (r.i != null) r.tel = TELS[r.i] || "";
    try { localStorage.setItem("tv-senha", senha); } catch (e) {}
    return true;
  } catch (e) { return false; }
}
const urlRD = (r) => r.tel ? `https://app.tallos.com.br/app/chat/phone/${r.tel}` : "";
const urlConversa = (r) => PL.id && r.ab && PL.gids && PL.gids[r.ab] != null ? `https://docs.google.com/spreadsheets/d/${PL.id}/edit#gid=${PL.gids[r.ab]}&range=A${r.ln}` : "";
const INICIO = [["time", "Iniciada pelo time", "var(--blue)"], ["retorno", "Retorno do ativo", "#7b5fc4"], ["cliente", "Iniciada pelo cliente", "var(--green)"], ["bot", "Chegou pelo bot", "var(--amber)"]];
const INI_ROT = Object.fromEntries(INICIO.map(([k, l]) => [k, l])), SEM_INI = "(sem informação)";
const SEM_FONTE = "(sem fonte no CRM)";
const SEM_TAG = "(sem tag)", SEM_FUNIL = "(sem negociação no CRM)", SEM_CAMP = "(sem campanha no CRM)";

// "27/11/2026" -> número ordenável e Date
const iso = (d) => d.slice(6) + "-" + d.slice(3, 5) + "-" + d.slice(0, 2);
const dk = (d) => +iso(d).replace(/-/g, "");
const curto = (d) => d.slice(0, 5);

let DADOS = [], GERADO = "", REGRAS = "";
const S = {tab: "geral", de: "", ate: "", e: new Set(), a: new Set(), q: new Set(), t: new Set(), f: new Set(), c: new Set(), i: new Set(), o: new Set(), open: null, sort: {atendentes: ["total", -1], campanhas: ["contatos", -1], origens: ["contatos", -1], ativo: ["enviados", -1], ativoat: ["enviados", -1], ativotipo: ["total", -1], ativoet: ["enviados", -1], ativoneg: ["dk", -1], ativofunil: ["ord", 1], origconv: ["contatos", -1], origfonte: ["contatos", -1], gads: ["custo", -1], gadsd: ["dia", -1], meta: ["custo", -1], metad: ["dia", -1], metaad: ["custo", -1], fontes: ["contatos", -1], inicio: ["contatos", -1], recat: ["contatos", -1], drill: ["dk", -1]}, funil: ""};

function lerHash() {
  const t = S.tab;
  S.tab = ["geral", "origem", "gads", "meta", "atendentes", "motivos", "campanhas", "ativo"].includes(t) ? t : "geral";
}

function opcoes() {
  const conta = (f) => { const m = new Map(); for (const r of DADOS) for (const v of f(r)) m.set(v, (m.get(v) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
  return {
    e: ENTRADAS.map(([k, l]) => [k, l]),
    q: CLASSES.map(([k, l]) => [k, l]),
    i: INICIO.map(([k, l]) => [k, l]),
    a: conta((r) => [r.a || "(só bot / sem atendente)"]).map(([k]) => [k, k]),
    t: conta((r) => r.t.length ? r.t : [SEM_TAG]).map(([k]) => [k, k]),
    f: conta((r) => [r.fu || SEM_FUNIL]).map(([k]) => [k, k]),
    c: conta((r) => [r.c || SEM_CAMP]).map(([k]) => [k, k]),
    o: conta((r) => [r.fo || SEM_FONTE]).map(([k]) => [k, k])
  };
}

function filtrar(semPeriodo) {
  const de = S.de ? +S.de.replace(/-/g, "") : 0, ate = S.ate ? +S.ate.replace(/-/g, "") : 99999999;
  return DADOS.filter((r) => {
    if (!semPeriodo) { const k = dk(r.d); if (k < de || k > ate) return false; }
    if (S.e.size && !S.e.has(r.e)) return false;
    if (S.q.size && !S.q.has(r.q)) return false;
    if (S.i.size && !S.i.has(r.ini)) return false;
    if (S.a.size && !S.a.has(r.a || "(só bot / sem atendente)")) return false;
    if (S.t.size && !(r.t.length ? r.t : [SEM_TAG]).some((t) => S.t.has(t))) return false;
    if (S.f.size && !S.f.has(r.fu || SEM_FUNIL)) return false;
    if (S.c.size && !S.c.has(r.c || SEM_CAMP)) return false;
    if (S.o.size && !S.o.has(r.fo || SEM_FONTE)) return false;
    return true;
  });
}

function periodoAnterior() {
  if (!S.de || !S.ate) return null;
  const d0 = new Date(S.de + "T12:00:00"), d1 = new Date(S.ate + "T12:00:00");
  const dias = Math.round((d1 - d0) / 864e5) + 1;
  const f = (d) => d.toISOString().slice(0, 10);
  const a1 = new Date(d0); a1.setDate(a1.getDate() - 1);
  const a0 = new Date(a1); a0.setDate(a0.getDate() - dias + 1);
  return [f(a0), f(a1)];
}

function totais(rs) {
  const t = {contatos: rs.length, novos: 0, retornos: 0, escreveram: 0};
  for (const [k] of CLASSES) t[k] = 0;
  for (const r of rs) {
    if (r.e === "contato novo") t.novos++; else if (r.e === "retorno") t.retornos++;
    if (r.q in t) t[r.q]++;
  }
  t.escreveram = t.contatos - t.sem_texto_cliente;
  t.taxa = ratio(t.qualificado, t.escreveram);
  t.resposta = ratio(t.escreveram, t.contatos);
  return t;
}

/* ---------- filtros ---------- */
function msBotao(k, rotulo, todos) {
  const s = S[k], ops = opcoes()[k];
  const txt = !s.size ? todos : s.size === 1 ? (ops.find((o) => o[0] === [...s][0]) || [, [...s][0]])[1] : s.size + " selecionados";
  return `<div class="ms"><button class="fb ${s.size ? "on" : ""}" data-ms="${k}" aria-expanded="${S.open === k}"><span class="k">${esc(rotulo)}:</span> <b>${esc(txt)}</b> ▾</button>${S.open === k ? popup(k, ops) : ""}</div>`;
}
function popup(k, ops) {
  return `<div class="pop" role="dialog"><div class="acts"><button class="lnk" data-all="${k}">Todos</button><button class="lnk" data-none="${k}">Limpar</button></div>` +
    ops.map(([v, l]) => `<label><input type="checkbox" data-mv="${k}" value="${esc(v)}" ${S[k].has(v) ? "checked" : ""}><span>${esc(l)}</span></label>`).join("") + "</div>";
}
function desenharFiltros() {
  const dias = [...new Set(DADOS.map((r) => r.d))].sort((a, b) => dk(a) - dk(b));
  const min = dias.length ? iso(dias[0]) : "", max = dias.length ? iso(dias[dias.length - 1]) : "";
  $("#tv-filters").innerHTML = (OPT.periodo ? "" :
    `<select class="sel" id="tv-per" aria-label="Período"><option value="">Período</option><option value="ontem">Último dia</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="mes">Este mês</option><option value="tudo">Tudo</option></select>` +
    `<span class="dates"><input type="date" class="datei" id="tv-de" aria-label="De" min="${min}" max="${max}" value="${S.de}"> <span class="mut">a</span> <input type="date" class="datei" id="tv-ate" aria-label="Até" min="${min}" max="${max}" value="${S.ate}"></span>`) +
    msBotao("e", "Histórico no RD", "Todos") + msBotao("q", "Qualificação", "Todas") + msBotao("i", "Quem iniciou", "Todos") + msBotao("a", "Atendente", "Todos") + msBotao("t", "Tag", "Todas") + (DADOS.some((r) => r.fu) ? msBotao("f", "Funil (CRM)", "Todos") + msBotao("c", "Campanha (CRM)", "Todas") + (DADOS.some((r) => r.fo) ? msBotao("o", "Fonte (CRM)", "Todas") : "") : "") +
    `<button class="lnk" id="tv-clear">Limpar filtros</button><button class="lnk" id="tv-salvarf">Salvar filtro</button>` +
    (SALVOS().length ? `<select class="sel" id="tv-salvos" aria-label="Filtros salvos"><option value="">Filtros salvos</option>${SALVOS().map((x, i) => `<option value="${i}">${esc(x.nome)}</option>`).join("")}<option value="-">Apagar um filtro salvo…</option></select>` : "");
}
const CHAVES = ["e", "q", "a", "t", "f", "c", "i", "o"];
function SALVOS() { try { return JSON.parse(localStorage.getItem("bi-televendas-filtros") || "[]"); } catch (e) { return []; } }
function gravarSalvos(l) { try { localStorage.setItem("bi-televendas-filtros", JSON.stringify(l)); return true; } catch (e) { return false; } }
function salvarFiltro() {
  const nome = (prompt("Nome do filtro:") || "").trim(); if (!nome) return;
  const f = {nome, tab: S.tab, de: S.de, ate: S.ate}; for (const k of CHAVES) f[k] = [...S[k]];
  const l = SALVOS().filter((x) => x.nome !== nome); l.push(f);
  if (!gravarSalvos(l)) alert("O navegador não deixou salvar (modo anônimo ou dados bloqueados).");
  desenharFiltros();
}
function aplicarSalvo(f) {
  for (const k of CHAVES) S[k] = new Set(f[k] || []);
  if (!OPT.periodo) { S.de = f.de || ""; S.ate = f.ate || ""; }
  if (f.tab) S.tab = f.tab;
  desenhar();
}
function aplicarPeriodo(p) {
  const dias = [...new Set(DADOS.map((r) => r.d))].map(iso).sort();
  if (!dias.length) return;
  const max = dias[dias.length - 1], dmax = new Date(max + "T12:00:00");
  const menos = (n) => { const d = new Date(dmax); d.setDate(d.getDate() - n + 1); return d.toISOString().slice(0, 10); };
  if (p === "ontem") [S.de, S.ate] = [max, max];
  else if (p === "7") [S.de, S.ate] = [menos(7), max];
  else if (p === "30") [S.de, S.ate] = [menos(30), max];
  else if (p === "mes") [S.de, S.ate] = [max.slice(0, 8) + "01", max];
  else if (p === "tudo") [S.de, S.ate] = [dias[0], max];
}

/* ---------- telas ---------- */
function delta(atual, antes, bomSobe = true, pct = false) {
  if (antes == null || atual == null) return "";
  if (!pct && !antes) return "";
  const d = pct ? atual - antes : (atual - antes) / antes;
  if (!isFinite(d)) return "";
  const cls = Math.abs(d) < 0.005 ? "eq" : (d > 0) === bomSobe ? "up" : "dn";
  const txt = pct ? (d >= 0 ? "+" : "") + nf1.format(d * 100) + " p.p." : (d >= 0 ? "+" : "") + nf1.format(d * 100) + "%";
  return `<span class="dl ${cls}">${txt}</span>`;
}

function cartoes(t, a) {
  const c = (l, v, s, dl) => `<div class="card"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s} ${dl || ""}</div></div>`;
  return `<div class="cards">` +
    c("Entradas no Televendas", N(t.contatos), "contatos atendidos", a && delta(t.contatos, a.contatos)) +
    c("Contatos novos", N(t.novos), PC(ratio(t.novos, t.contatos)) + " das entradas", a && delta(t.novos, a.novos)) +
    c("Retornos", N(t.retornos), "já estavam na base", a && delta(t.retornos, a.retornos)) +
    c("Responderam", N(t.escreveram), PC(t.resposta) + " escreveram algo", a && delta(t.resposta, a.resposta, true, true)) +
    c("Qualificados", N(t.qualificado), "pediram valor, plano ou contratação", a && delta(t.qualificado, a.qualificado)) +
    c("Taxa de qualificação", PC(t.taxa), "sobre quem respondeu", a && delta(t.taxa, a.taxa, true, true)) +
    `</div>`;
}

function porDia(rs, campo, series) {
  const m = new Map();
  for (const r of rs) { if (!m.has(r.d)) m.set(r.d, {d: r.d, n: 0}); const o = m.get(r.d); o.n++; o[r[campo]] = (o[r[campo]] || 0) + 1; }
  return [...m.values()].sort((a, b) => dk(a.d) - dk(b.d));
}

function colunas(dias, series, id) {
  if (!dias.length) return `<div class="empty">Nenhum contato com esses filtros.</div>`;
  const max = Math.max(...dias.map((d) => d.n));
  return `<div class="days" id="${id}" role="img" aria-label="Contatos por dia">` + dias.map((d, i) =>
    `<div class="dcol" data-tipd="${id}|${i}"><span class="t">${N(d.n)}</span><div class="dstack" style="height:${(d.n / max * 100).toFixed(1)}%">` +
    series.map(([k, , c]) => d[k] ? `<span style="height:${(d[k] / d.n * 100).toFixed(2)}%;background:${c}"></span>` : "").join("") +
    `</div><span class="x">${curto(d.d)}</span></div>`).join("") + `</div>`;
}
const legenda = (series) => `<div class="leg">${series.map(([, l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join("")}</div>`;

// Total oficial do BI (CRM + RD Conversas) no mesmo período; só existe dentro do BI principal.
const res = () => OPT.host && S.de && S.ate ? OPT.host.resumo(S.de, S.ate) : null;

let TIPS = {};
function geral(rs, ant) {
  const dI = porDia(rs, "ini");
  TIPS = {di: [dI, INICIO]};
  const rec = rs.filter(RECEP), atv = rs.filter((r) => r.ini === "time"), ret = rs.filter((r) => r.ini === "retorno");
  const q = (l) => l.filter((r) => r.q === "qualificado").length, g = (l) => l.filter((r) => r.st === "ganha").length;
  const c = (l, v, sub, f) => `<div class="card"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${sub}</div><div>${f}</div></div>`;
  const frase = rs.length ? `${N(rs.length)} conversas no Televendas: ${N(rec.length)} em que o cliente procurou a Digna (${N(q(rec))} qualificadas), ${N(atv.length)} abertas pelo time (${N(q(atv))} qualificadas) e ${N(ret.length)} retornos dessas abordagens (${N(q(ret))} qualificadas).` : "Nenhum contato com esses filtros.";
  return `<div class="head"><h1>Funil completo do Televendas</h1><p class="mut">${esc(frase)} Cada número traz a fonte: <b>RD Conversas</b> diz como a conversa começou e o que o cliente escreveu, <b>RD Station CRM</b> diz onde a negociação está hoje, <b>Google Ads</b> diz quanto foi investido.</p></div>` +
    `<div class="cards">` +
    c("Conversas no Televendas", N(rs.length), "contatos por dia no setor", fonte("cv")) +
    c("Receptivo", drill(rec, rec.length, "Receptivo: todas as conversas"), "cliente ou bot começou a conversa", fonte("cv")) +
    c("Retorno do ativo", drill(rs.filter((r) => r.ini === "retorno"), rs.filter((r) => r.ini === "retorno").length, "Retorno do ativo"), "cliente respondeu nos dias seguintes à abordagem", fonte("cv")) +
    c("Ativo do time", drill(atv, atv.length, "Ativo: todas as conversas"), "atendente abriu a conversa", fonte("cv")) +
    c("Qualificados no RD Conversas", drill(rs.filter((r) => r.q === "qualificado"), q(rs), "Todos os qualificados"), `${N(q(rec))} receptivo · ${N(q(atv))} ativo · ${N(q(ret))} retorno${res() ? ` · com o CRM, sem repetir: ${N(res().qTot)}` : ""}`, fonte("cv")) +
    c("Com negociação", drill(rs.filter((r) => r.n), rs.filter((r) => r.n).length, "Conversas com negociação no CRM"), "telefone achado no CRM", fonte("crm")) +
    c("Ganhas hoje", drill(rs.filter((r) => r.st === "ganha"), g(rs), "Conversas com negociação ganha"), `${N(g(rec))} receptivo · ${N(g(atv))} ativo · ${N(g(ret))} retorno`, fonte("crm")) + `</div>` +
    `<div class="grid g2">` + funilTipo("Receptivo: o cliente procurou a Digna", rec) + funilTipo("Ativo: o time abriu a conversa", atv) + `</div>` +
    blocoGA(rs, rec) + quemIniciou(rs, dI) + limites();
}

function funilTipo(titulo, l) {
  const esc_ = l.filter((r) => r.r), ql = esc_.filter((r) => r.q === "qualificado"), ng = ql.filter((r) => r.n), ab = ng.filter((r) => r.st === "aberta" || r.st === "ganha"), gn = ab.filter((r) => r.st === "ganha"), gt = l.filter((r) => r.st === "ganha");
  const f = [["Conversas", l, "cv"], ["Cliente escreveu", esc_, "cv"], ["Qualificado", ql, "cv"], ["Qualificado com negociação no CRM", ng, "crm"], ["Negociação aberta ou ganha", ab, "crm"], ["Ganha", gn, "crm"]];
  return `<section class="box flat"><div class="bh"><h2>${titulo}</h2></div><div class="funnel">` +
    f.map(([nome, lista, k], i) => `<div class="fst"><span><b>${nome}</b> ${fonte(k)}${i ? `<br><span class="sm mut">${PC(ratio(lista.length, f[i - 1][1].length))} da etapa anterior</span>` : ""}</span><div class="bar" style="width:${l.length ? (lista.length / l.length * 100).toFixed(1) : 0}%"></div><span class="n">${drill(lista, lista.length, `${titulo}: ${nome}`)}</span></div>`).join("") +
    `</div><p class="sm mut">Cada etapa conta só quem passou pela anterior. As etapas do CRM usam a negociação mais recente do contato, como está hoje, o que não prova que a venda veio desta conversa. Somando também quem não se qualificou: ${N(l.filter((r) => r.n).length)} com negociação e ${gt.length ? drill(gt, gt.length, titulo + ": todas as ganhas") : 0} ganhas.</p></section>`;
}

function blocoGA(rs, rec) {
  if (!GA || !GA.ok || !GA.days) return `<section class="box"><div class="bh"><h2>Investimento em anúncios</h2>${fonte("ga")}</div><p class="mut sm">Os dados do Google Ads ainda não chegaram. Assim que a sincronização do BI principal rodar, o investimento aparece aqui.</p></section>`;
  const de = S.de || "0000", ate = S.ate || "9999";
  let custo = 0, cliques = 0, conv = 0; const porCamp = new Map();
  for (const [dia, linhas] of Object.entries(GA.days)) { if (dia < de || dia > ate) continue; for (const [id, cents, , cl, cv] of linhas) { if (OPT.host && !OPT.host.gInc(id)) continue; custo += cents / 100; cliques += cl; conv += cv; porCamp.set(id, (porCamp.get(id) || 0) + cents / 100); } }
  const R$ = (v) => v == null || !isFinite(v) ? "—" : v.toLocaleString("pt-BR", {style: "currency", currency: (GA.info && GA.info.moeda) || "BRL"});
  const anuncio = rec.filter((r) => /an[uú]ncio/i.test(r.o || ""));
  const c = (l, v, sub) => `<div class="card"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${sub}</div></div>`;
  const camps = [...porCamp].sort((a, b) => b[1] - a[1]).map(([id, v]) => `<div class="row"><span>${esc((GA.camps[id] || [id])[0])}</span><div class="track"><span style="width:${(v / Math.max(custo, 1) * 100).toFixed(1)}%;background:var(--green)"></span></div><span class="n">${R$(v)}</span></div>`).join("");
  return `<section class="box"><div class="bh"><h2>Investimento em anúncios no período</h2><span>${fonte("ga", "meta", "cv")}</span></div>` +
    `<div class="cards">` + (() => { const m = metaAgg(), mc = m.T.custo, v = vendasDigitais(rs), vg = vendasDigitais(rs, "google"), vm = vendasDigitais(rs, "meta");
      return c("Investido em anúncios", R$(custo + mc), `Google ${R$(custo)} · Meta ${R$(mc)}`) + c("Investido no Google Ads", R$(custo), `conta ${esc((GA.info && GA.info.conta) || "")}`) +
        c("Investido no Meta Ads", R$(mc), m.contas.map((a) => esc(a.info.name)).join(", ") || "sem dados") +
        c("Vendas de plano novo", v.length ? drill(v, v.length, "Vendas de plano novo (atribuídas ao digital)") : "0", "ganhas no CRM no período, funil Venda de plano") +
        (res() ? c("Custo de mídia por venda", R$(res().cmv), "Google + Meta ÷ vendas atribuídas ao digital") + c("Custo por qualificado", R$(res().cpq), `Google + Meta ÷ ${N(res().qTot)} qualificados (CRM + RD Conversas)`) :
          c("Custo de mídia por venda", R$(v.length ? (custo + mc) / v.length : null), "Google + Meta ÷ vendas de plano novo")) + c("Custo por conversa receptiva", R$(rec.length ? (custo + mc) / rec.length : null), `Google + Meta ÷ ${N(rec.length)} conversas em que o cliente procurou`); })() + c("Cliques", N(cliques), `${N(Math.round(conv))} conversões no Google Ads`) +
    c("Vieram de mensagem pronta de anúncio", N(anuncio.length), "identificados pelo texto da conversa") +
    (rs.some((r) => r.fo) ? (() => { const gg = rs.filter((r) => /google/i.test(r.fo || "")), gq = gg.filter((r) => r.q === "qualificado").length; return c("Leads com fonte Google no CRM", N(gg.length), `${N(gq)} qualificados · ${R$(gg.length ? custo / gg.length : null)} por lead`); })() : "") + `</div>` +
    (camps ? `<div class="rows">${camps}</div>` : `<p class="mut sm">Sem investimento no período.</p>`) +
    `<p class="sm mut">Investimento das contas do plano Digna (funil Venda de plano), ${OPT.host ? "só campanhas de captação, o mesmo valor da Visão geral" : "todas as campanhas"}. Venda de plano novo: toda negociação ganha no funil Venda de plano, pela data de fechamento no CRM. Todas são atribuídas ao digital, como os leads qualificados do Televendas. O detalhe por campanha e por dia está nas abas <a href="${OPT.solo ? "#" : "#google"}" ${OPT.solo ? `data-tab="gads"` : ""}>Google Ads</a> e <a href="${OPT.solo ? "#" : "#meta"}" ${OPT.solo ? `data-tab="meta"` : ""}>Meta Ads</a>.</p></section>`;
}

function gads(rs) {
  if (!GA || !GA.ok || !GA.days) return `<div class="head"><h1>Google Ads</h1></div><div class="note">Os dados do Google Ads ainda não chegaram.</div>`;
  const de = S.de || "0000", ate = S.ate || "9999";
  const R$ = (v) => v == null || !isFinite(v) ? "—" : v.toLocaleString("pt-BR", {style: "currency", currency: (GA.info && GA.info.moeda) || "BRL"});
  const T = {custo: 0, impr: 0, cliques: 0, conv: 0, todas: 0}, porCamp = new Map(), porDiaM = new Map();
  for (const [dia, linhas] of Object.entries(GA.days)) {
    if (dia < de || dia > ate) continue;
    for (const [id, cents, impr, cl, cv, tc] of linhas) {
      const v = {custo: cents / 100, impr, cliques: cl, conv: cv, todas: tc || 0};
      const cp = porCamp.get(id) || {custo: 0, impr: 0, cliques: 0, conv: 0, todas: 0}, dd = porDiaM.get(dia) || {custo: 0, impr: 0, cliques: 0, conv: 0, todas: 0};
      for (const k in v) { T[k] += v[k]; cp[k] += v[k]; dd[k] += v[k]; }
      porCamp.set(id, cp); porDiaM.set(dia, dd);
    }
  }
  const deriv = (x) => Object.assign(x, {ctr: ratio(x.cliques, x.impr), cpc: x.cliques ? x.custo / x.cliques : null, cpa: x.conv ? x.custo / x.conv : null, tconv: ratio(x.conv, x.cliques)});
  deriv(T);
  const camps = [...porCamp].map(([id, x]) => { const c = GA.camps[id] || [id, "", ""]; return deriv(Object.assign({nome: c[0], tipo: c[1], status: c[2]}, x)); });
  const dias = [...porDiaM].sort((a, b) => a[0].localeCompare(b[0])).map(([d, x]) => deriv(Object.assign({d}, x)));
  const rec = rs.filter(RECEP), qrec = rec.filter((r) => r.q === "qualificado").length, gg = rs.filter((r) => /google/i.test(r.fo || ""));
  const c = (l, v, sub) => `<div class="card"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${sub}</div></div>`;
  const max = Math.max(1, ...dias.map((x) => x.custo)), nf0 = (v) => N(Math.round(v * 10) / 10);
  const STAT = {ENABLED: "ativa", PAUSED: "pausada", REMOVED: "removida"};
  return `<div class="head"><h1>Google Ads</h1><p class="mut">${fonte("ga")} Tudo o que a conta ${esc((GA.info && GA.info.conta) || "")} (${esc((GA.info && GA.info.conta_id) || "")}) gastou e entregou no período filtrado. Dados atualizados em ${esc(((GA.info && GA.info.atualizado_em) || "").replace("T", " "))}. Os filtros de atendente, funil e qualificação não mudam estes números, só o período.</p></div>` +
    `<div class="cards">` + c("Investido", R$(T.custo), `${N(dias.length)} dias com veiculação`) + c("Impressões", N(T.impr), "vezes que o anúncio apareceu") + c("Cliques", N(T.cliques), `CTR ${PC(T.ctr)}`) +
    c("Custo por clique", R$(T.cpc), "média do período") + c("Conversões", nf0(T.conv), `${nf0(T.todas)} contando todas as ações`) + c("Custo por conversão", R$(T.cpa), `taxa de conversão ${PC(T.tconv)}`) + `</div>` +
    `<section class="box"><div class="bh"><h2>Resultado no Televendas</h2>${fonte("ga", "cv", "crm")}</div><div class="cards">` +
    c("Conversas receptivas", N(rec.length), `${R$(rec.length ? T.custo / rec.length : null)} de investimento por conversa`) + c("Qualificados receptivos", N(qrec), `${R$(qrec ? T.custo / qrec : null)} por qualificado`) +
    c("Leads com fonte Google no CRM", N(gg.length), `${N(gg.filter((r) => r.q === "qualificado").length)} qualificados`) +
    (() => { const v = vendasDigitais(rs, "google"); return c("Vendas de plano novo (fonte Google)", v.length ? drill(v, v.length, "Vendas com fonte Google") : "0", `custo por venda ${R$(v.length ? T.custo / v.length : null)}`); })() + `</div>` +
    `<p class="sm mut">O Google Ads conta as conversões que ele mesmo mede (cliques no WhatsApp, formulário ou ligação, conforme a configuração da conta). As conversas e os qualificados vêm do RD Conversas; a divisão do investimento por eles é uma conta de referência.</p></section>` +
    `<section class="box"><div class="bh"><h2>Investimento por dia</h2><span class="sm mut">passe o mouse para ver cliques e conversões</span></div><div class="days" role="img" aria-label="Investimento por dia">` +
    dias.map((x) => `<div class="dcol" title="${esc(`${x.d.slice(8)}/${x.d.slice(5, 7)}: ${R$(x.custo)} · ${N(x.impr)} impressões · ${N(x.cliques)} cliques · ${nf0(x.conv)} conversões`)}"><span class="t">${Math.round(x.custo)}</span><div class="dstack" style="height:${(x.custo / max * 100).toFixed(1)}%"><span style="height:100%;background:var(--green)"></span></div><span class="x">${x.d.slice(8)}/${x.d.slice(5, 7)}</span></div>`).join("") + `</div></section>` +
    `<section class="box"><div class="bh"><h2>Por campanha</h2></div>` + tabela("gads", camps, [["nome", "Campanha"], ["tipo", "Tipo"], ["status", "Status hoje", (v) => STAT[v] || esc(v)], ["custo", "Investido", R$], ["impr", "Impressões", N], ["cliques", "Cliques", N], ["ctr", "CTR", PC], ["cpc", "CPC", R$], ["conv", "Conversões", nf0], ["cpa", "Custo por conversão", R$]]) + `</section>` +
    `<section class="box"><div class="bh"><h2>Por dia</h2></div>` + tabela("gadsd", dias.reverse().map((x) => Object.assign(x, {dia: x.d})), [["dia", "Dia", (v) => `${v.slice(8)}/${v.slice(5, 7)}/${v.slice(0, 4)}`], ["custo", "Investido", R$], ["impr", "Impressões", N], ["cliques", "Cliques", N], ["ctr", "CTR", PC], ["cpc", "CPC", R$], ["conv", "Conversões", nf0], ["cpa", "Custo por conversão", R$]]) + `</section>`;
}

// Vendas de plano novo atribuídas ao digital: negociação ganha no funil Venda de plano com fonte paga no CRM (uma por negociação)
const DIGITAL = {google: /google/i, meta: /facebook|instagram|meta/i, outros: /busca paga|paid|referência|referencia|site|org[aâ]nica/i};
function vendasDigitais(rs, canal) {
  const re = canal ? DIGITAL[canal] : null, vistos = new Map();
  const lv = OPT.host ? OPT.host.vendas : VENDAS;
  if (OPT.host || lv.length) { const de = S.de || "0000", ate = S.ate || "9999"; rs = lv.filter((v) => v.iso >= de && v.iso <= ate); }
  // Regra do Televendas: toda venda de plano novo (ganha no funil Venda de plano) é atribuída ao digital.
  for (const r of rs) if (r.st === "ganha" && /venda de plano/i.test(r.fu || "") && r.n && (!re || re.test(r.fo || ""))) vistos.set(r.n, r);
  return [...vistos.values()];
}
const R$ = (v) => v == null || !isFinite(v) ? "—" : v.toLocaleString("pt-BR", {style: "currency", currency: "BRL"});

// Meta: só as contas do plano Digna (funil Venda de plano)
function metaContas() { return MA && MA.accounts ? Object.entries(MA.accounts).map(([k, a]) => Object.assign(a, {k})).filter((a) => /plano digna/i.test((a.info && a.info.name) || "") && a.days && Object.keys(a.days).length) : []; }
function metaAgg() {
  const de = S.de || "0000", ate = S.ate || "9999", z = () => ({custo: 0, impr: 0, cliques: 0, link: 0, leads: 0, conversas: 0});
  const T = z(), porCamp = new Map(), porDiaM = new Map(), porAd = new Map(), contas = metaContas();
  for (const a of contas) {
    const nm = a.names || {c: {}, s: {}, a: {}};
    for (const [dia, linhas] of Object.entries(a.days)) {
      if (dia < de || dia > ate) continue;
      for (const [ad, cents, impr, , cl, lk, ac] of linhas) {
        if (OPT.host && !OPT.host.mInc(a.k, ad)) continue; // só campanhas de captação, como no resto do BI
        const conj = (nm.a[ad] || [])[1], camp = (nm.s[conj] || [])[1], nome = nm.c[camp] || "(campanha sem nome)";
        const v = {custo: cents / 100, impr, cliques: cl, link: lk, leads: (ac && (ac.ld || ac.pl || ac.wl || ac.lg)) || 0, conversas: (ac && ac.mc) || 0};
        const act = a.info.id, gm = "https://adsmanager.facebook.com/adsmanager/manage/";
        const cp = porCamp.get(nome) || Object.assign(z(), {conta: a.info.name, url: camp ? `${gm}campaigns?act=${act}&selected_campaign_ids=${camp}` : ""}), dd = porDiaM.get(dia) || z();
        const pa = porAd.get(ad) || Object.assign(z(), {nome: (nm.a[ad] || [ad])[0] || ad, campanha: nome, conjunto: (nm.s[conj] || [""])[0], url: `${gm}ads?act=${act}&selected_ad_ids=${ad}`});
        for (const k in v) { T[k] += v[k]; cp[k] += v[k]; dd[k] += v[k]; pa[k] += v[k]; }
        porCamp.set(nome, cp); porDiaM.set(dia, dd); porAd.set(ad, pa);
      }
    }
  }
  return {T, porCamp, porDiaM, porAd, contas};
}

function metaAds(rs) {
  const {T, porCamp, porDiaM, porAd, contas} = metaAgg();
  if (!contas.length) return `<div class="head"><h1>Meta Ads</h1></div><div class="note">Os dados do Meta das contas do plano Digna ainda não chegaram.</div>`;
  const R$ = (v) => v == null || !isFinite(v) ? "—" : v.toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
  const deriv = (x) => Object.assign(x, {ctr: ratio(x.cliques, x.impr), cpc: x.link ? x.custo / x.link : null, cpl: x.leads ? x.custo / x.leads : null, cpm: x.impr ? x.custo / x.impr * 1000 : null});
  deriv(T);
  const camps = [...porCamp].map(([nome, x]) => deriv(Object.assign({nome}, x)));
  const ads = [...porAd.values()].map(deriv);
  const dias = [...porDiaM].sort((a, b) => a[0].localeCompare(b[0])).map(([d, x]) => deriv(Object.assign({d, dia: d}, x)));
  const rec = rs.filter(RECEP), qrec = rec.filter((r) => r.q === "qualificado").length, fb = rs.filter((r) => /facebook|instagram|meta/i.test(r.fo || ""));
  const c = (l, v, sub) => `<div class="card"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${sub}</div></div>`;
  const max = Math.max(1, ...dias.map((x) => x.custo));
  const cols = [["custo", "Investido", R$], ["impr", "Impressões", N], ["link", "Cliques no link", N], ["ctr", "CTR", PC], ["cpc", "Custo por clique", R$], ["leads", "Leads", N], ["cpl", "Custo por lead", R$], ["conversas", "Conversas iniciadas", N]];
  return `<div class="head"><h1>Meta Ads</h1><p class="mut">${fonte("meta")} Tudo o que as contas ${contas.map((a) => esc(a.info.name)).join(" e ")} gastaram e entregaram no período filtrado (funil Venda de plano). Os filtros de atendente, funil e qualificação não mudam estes números, só o período.</p></div>` +
    `<div class="cards">` + c("Investido", R$(T.custo), `${N(dias.length)} dias com veiculação`) + c("Impressões", N(T.impr), `CPM ${R$(T.cpm)}`) + c("Cliques no link", N(T.link), `CTR ${PC(T.ctr)} · ${R$(T.cpc)} por clique`) +
    c("Leads no Meta", N(T.leads), `${R$(T.cpl)} por lead`) + c("Conversas iniciadas", N(T.conversas), "mensagens pelo anúncio") + `</div>` +
    `<section class="box"><div class="bh"><h2>Resultado no Televendas</h2>${fonte("meta", "cv", "crm")}</div><div class="cards">` +
    c("Contatos com fonte Facebook no CRM", N(fb.length), `${N(fb.filter((r) => r.q === "qualificado").length)} qualificados · ${R$(fb.length ? T.custo / fb.length : null)} por contato`) +
    c("Qualificados receptivos", N(qrec), `${R$(qrec ? T.custo / qrec : null)} de investimento Meta por qualificado`) +
    (() => { const v = vendasDigitais(rs, "meta"); return c("Vendas de plano novo (fonte Facebook)", v.length ? drill(v, v.length, "Vendas com fonte Facebook") : "0", `custo por venda ${R$(v.length ? T.custo / v.length : null)}`); })() + `</div></section>` +
    `<section class="box"><div class="bh"><h2>Investimento por dia</h2><span class="sm mut">passe o mouse para ver os detalhes</span></div><div class="days" role="img" aria-label="Investimento Meta por dia">` +
    dias.map((x) => `<div class="dcol" title="${esc(`${x.d.slice(8)}/${x.d.slice(5, 7)}: ${R$(x.custo)} · ${N(x.impr)} impressões · ${N(x.link)} cliques no link · ${N(x.leads)} leads`)}"><span class="t">${Math.round(x.custo)}</span><div class="dstack" style="height:${(x.custo / max * 100).toFixed(1)}%"><span style="height:100%;background:#4a5fd0"></span></div><span class="x">${x.d.slice(8)}/${x.d.slice(5, 7)}</span></div>`).join("") + `</div></section>` +
    `<section class="box"><div class="bh"><h2>Por campanha</h2></div>` + tabela("meta", camps, [["nome", "Campanha", (v, r) => r.url ? `<a href="${r.url}" target="_blank" rel="noopener">${esc(v)} ↗</a>` : esc(v)], ["conta", "Conta"], ...cols]) + `</section>` +
    `<section class="box"><div class="bh"><h2>Por anúncio</h2><span class="sm mut">clique no nome para abrir o anúncio no Gerenciador de Anúncios</span></div>` + tabela("metaad", ads, [["nome", "Anúncio", (v, r) => `<a href="${r.url}" target="_blank" rel="noopener">${esc(v)} ↗</a>`], ["campanha", "Campanha"], ["conjunto", "Conjunto"], ...cols]) + `</section>` +
    `<section class="box"><div class="bh"><h2>Por dia</h2></div>` + tabela("metad", dias, [["dia", "Dia", (v) => `${v.slice(8)}/${v.slice(5, 7)}/${v.slice(0, 4)}`], ...cols]) + `</section>`;
}

function limites() {
  return `<details class="def box"><summary>O que cada fonte cobre e o que ainda falta</summary><ul class="lim">` +
    `<li>${fonte("cv")} Só conversas que chegaram à fila do Televendas. Uma linha por contato por dia. Quem iniciou é quem escreveu primeiro no dia. Conversas que ficaram só no bot ainda não entram.</li>` +
    `<li>${fonte("crm")} Cruzado pelo telefone (DDD e últimos 8 dígitos) com as 10 mil negociações mais recentes. Etapa, status e motivo de perda são os de hoje, da negociação mais recente do contato.</li>` +
    `<li>${fonte("ga")} Investimento diário por campanha da conta do plano Digna. Não liga clique a conversa.</li>` +
    `<li>${fonte("rdm")} Por enquanto entra pelo CRM: a fonte da negociação e os campos de marketing (UTMs, origem, conversão) que a integração RD Marketing → CRM grava. A API do RD Marketing ainda não está ligada.</li>` +
    `<li>Anúncios do Meta: o nome da campanha não vem pelo RD Conversas. Só dá para saber que veio de anúncio pela mensagem pronta.</li></ul></details>` + definicoes();
}

// Origem das conversas: de onde veio cada conversa e como ela começou.
function origemConversas(rs) {
  const nomeOrigem = (r) => r.o || "Sem origem identificada";
  const linha = (nome, l) => {
    const esc_ = l.filter((r) => r.r), q = l.filter((r) => r.q === "qualificado"), ng = l.filter((r) => r.n), gn = l.filter((r) => r.st === "ganha");
    return {nome, lista: l, contatos: l.length, rec: l.filter(RECEP), ret: l.filter((r) => r.ini === "retorno"), atv: l.filter((r) => r.ini === "time"), esc: esc_, q, ng, gn, taxa: ratio(esc_.length, l.length), taxaq: ratio(q.length, esc_.length)};
  };
  const grupo = (chave) => { const m = new Map(); for (const r of rs) { const k = chave(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return [...m].map(([k, l]) => linha(k, l)); };
  const D = (campo, rotulo) => (v, r) => drill(r[campo], r[campo].length, `${r.nome}: ${rotulo}`);
  const cols = [["contatos", "Conversas", (v, r) => drill(r.lista, v, `${r.nome}: conversas`)], ["nrec", "Receptivo", D("rec", "receptivo")], ["natv", "Ativo do time", D("atv", "ativo")], ["nret", "Retorno do ativo", D("ret", "retorno do ativo")],
    ["nesc", "Cliente escreveu", D("esc", "cliente escreveu")], ["taxa", "Taxa de resposta", PC], ["nq", "Qualificados", D("q", "qualificados")], ["taxaq", "Qualificados / escreveram", PC],
    ["nng", "Com negociação no CRM", D("ng", "com negociação")], ["ngn", "Ganhas", D("gn", "ganhas")]];
  const num = (l) => l.map((x) => Object.assign(x, {nrec: x.rec.length, nret: x.ret.length, natv: x.atv.length, nesc: x.esc.length, nq: x.q.length, nng: x.ng.length, ngn: x.gn.length}));
  const t = linha("Total", rs);
  const c = (l, v, sub, f) => `<div class="card"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${sub}</div><div>${f}</div></div>`;
  const por = num(grupo(nomeOrigem)), porFonte = num(grupo((r) => r.fo || (r.n ? "(negociação sem fonte)" : "(sem negociação no CRM)")));
  const dO = porDia(rs, "ini"); TIPS = {oi: [dO, INICIO]};
  return `<div class="head"><h1>Origem das conversas</h1><p class="mut">De onde veio cada conversa do Televendas e como ela começou. Origem é identificada pela conversa e pelas tags do RD Conversas; fonte é a da negociação no RD Station CRM. Todos os números abrem a lista com a conversa e a negociação.</p></div>` +
    `<div class="cards">` + c("Conversas", drill(rs, rs.length, "Todas as conversas"), "no período", fonte("cv")) + c("Receptivo", drill(t.rec, t.rec.length, "Receptivo"), "cliente ou bot começou", fonte("cv")) +
    c("Ativo do time", drill(t.atv, t.atv.length, "Ativo do time"), "atendente abriu", fonte("cv")) + c("Retorno do ativo", drill(t.ret, t.ret.length, "Retorno do ativo"), "respondeu nos dias seguintes", fonte("cv")) + c("Qualificados", drill(t.q, t.q.length, "Qualificados"), PC(t.taxaq) + " de quem escreveu", fonte("cv")) + `</div>` +
    `<section class="box"><div class="bh"><h2>Por origem da conversa</h2><span>${fonte("cv", "crm")}</span></div>` + tabela("origconv", por, [["nome", "Origem"], ...cols]) + `</section>` +
    `<section class="box"><div class="bh"><h2>Por fonte no CRM</h2><span>${fonte("crm", "rdm")}</span></div>` + tabela("origfonte", porFonte, [["nome", "Fonte no CRM"], ...cols]) + `</section>` +
    `<section class="box flat"><div class="bh"><h2>Como as conversas começaram, por dia</h2>${legenda(INICIO)}</div>${colunas(dO, INICIO, "oi")}</section>` + definicoes();
}

function receptivo(rs) {
  const rec = rs.filter(RECEP), t = totais(rec);
  const dQ = porDia(rec, "q"); TIPS = {rq: [dQ, CLASSES]};
  const comoChegou = (r) => ({"Campanha plano novo": "Respondeu campanha plano novo", "Disparo reativação": "Respondeu disparo de reativação", "Digna Pet": "Respondeu campanha Digna Pet"})[r.o] || r.o || "Sem origem identificada";
  const o = agrupar(rec, comoChegou);
  const c = (l, v, sub, f) => `<div class="card"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${sub}</div><div>${f}</div></div>`;
  return `<div class="head"><h1>Receptivo: quando o cliente procura a Digna</h1><p class="mut">Conversas em que o cliente (ou o bot, antes de um atendente) escreveu primeiro no dia, sem ter sido abordado pelo time nos 7 dias anteriores (esses aparecem como retorno do ativo). É aqui que a qualificação mostra o interesse de quem chega.</p></div>` +
    `<div class="cards">` + c("Conversas", N(t.contatos), "cliente ou bot começou", fonte("cv")) + c("Primeira conversa no RD", N(t.novos), "contato criado no dia", fonte("cv")) + c("Já conversou antes", N(t.retornos), "contato já existia no RD", fonte("cv")) +
    c("Qualificados", N(t.qualificado), PC(t.taxa) + " de quem escreveu", fonte("cv")) + c("Ganhas hoje", N(rec.filter((r) => r.st === "ganha").length), "status atual no CRM", fonte("crm")) + `</div>` +
    `<section class="box"><div class="bh"><h2>Como o cliente chegou</h2><span>${fonte("cv")} <button class="btn pr" data-csv="origens">Baixar CSV</button></span></div>` + tabela("origens", o, [["nome", "Como chegou"], ...COLS]) +
    `<p class="sm mut">"Respondeu campanha" quer dizer que o cliente escreveu primeiro no dia, mas a conversa tem marca de uma campanha do time. "Chegou por conta própria" é quem escreveu sem sinal de campanha ou anúncio.</p></section>` +
    (rs.some((r) => r.fo || r.mk) ? `<section class="box"><div class="bh"><h2>Fonte do lead no CRM</h2><span>${fonte("crm", "rdm")}</span></div>` + tabela("fontes", agrupar(rec, (r) => r.fo || (r.n ? "(negociação sem fonte)" : "(sem negociação no CRM)")), [["nome", "Fonte no CRM"], ...COLS]) +
      `<p class="sm mut">A fonte é preenchida no CRM, à mão ou pela integração com o RD Marketing, na negociação mais recente do contato.</p></section>` : "") +
    `<section class="box"><div class="bh"><h2>Por atendente</h2><span>${fonte("cv")} <button class="btn pr" data-csv="recat">Baixar CSV</button></span></div>` + tabela("recat", agrupar(rec, (r) => r.a || "(sem atendente)").map((x) => ({...x, ganhas: x.lista.filter((r) => r.st === "ganha").length})), [["nome", "Atendente"], ...COLS, ["ganhas", "Ganhas no CRM", (v, r) => drill(r.lista.filter((x) => x.st === "ganha"), v, `${r.nome}: ganhas`)]]) +
      `<p class="sm mut">Só as conversas em que o cliente ou o bot começou, sem abordagem do time nos 7 dias anteriores. Atendente é quem atendeu a conversa no dia.</p></section>` +
`<section class="box flat"><div class="bh"><h2>Qualificação por dia</h2>${legenda(CLASSES)}</div>${colunas(dQ, CLASSES, "rq")}</section>` + definicoes();
}

function quemIniciou(rs, dI) {
  const linhas = INICIO.map(([k, l]) => {
    const g = rs.filter((r) => r.ini === k), resp = g.filter((r) => r.r).length, q = g.filter((r) => r.q === "qualificado").length;
    return {nome: l, contatos: g.length, part: ratio(g.length, rs.length), resp, taxa: ratio(resp, g.length), qual: q, taxaq: ratio(q, g.length)};
  });
  const cols = [["nome", "Quem iniciou"], ["contatos", "Conversas", N], ["part", "% do total", PC], ["resp", "Cliente respondeu", N], ["taxa", "Taxa de resposta", PC], ["qual", "Qualificados", N], ["taxaq", "Qualificados / conversas", PC]];
  return `<div class="grid g2" style="margin-top:14px">` +
    `<section class="box flat"><div class="bh"><h2>Quem iniciou a conversa, por dia</h2>${legenda(INICIO)}</div>${colunas(dI, INICIO, "di")}</section>` +
    `<section class="box"><div class="bh"><h2>Por quem iniciou</h2><span class="sm mut">time: o atendente escreveu primeiro no dia · retorno: o cliente respondeu nos 7 dias depois de uma abordagem do time · cliente: escreveu primeiro sem abordagem recente · bot: começou no robô</span></div>${tabela("inicio", linhas, cols)}</section></div>`;
}

function tabela(id, linhas, cols) {
  const [sc, sd] = S.sort[id];
  const vv = (o) => Array.isArray(o[sc]) ? o[sc].length : (o[sc] ?? -1);
  linhas.sort((x, y) => typeof x[sc] === "string" ? sd * x[sc].localeCompare(y[sc]) : sd * (vv(x) - vv(y)));
  return `<div class="scroll"><table><thead><tr>${cols.map(([k, l]) => `<th data-sort="${id}|${k}" class="${k === sc ? "on" : ""}">${l}${k === sc ? (sd < 0 ? " ↓" : " ↑") : ""}</th>`).join("")}</tr></thead><tbody>` +
    linhas.map((r) => `<tr>${cols.map(([k, , f]) => `<td>${f ? f(r[k], r) : esc(r[k])}</td>`).join("")}</tr>`).join("") + `</tbody></table></div>`;
}

function agrupar(rs, chave) {
  const m = new Map();
  for (const r of rs) for (const k of [].concat(chave(r))) { if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return [...m].map(([k, lista]) => { const t = totais(lista); return {lista, nome: k, rec: lista.filter(RECEP).length, atv: lista.filter((r) => r.ini === "time").length, contatos: t.contatos, novos: t.novos, retornos: t.retornos, escreveram: t.escreveram, qualificados: t.qualificado, nao: t.nao_qualificado, revisar: t.revisar, excluidos: t.excluido, sem: t.sem_texto_cliente, taxa: t.taxa, resposta: t.resposta}; });
}
const COLS = [["contatos", "Conversas", (v, r) => r.lista ? drill(r.lista, v, `${r.nome}: conversas`) : N(v)], ["novos", "1ª conversa no RD", N], ["retornos", "Já conversou", N], ["resposta", "Escreveram", PC], ["qualificados", "Qualificados", (v, r) => r.lista ? drill(r.lista.filter((x) => x.q === "qualificado"), v, `${r.nome}: qualificados`) : N(v)], ["taxa", "Taxa", PC], ["nao", "Não qualif.", N], ["revisar", "Revisar", N], ["excluidos", "Excluídos", N], ["sem", "Sem texto", N]];

function atendentes(rs) {
  const g = agrupar(rs, (r) => r.a || "(só bot / sem atendente)");
  const lin = g.map((x) => { const L = x.lista, by = (k) => L.filter((r) => r.ini === k), tm = by("time"), cl = by("cliente"), bt = by("bot"), rt = by("retorno"), resp = tm.filter((r) => r.r), q = L.filter((r) => r.q === "qualificado");
    return {lista: L, nome: x.nome, total: L.length, tm, cl, bt, rt, resp, q, recebidas: cl.length + bt.length + rt.length, iniciadas: tm.length, taxa: ratio(resp.length, tm.length), qtm: tm.filter((r) => r.q === "qualificado").length, qrec: q.length - tm.filter((r) => r.q === "qualificado").length, qualificados: q.length}; });
  const D = (k, t) => (v, r) => drill(r[k], r[k].length, `${r.nome}: ${t}`);
  const top = [...lin].sort((a, b) => b.total - a.total).slice(0, 15), max = Math.max(1, ...top.map((x) => x.total));
  return `<div class="head"><h1>Atendentes</h1><p class="mut">Quantas conversas cada atendente abriu e quantas recebeu. Cada contato por dia conta uma vez, para o primeiro atendente da conversa. Clique nos números para abrir as conversas. Fonte: RD Conversas.</p></div>` +
    `<section class="box"><div class="bh"><h2>Iniciadas e recebidas por atendente</h2>${legenda(INICIO)}</div><div class="rows">` +
    top.map((x) => `<div class="row"><span>${esc(x.nome)}</span><div class="track" style="width:${(x.total / max * 100).toFixed(1)}%">${INICIO.map(([k, , c]) => { const v = {time: x.tm, retorno: x.rt, cliente: x.cl, bot: x.bt}[k].length; return v ? `<span title="${v}" style="width:${(v / x.total * 100).toFixed(1)}%;background:${c}"></span>` : ""; }).join("")}</div><span class="n">${N(x.iniciadas)} iniciadas · ${N(x.recebidas)} recebidas</span></div>`).join("") +
    `</div></section><section class="box"><div class="bh"><h2>Todos os atendentes</h2><button class="btn pr" data-csv="atendentes">Baixar CSV</button></div>` +
    tabela("atendentes", lin, [["nome", "Atendente"], ["total", "Conversas", D("lista", "conversas")], ["iniciadas", "Iniciadas pelo atendente", D("tm", "iniciadas")], ["resp", "Responderam", D("resp", "responderam ao ativo")], ["taxa", "Taxa de resposta", PC], ["recebidas", "Recebidas", (v, r) => drill([...r.cl, ...r.bt, ...r.rt], v, `${r.nome}: recebidas`)], ["cl", "Cliente escreveu", D("cl", "cliente escreveu primeiro")], ["bt", "Via bot", D("bt", "chegaram pelo bot")], ["rt", "Retorno do ativo", D("rt", "retorno do ativo")], ["qualificados", "Qualificados", D("q", "qualificados")], ["qtm", "Qualif. no ativo", N], ["qrec", "Qualif. no recebido", N]]) +
    `<p class="sm mut">Recebidas = cliente escreveu primeiro + chegou pelo bot + retorno do ativo (cliente escreveu até 7 dias depois de uma abordagem do time).</p></section>`;
}

function motivos(rs) {
  const blocos = CLASSES.filter(([k]) => k !== "sem_texto_cliente").map(([k, l, c]) => {
    const m = new Map();
    for (const r of rs) if (r.q === k) { const nome = (r.m || "(sem motivo)").replace(/^[^:]*:\s*/, "").replace(/"/g, "") || r.m; m.set(nome, (m.get(nome) || 0) + 1); }
    const lista = [...m].sort((a, b) => b[1] - a[1]).slice(0, 12), max = Math.max(1, ...lista.map((x) => x[1]));
    const total = [...m.values()].reduce((a, b) => a + b, 0);
    return `<section class="box flat"><div class="bh"><h2>${l}</h2><span class="sm mut">${N(total)} contatos</span></div>` +
      (lista.length ? `<div class="rows">${lista.map(([n, v]) => `<div class="row"><span>${esc(n)}</span><div class="track"><span style="width:${(v / max * 100).toFixed(1)}%;background:${c}"></span></div><span class="n">${N(v)}</span></div>`).join("")}</div>` : `<p class="mut sm">Nenhum contato.</p>`) + `</section>`;
  });
  return `<div class="head"><h1>Motivos da qualificação</h1><p class="mut">A palavra ou regra que decidiu cada classe. Ajuda a ver o que os leads pedem e por que contatos ficam de fora.</p></div><div class="grid g2">${blocos.join("")}</div>`;
}

function campanhas(rs) {
  const g = agrupar(rs, (r) => r.t.length ? r.t : [SEM_TAG]);
  const o = agrupar(rs, (r) => r.o || "Sem origem identificada");
  return `<div class="head"><h1>Tags do RD Conversas</h1><p class="mut">As tags do contato no RD Conversas no dia da coleta, com receptivo e ativo juntos. Um contato com várias tags aparece em cada uma, então a soma passa do total. Para a origem do lead, veja a aba Receptivo.</p></div>` +

    `<section class="box"><div class="bh"><h2>Resultado por tag</h2><button class="btn pr" data-csv="campanhas">Baixar CSV</button></div>` +
    tabela("campanhas", g, [["nome", "Tag"], ...COLS]) + `</section>`;
}

let DRILL = [];
const drill = (lista, n, titulo) => { DRILL.push({lista, titulo}); return `<button class="drill" data-drill="${DRILL.length - 1}" title="Ver a lista e abrir cada conversa e negociação">${N(n ?? lista.length)}</button>`; };
const urlNeg = (n) => `https://crm.rdstation.com/app/deals/${encodeURIComponent(n)}`;
function abrirDrill(i) {
  const d = DRILL[+i]; if (!d) return;
  const todas = d.lista.map((r) => ({dk: dk(r.d), campanha: r.c || SEM_CAMP, ord: r.et || "99", etapa: semOrdem(r.et) || "—", status: r.st || "sem negociação", resp: r.r ? "sim" : "não", fonte: r.fo || "(sem fonte)", mp: r.mp || (r.st === "perdida" ? "(sem motivo)" : ""), fo: [r.fo, r.mk].filter(Boolean).join(" · "), conv: urlConversa(r), rd: urlRD(r), ini: INI_ROT[r.ini] || (r.ab ? "" : "venda no CRM"), qual: QL[r.q] || r.q || "", at: r.a || "", n: r.n}));
  const FD = [["etapa", "Etapa", "todas"], ["status", "Status", "todos"], ["qual", "Qualificação", "todas"], ["resp", "Respondeu", "todos"], ["campanha", "Campanha", "todas"], ["fonte", "Fonte", "todas"], ["mp", "Motivo de perda", "todos"], ["at", "Atendente", "todos"], ["ini", "Quem iniciou", "todos"]];
  d.f = d.f || {};
  const passa = (x, salvo) => FD.every(([k]) => k === salvo || !d.f[k] || x[k] === d.f[k]);
  const lin = todas.filter((x) => passa(x));
  const opcoes = (k) => { const m = new Map(); for (const x of todas) if (passa(x, k) && x[k] !== "") m.set(x[k], (m.get(x[k]) || 0) + 1); const l = [...m]; return k === "etapa" ? l.sort((p, q) => (todas.find((x) => x.etapa === p[0]).ord).localeCompare(todas.find((x) => x.etapa === q[0]).ord, "pt", {numeric: true})) : l.sort((p, q) => q[1] - p[1]); };
  const filtros = FD.map(([k, l, t]) => { const o = opcoes(k); if (o.length < 2 && !d.f[k]) return ""; return `<select class="sel" data-df="${k}" aria-label="${l}"><option value="">${l}: ${t}</option>${o.map(([v, n]) => `<option value="${esc(v)}" ${v === d.f[k] ? "selected" : ""}>${l}: ${esc(v)} (${N(n)})</option>`).join("")}</select>`; }).join("");
  d.visiveis = lin;
  const com = lin.filter((x) => x.n);
  const motivos = new Map(); for (const x of lin) if (x.status === "perdida") motivos.set(x.mp, (motivos.get(x.mp) || 0) + 1);
  $("#tv-drill").innerHTML = `<div class="dbox" role="dialog" aria-modal="true"><div class="bh"><h2>${esc(d.titulo)}</h2><button class="lnk" data-fechar>Fechar ✕</button></div>` +
    `<p class="sm mut">${N(lin.length)} contatos, ${N(com.length)} com negociação no RD Station CRM. "Conversa" abre a linha na planilha do Televendas, com o texto e o contato (precisa estar logado no Google com acesso à planilha). "Abrir todas" abre uma aba por negociação: se o navegador bloquear, permita pop-ups para esta página.</p>` +
    `<div class="chips">${filtros}${Object.values(d.f).some(Boolean) ? `<button class="lnk" data-dflimpar>Limpar filtros</button>` : ""}</div>` +
    (motivos.size ? `<p class="sm"><b>Motivos de perda:</b> ${[...motivos].sort((a, b) => b[1] - a[1]).map(([m, n]) => `${esc(m)} (${N(n)})`).join(" · ")}</p>` : "") +
    `<div class="chips"><button class="btn pr" data-abrirtodas>Abrir todas (${N(com.length)})</button><button class="btn" data-copiar>Copiar links</button></div>` +
    tabela("drill", lin, [["dk", "Dia", (v) => String(v).slice(6, 8) + "/" + String(v).slice(4, 6)], ["campanha", "Campanha no CRM"], ["fo", "Fonte e marketing (CRM)"], ["etapa", "Etapa"], ["status", "Status"], ["mp", "Motivo de perda"], ["qual", "Qualificação"], ["resp", "Respondeu"], ["at", "Atendente"],
      ["ini", "Quem iniciou"], ["rd", "RD Conversas", (v) => v ? `<a href="${v}" target="_blank" rel="noopener">abrir ↗</a>` : (SEG && !TELS ? `<a href="#" data-tvsenha="1">🔒 senha</a>` : "—")], ["conv", "Planilha", (v) => v ? `<a href="${v}" target="_blank" rel="noopener">ver ↗</a>` : "—"],
      ["n", "Negociação", (v) => v ? `<a href="${urlNeg(v)}" target="_blank" rel="noopener">abrir ↗</a>` : "—"]]) + `</div>`;
  $("#tv-drill").dataset.i = i; $("#tv-drill").hidden = false;
}

function grupoAtivo(rs, chave) {
  const m = new Map();
  for (const r of rs) for (const k of [].concat(chave(r))) { if (!m.has(k)) m.set(k, {nome: k, enviados: 0, responderam: 0, qualificados: 0, abertas: 0, ganhas: 0, perdidas: 0, lista: []}); const o = m.get(k); o.enviados++; if (r.r) { o.responderam++; o.lista.push(r); } if (r.q === "qualificado") o.qualificados++; if (r.st === "ganha") o.ganhas++; else if (r.st === "perdida") o.perdidas++; else if (r.st === "aberta") o.abertas++; }
  return [...m.values()].map((o) => ({...o, taxa: ratio(o.responderam, o.enviados), taxaq: ratio(o.qualificados, o.enviados), taxag: ratio(o.ganhas, o.enviados)}));
}
const COLS_ATIVO = [["enviados", "Conversas iniciadas", N], ["responderam", "Responderam", (v, r) => drill(r.lista, v, `Responderam: ${semOrdem(r.nome)}`)], ["taxa", "Taxa de resposta", PC], ["qualificados", "Qualificados", N], ["abertas", "Negociações abertas", N], ["ganhas", "Ganhas", N], ["perdidas", "Perdidas", N], ["taxag", "Ganhas / iniciadas", PC]];

const QL = {qualificado: "Qualificado", nao_qualificado: "Não qualificado", revisar: "Revisar", excluido: "Excluído", sem_texto_cliente: "Sem texto"};
function listaNegociacoes(at) {
  const lin = at.filter((r) => r.r).map((r) => ({dia: r.d, dk: dk(r.d), campanha: r.c || "(sem campanha no CRM)", etapa: semOrdem(r.et) || "—", status: r.st || "sem negociação", qual: QL[r.q] || r.q || "", at: r.a || "", n: r.n}));
  return `<section class="box"><div class="bh"><h2>Quem respondeu, com a negociação</h2><span class="sm mut">${N(lin.length)} contatos · o link abre a negociação no RD Station CRM (precisa estar logado)</span></div>` +
    tabela("ativoneg", lin, [["dk", "Dia", (v) => String(v).slice(6, 8) + "/" + String(v).slice(4, 6)], ["campanha", "Campanha no CRM"], ["etapa", "Etapa"], ["status", "Status"], ["qual", "Qualificação"], ["at", "Atendente"],
      ["n", "Negociação", (v) => v ? `<a href="https://crm.rdstation.com/app/deals/${encodeURIComponent(v)}" target="_blank" rel="noopener">abrir ↗</a>` : "—"]]) + `</section>`;
}

const semOrdem = (e) => (e || "").replace(/^\d+\.\s*/, "");
function porFunil(at) {
  const funis = [...new Set(at.map((r) => r.fu).filter(Boolean))].sort((a, b) => at.filter((r) => r.fu === b).length - at.filter((r) => r.fu === a).length);
  if (!funis.length) return "";
  return funis.map((fn) => blocoFunil(fn, at.filter((r) => r.fu === fn))).join("");
}
function blocoFunil(fn, doFunil) {
  const etapas = grupoAtivo(doFunil, (r) => r.et || "99. (sem etapa)").sort((a, b) => a.nome.localeCompare(b.nome, "pt", {numeric: true}));
  const max = Math.max(1, ...etapas.map((x) => x.enviados));
  const seg = (v, tot, cor) => v ? `<span style="width:${(v / tot * 100).toFixed(1)}%;background:${cor}"></span>` : "";
  return `<section class="box"><div class="bh"><h2>Funil: ${esc(fn)}</h2><span class="sm mut">${N(doFunil.length)} conversas · etapas na ordem do funil · barra: abertas, ganhas e perdidas</span></div>` +
    `<div class="rows">` + etapas.map((x) => `<div class="row"><span>${esc(semOrdem(x.nome))}</span><div class="track" style="width:${(x.enviados / max * 100).toFixed(1)}%">${seg(x.abertas, x.enviados, "var(--blue)")}${seg(x.ganhas, x.enviados, "var(--green)")}${seg(x.perdidas, x.enviados, "var(--amber)")}</div><span class="n">${N(x.enviados)} · ${drill(x.lista, x.responderam, `Responderam: ${semOrdem(x.nome)}`)} resp.</span></div>`).join("") + `</div>` +
    tabela("ativofunil", etapas.map((x) => ({...x, nome: semOrdem(x.nome), ord: x.nome})), [["nome", "Etapa"], ...COLS_ATIVO]) + `</section>`;
}

function linhaResposta(at) {
  const dias = grupoAtivo(at, (r) => r.d).sort((a, b) => dk(a.nome) - dk(b.nome));
  if (dias.length < 2) return "";
  const W = 1000, H = 260, L = 44, R = 16, T = 16, B = 34, w = W - L - R, h = H - T - B;
  const maxT = Math.max(0.05, ...dias.map((x) => x.taxa || 0));
  const topo = Math.ceil(maxT * 20) / 20;
  const x = (i) => L + (dias.length === 1 ? w / 2 : i * w / (dias.length - 1)), y = (v) => T + h - (v / topo) * h;
  const media = ratio(dias.reduce((a, d) => a + d.responderam, 0), dias.reduce((a, d) => a + d.enviados, 0));
  const passoG = topo > 0.4 ? 0.1 : 0.05, grades = Array.from({length: Math.round(topo / passoG) + 1}, (_, i) => i * passoG);
  const passo = Math.max(1, Math.ceil(dias.length / 12));
  const pts = dias.map((d, i) => `${x(i).toFixed(1)},${y(d.taxa || 0).toFixed(1)}`).join(" ");
  return `<section class="box"><div class="bh"><h2>Taxa de resposta por dia</h2><span class="sm mut">responderam ÷ conversas iniciadas · linha tracejada: média do período (${PC(media)})</span></div>` +
    `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Taxa de resposta por dia" style="display:block;overflow:visible">` +
    grades.map((g) => `<line x1="${L}" x2="${W - R}" y1="${y(g)}" y2="${y(g)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(g) + 4}" text-anchor="end" font-size="12" fill="var(--mut)">${nf.format(Math.round(g * 100))}%</text>`).join("") +
    `<line x1="${L}" x2="${W - R}" y1="${y(media || 0)}" y2="${y(media || 0)}" stroke="var(--mut)" stroke-dasharray="5 5"/>` +
    `<polyline points="${pts}" fill="none" stroke="var(--blue)" stroke-width="2.5" stroke-linejoin="round"/>` +
    dias.map((d, i) => `<g><circle cx="${x(i)}" cy="${y(d.taxa || 0)}" r="4.5" fill="var(--panel)" stroke="var(--blue)" stroke-width="2"/><circle cx="${x(i)}" cy="${y(d.taxa || 0)}" r="12" fill="transparent" data-tiph="${esc(`<b>${d.nome}</b><br>${PC(d.taxa)} de resposta<br>${N(d.responderam)} de ${N(d.enviados)} conversas`)}"/>` +
      (i % passo === 0 || i === dias.length - 1 ? `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" font-size="12" fill="var(--mut)">${curto(d.nome)}</text>` : "") + `</g>`).join("") +
    `</svg></section>`;
}

function funilAtivo(at) {
  const resp = at.filter((r) => r.r);
  const ab = resp.filter((r) => r.st === "aberta" || r.st === "ganha"), gn = resp.filter((r) => r.st === "ganha");
  const f = [["Conversas iniciadas", at.length], ["Responderam", resp.length, resp],
    ["Com negociação aberta ou ganha", ab.length, ab], ["Negociação ganha no CRM", gn.length, gn]];
  return `<section class="box flat"><div class="bh"><h2>Funil do ativo</h2><span class="sm mut">da conversa iniciada à venda, contando só quem respondeu nas etapas do CRM</span></div><div class="funnel">` +
    f.map(([l, n, lista], i) => `<div class="fst"><span><b>${l}</b>${i ? `<br><span class="sm mut">${PC(ratio(n, f[i - 1][1]))} da etapa anterior</span>` : ""}</span><div class="bar" style="width:${at.length ? (n / at.length * 100).toFixed(1) : 0}%"></div><span class="n">${lista ? drill(lista, n, l) : N(n)}</span></div>`).join("") + `</div></section>`;
}

const TIPO_LEAD = [["mkt", "Lead do marketing", (r) => !!r.c], ["reat", "Reativação (base antiga)", (r) => !r.c && r.t.includes("digna - reativação")], ["av", "Busca própria", (r) => !r.c && !r.t.includes("digna - reativação")]];
function tipoLeadAtivo(at) {
  const lin = agrupar(at, (r) => r.a || "(disparo sem atendente)").map((x) => { const o = {nome: x.nome, lista: x.lista, total: x.lista.length};
    for (const [k, , f] of TIPO_LEAD) { const l = x.lista.filter(f), rp = l.filter((r) => r.r), q = l.filter((r) => r.q === "qualificado"); Object.assign(o, {[k]: l, [k + "r"]: rp, [k + "q"]: q, [k + "t"]: ratio(rp.length, l.length)}); }
    return o; });
  const D = (k, t) => (v, r) => drill(r[k], r[k].length, `${r.nome}: ${t}`);
  const cols = [["nome", "Atendente"], ["total", "Conversas", N]];
  for (const [k, l] of TIPO_LEAD) cols.push([k, l, D(k, l)], [k + "r", "Responderam", D(k + "r", l + ", responderam")], [k + "t", "Taxa", PC], [k + "q", "Qualif.", D(k + "q", l + ", qualificados")]);
  return `<section class="box"><div class="bh"><h2>Por atendente e tipo de lead</h2>${fonte("cv")} ${fonte("crm")}</div><p class="sm mut">Lead do marketing: o telefone tem negociação no CRM vinda de campanha. Reativação: sem negociação, com a tag "digna - reativação". Busca própria: sem negociação e sem tag de campanha. Como todo mundo recebe a mesma mistura de leads do marketing, a taxa nessa coluna compara a abordagem de cada atendente.</p>` +
    tabela("ativotipo", lin, cols) + `</section>`;
}

function ativo(rs) {
  const at = rs.filter((r) => r.ini === "time");
  const resp = at.filter((r) => r.r).length, qual = at.filter((r) => r.q === "qualificado").length;
  const temCrm = rs.some((r) => r.c);
  const chaveCamp = (r) => temCrm ? (r.c || "(sem campanha no CRM)") : (r.t.length ? r.t : [SEM_TAG]);
  const camp = grupoAtivo(at, chaveCamp);
  const top = camp.filter((x) => x.enviados >= 5).sort((a, b) => b.taxa - a.taxa).slice(0, 12);
  const c = (l, v, s) => `<div class="card"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
  const dias = grupoAtivo(at, (r) => r.d).sort((a, b) => dk(a.nome) - dk(b.nome));
  const maxd = Math.max(1, ...dias.map((x) => x.enviados));
  return `<div class="head"><h1>Ativo: conversas abertas pelo time</h1><p class="mut">${fonte("cv", "crm")} Contatos em que o atendente abriu a conversa no dia (inclui os iniciados pelo CRM, com o aviso "Atendimento iniciado"). Respondeu é quem escreveu qualquer coisa de volta no mesmo dia. ${temCrm ? "A campanha é a da negociação mais recente do contato no RD Station CRM, cruzada pelo telefone." : "A campanha vem da tag do contato no RD Conversas (o cruzamento com o RD Station CRM ainda não está ativo)."}</p></div>` +
    `<div class="cards">` + c("Conversas iniciadas", N(at.length), "pelo time no período") + c("Responderam", drill(at.filter((r) => r.r), resp, "Todos que responderam"), "clique para ver e abrir as negociações") +
    c("Taxa de resposta", PC(ratio(resp, at.length)), "das conversas iniciadas") + (() => { const rt = rs.filter((r) => r.ini === "retorno"), rq = rt.filter((r) => r.q === "qualificado").length; return c("Retornos nos dias seguintes", drill(rt, rt.length, "Retorno do ativo"), `cliente respondeu depois · ${N(rq)} qualificados`); })() + c("Qualificados", N(qual), PC(ratio(qual, at.length)) + " das iniciadas") + `</div>` +
    linhaResposta(at) +
    (temCrm ? funilAtivo(at) : "") +
    (temCrm ? porFunil(at) : "") +
    (temCrm ? `<section class="box"><div class="bh"><h2>Onde estão no funil do CRM</h2><span class="sm mut">etapa atual da negociação de cada contato</span></div>` + tabela("ativoet", grupoAtivo(at, (r) => r.fu || r.et ? (r.fu ? `${r.fu} › ` : "") + (semOrdem(r.et) || "(sem etapa)") : "(sem negociação no CRM)"), [["nome", "Funil › etapa"], ...COLS_ATIVO]) + `</section>` : "") +
    `<section class="box"><div class="bh"><h2>Campanhas com maior taxa de resposta</h2><span class="sm mut">campanhas com 5 ou mais conversas</span></div><div class="rows">` +
    (top.length ? top.map((x) => `<div class="row"><span>${esc(x.nome)}</span><div class="track"><span style="width:${((x.taxa || 0) * 100).toFixed(1)}%;background:var(--green)"></span></div><span class="n">${PC(x.taxa)} de ${N(x.enviados)}</span></div>`).join("") : `<p class="mut sm">Nenhuma campanha com volume suficiente.</p>`) + `</div></section>` +
    `<section class="box"><div class="bh"><h2>Todas as campanhas</h2><button class="btn pr" data-csv="ativo">Baixar CSV</button></div>` + tabela("ativo", camp, [["nome", temCrm ? "Campanha no CRM" : "Campanha (tag)"], ...COLS_ATIVO]) + `</section>` +
    listaNegociacoes(at) +
    `<section class="box"><div class="bh"><h2>Por atendente</h2></div>` + tabela("ativoat", grupoAtivo(at, (r) => r.a || "(sem atendente)"), [["nome", "Atendente"], ...COLS_ATIVO]) + `</section>` +
    tipoLeadAtivo(at) +
    `<section class="box"><div class="bh"><h2>Por dia</h2></div><div class="rows">` + dias.map((x) => `<div class="row"><span>${curto(x.nome)}</span><div class="track" style="width:${(x.enviados / maxd * 100).toFixed(1)}%"><span style="width:${((x.taxa || 0) * 100).toFixed(1)}%;background:var(--green)"></span></div><span class="n">${N(x.responderam)} de ${N(x.enviados)}</span></div>`).join("") + `</div></section>`;
}

function definicoes() {
  return `<details class="def box"><summary>Como ler os números</summary><dl>` +
    `<dt>Conversa</dt><dd>Contato atendido no setor Televendas do RD Conversas naquele dia. Quem foi atendido em dois dias conta nos dois.</dd><dt>Receptivo, ativo e retorno</dt><dd>Ativo: o atendente abriu a conversa no dia, inclusive pelo CRM. Retorno do ativo: o cliente escreveu primeiro no dia, mas o time tinha falado com ele nos 7 dias anteriores. Receptivo: o cliente (ou o bot) escreveu primeiro sem abordagem recente do time.</dd>` +
    `<dt>Primeira conversa no RD</dt><dd>Contato criado no RD Conversas naquele dia, inclusive por importação de base para disparo. Já conversou antes: o contato já existia no RD.</dd>` +
    `<dt>Qualificado</dt><dd>O cliente mandou frase de campanha ou pediu valores, planos, cobertura, jazigo ou contratação.</dd>` +
    `<dt>Não qualificado</dt><dd>Escreveu, mas sem interesse: só cumprimentos ou respostas curtas.</dd>` +
    `<dt>Revisar</dt><dd>Tem sinal de interesse e de exclusão na mesma conversa. Alguém do time decide.</dd>` +
    `<dt>Excluído</dt><dd>Veio por outro assunto: cliente atual, cobrança, óbito, Amo Flores, vaga ou fornecedor.</dd>` +
    `<dt>Sem texto</dt><dd>Ainda não escreveu: só abordagem da equipe ou do bot, ou só áudio e imagem.</dd>` +
    `<dt>Taxa de qualificação</dt><dd>Qualificados divididos por quem respondeu (entradas menos sem texto).</dd>` +
    `</dl></details>`;
}

/* ---------- montagem ---------- */
function desenhar() {
  DRILL = [];
  for (const a of document.querySelectorAll("#tabs a")) a.classList.toggle("on", a.dataset.tab === S.tab);
  desenharFiltros();
  const rs = filtrar();
  const p = periodoAnterior();
  let ant = null;
  if (p) { const [d0, d1] = [S.de, S.ate]; [S.de, S.ate] = p; ant = filtrar(); [S.de, S.ate] = [d0, d1]; if (!ant.length) ant = null; }
  const ctx = [];
  if (S.de && S.ate) ctx.push(S.de === S.ate ? curtoIso(S.de) : `${curtoIso(S.de)} a ${curtoIso(S.ate)}`);
  if (ant) ctx.push(`comparado com ${curtoIso(p[0])} a ${curtoIso(p[1])}`);
  $("#tv-ctx").innerHTML = ctx.map((c) => `<span class="pill">${esc(c)}</span>`).join("");
  $("#tv-main").innerHTML = S.tab === "atendentes" ? atendentes(rs) : S.tab === "motivos" ? motivos(rs) : S.tab === "campanhas" ? campanhas(rs) : S.tab === "receptivo" ? receptivo(rs) : S.tab === "origem" ? origemConversas(rs) : S.tab === "gads" ? gads(rs) : S.tab === "meta" ? metaAds(rs) : S.tab === "ativo" ? ativo(rs) : geral(rs, ant);
}
const curtoIso = (s) => s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4);

function csv(id) {
  const rs = filtrar();
  if (id === "ativo") {
    const temCrm = rs.some((r) => r.c);
    const g = grupoAtivo(rs.filter((r) => r.ini === "time"), (r) => temCrm ? (r.c || "(sem campanha no CRM)") : (r.t.length ? r.t : [SEM_TAG]));
    const cols = [["nome", "campanha"], ...COLS_ATIVO];
    const lin = [cols.map((c) => c[1]).join(";")].concat(g.map((r) => cols.map(([k]) => { const v = r[k]; return typeof v === "number" && !Number.isInteger(v) ? nf1.format(v * 100) + "%" : `"${String(v ?? "").replace(/"/g, '""')}"`; }).join(";")));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + lin.join("\n")], {type: "text/csv"}));
    a.download = "televendas-ativo.csv"; a.click(); return;
  }
  const g = id === "atendentes" ? agrupar(rs, (r) => r.a || "(só bot / sem atendente)") : id === "recat" ? agrupar(rs.filter(RECEP), (r) => r.a || "(sem atendente)") : id === "origens" ? agrupar(rs.filter(RECEP), (r) => r.o || "Sem origem identificada") : agrupar(rs, (r) => r.t.length ? r.t : [SEM_TAG]);
  const cols = [["nome", {atendentes: "atendente", origens: "origem"}[id] || "tag"], ...COLS];
  const lin = [cols.map((c) => c[1]).join(";")].concat(g.map((r) => cols.map(([k]) => { const v = r[k]; return typeof v === "number" && !Number.isInteger(v) ? nf1.format(v * 100) + "%" : `"${String(v ?? "").replace(/"/g, '""')}"`; }).join(";")));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + lin.join("\n")], {type: "text/csv"}));
  a.download = `televendas-${id}.csv`; a.click();
}

function ouvir() {
ROOT.addEventListener("click", (ev) => {
  ev.stopPropagation();
  const tb = ev.target.closest("[data-tab]"); if (tb && ROOT.querySelector("#tv-tabs").contains(tb)) { ev.preventDefault(); S.tab = tb.dataset.tab; lerHash(); desenhar(); return; }
  const dr = ev.target.closest("[data-drill]");
  if (dr) { abrirDrill(dr.dataset.drill); return; }
  if (ev.target.closest("[data-fechar]") || ev.target.id === "tv-drill") { $("#tv-drill").hidden = true; return; }
  if (ev.target.closest("[data-tvsenha]")) { ev.preventDefault(); const sx = prompt("Senha do BI para abrir as conversas no RD Conversas:"); if (sx) abrirSeg(sx).then((ok) => { if (!ok) alert("Senha incorreta."); else { desenhar(); const i = $("#tv-drill").dataset.i; if (i != null) abrirDrill(i); } }); return; }
  if (ev.target.closest("[data-dflimpar]")) { const i = $("#tv-drill").dataset.i; DRILL[+i].f = {}; abrirDrill(i); return; }
  if (ev.target.closest("[data-abrirtodas]") || ev.target.closest("[data-copiar]")) {
    const d = DRILL[+$("#tv-drill").dataset.i], urls = (d.visiveis || []).filter((r) => r.n).map((r) => urlNeg(r.n));
    if (ev.target.closest("[data-copiar]")) { navigator.clipboard && navigator.clipboard.writeText(urls.join("\n")); ev.target.closest("button").textContent = "Links copiados"; }
    else urls.forEach((u) => window.open(u, "_blank", "noopener"));
    return;
  }
  const el = ev.target.closest("[data-ms],[data-all],[data-none],#tv-clear,#tv-salvarf,[data-sort],[data-csv]");
  if (!el) { if (S.open && !ev.target.closest(".pop")) { S.open = null; desenharFiltros(); } return; }
  if (el.dataset.ms) { S.open = S.open === el.dataset.ms ? null : el.dataset.ms; desenharFiltros(); return; }
  if (el.dataset.all) { const k = el.dataset.all; opcoes()[k].forEach(([v]) => S[k].add(v)); desenhar(); return; }
  if (el.dataset.none) { S[el.dataset.none].clear(); desenhar(); return; }
  if (el.id === "tv-salvarf") { salvarFiltro(); return; }
  if (el.id === "tv-clear") { for (const k of ["e", "q", "a", "t", "f", "c", "i", "o"]) S[k].clear(); if (OPT.periodo) periodoExterno(); else aplicarPeriodo("tudo"); S.open = null; desenhar(); return; }
  if (el.dataset.sort) { const [id, k] = el.dataset.sort.split("|"); const s = S.sort[id]; S.sort[id] = s[0] === k ? [k, -s[1]] : [k, k === "nome" ? 1 : -1]; if (id === "drill") abrirDrill($("#tv-drill").dataset.i); else desenhar(); return; }
  if (el.dataset.csv) csv(el.dataset.csv);
});
ROOT.addEventListener("change", (ev) => {
  ev.stopPropagation();
  const t = ev.target;
  if (t.matches("[data-df]")) { const i = $("#tv-drill").dataset.i; DRILL[+i].f[t.dataset.df] = t.value; abrirDrill(i); return; }
  if (t.dataset.mv) { const k = t.dataset.mv; t.checked ? S[k].add(t.value) : S[k].delete(t.value); const aberto = S.open; desenhar(); S.open = aberto; desenharFiltros(); return; }
  if (t.id === "tv-salvos" && t.value) {
    const l = SALVOS();
    if (t.value === "-") { const nome = prompt("Nome do filtro a apagar:\n" + l.map((x) => x.nome).join("\n")); if (nome) gravarSalvos(l.filter((x) => x.nome !== nome.trim())); desenharFiltros(); return; }
    const f = l[+t.value]; if (f) aplicarSalvo(f); return;
  }
  if (t.id === "tv-per" && t.value) { aplicarPeriodo(t.value); desenhar(); return; }
  if (t.id === "tv-de" || t.id === "tv-ate") { S[t.id.slice(3)] = t.value; if (S.de && S.ate && S.de > S.ate) [S.de, S.ate] = [S.ate, S.de]; desenhar(); }
});

ROOT.addEventListener("pointermove", (ev) => {
  const tip = $("#tv-tip");
  const th = ev.target.closest("[data-tiph]");
  if (th) {
    tip.innerHTML = th.dataset.tiph; tip.style.display = "block";
    tip.style.left = Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = Math.min(ev.clientY + 14, innerHeight - tip.offsetHeight - 8) + "px";
    return;
  }
  const c = ev.target.closest("[data-tipd]");
  if (!c) { tip.style.display = "none"; return; }
  const [id, i] = c.dataset.tipd.split("|"), [dias, series] = TIPS[id] || [], d = dias && dias[+i];
  if (!d) return;
  tip.innerHTML = `<b>${esc(d.d)}</b> · ${N(d.n)} contatos<br>` + series.map(([k, l, cor]) => `<span><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${cor};margin-right:5px"></i>${l}: <b>${N(d[k] || 0)}</b></span>`).join("<br>");
  tip.style.display = "block";
  const x = Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8), y = Math.min(ev.clientY + 14, innerHeight - tip.offsetHeight - 8);
  tip.style.left = x + "px"; tip.style.top = y + "px";
});

}

const montado = () => ROOT && ROOT.querySelector && ROOT.querySelector("#tv-main");
let PRONTO = false, PROMESSA = null;
function carregar() {
if (PROMESSA) return PROMESSA;
fetch(OPT.data + "meta.json", {cache: "no-store"}).then((r) => r.ok ? r.json() : null).then((j) => { MA = j; if (DADOS.length && montado()) desenhar(); }).catch(() => {});
fetch(OPT.data + "google.json", {cache: "no-store"}).then((r) => r.ok ? r.json() : null).then((j) => { GA = j; if (DADOS.length && montado()) desenhar(); }).catch(() => {});
return PROMESSA = fetch(OPT.base + "dados.json", {cache: "no-store"}).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => {
  PL = j.planilha || {};
  VENDAS = (j.vendas || []).filter((v) => v.d).map((v) => ({d: v.d.slice(8, 10) + "/" + v.d.slice(5, 7) + "/" + v.d.slice(0, 4), iso: v.d, fu: v.fu, fo: v.fo, c: v.c, n: v.n, st: "ganha", t: [], q: "", a: ""}));
  SEG = j.seg || null; TELS = null;
  DADOS = (j.registros || []).map((r, i) => Object.assign(r, {i})).map((r) => (MESMO_AT[r.a] ? Object.assign(r, {a: MESMO_AT[r.a]}) : r)).map((r) => (r.ra && r.ini !== "time" ? Object.assign(r, {ini: "retorno"}) : r)).filter((r) => !/^SDR - Parque da Paz$/i.test(r.fu || "") && !FORA_TV.has(r.a || "")); // funil fora do escopo do Televendas
  GERADO = j.gerado_em || ""; REGRAS = j.regras || ""; PRONTO = true;
  let salva = ""; try { salva = localStorage.getItem("tv-senha") || ""; } catch (e) {}
  if (salva) abrirSeg(salva).then((ok) => { if (ok && montado()) desenhar(); });
  if (!montado()) return;
  $("#tv-fresh").innerHTML = `<span class="dot"></span>Atualizado em ${esc(GERADO)} · ${esc(REGRAS)}`;
  if (OPT.periodo) periodoExterno(); else aplicarPeriodo("tudo");
  desenhar();
}).catch(() => {
  if (!montado()) return;
  $("#tv-fresh").textContent = "Sem dados";
  $("#tv-main").innerHTML = `<div class="note">Ainda não há dados. Rode a ação "Conversas para a planilha" no GitHub para gerar o arquivo dados.json.</div>`;
});
}

const SHELL = (solo) => `<div class="tv">` + (solo ? `<header class="top"><div class="bar1"><div class="brand"><b>BI Televendas</b> <span class="mut">Grupo Digna</span></div><div class="ctx" id="tv-ctx"></div><div class="fresh" id="tv-fresh">Carregando dados…</div></div>` : `<div class="tvbar"><div class="ctx" id="tv-ctx"></div><div class="fresh" id="tv-fresh">Carregando dados…</div></div>`) +
  `<div class="filters" id="tv-filters"></div><nav class="tabs" id="tv-tabs" aria-label="Telas do Televendas">` +
  [["geral", "Funil completo"], ["origem", "Origem das conversas"], ["ativo", "Ativo do time"], ...(solo ? [["gads", "Google Ads"], ["meta", "Meta Ads"]] : []), ["atendentes", "Atendentes"], ["motivos", "Motivos da qualificação"], ["campanhas", "Tags do RD Conversas"]]
    .map(([k, l]) => `<a href="#" data-tab="${k}">${l}</a>`).join("") + `</nav>` + (solo ? `</header>` : "") +
  `<main id="tv-main"><div class="empty">Carregando dados…</div></main><div id="tv-tip" role="tooltip"></div><div id="tv-drill" hidden></div></div>`;
function periodoExterno() {
  const [a, b] = OPT.periodo, d = (t) => new Date(t).toISOString().slice(0, 10);
  S.de = d(a); S.ate = d(Math.max(a, b - 1));
}
let carregado = false;
function montar(el, opts) {
  OPT = Object.assign({base: "", data: "../data/", solo: false}, opts || {});
  const novo = ROOT !== el;
  ROOT = el; el.innerHTML = SHELL(OPT.solo); ouvir();
  if (OPT.tab) S.tab = OPT.tab;
  if (OPT.solo === false && (S.tab === "gads" || S.tab === "meta")) S.tab = "geral";
  if (!PRONTO) { carregar(); if (PROMESSA) PROMESSA.then(() => { if (PRONTO && ROOT === el) { if (OPT.periodo) periodoExterno(); desenhar(); } }); return; }
  if (OPT.periodo) periodoExterno();
  $("#tv-fresh").innerHTML = `<span class="dot"></span>Atualizado em ${esc(GERADO)} · ${esc(REGRAS)}`;
  desenhar();
}
// Para a Visão geral do BI Comercial: qualificados no RD Conversas no intervalo [a, b) em milissegundos.
function qualificados(a, b) {
  const de = new Date(a).toISOString().slice(0, 10), ate = new Date(Math.max(a, b - 1)).toISOString().slice(0, 10);
  return DADOS.filter((r) => { const x = iso(r.d); return x >= de && x <= ate && r.q === "qualificado"; }).length;
}
// Listas cruas para o BI principal descontar repetidos: 'q' qualificados, 'l' contatos novos que procuraram o Televendas.
function lista(k) {
  return DADOS.filter((r) => /venda de plano/i.test(r.fu || "venda de plano") && (k === "q" ? r.q === "qualificado" : r.ini !== "time" && r.e === "contato novo")).map((r) => ({d: iso(r.d), n: r.n || ""}));
}
function preparar(opts) { if (!PROMESSA) OPT = Object.assign({base: "", data: "../data/"}, opts || {}); return carregar() || Promise.resolve(); }
return {montar, preparar, qualificados, lista, pronto: () => PRONTO};
})();
