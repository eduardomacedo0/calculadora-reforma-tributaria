'use strict';

/* =========================================================================
   Conteúdo da reforma tributária (textos, datas, porcentagens e fontes).
   Este é o único arquivo que precisa mudar quando sair uma norma nova.
   Ao atualizar, mude também a data em ATUALIZADO_EM.

   Certeza de cada informação:
     oficial  = está em lei, resolução, ato publicado ou decisão judicial
     previsao = anunciado ou estimado, sem norma publicada
     aberto   = ainda falta decidir
   ========================================================================= */

const ATUALIZADO_EM = '2026-12-22';

/** Início da cobrança da CBS, das novas alíquotas do IBS e do Imposto Seletivo (acordo homologado no STF). */
const INICIO_COBRANCA = '2027-03-01';

const CERTEZA = {
  oficial: ['Oficial', 'ok'],
  previsao: ['Previsão', 'alerta'],
  aberto: ['Em aberto', 'neutra'],
};

/* ------------------------------ Fontes ------------------------------ */

const FONTES = {
  agu: ['Advocacia-Geral da União: STF homologa acordo e adia o início para 1º/03/2027 (21/12/2026)', 'https://www.gov.br/agu/pt-br/comunicacao/noticias/ministro-toffoli-homologa-acordo-e-adia-inicio-da-reforma-tributaria-1'],
  fazenda: ['Ministério da Fazenda, AGU e Comitê Gestor do IBS: nota conjunta sobre o adiamento (19/12/2026)', 'https://www.gov.br/fazenda/pt-br/canais_atendimento/imprensa/notas-conjuntas/fazenda-agu-e-o-comite-gestor-do-ibs-acolhem-pedidos-de-setores-economicos-para-propor-ao-STF-prorrogacao-inicio-da-reforma-tributaria'],
  destaque: ['Migalhas: Dino pede destaque e o caso vai ao plenário presencial do STF', 'https://www.migalhas.com.br/quentes/471038/dino-pede-destaque-em-julgamento-sobre-reforma-tributaria'],
  senado: ['Resolução do Senado nº 61/2026: alíquota de referência da CBS em 2027', 'https://www2.camara.leg.br/legin/fed/ressen/2026/resolucao-61-10-dezembro-2026-800467-publicacaooriginal-182479-pl.html'],
  lc214: ['Lei Complementar nº 214/2025: a lei da CBS, do IBS e do Imposto Seletivo', 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm'],
  transicao: ['Agência Senado: a transição ano a ano até 2033', 'https://www12.senado.leg.br/noticias/materias/2024/12/16/novos-tributos-comecam-a-ser-testados-em-2026-e-transicao-vai-ate-2033'],
  cgibs: ['Estimativa do Comitê Gestor do IBS para a alíquota total em 2033 (27,91%)', 'https://simplifique.contmatic.com.br/blogs/aliquota-referencia-ibs-cbs-cgibs-estima-27-91'],
  mpis: ['Medida Provisória nº 1.399/2026: alíquotas do Imposto Seletivo em 2027', 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/Mpv/mpv1399.htm'],
  camarais: ['Agência Câmara: medida provisória regulamenta o Imposto Seletivo de 2027', 'https://www.camara.leg.br/noticias/1316363-medida-provisoria-regulamenta-o-imposto-seletivo-para-2027'],
  simplesrf: ['Receita Federal: prazos e escolhas do Simples Nacional em 2027', 'https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2026/setembro/simples-nacional-2027-entenda-os-novos-prazos-e-faca-sua-escolha-com-consciencia-e-tranquilidade'],
  simplesmudou: ['Berga: o que muda no Simples Nacional em 2027 (revisado em 22/12/2026)', 'https://berga.app/blog/reforma-tributaria-simples-nacional'],
  hibrido: ['Berga: Simples híbrido, prazos e exemplo de crédito (revisado em 22/12/2026)', 'https://berga.app/blog/simples-hibrido'],
  mei: ['Contábeis: Simples Nacional e MEI em 2027', 'https://www.contabeis.com.br/noticias/81660/simples-nacional-e-mei-em-2027-o-que-muda-com-a-reforma-tributaria/'],
  notas: ['Spedy: calendário dos campos de IBS e CBS na nota fiscal', 'https://spedy.com.br/blog/adiamento-do-ibs-e-cbs-na-nota-fiscal'],
  vencimentos: ['MRS Advogados: vencimentos da CBS e do IBS em 2027 (Ato Conjunto RFB/CGIBS nº 15/2026)', 'https://mrsadvogados.com/ato-conjunto-rfb-cgibs-no-15-2026-institui-regime-transitorio-de-recolhimento-da-cbs-e-do-ibs-em-2027/'],
  split1: ['Kamino: split payment, quando começa', 'https://kamino.com.br/blog/split-payment-quando-comeca/'],
  split2: ['Contábeis: cronograma do split payment em 2027', 'https://www.contabeis.com.br/noticias/80411/split-payment-comeca-a-ser-implementado-em-2027-veja-o-cronograma/'],
  split3: ['Webmania: split payment, o que já é obrigatório', 'https://webmania.com.br/blog/split-payment-obrigatorio-calendario/'],
};

/* ------------------- Porcentagens usadas na simulação ------------------- */

/**
 * 2027: Resolução do Senado 61/2026 (CBS 10,5% menos 0,1 ponto) + IBS 0,1%.
 * 2028: repete 2027, porque a de 2028 ainda não foi fixada.
 * 2029 a 2032: CBS de referência de 2027 (10,5%) + a fatia do ano sobre o IBS cheio estimado (18,70%).
 * 2033: estimativa do Comitê Gestor do IBS (Resolução CGIBS 14/2026): IBS 18,70% + CBS 9,21%.
 * A divisão do IBS entre estado e cidade ainda não foi definida; a estimativa vai toda no campo do estado.
 */
const IBS_CHEIO = 18.7;
const CENARIOS = {
  2027: { cbs: 10.4, ibsUf: 0.05, ibsMun: 0.05, oficial: true },
  2028: { cbs: 10.4, ibsUf: 0.05, ibsMun: 0.05 },
  2029: { cbs: 10.5, ibsUf: 1.87, ibsMun: 0 },
  2030: { cbs: 10.5, ibsUf: 3.74, ibsMun: 0 },
  2031: { cbs: 10.5, ibsUf: 5.61, ibsMun: 0 },
  2032: { cbs: 10.5, ibsUf: 7.48, ibsMun: 0 },
  2033: { cbs: 9.21, ibsUf: IBS_CHEIO, ibsMun: 0 },
};
const CENARIO_TETO = { cbs: 8.8, ibsUf: 17.7, ibsMun: 0 };

/** Imposto Seletivo de 2027 por começo do código NCM (MP 1.399/2026, Anexos I, IV e V). O prefixo mais longo vence. */
const SELETIVO_2027 = [
  ['22021000', 2.6, 'bebidas açucaradas'],
  ['2203', 4.2, 'cerveja'],
  ['2204', 8, 'vinho (Porto, Madeira e Xerez: 16%)'],
  ['2205', 12, 'vermute'],
  ['2206', 8, 'outras bebidas fermentadas (acima de 14% de álcool: 16%)'],
  ['22084000', 20, 'cachaça e aguardente de cana (feitas de melaço: 24%)'],
  ['2208', 24, 'destilados'],
  ['24022000', null, 'cigarros: 66,7% sobre 15% do preço no varejo, mais R$ 3,50 por maço. Peça a conta ao seu contador e informe a porcentagem equivalente'],
  ['24', 37.5, 'produtos de fumo'],
  ['8703', 7.62, 'carros: ponto de partida de 6,3% × 1,21, sem os ajustes de combustível, potência e eficiência'],
  ...['870421', '870431', '870441', '870451', '870460', '870490'].map((p) => [p, 4.72, 'picapes e utilitários: ponto de partida de 3,9% × 1,21, sem os ajustes. Caminhão de 3.500 kg ou mais não paga']),
  ['8802', 6.8, 'aeronaves'],
  ['88026000', 0, 'veículos espaciais: fora da cobrança'],
  ['89033', 12, 'barcos a motor'],
  ['8903', 7.8, 'outras embarcações de lazer a motor'],
  ['2601', 0, 'minério de ferro: alíquota zero em 2027'],
  ['2701', 0, 'carvão: alíquota zero em 2027'],
  ['2709', 0, 'petróleo: alíquota zero em 2027'],
  ['2711', 0, 'gás natural: alíquota zero em 2027'],
];

/* ------------------------- Linha do tempo ------------------------- */

/** Quanto de cada imposto existe em cada ano. `n` = intensidade da cor (0 a 100). */
const QUADRO_IMPOSTOS = [
  { nome: 'PIS e Cofins', dica: 'federais, saem de cena', tipo: 'velho', anos: { 2026: ['normal', 100], 2027: ['até fev.', 30], 2028: ['—', 0], 2029: ['—', 0], 2030: ['—', 0], 2031: ['—', 0], 2032: ['—', 0], 2033: ['—', 0] } },
  { nome: 'IPI', dica: 'zera para quase tudo', tipo: 'velho', anos: { 2026: ['normal', 100], 2027: ['até fev.*', 30], 2028: ['zero*', 5], 2029: ['zero*', 5], 2030: ['zero*', 5], 2031: ['zero*', 5], 2032: ['zero*', 5], 2033: ['zero*', 5] } },
  { nome: 'ICMS e ISS', dica: 'do estado e da cidade', tipo: 'velho', anos: { 2026: ['100%', 100], 2027: ['100%', 100], 2028: ['100%', 100], 2029: ['90%', 90], 2030: ['80%', 80], 2031: ['70%', 70], 2032: ['60%', 60], 2033: ['fim', 0] } },
  { nome: 'CBS', dica: 'federal, nova', tipo: 'novo', anos: { 2026: ['teste 0,9%', 10], 2027: ['desde mar.', 85], 2028: ['cheia', 100], 2029: ['cheia', 100], 2030: ['cheia', 100], 2031: ['cheia', 100], 2032: ['cheia', 100], 2033: ['cheia', 100] } },
  { nome: 'IBS', dica: 'estado e cidade, novo', tipo: 'novo', anos: { 2026: ['teste 0,1%', 5], 2027: ['0,1%', 5], 2028: ['0,1%', 5], 2029: ['10%', 15], 2030: ['20%', 28], 2031: ['30%', 40], 2032: ['40%', 52], 2033: ['100%', 100] } },
  { nome: 'Imposto Seletivo', dica: 'bebida, cigarro, carro…', tipo: 'novo', anos: { 2026: ['—', 0], 2027: ['desde mar.', 85], 2028: ['sim', 100], 2029: ['sim', 100], 2030: ['sim', 100], 2031: ['sim', 100], 2032: ['sim', 100], 2033: ['sim', 100] } },
];

const ANOS_DETALHE = {
  2026: {
    titulo: 'Ano de teste',
    resumo: 'O imposto novo aparece na nota fiscal, mas ninguém paga a mais por isso.',
    acontece: [
      'A nota mostra CBS de 0,9% e IBS de 0,1%. É um ensaio para testar os sistemas.',
      'PIS, Cofins, IPI, ICMS e ISS continuam iguais.',
      'Empresas do Simples e MEI ficam fora desse teste.',
    ],
    fazer: [
      'Conferir se o seu programa de nota fiscal já está atualizado.',
      'Revisar o código (NCM ou NBS) de cada produto e serviço.',
      'No Simples: decidir até 31/12/2026 se quer sair do regime em 2027.',
    ],
    certeza: 'oficial', fontes: ['lc214', 'transicao'],
  },
  2027: {
    titulo: 'A CBS começa de verdade em 1º de março',
    resumo: 'PIS e Cofins acabam e entra a CBS de 10,4%. A data era 1º de janeiro e mudou em 21/12/2026.',
    acontece: [
      'Janeiro e fevereiro: tudo segue como em 2026, com os impostos de sempre e a CBS só em teste.',
      '1º de março: começam a CBS (10,4%), o IBS de 0,1% e o Imposto Seletivo. PIS e Cofins acabam, e o IPI vai a zero para quase todos os produtos.',
      'ICMS e ISS continuam iguais o ano todo.',
      'O ano inteiro é de adaptação: a fiscalização deve priorizar orientação. Mas o imposto devido precisa ser pago.',
      'No segundo semestre deve começar o split payment, só entre empresas e opcional.',
    ],
    fazer: [
      'Refazer a tabela de preços com a CBS somada por fora.',
      'Lucro Presumido e Real: guardar as notas de compra, porque agora elas geram crédito.',
      'Simples: em março, escolher entre o Simples puro e o híbrido para o segundo semestre.',
      'Rever contratos longos que falam em PIS e Cofins.',
    ],
    certeza: 'oficial', fontes: ['agu', 'fazenda', 'senado', 'lc214'],
  },
  2028: {
    titulo: 'Primeiro ano completo da CBS',
    resumo: 'Mesma lógica de 2027, sem novidade grande. O IBS ainda é simbólico (0,1%).',
    acontece: [
      'A CBS vale o ano inteiro. A porcentagem de 2028 ainda será fixada.',
      'O Imposto Seletivo pode subir: o governo precisa mandar ao Congresso, até 31/05/2027, a lei com as porcentagens de 2028.',
      'ICMS e ISS continuam iguais.',
    ],
    fazer: ['Atualizar os preços quando sair a porcentagem de 2028.', 'Preparar o caixa para o IBS, que cresce a partir de 2029.'],
    certeza: 'oficial', fontes: ['lc214', 'mpis'],
  },
  2029: {
    titulo: 'Começa a troca do ICMS e do ISS pelo IBS',
    resumo: 'O ICMS e o ISS caem para 90% do que são hoje e o IBS entra com 10%.',
    acontece: ['Você convive com os dois sistemas ao mesmo tempo.', 'Benefícios de ICMS também diminuem na mesma medida.', 'O IBS passa a pesar no preço: cerca de 1,9%, pela estimativa atual.'],
    fazer: ['Rever preços todo início de ano, até 2033.', 'Se você tem incentivo de ICMS, calcular quanto ele perde por ano.'],
    certeza: 'oficial', fontes: ['transicao', 'cgibs'],
  },
  2030: {
    titulo: 'IBS com 20%',
    resumo: 'ICMS e ISS caem para 80%. O IBS sobe para 20% do valor cheio.',
    acontece: ['A troca continua na mesma medida.', 'O governo avalia, com os dados de 2030, se a soma dos impostos passou de 26,5%. Se passar, precisa propor uma lei para reduzir.'],
    fazer: ['Atualizar os preços com as porcentagens do ano.'],
    certeza: 'oficial', fontes: ['transicao', 'lc214'],
  },
  2031: {
    titulo: 'IBS com 30%',
    resumo: 'ICMS e ISS caem para 70%.',
    acontece: ['A troca continua na mesma medida.'],
    fazer: ['Atualizar os preços com as porcentagens do ano.'],
    certeza: 'oficial', fontes: ['transicao'],
  },
  2032: {
    titulo: 'IBS com 40%: último ano com ICMS e ISS',
    resumo: 'ICMS e ISS caem para 60% e é o último ano deles.',
    acontece: ['Em 31 de dezembro acabam o ICMS e o ISS.', 'O salto de 2032 para 2033 é o maior da transição: o IBS vai de 40% para 100%.'],
    fazer: ['Preparar com antecedência a tabela de preços de 2033.', 'Usar ou registrar os créditos de ICMS que sobrarem.'],
    certeza: 'oficial', fontes: ['transicao'],
  },
  2033: {
    titulo: 'Reforma completa',
    resumo: 'Só existem CBS, IBS e, para poucos produtos, o Imposto Seletivo.',
    acontece: ['ICMS e ISS deixam de existir.', 'O imposto passa a ir todo para o estado e a cidade de quem compra.', 'A soma estimada hoje é de 27,91%. A lei fixa 26,5% como limite, mas ele depende de nova lei para valer.'],
    fazer: ['Trabalhar com um só sistema de imposto sobre vendas.'],
    certeza: 'oficial', fontes: ['transicao', 'cgibs', 'lc214'],
  },
};

/* ----------------------------- Prazos ----------------------------- */

/** publico: mei, simples, normal (Lucro Presumido e Real), todos */
const PRAZOS = [
  { data: '2026-01-01', titulo: 'Começa o ano de teste', texto: 'CBS de 0,9% e IBS de 0,1% aparecem na nota, sem cobrança a mais.', publico: ['normal'], certeza: 'oficial', fontes: ['lc214'] },
  { data: '2026-10-30', titulo: 'Fecha a escolha do Simples híbrido para janeiro a junho de 2027', texto: 'Quem não pediu fica no Simples puro no primeiro semestre.', publico: ['simples'], certeza: 'oficial', fontes: ['simplesrf', 'hibrido'] },
  { data: '2026-12-21', titulo: 'STF adia o início para 1º de março de 2027', texto: 'A decisão já vale. O plenário ainda vai confirmar, o que é esperado a partir de fevereiro.', publico: ['todos'], certeza: 'oficial', fontes: ['agu', 'destaque'] },
  { data: '2026-12-31', titulo: 'Último dia para pedir a saída do Simples em 2027', texto: 'Pedido feito em janeiro só vale para 2028. Converse com o contador antes: sair muda todos os impostos.', publico: ['simples'], certeza: 'oficial', fontes: ['simplesmudou'] },
  { data: '2026-12-31', titulo: 'Conte o estoque e some o que falta receber', texto: 'O estoque pode virar crédito de CBS no Lucro Presumido. No Simples que pagava pelo recebimento, tudo que falta receber entra na guia de dezembro.', publico: ['simples', 'normal'], certeza: 'oficial', fontes: ['lc214', 'simplesmudou'] },
  { data: '2027-01-01', titulo: 'Serviços do Simples: nota com IBS e CBS', texto: 'A nota de serviço passa a mostrar IBS e CBS para a maioria das atividades. Serviços digitais (itens 1.03, 1.05 e 1.09) só em 1º de março.', publico: ['simples'], certeza: 'oficial', fontes: ['notas'] },
  { data: '2027-01-01', titulo: 'MEI passa a emitir nota também para pessoa física', texto: 'A nota do MEI não mostra IBS nem CBS.', publico: ['mei'], certeza: 'oficial', fontes: ['mei'] },
  { data: '2027-01-01', titulo: 'Simples passa a contar a venda pela data da nota', texto: 'Acaba a opção de pagar só quando o cliente paga (regime de caixa).', publico: ['simples'], certeza: 'oficial', fontes: ['simplesmudou'] },
  { data: '2027-01-20', titulo: 'Vence a guia do Simples de dezembro', texto: 'Para quem usava o regime de caixa, pode vir maior: inclui o que ainda falta receber de 2026.', publico: ['simples'], certeza: 'oficial', fontes: ['simplesmudou'] },
  { data: '2027-02-28', titulo: 'Último dia de PIS e Cofins', texto: 'É também o prazo para deixar produtos, códigos e programa de nota prontos.', publico: ['normal', 'simples'], certeza: 'oficial', fontes: ['fazenda'] },
  { data: '2027-03-01', titulo: 'Começa a cobrança da CBS, do IBS e do Imposto Seletivo', texto: 'CBS de 10,4% e IBS de 0,1% sobre as vendas. É a data mais importante da reforma até aqui.', publico: ['todos'], certeza: 'oficial', destaque: true, fontes: ['agu', 'senado'] },
  { data: '2027-03-01', titulo: 'Nota de produto do Simples com IBS e CBS', texto: 'NF-e e NFC-e do Simples passam a trazer os campos novos.', publico: ['simples'], certeza: 'oficial', fontes: ['notas'] },
  { data: '2027-03-31', titulo: 'Fecha a escolha do Simples híbrido para julho a dezembro', texto: 'A janela abre em 1º de março. Use o comparador desta calculadora antes de decidir.', publico: ['simples'], certeza: 'oficial', destaque: true, fontes: ['simplesrf', 'hibrido'] },
  { data: '2027-03-31', titulo: 'Entrega da Defis de 2026', texto: 'A declaração anual do Simples, feita pelo contador.', publico: ['simples'], certeza: 'oficial', fontes: ['simplesmudou'] },
  { data: '2027-04-30', titulo: 'Primeiro pagamento da CBS', texto: 'Vence o valor estimado de março. Também vence o IBS de janeiro a março.', publico: ['normal'], certeza: 'oficial', destaque: true, fontes: ['vencimentos'] },
  { data: '2027-05-31', titulo: 'Vence o acerto da CBS de março', texto: 'É a diferença entre o valor estimado e o valor certo. Vence junto a estimativa de abril.', publico: ['normal'], certeza: 'oficial', fontes: ['vencimentos'] },
  { data: '2027-05-31', titulo: 'Governo envia as porcentagens do Imposto Seletivo de 2028', texto: 'Quem fabrica ou importa bebida, cigarro ou veículo deve acompanhar.', publico: ['normal', 'simples'], certeza: 'oficial', fontes: ['mpis'] },
  { data: '2027-06-30', titulo: 'Prazo para registrar o crédito do estoque', texto: 'Crédito de 9,25% sobre o estoque comprado sem crédito de PIS e Cofins, usado em 12 parcelas. A lei fala no estoque de 1º de janeiro de 2027; confirme se o adiamento muda a data.', publico: ['normal'], certeza: 'oficial', fontes: ['lc214'] },
  { data: '2027-07-01', titulo: 'Começa a valer a escolha do Simples feita em março', texto: 'Puro ou híbrido, a escolha vale até dezembro.', publico: ['simples'], certeza: 'oficial', fontes: ['hibrido'] },
  { data: '2027-07-01', aproximada: '2º semestre de 2027', titulo: 'Split payment começa, opcional e só entre empresas', texto: 'Boleto, Pix, TED e TEF. Cartão fica de fora nessa etapa. Não há data exata publicada.', publico: ['normal', 'simples'], certeza: 'previsao', fontes: ['split1', 'split2', 'split3'] },
  { data: '2027-12-31', titulo: 'Fim do período sem multa por erro de boa-fé', texto: 'O programa de conformidade alivia erros em obrigações acessórias, como campos da nota. Não vale para imposto que deixou de ser pago.', publico: ['todos'], certeza: 'oficial', fontes: ['notas'] },
  { data: '2029-01-01', titulo: 'ICMS e ISS caem para 90%, IBS entra com 10%', texto: 'Começa a troca gradual dos impostos do estado e da cidade.', publico: ['todos'], certeza: 'oficial', fontes: ['transicao'] },
  { data: '2030-01-01', titulo: 'ICMS e ISS em 80%, IBS em 20%', texto: '', publico: ['todos'], certeza: 'oficial', fontes: ['transicao'] },
  { data: '2031-01-01', titulo: 'ICMS e ISS em 70%, IBS em 30%', texto: '', publico: ['todos'], certeza: 'oficial', fontes: ['transicao'] },
  { data: '2032-01-01', titulo: 'ICMS e ISS em 60%, IBS em 40%', texto: '', publico: ['todos'], certeza: 'oficial', fontes: ['transicao'] },
  { data: '2033-01-01', titulo: 'Reforma completa: acabam o ICMS e o ISS', texto: 'Só CBS, IBS e Imposto Seletivo.', publico: ['todos'], certeza: 'oficial', destaque: true, fontes: ['transicao'] },
];

/** Vencimentos da CBS em 2027: [mês da venda, valor estimado, acerto final] */
const VENCIMENTOS_2027 = [
  ['Março', '30/04/2027', '31/05/2027'],
  ['Abril', '31/05/2027', '30/06/2027'],
  ['Maio', '30/06/2027', '30/07/2027'],
  ['Junho', '30/07/2027', '13/08/2027'],
  ['Julho', '31/08/2027', '15/09/2027'],
  ['Agosto', '30/09/2027', '15/10/2027'],
  ['Setembro', '29/10/2027', '12/11/2027'],
  ['Outubro', '30/11/2027', '15/12/2027'],
];

/* ------------------------- Split payment ------------------------- */

const SPLIT_ETAPAS = [
  { quando: '15/10/2026', o: 'Bancos e empresas de pagamento começam os testes, sem dinheiro real.', certeza: 'oficial' },
  { quando: '2º semestre de 2027', o: 'Primeira etapa: só entre empresas com CNPJ e só se a empresa quiser. Vale para boleto, Pix, TED e TEF.', certeza: 'previsao' },
  { quando: 'Sem data', o: 'Cartão, vale e vendas para o consumidor final.', certeza: 'aberto' },
  { quando: 'Sem data', o: 'Uso obrigatório. Nenhuma norma publicada fixa essa data.', certeza: 'aberto' },
];

const SPLIT_TIPOS = [
  { nome: 'Inteligente', como: 'Quem paga informa o imposto no pagamento. O banco separa e envia ao governo.', meios: 'Pix com chave comum, TED e TEF' },
  { nome: 'Superinteligente', como: 'Quem vende informa o imposto ao gerar a cobrança. O sistema confere e desconta os créditos que você já tem.', meios: 'Boleto, Pix com QR Code dinâmico e Pix Automático' },
  { nome: 'Simplificado', como: 'O banco separa uma porcentagem fixa, e o acerto vem depois. É opcional e fica fora da primeira etapa.', meios: 'Ainda não definidos' },
];

const SPLIT_PERGUNTAS = [
  ['Vou pagar mais imposto por causa do split payment?', 'Não. O valor do imposto é o mesmo. O que muda é a hora: ele sai no momento do pagamento, e não semanas depois.'],
  ['Então por que ele preocupa?', 'Por causa do caixa. Hoje o dinheiro do imposto fica alguns dias ou semanas na sua conta, e muita empresa usa esse valor para pagar contas. Com o split payment ele não passa mais por ali.'],
  ['Sou obrigado a usar em 2027?', 'Não. Na primeira etapa é opcional e só entre empresas. Nenhuma norma publicada até agora marca uma data obrigatória.'],
  ['Qual é a vantagem?', 'Para quem vende, a CBS e o IBS daquela venda já ficam pagos, com menos risco de atraso e multa. Para quem compra, o crédito fica garantido na hora, porque depende de o imposto ter sido pago.'],
  ['E se eu tiver créditos das minhas compras?', 'No tipo superinteligente, o sistema desconta os créditos antes de separar o imposto. Nos outros casos, o que foi separado a mais volta para você em até 3 dias úteis, pela regra da lei.'],
  ['Vale para quem é do Simples ou MEI?', 'No Simples puro e no MEI, o imposto continua na guia mensal. Quem está no Simples híbrido paga CBS e IBS por fora e pode ser alcançado, como qualquer empresa.'],
];

const SPLIT_PREPARO = [
  'Descubra quanto do seu saldo no banco é, na verdade, imposto a pagar. O exemplo acima ajuda.',
  'Monte uma reserva para não depender desse dinheiro no dia a dia.',
  'Pergunte ao seu banco e ao seu programa de gestão se eles vão oferecer o split payment em 2027.',
  'Ligue cada cobrança à nota fiscal dela. O imposto só é separado certo se as duas conversarem.',
];

/* --------------------- O que ainda pode mudar --------------------- */

const EM_ABERTO = [
  ['A confirmação do início em 1º de março', 'O plenário do STF ainda vai analisar a decisão. Até lá, ela está valendo.', ['agu', 'destaque']],
  ['Janeiro e fevereiro no Simples', 'A decisão do STF não fala da divisão da guia do Simples nesses dois meses. O Comitê Gestor do Simples ainda não orientou.', ['simplesmudou']],
  ['A CBS de 2028 em diante', 'O Senado só fixou a porcentagem de 2027. Os outros anos nesta calculadora são estimativas.', ['senado']],
  ['O IBS cheio', 'A estimativa mais recente soma 27,91% com a CBS. O limite de 26,5% previsto em lei não é automático.', ['cgibs', 'lc214']],
  ['A data do split payment', 'Há previsões para o segundo semestre de 2027, mas nenhum ato publicado.', ['split1', 'split3']],
  ['Quais produtos continuam com IPI', 'São os que têm produção incentivada na Zona Franca de Manaus. A lista oficial ainda não saiu.', ['simplesmudou']],
];

/* ------------------------------ Regimes ------------------------------ */

const REGIMES = {
  mei: 'MEI',
  simples: 'Simples Nacional (guia única)',
  hibrido: 'Simples híbrido (CBS e IBS por fora)',
  presumido: 'Lucro Presumido',
  real: 'Lucro Real',
  naosei: 'Não sei',
};

/** Aviso que aparece no passo 1 e no resultado, conforme o regime. */
const AVISO_REGIME = {
  mei: 'Como MEI, você não soma CBS nem IBS ao preço: continua pagando só a guia fixa do mês. A conta abaixo mostra o que uma empresa comum cobraria, e serve para comparar seu preço com o dos concorrentes.',
  simples: 'No Simples puro, CBS e IBS já estão dentro da sua guia mensal (DAS): não some nada ao preço. A conta abaixo vale para o Simples híbrido.',
  hibrido: '',
  presumido: '',
  real: '',
  naosei: 'Não sabe o seu regime? Pergunte ao seu contador ou veja a guia de imposto: se ela se chama DAS, você é do Simples ou MEI, e a conta abaixo não se soma ao seu preço.',
};

/* --------------- O que muda para mim (monta o guia) --------------- */

const GUIA_REGIME = {
  mei: {
    muda: [
      'A sua guia mensal continua fixa. Nada de CBS ou IBS para calcular.',
      'A partir de 1º de janeiro de 2027 você precisa emitir nota também quando vende para pessoa física.',
      'Empresas que compram de você quase não ganham crédito. Algumas podem pedir desconto por isso.',
      'O limite de faturamento pode subir para R$ 110 mil em 2027, mas isso depende de condição do orçamento ainda não confirmada.',
    ],
    fazer: [
      'Aprender a emitir nota pelo emissor nacional.',
      'Anotar todas as vendas e acompanhar o limite de faturamento do ano.',
      'Se você vende muito para empresas, conversar com um contador sobre virar Simples.',
    ],
    fontes: ['mei'],
  },
  simples: {
    muda: [
      'O valor da guia (DAS) fica praticamente igual em 2027 e 2028. Por dentro, a CBS ocupa o lugar do PIS e da Cofins.',
      'Você passa a poder escolher: deixar CBS e IBS na guia (Simples puro) ou pagar por fora (Simples híbrido).',
      'No puro, a empresa que compra de você ganha pouco crédito. No híbrido, ganha o crédito cheio, e você também aproveita o das suas compras.',
      'A venda passa a contar pela data da nota, não mais pelo dia em que o cliente paga.',
    ],
    fazer: [
      'Somar o que falta receber de 2026, se você pagava pelo recebimento, e separar dinheiro para a guia de dezembro.',
      'Descobrir quanto das suas vendas vai para empresas do Lucro Presumido ou Real.',
      'Usar o comparador "Simples puro ou híbrido" antes de março.',
      'Conferir se o programa de nota já preenche CBS e IBS.',
    ],
    fontes: ['simplesrf', 'simplesmudou', 'hibrido'],
  },
  hibrido: {
    muda: [
      'Você paga duas coisas: a guia do Simples (sem CBS e IBS) e, à parte, a CBS e o IBS cheios das vendas, menos o crédito das compras.',
      'O cliente empresa desconta o imposto inteiro da sua nota, como se comprasse de uma empresa do regime comum.',
      'A escolha feita em 2026 vale de janeiro a junho de 2027. Não dá para trocar no meio do semestre.',
      'Quem recebe de volta créditos em dinheiro pode ficar impedido de voltar ao Simples puro naquele ano e no seguinte.',
    ],
    fazer: [
      'Somar CBS e IBS por fora nos preços a partir de março.',
      'Pedir nota de todas as compras, para aproveitar o crédito.',
      'Em março, refazer a conta e decidir se continua no híbrido no segundo semestre.',
      'Separar dinheiro para o primeiro pagamento da CBS, em 30 de abril.',
    ],
    fontes: ['hibrido', 'simplesrf'],
  },
  presumido: {
    muda: [
      'Hoje você paga 3,65% de PIS e Cofins e não desconta nada. A partir de março paga 10,4% de CBS e 0,1% de IBS, e desconta o imposto das suas compras.',
      'O imposto passa a ser somado ao preço e a aparecer separado na nota.',
      'Quem tem muita folha de pagamento e poucas compras sente mais, porque salário não gera crédito.',
      'Seus clientes empresa passam a descontar o imposto que pagam a você.',
    ],
    fazer: [
      'Usar o comparador para ver quanto o preço precisa mudar.',
      'Exigir nota de todas as compras: sem nota não há crédito.',
      'Contar o estoque: o que foi comprado sem crédito de PIS e Cofins pode gerar 9,25% de crédito.',
      'Renegociar contratos longos antes de março.',
    ],
    fontes: ['senado', 'lc214'],
  },
  real: {
    muda: [
      'Sai o PIS/Cofins de 9,25% e entra a CBS de 10,4%, com crédito mais amplo: quase tudo que a empresa compra para funcionar passa a valer.',
      'O crédito depende de o fornecedor ter pago o imposto. Fornecedor que atrasa vira um problema seu.',
      'Comprar do Simples puro passa a dar pouco crédito.',
      'Saldos antigos de PIS e Cofins continuam valendo e podem abater a CBS.',
    ],
    fazer: [
      'Listar despesas que hoje não dão crédito e passarão a dar.',
      'Revisar fornecedores: quem é do Simples puro, quem é híbrido, quem é do regime comum.',
      'Registrar os saldos de crédito de PIS e Cofins até o fim de fevereiro.',
      'Revisar contratos longos e cláusulas de reajuste.',
    ],
    fontes: ['senado', 'lc214'],
  },
  naosei: {
    muda: [
      'O que muda depende do regime da sua empresa. É a primeira coisa a descobrir.',
      'MEI: uma guia de valor fixo por mês.',
      'Simples Nacional: uma guia só, chamada DAS, que varia com o faturamento.',
      'Lucro Presumido ou Real: várias guias separadas, como PIS, Cofins, IRPJ e CSLL.',
    ],
    fazer: ['Perguntar ao seu contador: "Qual é o regime tributário da minha empresa?"', 'Voltar aqui e escolher a opção certa.'],
    fontes: [],
  },
};

const GUIA_CLIENTES = {
  pf: { muda: ['Consumidor final não desconta imposto. O que importa para ele é o preço final.'], fazer: ['Decidir quanto do imposto novo vai para o preço e quanto sai da sua margem.'] },
  pj: { muda: ['Empresas do Lucro Presumido e Real vão comparar fornecedores pelo custo depois do crédito, não só pelo preço da nota.'], fazer: ['Mostrar nas propostas o preço, o imposto e o crédito que o cliente leva.'] },
  ambos: { muda: ['Você vai lidar com dois tipos de conversa: preço final para pessoas e crédito para empresas.'], fazer: ['Separar as vendas para empresas e para pessoas. Essa divisão decide muita coisa em 2027.'] },
};

const GUIA_ATIVIDADE = {
  comercio: { muda: ['Mercadoria comprada para revender gera crédito para quem está no regime comum ou no Simples híbrido.', 'Quem só revende bebida, cigarro ou carro não paga Imposto Seletivo: ele já vem no preço do fabricante.'], fazer: ['Conferir o código NCM dos produtos que mais vendem. Ele define se há desconto no imposto.'] },
  industria: { muda: ['O IPI vai a zero em 1º de março para quase todos os produtos.', 'Se você fabrica bebida, cigarro ou veículo, passa a pagar o Imposto Seletivo.'], fazer: ['Recalcular o custo dos produtos sem o IPI e com crédito de CBS nos insumos.'] },
  servico: { muda: ['Salário não gera crédito. Por isso serviços com muita equipe tendem a pagar mais do que hoje.', 'Alguns serviços pagam menos: saúde e educação têm 60% de desconto, e profissões como advogado, contador e engenheiro têm 30%.'], fazer: ['Pesquisar o seu serviço aqui para saber se ele tem desconto.', 'Usar o emissor nacional de nota de serviço.'] },
};

/* ------------------------- Situações comuns ------------------------- */

/** acao: [texto do botão, aba, alvo opcional] */
const SITUACOES = {
  empresario: [
    { icone: '🏷️', titulo: 'Preciso definir ou reajustar meu preço', resumo: 'Veja quanto cobrar para sobrar o que você quer.', texto: 'O imposto novo é somado ao preço. Se você só mantiver o preço de hoje, ele sai da sua margem. Simule nos dois sentidos: quanto quer receber ou quanto o cliente aceita pagar.', acao: ['Simular meu preço', 'simular'] },
    { icone: '🤝', titulo: 'Vendo para outras empresas', resumo: 'O crédito que você passa vira argumento de venda.', texto: 'A empresa que compra de você desconta o imposto destacado na nota. Uma nota de R$ 1.105 com R$ 105 de imposto custa R$ 1.000 para ela. Se você é do Simples puro, ela desconta bem menos, e pode pedir preço menor.', acao: ['Comparar puro e híbrido', 'comparar'] },
    { icone: '🛒', titulo: 'Compro de fornecedores todo mês', resumo: 'Suas compras passam a valer desconto no imposto.', texto: 'No regime comum e no Simples híbrido, o imposto das compras abate o das vendas. Mas só com nota fiscal e só quando o fornecedor pagou o imposto. Fornecedor mais barato e sem nota pode sair mais caro.', acao: ['Ver o efeito na minha empresa', 'comparar', 'cmp-normal'] },
    { icone: '💳', titulo: 'Ouvi falar do split payment', resumo: 'O banco vai separar o imposto na hora do pagamento.', texto: 'O valor do imposto não muda, mas ele deixa de passar pela sua conta. Quem usa esse dinheiro para girar o caixa precisa se preparar.', acao: ['Entender o split payment', 'cronograma', 'split'] },
    { icone: '📄', titulo: 'Tenho contratos longos ou mensalidades', resumo: 'O preço combinado pode não prever o imposto novo.', texto: 'Contrato que diz "impostos inclusos" pode fazer você absorver a diferença. Procure cláusulas que citem PIS, Cofins ou carga tributária e combine a revisão antes de março de 2027.', acao: ['Simular o novo valor', 'simular'] },
    { icone: '🧾', titulo: 'Preciso acertar minhas notas fiscais', resumo: 'Os campos novos dependem do código do produto.', texto: 'Cada item da nota precisa do código certo (NCM ou NBS) e da classificação do imposto. Pesquise o que você vende e passe o código para quem cuida do seu sistema.', acao: ['Pesquisar meu produto', 'consultar'] },
    { icone: '🍺', titulo: 'Vendo bebida, cigarro ou veículo', resumo: 'Tem um imposto a mais, mas só para quem fabrica ou importa.', texto: 'O Imposto Seletivo é cobrado uma única vez, do fabricante ou importador. Quem revende não paga, mas compra mais caro e não ganha crédito por ele. Em 2027: refrigerante 2,6%, cerveja 4,2%, vinho 8% e cachaça 20%.', acao: ['Simular com Imposto Seletivo', 'simular'] },
    { icone: '🏠', titulo: 'Alugo imóveis', resumo: 'Pessoa física só paga acima de dois limites somados.', texto: 'A pessoa física entra na CBS e no IBS se, no ano anterior, recebeu mais de R$ 240 mil de aluguel (valor corrigido pela inflação) e tinha mais de três imóveis alugados. Quem paga tem 70% de desconto na porcentagem. Para empresas não existe esse limite de entrada.', acao: ['Ver as datas', 'cronograma'] },
    { icone: '🌎', titulo: 'Exporto produtos ou serviços', resumo: 'Exportação não paga CBS nem IBS.', texto: 'A venda para fora continua sem imposto, e você ainda pode aproveitar o crédito das compras. Guarde os documentos que comprovam a exportação.', acao: ['Ver como funciona', 'entenda'] },
    { icone: '🛍️', titulo: 'Vendo por marketplace ou aplicativo', resumo: 'A plataforma pode responder pelo imposto junto com você.', texto: 'As plataformas passam a informar suas vendas ao governo e podem ser cobradas se a nota não sair. Espere mais exigência de nota e de cadastro em dia.', acao: ['Simular meu preço', 'simular'] },
  ],
  contador: [
    { icone: '🔎', titulo: 'Chegou um cliente para diagnosticar', resumo: 'Roteiro com o que levantar antes da conversa.', texto: 'Regime, clientes, compras com crédito, folha, contratos e cadastro de produtos. O roteiro guarda o andamento de cada cliente neste navegador.', acao: ['Abrir o roteiro', 'guia', 'roteiros'] },
    { icone: '⚖️', titulo: 'Simples puro ou híbrido?', resumo: 'Compare com as tabelas de 2027 da LC 214.', texto: 'O comparador usa a faixa, o anexo, a parte das vendas para empresas e as compras com crédito. A próxima janela é de 1º a 31 de março de 2027, com efeito de julho a dezembro.', acao: ['Comparar', 'comparar'] },
    { icone: '📊', titulo: 'Cliente do Presumido ou Real pergunta quanto vai pagar', resumo: 'PIS/Cofins de hoje contra a CBS de março.', texto: 'Mostra a sobra mensal mantendo o preço e o reajuste necessário para manter a margem.', acao: ['Comparar', 'comparar', 'cmp-normal'] },
    { icone: '📋', titulo: 'Revisar o cadastro de produtos', resumo: 'Cole a lista e simule vários itens de uma vez.', texto: 'Aceita nome ou código, um por linha, com o preço. Confere benefício, Imposto Seletivo e classificação (cClassTrib), e exporta a planilha.', acao: ['Colar uma lista', 'simular', 'lote'] },
    { icone: '📅', titulo: 'Organizar os prazos do escritório', resumo: 'Datas por regime, com arquivo para a agenda.', texto: 'Filtre por MEI, Simples ou regime comum e baixe as datas para Google Agenda, Outlook ou celular.', acao: ['Ver prazos', 'cronograma', 'prazos'] },
    { icone: '🧮', titulo: 'Fechar dezembro de 2026', resumo: 'Contas a receber, estoque e saldos de crédito.', texto: 'No Simples com regime de caixa, o saldo a receber entra na competência de dezembro. No Presumido, o estoque pode gerar crédito presumido de 9,25%. No Real, registre os saldos de PIS e Cofins.', acao: ['Abrir o roteiro', 'guia', 'roteiros'] },
    { icone: '💳', titulo: 'Explicar o split payment ao cliente', resumo: 'Exemplo com os números dele, pronto para mostrar.', texto: 'O exemplo mostra quanto cai na conta com e sem a separação do imposto, já com créditos.', acao: ['Abrir o exemplo', 'cronograma', 'split'] },
    { icone: '🖨️', titulo: 'Entregar um relatório ao cliente', resumo: 'Com o nome do escritório e do cliente.', texto: 'Preencha o nome do escritório e do cliente na simulação. Depois, "Imprimir / salvar PDF" gera um relatório limpo.', acao: ['Montar simulação', 'simular'] },
  ],
};

/* --------------------- Roteiros para o contador --------------------- */

const ROTEIROS = [
  {
    id: 'diagnostico', titulo: 'Diagnóstico do cliente',
    itens: [
      'Regime atual, anexo do Simples e receita dos últimos 12 meses',
      'Parte das vendas para empresas do Lucro Presumido ou Real, para empresas do Simples e para pessoa física',
      'Compras mensais com nota, separadas por fornecedor do regime comum e do Simples',
      'Peso da folha no custo (não gera crédito)',
      'Produtos e serviços com redução de alíquota ou alíquota zero',
      'Fabrica ou importa item sujeito ao Imposto Seletivo?',
      'Contratos com prazo depois de março de 2027 e cláusula de reajuste',
      'Benefícios de ICMS, que diminuem a partir de 2029',
      'Formas de recebimento, para medir o efeito do split payment no caixa',
    ],
  },
  {
    id: 'dezembro', titulo: 'Fechamento de dezembro de 2026',
    itens: [
      'Simples: pedido de exclusão até 31/12/2026, se for o caso',
      'Simples com regime de caixa: saldo a receber incluído na competência de dezembro',
      'Inventário do estoque, com nota e regime de cada compra',
      'Lucro Real: saldos de crédito de PIS e Cofins escriturados',
      'Serviços do Simples: emissor pronto para IBS e CBS desde 1º de janeiro',
      'Avisar os clientes de que a cobrança passou para 1º de março',
    ],
  },
  {
    id: 'marco', titulo: 'Virada de 1º de março de 2027',
    itens: [
      'CST e cClassTrib revisados em todos os itens',
      'Regime (CRT) no emissor igual ao cadastro da Receita',
      'Tabela de preços refeita com CBS e IBS por fora',
      'NF-e e NFC-e do Simples com o grupo de IBS e CBS',
      'Simples: decisão entre puro e híbrido registrada até 31 de março',
      'Defis de 2026 entregue até 31 de março',
      'Acompanhar o julgamento do STF que confirma a data',
    ],
  },
  {
    id: 'mensal', titulo: 'Rotina mensal da CBS (de março em diante)',
    itens: [
      'Conferir a apuração assistida: sem ajuste, ela vale como confissão de dívida',
      'Conferir se os fornecedores pagaram o imposto, para liberar o crédito',
      'Pagar a estimativa no último dia útil do mês seguinte',
      'Pagar o acerto final na data da tabela de vencimentos',
      'Presumido: registrar o crédito presumido do estoque até 30/06/2027',
    ],
  },
];

/* --------------- Tabelas do Simples Nacional 2027 e 2028 --------------- */

/** LC 214/2025, Anexos XVIII a XXII. Cada faixa: [limite, alíquota %, parcela a deduzir, CBS % do DAS, IBS % do DAS] */
const SIMPLES_2027 = {
  I: { nome: 'Anexo I · Comércio', faixas: [[180000, 4, 0, 15.33, 0.17], [360000, 7.3, 5940, 15.33, 0.17], [720000, 9.5, 13860, 15.33, 0.17], [1800000, 10.7, 22500, 15.33, 0.17], [3600000, 14.3, 87300, 15.33, 0.17], [4800000, 18.9, 378000, 34.02, 0]] },
  II: { nome: 'Anexo II · Indústria', faixas: [[180000, 4.5, 0, 13.85, 0.15], [360000, 7.8, 5940, 13.85, 0.15], [720000, 10, 13860, 13.85, 0.15], [1800000, 11.2, 22500, 13.85, 0.15], [3600000, 14.7, 85500, 13.85, 0.15], [4800000, 29.9, 720000, 25.22, 0]] },
  III: { nome: 'Anexo III · Serviços em geral', teto: [14.92537, 23.2, 0.26], faixas: [[180000, 6, 0, 15.43, 0.17], [360000, 11.2, 9360, 16.91, 0.19], [720000, 13.5, 17640, 16.42, 0.19], [1800000, 16, 35640, 16.42, 0.19], [3600000, 21, 125640, 15.43, 0.17], [4800000, 32.9, 648000, 19.29, 0]] },
  IV: { nome: 'Anexo IV · Limpeza, vigilância, obras, advocacia', teto: [12.5, 36.27, 0.4], faixas: [[180000, 4.5, 0, 21.26, 0.24], [360000, 9, 8100, 24.73, 0.27], [720000, 10.2, 12420, 23.74, 0.26], [1800000, 14, 39780, 22.75, 0.25], [3600000, 22, 183780, 21.76, 0.24], [4800000, 32.9, 828000, 24.7, 0]] },
  V: { nome: 'Anexo V · Serviços intelectuais e técnicos', faixas: [[180000, 15.5, 0, 16.96, 0.19], [360000, 18, 4500, 16.96, 0.19], [720000, 19.5, 9900, 17.95, 0.2], [1800000, 20.5, 17100, 18.94, 0.21], [3600000, 23, 62100, 16.96, 0.19], [4800000, 30.4, 540000, 19.78, 0]] },
};
