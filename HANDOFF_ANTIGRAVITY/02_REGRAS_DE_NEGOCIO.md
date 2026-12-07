# 02 — Regras de Negócio Importantes (Não Quebrar)

Este documento lista decisões recentes e regras de negócio consolidadas pelo usuário. Sempre preserve esses comportamentos ao evoluir o sistema.

---

## 1. Tarefas — Filtro de Mês
- **Regra**: A filtragem de tarefas por mês considera sempre a **Data Prevista** (`dueDate`), e **não** a Data Concluída (`completedAt`).
- **Exemplo**: Se uma tarefa tem Data Prevista `03/12` e foi concluída em `30/11`, ela **deve aparecer nos resultados de Dezembro**.

---

## 2. Versão Mobile
- **Regra**: Na versão Mobile (`MobileAppView.jsx`), **não exibir a aba nem a página "Full"**. O planejamento Full existe apenas no Desktop.

---

## 3. Disputas e Anotações (`DisputesView.jsx`, `AnnotationsView.jsx`, `AnnotationModal.jsx`)
- **Checklist na coluna Ações**:
  - Botão de check que fica **verde** ao ser clicado.
  - Opção de **Marcar Todos / Desmarcar Todos**: quando houver filtro ativo (por plataforma, marcador, etc.), deve marcar/desmarcar **apenas os itens atualmente filtrados**, nunca os ocultos.
- **Botão Duplicar**:
  - Presente tanto em **Anotações** quanto em **Disputas**.
  - Cor do ícone de duplicar: **cinza** (mesmo padrão visual do lápis de editar).
- **Marcadores em Anotações** (8 oficiais):
  1. `Entrega Local`
  2. `Retirada Fábrica`
  3. `Gasto Pontual`
  4. `Envio Próprio`
  5. `Prejuízo`
  6. `Anotação`
  7. `Entrada` *(novo)*
  8. `Transferência` *(novo)*
- **Regra específica para `Entrada` e `Transferência`**:
  - Não exibem Plataforma, Pedido nem Valor.
  - Exibem apenas **Data**, **Múltiplos SKUs + Quantidade** (com botão `+ Adicionar SKU` e autocomplete de produtos) e **Descrição**.
  - Ao salvar na planilha, o campo `sku` é gravado no formato `SKU - Qtd` (ex: `Band G - 10` ou `Band G - 10, Band M - 5`).

---

## 4. Contas a Pagar e Notificações
- **Regra**: Se a conta **já estiver marcada como paga**, **não enviar notificação** de vencimento/lembrete.

---

## 5. Precificação e Precificadoras de Kits
- **Canais principais** (`PricingView.jsx` + `pricingCalculators.js`):
  - **Shopee**: faixas de taxa % e taxa fixa conforme preço.
  - **Mercado Livre**: seletor **Clássico (12%)** / **Premium (16,5%)** + tabela oficial de frete por peso e faixa de preço (`getMLFreight`).
  - **Amazon**: taxa padrão **12,5%** + frete DBA por faixa de preço e peso (`getAmazonFreight`).
  - **Magalu**: cálculo próprio (`calculateMagalu`).
- **Precificadoras de Kits** (`ShopeeKitsModal.jsx`, `MercadoLivreKitsModal.jsx`, `AmazonKitsModal.jsx`):
  - Simulam **1 unid, 2 unid e 3 unid** com descontos editáveis (padrão 5% para 2un e 10% para 3un).
  - Comissão do vendedor fixa em **25% do Lucro Bruto**.
  - Em **Mercado Livre** e **Amazon**, o peso do kit é multiplicado automaticamente (`pesoUn * qtd`) para calcular o frete exato de cada linha.
  - Todas possuem botão de **copiar preço** em cada linha.
  - **Legenda de cores da Margem**:
    - `< 5%`: Vermelho (`#dc2626`)
    - `<= 9,99%`: Laranja (`#ea580c`)
    - `<= 11,99%`: Amarelo (`#d97706`)
    - `<= 19,99%`: Verde (`#16a34a`)
    - `>= 20%`: Azul (`#2563eb`)

---

## 6. Catálogo de Produtos (`ProductsCatalogView.jsx`)
- **Copiar ao passar o mouse**: Ao passar o mouse sobre qualquer célula de informação (`SKU`, `Produto`, `Custo`, `Larg`, `Comp`, `Altura`, `Peso` e os 4 preços de plataforma), aparece um botão discreto de copiar que fica verde com ✔ ao ser clicado.
- Os preços das 4 plataformas são editáveis inline e salvos localmente (`localStorage`), recalculando a margem automaticamente.

---

## 7. Identidade Visual / Ícones
- Logo oficial **Taresk**: ícone roxo arredondado com o "T" estilizado branco, aplicado no app, favicon do navegador, favoritos do Chrome e ícones PWA (`index.html`, `public/manifest.json`, `Header.jsx`, `LoginScreen.jsx`).
