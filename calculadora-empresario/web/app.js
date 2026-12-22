'use strict';

/* =========================================================================
   Calculadora da Reforma Tributária · Apoio ao Empresário
   Interface simples sobre a API oficial da calculadora (regime regular).
   - Modo simples (padrão): linguagem do dia a dia, sem códigos.
   - Modo técnico (chave "Detalhes técnicos"): NCM/NBS, cClassTrib, CBS/IBS, memória de cálculo, XML.
   ========================================================================= */

const API = '/api/calculadora';
const CHAVE_HISTORICO = 'calc-empresario:historico';
const CHAVE_RASCUNHO = 'calc-empresario:rascunho';
const CHAVE_TECNICO = 'calc-empresario:tecnico';
const CHAVE_PERFIL = 'calc-empresario:perfil';
const CHAVE_EMPRESA = 'calc-empresario:empresa';
/** Rodando no computador da pessoa (atalho) ou publicada na internet. */
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const CLASSE_NORMAL = '000001';
const ANOS = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033];

/* ---------------------------- Utilidades ---------------------------- */

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

const fmtMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fmtNum = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtCurto = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const moeda = (v) => fmtMoeda.format(Number.isFinite(v) ? v : 0);
const pct = (v) => `${fmtNum.format(Number.isFinite(v) ? v : 0)}%`;
const pctCurto = (v) => `${fmtCurto.format(Number.isFinite(v) ? v : 0)}%`;
const arred = (v) => Math.round(v * 100) / 100;

function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const f of filhos.flat()) {
    if (f == null || f === false) continue;
    n.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return n;
}

/** Converte textos como "1.234,56", "1234.56" ou "R$ 10" em número. */
function lerValor(texto) {
  if (typeof texto === 'number') return texto;
  let s = String(texto ?? '').replace(/[R$\s]/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return Number(s);
}

const formatarValorCampo = (v) => (Number.isFinite(v) ? fmtNum.format(v) : '');

/** Remove marcação HTML das descrições oficiais (ex.: cm<sup>2</sup>). */
function limparTexto(t) {
  return String(t ?? '')
    .replace(/<sup>\s*2\s*<\/sup>/gi, '²')
    .replace(/<sup>\s*3\s*<\/sup>/gi, '³')
    .replace(/<[^>]+>/g, '')
    .replace(/^[-\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const maiuscula = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const minuscula = (t) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t);

function idAleatorio(tamanho = 32) {
  const b = new Uint8Array(tamanho / 2);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

function hojeISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function dataBR(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

function notificar(msg) {
  const n = el('div', { class: 'notificacao', role: 'status', text: msg });
  document.body.append(n);
  setTimeout(() => n.remove(), 3200);
}

function baixarArquivo(nome, conteudo, tipo) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = el('a', { href: url, download: nome });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function lerStorage(chave, padrao) {
  try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; }
}
function gravarStorage(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* armazenamento indisponível */ }
}

function formatarCodigo(tipo, c) {
  if (!c) return '';
  if (tipo === 'produto' && c.length === 8) return `${c.slice(0, 4)}.${c.slice(4, 6)}.${c.slice(6)}`;
  if (tipo === 'servico' && c.length === 9) return `${c[0]}.${c.slice(1, 5)}.${c.slice(5, 7)}.${c.slice(7)}`;
  return c;
}
const nomeTabela = (tipo) => (tipo === 'produto' ? 'NCM' : 'NBS');

/* ------------------------------- API -------------------------------- */

const esperar = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/** Publicada, a calculadora oficial "dorme" sem uso e leva alguns segundos para acordar: tenta de novo nesses casos. */
async function buscarComEspera(url, opcoes) {
  const pausas = LOCAL ? [600] : [1500, 3000, 5000, 8000];
  for (let i = 0; ; i++) {
    let resp = null;
    try { resp = await fetch(url, opcoes); } catch (e) { if (i >= pausas.length) throw e; }
    if (resp && (![502, 503, 504].includes(resp.status) || i >= pausas.length)) return resp;
    await esperar(pausas[i]);
  }
}

async function chamar(caminho, opcoes = {}) {
  const resp = await buscarComEspera(API + caminho, opcoes);
  const texto = await resp.text();
  let corpo = texto;
  try { corpo = texto ? JSON.parse(texto) : null; } catch { /* corpo não é JSON */ }
  return { ok: resp.ok, status: resp.status, corpo, headers: resp.headers };
}

async function obter(caminho) {
  const r = await chamar(caminho);
  if (!r.ok) {
    const e = new Error(r.corpo?.detail || r.corpo?.title || `Erro ${r.status}`);
    e.status = r.status;
    throw e;
  }
  return r.corpo;
}

const cache = new Map();
function emCache(chave, fn) {
  if (!cache.has(chave)) {
    cache.set(chave, fn().catch((e) => { cache.delete(chave); throw e; }));
  }
  return cache.get(chave);
}

const q = encodeURIComponent;
const dados = {
  versao: () => obter('/dados-abertos/versao'),
  ufs: () => emCache('ufs', () => obter('/dados-abertos/ufs')),
  municipios: (uf) => emCache(`mun:${uf}`, () => obter(`/dados-abertos/ufs/municipios?siglaUf=${q(uf)}`)),
  ncm: (c, d) => emCache(`ncm:${c}:${d}`, () => obter(`/dados-abertos/ncm?ncm=${q(c)}&data=${d}`)),
  nbs: (c, d) => emCache(`nbs:${c}:${d}`, () => obter(`/dados-abertos/nbs?nbs=${q(c)}&data=${d}`)),
  classes: (d) => emCache(`classes:${d}`, () => obter(`/dados-abertos/classificacoes-tributarias/cbs-ibs?data=${d}`)),
  situacoes: (d) => emCache(`sit:${d}`, () => obter(`/dados-abertos/situacoes-tributarias/cbs-ibs?data=${d}`)),
  classesIS: (d) => emCache(`classis:${d}`, () => obter(`/dados-abertos/classificacoes-tributarias/imposto-seletivo?data=${d}`)),
  ncmAplicavel: (cls, c, d) => emCache(`ncmap:${cls}:${c}:${d}`, () =>
    obter(`/dados-abertos/classificacoes-tributarias/ncm-aplicavel?cClassTrib=${q(cls)}&ncm=${q(c)}&dataOcorrenciaFatoGerador=${d}`)),
  nbsAplicavel: (cls, c, d) => emCache(`nbsap:${cls}:${c}:${d}`, () =>
    obter(`/dados-abertos/classificacoes-tributarias/nbs-aplicavel?cClassTrib=${q(cls)}&nbs=${q(c)}&dataOcorrenciaFatoGerador=${d}`)),
  aliqUniao: (d) => emCache(`au:${d}`, () => obter(`/dados-abertos/aliquota-uniao?data=${d}`)),
  aliqUf: (c, d) => emCache(`auf:${c}:${d}`, () => obter(`/dados-abertos/aliquota-uf?codigoUf=${c}&data=${d}`)),
  aliqMun: (c, d) => emCache(`am:${c}:${d}`, () => obter(`/dados-abertos/aliquota-municipio?codigoMunicipio=${c}&data=${d}`)),
};

const mapaClasses = (d) => emCache(`mapaclasses:${d}`, async () => new Map((await dados.classes(d)).map((c) => [c.codigo, c])));
const aplicavel = (tipo, cls, codigo, d) => (tipo === 'produto' ? dados.ncmAplicavel(cls, codigo, d) : dados.nbsAplicavel(cls, codigo, d));

/* ===================================================================
   Índice de produtos e serviços (web/dados/indice.json)
   Traz todos os níveis do NCM/NBS para permitir buscar pelo nome
   ("camisa", "celular"), e os códigos ligados a cada benefício.
   =================================================================== */

let IDX = null;
let FOLHAS = [];
let promessaIndice = null;

function carregarIndice() {
  promessaIndice ??= fetch('dados/indice.json')
    .then((r) => { if (!r.ok) throw new Error(`índice indisponível (HTTP ${r.status})`); return r.json(); })
    .then(prepararIndice)
    .catch((e) => { promessaIndice = null; throw e; });
  return promessaIndice;
}

const textoBusca = (s) => ` ${normalizar(s).replace(/[^a-z0-9]+/g, ' ').trim()} `;

function prepararIndice(json) {
  IDX = json;
  FOLHAS = [];
  for (const [tipo, mapa, tam] of [['produto', json.ncm, 8], ['servico', json.nbs, 9]]) {
    for (const codigo of Object.keys(mapa)) {
      if (codigo.length !== tam) continue;
      const niveis = [];
      for (let n = 1; n < tam; n++) { const p = codigo.slice(0, n); if (mapa[p]) niveis.push(p); }
      // posição = 2º nível da hierarquia (ex.: 6109 "Camisetas…"); sem ele, o próprio código faz esse papel
      const pos = niveis.length > 1 ? niveis[1] : codigo;
      // nas descrições da NBS quase tudo começa com "Serviços de…": tira isso para achar o assunto
      const tx = tipo === 'servico' ? (s) => textoBusca(s).replace(/^ servicos? (de |da |do |das |dos |em |para )?/, ' ') : textoBusca;
      const f = {
        tipo, codigo, niveis, pos,
        tCap: niveis.length ? tx(mapa[niveis[0]]) : '',
        tPos: pos === codigo ? '' : tx(mapa[pos]),
        tMid: tx(niveis.slice(2).map((p) => mapa[p]).join(' ')),
        tFolha: tx(mapa[codigo]),
        generico: /^outr[oa]s?\b/i.test(mapa[codigo]),
      };
      f.tTudo = f.tCap + f.tPos + f.tMid + f.tFolha;
      FOLHAS.push(f);
    }
  }
  porCodigo = new Map(FOLHAS.map((f) => [`${f.tipo}:${f.codigo}`, f]));
  // nomes repetidos (ex.: dois "Arroz · parboilizado") ganham o nível intermediário para diferenciar
  const vistos = new Map();
  for (const f of FOLHAS) {
    const r = rotuloCodigo(f.tipo, f.codigo);
    vistos.set(r, (vistos.get(r) || []).concat(f));
  }
  for (const grupo of vistos.values()) {
    if (grupo.length < 2) continue;
    for (const f of grupo) {
      const mapa = mapaDoTipo(f.tipo);
      const pai = paiDescritivo(f);
      const extra = pai ? curto(mapa[pai]) : '';
      f._rotulo = extra && !normalizar(f._rotulo).includes(normalizar(extra))
        ? cortar(`${extra} · ${minuscula(limparTexto(mapa[f.codigo]).replace(/\.$/, ''))}`, 120)
        : `${f._rotulo} (${formatarCodigo(f.tipo, f.codigo)})`;
    }
  }
  return IDX;
}
let porCodigo = new Map();

const mapaDoTipo = (tipo) => (tipo === 'produto' ? IDX?.ncm : IDX?.nbs) || {};

/** Nível intermediário mais próximo do código que tenha um nome de verdade (pula os "Outros"). */
function paiDescritivo(f) {
  const mapa = mapaDoTipo(f.tipo);
  return f.niveis.filter((p) => p.length > f.pos.length).reverse()
    .find((p) => !/^outr[oa]s?\b/i.test(limparTexto(mapa[p]))) || null;
}

/** Parte curta de uma descrição oficial: "Camisas de malha, de uso masculino" -> "Camisas de malha". */
function curto(t) {
  let s = limparTexto(t).replace(/\.$/, '');
  const corte = s.search(/,|;|:| \(| - /);
  if (corte > 3) s = s.slice(0, corte);
  return maiuscula(s.trim());
}

function cortar(t, n) { return t.length > n ? `${t.slice(0, n - 1).trim()}…` : t; }

/** Nome legível de um código a partir da hierarquia oficial. */
function rotuloCodigo(tipo, codigo) {
  const f = porCodigo.get(`${tipo}:${codigo}`);
  const mapa = mapaDoTipo(tipo);
  if (!f || !mapa[codigo]) return '';
  if (f._rotulo) return f._rotulo;
  const base = curto(mapa[f.pos] || '');
  const folha = limparTexto(mapa[codigo]).replace(/\.$/, '');
  let r;
  const pai = paiDescritivo(f);
  if ((f.generico || folha.length < 12 || /^(de|da|do|com|sem|para|em) /i.test(folha)) && pai) {
    // folha genérica ("De algodão", "Outros"): o nível intermediário é o que dá nome ao item
    r = `${maiuscula(cortar(limparTexto(mapa[pai]).replace(/\.$/, ''), 70))} (${minuscula(folha)})`;
  } else {
    r = !base || f.pos === codigo || normalizar(folha).startsWith(normalizar(base)) ? maiuscula(folha) : `${base} · ${minuscula(folha)}`;
  }
  f._rotulo = cortar(r, 120);
  return f._rotulo;
}

/** Descrição completa da posição (dá o contexto: "de uso masculino", "de malha"…). */
function contextoCodigo(tipo, codigo) {
  const f = porCodigo.get(`${tipo}:${codigo}`);
  const mapa = mapaDoTipo(tipo);
  if (!f) return '';
  return cortar(limparTexto(mapa[f.pos] || ''), 140);
}

function hierarquiaCodigo(tipo, codigo) {
  const f = porCodigo.get(`${tipo}:${codigo}`);
  const mapa = mapaDoTipo(tipo);
  if (!f) return [];
  return [...f.niveis, codigo].map((p) => ({ codigo: p, descricao: limparTexto(mapa[p]) }));
}

/* ---- Busca inteligente ---- */

const PALAVRAS_VAZIAS = new Set(('de da do das dos e ou para pra com sem em a o as os um uma uns umas no na nos nas por ao aos '
  + 'que tipo meu minha vendo venda vender servico servicos produto produtos').split(' '));

/** Palavras populares -> palavras usadas nas tabelas oficiais. */
const SINONIMOS = {
  celular: ['smartphones', 'telefones inteligentes', 'telecomunicacoes'], smartphone: ['smartphones', 'telefones inteligentes'], iphone: ['smartphones', 'telefones inteligentes'],
  notebook: ['processamento portateis'], laptop: ['processamento portateis'], computador: ['processamento dados'], pc: ['processamento dados'],
  tablet: ['processamento portateis'], impressora: ['impressoras'], tv: ['televisao', 'televisores'], televisao: ['televisao', 'televisores'],
  geladeira: ['refrigeradores'], freezer: ['congeladores'], fogao: ['fogoes'], microondas: ['microondas'],
  ventilador: ['ventiladores'], ar: ['condicionadores'], liquidificador: ['liquidificadores'],
  camisa: ['camisas', 'camisetas'], camiseta: ['camisetas'], blusa: ['blusas', 'camisetas'],
  bermuda: ['calcoes', 'bermudas'], short: ['calcoes', 'shorts'], calca: ['calcas'], jeans: ['denim', 'calcas'], jaqueta: ['jaquetas', 'casacos'],
  vestido: ['vestidos'], saia: ['saias'], cueca: ['cuecas'], calcinha: ['calcinhas'], meia: ['meias'], pijama: ['pijamas'],
  tenis: ['calcados esporte', 'calcados'], sapato: ['calcados'], sandalia: ['calcados'], chinelo: ['calcados'], bota: ['calcados'],
  bolsa: ['bolsas'], mochila: ['mochilas'], bone: ['bones', 'chapeus'], oculos: ['oculos'],
  remedio: ['medicamentos'], medicamento: ['medicamentos'], vitamina: ['vitaminas'],
  carro: ['automoveis'], moto: ['motocicletas'], bicicleta: ['bicicletas'], pneu: ['pneumaticos'],
  shampoo: ['xampus'], xampu: ['xampus'], sabao: ['saboes', 'lavagem'], detergente: ['detergentes', 'lavagem'], sabonete: ['saboes', 'sabonetes'], desodorante: ['desodorantes'],
  maquiagem: ['maquilagem'], batom: ['labios', 'maquilagem'], fralda: ['fraldas'], absorvente: ['absorventes'],
  sofa: ['assentos'], cadeira: ['assentos'], poltrona: ['assentos'], mesa: ['moveis'], cama: ['moveis', 'colchoes'],
  armario: ['moveis'], colchao: ['colchoes'],
  refrigerante: ['gaseificadas', 'refrigerantes'], suco: ['sucos'], cerveja: ['cervejas'], vinho: ['vinhos'],
  cachaca: ['aguardentes', 'cachaca'], cigarro: ['cigarros'], agua: ['aguas'],
  pao: ['paes', 'padaria'], bolo: ['bolos', 'pastelaria', 'padaria'], biscoito: ['biscoitos', 'bolachas'], bolacha: ['bolachas', 'biscoitos'],
  frango: ['galos', 'galinhas', 'aves'], carne: ['carnes', 'bovinos', 'bovina'], peixe: ['peixes'], ovo: ['ovos'],
  queijo: ['queijos'], chocolate: ['chocolate', 'cacau'], sorvete: ['sorvetes'], cafe: ['cafe'], acucar: ['acucares', 'acucar'],
  feijao: ['feijao', 'feijoes'], macarrao: ['massas'], oleo: ['oleos'], fruta: ['frutas'], verdura: ['hortalicas', 'produtos horticolas'],
  racao: ['animais', 'racoes'],
  cabelo: ['cabeleireiro', 'cabeleireiros', 'cabelo'], corte: ['cabeleireiros', 'corte'], cabeleireiro: ['cabeleireiro', 'cabeleireiros'], barbearia: ['cabeleireiro', 'barbeiro', 'barbearia'],
  barbeiro: ['barbeiro', 'cabeleireiro'], salao: ['cabeleireiro', 'beleza'], manicure: ['manicure', 'beleza'], unha: ['manicure', 'beleza'],
  estetica: ['estetica', 'beleza'], academia: ['estar', 'condicionamento', 'academias'], personal: ['condicionamento'],
  ingles: ['linguas', 'estrangeiras'], espanhol: ['linguas', 'estrangeiras'], idioma: ['linguas', 'estrangeiras'], idiomas: ['linguas', 'estrangeiras'],
  aula: ['ensino', 'educacao'], curso: ['ensino', 'educacao', 'cursos'], escola: ['ensino', 'educacao'], faculdade: ['ensino', 'superior'],
  creche: ['infantil', 'creche'], mensalidade: ['ensino', 'educacao'],
  dentista: ['odontologicos', 'odontologia'], medico: ['medicos', 'medica'], consulta: ['medicos', 'consulta'],
  psicologo: ['psicologia', 'psicologos'], fisioterapia: ['fisioterapia'], exame: ['laboratorio', 'diagnostico'],
  veterinario: ['veterinarios', 'veterinaria'], pet: ['animais'],
  frete: ['transporte', 'cargas'], mudanca: ['mudancas', 'transporte'], uber: ['passageiros'], taxi: ['passageiros', 'taxi'],
  entrega: ['entrega', 'courier'], motoboy: ['entrega', 'courier'],
  conserto: ['reparacao', 'manutencao'], reparo: ['reparacao', 'manutencao'], manutencao: ['manutencao', 'reparacao'],
  faxina: ['limpeza'], diarista: ['limpeza', 'domesticos'], lavanderia: ['lavanderia', 'lavagem'],
  contador: ['contabilidade', 'contabeis'], contabilidade: ['contabilidade', 'contabeis'],
  advogado: ['juridicos', 'juridica', 'advocacia'], consultoria: ['consultoria'],
  site: ['sitios', 'web', 'desenvolvimento aplicativos'], loja: ['comercio'], software: ['programas', 'software'], aplicativo: ['programas', 'aplicativos'], app: ['programas', 'aplicativos'],
  sistema: ['programas', 'sistemas'], ti: ['tecnologia', 'informacao'],
  hotel: ['hospedagem', 'hoteis'], pousada: ['hospedagem'], airbnb: ['hospedagem'],
  restaurante: ['refeicoes', 'alimentacao'], lanchonete: ['refeicoes', 'alimentacao'], marmita: ['refeicoes', 'alimentacao'], buffet: ['refeicoes', 'eventos'],
  festa: ['eventos', 'festas'], show: ['espetaculos', 'artisticas'],
  marketing: ['publicidade', 'marketing'], propaganda: ['publicidade', 'propaganda'], foto: ['fotografia', 'fotograficos'],
  eletricista: ['eletrica', 'instalacao'], encanador: ['hidraulica', 'instalacao'], pedreiro: ['construcao', 'alvenaria'], obra: ['construcao'],
  pintor: ['pintura'], aluguel: ['aluguel', 'locacao', 'arrendamento'], estacionamento: ['estacionamento'],
  seguro: ['seguros', 'seguro'], banco: ['financeiros', 'bancarios'],
};

function radical(t) {
  let r = t;
  if (r.length > 3 && r.endsWith('s')) r = r.slice(0, -1);
  if (r.length > 4 && /[aeo]$/.test(r)) r = r.slice(0, -1);
  return r;
}

function gruposBusca(termo) {
  const palavras = normalizar(termo).replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
    .filter((p) => p && !PALAVRAS_VAZIAS.has(p) && (p.length > 1 || /\d/.test(p)));
  return palavras.map((p) => {
    const singular = singularizar(p);
    const variantes = [{ v: singular, tipo: 'exato' }];
    const r = radical(p);
    if (r !== singular && r.length >= 4) variantes.push({ v: r, tipo: 'radical' });
    for (const s of SINONIMOS[p] || SINONIMOS[singular] || []) {
      // "processamento portateis" = todas as palavras precisam aparecer no código (em qualquer nível)
      if (s.includes(' ')) variantes.push({ frase: s.split(' ').map(singularizar), tipo: 'frase' });
      else if (singularizar(s) !== singular) variantes.push({ v: singularizar(s), tipo: 'sinonimo' });
    }
    return { p, singular, variantes: variantes.filter((x) => x.frase || x.v.length >= 2) };
  });
}

const singularizar = (s) => (s.length > 3 && s.endsWith('s') ? s.slice(0, -1) : s);

/** A palavra aparece no texto como palavra inteira (aceita plural: camisa → camisas, refeição → refeições). */
const SUFIXOS_PLURAL = new Set(['', 's', 'es']);
function temPalavra(t, v) {
  let i = t.indexOf(` ${v}`);
  while (i >= 0) {
    if (SUFIXOS_PLURAL.has(t.slice(i + 1 + v.length, t.indexOf(' ', i + 1)))) return true;
    i = t.indexOf(` ${v}`, i + 1);
  }
  return false;
}
const comecaCom = (t, v) => t.startsWith(` ${v}`) && SUFIXOS_PLURAL.has(t.slice(1 + v.length, t.indexOf(' ', 1)));
const temPrefixo = (t, v) => t.includes(` ${v}`);

/**
 * Peso de uma palavra por nível: folha e posição valem mais que níveis intermediários e capítulo,
 * e a palavra no começo da descrição (o "assunto" do código) ganha um bônus.
 */
function pesoNiveis(f, tem, comeca) {
  // vale o melhor nível (+1 por nível extra), para não inflar códigos que repetem a palavra em toda a hierarquia
  const niveis = [tem(f.tFolha) ? 5 : 0, tem(f.tPos) ? 5 : 0, tem(f.tMid) ? 3 : 0, tem(f.tCap) ? 1 : 0].filter(Boolean);
  if (!niveis.length) return 0;
  return Math.max(...niveis) + (niveis.length - 1)
    + (comeca(f.tPos) ? 5 : 0) + (comeca(f.tMid) ? 2 : 0) + (comeca(f.tFolha) ? (f.pos === f.codigo ? 5 : 2) : 0);
}
const pesoPalavra = (f, v) => pesoNiveis(f, (t) => temPalavra(t, v), (t) => comecaCom(t, v));
const pesoPrefixo = (f, v) => pesoNiveis(f, (t) => temPrefixo(t, v), (t) => t.startsWith(` ${v}`));

function pontuar(f, grupos) {
  let total = 0;
  let casados = 0;
  for (const g of grupos) {
    let melhor = 0;
    const sinonimos = [];
    for (const x of g.variantes) {
      if (x.tipo === 'frase') {
        // frase dentro do próprio código (folha/nível intermediário) vale muito; espalhada pela hierarquia, pouco
        const todas = (t) => x.frase.every((w) => temPalavra(t, w));
        const v = todas(f.tFolha) ? 14 : todas(f.tMid + f.tFolha) ? 10 : todas(f.tTudo) ? 4 : 0;
        if (v) { melhor = Math.max(melhor, v); sinonimos.push(v); }
        continue;
      }
      if (x.tipo === 'exato') {
        melhor = Math.max(melhor, pesoPalavra(f, x.v), pesoPrefixo(f, x.v) * 0.4);
      } else if (x.tipo === 'sinonimo') {
        const v = pesoPalavra(f, x.v) * 0.8;
        if (v) { melhor = Math.max(melhor, v); sinonimos.push(v); }
      } else {
        melhor = Math.max(melhor, pesoPrefixo(f, x.v) * 0.35);
      }
    }
    if (melhor > 0) {
      casados++;
      // vários sinônimos no mesmo código (ex.: "calçados" + "esporte" para "tênis") reforçam a escolha
      const extra = sinonimos.reduce((s, v) => s + v, 0) - (sinonimos.includes(melhor) ? melhor : 0);
      total += melhor + 0.2 * extra;
    }
  }
  if (f.generico) total -= 0.5;
  // sementes, produto com casca e sobras raramente são o que a pessoa vende
  if (/ (semeadura|sementeira|com casca|desperdicios|residuos|reprodutores|reproducao|incubacao) /.test(f.tMid + f.tFolha)) total -= 2;
  return { casados, total: total + 8 * casados };
}

/** Busca produtos/serviços pelo nome do dia a dia ou pelo começo do código. */
function buscarProdutos(termo, { tipo = null, limite = 30, porGrupo = 4 } = {}) {
  if (!IDX) return [];
  const bruto = String(termo || '').trim();
  const digitos = bruto.replace(/[.\-\s/]/g, '');
  const base = tipo ? FOLHAS.filter((f) => f.tipo === tipo) : FOLHAS;
  if (/^\d{2,}$/.test(digitos)) {
    return base.filter((f) => f.codigo.startsWith(digitos)).slice(0, limite).map(paraResultado);
  }
  const grupos = gruposBusca(bruto);
  if (!grupos.length) return [];
  let melhorCasados = 0;
  const candidatos = [];
  for (const f of base) {
    const s = pontuar(f, grupos);
    if (!s.casados) continue;
    if (s.casados > melhorCasados) melhorCasados = s.casados;
    candidatos.push({ f, ...s });
  }
  const filtrados = candidatos.filter((c) => c.casados >= Math.max(1, melhorCasados - 1))
    .sort((a, b) => b.total - a.total || a.f.codigo.localeCompare(b.f.codigo));
  const contagem = new Map();
  const res = [];
  for (const c of filtrados) {
    const chave = `${c.f.tipo}:${c.f.pos}`;
    const n = contagem.get(chave) || 0;
    if (n >= porGrupo) continue;
    contagem.set(chave, n + 1);
    res.push(paraResultado(c.f));
    if (res.length >= limite) break;
  }
  return res;
}

function paraResultado(f) {
  return { tipo: f.tipo, codigo: f.codigo, rotulo: rotuloCodigo(f.tipo, f.codigo), contexto: contextoCodigo(f.tipo, f.codigo) };
}

/* ---- Benefícios (imposto reduzido) ---- */

const NOMES_BENEFICIO = {
  200003: 'Cesta básica nacional',
  200004: 'Dispositivos médicos',
  200005: 'Dispositivos médicos (venda ao governo)',
  200007: 'Acessibilidade (pessoa com deficiência)',
  200008: 'Acessibilidade (venda ao governo)',
  200009: 'Medicamentos',
  200011: 'Nutrição enteral (venda ao governo)',
  200013: 'Absorventes e higiene menstrual',
  200014: 'Hortifrúti e ovos',
  200028: 'Educação',
  200029: 'Saúde',
  200030: 'Dispositivos médicos',
  200031: 'Acessibilidade (pessoa com deficiência)',
  200032: 'Medicamentos',
  200033: 'Nutrição enteral ou parenteral',
  200034: 'Alimentos',
  200035: 'Higiene pessoal e limpeza',
  200038: 'Insumos agropecuários',
  200039: 'Produções artísticas e culturais',
  200043: 'Soberania nacional (venda ao governo)',
  200044: 'Segurança da informação',
};

const ehGoverno = (c) => /administracao publica|orgaos? public|administracao direta/.test(normalizar(`${c.descricao} ${c.descricaoTratamentoTributario || ''}`))
  || /governo/.test(normalizar(NOMES_BENEFICIO[c.codigo] || ''));

function reducaoDe(c) { return c?.possuiPercentualReducao ? Number(c.percentualReducaoCbs) || 0 : 0; }

function textoReducao(red) {
  if (red >= 100) return 'Imposto zero';
  return `${fmtCurto.format(red)}% menos imposto`;
}

function rotuloBeneficio(c) {
  const nome = NOMES_BENEFICIO[c.codigo] || cortar(curto(c.descricao), 50);
  return `${textoReducao(reducaoDe(c))} · ${nome}`;
}

/** Classificações com redução que a tabela oficial liga a este NCM/NBS, já validadas pela API. */
function beneficiosDoCodigo(tipo, codigo, d) {
  return emCache(`benef:${tipo}:${codigo}:${d}`, async () => {
    await carregarIndice();
    const fonte = (tipo === 'produto' ? IDX.beneficiosNcm : IDX.beneficiosNbs) || {};
    const candidatos = Object.entries(fonte)
      .filter(([, prefixos]) => prefixos.some((p) => codigo.startsWith(p)))
      .map(([cls]) => cls);
    if (!candidatos.length) return [];
    const mapa = await mapaClasses(d);
    const lista = candidatos.map((c) => mapa.get(c))
      // só benefícios ligados ao tipo de produto/serviço (os demais dependem de situações específicas:
      // Zona Franca, produtor rural, emergência de saúde… e ficam no modo técnico)
      .filter((c) => c && NOMES_BENEFICIO[c.codigo] && reducaoDe(c) > 0
        && (c.nomenclatura || '').includes(nomeTabela(tipo)));
    const validos = await Promise.all(lista.map(async (c) => {
      try { return (await aplicavel(tipo, c.codigo, codigo, d)).valido ? c : null; } catch { return c; }
    }));
    return validos.filter(Boolean)
      .map((c) => ({ codigo: c.codigo, rotulo: rotuloBeneficio(c), reducao: reducaoDe(c), governo: ehGoverno(c), classe: c }))
      .sort((a, b) => a.governo - b.governo || b.reducao - a.reducao || a.codigo.localeCompare(b.codigo));
  });
}

/* ---------------------------- Estado ------------------------------- */

const estado = {
  itens: [],
  seq: 0,
  ano: 2027,
  aliqPersonalizada: false,
  ultimo: null,
  /** Respostas sobre a empresa, usadas na simulação e no guia. */
  empresa: { regime: '', clientes: '', atividade: '', escritorio: '', ...lerStorage(CHAVE_EMPRESA, {}) },
};

function gravarEmpresa(mudancas) {
  Object.assign(estado.empresa, mudancas);
  gravarStorage(CHAVE_EMPRESA, estado.empresa);
}

function novoItem(tipo, dadosIniciais = {}) {
  return {
    tipo,
    nome: '',
    termo: '',
    codigo: '',
    descCodigo: '',
    sujeitoIS: false,
    sujeitoISFuturo: false,
    cClassTrib: CLASSE_NORMAL,
    modoPreco: 'receber',
    valor: '',
    quantidade: 1,
    unidade: 'UN',
    isAliquota: '',
    isPapel: 'revenda',
    isClass: '000001',
    conferir: false,
    ...dadosIniciais,
    id: ++estado.seq,
  };
}

const ui = {
  data: $('#op-data'),
  uf: $('#op-uf'),
  municipio: $('#op-municipio'),
  doc: $('#op-doc'),
  regime: $('#op-regime'),
  cliente: $('#op-cliente'),
  escritorio: $('#op-escritorio'),
  aliqCbs: $('#aliq-cbs'),
  aliqIbsUf: $('#aliq-ibs-uf'),
  aliqIbsMun: $('#aliq-ibs-mun'),
  listaItens: $('#lista-itens'),
  resultado: $('#resultado'),
  busca: $('#busca-produto'),
};

const dataOp = () => ui.data.value || hojeISO();
const anoOp = () => Number(dataOp().slice(0, 4));
const usaAliquotasInformadas = () => anoOp() >= 2027;
const modoTecnico = () => document.body.classList.contains('modo-tecnico');

const salvarRascunho = debounce(() => gravarStorage(CHAVE_RASCUNHO, capturarFormulario()), 300);

/* ------------------------------ Abas -------------------------------- */

/** Funções chamadas ao abrir cada aba (o guia.js registra as dele aqui). */
const aoAbrirAba = {};

/** Abre uma aba; `alvo` é uma parte dela (ex.: abrirAba('cronograma', 'split')). O endereço muda junto, para poder compartilhar. */
function abrirAba(nome, alvo = '') {
  if (!$(`#aba-${nome}`)) return;
  $$('.aba').forEach((b) => {
    const ativa = b.dataset.aba === nome;
    b.classList.toggle('ativa', ativa);
    b.setAttribute('aria-selected', ativa);
    if (ativa) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  history.replaceState(null, '', `#${nome}${alvo ? `/${alvo}` : ''}`);
  $$('.painel').forEach((p) => p.classList.toggle('ativo', p.id === `aba-${nome}`));
  if (nome === 'historico') renderHistorico();
  if (nome === 'consultar') { buscarConsulta(); $('#busca-consulta').focus(); }
  window.scrollTo({ top: 0 });
  aoAbrirAba[nome]?.(alvo);
  if (nome === 'simular' && alvo === 'lote') { $('#bloco-lote').open = true; $('#texto-lote').focus(); }
}

/* --------------------------- Modo técnico ---------------------------- */

function aplicarModoTecnico(ligado) {
  document.body.classList.toggle('modo-tecnico', ligado);
  $('#chk-tecnico').checked = ligado;
  gravarStorage(CHAVE_TECNICO, ligado);
  if (!ligado && modoConsulta() === 'class') {
    $('input[name="modo-consulta"][value="produto"]').checked = true;
    buscarConsulta();
  }
}

/* --------------------------- Status da API --------------------------- */

/** Confere se a calculadora oficial responde. Publicada, espera ela "acordar" (até cerca de 1 minuto e meio). */
async function verificarApi() {
  const s = $('#status-api');
  s.className = 'status-api carregando';
  $('.texto', s).textContent = LOCAL ? 'Conectando…' : 'Ligando a calculadora…';
  const limite = Date.now() + (LOCAL ? 8000 : 90000);
  try {
    let v = null;
    while (!v) {
      try { v = await dados.versao(); } catch (e) { if (Date.now() > limite) throw e; await esperar(1500); }
    }
    s.className = 'status-api ok';
    $('.texto', s).textContent = `API conectada · base ${v.versaoDb}`;
    s.title = `${v.descricaoVersaoDb || ''} (${dataBR(v.dataVersaoDb)})`;
    $('#versao-rodape').textContent = `Calculadora oficial v${v.versaoApp} · base de dados ${v.versaoDb}`;
    return true;
  } catch {
    s.className = 'status-api erro';
    $('.texto', s).textContent = 'Calculadora desligada';
    s.title = 'A calculadora oficial não respondeu.';
    return false;
  }
}

/* ------------------------ Quando e onde ------------------------- */

function titulo(nome) {
  return String(nome).toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, e, l) => e + l.toUpperCase())
    .replace(/\s(De|Da|Do|Das|Dos|E)\s/g, (m) => m.toLowerCase());
}

async function carregarUfs(ufSelecionada) {
  const ufs = await dados.ufs();
  ui.uf.replaceChildren(...ufs
    .slice().sort((a, b) => a.sigla.localeCompare(b.sigla))
    .map((u) => el('option', { value: u.sigla, 'data-codigo': u.codigo, text: `${titulo(u.nome)} (${u.sigla})` })));
  ui.uf.value = ufSelecionada || 'SP';
}

async function carregarMunicipios(municipioSelecionado) {
  ui.municipio.replaceChildren(el('option', { text: 'Carregando…' }));
  const lista = await dados.municipios(ui.uf.value);
  ui.municipio.replaceChildren(...lista.map((m) => el('option', { value: m.codigo, text: m.nome })));
  const capitais = { SP: 3550308, RJ: 3304557, MG: 3106200, RS: 4314902, PR: 4106902, SC: 4205407, BA: 2927408, PE: 2611606, CE: 2304400, GO: 5208707, DF: 5300108, PA: 1501402, AM: 1302603, ES: 3205309 };
  const alvo = municipioSelecionado || capitais[ui.uf.value];
  if (alvo && lista.some((m) => m.codigo === Number(alvo))) ui.municipio.value = String(alvo);
}

const codigoUf = () => Number(ui.uf.selectedOptions[0]?.dataset.codigo);

const LEGENDA_ANO = { 2026: 'teste', 2027: 'CBS 10,4%', 2028: 'CBS', 2029: 'IBS 10%', 2030: 'IBS 20%', 2031: 'IBS 30%', 2032: 'IBS 40%', 2033: 'completa' };

function renderAnos() {
  $('#anos').replaceChildren(...ANOS.map((a) => el('button', {
    type: 'button', class: 'ano-chip', role: 'radio', 'data-ano': a,
    onclick: () => escolherAno(a),
  }, el('strong', { text: a }), el('small', { text: LEGENDA_ANO[a] }))));
}

function dataDoAno(ano) {
  const hoje = hojeISO();
  // em 2027 a cobrança só começa em 1º de março: antes disso não há preço novo para simular
  const inicio = ano === 2027 ? INICIO_COBRANCA : `${ano}-01-01`;
  return Number(hoje.slice(0, 4)) === ano && hoje > inicio ? hoje : inicio;
}

function anoPadrao() {
  const hoje = hojeISO();
  const ano = Number(hoje.slice(0, 4)) + (Number(hoje.slice(5, 7)) >= 10 ? 1 : 0);
  return Math.min(2033, Math.max(2026, ano));
}

async function escolherAno(ano) {
  ui.data.value = dataDoAno(ano);
  estado.aliqPersonalizada = false;
  await aoMudarData();
}

/** Porcentagens de cada ano (conteudo.js): 2027 é oficial, os anos seguintes são estimativas. */
const cenarioDoAno = (ano) => (ano <= 2026 ? null : CENARIOS[Math.min(ano, 2033)]);
const CENARIO_PLENO = CENARIOS[2033];

const antesDaCobranca = () => anoOp() === 2027 && dataOp() < INICIO_COBRANCA;

/** Selo de confiança das porcentagens em uso: [texto, classe]. */
function seloAliquotas() {
  if (!usaAliquotasInformadas()) return ['Oficial · ano de teste', 'oficial'];
  if (estado.aliqPersonalizada) return ['Valores seus', 'simulado'];
  return cenarioDoAno(anoOp()).oficial ? ['Oficial', 'oficial'] : ['Estimativa', 'simulado'];
}

function textoFase(ano) {
  if (ano < 2026) return 'Antes de 2026 a reforma ainda não vale.';
  if (antesDaCobranca()) return `Em ${dataBR(dataOp())} ainda não há cobrança: o início passou para 1º de março de 2027. A conta mostra como ficaria a partir dessa data.`;
  if (ano === 2027) return 'Em 1º de março de 2027 o imposto federal novo (CBS) começa de verdade e substitui o PIS e a Cofins. O imposto do estado e da cidade (IBS) ainda é simbólico. O ICMS e o ISS continuam existindo e não entram nesta conta.';
  if (ano === 2026) return '2026 é o ano de teste: o imposto novo aparece na nota fiscal (1% no total), mas você continua pagando os impostos de hoje (PIS, Cofins, ICMS e ISS). Ainda não há nada a mais para pagar.';
  if (ano <= 2028) return `Em ${ano} o imposto federal novo (CBS) começa de verdade e substitui o PIS e a Cofins. O imposto do estado e da cidade (IBS) ainda é simbólico. O ICMS e o ISS continuam existindo e não entram nesta conta.`;
  if (ano <= 2032) return `Em ${ano} acontece a troca gradual: o IBS aumenta e o ICMS e o ISS diminuem na mesma medida. A parte do ICMS e do ISS que ainda existe não entra nesta conta.`;
  return `Em ${ano} a reforma está completa: só existem os impostos novos (CBS e IBS).`;
}

function marcarAno() {
  const ano = Math.min(2033, Math.max(2026, anoOp()));
  $$('.ano-chip').forEach((b) => {
    const ativo = Number(b.dataset.ano) === ano;
    b.classList.toggle('ativo', ativo);
    b.setAttribute('aria-checked', ativo);
  });
  $('#fase-info').textContent = textoFase(anoOp());
}

function aplicarAliquotas(c) {
  ui.aliqCbs.value = c.cbs;
  ui.aliqIbsUf.value = c.ibsUf;
  ui.aliqIbsMun.value = c.ibsMun;
}

function aliquotasAtuais() {
  return { cbs: Number(ui.aliqCbs.value) || 0, ibsUf: Number(ui.aliqIbsUf.value) || 0, ibsMun: Number(ui.aliqIbsMun.value) || 0 };
}

function marcarCenario() {
  const a = aliquotasAtuais();
  const igual = (c) => c && c.cbs === a.cbs && c.ibsUf === a.ibsUf && c.ibsMun === a.ibsMun;
  $('[data-cenario="ano"]').classList.toggle('ativo', igual(cenarioDoAno(anoOp())));
  $('[data-cenario="pleno"]').classList.toggle('ativo', igual(CENARIO_PLENO));
  $('[data-cenario="teto"]').classList.toggle('ativo', igual(CENARIO_TETO));
  const c = cenarioDoAno(anoOp());
  $('#cenario-ano-desc').textContent = c ? `CBS ${pctCurto(c.cbs)} · IBS ${pctCurto(c.ibsUf + c.ibsMun)}` : '';
}

async function aoMudarData() {
  if (usaAliquotasInformadas() && !estado.aliqPersonalizada) aplicarAliquotas(cenarioDoAno(anoOp()));
  marcarAno();
  await atualizarResumoAliquotas();
  estado.itens.forEach((it) => { carregarDetalheCodigo(it); atualizarBeneficios(it); mostrarClasse(it); });
  salvarRascunho();
}

let pedidoAliq = 0;
async function atualizarResumoAliquotas() {
  const box = $('#resumo-aliquotas');
  const meu = ++pedidoAliq;
  const informadas = usaAliquotasInformadas();
  $('#btn-ajustar-aliquotas').hidden = !informadas;
  if (!informadas) $('#painel-aliquotas').hidden = true;
  marcarCenario();
  let cbs; let ibs; let selo; let detalhe;
  if (informadas) {
    const a = aliquotasAtuais();
    cbs = a.cbs; ibs = a.ibsUf + a.ibsMun;
    detalhe = anoOp() >= 2029 && !estado.aliqPersonalizada
      ? 'A divisão entre estado e cidade ainda não foi definida; a estimativa vai toda na parte do estado.'
      : `Imposto estadual ${pctCurto(a.ibsUf)} + municipal ${pctCurto(a.ibsMun)}`;
  } else {
    box.replaceChildren(el('div', { class: 'dica', text: 'Consultando as porcentagens oficiais…' }));
    const d = dataOp();
    const ler = (p) => p.then((r) => Number(r.aliquotaReferencia) || 0).catch(() => NaN);
    const [u, e, m] = await Promise.all([ler(dados.aliqUniao(d)), ler(dados.aliqUf(codigoUf(), d)), ler(dados.aliqMun(ui.municipio.value, d))]);
    if (meu !== pedidoAliq) return;
    cbs = u; ibs = (e || 0) + (m || 0);
    detalhe = `Estadual ${pctCurto(e)} + municipal ${pctCurto(m)}`;
  }
  const total = (cbs || 0) + (ibs || 0);
  const [textoSelo, classeSelo] = seloAliquotas();
  selo = el('span', { class: `selo ${classeSelo}`, text: textoSelo });
  box.replaceChildren(
    el('div', { class: 'aliq-total' },
      el('div', {}, el('span', { class: 'aliq-numero', text: pctCurto(total) }), ' ', el('span', { class: 'aliq-legenda', text: 'somados ao seu preço' })),
      selo),
    el('div', { class: 'aliq-partes' },
      el('span', {}, el('i', { class: 'bolinha cbs' }), `Federal (CBS) ${pctCurto(cbs)}`),
      el('span', { title: detalhe }, el('i', { class: 'bolinha ibs' }), `Estado e cidade (IBS) ${pctCurto(ibs)}`)),
    el('p', { class: 'dica pequeno', text: `${origemAliquotas()} Produtos e serviços com benefício pagam menos (ou nada). Isso é calculado item a item.` }));
}

function origemAliquotas() {
  const ano = anoOp();
  if (estado.aliqPersonalizada || ano === 2026) return '';
  if (ano === 2027) return 'CBS fixada pelo Senado (Resolução 61/2026).';
  if (ano === 2028) return 'A de 2028 ainda não saiu: repetimos a de 2027.';
  if (ano <= 2032) return `Estimativa: CBS de referência de 2027 mais ${(ano - 2028) * 10}% do IBS cheio previsto.`;
  return 'Estimativa do Comitê Gestor do IBS: 27,91% no total.';
}

/** Aviso do passo 1 conforme o regime: no MEI e no Simples puro o imposto novo não se soma ao preço. */
function mostrarAvisoRegime() {
  const aviso = AVISO_REGIME[ui.regime.value] || '';
  const box = $('#aviso-regime');
  box.hidden = !aviso;
  box.textContent = aviso;
}

/* ------------------------- Autocompletar ---------------------------- */

function autocompletar(input, lista, { fonte, aoEscolher, render, minimo = 1, mensagemVazia = 'Nenhum resultado.' }) {
  let opcoes = [];
  let indice = -1;
  let pedido = 0;

  const fechar = () => { lista.hidden = true; indice = -1; };
  const destacar = (i) => {
    const lis = $$('li[data-i]', lista);
    lis.forEach((li) => li.classList.remove('destaque'));
    if (lis[i]) { lis[i].classList.add('destaque'); lis[i].scrollIntoView({ block: 'nearest' }); }
    indice = i;
  };
  const escolher = (i) => {
    const op = opcoes[i];
    if (!op) return;
    fechar();
    aoEscolher(op);
  };
  const desenhar = render || ((o) => [el('span', { class: 'cod', text: o.codigo }), el('span', { text: o.descricao })]);

  const atualizar = debounce(async () => {
    const meu = ++pedido;
    if (input.value.trim().length < minimo) { opcoes = []; fechar(); return; }
    lista.hidden = false;
    lista.replaceChildren(el('li', { class: 'info', text: 'Buscando…' }));
    try {
      const res = await fonte(input.value);
      if (meu !== pedido) return;
      opcoes = res;
      if (!res.length) {
        lista.replaceChildren(el('li', { class: 'info', text: typeof mensagemVazia === 'function' ? mensagemVazia(input.value) : mensagemVazia }));
        return;
      }
      lista.replaceChildren(...res.map((o, i) => el('li', {
        'data-i': i,
        onmousedown: (ev) => { ev.preventDefault(); escolher(i); },
      }, desenhar(o))));
      indice = -1;
    } catch (e) {
      if (meu === pedido) lista.replaceChildren(el('li', { class: 'info', text: `Erro ao buscar: ${e.message}` }));
    }
  }, 150);

  input.addEventListener('input', atualizar);
  input.addEventListener('focus', () => { if (input.value) atualizar(); });
  input.addEventListener('blur', () => setTimeout(fechar, 120));
  input.addEventListener('keydown', (ev) => {
    if (lista.hidden) return;
    const n = opcoes.length;
    if (ev.key === 'ArrowDown') { ev.preventDefault(); destacar(Math.min(indice + 1, n - 1)); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); destacar(Math.max(indice - 1, 0)); }
    else if (ev.key === 'Enter') { ev.preventDefault(); escolher(indice >= 0 ? indice : 0); }
    else if (ev.key === 'Escape') { fechar(); }
  });
}

/** Desenho de um resultado da busca de produtos/serviços. */
function desenharProduto(o) {
  return [
    el('span', { class: `badge-tipo ${o.tipo}`, text: o.tipo === 'produto' ? 'Produto' : 'Serviço' }),
    el('span', { class: 'sug-texto' },
      el('strong', { text: o.rotulo }),
      o.contexto && normalizar(o.contexto) !== normalizar(o.rotulo) ? el('small', { text: o.contexto }) : null),
    el('span', { class: 'cod so-tecnico', text: formatarCodigo(o.tipo, o.codigo) }),
  ];
}

const mensagemBuscaVazia = (termo) => (/\d/.test(termo)
  ? 'Nenhum código começa com esses números.'
  : `Não encontramos "${termo.trim()}". Tente outra palavra: o nome no singular, o material (ex.: "camiseta algodão") ou o tipo do serviço. Também dá para digitar os números do código que aparece na nota fiscal de compra.`);

async function fonteProdutos(termo, opcoes) {
  await carregarIndice();
  return buscarProdutos(termo, opcoes);
}

/* ------------------------------ Itens ------------------------------- */

const elementosItem = new Map(); // id -> elemento

function renderItens() {
  elementosItem.clear();
  ui.listaItens.replaceChildren(...estado.itens.map((it) => criarElementoItem(it)));
}

const nomeItem = (it) => it.nome?.trim() || it.descCodigo || formatarCodigo(it.tipo, it.codigo) || 'Item';

function nomeDoTermo(termo, op) {
  const t = String(termo || '').trim();
  if (!t || /^\d[\d.\-\s]*$/.test(t)) return cortar(op.rotulo.split(' · ')[0], 60);
  return maiuscula(t);
}

function adicionarDaBusca(op, termo) {
  const it = novoItem(op.tipo, { codigo: op.codigo, descCodigo: op.rotulo, termo: termo || '', nome: nomeDoTermo(termo, op) });
  estado.itens.push(it);
  renderItens();
  salvarRascunho();
  const raiz = elementosItem.get(it.id);
  raiz?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  $('.in-valor', raiz)?.focus();
  return it;
}

function trocarCodigo(it, op) {
  it.tipo = op.tipo;
  it.codigo = op.codigo;
  it.descCodigo = op.rotulo;
  it.cClassTrib = CLASSE_NORMAL;
  it.sujeitoIS = false;
  it.sujeitoISFuturo = false;
  it.isAliquota = '';
  it.conferir = false;
  renderItens();
  salvarRascunho();
}

function criarElementoItem(it) {
  const frag = $('#tpl-item').content.cloneNode(true);
  const raiz = $('.item', frag);
  raiz.classList.add(it.tipo);
  raiz.dataset.id = it.id;
  elementosItem.set(it.id, raiz);

  $('.item-tipo', raiz).textContent = it.tipo === 'produto' ? 'Produto' : 'Serviço';
  $('.rotulo-codigo', raiz).textContent = it.tipo === 'produto' ? 'Código NCM do produto' : 'Código NBS do serviço';

  // nome
  const inNome = $('.in-nome', raiz);
  inNome.value = it.nome || '';
  inNome.addEventListener('input', () => { it.nome = inNome.value; salvarRascunho(); });

  // classificação oficial (texto) + trocar
  mostrarOficial(it);
  const troca = $('.item-troca', raiz);
  const inTroca = $('.in-troca', raiz);
  $('.item-trocar', raiz).addEventListener('click', () => {
    troca.hidden = !troca.hidden;
    if (!troca.hidden) { inTroca.value = it.termo || it.nome || ''; inTroca.focus(); inTroca.dispatchEvent(new Event('input')); }
  });
  autocompletar(inTroca, $('.item-troca .sugestoes', raiz), {
    fonte: (t) => fonteProdutos(t),
    render: desenharProduto,
    minimo: 2,
    mensagemVazia: mensagemBuscaVazia,
    aoEscolher: (op) => { it.termo = inTroca.value; trocarCodigo(it, op); },
  });
  inTroca.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') troca.hidden = true; });

  // preço
  const inValor = $('.in-valor', raiz);
  inValor.value = it.valor === '' ? '' : formatarValorCampo(lerValor(it.valor));
  inValor.addEventListener('input', () => { it.valor = inValor.value; inValor.classList.remove('invalido'); salvarRascunho(); });
  inValor.addEventListener('blur', () => { const v = lerValor(inValor.value); if (Number.isFinite(v)) inValor.value = formatarValorCampo(v); });
  inValor.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') calcular(); });
  $$('.item-preco .segmentado button', raiz).forEach((b) => b.addEventListener('click', () => {
    it.modoPreco = b.dataset.modo;
    mostrarModoPreco(it);
    salvarRascunho();
  }));
  mostrarModoPreco(it);

  // código escolhido pela importação em lote: pede uma conferência
  const aviso = $('.item-conferir', raiz);
  aviso.hidden = !it.conferir;
  $('button', aviso).addEventListener('click', () => { it.conferir = false; aviso.hidden = true; salvarRascunho(); });

  // Imposto Seletivo: só quem fabrica ou importa paga
  const inIsAliq = $('.in-is-aliq', raiz);
  inIsAliq.value = it.isAliquota;
  inIsAliq.addEventListener('input', () => { it.isAliquota = inIsAliq.value; inIsAliq.classList.remove('invalido'); salvarRascunho(); });
  $$('.papel-is button', raiz).forEach((b) => b.addEventListener('click', () => {
    it.isPapel = b.dataset.papel;
    if (it.isPapel === 'fabrica') it.isClass = '000001';
    atualizarVisibilidadeIS(it);
    preencherClassesIS(it);
    salvarRascunho();
  }));

  // técnico: código
  const inCodigo = $('.in-codigo', raiz);
  inCodigo.placeholder = it.tipo === 'produto' ? 'Ex.: 6109 ou camiseta' : 'Ex.: 1.2201 ou ensino';
  inCodigo.value = formatarCodigo(it.tipo, it.codigo);
  autocompletar(inCodigo, $('.campo-codigo .sugestoes', raiz), {
    fonte: (t) => fonteProdutos(t, { tipo: it.tipo }),
    render: (o) => [el('span', { class: 'cod', text: formatarCodigo(o.tipo, o.codigo) }), el('span', { text: o.rotulo })],
    minimo: 2,
    mensagemVazia: mensagemBuscaVazia,
    aoEscolher: (op) => trocarCodigo(it, op),
  });
  inCodigo.addEventListener('blur', () => setTimeout(() => {
    const digitos = inCodigo.value.replace(/\D/g, '');
    const tamanho = it.tipo === 'produto' ? 8 : 9;
    if (digitos.length === tamanho && digitos !== it.codigo) {
      trocarCodigo(it, { tipo: it.tipo, codigo: digitos, rotulo: rotuloCodigo(it.tipo, digitos) });
      return;
    }
    inCodigo.value = formatarCodigo(it.tipo, it.codigo);
  }, 160));

  // técnico: classificação
  const inClass = $('.in-class', raiz);
  autocompletar(inClass, $('.campo-class .sugestoes', raiz), {
    fonte: async (termo) => filtrarClasses(await classesParaItem(it), termo),
    minimo: 0,
    aoEscolher: (op) => escolherClasse(it, op.codigo),
  });
  inClass.addEventListener('focus', () => { inClass.select(); inClass.dispatchEvent(new Event('input')); });
  inClass.addEventListener('blur', () => setTimeout(() => mostrarClasse(it), 150));

  // técnico: quantidade, unidade, classe do IS
  const inQtd = $('.in-qtd', raiz);
  const inUnid = $('.in-unidade', raiz);
  const inIsClass = $('.in-is-class', raiz);
  inQtd.value = it.quantidade;
  inUnid.value = it.unidade;
  inQtd.addEventListener('input', () => { it.quantidade = inQtd.value; salvarRascunho(); });
  inUnid.addEventListener('change', () => { it.unidade = inUnid.value; salvarRascunho(); });
  inIsClass.addEventListener('change', () => { it.isClass = inIsClass.value; salvarRascunho(); });

  $('.item-remover', raiz).addEventListener('click', () => {
    estado.itens = estado.itens.filter((x) => x.id !== it.id);
    renderItens();
    salvarRascunho();
  });
  $('.item-duplicar', raiz).addEventListener('click', () => {
    const { id, ...resto } = it;
    const copia = novoItem(it.tipo, resto);
    estado.itens.splice(estado.itens.indexOf(it) + 1, 0, copia);
    renderItens();
    salvarRascunho();
  });

  queueMicrotask(() => {
    carregarDetalheCodigo(it);
    atualizarBeneficios(it);
    mostrarClasse(it);
    preencherClassesIS(it);
  });
  return raiz;
}

function mostrarOficial(it) {
  const raiz = elementosItem.get(it.id);
  if (!raiz) return;
  const rot = rotuloCodigo(it.tipo, it.codigo) || it.descCodigo;
  const alvo = $('.oficial-texto', raiz);
  alvo.replaceChildren(
    el('span', { class: 'oficial-rotulo', text: 'Na tabela oficial: ' }),
    rot || (it.codigo ? formatarCodigo(it.tipo, it.codigo) : 'não escolhido'));
  alvo.title = hierarquiaCodigo(it.tipo, it.codigo).map((h) => h.descricao).join(' › ');
}

function mostrarModoPreco(it) {
  const raiz = elementosItem.get(it.id);
  if (!raiz) return;
  const cobrar = it.modoPreco === 'cobrar';
  $$('.item-preco .segmentado button', raiz).forEach((b) => {
    const ativo = b.dataset.modo === it.modoPreco;
    b.classList.toggle('ativo', ativo);
    b.setAttribute('aria-checked', ativo);
  });
  $('.dica-preco', raiz).textContent = cobrar
    ? 'O preço final que o cliente vai pagar, com os impostos já incluídos. A calculadora mostra quanto sobra para você.'
    : 'Quanto você quer que sobre para você, sem os impostos. A calculadora mostra quanto cobrar do cliente.';
}

/** Consulta o detalhe oficial do código: Imposto Seletivo e, se faltar, um nome legível. */
async function carregarDetalheCodigo(it) {
  if (!it.codigo) return;
  try { await carregarIndice(); } catch { /* sem índice: usa a API */ }
  if (!rotuloCodigo(it.tipo, it.codigo)) {
    try {
      const d = it.tipo === 'produto' ? await dados.ncm(it.codigo, dataOp()) : await dados.nbs(it.codigo, dataOp());
      it.descCodigo = curto(d.subitem || d.item || d.subposicao || d.posicao || d.capitulo || '');
    } catch { /* código fora de vigência */ }
  } else {
    it.descCodigo = rotuloCodigo(it.tipo, it.codigo);
  }
  mostrarOficial(it);
  if (it.tipo === 'produto') {
    try {
      const d = await dados.ncm(it.codigo, dataOp());
      it.sujeitoIS = Boolean(d.tributadoPeloImpostoSeletivo);
      // Em 2026 o Imposto Seletivo ainda não vale; a tabela de 2027 serve só para avisar.
      it.sujeitoISFuturo = it.sujeitoIS || (anoOp() < 2027
        && Boolean((await dados.ncm(it.codigo, '2027-01-01').catch(() => ({}))).tributadoPeloImpostoSeletivo));
    } catch {
      it.sujeitoIS = false;
    }
  } else {
    it.sujeitoIS = false;
    it.sujeitoISFuturo = false;
  }
  atualizarVisibilidadeIS(it);
}

/** Porcentagem do Imposto Seletivo de 2027 para o NCM: { aliquota, nome } ou null. */
function seletivoDoNcm(codigo) {
  const achado = SELETIVO_2027.filter(([p]) => codigo.startsWith(p)).sort((a, b) => b[0].length - a[0].length)[0];
  return achado ? { aliquota: achado[1], nome: achado[2] } : null;
}

const fabricaIS = (it) => it.isPapel === 'fabrica';

function atualizarVisibilidadeIS(it) {
  const raiz = elementosItem.get(it.id);
  if (!raiz) return;
  const produto = it.tipo === 'produto';
  const comIS = produto && it.sujeitoIS && usaAliquotasInformadas();
  $('.bloco-is', raiz).hidden = !comIS;
  $('.campo-is-class', raiz).hidden = !comIS || !fabricaIS(it);
  const lei = produto ? seletivoDoNcm(it.codigo) : null;
  if (comIS) {
    $$('.papel-is button', raiz).forEach((b) => {
      const ativo = b.dataset.papel === it.isPapel;
      b.classList.toggle('ativo', ativo);
      b.setAttribute('aria-checked', ativo);
    });
    if (fabricaIS(it) && it.isAliquota === '' && lei?.aliquota != null) {
      it.isAliquota = String(lei.aliquota);
      $('.in-is-aliq', raiz).value = it.isAliquota;
    }
    $('.linha-is', raiz).hidden = !fabricaIS(it);
    $('.dica-is', raiz).textContent = !fabricaIS(it)
      ? 'Quem revende não paga esse imposto: ele já veio embutido no preço do fornecedor e não gera crédito.'
      : lei?.aliquota != null
        ? `Em 2027: ${pctCurto(lei.aliquota)} (${lei.nome}).${anoOp() > 2027 ? ' A de 2028 em diante ainda não saiu; repetimos a de 2027.' : ''}`
        : lei ? `${maiuscula(lei.nome)}.` : 'Não encontramos a porcentagem de 2027 para este produto. Confirme com o seu contador.';
  }
  // a lei inclui alguns produtos que a base oficial da calculadora ainda não marca (ex.: vinho em garrafa)
  $('.aviso-is-base', raiz).hidden = !(produto && lei?.aliquota && !it.sujeitoIS && usaAliquotasInformadas());
  if (lei?.aliquota) $('.aviso-is-base', raiz).textContent = `ℹ A regra de 2027 cobra Imposto Seletivo deste produto (${pctCurto(lei.aliquota)}, ${lei.nome}) de quem fabrica ou importa. A base da calculadora oficial ainda não calcula esse caso, então ele não entra nesta conta.`;
  $('.aviso-is-2026', raiz).hidden = !(produto && it.sujeitoISFuturo && !usaAliquotasInformadas());
}

async function preencherClassesIS(it) {
  const raiz = elementosItem.get(it.id);
  if (!raiz) return;
  const sel = $('.in-is-class', raiz);
  try {
    const lista = await dados.classesIS(dataOp() < '2027-01-01' ? '2027-01-01' : dataOp());
    sel.replaceChildren(...lista.map((c) => el('option', { value: c.codigo, text: `${c.codigo} · ${limparTexto(c.descricao)}` })));
    sel.value = it.isClass;
    if (!sel.value && lista[0]) { sel.value = lista[0].codigo; it.isClass = lista[0].codigo; }
  } catch {
    sel.replaceChildren(el('option', { value: '000001', text: '000001 · Primeiro fornecimento de bem' }));
  }
}

/* ---- Benefício do item (chips) ---- */

async function atualizarBeneficios(it) {
  const raiz = elementosItem.get(it.id);
  if (!raiz || !it.codigo) return;
  const box = $('.item-beneficio', raiz);
  box.replaceChildren(el('div', { class: 'rotulo-mini', text: 'Imposto deste item' }), el('div', { class: 'dica pequeno', text: 'Verificando se tem imposto reduzido…' }));
  let lista = [];
  try { lista = await beneficiosDoCodigo(it.tipo, it.codigo, dataOp()); } catch { lista = []; }
  it._beneficios = lista;
  if (!elementosItem.get(it.id)) return;
  renderBeneficios(it);
}

function renderBeneficios(it) {
  const raiz = elementosItem.get(it.id);
  if (!raiz) return;
  const box = $('.item-beneficio', raiz);
  const lista = it._beneficios || [];
  const chip = (codigo, texto, extra = '') => el('button', {
    type: 'button',
    class: `chip-beneficio ${extra} ${it.cClassTrib === codigo ? 'ativo' : ''}`,
    'aria-pressed': it.cClassTrib === codigo,
    onclick: () => escolherClasse(it, codigo),
  }, texto);
  const chips = [chip(CLASSE_NORMAL, 'Normal (sem redução)')];
  for (const b of lista) chips.push(chip(b.codigo, b.rotulo, b.governo ? 'governo' : ''));
  const conhecidas = new Set([CLASSE_NORMAL, ...lista.map((b) => b.codigo)]);
  if (!conhecidas.has(it.cClassTrib)) chips.push(chip(it.cClassTrib, `Outra: ${it.cClassTrib}`, 'outra'));

  const escolhido = lista.find((b) => b.codigo === it.cClassTrib);
  let dica;
  if (escolhido) {
    dica = escolhido.governo
      ? 'Essa opção só vale para vendas a órgãos públicos.'
      : 'Use só se o seu produto ou serviço se encaixa mesmo nesse benefício. Na dúvida, confirme com o seu contador.';
  } else if (lista.some((b) => !b.governo)) {
    dica = 'Este item pode pagar menos imposto em alguns casos. Toque numa opção para simular.';
  } else if (lista.length) {
    dica = 'Só há redução para vendas a órgãos públicos.';
  } else {
    dica = 'Não encontramos redução de imposto para este item.';
  }
  box.replaceChildren(
    el('div', { class: 'rotulo-mini', text: 'Imposto deste item' }),
    el('div', { class: 'chips-beneficio', role: 'group' }, chips),
    el('small', { class: 'dica-beneficio', text: dica }));
}

function escolherClasse(it, codigo) {
  it.cClassTrib = codigo;
  const raiz = elementosItem.get(it.id);
  raiz?.classList.remove('com-erro');
  $('.in-class', raiz)?.classList.remove('invalido');
  renderBeneficios(it);
  mostrarClasse(it);
  salvarRascunho();
}

/* ---- Classificação (modo técnico) ---- */

async function classesParaItem(it) {
  const d = dataOp();
  let lista = await dados.classes(d);
  const doc = Number(ui.doc.value);
  // Não filtramos pela lista "classificações por NBS" da API: ela omite combinações que a própria
  // validação (nbs-aplicavel) e o cálculo aceitam (ex.: NBS 122011200 + 200028).
  const alvo = nomeTabela(it.tipo);
  lista = lista.filter((c) => (c.nomenclatura || '').includes(alvo));
  if (doc) lista = lista.filter((c) => !c.tiposDfeClassificacao?.length || c.tiposDfeClassificacao.some((t) => t.tipo === doc));
  return lista.map(paraOpcaoClasse);
}

const SINONIMOS_CLASSE = {
  200003: 'cesta basica nacional alimentos comida mercado',
  200034: 'cesta basica estendida alimentos comida mercado',
  200014: 'hortifruti hortalicas verduras legumes feira',
  200009: 'farmacia remedio',
  200032: 'farmacia remedio manipulacao',
  200028: 'escola faculdade curso mensalidade ensino',
  200029: 'medico clinica hospital consulta exame',
  200035: 'higiene limpeza produtos de limpeza',
  200013: 'absorvente',
};

function paraOpcaoClasse(c) {
  const descricao = limparTexto(c.descricao);
  return {
    codigo: c.codigo,
    descricao,
    _busca: normalizar(`${c.codigo} ${descricao} ${c.descricaoTratamentoTributario || ''} ${SINONIMOS_CLASSE[c.codigo] || ''} ${NOMES_BENEFICIO[c.codigo] || ''}`),
  };
}

function filtrarClasses(lista, termo, limite = 80) {
  const t = normalizar(termo).trim();
  if (!t) return lista.slice(0, limite);
  const palavras = t.split(/\s+/).filter(Boolean);
  return lista.filter((x) => palavras.every((p) => x._busca.includes(p))).slice(0, limite);
}

function tagsClasse(c) {
  const tags = [];
  if (!c) return tags;
  const red = reducaoDe(c);
  if (red >= 100) tags.push(['Alíquota zero', '']);
  else if (red > 0) tags.push([`Redução de ${fmtCurto.format(red)}%`, '']);
  else if (c.tipoAliquota === 'Padrão') tags.push(['Alíquota padrão', 'neutra']);
  else if (c.tipoAliquota) tags.push([c.tipoAliquota, 'neutra']);
  if (c.indicaApropriacaoCreditoAdquirenteCbs || c.indicaApropriacaoCreditoAdquirenteIbs) tags.push(['Gera crédito ao comprador', 'ok']);
  else tags.push(['Sem crédito ao comprador', 'alerta']);
  return tags;
}

async function mostrarClasse(it) {
  const raiz = elementosItem.get(it.id);
  if (!raiz) return;
  const inClass = $('.in-class', raiz);
  const info = $('.info-class', raiz);
  try {
    const c = (await mapaClasses(dataOp())).get(it.cClassTrib);
    if (document.activeElement !== inClass) inClass.value = c ? `${c.codigo} · ${limparTexto(c.descricao)}` : it.cClassTrib;
    const tags = tagsClasse(c).map(([t, cls]) => el('span', { class: `tag ${cls}`, text: t }));
    if (!c) tags.push(el('span', { class: 'tag erro', text: 'Não vigente nesta data' }));
    info.replaceChildren(...tags);
    if (it.codigo && c) {
      const r = await aplicavel(it.tipo, it.cClassTrib, it.codigo, dataOp());
      info.append(el('span', {
        class: `tag ${r.valido ? 'ok' : 'erro'}`,
        text: r.valido ? `✓ Vale para este ${nomeTabela(it.tipo)}` : `✕ Não vale para este ${nomeTabela(it.tipo)}`,
      }));
    }
  } catch { /* tabela indisponível */ }
}

/* ------------------------- Exemplo / limpar ------------------------- */

async function carregarExemplo() {
  ui.data.value = INICIO_COBRANCA;
  estado.aliqPersonalizada = false;
  aplicarAliquotas(cenarioDoAno(2027));
  await carregarUfs('RS');
  await carregarMunicipios(4314902);
  ui.doc.value = '';
  estado.itens = [
    novoItem('produto', { nome: 'Camiseta de algodão', termo: 'camiseta', codigo: '61091000', valor: '50', modoPreco: 'receber' }),
    novoItem('produto', { nome: 'Arroz (pacote 5 kg)', termo: 'arroz', codigo: '10063021', cClassTrib: '200003', valor: '30', modoPreco: 'receber' }),
    novoItem('produto', { nome: 'Cerveja (fardo)', termo: 'cerveja', codigo: '22030000', valor: '60', modoPreco: 'cobrar' }),
    novoItem('servico', { nome: 'Mensalidade da escolinha', termo: 'escola', codigo: '122011200', cClassTrib: '200028', valor: '1200', modoPreco: 'cobrar' }),
  ];
  marcarAno();
  await atualizarResumoAliquotas();
  renderItens();
  salvarRascunho();
  notificar('Exemplo carregado. Veja os preços de cada item e clique em Calcular.');
}

function limparTudo() {
  estado.itens = [];
  estado.ultimo = null;
  renderItens();
  renderVazio();
  salvarRascunho();
  ui.busca.focus();
}

/* ---------------------------- Rascunho ------------------------------ */

function capturarFormulario() {
  return {
    data: ui.data.value,
    uf: ui.uf.value,
    municipio: ui.municipio.value,
    doc: ui.doc.value,
    regime: ui.regime.value,
    cliente: ui.cliente.value.trim(),
    aliq: { cbs: ui.aliqCbs.value, ibsUf: ui.aliqIbsUf.value, ibsMun: ui.aliqIbsMun.value },
    aliqPersonalizada: estado.aliqPersonalizada,
    itens: estado.itens.map((it) => Object.fromEntries(Object.entries(it).filter(([k]) => k !== 'id' && !k.startsWith('_')))),
  };
}

async function restaurarFormulario(f) {
  // simulações antigas usavam 01/01/2027, data anterior ao adiamento
  const data = f.data === '2027-01-01' ? INICIO_COBRANCA : f.data;
  ui.data.value = data && data >= '2026-01-01' ? data : dataDoAno(anoPadrao());
  if (f.regime != null) ui.regime.value = f.regime;
  ui.cliente.value = f.cliente || '';
  mostrarAvisoRegime();
  await carregarUfs(f.uf);
  await carregarMunicipios(f.municipio);
  ui.doc.value = f.doc || '';
  estado.aliqPersonalizada = Boolean(f.aliqPersonalizada);
  if (f.aliq && f.aliq.cbs !== '' && f.aliq.cbs != null) {
    ui.aliqCbs.value = f.aliq.cbs;
    ui.aliqIbsUf.value = f.aliq.ibsUf;
    ui.aliqIbsMun.value = f.aliq.ibsMun;
  }
  if (usaAliquotasInformadas() && (!estado.aliqPersonalizada || ui.aliqCbs.value === '')) aplicarAliquotas(cenarioDoAno(anoOp()));
  estado.itens = (f.itens || []).map((x) => novoItem(x.tipo, x));
  marcarAno();
  await atualizarResumoAliquotas();
  renderItens();
}

/* ----------------------------- Cálculo ------------------------------ */

function validarFormulario() {
  const problemas = [];
  if (!ui.data.value || ui.data.value < '2026-01-01') problemas.push('Escolha o ano da venda (de 2026 em diante).');
  if (!ui.municipio.value) problemas.push('Escolha a cidade.');
  if (!estado.itens.length) problemas.push('Pesquise e adicione pelo menos um produto ou serviço no passo 3.');
  if (usaAliquotasInformadas()) {
    for (const [inp, nome] of [[ui.aliqCbs, 'federal (CBS)'], [ui.aliqIbsUf, 'estadual (IBS)'], [ui.aliqIbsMun, 'municipal (IBS)']]) {
      const v = Number(inp.value);
      const ok = inp.value !== '' && v >= 0 && v <= 100;
      inp.classList.toggle('invalido', !ok);
      if (!ok) { problemas.push(`A porcentagem do imposto ${nome} é inválida. Use "Ajustar porcentagens".`); $('#painel-aliquotas').hidden = false; }
    }
  }
  estado.itens.forEach((it) => {
    const raiz = elementosItem.get(it.id);
    const n = `"${nomeItem(it)}"`;
    const codigoOk = /^\d{8,9}$/.test(it.codigo);
    $('.in-codigo', raiz).classList.toggle('invalido', !codigoOk);
    if (!codigoOk) problemas.push(`${n}: escolha o produto ou serviço na tabela oficial (botão "Trocar").`);
    const classOk = /^\d{6}$/.test(it.cClassTrib);
    if (!classOk) problemas.push(`${n}: escolha o tipo de imposto (Normal ou um benefício).`);
    const v = lerValor(it.valor);
    const valorOk = Number.isFinite(v) && v > 0;
    $('.in-valor', raiz).classList.toggle('invalido', !valorOk);
    if (!valorOk) problemas.push(`${n}: informe o preço.`);
    if (it.tipo === 'produto' && it.sujeitoIS && fabricaIS(it) && usaAliquotasInformadas()) {
      const a = Number(it.isAliquota);
      const isOk = it.isAliquota !== '' && a >= 0 && a <= 100;
      $('.in-is-aliq', raiz).classList.toggle('invalido', !isOk);
      if (!isOk) problemas.push(`${n}: informe a porcentagem do Imposto Seletivo.`);
    }
  });
  return problemas;
}

/** Monta a operação para a API. `bases` = valor sem impostos de cada item (id -> número). */
function montarOperacao(bases) {
  const informadas = usaAliquotasInformadas();
  const aliq = informadas
    ? { cbs: Number(ui.aliqCbs.value), ibsEstadual: Number(ui.aliqIbsUf.value), ibsMunicipal: Number(ui.aliqIbsMun.value) }
    : null;
  const itens = estado.itens.map((it, i) => {
    const valor = bases.get(it.id);
    const qtd = Number(it.quantidade) || 1;
    const o = { numero: i + 1, cst: it.cClassTrib.slice(0, 3), cClassTrib: it.cClassTrib };
    if (it.tipo === 'produto') {
      o.ncm = it.codigo;
      o.quantidade = qtd;
      o.unidade = it.unidade;
    } else {
      o.nbs = it.codigo;
    }
    const comIS = it.tipo === 'produto' && it.sujeitoIS && informadas;
    // 200007 = venda de bem já tributado pelo Imposto Seletivo em operação anterior (revenda)
    const isClass = fabricaIS(it) ? it.isClass : '200007';
    if (comIS) o.impostoSeletivo = { cst: isClass.slice(0, 3), cClassTrib: isClass, baseCalculo: valor, quantidade: qtd, unidade: it.unidade };
    else o.baseCalculo = valor;
    if (aliq) {
      o.aliquotasNominais = { ...aliq };
      if (comIS) o.aliquotasNominais.impostoSeletivo = { adValorem: fabricaIS(it) ? Number(it.isAliquota) : 0 };
    }
    return o;
  });
  const op = {
    id: idAleatorio(),
    versao: '1.0.0',
    dhFatoGerador: `${dataOp()}T12:00:00-03:00`,
    municipio: Number(ui.municipio.value),
    uf: ui.uf.value,
    itens,
  };
  if (ui.doc.value) op.tpDoc = Number(ui.doc.value);
  return op;
}

const chamarCalculo = (operacao) => chamar('/observabilidade/regime-geral', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify(operacao),
});

/**
 * "Vou cobrar do cliente": o valor digitado já inclui os impostos. Como o imposto é calculado sobre
 * o valor sem impostos, descobrimos esse valor por aproximações sucessivas usando a própria API.
 */
async function ajustarPrecosCobrados(bases, resposta) {
  let r = resposta;
  let operacao = null;
  for (let rodada = 0; rodada < 3; rodada++) {
    const porNumero = new Map((r.corpo.objetos || []).map((o) => [o.nObj, lerItemResposta(o)]));
    let mudou = false;
    estado.itens.forEach((it, i) => {
      if (it.modoPreco !== 'cobrar') return;
      const x = porNumero.get(i + 1);
      if (!x?.calculado) return;
      const alvo = arred(lerValor(it.valor));
      const base = bases.get(it.id);
      const total = base + x.vCBS + x.vIBS + x.vIS;
      const dif = arred(alvo - total);
      if (Math.abs(dif) < 0.005) return;
      let nova = arred(base + dif / (total / base));
      if (nova === base) nova = arred(base + Math.sign(dif) * 0.01);
      if (nova <= 0) return;
      bases.set(it.id, nova);
      mudou = true;
    });
    if (!mudou) break;
    operacao = montarOperacao(bases);
    const novo = await chamarCalculo(operacao);
    if (!novo.ok || !novo.corpo?.objetos) break;
    r = novo;
  }
  return { r, operacao };
}

async function calcular() {
  const problemas = validarFormulario();
  if (problemas.length) {
    renderProblemas(problemas);
    if (window.matchMedia('(max-width: 980px)').matches) ui.resultado.scrollIntoView({ behavior: 'smooth' });
    return;
  }
  const botao = $('#btn-calcular');
  botao.disabled = true;
  botao.textContent = 'Calculando…';
  ui.resultado.replaceChildren(el('div', { class: 'cartao' },
    el('div', { class: 'carregando-bloco' }, el('div', { class: 'girando' }), 'Calculando os impostos…')));
  try {
    const bases = new Map(estado.itens.map((it) => [it.id, arred(lerValor(it.valor))]));
    let operacao = montarOperacao(bases);
    let r = await chamarCalculo(operacao);
    if (r.ok && r.corpo?.objetos && estado.itens.some((it) => it.modoPreco === 'cobrar')) {
      const ajuste = await ajustarPrecosCobrados(bases, r);
      r = ajuste.r;
      if (ajuste.operacao) operacao = ajuste.operacao;
    }
    if (r.ok && r.corpo?.objetos) await renderResultado(operacao, r.corpo, r.headers.get('x-warning-dados-simulados'), bases);
    else renderErroGeral(r);
  } catch (e) {
    renderErroGeral({ status: 0, corpo: { title: 'Falha de comunicação com a calculadora', detail: e.message } });
  } finally {
    botao.disabled = false;
    botao.textContent = 'Calcular';
    if (window.matchMedia('(max-width: 980px)').matches) ui.resultado.scrollIntoView({ behavior: 'smooth' });
  }
}

/* ------------------------- Leitura da resposta ------------------------ */

const num = (v) => (v == null || v === '' ? 0 : Number(v)) || 0;

function procurar(obj, chave) {
  if (!obj || typeof obj !== 'object') return undefined;
  if (chave in obj) return obj[chave];
  for (const v of Object.values(obj)) {
    const r = procurar(v, chave);
    if (r !== undefined) return r;
  }
  return undefined;
}

function lerItemResposta(obj) {
  const ibscbs = obj.tribCalc?.IBSCBS;
  const g = ibscbs?.gIBSCBS;
  const is = obj.tribCalc?.IS;
  return {
    nObj: obj.nObj,
    estado: obj.estadoItem || (obj.erros?.length ? 'INCONSISTENCIA_ENTRADA' : 'CALCULADO'),
    erros: obj.erros || [],
    vBC: num(g?.vBC ?? procurar(ibscbs, 'vBC')),
    vCBS: num(g?.gCBS?.vCBS ?? procurar(ibscbs, 'vCBS')),
    vIBSUF: num(g?.gIBSUF?.vIBSUF),
    vIBSMun: num(g?.gIBSMun?.vIBSMun),
    vIBS: num(g?.vIBS ?? procurar(ibscbs, 'vIBS')),
    vIS: num(is?.vIS),
    reducao: g?.gCBS?.gRed?.pRedAliq,
    memoria: ibscbs?.memoriaCalculo,
    memoriaIS: is?.memoriaCalculo,
    calculado: Boolean(obj.tribCalc) && !(obj.erros?.length),
  };
}

const ROTULO_ESTADO = {
  CALCULADO: ['Calculado', 'ok'],
  CALCULO_SIMULADO: ['Simulado', 'alerta'],
  INCONSISTENCIA_ENTRADA: ['Dados inválidos', 'erro'],
  NAO_IMPLEMENTADO: ['Não suportado', 'erro'],
  FALHA_TECNICA: ['Falha técnica', 'erro'],
};

function itemDoPonteiro(ponteiro) {
  const m = /#\/itens\/(-?\d+)/.exec(ponteiro || '');
  if (!m || Number(m[1]) < 0) return null;
  return Number(m[1]) + 1;
}

/** Explicação em linguagem simples para cada campo apontado pela API. */
const ERRO_SIMPLES = {
  cClassTrib: 'a opção de imposto escolhida não vale para este item nesta data. Volte para "Normal" ou escolha outra opção.',
  cst: 'a opção de imposto escolhida não vale para este item nesta data. Volte para "Normal" ou escolha outra opção.',
  ncm: 'o produto escolhido não é aceito nesta data. Use "Trocar" e escolha outro parecido.',
  nbs: 'o serviço escolhido não é aceito nesta data. Use "Trocar" e escolha outro parecido.',
  impostoSeletivo: 'confira a porcentagem do Imposto Seletivo.',
  aliquotasNominais: 'as porcentagens de imposto estão inválidas. Use "Ajustar porcentagens" no passo 2.',
  baseCalculo: 'o preço informado é inválido.',
  quantidade: 'a quantidade é inválida (veja em "Detalhes técnicos").',
  unidade: 'a unidade é inválida (veja em "Detalhes técnicos").',
  municipio: 'confira o estado e a cidade.',
  uf: 'confira o estado e a cidade.',
  dhFatoGerador: 'confira o ano da venda.',
  tpDoc: 'o documento fiscal escolhido não combina com esta venda (veja em "Detalhes técnicos").',
};

const CAMPOS_PONTEIRO = {
  ncm: 'NCM', nbs: 'NBS', cClassTrib: 'cClassTrib', cst: 'CST', baseCalculo: 'valor', aliquotasNominais: 'alíquotas',
  impostoSeletivo: 'Imposto Seletivo', municipio: 'município', uf: 'UF', tpDoc: 'documento fiscal', unidade: 'unidade',
  quantidade: 'quantidade', dhFatoGerador: 'data',
};

function campoDoPonteiro(ponteiro) {
  const partes = String(ponteiro || '').split('/').filter((p) => p && p !== '#' && p !== 'itens' && !/^-?\d+$/.test(p));
  return partes.find((p) => ERRO_SIMPLES[p]) || partes.pop();
}

function erroSimples(e) {
  const n = itemDoPonteiro(e.pointer);
  const it = n ? estado.itens[n - 1] : null;
  const campo = campoDoPonteiro(e.pointer);
  const texto = ERRO_SIMPLES[campo] || minuscula(e.title || 'não foi possível calcular.');
  return it ? `${nomeItem(it)}: ${texto}` : maiuscula(texto);
}

function renderErroTecnico(e) {
  const n = itemDoPonteiro(e.pointer);
  const campo = campoDoPonteiro(e.pointer);
  const onde = [n ? `Item ${n}` : null, campo ? CAMPOS_PONTEIRO[campo] || campo : null].filter(Boolean).join(' · ');
  return el('li', {},
    el('strong', { text: e.title || 'Erro' }), onde ? ` (${onde})` : '', el('br'),
    e.detail || '', ' ', e.code ? el('span', { class: 'cod-erro', text: `[${e.code}]` }) : '');
}

/* ------------------------------ Render ------------------------------- */

function renderVazio() {
  ui.resultado.replaceChildren(el('div', { class: 'cartao vazio' },
    el('div', { class: 'vazio-icone', text: '🧾' }),
    el('h3', { text: 'O resultado aparece aqui' }),
    el('ol', { class: 'passos-vazio' },
      el('li', { text: 'Escolha o ano e a cidade.' }),
      el('li', { text: 'Pesquise o que você vende pelo nome.' }),
      el('li', { text: 'Diga quanto quer receber (ou quanto vai cobrar).' }),
      el('li', {}, 'Clique em ', el('strong', { text: 'Calcular' }), '.')),
    el('button', { class: 'botao-link', type: 'button', text: 'Ver um exemplo pronto', onclick: carregarExemplo })));
}

function renderProblemas(problemas) {
  ui.resultado.replaceChildren(el('div', { class: 'cartao' },
    el('h2', { text: 'Falta pouco' }),
    el('ul', { class: 'erros-lista suave' }, problemas.map((p) => el('li', { text: p })))));
}

function renderErroGeral(r) {
  const c = typeof r.corpo === 'object' && r.corpo ? r.corpo : { title: `Erro ${r.status}`, detail: String(r.corpo ?? '') };
  const erros = c.errors || c.erros || [];
  marcarItensComErro(erros.map((e) => itemDoPonteiro(e.pointer)).filter(Boolean));
  ui.resultado.replaceChildren(el('div', { class: 'cartao' },
    el('h2', { text: 'Não foi possível calcular' }),
    erros.length
      ? el('ul', { class: 'erros-lista suave' }, erros.map((e) => el('li', { text: erroSimples(e) })))
      : el('p', { text: r.status === 0 ? (LOCAL ? 'A calculadora oficial não respondeu. Confira se ela está ligada (abra pelo atalho da Área de Trabalho).' : 'A calculadora oficial não respondeu. Espere alguns segundos e clique em Calcular de novo.') : (c.title || 'A calculadora recusou os dados.') }),
    el('div', { class: 'so-tecnico' },
      el('h3', { text: `Detalhes técnicos (HTTP ${r.status || '—'})` }),
      el('ul', { class: 'erros-lista' }, erros.length ? erros.map(renderErroTecnico) : el('li', { text: c.detail || c.title || 'Sem detalhes.' })))));
}

function marcarItensComErro(numeros) {
  estado.itens.forEach((it, i) => elementosItem.get(it.id)?.classList.toggle('com-erro', numeros.includes(i + 1)));
}

function caixaNumero(cls, rot, val, sub) {
  return el('div', { class: `numero-grande ${cls}` },
    el('div', { class: 'rot', text: rot }), el('div', { class: 'val', text: val }), sub ? el('div', { class: 'sub', text: sub }) : null);
}

function notaDoAno(ano) {
  if (ano === 2026) return 'Em 2026 esse imposto é só um teste: na prática você continua pagando os impostos de hoje (PIS, Cofins, ICMS, ISS).';
  if (estado.aliqPersonalizada) return 'Conta feita com as porcentagens que você informou. Até 2032, o ICMS e o ISS ainda existem e não estão nela.';
  if (ano === 2027) return 'Porcentagens oficiais, válidas a partir de 1º de março de 2027. O ICMS e o ISS continuam existindo e não estão nesta conta.';
  if (ano === 2028) return 'A porcentagem de 2028 ainda não saiu; usamos a de 2027. O ICMS e o ISS ainda existem e não estão nesta conta.';
  if (ano <= 2032) return `Porcentagens estimadas para ${ano}. A parte do ICMS e do ISS que ainda existe nesses anos não está nesta conta.`;
  return 'Porcentagens estimadas: as oficiais ainda serão definidas por lei.';
}

async function renderResultado(operacao, resposta, avisoSimulado, bases) {
  const classes = await mapaClasses(dataOp()).catch(() => new Map());
  const porNumero = new Map((resposta.objetos || []).map((o) => [o.nObj, lerItemResposta(o)]));

  const linhas = estado.itens.map((it, i) => {
    const r = porNumero.get(i + 1) || { estado: 'FALHA_TECNICA', erros: [], calculado: false };
    const valor = bases.get(it.id);
    const tributos = r.calculado ? r.vCBS + r.vIBS + r.vIS : 0;
    const cls = classes.get(it.cClassTrib);
    const credito = r.calculado && cls
      ? (cls.indicaApropriacaoCreditoAdquirenteCbs ? r.vCBS : 0) + (cls.indicaApropriacaoCreditoAdquirenteIbs ? r.vIBS : 0)
      : 0;
    return { it, r, valor, tributos, preco: valor + tributos, credito, numero: i + 1, cls };
  });
  marcarItensComErro(linhas.filter((l) => !l.r.calculado).map((l) => l.numero));

  const calculadas = linhas.filter((l) => l.r.calculado);
  const totCBS = calculadas.reduce((s, l) => s + l.r.vCBS, 0);
  const totIBS = calculadas.reduce((s, l) => s + l.r.vIBS, 0);
  const totIS = calculadas.reduce((s, l) => s + l.r.vIS, 0);
  const totValor = calculadas.reduce((s, l) => s + l.valor, 0);
  const totTributos = totCBS + totIBS + totIS;
  const totPreco = totValor + totTributos;
  const totCredito = calculadas.reduce((s, l) => s + l.credito, 0);
  const cargaFora = totValor ? (totTributos / totValor) * 100 : 0;
  const cargaDentro = totPreco ? (totTributos / totPreco) * 100 : 0;
  const ano = anoOp();

  const simulado = Boolean(avisoSimulado) || linhas.some((l) => l.r.estado === 'CALCULO_SIMULADO');
  const contexto = {
    data: dataOp(),
    ano,
    local: `${ui.municipio.selectedOptions[0]?.textContent || ''}/${ui.uf.value}`,
    doc: ui.doc.value ? ui.doc.selectedOptions[0]?.textContent : '',
    regime: ui.regime.value,
    cliente: ui.cliente.value.trim(),
  };
  const [textoSelo, classeSelo] = seloAliquotas();
  const resumo = { valor: totValor, tributos: totTributos, preco: totPreco, cbs: totCBS, ibs: totIBS, is: totIS, carga: cargaFora, cargaDentro, credito: totCredito, simulado };
  estado.ultimo = { operacao, resposta, resumo, contexto, linhas };

  const errosTodos = linhas.flatMap((l) => l.r.erros.map((e) => ({ ...e, pointer: e.pointer || `#/itens/${l.numero - 1}` })));
  const cartao = el('div', { class: 'cartao resultado' });
  cartao.append(
    el('div', { class: 'so-impressao' },
      el('h2', { text: 'Simulação de impostos · Reforma Tributária' }),
      estado.empresa.escritorio && perfilContador() ? el('p', {}, el('strong', { text: estado.empresa.escritorio })) : null,
      contexto.cliente ? el('p', { text: `Cliente: ${contexto.cliente}` }) : null,
      el('p', { text: `Venda em ${ano} · ${contexto.local} · gerado em ${new Date().toLocaleString('pt-BR')}` })),
    el('div', { class: 'resumo-topo' },
      el('h2', { text: `Resultado · vendas em ${ano}` }),
      el('span', { class: `selo ${classeSelo}`, text: textoSelo })));
  if (AVISO_REGIME[contexto.regime] && calculadas.length) {
    cartao.append(el('div', { class: 'aviso aviso-regime' }, AVISO_REGIME[contexto.regime], ' ',
      contexto.regime === 'simples' ? el('button', { class: 'botao-link', type: 'button', text: 'Descobrir qual é melhor', onclick: () => abrirAba('comparar') }) : null));
  }

  if (!calculadas.length) {
    cartao.append(el('p', { text: 'Nenhum item pôde ser calculado. Veja o que corrigir:' }));
  } else {
    const ok = calculadas.map((l) => l.it.modoPreco);
    const todosReceber = ok.every((m) => m !== 'cobrar');
    const todosCobrar = ok.every((m) => m === 'cobrar');
    const forte = (t) => el('strong', { text: t });
    const manchete = todosReceber
      ? ['Para receber ', forte(moeda(totValor)), ', cobre ', forte(moeda(totPreco)), ' do cliente.']
      : todosCobrar
        ? ['Cobrando ', forte(moeda(totPreco)), ', você recebe ', forte(moeda(totValor)), '. Os outros ', forte(moeda(totTributos)), ' são impostos.']
        : ['O cliente paga ', forte(moeda(totPreco)), '. Você recebe ', forte(moeda(totValor)), ' e ', forte(moeda(totTributos)), ' são impostos.'];
    cartao.append(
      el('p', { class: 'manchete' }, manchete),
      el('div', { class: 'numeros-grandes' },
        caixaNumero('cliente', 'O cliente paga', moeda(totPreco)),
        caixaNumero('voce', 'Você recebe', moeda(totValor)),
        caixaNumero('impostos', 'Impostos', moeda(totTributos), `${pctCurto(arred(cargaDentro))} do preço final`)),
      el('p', { class: 'nota-ano' }, notaDoAno(ano)));
  }

  // itens
  cartao.append(el('h3', { class: 'titulo-secao', text: linhas.length > 1 ? 'Item por item' : 'Detalhe' }),
    el('div', { class: 'lista-resultado' }, linhas.map(renderLinhaItem)));

  // dicas
  const dicas = [];
  for (const l of calculadas) {
    const melhor = (l.it._beneficios || []).find((b) => !b.governo);
    if (l.it.cClassTrib === CLASSE_NORMAL && melhor) {
      dicas.push(el('li', {}, `"${nomeItem(l.it)}" pode ter `, el('strong', { text: minuscula(melhor.rotulo) }),
        '. Se o seu caso se encaixar, escolha essa opção no item e calcule de novo.'));
    }
  }
  if (totCredito > 0.005) {
    dicas.push(el('li', {}, 'Vendendo para outra empresa? Ela pode descontar até ', el('strong', { text: moeda(totCredito) }),
      ' desse imposto nos impostos dela. Isso deixa o seu preço mais atraente para empresas.'));
  }
  if (totIS > 0) {
    dicas.push(el('li', {}, 'O Imposto Seletivo (', el('strong', { text: moeda(totIS) }),
      ') é cobrado uma vez só, de quem fabrica ou importa. Seu cliente não ganha crédito por ele.'));
  }
  if (ano === 2027) {
    dicas.push(el('li', {}, 'No segundo semestre de 2027 o banco poderá separar esse imposto na hora do pagamento. ',
      el('button', { class: 'botao-link', type: 'button', text: 'Entenda o split payment', onclick: () => abrirAba('cronograma', 'split') })));
  }
  if (dicas.length) cartao.append(el('ul', { class: 'dicas' }, dicas));

  if (errosTodos.length && calculadas.length) cartao.append(el('p', { class: 'dica', text: 'Os totais consideram só os itens calculados.' }));

  // detalhes técnicos
  cartao.append(
    el('button', { class: 'botao-link so-simples abrir-tecnico', type: 'button', text: 'Ver detalhes técnicos (CBS, IBS, códigos e memória de cálculo)', onclick: () => aplicarModoTecnico(true) }),
    renderBlocoTecnico({ linhas, calculadas, errosTodos, totValor, totCBS, totIBS, totIS, totTributos, totPreco, cargaFora, cargaDentro, contexto }));

  if (calculadas.length) cartao.append(renderSimulador(totValor ? totPreco / totValor : 1));
  cartao.append(renderAcoes(errosTodos.length === 0));

  ui.resultado.replaceChildren(cartao);
  ui.resultado.scrollTop = 0;
}

function renderLinhaItem(l) {
  const nome = nomeItem(l.it);
  const b = (l.it._beneficios || []).find((x) => x.codigo === l.it.cClassTrib);
  const red = Number(l.r.reducao) || (b ? b.reducao : 0);
  const selo = red > 0 ? el('span', { class: 'tag ok', text: red >= 100 ? 'Imposto zero' : `${fmtCurto.format(red)}% menos imposto` }) : null;
  if (!l.r.calculado) {
    const motivos = l.r.erros.length ? l.r.erros.map((e) => erroSimples({ ...e, pointer: e.pointer || `#/itens/${l.numero - 1}` }))
      : [`${nome}: não foi possível calcular este item.`];
    return el('div', { class: 'linha-item com-erro' },
      el('div', { class: 'linha-nome' }, el('strong', { text: nome })),
      el('ul', { class: 'motivos' }, motivos.map((m) => el('li', { text: m }))));
  }
  const pctItem = l.preco ? (l.tributos / l.preco) * 100 : 0;
  return el('div', { class: 'linha-item' },
    el('div', { class: 'linha-nome' }, el('strong', { text: nome }), ' ', selo,
      l.r.vIS > 0 ? el('span', { class: 'tag erro', text: 'Imposto Seletivo' }) : null),
    el('div', { class: 'linha-valores' },
      el('span', { class: 'lv-cliente' }, 'Cliente paga ', el('strong', { text: moeda(l.preco) })),
      el('span', {}, `Você recebe ${moeda(l.valor)}`),
      el('span', {}, `Impostos ${moeda(l.tributos)} (${pctCurto(arred(pctItem))})`)));
}

function renderBlocoTecnico(t) {
  const bloco = el('div', { class: 'so-tecnico bloco-tecnico-resultado' }, el('h3', { class: 'titulo-secao', text: 'Detalhes técnicos' }));
  if (t.calculadas.length) {
    bloco.append(
      el('div', { class: 'indicadores' },
        indicador('cbs', 'CBS (federal)', moeda(t.totCBS)),
        indicador('ibs', 'IBS (estado + município)', moeda(t.totIBS)),
        t.totIS > 0 ? indicador('is', 'Imposto Seletivo', moeda(t.totIS)) : null,
        indicador('total', 'Carga sobre o preço sem impostos', pct(t.cargaFora), `${pct(t.cargaDentro)} do preço final`)),
      renderComposicao(t.totValor, t.totCBS, t.totIBS, t.totIS));
  }
  if (t.errosTodos.length) bloco.append(el('ul', { class: 'erros-lista' }, t.errosTodos.map(renderErroTecnico)));
  bloco.append(renderTabela(t.linhas, t));
  if (t.calculadas.length) bloco.append(renderMemorias(t.calculadas));
  bloco.append(el('p', { class: 'dica pequeno', text: `Fato gerador ${dataBR(t.contexto.data)} · ${t.contexto.local}${t.contexto.doc ? ` · ${t.contexto.doc}` : ''}. "Seu preço" é a base de cálculo da CBS/IBS (o imposto é cobrado "por fora").` }));
  return bloco;
}

function indicador(cls, rot, val, sub) {
  return el('div', { class: `indicador ${cls}` },
    el('div', { class: 'rot', text: rot }), el('div', { class: 'val', text: val }), sub ? el('div', { class: 'sub', text: sub }) : null);
}

function renderComposicao(valor, cbs, ibs, is) {
  const total = valor + cbs + ibs + is;
  if (!total) return null;
  const partes = [
    ['Seu preço', valor, 'var(--liquido)'],
    ['CBS', cbs, 'var(--cbs)'],
    ['IBS', ibs, 'var(--ibs)'],
    ['IS', is, 'var(--is)'],
  ].filter((p) => p[1] > 0);
  return el('div', { class: 'composicao' },
    el('div', { class: 'composicao-barra', role: 'img', 'aria-label': 'Composição do preço final' },
      partes.map(([n, v, cor]) => el('span', { style: `width:${(v / total) * 100}%;background:${cor}`, title: `${n}: ${moeda(v)}` }))),
    el('div', { class: 'composicao-legenda' },
      partes.map(([n, v, cor]) => el('span', {}, el('i', { style: `background:${cor}` }), `${n} ${pct((v / total) * 100)}`))));
}

function renderTabela(linhas, t) {
  const temIS = linhas.some((l) => l.r.vIS > 0);
  const cab = ['#', 'Item', 'Código', 'cClassTrib', 'Seu preço', 'CBS', 'IBS', temIS ? 'IS' : null, 'Alíq. efetiva', 'Preço final'].filter(Boolean);
  const corpo = linhas.map((l) => {
    const nome = nomeItem(l.it);
    const codigo = `${nomeTabela(l.it.tipo)} ${formatarCodigo(l.it.tipo, l.it.codigo)}`;
    if (!l.r.calculado) {
      const [rot] = ROTULO_ESTADO[l.r.estado] || ['Não calculado'];
      return el('tr', { class: 'linha-erro' },
        el('td', { text: l.numero }), el('td', {}, nome, el('br'), el('span', { class: 'tag erro', text: rot })),
        el('td', { text: codigo }), el('td', { text: l.it.cClassTrib }), el('td', { text: moeda(l.valor) }),
        el('td', { colspan: cab.length - 5, text: 'não calculado' }));
    }
    const efetiva = l.valor ? ((l.r.vCBS + l.r.vIBS + l.r.vIS) / l.valor) * 100 : 0;
    return el('tr', {},
      el('td', { text: l.numero }), el('td', { text: nome }), el('td', { text: codigo }), el('td', { text: l.it.cClassTrib }),
      el('td', { text: moeda(l.valor) }), el('td', { text: moeda(l.r.vCBS) }), el('td', { text: moeda(l.r.vIBS) }),
      temIS ? el('td', { text: moeda(l.r.vIS) }) : null,
      el('td', { text: pct(efetiva) }), el('td', { text: moeda(l.preco) }));
  });
  const rodape = el('tr', {},
    el('td', {}), el('td', { text: 'Total' }), el('td', {}), el('td', {}),
    el('td', { text: moeda(t.totValor) }), el('td', { text: moeda(t.totCBS) }), el('td', { text: moeda(t.totIBS) }),
    temIS ? el('td', { text: moeda(t.totIS) }) : null,
    el('td', { text: pct(t.totValor ? (t.totTributos / t.totValor) * 100 : 0) }),
    el('td', { text: moeda(t.totPreco) }));
  return el('div', { class: 'tabela-wrap' },
    el('table', {},
      el('thead', {}, el('tr', {}, cab.map((c) => el('th', { text: c })))),
      el('tbody', {}, corpo),
      el('tfoot', {}, rodape)));
}

function renderMemorias(calculadas) {
  const blocos = calculadas.map((l) => {
    const m = l.r.memoria || {};
    const textos = [
      ['CBS', m.cbs], ['IBS estadual', m.ibsUF], ['IBS municipal', m.ibsMun],
      ['Imposto Seletivo', typeof l.r.memoriaIS === 'string' ? l.r.memoriaIS : l.r.memoriaIS?.is],
    ].filter(([, tx]) => tx);
    const unicos = new Set(textos.map(([, tx]) => tx));
    return el('div', { class: 'memoria-item' },
      el('h4', { text: `Item ${l.numero} · ${nomeItem(l.it)}` }),
      unicos.size === 1 && textos.length > 1
        ? el('p', { text: `CBS e IBS: ${textos[0][1]}` })
        : textos.map(([n, tx]) => el('p', {}, el('strong', { text: `${n}: ` }), tx)));
  });
  return el('details', { class: 'memoria' },
    el('summary', { text: 'Memória de cálculo (fundamento legal de cada item)' }),
    el('div', { class: 'memoria-conteudo' }, blocos));
}

/** Simulador rápido de preço nos dois sentidos, usando a proporção de imposto desta simulação. */
function renderSimulador(fator) {
  let modo = 'receber';
  const entrada = el('input', { type: 'text', inputmode: 'decimal', placeholder: 'Ex.: 150,00', 'aria-label': 'Valor em reais' });
  const rotulo = el('span', { class: 'sim-rotulo' });
  const saida = el('div', { class: 'sim-saida' });
  const botoes = [['receber', 'Quero receber'], ['cobrar', 'Quero cobrar do cliente']].map(([m, t]) => el('button', {
    type: 'button', 'data-modo': m,
    onclick: () => { modo = m; atualizar(); entrada.focus(); },
  }, t));
  const atualizar = () => {
    botoes.forEach((b) => { b.classList.toggle('ativo', b.dataset.modo === modo); b.setAttribute('aria-checked', b.dataset.modo === modo); });
    rotulo.textContent = modo === 'receber' ? 'Quanto você quer receber?' : 'Quanto você quer cobrar do cliente?';
    const v = lerValor(entrada.value);
    if (!Number.isFinite(v) || v <= 0) { saida.replaceChildren(el('span', { class: 'dica', text: 'Digite um valor para ver a conta.' })); return; }
    if (modo === 'receber') {
      const preco = v * fator;
      saida.replaceChildren('Cobre ', el('strong', { text: moeda(preco) }), ` do cliente (${moeda(preco - v)} de impostos).`);
    } else {
      const base = v / fator;
      saida.replaceChildren('Você recebe ', el('strong', { text: moeda(base) }), ` e ${moeda(v - base)} são impostos.`);
    }
  };
  entrada.addEventListener('input', atualizar);
  atualizar();
  return el('div', { class: 'simulador' },
    el('h3', { text: 'Simule outros preços' }),
    el('p', { class: 'dica pequeno', text: `Conta rápida com a mesma proporção de imposto deste resultado (${pctCurto(arred((fator - 1) * 100))} sobre o valor que você recebe).` }),
    el('div', { class: 'segmentado', role: 'radiogroup' }, botoes),
    el('label', { class: 'sim-campo' }, rotulo, el('div', { class: 'linha-preco' }, el('span', { class: 'moeda-prefixo', text: 'R$' }), entrada)),
    saida);
}

function renderAcoes(semErros) {
  const tpDoc = Number(ui.doc.value);
  const tipoXml = tpDoc === 65 ? 'nfce' : tpDoc === 91 ? null : 'nfe';
  const nome = el('input', { type: 'text', placeholder: 'Dê um nome (ex.: Tabela de preços 2027)', style: 'flex:1;min-width:200px' });
  return el('div', { class: 'acoes' },
    el('div', { class: 'acoes-resultado' }, nome,
      el('button', { class: 'botao secundario', type: 'button', text: 'Salvar simulação', onclick: () => salvarHistorico(nome.value) })),
    el('div', { class: 'acoes-resultado' },
      el('button', { class: 'botao fantasma', type: 'button', text: 'Baixar planilha', title: 'Arquivo CSV, abre no Excel', onclick: baixarPlanilha }),
      el('button', { class: 'botao fantasma', type: 'button', text: 'Imprimir / salvar PDF', onclick: () => { $$('details.memoria').forEach((d) => { d.open = true; }); window.print(); } }),
      el('button', {
        class: 'botao fantasma so-tecnico', type: 'button', text: `Gerar XML (${tipoXml ? tipoXml.toUpperCase() : 'n/d'})`,
        disabled: !semErros || !tipoXml,
        title: !tipoXml ? 'A geração de XML não está disponível para NFS-e' : !semErros ? 'Corrija os itens com erro para gerar o XML' : 'Gera o grupo de tributação do documento fiscal',
        onclick: () => gerarXml(tipoXml),
      }),
      el('button', { class: 'botao fantasma so-tecnico', type: 'button', text: 'Baixar dados (JSON)', onclick: baixarJson })));
}

async function gerarXml(tipo) {
  const u = estado.ultimo;
  if (!u) return;
  try {
    const calc = await chamar('/regime-geral', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(u.operacao) });
    if (!calc.ok) { notificar(`A API recusou a geração: ${calc.corpo?.detail || calc.status}`); return; }
    const r = await fetch(`${API}/xml/generate?tipo=${tipo}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(calc.corpo) });
    const xml = await r.text();
    if (!r.ok) { notificar(`Erro ao gerar XML (HTTP ${r.status})`); return; }
    baixarArquivo(`grupo-tributacao-${tipo}-${u.contexto.data}.xml`, xml, 'application/xml');
    notificar('XML gerado.');
  } catch (e) {
    notificar(`Erro ao gerar XML: ${e.message}`);
  }
}

/** Campo de CSV: aspas quando preciso; textos que começam com = + - @ não viram fórmula no Excel. */
function campoCsv(v) {
  let s = typeof v === 'number' ? String(arred(v)).replace('.', ',') : String(v ?? '');
  if (typeof v !== 'number' && /^[=+\-@\t]/.test(s)) s = `'${s}`;
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const montarCsv = (linhas) => `\ufeff${linhas.map((l) => l.map(campoCsv).join(';')).join('\r\n')}`;

function baixarPlanilha() {
  const u = estado.ultimo;
  if (!u) return;
  const linhas = [['Item', 'Tipo', 'Código', 'cClassTrib', 'Você recebe', 'CBS', 'IBS', 'Imposto Seletivo', 'Cliente paga', 'Crédito do cliente empresa', 'Situação']];
  for (const l of u.linhas) {
    const base = [nomeItem(l.it), l.it.tipo === 'produto' ? 'Produto (NCM)' : 'Serviço (NBS)', formatarCodigo(l.it.tipo, l.it.codigo), l.it.cClassTrib];
    linhas.push(l.r.calculado
      ? [...base, l.valor, l.r.vCBS, l.r.vIBS, l.r.vIS, l.preco, l.credito, 'Calculado']
      : [...base, '', '', '', '', '', '', 'Não calculado']);
  }
  const t = u.resumo;
  linhas.push(['Total', '', '', '', t.valor, t.cbs, t.ibs, t.is, t.preco, t.credito, ''], [],
    ['Data da venda', dataBR(u.contexto.data)], ['Local', u.contexto.local], ['Cliente', u.contexto.cliente || '']);
  baixarArquivo(`simulacao-${u.contexto.data}.csv`, montarCsv(linhas), 'text/csv;charset=utf-8');
}

/* ------------------------- Colar uma lista -------------------------- */

const LIMITE_LOTE = 60;

/** Lê linhas "nome; código; preço; receber|cobrar" (código e modo são opcionais; aceita colar do Excel). */
function lerLinhaLote(linha) {
  const partes = linha.split(linha.includes('\t') ? '\t' : ';').map((p) => p.trim()).filter(Boolean);
  const r = { nome: '', codigo: '', valor: NaN, modo: 'receber' };
  for (const p of partes) {
    const digitos = p.replace(/[.\s-]/g, '');
    if (/^(receber|cobrar)$/i.test(p)) r.modo = p.toLowerCase();
    else if (!r.codigo && !/[,R$]/.test(p) && /^\d{8,9}$/.test(digitos)) r.codigo = digitos;
    else if (/^(R\$)?\s*[\d.,]+$/.test(p)) r.valor = lerValor(p);
    else if (!r.nome) r.nome = p;
  }
  return r;
}

async function importarLote() {
  const saida = $('#resultado-lote');
  const linhas = $('#texto-lote').value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!linhas.length) { saida.textContent = 'Cole pelo menos uma linha.'; return; }
  saida.textContent = 'Procurando os códigos…';
  try { await carregarIndice(); } catch { saida.textContent = 'A lista de produtos não carregou. Recarregue a página e tente de novo.'; return; }
  const naoAchou = [];
  let novos = 0;
  let conferir = 0;
  for (const linha of linhas.slice(0, Math.max(0, LIMITE_LOTE - estado.itens.length))) {
    const l = lerLinhaLote(linha);
    const exato = l.codigo && FOLHAS.find((f) => f.codigo === l.codigo);
    const op = exato ? paraResultado(exato) : (l.nome && buscarProdutos(l.nome.replace(/\b\d+([.,]\d+)?\s*(kg|g|ml|l|lt|un|cx|pct)?\b/gi, ' '), { limite: 1 })[0]);
    if (!op) { naoAchou.push(l.nome || linha); continue; }
    if (!exato) conferir++;
    novos++;
    estado.itens.push(novoItem(op.tipo, {
      codigo: op.codigo, descCodigo: op.rotulo, termo: l.nome, nome: l.nome || nomeDoTermo('', op),
      valor: Number.isFinite(l.valor) ? String(l.valor).replace('.', ',') : '', modoPreco: l.modo, conferir: !exato,
    }));
  }
  renderItens();
  salvarRascunho();
  const sobraram = linhas.length - novos - naoAchou.length;
  saida.textContent = [
    `${novos} ${novos === 1 ? 'item adicionado' : 'itens adicionados'}.`,
    conferir ? `Em ${conferir}, o código foi escolhido pelo nome: confira antes de usar.` : '',
    naoAchou.length ? `Não encontrados: ${naoAchou.join(', ')}.` : '',
    sobraram > 0 ? `${sobraram} linhas ficaram de fora (limite de ${LIMITE_LOTE} itens por simulação).` : '',
  ].filter(Boolean).join(' ');
  if (novos) $('#texto-lote').value = '';
}

function baixarJson() {
  const u = estado.ultimo;
  if (!u) return;
  baixarArquivo(`simulacao-${u.contexto.data}.json`,
    JSON.stringify({ contexto: u.contexto, resumo: u.resumo, entrada: u.operacao, resposta: u.resposta }, null, 2), 'application/json');
}

/* ----------------------------- Histórico ----------------------------- */

function salvarHistorico(nome) {
  const u = estado.ultimo;
  if (!u) return;
  const lista = lerStorage(CHAVE_HISTORICO, []);
  const nomes = estado.itens.map(nomeItem);
  const automatico = nomes.slice(0, 3).join(', ') + (nomes.length > 3 ? ` e mais ${nomes.length - 3}` : '');
  lista.unshift({
    id: idAleatorio(12),
    nome: nome.trim() || automatico || `Simulação de ${dataBR(u.contexto.data)}`,
    criadoEm: new Date().toISOString(),
    contexto: u.contexto,
    resumo: u.resumo,
    formulario: capturarFormulario(),
  });
  gravarStorage(CHAVE_HISTORICO, lista.slice(0, 100));
  atualizarContadorHistorico();
  notificar('Simulação salva em "Minhas simulações".');
}

function atualizarContadorHistorico() {
  const n = lerStorage(CHAVE_HISTORICO, []).length;
  const c = $('#contador-historico');
  c.hidden = n === 0;
  c.textContent = n;
}

const perfilContador = () => document.body.classList.contains('perfil-contador');

function renderHistorico() {
  const todas = lerStorage(CHAVE_HISTORICO, []);
  const alvo = $('#lista-historico');
  const clientes = [...new Set(todas.map((h) => h.contexto.cliente).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const filtro = $('#filtro-cliente');
  const escolhido = clientes.includes(filtro.value) ? filtro.value : '';
  filtro.replaceChildren(el('option', { value: '', text: 'Todos os clientes' }), ...clientes.map((c) => el('option', { value: c, text: c })));
  filtro.value = escolhido;
  $('#campo-filtro-cliente').hidden = !clientes.length;
  const lista = escolhido ? todas.filter((h) => h.contexto.cliente === escolhido) : todas;
  if (!lista.length) {
    alvo.replaceChildren(el('p', { class: 'dica', text: 'Nenhuma simulação salva ainda. Depois de calcular, use "Salvar simulação".' }));
    return;
  }
  alvo.replaceChildren(...lista.map((h) => el('div', { class: 'historico-item' },
    el('div', { class: 'info' },
      el('div', { class: 'nome', text: h.nome }),
      el('div', { class: 'meta', text: `${h.contexto.cliente ? `${h.contexto.cliente} · ` : ''}Vendas em ${h.contexto.ano || h.contexto.data?.slice(0, 4)} · ${h.contexto.local} · salva em ${new Date(h.criadoEm).toLocaleString('pt-BR')}` })),
    el('div', { class: 'valores' },
      el('div', {}, 'Cliente paga ', el('strong', { text: moeda(h.resumo.preco) })),
      el('div', { class: 'meta', text: `Você recebe ${moeda(h.resumo.valor)} · impostos ${moeda(h.resumo.tributos)}` })),
    el('button', { class: 'botao fantasma', type: 'button', text: 'Abrir', onclick: () => abrirHistorico(h) }),
    el('button', {
      class: 'botao-link perigo', type: 'button', text: 'Excluir',
      onclick: () => {
        gravarStorage(CHAVE_HISTORICO, lerStorage(CHAVE_HISTORICO, []).filter((x) => x.id !== h.id));
        atualizarContadorHistorico();
        renderHistorico();
      },
    }))));
}

async function abrirHistorico(h) {
  abrirAba('simular');
  await restaurarFormulario(h.formulario);
  salvarRascunho();
  await calcular();
}

/* ------------------------------ Pesquisar ----------------------------- */

const uiConsulta = { busca: $('#busca-consulta'), lista: $('#resultados-consulta'), detalhe: $('#detalhe-consulta') };
const modoConsulta = () => $('input[name="modo-consulta"]:checked')?.value || 'produto';
const dataConsulta = () => dataOp();

const buscarConsulta = debounce(async () => {
  const termo = uiConsulta.busca.value;
  try {
    if (modoConsulta() === 'class') {
      const res = filtrarClasses((await dados.classes(dataConsulta())).map(paraOpcaoClasse), termo, 100);
      uiConsulta.lista.replaceChildren(...(res.length ? res.map((r) => el('li', {
        onclick: (ev) => { selecionarLi(ev); detalheClasse(r.codigo); },
      }, el('span', { class: 'cod', text: r.codigo }), el('span', { text: r.descricao }))) : [el('li', { class: 'info', text: 'Nenhum resultado.' })]));
      return;
    }
    if (termo.trim().length < 2) {
      uiConsulta.lista.replaceChildren(el('li', { class: 'info', text: 'Digite o nome do produto ou serviço (pelo menos 2 letras).' }));
      return;
    }
    uiConsulta.lista.replaceChildren(el('li', { class: 'info', text: 'Buscando…' }));
    const res = await fonteProdutos(termo, { limite: 60, porGrupo: 6 });
    if (!res.length) { uiConsulta.lista.replaceChildren(el('li', { class: 'info', text: mensagemBuscaVazia(termo) })); return; }
    uiConsulta.lista.replaceChildren(...res.map((r) => el('li', {
      onclick: (ev) => { selecionarLi(ev); detalheProduto(r, termo); },
    }, desenharProduto(r))));
  } catch (e) {
    uiConsulta.lista.replaceChildren(el('li', { class: 'info', text: `Erro: ${e.message}` }));
  }
}, 180);

function selecionarLi(ev) {
  $$('li', uiConsulta.lista).forEach((li) => li.classList.remove('selecionado'));
  ev.currentTarget.classList.add('selecionado');
  if (window.matchMedia('(max-width: 980px)').matches) setTimeout(() => uiConsulta.detalhe.scrollIntoView({ behavior: 'smooth' }), 50);
}

function linhaDl(rot, val) {
  if (val == null || val === '') return [];
  return [el('dt', { text: rot }), el('dd', {}, val)];
}

async function detalheProduto(r, termo) {
  const box = uiConsulta.detalhe;
  const d = dataConsulta();
  box.replaceChildren(el('div', { class: 'carregando-bloco' }, el('div', { class: 'girando' }), 'Consultando…'));
  const [beneficios, seletivo] = await Promise.all([
    beneficiosDoCodigo(r.tipo, r.codigo, d).catch(() => []),
    r.tipo === 'produto'
      ? dados.ncm(r.codigo, d < '2027-01-01' ? '2027-01-01' : d).then((x) => Boolean(x.tributadoPeloImpostoSeletivo)).catch(() => false)
      : Promise.resolve(false),
  ]);
  const normais = beneficios.filter((b) => !b.governo);
  const governo = beneficios.filter((b) => b.governo);
  box.replaceChildren(el('div', { class: 'detalhe' },
    el('span', { class: `badge-tipo ${r.tipo}`, text: r.tipo === 'produto' ? 'Produto' : 'Serviço' }),
    el('h3', { text: r.rotulo }),
    r.contexto ? el('p', { class: 'dica', text: r.contexto }) : null,
    el('div', { class: 'codigo-oficial' },
      el('span', { text: `Código oficial (${nomeTabela(r.tipo)}): ` }),
      el('strong', { text: formatarCodigo(r.tipo, r.codigo) }),
      el('small', { text: ' · é este número que vai na nota fiscal' })),
    el('h4', { class: 'titulo-secao', text: 'Imposto reduzido' }),
    normais.length
      ? el('ul', { class: 'lista-beneficios' }, normais.map((b) => el('li', {}, el('span', { class: 'tag ok', text: textoReducao(b.reducao) }), ' ', NOMES_BENEFICIO[b.codigo] || curto(b.classe.descricao),
        el('span', { class: 'cod so-tecnico', text: ` (cClassTrib ${b.codigo})` }))))
      : el('p', { class: 'dica', text: 'Não encontramos redução de imposto para este item: ele paga o imposto normal.' }),
    normais.length ? el('p', { class: 'dica pequeno', text: 'A redução vale só se o seu produto ou serviço se encaixar nas regras do benefício. Confirme com o seu contador.' }) : null,
    governo.length ? el('p', { class: 'dica pequeno', text: `Há também redução para vendas a órgãos públicos (${governo.map((b) => NOMES_BENEFICIO[b.codigo] || b.codigo).join(', ')}).` }) : null,
    seletivo ? el('p', { class: 'aviso' }, 'Este produto paga também o ', el('strong', { text: 'Imposto Seletivo' }), ' desde 1º de março de 2027, cobrado só de quem fabrica ou importa.',
      seletivoDoNcm(r.codigo) ? ` ${seletivoDoNcm(r.codigo).aliquota != null ? `Em 2027: ${pctCurto(seletivoDoNcm(r.codigo).aliquota)}, ` : ''}${seletivoDoNcm(r.codigo).nome}.` : '') : null,
    el('details', { class: 'so-tecnico mais-tecnico', open: true },
      el('summary', { text: 'Hierarquia oficial' }),
      el('dl', {}, hierarquiaCodigo(r.tipo, r.codigo).flatMap((h) => linhaDl(formatarCodigo(r.tipo, h.codigo) || h.codigo, h.descricao)))),
    el('div', { class: 'acoes-resultado' },
      el('button', { class: 'botao primario', type: 'button', text: 'Simular este item', onclick: () => usarNaSimulacao(r, termo) }))));
}

async function detalheClasse(codigo) {
  const box = uiConsulta.detalhe;
  const d = dataConsulta();
  try {
    const [mapa, sits] = await Promise.all([mapaClasses(d), dados.situacoes(d).catch(() => [])]);
    const c = mapa.get(codigo);
    if (!c) throw new Error('Classificação não encontrada nesta data.');
    const sit = sits.find((s) => s.codigo === codigo.slice(0, 3));
    const docs = (c.tiposDfeClassificacao || []).map((t) => t.sigla).join(', ');
    const reducao = c.possuiPercentualReducao
      ? `CBS ${fmtNum.format(c.percentualReducaoCbs)}% · IBS estadual ${fmtNum.format(c.percentualReducaoIbsUf)}% · IBS municipal ${fmtNum.format(c.percentualReducaoIbsMun)}%`
      : 'Sem redução';
    box.replaceChildren(el('div', { class: 'detalhe' },
      el('div', { class: 'codigo-grande', text: `cClassTrib ${codigo}` }),
      el('h3', { text: limparTexto(c.descricao) }),
      el('div', {}, tagsClasse(c).map(([t, k]) => el('span', { class: `tag ${k}`, text: t }))),
      el('dl', {},
        linhaDl('CST', `${codigo.slice(0, 3)}${sit ? ` · ${sit.descricao}` : ''}`),
        linhaDl('Tratamento', c.descricaoTratamentoTributario),
        linhaDl('Tipo de alíquota', c.tipoAliquota),
        linhaDl('Redução', reducao),
        linhaDl('Crédito ao comprador', `CBS: ${c.indicaApropriacaoCreditoAdquirenteCbs ? 'sim' : 'não'} · IBS: ${c.indicaApropriacaoCreditoAdquirenteIbs ? 'sim' : 'não'}`),
        linhaDl('Crédito das compras', c.creditoOperacaoAntecedente),
        linhaDl('Código aplicável a', c.nomenclatura),
        linhaDl('Documentos fiscais', docs || '—'))));
  } catch (e) {
    box.replaceChildren(el('p', { class: 'aviso', text: e.message }));
  }
}

function usarNaSimulacao(r, termo) {
  abrirAba('simular');
  adicionarDaBusca(r, termo);
  notificar(`"${nomeDoTermo(termo, r)}" foi adicionado. Agora informe o preço.`);
}

/* ------------------------------ Eventos ------------------------------ */

function ligarEventos() {
  $$('.aba').forEach((b) => b.addEventListener('click', () => abrirAba(b.dataset.aba)));
  $('#chk-tecnico').addEventListener('change', (ev) => aplicarModoTecnico(ev.target.checked));
  ui.regime.addEventListener('change', () => { gravarEmpresa({ regime: ui.regime.value }); mostrarAvisoRegime(); salvarRascunho(); });
  ui.cliente.addEventListener('input', () => salvarRascunho());
  ui.escritorio.addEventListener('input', () => gravarEmpresa({ escritorio: ui.escritorio.value.trim() }));
  $('#btn-lote').addEventListener('click', importarLote);
  $('#filtro-cliente').addEventListener('change', renderHistorico);

  ui.data.addEventListener('change', () => { estado.aliqPersonalizada = false; aoMudarData(); });
  ui.uf.addEventListener('change', async () => {
    await carregarMunicipios();
    if (!usaAliquotasInformadas()) atualizarResumoAliquotas();
    salvarRascunho();
  });
  ui.municipio.addEventListener('change', () => {
    if (!usaAliquotasInformadas()) atualizarResumoAliquotas();
    salvarRascunho();
  });
  ui.doc.addEventListener('change', () => salvarRascunho());

  $('#btn-ajustar-aliquotas').addEventListener('click', () => { $('#painel-aliquotas').hidden = !$('#painel-aliquotas').hidden; });
  $('[data-cenario="ano"]').addEventListener('click', () => { aplicarAliquotas(cenarioDoAno(anoOp())); estado.aliqPersonalizada = false; atualizarResumoAliquotas(); salvarRascunho(); });
  $('[data-cenario="pleno"]').addEventListener('click', () => { aplicarAliquotas(CENARIO_PLENO); estado.aliqPersonalizada = true; atualizarResumoAliquotas(); salvarRascunho(); });
  $('[data-cenario="teto"]').addEventListener('click', () => { aplicarAliquotas(CENARIO_TETO); estado.aliqPersonalizada = true; atualizarResumoAliquotas(); salvarRascunho(); });
  [ui.aliqCbs, ui.aliqIbsUf, ui.aliqIbsMun].forEach((i) => i.addEventListener('input', () => {
    estado.aliqPersonalizada = true;
    i.classList.remove('invalido');
    atualizarResumoAliquotas();
    salvarRascunho();
  }));

  autocompletar(ui.busca, $('.busca-principal .sugestoes'), {
    fonte: (t) => fonteProdutos(t),
    render: desenharProduto,
    minimo: 2,
    mensagemVazia: mensagemBuscaVazia,
    aoEscolher: (op) => { const termo = ui.busca.value; ui.busca.value = ''; adicionarDaBusca(op, termo); },
  });

  $('#btn-exemplo').addEventListener('click', carregarExemplo);
  $('#btn-limpar').addEventListener('click', limparTudo);
  $('#btn-calcular').addEventListener('click', calcular);

  uiConsulta.busca.addEventListener('input', buscarConsulta);
  $$('input[name="modo-consulta"]').forEach((r) => r.addEventListener('change', () => {
    uiConsulta.detalhe.replaceChildren(el('p', { class: 'dica', text: 'Escolha um resultado para ver os detalhes.' }));
    uiConsulta.busca.placeholder = modoConsulta() === 'class' ? 'Código ou motivo (ex.: cesta básica, 200028)' : 'Ex.: camiseta, celular, aula de inglês, 6109…';
    buscarConsulta();
  }));
}

/* ------------------------------ Início ------------------------------- */

async function iniciar() {
  aplicarModoTecnico(Boolean(lerStorage(CHAVE_TECNICO, false)));
  ui.data.min = '2026-01-01';
  renderAnos();
  ligarEventos();
  atualizarContadorHistorico();
  ui.regime.replaceChildren(el('option', { value: '', text: 'Escolha…' }), ...Object.entries(REGIMES).map(([v, t]) => el('option', { value: v, text: t })));
  ui.regime.value = estado.empresa.regime;
  ui.escritorio.value = estado.empresa.escritorio;
  mostrarAvisoRegime();
  await ligarCalculadora();
}

/** Parte que depende da calculadora oficial. As outras abas funcionam sem ela. */
async function ligarCalculadora() {
  carregarIndice().catch(() => notificar('Não foi possível carregar a lista de produtos. A busca por nome pode não funcionar.'));
  const botao = $('#btn-calcular');
  botao.disabled = true;
  ui.resultado.replaceChildren(el('div', { class: 'cartao' },
    el('div', { class: 'carregando-bloco' }, el('div', { class: 'girando' }),
      LOCAL ? 'Conectando à calculadora oficial…' : 'Ligando a calculadora oficial. Na primeira vez pode levar até um minuto; as outras abas já funcionam.')));
  const apiOk = await verificarApi();
  if (!apiOk) {
    ui.resultado.replaceChildren(el('div', { class: 'cartao' },
      el('h2', { text: 'A calculadora oficial não respondeu' }),
      el('p', { text: LOCAL
        ? 'Feche esta página e abra de novo pelo atalho "Calculadora da Reforma Tributária" na Área de Trabalho. Ele liga tudo automaticamente.'
        : 'Espere um pouco e tente de novo. O cronograma, o guia e o comparador funcionam mesmo assim.' }),
      el('button', { class: 'botao secundario', type: 'button', text: 'Tentar de novo', onclick: ligarCalculadora })));
    return;
  }
  botao.disabled = false;
  const rascunho = lerStorage(CHAVE_RASCUNHO, null);
  if (rascunho?.itens?.length) {
    await restaurarFormulario(rascunho);
  } else {
    ui.data.value = dataDoAno(anoPadrao());
    aplicarAliquotas(cenarioDoAno(anoOp()) || CENARIO_PLENO);
    await carregarUfs('SP');
    await carregarMunicipios();
    marcarAno();
    await atualizarResumoAliquotas();
    renderItens();
  }
  renderVazio();
  dados.classes(dataOp()).catch(() => {});
}

// iniciar() é chamado no fim do guia.js, depois que todas as abas estão prontas
