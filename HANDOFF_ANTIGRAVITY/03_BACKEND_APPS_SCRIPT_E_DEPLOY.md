# 03 — Backend (Google Apps Script) e Processo de Deploy

## 1. Backend em Google Sheets + Apps Script
- O arquivo local de referência do backend é `google_apps_script_backend.js` na raiz do projeto.
- O frontend se comunica com o Web App publicado do Apps Script através de `src/services/sheetsApi.js`.
- **Quando precisa atualizar o Apps Script?**
  - Somente quando houver alteração em `google_apps_script_backend.js` (ex: novas colunas, nova aba na planilha, nova lógica de envio de e-mail/notificação no servidor).
  - Se a alteração for apenas em arquivos dentro de `src/` ou `public/`, **não** é necessário mexer no Apps Script — basta fazer deploy do frontend e pedir ao usuário `Ctrl + F5`.

---

## 2. Como Fazer Build e Deploy do Frontend (GitHub Pages)
Execute no terminal (PowerShell no Windows):

```powershell
$env:GIT_CONFIG_COUNT="1"; $env:GIT_CONFIG_KEY_0="http.sslBackend"; $env:GIT_CONFIG_VALUE_0="openssl"; cmd.exe /c "npm run deploy"
```

O script `deploy` executa `vite build` (via `predeploy`) e publica a pasta `dist/` na branch `gh-pages` automaticamente.

---

## 3. Como Commitar e Enviar para o GitHub (`main`)
```powershell
git add .
git commit -m "feat: descrição objetiva da alteração"
git -c http.sslBackend=openssl push origin main
```

---

## 4. Como Rodar Localmente para Testes
```powershell
cmd.exe /c "npm run dev"
```
(Aberto por padrão em `http://localhost:5173`).
