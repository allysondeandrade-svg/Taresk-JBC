# 01 — Arquitetura e Mapa de Módulos

## Estrutura Raiz
- `index.html` — HTML principal, meta tags PWA, favicon e ícones Apple/Android (logo roxa Taresk).
- `public/manifest.json` — Manifesto PWA com os ícones atualizados do Taresk.
- `google_apps_script_backend.js` — Código fonte do backend hospedado no Google Apps Script (leitura/escrita na planilha Google Sheets e envio de notificações).
- `package.json` — Scripts (`dev`, `build`, `preview`, `predeploy`, `deploy`) e dependências (`react`, `react-dom`, `lucide-react`, `vite`, `gh-pages`).

---

## `src/` — Código Fonte Frontend

### Núcleo
- `src/main.jsx` — Ponto de entrada React.
- `src/App.jsx` — Orquestrador principal: autenticação (`LoginScreen`), sincronização com `sheetsApi.js`, estado global (tarefas, disputas, anotações, contas, produtos, plataformas, usuários), alternância Desktop vs Mobile (`MobileAppView`), e roteamento das abas.
- `src/index.css` — Estilos globais.

### Dados e Serviços
- `src/data/initialData.js` — Configurações iniciais e defaults (ex: `DEFAULT_PRICING_CONFIGS`, plataformas padrão).
- `src/services/sheetsApi.js` — Camada HTTP de comunicação com o Web App do Google Apps Script.
- `src/services/notificationService.js` — Lógica de notificações (lembretes de contas/tarefas).
- `src/services/holidayService.js` — Serviço de feriados para datas úteis.
- `src/utils/pricingCalculators.js` — Motor oficial de cálculo de precificação:
  - `getConsideredWeight(product)` (peso real vs cubado)
  - `calculateShopee(...)`
  - `getMLFreight(price, weight)` e `calculateMercadoLivre(...)`
  - `getAmazonFreight(price, weight)` e `calculateAmazon(...)`
  - `calculateMagalu(...)`
  - `findPriceForTargetMargin(...)`

### Componentes (`src/components/`)

#### Layout e Autenticação
- `Header.jsx` — Cabeçalho principal, logo Taresk, navegação entre abas e usuário logado.
- `LoginScreen.jsx` — Tela de login com identidade visual Taresk.
- `SettingsModal.jsx` — Configurações gerais (URL do Apps Script, preferências).
- `MobileAppView.jsx` — Interface dedicada para celular (sem a aba/página **Full**).
- `MobileContasView.jsx` — Visualização mobile de Contas a Pagar.

#### Tarefas e Produtividade
- `TasksView.jsx` — Lista e gestão de tarefas ativas.
- `CompletedTasksView.jsx` — Histórico de tarefas concluídas.
- `NewTaskModal.jsx` — Criação/edição de tarefas.
- `ChecklistModal.jsx` — Checklist interno de tarefas.
- `TaskResultsModal.jsx` — Resultados/métricas das tarefas.
- `DopamineCelebrationModal.jsx` — Modal comemorativo ao concluir metas/tarefas.
- `GeneralReportView.jsx` — Relatório geral consolidado.

#### Operações (Disputas, Anotações, Contas, Conciliação, Full)
- `DisputesView.jsx` — Gestão de disputas por plataforma, com checklist verde, marcar/desmarcar todos respeitando filtro, edição inline e duplicar (ícone cinza).
- `AnnotationsView.jsx` — Tabela de anotações com filtros (plataforma, marcador, mês, período), checklist verde, marcar/desmarcar todos respeitando filtro, edição inline e duplicar (ícone cinza).
- `AnnotationModal.jsx` — Modal de criação de nova anotação com os 8 marcadores oficiais (incluindo `Entrada` e `Transferência` com múltiplos SKUs e quantidades).
- `ContasView.jsx` — Contas a pagar (status pago/pendente, vencimento, valores).
- `ConciliacaoView.jsx` — Conciliação financeira/operacional.
- `FullPlanningView.jsx` — Planejamento de envios Full (exibido apenas no Desktop).

#### Catálogo e Precificação
- `ProductsCatalogView.jsx` — Catálogo de produtos (SKU, Produto, Custo, Dimensões, Peso e preços/margens nas 4 plataformas) com **botão de copiar ao passar o mouse** em todas as células de informação.
- `ProductSearchAutocomplete.jsx` — Campo de busca reutilizável com autocomplete de produtos (exibindo SKU, nome e custo).
- `PricingView.jsx` — Tela principal de precificação comparativa dos 4 canais (Shopee, Mercado Livre, Amazon, Magalu) + botões das precificadoras de kits e frete próprio.
- `ShopeeKitsModal.jsx` — Precificadora de Kits (1, 2 e 3 unidades) da **Shopee**.
- `MercadoLivreKitsModal.jsx` — Precificadora de Kits (1, 2 e 3 unidades) do **Mercado Livre** (Clássico 12% / Premium 16,5% + peso do kit).
- `AmazonKitsModal.jsx` — Precificadora de Kits (1, 2 e 3 unidades) da **Amazon** (taxa 12,5% editável + frete DBA por peso do kit).
- `FreteProprioModal.jsx` — Simulador de Frete Próprio.
- `PlatformFreightTableModal.jsx` — Modal exibindo as tabelas oficiais de frete/taxas de cada plataforma.
- `PlatformsCatalogTab.jsx` — Gestão de plataformas/lojas.
- `UsersCatalogTab.jsx` — Gestão de usuários.
