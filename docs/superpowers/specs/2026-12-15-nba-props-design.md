# App de props da NBA — Design

Data: 2026-12-15

## Intenção

Um app pessoal, inspirado na ideia do Props.Cash, para pesquisar props de jogadores da NBA antes de apostar. O usuário vê uma linha na casa de apostas (ex.: "Jogador X, mais de 25,5 pontos"), digita no app e vê com que frequência o jogador passou dessa linha recentemente. Grátis, em português, usado no iPhone.

## Objetivos

- Checar rapidamente uma linha: jogador + mercado + linha → taxa de acerto.
- Funcionar no iPhone como um app (ícone na tela de início), sem App Store.
- Custo zero e nenhum servidor para manter.

## Fora do escopo (por enquanto)

- Linhas automáticas das casas de apostas (pago, de US$ 30 a US$ 100 por mês).
- Acompanhamento ao vivo durante o jogo.
- Outros esportes além da NBA.
- Contas de usuário, pagamentos ou venda para outras pessoas.

## Antiobjetivos

- Copiar nome, marca, textos, imagens ou visual do Props.Cash.
- Prometer lucro ou "palpites certos". O app mostra dados, não recomenda apostas.
- Depender de algo que exija pagamento ou um computador ligado.

## Abordagens consideradas

| | Abordagem | Prós | Contras |
|---|---|---|---|
| A | App busca os dados direto no celular (ESPN e outros não oficiais) | Uma peça só | Fontes não oficiais, podem quebrar; site da NBA bloqueia acesso do navegador |
| **B** | **Tarefa automática no GitHub baixa os dados e o app lê um arquivo** | **Dados oficiais, app rápido, grátis, sem servidor** | **Dados com algumas horas de atraso; exige conta grátis no GitHub** |
| C | App nativo de iPhone (Swift) | Experiência nativa | Exige Mac e US$ 99 por ano; usuário está no Windows |

**Escolhida: B** (aprovada pelo usuário). Atualização às 6h, 12h e 18h (horário de Brasília), para pegar os jogos que terminam de madrugada.

## Como funciona

### Coleta de dados (GitHub Actions)
- Um script Python usa a biblioteca `nba_api` para baixar, da temporada atual:
  - o jogo a jogo de cada jogador (data, adversário, casa/fora, minutos, PTS, REB, AST, 3PM, STL, BLK, TOV);
  - a lista de jogadores ativos e times;
  - os jogos do dia (agenda).
- Grava arquivos JSON compactos no próprio repositório (ex.: `data/players.json`, `data/gamelogs/<id>.json` ou um arquivo único compactado, como o construtor preferir pelo tamanho; `data/today.json`).
- Roda às 09:00, 15:00 e 21:00 UTC (6h, 12h e 18h em Brasília) e também sob demanda (botão manual).
- Se a NBA falhar ou limitar o acesso, a tarefa tenta de novo e, se não der, mantém os dados anteriores, sem apagar nada.

### App (PWA no GitHub Pages)
- Site estático (HTML, CSS e JS, sem framework pesado), instalável no iPhone via Safari → "Adicionar à Tela de Início". Funciona offline com os últimos dados baixados.
- **Tela "Hoje":** confrontos da noite (horário de Brasília). Tocar num time lista seus jogadores.
- **Tela "Checar linha" (principal):**
  - busca de jogador por nome (com autocompletar);
  - mercado: Pontos, Rebotes, Assistências, Bolas de 3, PRA (P+R+A), P+R, P+A, R+A;
  - campo da linha (ex.: 25,5), com vírgula ou ponto;
  - resultado: taxa de acerto do **over** nos últimos 5, 10 e 20 jogos e na temporada (ex.: "7/10 — 70%"), média e mediana, um gráfico de barras jogo a jogo com a linha marcada (verde acima, vermelho abaixo), e os números só em casa ou só fora;
  - adversário de hoje, se o jogador jogar hoje, e o histórico contra esse time na temporada.
- **Favoritos:** salva props (jogador + mercado + linha) no próprio celular (localStorage) para rechecar depois.
- Mostra "Dados atualizados em: <data e hora>" em todas as telas.
- Português, tema escuro, visual e nome próprios.

## Restrições

- Tudo grátis: GitHub (repositório público), Actions e Pages.
- O usuário está no Windows e não é programador: a configuração precisa de um guia passo a passo (criar conta, criar repositório, ativar Pages).
- `nba_api` acessa stats.nba.com, que às vezes bloqueia IPs de nuvem. Mitigação: cabeçalhos adequados, pausa entre chamadas e novas tentativas. Se o bloqueio for constante, ter um plano B documentado (ex.: outra fonte pública) antes de encerrar.

## Decisões do construtor

- Formato exato e divisão dos arquivos JSON.
- Biblioteca de gráfico (ou SVG feito à mão).
- Nome e paleta do app (próprios).
- Regra de "empate" (linha inteira igual ao valor = push, não conta como acerto nem erro).

## Decisões do Claude (para o usuário conferir)

- Jogos em que o jogador não entrou em quadra (0 minutos) não contam na taxa de acerto.
- Só a temporada regular atual conta. Se o jogador tiver menos de 20 jogos, o app mostra "últimos 20" com o número real (ex.: "9/14").
- A tela "Hoje" e o adversário do dia vêm da agenda baixada na última atualização. Mudança de horário em cima da hora pode demorar até a próxima atualização.

## Atualização (15/12/2026): fonte trocada para a ESPN

O stats.nba.com não responde aos servidores do GitHub Actions (testado: 4 tentativas, 60 s cada, sem resposta). A coleta passou a usar os dados públicos da ESPN, que respondem da nuvem. Comparação com os dados oficiais do mesmo dia: 8.306 de 8.332 jogos com estatísticas idênticas; as 26 diferenças são só a marcação casa/fora de um jogo em campo neutro. Jogadores dispensados, fora dos elencos atuais, não aparecem.
