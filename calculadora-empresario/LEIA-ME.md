# Calculadora da Reforma Tributária · Apoio ao Empresário

Uma calculadora em português, feita para quem **não entende de contabilidade**, que mostra quanto de CBS, IBS e Imposto Seletivo (LC 214/2025) vai incidir nas suas vendas. Todos os cálculos são feitos pela API oficial da calculadora da Receita Federal (regime regular). A API roda localmente, na pasta vizinha `calculadora-rtc-regime-regular`.

> Os resultados servem para planejamento e estudo e não substituem a orientação de um contador nem a legislação. As porcentagens de 2026 e 2027 são oficiais; de 2028 em diante são estimativas ajustáveis.

Além da calculadora, há as áreas **Início** (situações comuns por perfil), **Cronograma** (ano a ano, prazos, split payment, vencimentos, pontos em aberto e fontes), **O que fazer** (tarefas por regime e roteiros por cliente) e **Comparar regimes** (Simples puro ou híbrido; Lucro Presumido ou Real).

## Como iniciar

Pré-requisitos (já feitos nesta máquina): Java 25, banco gerado com o Flyway e JAR da API compilado. Se precisar refazer algum deles, veja o README da API.

**Dê dois cliques no atalho "Calculadora da Reforma Tributária" da Área de Trabalho** (ou no arquivo `Iniciar Calculadora.bat` desta pasta).

O atalho:
- sobe a API na porta 8080, se ela ainda não estiver rodando;
- sobe a interface na porta 8090;
- abre o navegador em http://localhost:8090.

Para encerrar, feche as duas janelas minimizadas do Java.

Por que um `.bat`? O Windows bloqueia scripts `.ps1` por padrão ("a execução de scripts foi desabilitada neste sistema"). O `.bat` executa o `iniciar.ps1` liberando apenas esse script, sem mudar a configuração de segurança do Windows.

Para subir só a interface (com a API já rodando):

```powershell
java Servidor.java 8090 http://localhost:8080
```

## Como usar (modo simples)

1. **Quando e onde você vende**: escolha o ano (2026 a 2033), o estado e a cidade. Cada ano mostra, em uma frase, o que muda nele.
2. **Impostos usados na conta**: mostra a porcentagem total usada no ano escolhido.
   - 2026 usa as alíquotas oficiais do ano de teste (sem cobrança).
   - 2027 usa as oficiais: CBS de 10,4% e IBS de 0,1%, com cobrança a partir de 1º de março.
   - De 2028 em diante entra uma estimativa que acompanha a transição, com o IBS subindo aos poucos até 2033.
   - "Ajustar porcentagens" permite trocar os valores.
3. **O que você vende**: digite o produto do jeito que você chama ("camisa", "cerveja", "corte de cabelo", "conserto de celular"). O sistema sugere os códigos oficiais parecidos (NCM para produtos, NBS para serviços). Escolha um e ele vira um item da simulação.
   - Se a escolha não ficou boa, use **Trocar** para buscar outro código sem perder o nome e o preço.
   - Quando o código tem direito a imposto reduzido, o sistema mostra opções como "Cesta básica: imposto zero" ou "Educação: 60% menos imposto". As opções são conferidas na API, e nenhuma é marcada sozinha: você decide.
   - Em produtos com Imposto Seletivo (bebidas, cigarros, veículos...), diga se você só revende ou se fabrica/importa. Só quem fabrica ou importa paga, e a porcentagem de 2027 já vem sugerida.
   - "Colar uma lista" adiciona até 60 itens de uma vez, copiados de uma planilha.
4. **Preço**: em cada item, escolha a pergunta:
   - **"Quero receber"**: você diz quanto quer que fique para você (ex.: R$ 150) e o sistema calcula quanto cobrar do cliente.
   - **"Vou cobrar"**: você diz o preço para o cliente (ex.: R$ 150) e o sistema mostra quanto disso é imposto e quanto fica para você.
5. **Calcular**: o resultado começa com uma frase ("O cliente paga R$ X. Você recebe R$ Y e R$ Z são impostos.") e três números grandes. Logo abaixo vêm:
   - a lista item por item;
   - dicas, como um benefício que você não usou ou o crédito que um cliente empresa aproveita;
   - **Simule outros preços**: uma conta rápida, nos dois sentidos, usando a mesma proporção de imposto do resultado.

"Ver um exemplo" preenche uma simulação pronta (camiseta, arroz, cerveja e mensalidade escolar). Também é possível salvar a simulação, reabri-la em **Minhas simulações** e imprimir ou gerar PDF.

A aba **Pesquisar** busca qualquer produto ou serviço pelo nome. Ela mostra o código oficial e os benefícios que se aplicam, e tem o botão "Simular este item". A aba **Como funciona** explica a reforma em linguagem simples.

## Detalhes técnicos (para contadores)

A chave **Detalhes técnicos**, no topo, mostra tudo o que o modo simples esconde (a escolha fica salva no navegador):
- data exata do fato gerador e tipo de documento fiscal (NF-e, NFC-e, NFS-e);
- em cada item: código NCM/NBS digitável, classificação tributária (cClassTrib) com busca por motivo, quantidade, unidade e cClassTrib do IS;
- no resultado: CBS, IBS e IS separados, carga sobre o preço sem impostos, gráfico de composição, tabela com códigos e alíquota efetiva, memória de cálculo com o fundamento legal, além do XML do grupo de tributação e do JSON;
- na pesquisa: a hierarquia completa do NCM/NBS e a busca de classificações tributárias.

## Busca por nome: como funciona

A tabela oficial traz, para cada código, só a descrição final (muitas vezes "Outros"). Para permitir a busca pelo nome, a pasta `web/dados/indice.json` guarda:
- todos os níveis da hierarquia do NCM e da NBS (capítulo, posição, subposição...);
- as classificações com benefício e os códigos a que cada uma se aplica.

A busca combina esses níveis com uma lista de sinônimos populares (ex.: "celular" → "smartphones", "remédio" → "medicamentos", "tênis" → "calçados para esporte").

Depois de atualizar a API e o banco (git pull + flyway:migrate), regenere o índice:

```powershell
powershell -ExecutionPolicy Bypass -File ferramentas\gerar-indice.ps1
```

## Limitações conhecidas

- **Busca por nome**: é uma aproximação. Para alguns termos o código certo aparece em segundo lugar (ex.: "calça", "bermuda"), e palavras ambíguas como "contador" podem trazer produtos antes do serviço. Confira sempre o "Na tabela oficial" do item. Também dá para digitar os primeiros dígitos do código.
- **Estimativas a partir de 2028**: as porcentagens padrão de cada ano são aproximações da transição prevista na LC 214/2025, não alíquotas oficiais.
- **Textos e prazos**: ficam em `web/conteudo.js`, com as fontes e a data da última conferência (`ATUALIZADO_EM`). Precisam de revisão quando a regra mudar.
- **Comparador de regimes**: usa contas próprias, explicadas em "Como fizemos a conta", e não a API oficial.
- **Tabela oficial e Imposto Seletivo**: a base da API não marca alguns produtos que a lei tributa (vinho em garrafa, picapes, carros elétricos).
- **Lista de classificações por NBS da API**: o endpoint `classificacoes-tributarias/nbs` omite combinações que a própria validação aceita (ex.: NBS 122011200 com cClassTrib 200028). Por isso as sugestões de benefício são conferidas uma a uma pela validação (`nbs-aplicavel`/`ncm-aplicavel`).
- **XML**: a API gera XML para NF-e e NFC-e, não para NFS-e.
- **Imposto Seletivo**: a interface só suporta a alíquota ad valorem. Em 2026 o IS ainda não é cobrado.

## Estrutura

```
calculadora-empresario/
├── Iniciar Calculadora.bat   atalho de inicialização (chama o iniciar.ps1)
├── iniciar.ps1               sobe API + interface e abre o navegador
├── Servidor.java             serve a pasta web/ e repassa /api para a API oficial
├── ferramentas/
│   ├── GerarIndice.java      gera web/dados/indice.json a partir do banco oficial
│   └── gerar-indice.ps1      atalho para rodar o gerador
└── web/
    ├── index.html
    ├── styles.css
    ├── conteudo.js           textos, prazos, alíquotas e fontes
    ├── app.js                calculadora, pesquisa e histórico
    ├── guia.js               início, cronograma, o que fazer e comparador
    └── dados/indice.json     hierarquia NCM/NBS + benefícios, para a busca por nome
```

A interface não tem dependências externas e funciona sem internet.
