'use strict';

/* =========================================================================
   Áreas didáticas: Início, Cronograma, O que fazer e Comparar regimes.
   Os textos, datas e tabelas ficam no conteudo.js; aqui está só a montagem.
   Nada desta parte depende da calculadora oficial estar ligada.
   ========================================================================= */

const CHAVE_TAREFAS = 'calc-empresario:tarefas';
const CHAVE_CLIENTES = 'calc-empresario:clientes';
const CHAVE_COMPARADOR = 'calc-empresario:comparador';

const botaoIr = (texto, aba, alvo = '', classe = 'botao secundario') => el('button', {
  class: classe, type: 'button', text: texto, onclick: () => abrirAba(aba, alvo),
});

const tagCerteza = (c) => el('span', { class: `tag ${CERTEZA[c][1]}`, text: CERTEZA[c][0] });

function linksFontes(chaves = []) {
  if (!chaves.length) return null;
  return el('p', { class: 'fontes-linha' }, chaves.length > 1 ? 'Fontes: ' : 'Fonte: ',
    chaves.flatMap((k, i) => [i ? ' · ' : '', el('a', { href: FONTES[k][1], target: '_blank', rel: 'noopener noreferrer', title: FONTES[k][0], text: FONTES[k][0].split(':')[0] })]));
}

const listaSimples = (itens, classe = 'lista-clara') => el('ul', { class: classe }, itens.map((t) => el('li', { text: t })));

const diasEntre = (de, ate) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86400000);

function faltam(iso) {
  const d = diasEntre(hojeISO(), iso);
  if (d === 0) return 'é hoje';
  if (d === 1) return 'é amanhã';
  if (d < 0) return 'já passou';
  if (d < 60) return `faltam ${d} dias`;
  if (d < 730) return `faltam ${Math.round(d / 30.4)} meses`;
  return `faltam ${Math.round(d / 365)} anos`;
}

/* ------------------------------ Perfil ------------------------------ */

const perfilAtual = () => lerStorage(CHAVE_PERFIL, '');

function aplicarPerfil(perfil) {
  document.body.classList.toggle('perfil-contador', perfil === 'contador');
  const b = $('#btn-perfil');
  b.hidden = !perfil;
  b.textContent = perfil === 'contador' ? 'Perfil: contabilidade' : 'Perfil: empresa';
  b.title = 'Trocar de perfil';
}

function escolherPerfil(perfil) {
  gravarStorage(CHAVE_PERFIL, perfil);
  aplicarPerfil(perfil);
  aplicarModoTecnico(perfil === 'contador');
  renderInicio();
}

/* ------------------------------ Início ------------------------------ */

function cartaoHoje() {
  const hoje = hojeISO();
  const comecou = hoje >= INICIO_COBRANCA;
  const ano = Math.min(2033, Math.max(2026, Number(hoje.slice(0, 4))));
  const [titulo, texto] = !comecou
    ? ['Hoje ainda é fase de teste', 'Nada mudou no que você paga. A cobrança do imposto novo (CBS) começa em 1º de março de 2027.']
    : [ANOS_DETALHE[ano].titulo, ANOS_DETALHE[ano].resumo];
  return el('div', { class: 'cartao faixa-hoje' },
    !comecou ? el('div', { class: 'contagem' },
      el('strong', { text: diasEntre(hoje, INICIO_COBRANCA) }), el('span', { text: 'dias para a CBS' })) : null,
    el('div', { class: 'faixa-texto' }, el('h2', { text: titulo }), el('p', { text: texto })),
    botaoIr('Ver o cronograma', 'cronograma'));
}

function renderInicio() {
  const perfil = perfilAtual();
  const escolha = (valor, icone, titulo, texto) => el('button', {
    type: 'button', class: `cartao-perfil ${perfil === valor ? 'ativo' : ''}`, 'aria-pressed': perfil === valor, onclick: () => escolherPerfil(valor),
  }, el('span', { class: 'icone', 'aria-hidden': 'true', text: icone }), el('span', {}, el('strong', { text: titulo }), el('small', { text: texto })));

  const situacoes = SITUACOES[perfil || 'empresario'];
  $('#aba-inicio').replaceChildren(
    el('div', { class: 'cartao' },
      el('h2', { text: 'Para quem é a consulta?' }),
      el('div', { class: 'perfis' },
        escolha('empresario', '🏪', 'Tenho uma empresa', 'Preços, prazos e o que fazer, sem termos técnicos.'),
        escolha('contador', '🧮', 'Trabalho com contabilidade', 'Clientes, roteiros, códigos e relatórios.'))),
    cartaoHoje(),
    el('h2', { class: 'titulo-bloco', text: perfil === 'contador' ? 'O que você precisa resolver?' : 'O que você quer resolver?' }),
    el('div', { class: 'situacoes' }, situacoes.map((s) => el('details', { class: 'situacao' },
      el('summary', {}, el('span', { class: 'icone', 'aria-hidden': 'true', text: s.icone }), el('span', {}, el('strong', { text: s.titulo }), el('small', { text: s.resumo }))),
      el('div', { class: 'situacao-corpo' }, el('p', { text: s.texto }), botaoIr(...s.acao))))),
    el('p', { class: 'dica' }, 'Não achou o seu caso? ', botaoIr('Monte a sua lista do que fazer', 'guia', '', 'botao-link')));
}

/* ---------------------------- Cronograma ---------------------------- */

const PARTES_CRONOGRAMA = [
  ['anos', 'Ano a ano'], ['prazos', 'Próximos prazos'], ['split', 'Split payment'],
  ['vencimentos', 'Quando pagar em 2027'], ['aberto', 'O que pode mudar'], ['fontes', 'Fontes'],
];
let anoDetalhe = null;
let publicoPrazos = null;

function renderCronograma(alvo) {
  const parte = PARTES_CRONOGRAMA.some(([k]) => k === alvo) ? alvo : 'anos';
  const corpo = {
    anos: parteAnos, prazos: partePrazos, split: parteSplit, vencimentos: parteVencimentos, aberto: parteAberto, fontes: parteFontes,
  }[parte];
  $('#aba-cronograma').replaceChildren(
    el('div', { class: 'cabecalho-area' },
      el('h2', { text: 'Cronograma da reforma tributária' }),
      el('p', { class: 'dica', text: `Informações conferidas em ${dataBR(ATUALIZADO_EM)}. "Oficial" é o que já está em lei, ato publicado ou decisão; "previsão" ainda pode mudar.` })),
    el('nav', { class: 'subnav', 'aria-label': 'Partes do cronograma' }, PARTES_CRONOGRAMA.map(([k, t]) => el('button', {
      type: 'button', class: k === parte ? 'ativo' : '', 'aria-current': k === parte ? 'true' : null, text: t, onclick: () => abrirAba('cronograma', k),
    }))),
    ...[corpo()].flat());
  $('.subnav .ativo')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

function parteAnos() {
  const anoHoje = Number(hojeISO().slice(0, 4));
  anoDetalhe ??= anoPadrao();
  const detalhe = el('div', { class: 'cartao detalhe-ano', 'aria-live': 'polite' });
  const botoes = new Map();
  const mostrar = (ano) => {
    anoDetalhe = ano;
    botoes.forEach((b, a) => { b.classList.toggle('ativo', a === ano); b.setAttribute('aria-pressed', a === ano); });
    const d = ANOS_DETALHE[ano];
    detalhe.replaceChildren(
      el('h2', {}, `${ano}: ${minuscula(d.titulo)}`.replace(/: a CBS/, ': a CBS').replace(/: iBS/, ': IBS')),
      el('p', { class: 'resumo-ano', text: d.resumo }),
      el('div', { class: 'duas-colunas' },
        el('div', {}, el('h3', { text: 'O que acontece' }), listaSimples(d.acontece)),
        el('div', {}, el('h3', { text: 'O que fazer' }), listaSimples(d.fazer, 'lista-clara fazer'))),
      ano >= 2027 ? botaoIr(`Simular um preço em ${ano}`, 'simular') : null,
      linksFontes(d.fontes));
    if (ano >= 2027) $('.botao.secundario', detalhe).addEventListener('click', () => escolherAno(ano).catch(() => {}));
  };
  const cab = el('tr', {}, el('th', { scope: 'col', text: 'Imposto' }), ANOS.map((a) => {
    const b = el('button', { type: 'button', class: 'ano-coluna', onclick: () => mostrar(a) }, el('strong', { text: a }), a === anoHoje ? el('small', { text: 'hoje' }) : null);
    botoes.set(a, b);
    return el('th', { scope: 'col' }, b);
  }));
  const linhas = QUADRO_IMPOSTOS.map((q2) => el('tr', { class: `quadro-${q2.tipo}` },
    el('th', { scope: 'row' }, el('strong', { text: q2.nome }), el('small', { text: q2.dica })),
    ANOS.map((a) => { const [t, n] = q2.anos[a]; return el('td', { style: `--n:${n}%`, text: t }); })));
  const cartao = el('div', { class: 'cartao' },
    el('h2', { text: 'O que sai e o que entra' }),
    el('p', { class: 'dica', text: 'Quanto mais forte a cor, maior o peso do imposto naquele ano. Toque num ano para ver os detalhes.' }),
    el('div', { class: 'quadro-legenda' }, el('span', { class: 'velho', text: 'impostos de hoje' }), el('span', { class: 'novo', text: 'impostos novos' })),
    el('div', { class: 'tabela-wrap' }, el('table', { class: 'quadro' }, el('thead', {}, cab), el('tbody', {}, linhas))),
    el('p', { class: 'dica pequeno', text: '* O IPI continua só para produtos que concorrem com os fabricados na Zona Franca de Manaus.' }));
  mostrar(anoDetalhe);
  return [cartao, detalhe];
}

/** Prazos que interessam a um público (mei, simples, normal ou vazio = todos). */
const prazosPara = (publico) => PRAZOS.filter((p) => !publico || p.publico.includes('todos') || p.publico.includes(publico));

const publicoDoRegime = (r) => ({ mei: 'mei', simples: 'simples', hibrido: 'simples', presumido: 'normal', real: 'normal' }[r] || '');

function linhaPrazo(p) {
  return el('li', { class: `prazo ${p.destaque ? 'destaque' : ''}` },
    el('div', { class: 'prazo-data' }, el('strong', { text: p.aproximada || dataBR(p.data) }), el('small', { text: p.aproximada ? 'data a definir' : faltam(p.data) })),
    el('div', {}, el('strong', { text: p.titulo }), ' ', tagCerteza(p.certeza), p.texto ? el('p', { text: p.texto }) : null, linksFontes(p.fontes)));
}

function partePrazos() {
  publicoPrazos ??= publicoDoRegime(estado.empresa.regime);
  const cartao = el('div', { class: 'cartao' });
  const desenhar = () => {
    const hoje = hojeISO();
    const lista = prazosPara(publicoPrazos);
    const proximos = lista.filter((p) => p.data >= hoje);
    const passados = lista.filter((p) => p.data < hoje);
    const chip = (v, t) => el('button', { type: 'button', class: `chip-beneficio ${publicoPrazos === v ? 'ativo' : ''}`, 'aria-pressed': publicoPrazos === v, text: t, onclick: () => { publicoPrazos = v; desenhar(); } });
    cartao.replaceChildren(
      el('div', { class: 'cartao-titulo-acoes' }, el('h2', { text: 'Próximos prazos' }),
        el('button', { class: 'botao fantasma', type: 'button', text: 'Colocar na minha agenda', title: 'Baixa um arquivo que abre no Google Agenda, Outlook ou celular', onclick: () => baixarAgenda(proximos) })),
      el('div', { class: 'chips-beneficio', role: 'group', 'aria-label': 'Filtrar por regime' }, chip('', 'Todos'), chip('mei', 'MEI'), chip('simples', 'Simples Nacional'), chip('normal', 'Lucro Presumido e Real')),
      el('ol', { class: 'prazos' }, proximos.map(linhaPrazo)),
      passados.length ? el('details', { class: 'mais-tecnico' }, el('summary', { text: `Já passaram (${passados.length})` }), el('ol', { class: 'prazos' }, passados.map(linhaPrazo))) : null);
  };
  desenhar();
  return cartao;
}

/** Quebra linhas do arquivo de agenda em até 75 bytes, como o formato exige. */
function dobrarLinha(linha) {
  const partes = [];
  let atual = '';
  let bytes = 0;
  for (const c of linha) {
    const n = new TextEncoder().encode(c).length;
    if (bytes + n > 73) { partes.push(atual); atual = ' '; bytes = 1; }
    atual += c;
    bytes += n;
  }
  return [...partes, atual].join('\r\n');
}

function gerarAgenda(prazos) {
  const texto = (t) => t.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');
  const carimbo = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const eventos = prazos.filter((p) => !p.aproximada).flatMap((p) => {
    const fim = new Date(`${p.data}T12:00:00Z`);
    fim.setUTCDate(fim.getUTCDate() + 1);
    return ['BEGIN:VEVENT', `UID:${p.data}-${normalizar(p.titulo).replace(/[^a-z0-9]+/g, '-').slice(0, 50)}@calculadora-reforma`, `DTSTAMP:${carimbo}`,
      `DTSTART;VALUE=DATE:${p.data.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${fim.toISOString().slice(0, 10).replace(/-/g, '')}`,
      `SUMMARY:${texto(p.titulo)}`, `DESCRIPTION:${texto(`${p.texto} Informação de ${dataBR(ATUALIZADO_EM)}: confira se a data continua valendo.`.trim())}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-P7D', `DESCRIPTION:${texto(p.titulo)}`, 'END:VALARM', 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Calculadora da Reforma Tributaria//PT-BR', 'CALSCALE:GREGORIAN', ...eventos, 'END:VCALENDAR', ''].map(dobrarLinha).join('\r\n');
}

function baixarAgenda(prazos) {
  baixarArquivo('prazos-reforma-tributaria.ics', gerarAgenda(prazos), 'text/calendar;charset=utf-8');
  notificar('Arquivo baixado. Abra-o para adicionar os prazos à sua agenda.');
}

/* ---- Split payment ---- */

/** Quanto entra na conta com e sem a separação do imposto. Valores com o imposto incluído. */
function calcularSplit(recebido, aliquota, creditos) {
  const imposto = recebido * aliquota / (100 + aliquota);
  const usado = Math.min(imposto, Math.max(0, creditos || 0));
  return { imposto, usado, separado: imposto - usado, entra: recebido - (imposto - usado) };
}

function campoNumero(rotulo, valor, { prefixo = '', sufixo = '', dica = '' } = {}) {
  const entrada = el('input', { type: 'text', inputmode: 'decimal', value: valor });
  const campo = el('label', {}, rotulo, el('span', { class: 'com-sufixo' }, prefixo ? el('span', { text: prefixo }) : null, entrada, sufixo ? el('span', { text: sufixo }) : null), dica ? el('small', { text: dica }) : null);
  return { campo, entrada, ler: () => lerValor(entrada.value) };
}

function campoOpcao(rotulo, opcoes, valor, dica = '') {
  const entrada = el('select', {}, opcoes.map(([v, t]) => el('option', { value: v, text: t })));
  entrada.value = valor;
  return { campo: el('label', {}, rotulo, entrada, dica ? el('small', { text: dica }) : null), entrada, ler: () => entrada.value };
}

function barraDivisao(partes) {
  const total = partes.reduce((s, p) => s + p[1], 0) || 1;
  return el('div', { class: 'barra-divisao' }, partes.filter((p) => p[1] > 0.004).map(([t, v, c]) => el('span', { class: c, style: `flex:${v / total}`, title: `${t}: ${moeda(v)}` }, el('small', { text: t }), el('strong', { text: moeda(v) }))));
}

function parteSplit() {
  const venda = campoNumero('Quanto você recebe de outras empresas por mês', '50.000,00', { prefixo: 'R$', dica: 'Valor das notas, com o imposto incluído.' });
  const aliq = campoNumero('Imposto sobre a venda', '10,5', { sufixo: '%', dica: '10,5% é o de 2027.' });
  const cred = campoNumero('Crédito das suas compras no mês', '2.000,00', { prefixo: 'R$', dica: 'CBS e IBS das notas dos fornecedores.' });
  const saida = el('div', { class: 'saida-ferramenta', 'aria-live': 'polite' });
  const atualizar = () => {
    const [v, a, c] = [venda.ler(), aliq.ler(), cred.ler() || 0];
    if (!(v > 0) || !(a >= 0 && a <= 100) || c < 0) { saida.replaceChildren(el('p', { class: 'dica', text: 'Preencha os valores para ver a conta.' })); return; }
    const r = calcularSplit(v, a, c);
    saida.replaceChildren(
      el('div', { class: 'comparacao-caixa' },
        el('div', {}, el('h3', { text: 'Hoje' }), barraDivisao([['Entra na sua conta', v, 'voce']]),
          el('p', { text: `Você paga ${moeda(r.separado)} ao governo no fim do mês seguinte.` })),
        el('div', {}, el('h3', { text: 'Com split payment' }), barraDivisao([['Entra na sua conta', r.entra, 'voce'], ['Vai para o governo', r.separado, 'governo']]),
          el('p', { text: 'Não sobra guia dessas vendas para pagar depois.' }))),
      el('p', { class: 'destaque-texto' }, 'O imposto é o mesmo nos dois casos. A diferença é que ', el('strong', { text: moeda(r.separado) }),
        ' por mês deixam de passar pela sua conta. Se você usa esse dinheiro para girar a empresa, comece a montar uma reserva.'));
  };
  [venda, aliq, cred].forEach((c) => c.entrada.addEventListener('input', atualizar));
  atualizar();
  return [
    el('div', { class: 'cartao' },
      el('h2', { text: 'Split payment: o imposto separado na hora' }),
      el('p', { text: 'Hoje o cliente paga e o valor inteiro cai na sua conta. O imposto você paga depois. Com o split payment (pagamento dividido), o banco separa o imposto no momento do pagamento e envia ao governo. Você recebe só a sua parte.' }),
      el('ol', { class: 'passos-split' },
        el('li', {}, el('strong', { text: 'Você emite a nota' }), el('span', { text: 'com o valor do imposto.' })),
        el('li', {}, el('strong', { text: 'O cliente paga' }), el('span', { text: 'por Pix, boleto ou TED.' })),
        el('li', {}, el('strong', { text: 'O banco divide' }), el('span', { text: 'o imposto e a sua parte.' })),
        el('li', {}, el('strong', { text: 'Você recebe' }), el('span', { text: 'o valor já sem o imposto.' })))),
    el('div', { class: 'cartao' }, el('h2', { text: 'Veja no seu caixa' }), el('div', { class: 'campos campos-3' }, venda.campo, aliq.campo, cred.campo), saida),
    el('div', { class: 'cartao' }, el('h2', { text: 'Quando começa' }),
      el('ol', { class: 'prazos' }, SPLIT_ETAPAS.map((e) => el('li', { class: 'prazo' }, el('div', { class: 'prazo-data' }, el('strong', { text: e.quando })), el('div', {}, e.o, ' ', tagCerteza(e.certeza))))),
      linksFontes(['split1', 'split2', 'split3', 'lc214'])),
    el('div', { class: 'cartao' }, el('h2', { text: 'Como se preparar' }), listaSimples(SPLIT_PREPARO, 'lista-clara fazer')),
    el('div', { class: 'cartao' }, el('h2', { text: 'Perguntas comuns' }), SPLIT_PERGUNTAS.map(([p, r]) => el('details', { class: 'pergunta' }, el('summary', { text: p }), el('p', { text: r })))),
    el('div', { class: 'cartao' }, el('h2', { text: 'Os três tipos' }),
      el('div', { class: 'tres-tipos' }, SPLIT_TIPOS.map((t) => el('div', {}, el('h3', { text: t.nome }), el('p', { text: t.como }), el('small', { text: `Meios: ${t.meios}.` }))))),
  ];
}

function parteVencimentos() {
  return el('div', { class: 'cartao' },
    el('h2', { text: 'Quando pagar a CBS em 2027' }),
    el('p', { text: 'Vale para Lucro Presumido, Lucro Real e Simples híbrido. MEI e Simples puro continuam pagando só a guia do mês.' }),
    el('p', { text: 'Em 2027 o pagamento pode ser em duas partes: primeiro um valor estimado e, no mês seguinte, o acerto. Quem paga tudo na primeira data não precisa estimar.' }),
    el('div', { class: 'tabela-wrap' }, el('table', { class: 'tabela-simples' },
      el('thead', {}, el('tr', {}, ['Vendas de', 'Valor estimado até', 'Acerto até'].map((t) => el('th', { text: t })))),
      el('tbody', {}, VENCIMENTOS_2027.map((l) => el('tr', {}, l.map((c) => el('td', { text: c }))))))),
    el('p', { class: 'dica', style: 'margin-top:.8rem', text: 'O IBS de janeiro a março vence de uma vez em 30/04/2027. De novembro em diante, a regra geral é o último dia útil do mês seguinte à venda. Compras do exterior têm prazo próprio.' }),
    el('p', { class: 'aviso', text: 'Essa tabela foi publicada em 15/12/2026, antes do adiamento para 1º de março. Confirme com o contador se saiu alguma atualização.' }),
    linksFontes(['vencimentos']));
}

const parteAberto = () => el('div', { class: 'cartao' },
  el('h2', { text: 'O que ainda pode mudar' }),
  el('p', { class: 'dica', text: 'Pontos sem definição final. Vale voltar aqui antes de tomar decisões que dependam deles.' }),
  EM_ABERTO.map(([t, d, f]) => el('div', { class: 'ponto-aberto' }, el('h3', { text: t }), el('p', { text: d }), linksFontes(f))));

const parteFontes = () => el('div', { class: 'cartao' },
  el('h2', { text: 'De onde vêm as informações' }),
  el('p', { class: 'dica', text: `Páginas consultadas até ${dataBR(ATUALIZADO_EM)}. As do governo (gov.br, planalto.gov.br, leg.br) são oficiais; as demais são de empresas e veículos especializados.` }),
  el('ul', { class: 'lista-clara' }, Object.values(FONTES).map(([t, u]) => el('li', {}, el('a', { href: u, target: '_blank', rel: 'noopener noreferrer', text: t })))));

/* ---------------------------- O que fazer ---------------------------- */

let clienteGuia = '';

const lerClientes = () => lerStorage(CHAVE_CLIENTES, {});

/** Respostas em uso: da própria empresa ou, no perfil de contabilidade, do cliente escolhido. */
const ficha = () => (perfilContador() ? lerClientes()[clienteGuia] || {} : estado.empresa);

function gravarFicha(mudancas) {
  if (!perfilContador()) {
    gravarEmpresa(mudancas);
    if ('regime' in mudancas) { ui.regime.value = mudancas.regime; mostrarAvisoRegime(); }
    return;
  }
  const todos = lerClientes();
  todos[clienteGuia] = { ...todos[clienteGuia], ...mudancas };
  gravarStorage(CHAVE_CLIENTES, todos);
  atualizarListaClientes();
}

function atualizarListaClientes() {
  const nomes = new Set([...Object.keys(lerClientes()), ...lerStorage(CHAVE_HISTORICO, []).map((h) => h.contexto.cliente)].filter(Boolean));
  $('#lista-clientes').replaceChildren(...[...nomes].sort((a, b) => a.localeCompare(b)).map((n) => el('option', { value: n })));
}

/** Lista de tarefas com caixa de marcar. O andamento fica salvo por cliente (ou para a própria empresa). */
function listaTarefas(grupo, tarefas) {
  const dono = perfilContador() ? clienteGuia : '';
  const contagem = el('span', { class: 'tag neutra' });
  const feitas = () => lerStorage(CHAVE_TAREFAS, {})[dono] || {};
  const chave = (t) => `${grupo}|${t}`;
  const contar = () => { const f = feitas(); contagem.textContent = `${tarefas.filter((t) => f[chave(t)]).length} de ${tarefas.length}`; };
  const lista = el('ul', { class: 'tarefas' }, tarefas.map((t) => el('li', {}, el('label', {},
    el('input', {
      type: 'checkbox', checked: Boolean(feitas()[chave(t)]),
      onchange: (ev) => {
        const tudo = lerStorage(CHAVE_TAREFAS, {});
        tudo[dono] = { ...tudo[dono], [chave(t)]: ev.target.checked };
        gravarStorage(CHAVE_TAREFAS, tudo);
        contar();
      },
    }), el('span', { text: t })))));
  contar();
  return { lista, contagem };
}

function renderGuia(alvo) {
  const contador = perfilContador();
  const f = ficha();
  const raiz = $('#aba-guia');
  const campos = [
    campoOpcao('Regime', [['', 'Escolha…'], ...Object.entries(REGIMES)], f.regime || ''),
    campoOpcao('Vende para', [['', 'Escolha…'], ['pf', 'Pessoas (consumidor final)'], ['pj', 'Outras empresas'], ['ambos', 'Os dois']], f.clientes || ''),
    campoOpcao('Atividade principal', [['', 'Escolha…'], ['comercio', 'Comércio'], ['industria', 'Indústria'], ['servico', 'Serviço']], f.atividade || ''),
  ];
  ['regime', 'clientes', 'atividade'].forEach((k, i) => campos[i].entrada.addEventListener('change', () => { gravarFicha({ [k]: campos[i].ler() }); renderGuia(); }));

  const cartao = el('div', { class: 'cartao' }, el('h2', { text: contador ? 'O que muda para o cliente' : 'O que muda para a minha empresa' }));
  if (contador) {
    const nome = el('input', { type: 'text', list: 'lista-clientes', value: clienteGuia, placeholder: 'Nome do cliente (opcional)', autocomplete: 'off' });
    nome.addEventListener('change', () => { clienteGuia = nome.value.trim(); renderGuia(); });
    cartao.append(el('label', { class: 'campo-regime' }, 'Cliente', nome, el('small', { text: 'As respostas e tarefas ficam salvas por cliente, só neste navegador.' })));
  }
  cartao.append(el('div', { class: 'campos campos-3' }, campos.map((c) => c.campo)));

  const partes = [f.regime && GUIA_REGIME[f.regime], f.clientes && GUIA_CLIENTES[f.clientes], f.atividade && GUIA_ATIVIDADE[f.atividade]].filter(Boolean);
  const blocos = [cartao];
  if (!f.regime) {
    cartao.append(el('p', { class: 'dica', style: 'margin:.9rem 0 0', text: 'Responda para ver só o que interessa a esse caso.' }));
  } else {
    // crédito de estoque e afins dependem do regime; no MEI as dicas gerais de atividade não se aplicam
    const usados = f.regime === 'mei' ? partes.slice(0, 1) : partes;
    const { lista, contagem } = listaTarefas('empresa', usados.flatMap((p) => p.fazer));
    const proximos = prazosPara(publicoDoRegime(f.regime)).filter((p) => p.data >= hojeISO()).slice(0, 4);
    blocos.push(
      el('div', { class: 'duas-colunas cartoes' },
        el('div', { class: 'cartao' }, el('h2', { text: 'O que muda' }), listaSimples(usados.flatMap((p) => p.muda)), linksFontes(GUIA_REGIME[f.regime].fontes)),
        el('div', { class: 'cartao' }, el('div', { class: 'cartao-titulo-acoes' }, el('h2', { text: 'O que fazer' }), contagem), lista)),
      el('div', { class: 'cartao' }, el('h2', { text: 'Próximas datas' }), el('ol', { class: 'prazos' }, proximos.map(linhaPrazo)),
        el('div', { class: 'acoes-resultado nao-imprimir' },
          el('button', { class: 'botao secundario', type: 'button', text: 'Ver todos os prazos', onclick: () => { publicoPrazos = publicoDoRegime(f.regime); abrirAba('cronograma', 'prazos'); } }),
          ['simples', 'hibrido'].includes(f.regime) ? botaoIr('Comparar puro e híbrido', 'comparar') : null,
          ['presumido', 'real'].includes(f.regime) ? botaoIr('Comparar hoje e 2027', 'comparar', 'cmp-normal') : null,
          el('button', { class: 'botao fantasma', type: 'button', text: 'Imprimir / salvar PDF', onclick: () => window.print() }))));
  }
  if (contador) {
    blocos.push(el('h2', { class: 'titulo-bloco', id: 'roteiros', text: clienteGuia ? `Roteiros · ${clienteGuia}` : 'Roteiros do escritório' }),
      el('div', { class: 'roteiros' }, ROTEIROS.map((r, i) => {
        const { lista, contagem } = listaTarefas(r.id, r.itens);
        return el('details', { class: 'cartao roteiro', open: i === 0 }, el('summary', {}, el('strong', { text: r.titulo }), contagem), lista);
      })));
  }
  raiz.replaceChildren(...blocos);
  if (alvo === 'roteiros') $('#roteiros')?.scrollIntoView();
}

/* -------------------------- Comparar regimes -------------------------- */

const ALIQ_2027 = 10.5; // CBS 10,4% + IBS 0,1%

/** Alíquota efetiva do Simples (d) e a parte dela que é CBS e IBS (s), pelas tabelas de 2027 da LC 214. */
function aliquotaSimples(anexo, rbt12) {
  const { faixas, teto } = SIMPLES_2027[anexo];
  const i = faixas.findIndex((f) => rbt12 <= f[0]);
  if (i < 0) return null;
  const [, nominal, deduzir, cbs, ibs] = faixas[i];
  const d = rbt12 > 0 ? (rbt12 * nominal / 100 - deduzir) / rbt12 : nominal / 100;
  let s = (cbs + ibs) / 100;
  // 5ª faixa dos Anexos III e IV: quando o ISS chega ao limite de 5%, o restante é redistribuído
  if (teto && i === 4 && d * 100 > teto[0]) s = ((d - 0.05) * (teto[1] + teto[2]) / 100) / d;
  return { d, s, faixa: i + 1 };
}

/** Quanto sobra por mês no Simples puro e no híbrido, mantendo o mesmo custo final para cada tipo de cliente. */
function calcularSimples({ anexo, rbt12, vendas, pj, compras, reducao }) {
  const a = aliquotaSimples(anexo, rbt12);
  if (!a) return null;
  const t = ALIQ_2027 / 100 * (1 - reducao / 100);
  const w = pj / 100;
  const puro = vendas * (1 - a.d);
  const creditoCompras = compras * (ALIQ_2027 / 100) / (1 + ALIQ_2027 / 100);
  const baseEmpresa = 1 - a.d * a.s; // preço sem imposto que deixa o cliente empresa com o mesmo custo
  const basePessoa = 1 / (1 + t); // o preço final para a pessoa não muda
  const fator = 1 - a.d * (1 - a.s);
  const base = vendas * (w * baseEmpresa + (1 - w) * basePessoa);
  const hibrido = base * fator + creditoCompras;
  const inclina = vendas * fator * (baseEmpresa - basePessoa);
  const empate = inclina > 0 ? (puro - creditoCompras - vendas * fator * basePessoa) / inclina * 100 : NaN;
  return { ...a, t, puro, hibrido, creditoCompras, empate, base, das: { puro: vendas * a.d, hibrido: base * a.d * (1 - a.s) }, porFora: base * t - creditoCompras };
}

/** Lucro Presumido ou Real: sobra de hoje (PIS/Cofins) contra 2027 (CBS e IBS). */
function calcularNormal({ regime, atividade, local, vendas, compras, reducao }) {
  const ie = local / 100;
  const t = ALIQ_2027 / 100 * (1 - reducao / 100);
  const cheia = ALIQ_2027 / 100;
  const real = regime === 'real';
  // no comércio e na indústria o ICMS sai da base; no serviço o ISS fica na base do PIS e da Cofins
  const semLocal = atividade === 'servico' ? 1 : 1 - ie;
  const pisCofins = vendas * semLocal * (real ? 0.0925 : 0.0365);
  const creditoHoje = real ? compras * semLocal * 0.0925 : 0;
  const hoje = vendas * (1 - ie) - pisCofins + creditoHoje - compras;
  const creditoNovo = compras * semLocal * cheia / (1 + cheia);
  const base = vendas * (1 - ie) / (1 + t);
  const novo = base + creditoNovo - compras;
  const baseNecessaria = hoje - creditoNovo + compras;
  const vendasNecessarias = baseNecessaria * (1 + t) / (1 - ie);
  return { t, hoje, novo, impostoHoje: pisCofins - creditoHoje, impostoNovo: base * t - creditoNovo, reajuste: (vendasNecessarias / vendas - 1) * 100, vendasNecessarias, creditoNovo };
}

const OPCOES_REDUCAO = [['0', 'Não'], ['30', 'Sim, 30% (profissão com conselho)'], ['60', 'Sim, 60% (saúde, educação, alimentos…)'], ['100', 'Sim, imposto zero']];

function montarFerramenta({ id, titulo, intro, campos, calcular, desenhar, notas }) {
  const salvos = lerStorage(CHAVE_COMPARADOR, {})[id] || {};
  const c = Object.fromEntries(Object.entries(campos).map(([k, f]) => [k, f(salvos[k])]));
  const saida = el('div', { class: 'saida-ferramenta', 'aria-live': 'polite' });
  const atualizar = () => {
    const v = Object.fromEntries(Object.entries(c).map(([k, x]) => [k, x.ler()]));
    saida.replaceChildren(...[desenhar(v, calcular)].flat().filter(Boolean));
    const tudo = lerStorage(CHAVE_COMPARADOR, {});
    tudo[id] = Object.fromEntries(Object.entries(c).map(([k, x]) => [k, x.entrada.value]));
    gravarStorage(CHAVE_COMPARADOR, tudo);
  };
  Object.values(c).forEach((x) => { x.entrada.addEventListener('input', atualizar); x.entrada.addEventListener('change', atualizar); });
  atualizar();
  return el('div', { class: 'cartao', id },
    el('h2', { text: titulo }), el('p', { class: 'dica', text: intro }),
    el('div', { class: 'campos campos-3' }, Object.values(c).map((x) => x.campo)), saida,
    el('details', { class: 'mais-tecnico' }, el('summary', { text: 'Como fizemos a conta' }), listaSimples(notas)),
    el('div', { class: 'acoes-resultado nao-imprimir' }, el('button', { class: 'botao fantasma', type: 'button', text: 'Imprimir / salvar PDF', onclick: () => window.print() })));
}

const naFaixa = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const preencha = () => el('p', { class: 'dica', text: 'Preencha os campos com valores válidos para ver a comparação.' });

function desenharSimples(v, calcular) {
  if (!(v.vendas > 0) || !(v.rbt12 >= 0) || !naFaixa(v.pj, 0, 100) || !(v.compras >= 0)) return preencha();
  const r = calcular({ ...v, reducao: Number(v.reducao) });
  if (!r) return el('p', { class: 'aviso', text: 'Acima de R$ 4,8 milhões em 12 meses a empresa não fica no Simples. Use a comparação do Lucro Presumido ou Real.' });
  const dif = r.hibrido - r.puro;
  const pequeno = Math.abs(dif) < v.vendas * 0.005;
  const vence = pequeno || dif < 0 ? 'puro' : 'hibrido';
  const nota = 1000;
  const creditoPuro = nota * r.d * r.s;
  const creditoHibrido = nota * r.t / (1 + r.t);
  const manchete = pequeno
    ? ['Dá quase no mesmo. Nesse caso, o ', el('strong', { text: 'Simples puro' }), ' costuma compensar, porque dá menos trabalho.']
    : ['Com esses números, o ', el('strong', { text: vence === 'puro' ? 'Simples puro' : 'Simples híbrido' }), ' deixa ', el('strong', { text: moeda(Math.abs(dif)) }), ' a mais por mês.'];
  const empate = naFaixa(r.empate, 0, 100) ? `O híbrido passa a valer a pena quando cerca de ${Math.round(r.empate)}% das vendas vão para empresas do Lucro Presumido ou Real.`
    : r.empate < 0 ? 'Com esse volume de compras, o híbrido compensa com qualquer tipo de cliente.' : 'Com esses números, o híbrido não compensa nem vendendo só para empresas.';
  return [
    el('p', { class: 'manchete' }, manchete),
    el('div', { class: 'numeros-grandes duplo' },
      caixaNumero(vence === 'puro' ? 'cliente' : '', 'Sobra no Simples puro', moeda(r.puro), `guia de ${moeda(r.das.puro)}`),
      caixaNumero(vence === 'hibrido' ? 'cliente' : '', 'Sobra no Simples híbrido', moeda(r.hibrido),
        r.porFora >= 0 ? `guia de ${moeda(r.das.hibrido)} + ${moeda(r.porFora)} de CBS e IBS` : `guia de ${moeda(r.das.hibrido)}; sobram ${moeda(-r.porFora)} de crédito`)),
    el('p', { class: 'dica', text: '"Sobra" é o que resta das vendas por mês depois desses impostos, antes de pagar fornecedores, salários e outras contas.' }),
    el('ul', { class: 'dicas' }, el('li', { text: empate }),
      el('li', { text: `Numa nota de R$ 1.000, o cliente empresa desconta ${moeda(creditoPuro)} se você for do puro e ${moeda(creditoHibrido)} se for do híbrido.` }),
      el('li', { text: 'Próxima escolha: de 1º a 31 de março de 2027, para valer de julho a dezembro.' })),
    v.rbt12 > 3600000 ? el('p', { class: 'aviso', text: 'Acima de R$ 3,6 milhões, ICMS, ISS e IBS já são pagos fora da guia. Esta conta fica só aproximada: peça uma análise completa.' }) : null,
    el('div', { class: 'so-tecnico' }, el('h3', { class: 'titulo-secao', text: 'Detalhes técnicos' }),
      listaSimples([`${r.faixa}ª faixa, alíquota efetiva de ${pct(r.d * 100)}.`, `CBS e IBS dentro do DAS: ${pct(r.s * 100)} da guia, ou ${pct(r.d * r.s * 100)} da receita.`, `Base das vendas no híbrido: ${moeda(r.base)}, com ${pct(r.t * 100)} por fora.`, `Crédito das compras no híbrido: ${moeda(r.creditoCompras)}.`])),
  ];
}

function desenharNormal(v, calcular) {
  if (!(v.vendas > 0) || !(v.compras >= 0) || !naFaixa(v.local, 0, 40)) return preencha();
  const r = calcular({ ...v, reducao: Number(v.reducao) });
  const dif = r.novo - r.hoje;
  const forte = (t) => el('strong', { text: t });
  const manchete = Math.abs(dif) < v.vendas * 0.001
    ? ['Mantendo o preço, a sua sobra fica ', forte('praticamente igual'), '.']
    : ['Se você ', forte('não mexer no preço'), ', sobram ', forte(moeda(Math.abs(dif))), dif < 0 ? ' a menos por mês.' : ' a mais por mês.'];
  return [
    el('p', { class: 'manchete' }, manchete),
    el('div', { class: 'numeros-grandes' },
      caixaNumero('', 'Sobra hoje', moeda(r.hoje), `PIS e Cofins: ${moeda(r.impostoHoje)}`),
      caixaNumero('', 'Sobra em 2027, mesmo preço', moeda(r.novo), `CBS e IBS: ${moeda(r.impostoNovo)}`),
      caixaNumero('cliente', 'Reajuste para ficar igual', `${r.reajuste > 0 ? '+' : ''}${pct(r.reajuste)}`, `vendas de ${moeda(r.vendasNecessarias)}`)),
    el('p', { class: 'dica', text: '"Sobra" é o que resta das vendas depois do ICMS ou ISS, desses impostos e das compras informadas, antes de salários, aluguel e outras contas.' }),
    el('ul', { class: 'dicas' },
      el('li', { text: `Suas compras passam a render ${moeda(r.creditoNovo)} de crédito por mês. Só vale com nota fiscal de fornecedor que cobra CBS e IBS por fora.` }),
      dif < 0 ? el('li', { text: 'Se você vende para empresas do Lucro Presumido ou Real, explique o reajuste: elas descontam a CBS e o IBS da sua nota.' }) : null),
  ];
}

function renderComparar(alvo) {
  const n = (rot, padrao, op) => (salvo) => campoNumero(rot, salvo ?? padrao, op);
  const o = (rot, opcoes, padrao, dica) => (salvo) => campoOpcao(rot, opcoes, salvo ?? padrao, dica);
  const parte = alvo === 'cmp-normal' || (!alvo && ['presumido', 'real'].includes(estado.empresa.regime)) ? 'cmp-normal' : 'cmp-simples';
  const abas = [['cmp-simples', 'Sou do Simples: puro ou híbrido?'], ['cmp-normal', 'Lucro Presumido ou Real: hoje e 2027']];
  const ferramenta = parte === 'cmp-simples'
    ? montarFerramenta({
      id: 'cmp-simples', titulo: 'Simples puro ou híbrido?',
      intro: 'No puro, tudo fica na guia do Simples. No híbrido, CBS e IBS são pagos por fora: você ganha crédito das compras e passa crédito cheio ao cliente.',
      campos: {
        anexo: o('Anexo do Simples', Object.entries(SIMPLES_2027).map(([k, a]) => [k, a.nome]), 'I', 'Está na guia ou com o contador.'),
        rbt12: n('Faturamento dos últimos 12 meses', '600.000,00', { prefixo: 'R$' }),
        vendas: n('Vendas por mês', '50.000,00', { prefixo: 'R$' }),
        pj: n('Parte vendida a empresas do Lucro Presumido ou Real', '40', { sufixo: '%', dica: 'Não conte clientes do Simples nem MEI.' }),
        compras: n('Compras por mês com CBS e IBS na nota', '20.000,00', { prefixo: 'R$', dica: 'De fornecedores que não são do Simples puro.' }),
        reducao: o('O que você vende tem desconto no imposto?', OPCOES_REDUCAO, '0'),
      },
      calcular: calcularSimples, desenhar: desenharSimples,
      notas: [
        'Usamos as tabelas do Simples para 2027 e 2028 (LC 214/2025, Anexos XVIII a XXII) e a soma de CBS e IBS de 2027, de 10,5%.',
        'Para comparar de forma justa, cada cliente fica com o mesmo custo nos dois casos: o consumidor paga o mesmo preço final, e a empresa tem o mesmo custo depois do crédito.',
        'As compras custam o mesmo nos dois casos. A diferença é o crédito, que só existe no híbrido.',
        'Não entram: o trabalho extra de apurar CBS e IBS todo mês, produtos com substituição tributária e a retirada do ICMS ou ISS da base da CBS.',
        'A escolha vale por semestre. O resultado é um ponto de partida para decidir com o contador.',
      ],
    })
    : montarFerramenta({
      id: 'cmp-normal', titulo: 'Quanto muda no Lucro Presumido ou Real',
      intro: 'Compara o PIS e a Cofins de hoje com a CBS e o IBS que começam em 1º de março de 2027.',
      campos: {
        regime: o('Regime de hoje', [['presumido', 'Lucro Presumido'], ['real', 'Lucro Real']], estado.empresa.regime === 'real' ? 'real' : 'presumido'),
        atividade: o('Atividade', [['comercio', 'Comércio ou indústria (paga ICMS)'], ['servico', 'Serviço (paga ISS)']], estado.empresa.atividade === 'servico' ? 'servico' : 'comercio'),
        local: n('ICMS ou ISS embutido no preço', '18', { sufixo: '%', dica: 'ISS costuma ir de 2% a 5%.' }),
        vendas: n('Vendas por mês, com impostos', '100.000,00', { prefixo: 'R$' }),
        compras: n('Compras por mês com nota', '40.000,00', { prefixo: 'R$', dica: 'Sem salários, que não geram crédito.' }),
        reducao: o('O que você vende tem desconto no imposto?', OPCOES_REDUCAO, '0'),
      },
      calcular: calcularNormal, desenhar: desenharNormal,
      notas: [
        'Hoje: Lucro Presumido paga 3,65% de PIS e Cofins sem crédito; Lucro Real paga 9,25% com crédito das compras. Em 2027: 10,5% de CBS e IBS com crédito das compras.',
        'No comércio e na indústria, o ICMS fica fora da base do PIS, da Cofins e da CBS. No serviço, o ISS hoje fica dentro da base do PIS e da Cofins.',
        'Consideramos que o ICMS ou ISS incide sobre o preço final com CBS, a hipótese mais cautelosa. ICMS e ISS sobre as compras não entram na conta.',
        'Supomos que os fornecedores mantêm o preço final das compras e que todos cobram CBS e IBS por fora.',
        'Não entram: IPI, substituição tributária, produtos com PIS e Cofins concentrados na fábrica, IRPJ, CSLL e regimes especiais.',
      ],
    });
  $('#aba-comparar').replaceChildren(
    el('div', { class: 'cabecalho-area' }, el('h2', { text: 'Comparar regimes' }), el('p', { class: 'dica', text: 'Troque os números do exemplo pelos da empresa. O resultado muda na hora.' })),
    el('nav', { class: 'subnav', 'aria-label': 'Comparações' }, abas.map(([k, t]) => el('button', { type: 'button', class: k === parte ? 'ativo' : '', 'aria-current': k === parte ? 'true' : null, text: t, onclick: () => abrirAba('comparar', k) }))),
    ferramenta);
}

/* ------------------------------ Partida ------------------------------ */

Object.assign(aoAbrirAba, { inicio: renderInicio, cronograma: renderCronograma, guia: renderGuia, comparar: renderComparar });

$('#btn-perfil').addEventListener('click', () => escolherPerfil(perfilAtual() === 'contador' ? 'empresario' : 'contador'));

document.addEventListener('click', (ev) => {
  const alvo = ev.target.closest('[data-ir]');
  if (alvo) abrirAba(...alvo.dataset.ir.split('/'));
});

// no perfil de contabilidade, escolher um cliente já cadastrado traz o regime dele
ui.cliente.addEventListener('change', () => {
  const regime = lerClientes()[ui.cliente.value.trim()]?.regime;
  if (regime) { ui.regime.value = regime; mostrarAvisoRegime(); salvarRascunho(); }
});

function abrirPeloEndereco() {
  const [aba, alvo] = decodeURIComponent(location.hash.slice(1)).split('/');
  abrirAba(/^[a-z]+$/.test(aba) && $(`#aba-${aba}`) ? aba : 'inicio', alvo);
}
window.addEventListener('hashchange', abrirPeloEndereco);

aplicarPerfil(perfilAtual());
atualizarListaClientes();
iniciar();
abrirPeloEndereco();
