# Taresk — Guia de Transição para Outro Antigravity

> **Leia este arquivo primeiro!** Ele reúne todo o contexto essencial do aplicativo **Taresk** (JBC Eletro) para que outro agente Antigravity possa continuar o desenvolvimento sem perder nenhuma regra, preferência ou detalhe técnico.

---

## 1. Visão Geral do Projeto
- **Nome do App**: **Taresk** (`v1.0.1`)
- **Empresa / Contexto**: JBC Eletro — gestão interna de tarefas, disputas, anotações operacionais, contas a pagar, precificação de marketplaces (Shopee, Mercado Livre, Amazon, Magalu), catálogo de produtos, conciliação e planejamento Full.
- **Stack**:
  - Frontend: **React 18** + **Vite 5** + **Lucide React** (`lucide-react`)
  - Estilização: Inline styles + CSS global (`src/index.css`)
  - Backend / Banco de Dados: **Google Sheets** integrado via **Google Apps Script** (`google_apps_script_backend.js`) consumido por `src/services/sheetsApi.js`
  - Hospedagem: **GitHub Pages** (`gh-pages -d dist`)
- **Repositório Git**: `https://github.com/allysondeandrade-svg/Taresk-JBC.git` (branch principal: `main`, deploy: `gh-pages`)

---

## 2. Preferências e Regras de Comunicação do Usuário (OBRIGATÓRIO)
1. **Idioma**: Português do Brasil (PT-BR), respostas diretas e objetivas.
2. **Assinatura final**: Sempre encerrar toda resposta final com:
   `🔔 **Aviso de Finalização da Ordem!**`
3. **Aviso de Apps Script vs Cache**:
   - Sempre deixar claro no final se a alteração exigiu mudança no `google_apps_script_backend.js` (precisando reimplantar no Google Apps Script) **ou** se foi apenas frontend (bastando dar `Ctrl + F5` no navegador).
4. **Fluxo padrão após alterações**:
   - Fazer build e deploy no GitHub Pages (`npm run deploy`).
   - Fazer `git add`, `git commit` e `git push origin main`.

---

## 3. Pegadinhas do Ambiente Windows (MUITO IMPORTANTE)
O ambiente do usuário é **Windows com PowerShell 5.1**:
- **Não use `&&` ou `||`** no PowerShell 5.1 — use `; if ($?) { ... }`.
- **`npm` direto no PowerShell falha** por política de execução (`npm.ps1`). Sempre execute via `cmd.exe /c`:
  ```powershell
  cmd.exe /c "npm run build"
  ```
- **TLS / SSL do Git (`schannel` falha com `SEC_E_UNTRUSTED_ROOT`)**: sempre force `http.sslBackend=openssl`:
  - Para **deploy no GitHub Pages**:
    ```powershell
    $env:GIT_CONFIG_COUNT="1"; $env:GIT_CONFIG_KEY_0="http.sslBackend"; $env:GIT_CONFIG_VALUE_0="openssl"; cmd.exe /c "npm run deploy"
    ```
  - Para **git push**:
    ```powershell
    git -c http.sslBackend=openssl push origin main
    ```

---

## 4. Índice desta Pasta de Handoff
- [`00_LEIA_PRIMEIRO.md`](./00_LEIA_PRIMEIRO.md) — Este resumo executivo, preferências do usuário e comandos de ambiente.
- [`01_ARQUITETURA_E_MODULOS.md`](./01_ARQUITETURA_E_MODULOS.md) — Mapa completo de pastas, componentes, serviços e utilitários.
- [`02_REGRAS_DE_NEGOCIO.md`](./02_REGRAS_DE_NEGOCIO.md) — Todas as regras de negócio específicas já implementadas (não quebrar!).
- [`03_BACKEND_APPS_SCRIPT_E_DEPLOY.md`](./03_BACKEND_APPS_SCRIPT_E_DEPLOY.md) — Integração com Google Sheets / Apps Script, notificações e passo a passo de deploy.
