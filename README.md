# Calculadora da Reforma Tributária para empresas e contadores

**Acesse: https://calculadora-reforma-tributaria-psi.vercel.app**

Ferramenta gratuita, em português simples, para entender e simular a reforma tributária brasileira (CBS, IBS e Imposto Seletivo, LC 214/2025).

> **Este projeto não é da Receita Federal nem de nenhum órgão do governo.** Ele usa o motor de cálculo que a Receita publicou com licença MIT. Os resultados servem para planejamento e não substituem a orientação de um contador.

## O que dá para fazer

| Área | Para quê |
|---|---|
| **Início** | Escolher o perfil (empresa ou contabilidade) e partir da situação que você quer resolver |
| **Simular preço** | Ver quanto cobrar, quanto sobra e quanto é imposto, de 2026 a 2033 |
| **Cronograma** | Quadro ano a ano, próximos prazos (com arquivo para a agenda), split payment com simulador de caixa, vencimentos de 2027, pontos em aberto e fontes |
| **O que fazer** | Lista de tarefas conforme regime, tipo de cliente e atividade; roteiros por cliente para escritórios |
| **Comparar regimes** | Simples puro ou híbrido; Lucro Presumido ou Real, hoje e em 2027 |
| **Pesquisar** | Código NCM ou NBS e benefícios de um produto ou serviço, pelo nome |

Para escritórios: detalhes técnicos (cClassTrib, memória de cálculo, XML e JSON), colar uma lista de produtos, planilha CSV, relatório em PDF e histórico por cliente.

Simulações, clientes e tarefas ficam salvos só no navegador de quem usa. Para calcular, a página envia à API os códigos, valores e local da venda, sem o nome do cliente.

## O que é oficial e o que é estimativa

- **2026 e 2027**: porcentagens oficiais. Em 2027, CBS de 10,4% e IBS de 0,1%, com cobrança a partir de 1º de março.
- **2028 em diante**: estimativas, identificadas na tela e ajustáveis.
- Textos e datas foram conferidos em 22/12/2026 e ficam em [`conteudo.js`](calculadora-empresario/web/conteudo.js), com as fontes. O assunto muda rápido: revise esse arquivo com frequência.

## Estrutura

```
api/Dockerfile            baixa e compila a API oficial, travada num commit testado
calculadora-empresario/   interface (HTML, CSS e JavaScript, sem dependências) e atalho para Windows
vercel.json               publica os dois juntos: a página em / e a API em /api
```

## Rodar no computador (Windows)

Precisa de Git e Java 25. Na pasta deste repositório:

```powershell
git clone https://github.com/ReceitaFederal/calculadora-rtc-regime-regular
cd calculadora-rtc-regime-regular
git checkout 0d4b073da96db8d015e50736d1552bbc7623224e
mkdir calculadora\db
.\mvnw.cmd flyway:migrate "-Dflyway.configFiles=flyway\flyway-pro.conf"
.\mvnw.cmd clean package -DskipTests
```

Depois, dois cliques em `calculadora-empresario\Iniciar Calculadora.bat`. Mais detalhes em [LEIA-ME.md](calculadora-empresario/LEIA-ME.md).

## Publicar na Vercel

Importe o repositório: o `vercel.json` já configura tudo. A API roda em um contêiner que dorme sem uso, então o primeiro cálculo depois de uma pausa demora alguns segundos.

## Licença

MIT. O motor de cálculo é © Receita Federal do Brasil. Veja [LICENSE](LICENSE).
