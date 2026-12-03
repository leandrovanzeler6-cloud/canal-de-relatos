# Canal de Relatos — passo a passo para colocar no ar

Protótipo acadêmico (UFPA, Campus Cametá). Site estático (HTML + CSS + JavaScript) hospedado no **GitHub Pages**, com banco de dados **Cloud Firestore** e login da administradora no **Firebase Authentication**. Editado no **VS Code**.

> Use **somente dados fictícios**. Este protótipo não deve receber relatos reais.

---

## O que tem na pasta

```
canal-de-relatos/
├── index.html              página única (as telas trocam por #hash)
├── css/style.css           visual (acessível, responsivo, modo escuro)
├── js/
│   ├── firebase-config.js  ← VOCÊ vai colar aqui a configuração do Firebase
│   ├── firebase.js         conexão com o Firebase
│   ├── util.js             protocolo, rótulos e funções de apoio
│   ├── app.js              telas públicas (relato, protocolo, consulta, apoio)
│   └── admin.js            área administrativa (login, painel, histórico)
├── firestore.rules         regras de segurança → colar no Firebase
├── docs/fluxo-de-telas.png fluxograma das telas
└── PASSO_A_PASSO.md        este guia
```

---

## Parte 1 — Firebase (no navegador)

### 1. Criar o projeto
1. Acesse https://console.firebase.google.com e entre com sua conta Google.
2. **Criar um projeto** → nome, por exemplo, `canal-de-relatos` → Continuar.
3. Quando perguntar sobre o **Google Analytics**, **desative** (o projeto promete não usar rastreadores — RNF01).
4. **Criar projeto** e aguarde.

### 2. Criar o banco (Firestore)
1. Menu lateral → **Build** (Criação) → **Firestore Database** → **Criar banco de dados**.
2. Local: **southamerica-east1 (São Paulo)**. *Não dá para mudar depois.*
3. Escolha **Iniciar no modo de produção** → **Ativar**.

### 3. Publicar as regras de segurança
1. Em Firestore, aba **Regras**.
2. Apague tudo o que estiver lá.
3. Abra o arquivo `firestore.rules` no VS Code, copie **tudo** e cole no console.
4. Clique em **Publicar**.

> Sem essa etapa o envio dá erro `permission-denied`. As regras são o que protege os relatos.

### 4. Ativar o login
1. **Build** → **Authentication** → **Vamos começar**.
2. Aba **Método de login** → **E-mail/senha** → ative a primeira chave (**não** a de link) → **Salvar**.

### 5. Criar a administradora
1. Em Authentication, aba **Usuários** → **Adicionar usuário**.
2. Informe um e-mail e uma **senha forte** → **Adicionar usuário**.
3. Na lista, **copie o "UID do usuário"** (um código longo de letras e números).
4. Vá em **Firestore Database** → aba **Dados** → **Iniciar coleção**.
5. ID da coleção: `admins` → Próxima.
6. **ID do documento: cole o UID** que você copiou.
7. Campo: nome `ativo`, tipo `boolean`, valor `true` → **Salvar**.

> É esse documento que dá o papel de administradora. Quem tem login mas não tem documento em `admins` é barrada pelo site e pelas regras.

### 6. Registrar o app Web e copiar a configuração
1. Engrenagem ⚙ (ao lado de "Visão geral do projeto") → **Configurações do projeto**.
2. Aba **Geral**, role até **Seus aplicativos** → ícone **`</>`** (Web).
3. Apelido: `canal-de-relatos-web`. **Não** marque "Firebase Hosting". → **Registrar app**.
4. Vai aparecer um bloco `const firebaseConfig = { apiKey: "...", ... }`. **Copie os valores.**

---

## Parte 2 — VS Code (no seu computador)

### 7. Abrir o projeto e colar a configuração
1. Descompacte o `.zip` e, no VS Code: **Arquivo → Abrir Pasta…** → escolha `canal-de-relatos`.
2. Abra `js/firebase-config.js` e troque cada `"COLE_AQUI"` pelo valor correspondente do passo 6. Salve (Ctrl+S).

> Esses valores **não são segredo**: quem protege os dados são as regras do passo 3.

### 8. Testar no seu computador
O site usa módulos JavaScript, então **não funciona dando duplo clique no `index.html`** (abre como `file://`). Use um servidor local:

1. No VS Code, aba **Extensões** (Ctrl+Shift+X) → instale **Live Server** (Ritwick Dey).
2. Clique com o botão direito em `index.html` → **Open with Live Server**.
3. Abre `http://127.0.0.1:5500`. Teste:
   - **Menu → Realizar relato**: envie um relato de teste e anote o protocolo.
   - **Menu → Acompanhar relato**: digite o protocolo e veja "Recebido".
   - **Área administrativa** (link no rodapé): entre com o e-mail e a senha do passo 5, abra o relato, mude a situação e salve. Volte em **Acompanhar** e confira a nova situação.

---

## Parte 3 — GitHub e GitHub Pages

### 9. Enviar o código para o GitHub
1. Crie uma conta em https://github.com (se ainda não tiver).
2. **New repository** → nome `canal-de-relatos` → **Public** (no plano gratuito, o Pages exige repositório público) → **Create repository**. Não marque "Add a README".
3. No VS Code, abra o terminal (**Terminal → Novo Terminal**) e rode, trocando `SEU-USUARIO`:

```bash
git init
git add .
git commit -m "Canal de Relatos: primeira versão"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/canal-de-relatos.git
git push -u origin main
```

(Se o Git pedir login, siga a janela do navegador que ele abrir.)

### 10. Ligar o GitHub Pages
1. No repositório: **Settings** → **Pages**.
2. Em **Build and deployment** → **Source: Deploy from a branch**.
3. **Branch: `main`** e pasta **`/ (root)`** → **Save**.
4. Espere 1 a 2 minutos. O endereço será:
   `https://SEU-USUARIO.github.io/canal-de-relatos/`

### 11. Autorizar o endereço no Firebase
1. Firebase → **Authentication** → aba **Configurações** → **Domínios autorizados**.
2. **Adicionar domínio**: `SEU-USUARIO.github.io` (sem `https://`) → Adicionar.

### 12. (Recomendado) Restringir a chave da API
1. https://console.cloud.google.com → selecione o projeto → **APIs e serviços → Credenciais**.
2. Abra a chave **"Browser key (auto created by Firebase)"**.
3. **Restrições de aplicativo → Sites (referenciadores HTTP)** e adicione:
   - `https://SEU-USUARIO.github.io/*`
   - `http://127.0.0.1:*` e `http://localhost:*` (para testar no seu computador)
4. **Salvar** (pode levar alguns minutos).

---

## Checklist de testes (critérios de aceitação do documento, seção 4.1)

| Requisitos | Como testar |
|---|---|
| RF01, RF02, RF09 | Enviar relato anônimo preenchendo só categoria e descrição. O aviso de protótipo aparece. |
| RF03, RF04 | O protocolo tem 12 caracteres; consultar mostra só situação e mensagem; um protocolo errado mostra mensagem neutra. |
| RF05, RF07, RF08 | Conta sem documento em `admins` é barrada; a administradora atualiza a situação; o histórico mostra data e e-mail; "Sair" encerra a sessão. |
| RF06 | Ligue 180, Disque 100 e 190 aparecem na tela inicial e em "Canais de apoio". **Confira os números antes da entrega.** |
| RNF01, RNF02, RNF07 | No console do Firebase → Firestore → Regras → **Simulador de regras**: `get` em `/relatos/QUALQUERCOISA` sem login deve ser **negado**; `list` em `consulta_publica` deve ser **negado**; `get` em `consulta_publica/AAAAAAAAAAAA` sem login é permitido. |
| RNF03, RNF04 | Faça o fluxo no celular e só com o teclado (Tab, Enter, setas). |
| RNF06 | Desligue a internet e tente enviar: deve aparecer erro e **nenhum protocolo**. |
| RNF08 | Ao final da demonstração, apague os relatos de teste (botão **Excluir relato de teste** na área administrativa). |

---

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| Tela em branco no computador | Você abriu o arquivo direto. Use o **Live Server** (passo 8). |
| "O Firebase ainda não foi configurado" | `js/firebase-config.js` ainda tem `COLE_AQUI`. |
| Erro ao enviar relato (regras de segurança) | Regras não publicadas (passo 3), ou o texto/formato foi alterado em `js/util.js` e não nas regras. |
| "Esta conta não tem permissão de administradora" | O ID do documento em `admins` não é exatamente o **UID** do usuário (passo 5). |
| 404 no endereço do GitHub Pages | O Pages não foi ligado (passo 10) ou ainda está publicando. |
| Login falha só no site publicado | Faltou o domínio autorizado (passo 11) ou a restrição da chave (passo 12) está sem o seu endereço. |
| Erro ao carregar `firebase-app.js` (versão não encontrada) | Em `js/firebase.js`, troque `10.14.1` por uma versão atual do SDK (veja as notas de versão do Firebase JS SDK) nos 3 endereços. |
| Mudei o código e o site não mudou | `git add .`, `git commit -m "ajuste"`, `git push`; depois recarregue com Ctrl+F5. |

---

## Como o sistema protege os dados

- `relatos` é **privada**: qualquer pessoa pode **criar** (com campos e tamanhos validados), mas só a administradora lê, altera ou apaga.
- `consulta_publica` só pode ser lida **pelo protocolo** (`get`); **listar é proibido**. Ela não guarda o texto do relato.
- O protocolo tem 60 bits aleatórios (12 caracteres), então não dá para adivinhar nem varrer.
- O relato e o registro de consulta são gravados **no mesmo lote**: ou os dois, ou nenhum.
- A administradora é reconhecida pelo documento `admins/{UID}`; não há senha guardada no banco.
- O conteúdo dos relatos é sempre exibido como **texto** (nunca como HTML), o que evita injeção de código.
- Não há Google Analytics nem rastreadores. O navegador guarda apenas a hora do último envio (para o freio de 30 s).

## Limites conhecidos (bom citar no trabalho)

- Sem verificação de robôs forte: há campo isca, freio de 30 s por navegador e limites de tamanho. O **Firebase App Check** (reCAPTCHA) seria o próximo passo.
- O freio de tentativas na consulta é feito no navegador; um atacante pode contorná-lo, mas o protocolo de 60 bits torna a adivinhação inviável.
- Anexo de evidências ficou para uma fase futura (exige Firebase Storage).
- Operação real exigiria definir responsável pelo canal, prazo de retenção e exclusão (LGPD, RNF08).
