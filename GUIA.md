# Linha Certa — como colocar no ar e no seu iPhone

Tudo aqui é grátis. Leva uns 15 minutos na primeira vez.

## 1. Crie uma conta no GitHub

1. Acesse **github.com** e clique em **Sign up**.
2. Use seu e-mail, crie uma senha e um nome de usuário (ex.: `seunome`).
3. Confirme o e-mail.

## 2. Crie o repositório

1. Logado, clique no **+** (canto superior direito) → **New repository**.
2. Nome: `linha-certa`.
3. Marque **Public** (precisa ser público para ser grátis).
4. Não marque nada mais. Clique em **Create repository**.

## 3. Envie o projeto

O jeito mais fácil é pedir para o Claude fazer isso. Diga: *"envia o Linha Certa pro meu repositório no GitHub"*.
Ele vai pedir para você entrar na sua conta do GitHub uma vez (`gh auth login`) e depois envia tudo.

## 4. Ative o site (GitHub Pages)

1. No repositório, vá em **Settings** → **Pages** (menu da esquerda).
2. Em **Source**, escolha **GitHub Actions**.

## 5. Rode a primeira atualização

1. Vá na aba **Actions** do repositório.
2. Clique em **Atualizar dados e publicar** → **Run workflow** → **Run workflow**.
3. Espere ficar verde (1 a 3 minutos).
4. Clique na execução: o link do seu app aparece no passo **deploy**. Algo como `https://seunome.github.io/linha-certa/`.

Depois disso, os dados se atualizam sozinhos às **6h, 12h e 18h** (horário de Brasília).

## 6. Instale no iPhone

1. Abra o link do app no **Safari** (precisa ser o Safari).
2. Toque no botão **Compartilhar** (quadrado com seta para cima).
3. Toque em **Adicionar à Tela de Início** → **Adicionar**.

Pronto: o ícone do Linha Certa aparece na tela, abre em tela cheia e funciona mesmo com internet fraca.

## Se algo der errado

- **A atualização ficou vermelha:** abra a execução em **Actions** e veja o passo "Baixar dados da NBA". Se aparecer "Coleta falhou", a ESPN (de onde vêm os dados) não respondeu naquela hora — os dados antigos continuam no app. Se isso acontecer sempre, peça ajuda ao Claude.
- **O app não mostra a versão nova depois de uma mudança:** feche o app e abra de novo (às vezes duas vezes).
