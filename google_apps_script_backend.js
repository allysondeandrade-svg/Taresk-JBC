/**
 * ============================================================================
 * TARESK - BACKEND GOOGLE APPS SCRIPT (JBC ELETRO)
 * ============================================================================
 * Este script transforma sua Planilha do Google Sheets em uma API REST completa
 * para sincronizar Usuários, Produtos, Plataformas, Tarefas, Checklists e Precificações.
 * 
 * ESTRUTURA COM SUPORTE A ID FORMATADO (00001, 00002, ...):
 * - Tarefas / Tarefas_Finalizadas: [ID, Tipo, SKU, AtribuidoPara, AtribuidoPor, CriadoPor, Prazo, Status, Marketplaces_JSON, Checklist_JSON, Observacoes, AtualizadoEm]
 * - Produtos: [ID, SKU, Produto, Foto, Custo, Largura, Comprimento, Altura, Peso]
 * - Plataformas: [ID, Nome, Cor]
 * - Usuários: [ID, Nome, Email, Senha, Plataformas_JSON]
 * 
 * NOTA DE COMPATIBILIDADE:
 * O script detecta automaticamente se a coluna ID está presente nas abas existentes.
 * Se a coluna ID existir, usa o ID sequencial de 5 dígitos (00001, 00002...).
 * Se não existir, funciona normalmente por SKU/Nome sem quebrar dados existentes!
 * 
 * INSTRUÇÕES RÁPIDAS DE INSTALAÇÃO:
 * 1. Abra sua planilha no Google Sheets.
 * 2. Clique em: "Extensões" > "Apps Script".
 * 3. Substitua o conteúdo pelo código abaixo.
 * 4. Execute a função "setupSheets" uma vez para atualizar os cabeçalhos.
 * 5. Clique em: "Implantar" > "Gerenciar implantações" > Editar (lápis) > Versão: "Nova versão" > "Implantar".
 * ============================================================================
 */

// Nomes das abas da planilha
const SHEETS = {
  USERS: 'Usuarios',
  PRODUCTS: 'Produtos',
  PLATFORMS: 'Plataformas',
  TASKS: 'Tarefas',
  COMPLETED_TASKS: 'Tarefas_Finalizadas',
  PRICING: 'Precificadora',
  CHECKLIST_TEMPLATES: 'Modelos_Checklist',
  ANNOTATIONS: 'Anotação',
  DISPUTES: 'Disputas',
  BILLS: 'Contas',
  FULL_PLANNING: 'Full',
  PACKAGING: 'Embalagens'
};

/**
 * Cria o menu Taresk na planilha ao abrir
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🚀 Taresk')
    .addItem('⚡ Atualizar Colunas e Estrutura', 'setupSheets')
    .addItem('🔑 Gerar IDs Únicos em Todas as Abas (Anti-Colisão)', 'regenerateAllUniqueIds')
    .addToUi();
}

/**
 * Atribui IDs numéricos aleatórios únicos para todas as linhas de todas as abas
 * eliminando de forma definitiva IDs sequenciais como 1, 2, 3... e duplicatas
 */
function regenerateAllUniqueIds() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetsToProcess = [
    SHEETS.PRODUCTS,
    SHEETS.TASKS,
    SHEETS.COMPLETED_TASKS,
    SHEETS.BILLS,
    SHEETS.DISPUTES,
    SHEETS.ANNOTATIONS,
    SHEETS.FULL_PLANNING,
    SHEETS.CHECKLIST_TEMPLATES,
    SHEETS.PLATFORMS,
    SHEETS.USERS
  ];

  let totalUpdated = 0;
  const existingIds = new Set();

  sheetsToProcess.forEach(sheetName => {
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return;

    const values = sheet.getDataRange().getValues();
    if (values.length <= 1) return;

    const headers = values[0].map(h => String(h || '').toLowerCase().trim());
    const idxId = headers.indexOf('id');
    if (idxId === -1) return;

    for (let i = 1; i < values.length; i++) {
      const currentId = String(values[i][idxId] || '').trim();
      // Se não tem ID, ou é sequencial pequeno (1, 2, 0001, etc), ou já apareceu antes duplicado
      const isShortSequential = /^\d{1,5}$/.test(currentId);
      const isDuplicate = existingIds.has(currentId);
      const needsNewId = !currentId || isShortSequential || isDuplicate;

      if (needsNewId) {
        let newId = '';
        do {
          const rand = Math.floor(1000 + Math.random() * 9000);
          newId = String(Date.now()).slice(-6) + String(rand);
        } while (existingIds.has(newId));

        existingIds.add(newId);
        sheet.getRange(i + 1, idxId + 1).setValue(newId);
        totalUpdated++;
      } else {
        existingIds.add(currentId);
      }
    }
  });

  SpreadsheetApp.getUi().alert('Sucesso! Foram gerados ' + totalUpdated + ' novos IDs aleatórios únicos e anti-colisão.');
}

/**
 * Função para inicializar ou atualizar a estrutura das abas da planilha com coluna ID
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Aba Usuários: [ID, Nome, Email, Senha, Plataformas_JSON]
  let userSheet = ss.getSheetByName(SHEETS.USERS);
  if (!userSheet) {
    userSheet = ss.insertSheet(SHEETS.USERS);
    userSheet.appendRow(['ID', 'Nome', 'Email', 'Senha', 'Plataformas_JSON']);
    userSheet.appendRow(['00001', 'JBC Eletro', 'eletrojbc@gmail.com', 'Jbc29378125@', JSON.stringify([
      { id: 'plat_shopee_1', name: 'Shopee Principal', color: '#f97316' },
      { id: 'plat_shopee_2', name: 'Shopee Loja 2', color: '#ea580c' },
      { id: 'plat_ml_1', name: 'Mercado L', color: '#facc15' },
      { id: 'plat_amazon_1', name: 'Amazon', color: '#334155' },
      { id: 'plat_magalu_1', name: 'Magalu', color: '#38bdf8' }
    ])]);
    userSheet.appendRow(['00002', 'Mariana Souza', 'mariana@jbceletro.com', '123', JSON.stringify([
      { id: 'plat_shopee_1', name: 'Shopee Oficial', color: '#f97316' },
      { id: 'plat_shopee_2', name: 'Shopee Secundária', color: '#ea580c' },
      { id: 'plat_ml_1', name: 'Mercado L', color: '#facc15' },
      { id: 'plat_amazon_1', name: 'Amazon', color: '#334155' },
      { id: 'plat_magalu_1', name: 'Magalu', color: '#38bdf8' }
    ])]);
    userSheet.appendRow(['00003', 'Carlos Oliveira', 'carlos@jbceletro.com', '123', JSON.stringify([
      { id: 'plat_shopee_1', name: 'Shopee', color: '#f97316' },
      { id: 'plat_ml_1', name: 'Mercado L', color: '#facc15' },
      { id: 'plat_amazon_1', name: 'Amazon', color: '#334155' }
    ])]);
    styleHeader(userSheet);
  } else {
    ensureIdColumn(userSheet, 'ID');
  }

  // 2. Aba Produtos: [ID, SKU, Produto, Foto, Custo, Largura, Comprimento, Altura, Peso, PrecosMarketplaces_JSON]
  let prodSheet = ss.getSheetByName(SHEETS.PRODUCTS);
  if (!prodSheet) {
    prodSheet = ss.insertSheet(SHEETS.PRODUCTS);
    prodSheet.appendRow(['ID', 'SKU', 'Produto', 'Foto', 'Custo', 'Largura', 'Comprimento', 'Altura', 'Peso', 'PrecosMarketplaces_JSON']);
    prodSheet.appendRow(['00001', 'FOG-02-BOC', 'Fogão 2 Bocas Alta Pressão Inox', '', 145.00, 32, 54, 18, 4.80, '{}']);
    prodSheet.appendRow(['00002', 'PAN-ELE-05L', 'Panela Elétrica Multifunção 5L Inox', '', 120.00, 30, 30, 35, 3.50, '{}']);
    prodSheet.appendRow(['00003', 'VENT-COL-40', 'Ventilador Coluna 40cm Turbo Silencioso', '', 89.90, 45, 45, 130, 5.20, '{}']);
    prodSheet.appendRow(['00004', 'FRIT-AIR-4L', 'Fritadeira Air Fryer 4L Digital Preto', '', 185.00, 33, 33, 38, 4.60, '{}']);
    styleHeader(prodSheet);
  } else {
    ensureIdColumn(prodSheet, 'ID');
    ensureProductHeaders(prodSheet);
  }

  // 3. Aba Plataformas: [ID, Nome, Cor]
  let platSheet = ss.getSheetByName(SHEETS.PLATFORMS);
  if (!platSheet) {
    platSheet = ss.insertSheet(SHEETS.PLATFORMS);
    platSheet.appendRow(['ID', 'Nome', 'Cor']);
    platSheet.appendRow(['00001', 'Shopee', '#f97316']);
    platSheet.appendRow(['00002', 'Mercado Livre', '#facc15']);
    platSheet.appendRow(['00003', 'Amazon', '#334155']);
    platSheet.appendRow(['00004', 'Magalu', '#38bdf8']);
    platSheet.appendRow(['00005', 'Shein', '#000000']);
    platSheet.appendRow(['00006', 'TikTok Shop', '#ff004f']);
    styleHeader(platSheet);
  } else {
    ensureIdColumn(platSheet, 'ID');
  }

  // 4. Aba Tarefas (Unificada): [ID, Marcador, Descrição, Usuário, Data Prevista, Data Concluída, Status, Pontuação, Marketplaces_JSON, Checklist_JSON, Observacoes, AtualizadoEm]
  let taskSheet = ss.getSheetByName(SHEETS.TASKS);
  if (!taskSheet) {
    taskSheet = ss.insertSheet(SHEETS.TASKS);
    taskSheet.appendRow([
      'ID',
      'Marcador',
      'Descrição',
      'Usuário',
      'Data Prevista',
      'Data Concluída',
      'Status',
      'Pontuação',
      'Marketplaces_JSON',
      'Checklist_JSON',
      'Observacoes',
      'AtualizadoEm'
    ]);
    styleHeader(taskSheet);
  } else {
    ensureIdColumn(taskSheet, 'ID');
    fixUnifiedTaskSheetHeaders(taskSheet);
  }

  // 5. Configurações da Precificadora (Margens e Taxas)
  let pricingSheet = ss.getSheetByName(SHEETS.PRICING);
  if (!pricingSheet) {
    pricingSheet = ss.insertSheet(SHEETS.PRICING);
    pricingSheet.appendRow(['Plataforma', 'Taxa_Porcentagem', 'Taxa_Fixa', 'Frete_Padrao']);
    pricingSheet.appendRow(['Shopee', 20.0, 4.00, 0.00]);
    pricingSheet.appendRow(['Mercado Livre', 16.5, 6.50, 22.90]);
    pricingSheet.appendRow(['Amazon', 12.5, 0.00, 19.50]);
    pricingSheet.appendRow(['Magalu', 18.0, 3.00, 21.00]);
    styleHeader(pricingSheet);
  }

  // 7. Aba Modelos de Checklist: [ID, Nome, Itens_JSON, AtualizadoEm]
  let tmplSheet = ss.getSheetByName(SHEETS.CHECKLIST_TEMPLATES);
  if (!tmplSheet) {
    tmplSheet = ss.insertSheet(SHEETS.CHECKLIST_TEMPLATES);
    tmplSheet.appendRow(['ID', 'Nome', 'Itens_JSON', 'AtualizadoEm']);
    tmplSheet.appendRow([
      '00001',
      'Padrão Anúncio Completo',
      JSON.stringify([
        'Foto de Capa Ambientada 1 IA Pura',
        'Foto de Capa Ambientada 2 IA Realista',
        'Descrição 1',
        'Foto Ambientada outro Contexto',
        'Sem Fundo Crua',
        'Medidas'
      ]),
      new Date().toISOString()
    ]);
    styleHeader(tmplSheet);
  } else {
    ensureIdColumn(tmplSheet, 'ID');
  }

  // 8. Aba Anotação: [ID, Data, Tipo, Plataforma, Pedido, Valor, Observação, Usuário]
  let noteSheet = ss.getSheetByName(SHEETS.ANNOTATIONS) || ss.getSheetByName('Anotacao') || ss.getSheetByName('Anotações');
  if (!noteSheet) {
    noteSheet = ss.insertSheet(SHEETS.ANNOTATIONS);
    noteSheet.appendRow(['ID', 'Data', 'Tipo', 'Plataforma', 'Pedido', 'Valor', 'Observação', 'Usuário']);
    styleHeader(noteSheet);
  } else {
    realignAndFixAnnotationRows(noteSheet);
  }

  // 9. Aba Disputas: [ID, Plataforma, Data, Produto, Pedido, Descrição, Observação, Devolução, Situação]
  let disputeSheet = ss.getSheetByName(SHEETS.DISPUTES) || ss.getSheetByName('Disputa');
  if (!disputeSheet) {
    disputeSheet = ss.insertSheet(SHEETS.DISPUTES);
    disputeSheet.appendRow(['ID', 'Plataforma', 'Data', 'Produto', 'Pedido', 'Descrição', 'Observação', 'Devolução', 'Situação']);
    styleHeader(disputeSheet);
  } else {
    ensureIdColumn(disputeSheet, 'ID');
  }

  // 10. Aba Contas (Contas a Pagar): [ID, Dia, Mês, Ano, Descrição, Valor, Status, Categoria]
  let billSheet = ss.getSheetByName(SHEETS.BILLS) || ss.getSheetByName('Contas a Pagar');
  if (!billSheet) {
    billSheet = ss.insertSheet(SHEETS.BILLS);
    billSheet.appendRow(['ID', 'Dia', 'Mês', 'Ano', 'Descrição', 'Valor', 'Status', 'Categoria']);
    styleHeader(billSheet);
  } else {
    ensureIdColumn(billSheet, 'ID');
    // Garante que a coluna H tenha o cabeçalho 'Categoria'
    const values = billSheet.getDataRange().getValues();
    if (values.length > 0) {
      const headers = values[0].map(h => String(h).toLowerCase().trim());
      if (headers.indexOf('categoria') === -1 && headers.indexOf('tipo') !== -1) {
        const colIdx = headers.indexOf('tipo') + 1;
        billSheet.getRange(1, colIdx).setValue('Categoria');
      } else if (headers.indexOf('categoria') === -1) {
        billSheet.getRange(1, 8).setValue('Categoria');
      }
    }
  }

  // 11. Aba Full (Planejamento Full): [ID, Data, Plataforma, TotalItens, Itens_JSON, CriadoEm, Status]
  let fullSheet = ss.getSheetByName(SHEETS.FULL_PLANNING) || ss.getSheetByName('Planejamento Full') || ss.getSheetByName('Planejamento_Full');
  if (!fullSheet) {
    fullSheet = ss.insertSheet(SHEETS.FULL_PLANNING);
    fullSheet.appendRow(['ID', 'Data', 'Plataforma', 'TotalItens', 'Itens_JSON', 'CriadoEm', 'Status']);
    styleHeader(fullSheet);
  } else {
    ensureIdColumn(fullSheet, 'ID');
    // Garante que a coluna Status exista
    const lastCol = Math.max(fullSheet.getLastColumn(), 1);
    const headers = fullSheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').toLowerCase().trim());
    if (headers.indexOf('status') === -1) {
      fullSheet.getRange(1, lastCol + 1).setValue('Status');
    }
  }

  Logger.log('Todas as abas do Taresk foram configuradas e corrigidas com sucesso!');
}

/**
 * Corrige, realinha e padroniza as colunas e dados existentes da aba Anotação.
 */
function realignAndFixAnnotationRows(sheet) {
  if (!sheet) return;
  const standardHeaders = ['ID', 'Data', 'Marcador', 'Plataforma', 'SKU', 'Pedido', 'Descrição', 'Valor'];
  const lastRow = sheet.getLastRow();
  const lastCol = Math.max(sheet.getLastColumn(), 1);

  if (lastRow <= 1) {
    sheet.getRange(1, 1, 1, standardHeaders.length).setValues([standardHeaders]);
    styleHeader(sheet);
    return;
  }

  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const rawHeaders = values[0].map(h => String(h || '').trim().toLowerCase());
  const dataRows = values.slice(1);

  const idxId = rawHeaders.indexOf('id');
  const idxData = rawHeaders.findIndex(h => h.includes('data'));
  const idxMarcador = rawHeaders.findIndex(h => h.includes('marcador') || h.includes('tipo'));
  const idxPlat = rawHeaders.findIndex(h => h.includes('plat'));
  const idxSku = rawHeaders.findIndex(h => h.includes('sku') || h.includes('prod'));
  const idxPedido = rawHeaders.findIndex(h => h.includes('ped'));
  const idxDescricao = rawHeaders.findIndex(h => h.includes('desc') || h.includes('obs'));
  const idxValor = rawHeaders.findIndex(h => h.includes('val') || h.includes('preco') || h.includes('preço'));

  const cleanedRows = dataRows.map((r, i) => {
    let rawId = (idxId !== -1 && r[idxId]) ? String(r[idxId]).trim() : '';
    let formattedId = rawId || String(Math.floor(1000 + Math.random() * 9000));

    let rawDate = idxData !== -1 ? r[idxData] : '';
    let dateStr = '';
    if (rawDate instanceof Date) {
      const dd = String(rawDate.getDate()).padStart(2, '0');
      const mm = String(rawDate.getMonth() + 1).padStart(2, '0');
      dateStr = `${dd}/${mm}`;
    } else {
      dateStr = String(rawDate || '').trim();
      if (dateStr.includes('/') && dateStr.length > 5) {
        const parts = dateStr.split(' ')[0].split('/');
        if (parts.length >= 2) dateStr = parts[0].padStart(2, '0') + '/' + parts[1].padStart(2, '0');
      }
    }
    if (!dateStr) dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'America/Sao_Paulo', 'dd/MM');

    let rawMarcador = idxMarcador !== -1 ? String(r[idxMarcador] || '').trim() : '';
    let rawPlat = idxPlat !== -1 ? String(r[idxPlat] || '').trim() : '';
    let rawSku = idxSku !== -1 ? String(r[idxSku] || '').trim() : '';
    let rawPedido = idxPedido !== -1 ? String(r[idxPedido] || '').trim() : '';
    let rawDescricao = idxDescricao !== -1 ? String(r[idxDescricao] || '').trim() : '';
    let rawValor = idxValor !== -1 ? String(r[idxValor] || '').trim() : '';

    let marcador = rawMarcador;
    const mLower = marcador.toLowerCase();
    if (mLower.includes('envio') || mLower.includes('proprio') || mLower.includes('próprio') || mLower.includes('direta')) {
      marcador = 'Envio Próprio';
    } else if (mLower.includes('local')) {
      marcador = 'Entrega Local';
    } else if (mLower.includes('retirada') || mLower.includes('fabrica') || mLower.includes('fábrica')) {
      marcador = 'Retirada Fábrica';
    } else if (mLower.includes('pontual') || mLower.includes('manual')) {
      marcador = 'Gasto Pontual';
    } else if (mLower.includes('preju')) {
      marcador = 'Prejuízo';
    } else if (!marcador || mLower.includes('anota')) {
      marcador = 'Anotação';
    }

    let platform = rawPlat;
    if (!platform || platform.toLowerCase() === 'nenhuma' || platform.trim() === '-' || platform.toLowerCase() === 'nenhum') {
      platform = '-';
    }

    let value = rawValor;
    if (value && !value.startsWith('R$')) {
      const num = parseFloat(value.replace(/[^0-9,-.]/g, '').replace(',', '.'));
      if (!isNaN(num)) {
        value = 'R$ ' + num.toFixed(2).replace('.', ',');
      }
    }

    return [formattedId, dateStr, marcador, platform, rawSku, rawPedido, rawDescricao, value];
  });

  sheet.clear();
  sheet.getRange(1, 1, 1, standardHeaders.length).setValues([standardHeaders]);
  if (cleanedRows.length > 0) {
    sheet.getRange(2, 1, cleanedRows.length, standardHeaders.length).setValues(cleanedRows);
  }
  styleHeader(sheet);
}

function fixAnnotationSheetHeaders(sheet) {
  realignAndFixAnnotationRows(sheet);
}

function fixUnifiedTaskSheetHeaders(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());

  const expected = [
    'ID',
    'Marcador',
    'Descrição',
    'Usuário',
    'Data Prevista',
    'Data Concluída',
    'Status',
    'Pontuação',
    'Marketplaces_JSON',
    'Checklist_JSON',
    'Observacoes',
    'AtualizadoEm'
  ];

  for (let c = 0; c < expected.length; c++) {
    sheet.getRange(1, c + 1).setValue(expected[c]);
  }

  // Sanitização automática de linhas existentes na planilha caso datas tenham sido escritas na coluna Usuário
  try {
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      const colUsuarioRange = sheet.getRange(2, 4, lastRow - 1, 1);
      colUsuarioRange.setNumberFormat('@');
      const colUsuarioValues = colUsuarioRange.getValues();
      let changed = false;
      for (let i = 0; i < colUsuarioValues.length; i++) {
        if (isDateLikeString(colUsuarioValues[i][0])) {
          colUsuarioValues[i][0] = 'Allyson';
          changed = true;
        }
      }
      if (changed) {
        colUsuarioRange.setValues(colUsuarioValues);
      }
    }
  } catch (err) { }

  styleHeader(sheet);
}

/**
 * Detecta se um valor é um objeto Date ou uma string que representa data/horário
 * (ex: 'Mon Nov 30 2026 00:00:00 GMT-0300', '30/11', '2026-11-30')
 */
function isDateLikeString(val) {
  if (!val) return false;
  if (val instanceof Date) return true;
  const s = String(val).trim().toLowerCase();
  if (!s) return false;
  if (/^(mon|tue|wed|thu|fri|sat|sun)\b/.test(s)) return true;
  if (s.indexOf('gmt') !== -1 || s.indexOf('utc') !== -1 || s.indexOf('00:00:00') !== -1 || s.indexOf('horário padrão') !== -1 || s.indexOf('horario padrao') !== -1) return true;
  if (/^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(s)) return true;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return true;
  if (/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/.test(s) && /\b20\d{2}\b/.test(s)) return true;
  return false;
}

/**
 * Resolve com segurança o nome humano de um usuário a partir de ID, nome ou email,
 * rejeitando qualquer valor em formato de data ou placeholder genérico.
 */
function resolveValidTaskUserName(rawVal, usersList) {
  if (!rawVal || isDateLikeString(rawVal)) return '';
  const s = String(rawVal).trim();
  const lower = s.toLowerCase();
  if (!s || lower === 'colaborador' || lower === 'desconhecido' || lower === 'não atribuído' || lower === 'nao atribuido') {
    return '';
  }

  const list = Array.isArray(usersList) ? usersList : [];
  for (let i = 0; i < list.length; i++) {
    const u = list[i];
    if (!u) continue;
    const uId = String(u.id || '').trim().toLowerCase();
    const uName = String(u.name || '').trim().toLowerCase();
    const uEmail = String(u.email || '').trim().toLowerCase();
    if ((uId && uId === lower) || (uName && uName === lower) || (uEmail && uEmail === lower)) {
      return String(u.name || s).trim();
    }
  }

  if (lower === 'user_master' || lower.indexOf('master') !== -1) {
    for (let j = 0; j < list.length; j++) {
      if (list[j] && (list[j].role === 'premium_admin' || String(list[j].name || '').toLowerCase().indexOf('allyson') !== -1)) {
        return String(list[j].name).trim();
      }
    }
    return 'Allyson';
  }

  if (lower.indexOf('user_') === 0) {
    const clean = s.replace(/^user_/i, '').replace(/_40.*$/i, '').replace(/@.*$/, '').replace(/_+/g, ' ').trim();
    if (clean && !isDateLikeString(clean)) {
      for (let k = 0; k < list.length; k++) {
        const uNameK = String((list[k] && list[k].name) || '').trim();
        if (uNameK && (uNameK.toLowerCase().indexOf(clean.toLowerCase()) !== -1 || clean.toLowerCase().indexOf(uNameK.toLowerCase()) !== -1)) {
          return uNameK;
        }
      }
      return clean.split(' ').map(function(w) { return w ? (w.charAt(0).toUpperCase() + w.slice(1)) : ''; }).join(' ');
    }
    return '';
  }

  return s;
}

function fixCompletedTaskSheetHeaders(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
  
  const expected = [
    'ID',
    'Marcador',
    'Descrição',
    'Usuário',
    'Data Prevista',
    'Data Concluída',
    'Pontuação'
  ];

  for (let c = 0; c < expected.length; c++) {
    sheet.getRange(1, c + 1).setValue(expected[c]);
  }

  styleHeader(sheet);
}

function fixTaskSheetHeaders(sheet, dateHeaderName) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());

  if (headers.length >= 2) {
    const col2 = headers[1].toLowerCase();
    if (col2 === 'x' || col2 === '' || col2 === 'tipo' || col2 === 'type') {
      sheet.getRange(1, 2).setValue('Tipo');
    }
  }

  const expected = [
    'ID', 'Tipo', 'SKU', 'AtribuidoPara', 'AtribuidoPor', 'CriadoPor',
    'Prazo', 'Status', 'Marketplaces_JSON', 'Checklist_JSON', 'Observacoes', dateHeaderName || 'AtualizadoEm'
  ];
  if (sheet.getName() === SHEETS.COMPLETED_TASKS) {
    expected.push('DataConcluida');
  }

  for (let c = 0; c < expected.length; c++) {
    const currentVal = headers[c] ? headers[c].toLowerCase() : '';
    if (!headers[c] || currentVal === 'x') {
      sheet.getRange(1, c + 1).setValue(expected[c]);
    }
  }

  styleHeader(sheet);
}

function ensureProductHeaders(sheet) {
  let lastCol = Math.max(sheet.getLastColumn(), 1);
  let headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').toLowerCase().trim());

  const hasProduto = headers.some(h => h === 'produto' || h === 'titulo' || h === 'título' || h === 'nome' || h === 'descricao' || h === 'descrição');
  if (!hasProduto) {
    const idxSku = headers.indexOf('sku');
    const insertIndex = idxSku !== -1 ? (idxSku + 2) : 2;
    sheet.insertColumnAfter(insertIndex - 1);
    sheet.getRange(1, insertIndex).setValue('Produto');
    lastCol = Math.max(sheet.getLastColumn(), 1);
    headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').toLowerCase().trim());
  }

  const hasFoto = headers.some(h => h.includes('foto') || h.includes('imagem') || h.includes('img') || h.includes('url'));
  if (!hasFoto) {
    const idxProd = headers.findIndex(h => h === 'produto' || h === 'titulo' || h === 'título' || h === 'nome');
    const idxSku = headers.indexOf('sku');
    const insertIndex = idxProd !== -1 ? (idxProd + 2) : (idxSku !== -1 ? (idxSku + 2) : 3);
    sheet.insertColumnAfter(insertIndex - 1);
    sheet.getRange(1, insertIndex).setValue('Foto');
    lastCol = Math.max(sheet.getLastColumn(), 1);
    headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').toLowerCase().trim());
  }

  // Garante a coluna PrecosMarketplaces_JSON na aba Produtos para salvar os preços de Shopee, ML, Magalu, Amazon etc.
  const hasChannelPrices = headers.some(h => h.includes('precos') || h.includes('channelprices') || h.includes('marketplaces_precos'));
  if (!hasChannelPrices) {
    sheet.getRange(1, lastCol + 1).setValue('PrecosMarketplaces_JSON');
  }

  styleHeader(sheet);
}

function ensureIdColumn(sheet, headerName) {
  const values = sheet.getDataRange().getValues();
  if (values.length === 0) return;

  const firstHeader = String(values[0][0] || '').toLowerCase().trim();
  if (firstHeader === 'id') {
    for (let i = 1; i < values.length; i++) {
      if (!values[i][0]) {
        sheet.getRange(i + 1, 1).setValue(formatToFiveDigits(i));
      }
    }
    return;
  }

  sheet.insertColumnBefore(1);
  sheet.getRange(1, 1).setValue(headerName || 'ID');
  for (let i = 1; i < values.length; i++) {
    sheet.getRange(i + 1, 1).setValue(formatToFiveDigits(i));
  }
  styleHeader(sheet);
}

function styleHeader(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headerRange = sheet.getRange(1, 1, 1, lastCol);
  headerRange.setBackground('#5925dc');
  headerRange.setFontColor('#ffffff');
  headerRange.setFontWeight('bold');
  sheet.setFrozenRows(1);
}

function formatToFourDigits(num) {
  if (typeof num === 'string' && /^\d{4,}$/.test(num)) return num;
  const parsed = parseInt(String(num || '').replace(/\D/g, ''), 10);
  if (isNaN(parsed) || parsed < 0) return getNextFormattedId();
  return String(parsed);
}

function formatToFiveDigits(num) {
  if (typeof num === 'string' && /^\d{5,}$/.test(num)) return num;
  const parsed = parseInt(num, 10);
  if (isNaN(parsed) || parsed < 0) return getNextFormattedId();
  return String(parsed);
}

function getNextFormattedId(sheetNames) {
  // Gera um ID numérico aleatório único baseado no timestamp atual e um número aleatório de 4 dígitos
  // garantindo unicidade absoluta sem risco de colisão entre tarefas simples, produtos ou recorrentes
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return String(Date.now()).slice(-6) + String(randomSuffix);
}

/**
 * Endpoint GET: Permite ler todas as coleções de dados
 */
function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'getAllData';
    let responseData = {};

    if (action === 'getAllData') {
      responseData = {
        users: getUsersDataAsJson(),
        products: getProductsDataAsJson(),
        platforms: getPlatformsDataAsJson(),
        tasks: getTasksDataAsJson(SHEETS.TASKS),
        completedTasks: getTasksDataAsJson(SHEETS.COMPLETED_TASKS),
        pricing: getSheetDataAsJson(SHEETS.PRICING),
        checklistTemplates: getChecklistTemplatesDataAsJson(),
        disputes: getDisputesDataAsJson(),
        annotations: getAnnotationsDataAsJson(),
        bills: getBillsDataAsJson(),
        fullPlannings: getFullPlanningsDataAsJson()
      };
    } else if (action === 'getFullPlannings') {
      responseData = getFullPlanningsDataAsJson();
    } else if (action === 'getBills') {
      responseData = getBillsDataAsJson();
    } else if (action === 'getAnnotations') {
      responseData = getAnnotationsDataAsJson();
    } else if (action === 'getDisputes') {
      responseData = getDisputesDataAsJson();
    } else if (action === 'getTasks') {
      responseData = getTasksDataAsJson(SHEETS.TASKS);
    } else if (action === 'getCompletedTasks') {
      responseData = getTasksDataAsJson(SHEETS.COMPLETED_TASKS);
    } else if (action === 'getProducts') {
      responseData = getProductsDataAsJson();
    } else if (action === 'getPackagingTypes') {
      responseData = getPackagingTypesDataAsJson();
    } else if (action === 'getPlatforms') {
      responseData = getPlatformsDataAsJson();
    } else if (action === 'getUsers') {
      responseData = getUsersDataAsJson();
    } else if (action === 'getChecklistTemplates') {
      responseData = getChecklistTemplatesDataAsJson();
    } else if (action === 'getFinancialData') {
      const monthSheet = (e && e.parameter && e.parameter.monthSheet) ? e.parameter.monthSheet : 'Nov 26';
      responseData = getFinancialDataFromMonth(monthSheet);
    } else if (action === 'getFinancialSheets') {
      responseData = getAvailableFinancialSheets();
    } else {
      responseData = { error: 'Ação não reconhecida: ' + action };
    }

    return createJsonResponse({ status: 'success', data: responseData });
  } catch (err) {
    return createJsonResponse({ status: 'error', message: err.toString() });
  }
}

/**
 * Endpoint POST: Permite Criar, Atualizar ou Excluir dados pelo App
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  let lockAcquired = false;
  try {
    // Evita concorrência entre requisições simultâneas (ex: marcar checkbox + finalizar tarefa)
    lockAcquired = lock.tryLock(15000);
    const payload = JSON.parse(e.postData.contents);
    const action = payload.action;
    const data = payload.data;

    let result = {};

    switch (action) {
      case 'syncAllData':
        if (data.tasks) saveTasksBatch(data.tasks);
        if (data.products) saveProductsBatch(data.products);
        if (data.users) saveUsersBatch(data.users);
        if (data.platforms) savePlatformsBatch(data.platforms);
        result = { message: 'Todos os dados foram sincronizados com sucesso!' };
        break;

      case 'saveTask':
        result = upsertTask(data);
        break;

      case 'deleteTask':
        result = deleteTaskRecord(SHEETS.TASKS, data);
        break;

      case 'saveProduct':
        result = upsertProduct(data);
        break;

      case 'deleteProduct':
        result = deleteProductRecord(data);
        break;

      case 'uploadProductImage':
        result = uploadProductImageToDrive(data);
        break;

      case 'savePackagingType':
        result = upsertPackagingType(data);
        break;

      case 'deletePackagingType':
        result = deletePackagingTypeRecord(data);
        break;

      case 'savePlatform':
      case 'updatePlatform':
        result = upsertPlatform(data);
        break;

      case 'deletePlatform':
        result = deletePlatformRecord(data);
        break;

      case 'saveUser':
      case 'updateUser':
        result = upsertUser(data);
        break;

      case 'deleteUser':
        result = deleteUserRecord(data);
        break;

      case 'finishTask':
        result = moveTaskToCompleted(data);
        break;

      case 'unfinishTask':
        result = moveTaskToActive(data);
        break;

      case 'saveCompletedTask':
        result = upsertCompletedTask(data);
        break;

      case 'deleteCompletedTask':
        result = deleteTaskRecord(SHEETS.TASKS, data);
        if (!result || !result.deleted) {
          result = deleteTaskRecord(SHEETS.COMPLETED_TASKS, data);
        }
        break;

      case 'saveChecklistTemplate':
        result = upsertChecklistTemplate(data);
        break;

      case 'deleteChecklistTemplate':
        result = deleteChecklistTemplateRecord(data);
        break;

      case 'saveAnnotation':
        result = saveAnnotationRecord(data);
        break;

      case 'deleteAnnotation':
        result = deleteAnnotationRecord(data);
        break;

      case 'saveDispute':
        result = upsertDisputeRecord(data);
        break;

      case 'deleteDispute':
        result = deleteDisputeRecord(data);
        break;

      case 'saveBill':
        result = upsertBillRecord(data);
        break;

      case 'deleteBill':
        result = deleteBillRecord(data);
        break;

      case 'saveFullPlanning':
        result = upsertFullPlanningRecord(data);
        break;

      case 'deleteFullPlanning':
        result = deleteFullPlanningRecord(data);
        break;

      case 'getFinancialData':
        result = getFinancialDataFromMonth(data && data.monthSheet ? data.monthSheet : 'Nov 26');
        break;

      case 'getFinancialSheets':
        result = getAvailableFinancialSheets();
        break;

      default:
        result = { error: 'Ação POST não reconhecida: ' + action };
    }

    return createJsonResponse({ status: 'success', result: result });
  } catch (err) {
    return createJsonResponse({ status: 'error', message: err.toString() });
  } finally {
    if (lockAcquired) {
      try { lock.releaseLock(); } catch (eLock) { }
    }
  }
}

function parseBrazilianNumber(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val) return 0;
  var str = String(val).replace(/[^0-9,-.]/g, '').trim();
  if (!str) return 0;

  if (str.indexOf('.') !== -1 && str.indexOf(',') !== -1) {
    str = str.replace(/\./g, '').replace(',', '.');
  } else if (str.indexOf(',') !== -1) {
    str = str.replace(',', '.');
  }
  var parsed = parseFloat(str);
  return isNaN(parsed) ? 0 : parsed;
}

function formatDueDateToDdMm(val) {
  if (!val) return '';
  if (val instanceof Date) {
    try {
      var tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'America/Sao_Paulo';
      return Utilities.formatDate(val, tz, 'dd/MM');
    } catch (eTz) {
      var day = String(val.getDate()).padStart(2, '0');
      var month = String(val.getMonth() + 1).padStart(2, '0');
      return day + '/' + month;
    }
  }
  var str = String(val).trim();
  if (!str) return '';
  if (/^\d{1,2}\/\d{1,2}$/.test(str)) {
    var parts = str.split('/');
    return parts[0].padStart(2, '0') + '/' + parts[1].padStart(2, '0');
  }
  var d = new Date(str);
  if (!isNaN(d.getTime())) {
    try {
      var tz2 = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone() || 'America/Sao_Paulo';
      return Utilities.formatDate(d, tz2, 'dd/MM');
    } catch (eTz2) {
      var day2 = String(d.getDate()).padStart(2, '0');
      var month2 = String(d.getMonth() + 1).padStart(2, '0');
      return day2 + '/' + month2;
    }
  }
  return str;
}

function getSheetDataAsJson(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0];
  const rows = values.slice(1);

  return rows.map(row => {
    let item = {};
    headers.forEach((header, index) => {
      let key = String(header).toLowerCase();
      if (key === 'custo' || key === 'largura' || key === 'comprimento' || key === 'altura' || key === 'peso') {
        item[key] = parseBrazilianNumber(row[index]);
      } else {
        item[key] = row[index];
      }
    });
    return item;
  });
}

function getUsersDataAsJson() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEETS.USERS);
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const rows = values.slice(1);

  const idxId = headers.indexOf('id');
  const idxNome = headers.findIndex(h => h === 'nome' || h.includes('usuario'));
  const idxEmail = headers.findIndex(h => h.includes('email') || h.includes('e-mail') || h.includes('login'));
  const idxSenha = headers.findIndex(h => h.includes('senha') || h.includes('password'));
  const idxCargo = headers.indexOf('cargo');
  const idxAvatar = headers.indexOf('avatar');
  const idxBadge = headers.indexOf('badge');
  const idxPlat = headers.findIndex(h => h.includes('plataforma'));

  return rows.map((r, index) => {
    const rawId = idxId !== -1 && r[idxId] ? String(r[idxId]).trim() : '';
    const email = idxEmail !== -1 ? String(r[idxEmail] || '').trim() : String(r[1] || '').trim();
    const name = idxNome !== -1 ? String(r[idxNome] || '').trim() : String(r[0] || '').trim();
    const password = idxSenha !== -1 ? String(r[idxSenha] || '') : String(r[2] || '');

    let platforms = [];
    if (idxPlat !== -1 && r[idxPlat]) {
      try { platforms = JSON.parse(r[idxPlat]); } catch (e) { platforms = []; }
    }

    const isMaster = email.toLowerCase() === 'eletrojbc@gmail.com' || (idxCargo !== -1 && String(r[idxCargo]).includes('admin')) || index === 0;
    const role = isMaster ? 'premium_admin' : (idxCargo !== -1 && r[idxCargo] ? String(r[idxCargo]) : 'operator');
    const avatar = (idxAvatar !== -1 && r[idxAvatar]) ? String(r[idxAvatar]) : ('👤');
    const badge = (idxBadge !== -1 && r[idxBadge]) ? String(r[idxBadge]) : (isMaster ? 'Admin' : 'Operador');
    const id = rawId || (isMaster ? 'user_master' : 'user_' + encodeURIComponent(email).replace(/[^a-zA-Z0-9_]/g, '_'));

    return {
      id: id,
      name: name,
      email: email,
      password: password,
      role: role,
      avatar: avatar,
      badge: badge,
      platforms: platforms
    };
  });
}

function getProductsDataAsJson() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEETS.PRODUCTS);
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const rows = values.slice(1);

  const idxId = headers.indexOf('id');
  const idxSku = headers.indexOf('sku');
  const idxFoto = headers.findIndex(h => h.includes('foto') || h.includes('imagem') || h.includes('img') || h.includes('url'));
  const idxTitulo = headers.findIndex(h => h === 'produto' || h.includes('produto') || h.includes('titulo') || h.includes('título') || h.includes('nome'));
  const idxCusto = headers.findIndex(h => h === 'custo' || h === 'preco' || h === 'preço');
  const idxPrecoFabrica = headers.findIndex(h => h.includes('fabrica') || h.includes('fábrica'));
  const idxEmbalagem = headers.findIndex(h => (h === 'embalagem' || h.includes('embalagem')) && !h.includes('tipo'));
  const idxTipoEmbalagem = headers.findIndex(h => h.includes('tipo embalagem') || h === 'tipo_embalagem');
  const idxCustoExtra = headers.findIndex(h => h.includes('custo extra') || h === 'custo_extra' || h === 'extra');
  const idxNcm = headers.indexOf('ncm');
  const idxCest = headers.indexOf('cest');

  // Medidas Embalado (padrão)
  const idxLargura = headers.findIndex(h => h === 'largura' || (h.includes('larg') && !h.includes('pronto')));
  const idxComp = headers.findIndex(h => (h === 'comprimento' || h.includes('comp')) && !h.includes('pronto'));
  const idxAltura = headers.findIndex(h => h === 'altura' || (h.includes('altura') && !h.includes('pronto')));
  const idxPeso = headers.findIndex(h => h === 'peso' || (h.includes('peso') && !h.includes('pronto')));

  // Medidas Pronto Uso
  const idxLarguraPronto = headers.findIndex(h => h.includes('larg') && h.includes('pronto'));
  const idxCompPronto = headers.findIndex(h => h.includes('comp') && h.includes('pronto'));
  const idxAlturaPronto = headers.findIndex(h => h.includes('alt') && h.includes('pronto'));
  const idxPesoPronto = headers.findIndex(h => h.includes('peso') && h.includes('pronto'));

  // Colunas individuais de preços dos Marketplaces
  const idxShopee = headers.findIndex(h => h === 'shopee' || h === 'preco shopee' || h === 'preço shopee');
  const idxML = headers.findIndex(h => h === 'mercado livre' || h === 'mercadolivre' || h === 'ml' || h === 'preco ml');
  const idxMagalu = headers.findIndex(h => h === 'magalu' || h === 'preco magalu' || h === 'preço magalu');
  const idxAmazon = headers.findIndex(h => h === 'amazon' || h === 'preco amazon' || h === 'preço amazon');
  const idxPdv = headers.findIndex(h => h === 'ponto de venda' || h === 'pdv' || h === 'preco pdv');
  const idxMlTipo = headers.findIndex(h => h === 'tipo ml' || h === 'ml tipo' || h === 'anuncio ml' || h === 'anúncio ml');
  const idxPrecos = headers.findIndex(h => h.includes('precos') || h.includes('channelprices') || h.includes('marketplaces_precos'));

  return rows.map((r, i) => {
    const rawId = idxId !== -1 && r[idxId] ? String(r[idxId]).trim() : '';
    const sku = idxSku !== -1 ? String(r[idxSku] || '').trim() : String(r[0] || '').trim();
    const titulo = idxTitulo !== -1 && r[idxTitulo] ? String(r[idxTitulo]).trim() : '';
    const rawFoto = idxFoto !== -1 && r[idxFoto] ? String(r[idxFoto]).trim() : '';

    const precoFabrica = idxPrecoFabrica !== -1 ? parseBrazilianNumber(r[idxPrecoFabrica]) : 0;
    const embalagem = idxEmbalagem !== -1 ? parseBrazilianNumber(r[idxEmbalagem]) : 0;

    // Exibe exatamente o valor da coluna Custo conforme está na planilha (sem sobrescrever com soma automática)
    const finalCost = idxCusto !== -1 ? parseBrazilianNumber(r[idxCusto]) : 0;

    let channelPrices = {};
    if (idxPrecos !== -1 && r[idxPrecos]) {
      try {
        if (typeof r[idxPrecos] === 'string' && (r[idxPrecos].trim().startsWith('{') || r[idxPrecos].trim().startsWith('['))) {
          channelPrices = JSON.parse(r[idxPrecos]);
        } else if (typeof r[idxPrecos] === 'object') {
          channelPrices = r[idxPrecos];
        }
      } catch (errJson) {
        channelPrices = {};
      }
    }

    // Colunas individuais de preço têm prioridade quando preenchidas
    if (idxShopee !== -1 && r[idxShopee] !== '' && r[idxShopee] !== null && r[idxShopee] !== undefined) {
      channelPrices.shopee = parseBrazilianNumber(r[idxShopee]);
    }
    if (idxML !== -1 && r[idxML] !== '' && r[idxML] !== null && r[idxML] !== undefined) {
      channelPrices.mercadoLivre = parseBrazilianNumber(r[idxML]);
    }
    if (idxMagalu !== -1 && r[idxMagalu] !== '' && r[idxMagalu] !== null && r[idxMagalu] !== undefined) {
      channelPrices.magalu = parseBrazilianNumber(r[idxMagalu]);
    }
    if (idxAmazon !== -1 && r[idxAmazon] !== '' && r[idxAmazon] !== null && r[idxAmazon] !== undefined) {
      channelPrices.amazon = parseBrazilianNumber(r[idxAmazon]);
    }
    if (idxPdv !== -1 && r[idxPdv] !== '' && r[idxPdv] !== null && r[idxPdv] !== undefined) {
      channelPrices.pontoVenda = parseBrazilianNumber(r[idxPdv]);
    }

    const mlListingTypeRaw = idxMlTipo !== -1 && r[idxMlTipo] ? String(r[idxMlTipo]).toLowerCase().trim() : '';
    const mlListingType = mlListingTypeRaw === 'classico' || mlListingTypeRaw === 'clássico' || mlListingTypeRaw === 'c' ? 'classico' : 'premium';

    return {
      id: rawId || sku || ('prod_' + (i + 1)),
      sku: sku,
      title: titulo,
      product: titulo,
      imageUrl: rawFoto,
      cost: finalCost,
      factoryPrice: precoFabrica,
      packaging: embalagem,
      packagingType: idxTipoEmbalagem !== -1 ? String(r[idxTipoEmbalagem] || '').trim() : '',
      extraCost: idxCustoExtra !== -1 ? parseBrazilianNumber(r[idxCustoExtra]) : 0,
      ncm: idxNcm !== -1 ? String(r[idxNcm] || '').trim() : '',
      cest: idxCest !== -1 ? String(r[idxCest] || '').trim() : '',
      width: idxLargura !== -1 ? parseBrazilianNumber(r[idxLargura]) : 0,
      length: idxComp !== -1 ? parseBrazilianNumber(r[idxComp]) : 0,
      height: idxAltura !== -1 ? parseBrazilianNumber(r[idxAltura]) : 0,
      weight: idxPeso !== -1 ? parseBrazilianNumber(r[idxPeso]) : 0,
      readyWidth: idxLarguraPronto !== -1 ? parseBrazilianNumber(r[idxLarguraPronto]) : 0,
      readyLength: idxCompPronto !== -1 ? parseBrazilianNumber(r[idxCompPronto]) : 0,
      readyHeight: idxAlturaPronto !== -1 ? parseBrazilianNumber(r[idxAlturaPronto]) : 0,
      readyWeight: idxPesoPronto !== -1 ? parseBrazilianNumber(r[idxPesoPronto]) : 0,
      mlListingType: mlListingType,
      channelPrices: channelPrices
    };
  });
}

function getPlatformsDataAsJson() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEETS.PLATFORMS);
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const rows = values.slice(1);

  const idxId = headers.indexOf('id');
  const idxNome = headers.findIndex(h => h === 'nome' || h.includes('plataforma'));
  const idxCor = headers.indexOf('cor');
  const idxDesc = headers.findIndex(h => h.includes('desc'));

  return rows.map((r, i) => {
    const rawId = idxId !== -1 && r[idxId] ? String(r[idxId]).trim() : '';
    const nome = idxNome !== -1 ? String(r[idxNome] || '').trim() : String(r[1] || r[0] || '').trim();
    const cor = idxCor !== -1 && r[idxCor] ? String(r[idxCor]).trim() : '#5925dc';
    const desc = idxDesc !== -1 && r[idxDesc] ? String(r[idxDesc]).trim() : '';

    return {
      id: rawId || ('plat_' + encodeURIComponent(nome).toLowerCase().replace(/[^a-zA-Z0-9_]/g, '_')),
      name: nome,
      color: cor,
      description: desc
    };
  });
}

function getTasksDataAsJson(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const rows = values.slice(1);

  const idxId = headers.indexOf('id');
  let idxTipo = headers.findIndex(h => h.includes('marcador') || h.includes('tipo') || h === 'type' || h === 'x');
  if (idxTipo === -1 && headers.indexOf('id') === 0 && headers.length > 1) {
    idxTipo = 1;
  }

  const idxDescricao = headers.findIndex(h => h.includes('descri') || h.includes('tarefa'));
  const idxProdId = idxDescricao !== -1 ? idxDescricao : headers.findIndex(h => h.includes('produtoid') || h.includes('produto') || h.includes('sku'));
  const idxTitulo = idxDescricao !== -1 ? idxDescricao : headers.findIndex(h => h.includes('titulo') || h.includes('nome'));
  const idxAtribPara = headers.findIndex(h => h.includes('usuário') || h.includes('usuario') || (h.includes('atrib') && h.includes('para')));
  const idxAtribPor = headers.findIndex(h => h.includes('atrib') && h.includes('por'));
  const idxCriadoPor = headers.findIndex(h => h.includes('criado'));
  const idxPrazo = headers.findIndex(h => h.includes('prevista') || h.includes('prazo') || (h.includes('data') && !h.includes('concluid') && !h.includes('concluíd')));
  const idxDataConcluida = headers.findIndex(h => h.includes('concluid') || h.includes('concluíd') || h.includes('conclus'));
  const idxStatus = headers.findIndex(h => h.includes('status'));
  const idxPontuacao = headers.findIndex(h => h.includes('pontua') || h.includes('score'));
  const idxMarketplaces = headers.findIndex(h => h.includes('market') || h.includes('canal'));
  const idxChecklist = headers.findIndex(h => h.includes('check'));
  const idxObs = headers.findIndex(h => h.includes('obs') || h.includes('nota'));
  const idxDataHora = headers.findIndex(h => h.includes('atualizado') || h.includes('finalizado') || h.includes('timestamp'));

  return rows.reduce((acc, r, index) => {
    // Ignora linhas completamente em branco na planilha para não gerar tarefas fantasmas
    const hasAnyContent = r.some(function(cell) {
      return String(cell === null || cell === undefined ? '' : cell).trim() !== '';
    });
    if (!hasAnyContent) return acc;

    let marketplaces = {};
    let checklist = [];

    const rawId = idxId !== -1 && r[idxId] ? String(r[idxId]).trim() : '';
    const rawMp = idxMarketplaces !== -1 ? r[idxMarketplaces] : r[8];
    const rawChk = idxChecklist !== -1 ? r[idxChecklist] : r[9];

    try { marketplaces = rawMp ? JSON.parse(rawMp) : {}; } catch (e) { }
    try { checklist = rawChk ? JSON.parse(rawChk) : []; } catch (e) { }

    const rawTypeVal = idxTipo !== -1 ? String(r[idxTipo] || '').trim().toLowerCase() : '';
    let type = 'product_catalog';
    if (rawTypeVal === 'simple' || rawTypeVal === 'simples') {
      type = 'simple';
    } else if (rawTypeVal === 'special' || rawTypeVal === 'especial') {
      type = 'special';
    } else if (rawTypeVal === 'recurrent' || rawTypeVal === 'recorrente') {
      type = 'recurrent';
    } else if (rawTypeVal === 'product_catalog' || rawTypeVal === 'cadastro' || rawTypeVal === 'produto') {
      type = 'product_catalog';
    } else if (rawTypeVal) {
      type = rawTypeVal;
    } else {
      type = (rawMp || rawChk) ? 'product_catalog' : 'simple';
    }

    const sku = (idxProdId !== -1 && r[idxProdId]) ? String(r[idxProdId]).trim() : String(r[2] || r[1] || '').trim();
    const title = (idxTitulo !== -1 && r[idxTitulo]) ? String(r[idxTitulo]).trim() : sku;
    
    // Leitura segura do usuário atribuído na planilha (NUNCA lê r[4]/Data Prevista como assignedByName!)
    const rawAssignedTo = (idxAtribPara !== -1) ? r[idxAtribPara] : r[3];
    const rawAssignedBy = (idxAtribPor !== -1) ? r[idxAtribPor] : '';
    const assignedTo = isDateLikeString(rawAssignedTo) ? '' : String(rawAssignedTo || '').trim();
    const assignedByFromCol = isDateLikeString(rawAssignedBy) ? '' : String(rawAssignedBy || '').trim();
    const assignedByName = assignedTo || assignedByFromCol;

    const rawCreatedBy = (idxCriadoPor !== -1) ? r[idxCriadoPor] : '';
    const createdById = isDateLikeString(rawCreatedBy) ? '' : String(rawCreatedBy || '').trim();
    const dueDate = formatDueDateToDdMm(idxPrazo !== -1 ? r[idxPrazo] : r[6]);
    const rawStatus = (idxStatus !== -1 && r[idxStatus]) ? String(r[idxStatus]).trim().toLowerCase() : '';
    var finalStatus = 'in_progress';
    if (rawStatus === 'concluída' || rawStatus === 'concluida' || rawStatus === 'completed' || sheetName === SHEETS.COMPLETED_TASKS) {
      finalStatus = 'completed';
    } else if (rawStatus === 'atual' || rawStatus === 'em andamento' || rawStatus === 'in_progress' || rawStatus === 'active') {
      finalStatus = 'in_progress';
    } else if (rawStatus) {
      finalStatus = rawStatus;
    }
    var notes = (idxObs !== -1 && r[idxObs]) ? String(r[idxObs]) : '';
    var recurrenceData = null;
    if (notes && notes.indexOf('__RECURRENCE__:') !== -1) {
      try {
        var recIndex = notes.indexOf('__RECURRENCE__:');
        var jsonPart = notes.substring(recIndex + 15).trim();
        recurrenceData = JSON.parse(jsonPart);
        notes = notes.substring(0, recIndex).trim();
      } catch (e) { }
    }

    const timeField = (idxDataHora !== -1 && r[idxDataHora]) ? String(r[idxDataHora]) : '';
    let completedAtVal = '';
    if (idxDataConcluida !== -1 && r[idxDataConcluida] !== '' && String(r[idxDataConcluida]).trim() !== '0') {
      completedAtVal = formatDueDateToDdMm(r[idxDataConcluida]);
    } else if (timeField && finalStatus === 'completed') {
      completedAtVal = formatDueDateToDdMm(timeField);
    }
    const rawPont = idxPontuacao !== -1 ? r[idxPontuacao] : null;
    const scoreVal = (rawPont !== null && rawPont !== '' && !isNaN(Number(rawPont))) ? Number(rawPont) : null;
    const taskId = rawId || formatToFiveDigits(index + 1);

    const marcadorLabel = (type === 'simple') ? 'Simples' : (type === 'recurrent' ? 'Recorrente' : (type === 'special' ? 'Simples' : 'Produto'));
    const isProductType = (type === 'product_catalog');

    acc.push({
      id: taskId,
      type: type,
      marcador: marcadorLabel,
      productId: isProductType ? sku : null,
      sku: isProductType ? sku : '',
      title: title || sku || ('Tarefa ' + (index + 1)),
      assignedTo: assignedTo,
      assignedByName: assignedByName,
      createdById: createdById,
      dueDate: dueDate,
      status: finalStatus,
      recurrence: recurrenceData,
      marketplaces: marketplaces,
      checklist: checklist,
      notes: notes,
      updatedAt: timeField,
      finalizadoEm: finalStatus === 'completed' ? timeField : '',
      completedAt: finalStatus === 'completed' ? completedAtVal : '',
      score: finalStatus === 'completed' ? scoreVal : null
    });
    return acc;
  }, []);
}

function upsertTask(task) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.TASKS);
  if (!sheet) {
    setupSheets();
    sheet = ss.getSheetByName(SHEETS.TASKS);
  }

  const values = sheet.getDataRange().getValues();
  const headers = values.length > 0 ? values[0].map(h => String(h).toLowerCase().trim()) : [];
  const hasIdCol = headers.indexOf('id') !== -1;
  const idxId = hasIdCol ? headers.indexOf('id') : -1;
  const idxSku = headers.indexOf('sku') !== -1 ? headers.indexOf('sku') : (hasIdCol ? 2 : 1);
  const idxAssignee = headers.findIndex(h => h.includes('usuário') || h.includes('usuario') || (h.includes('atrib') && h.includes('para')));

  let rowIndex = -1;
  const targetId = String(task.id || '').trim();
  const targetSku = String(task.sku || task.productId || task.title || '').trim().toLowerCase();
  const targetAssignee = String(task.assignedTo || '').trim().toLowerCase();

  // 1. Prioridade máxima: busca por ID exato
  if (hasIdCol && targetId) {
    for (let i = 1; i < values.length; i++) {
      const rowId = String(values[i][idxId]).trim();
      if (rowId && (rowId === targetId || String(rowId).toLowerCase() === targetId.toLowerCase())) {
        rowIndex = i + 1;
        break;
      }
    }
  }

  // 2. Se não encontrou por ID E o targetId não foi fornecido (ou é novo), busca por SKU/Título + Atribuído
  // Se targetId foi fornecido e NÃO foi achado por ID, NÃO sobrescreve outra tarefa que tenha o mesmo SKU!
  if (rowIndex === -1 && !targetId && targetSku) {
    for (let i = 1; i < values.length; i++) {
      const rowSku = String(values[i][idxSku] || '').trim().toLowerCase();
      const rowAssignee = idxAssignee !== -1 ? String(values[i][idxAssignee] || '').trim().toLowerCase() : '';
      if (rowSku === targetSku && (!targetAssignee || !rowAssignee || rowAssignee === targetAssignee)) {
        rowIndex = i + 1;
        break;
      }
    }
  }

  let finalId = '';
  if (rowIndex > 0 && hasIdCol) {
    finalId = String(values[rowIndex - 1][idxId] || '').trim();
  }
  if (!finalId && targetId) {
    finalId = targetId;
  }
  if (!finalId) {
    finalId = getNextFormattedId([SHEETS.TASKS, SHEETS.COMPLETED_TASKS]);
  }

  var finalNotes = task.notes || '';
  if (task.recurrence && typeof task.recurrence === 'object') {
    finalNotes = (finalNotes ? (finalNotes + '\n') : '') + '__RECURRENCE__:' + JSON.stringify(task.recurrence);
  }

  // Define Marcador de forma estrita: NUNCA converte tarefa Simples em Produto por causa de productId/sku
  const rawTypeStr = String(task.type || '').trim().toLowerCase();
  const rawMarcadorStr = String(task.marcador || '').trim().toLowerCase();
  let marcador = '';
  if (rawMarcadorStr === 'simples' || rawTypeStr === 'simple' || rawTypeStr === 'simples' || rawTypeStr === 'special' || rawTypeStr === 'especial') {
    marcador = 'Simples';
  } else if (rawMarcadorStr === 'recorrente' || rawTypeStr === 'recurrent' || rawTypeStr === 'recorrente') {
    marcador = 'Recorrente';
  } else if (rawMarcadorStr === 'produto' || rawTypeStr === 'product_catalog' || rawTypeStr === 'produto' || rawTypeStr === 'cadastro') {
    marcador = 'Produto';
  } else if (rowIndex > 0) {
    // Se estiver atualizando linha existente e o payload não especificar tipo/marcador, preserva o marcador original da planilha
    const existingMarcador = String(values[rowIndex - 1][1] || '').trim();
    marcador = existingMarcador || 'Simples';
  } else if (task.productId && String(task.productId) !== 'null') {
    marcador = 'Produto';
  } else {
    marcador = 'Simples';
  }

  const descricao = (marcador === 'Simples')
    ? (task.title || task.descricao || task.sku || '')
    : (task.sku || task.title || task.productId || '');
  
  // Resolução inteligente e segura do nome do Usuário (prioriza assignedTo -> assignedByName -> valor válido existente na linha)
  // Garante que NUNCA seja gravada uma data (ex: 'Mon Nov 30 2026', '30/11', etc.) ou ID técnico na coluna Usuário
  const usersList = getUsersDataAsJson();
  let usuario = resolveValidTaskUserName(task.assignedTo, usersList);
  if (!usuario) {
    usuario = resolveValidTaskUserName(task.assignedByName, usersList);
  }
  if (!usuario && rowIndex > 0) {
    const colUserIdx = idxAssignee !== -1 ? idxAssignee : 3;
    usuario = resolveValidTaskUserName(values[rowIndex - 1][colUserIdx], usersList);
  }
  if (!usuario) {
    usuario = 'Allyson';
  }
  const dataPrevista = formatDueDateToDdMm(task.dueDate) || '25/10';
  let statusStr = (task.status === 'completed' || task.status === 'Concluída' || task.status === 'concluida') ? 'Concluída' : 'Atual';

  // Proteção anti-regressão: uma atualização comum (saveTask) atrasada NUNCA reverte uma tarefa já Concluída para Atual
  // e NUNCA sobrescreve a Data Concluída ou Pontuação já gravadas com dados antigos de um saveTask atrasado!
  let wasProtectedCompleted = false;
  if (rowIndex > 0 && statusStr === 'Atual' && !task._allowReactivate) {
    const idxStatusCol = headers.findIndex(function(h) { return h.indexOf('status') !== -1; });
    const existingStatus = idxStatusCol !== -1 ? String(values[rowIndex - 1][idxStatusCol] || '').trim().toLowerCase() : '';
    if (existingStatus === 'concluída' || existingStatus === 'concluida' || existingStatus === 'completed') {
      statusStr = 'Concluída';
      wasProtectedCompleted = true;
    }
  }
  
  // Se a tarefa está com status Atual (ainda não concluída), Data Concluída e Pontuação ficam em branco
  const idxDataConclCol = headers.findIndex(function(h) { return h.indexOf('concluid') !== -1 || h.indexOf('concluíd') !== -1; });
  const idxPontCol = headers.findIndex(function(h) { return h.indexOf('pontua') !== -1 || h.indexOf('score') !== -1; });
  const existingDataConcl = (rowIndex > 0 && idxDataConclCol !== -1 && values[rowIndex - 1][idxDataConclCol]) ? formatDueDateToDdMm(values[rowIndex - 1][idxDataConclCol]) : '';
  const existingPont = (rowIndex > 0 && idxPontCol !== -1 && values[rowIndex - 1][idxPontCol] !== '' && values[rowIndex - 1][idxPontCol] !== null) ? values[rowIndex - 1][idxPontCol] : '';

  const dataConcluida = statusStr === 'Concluída'
    ? (wasProtectedCompleted ? existingDataConcl : (task.completedAt ? formatDueDateToDdMm(task.completedAt) : existingDataConcl))
    : '';
  const pontuacao = statusStr === 'Concluída'
    ? (wasProtectedCompleted
        ? existingPont
        : ((task.score !== undefined && task.score !== null && task.score !== '')
            ? task.score
            : ((task.pontuacao !== undefined && task.pontuacao !== null && task.pontuacao !== '') ? task.pontuacao : existingPont)))
    : '';

  // Formato da Aba Unificada: [ID, Marcador, Descrição, Usuário, Data Prevista, Data Concluída, Status, Pontuação, Marketplaces_JSON, Checklist_JSON, Observacoes, AtualizadoEm]
  const rowData = [
    finalId,
    marcador,
    descricao,
    usuario,
    dataPrevista,
    dataConcluida,
    statusStr,
    pontuacao,
    JSON.stringify(task.marketplaces || {}),
    JSON.stringify(task.checklist || []),
    finalNotes,
    new Date().toISOString()
  ];

  if (rowIndex > 0) {
    // Formata Usuário (col 4), Data Prevista (col 5) e Data Concluída (col 6) como texto simples para evitar conversão/deslocamento de fuso pelo Sheets
    sheet.getRange(rowIndex, 4, 1, 3).setNumberFormat('@');
    sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
    try {
      sheet.getRange(sheet.getLastRow(), 4, 1, 3).setNumberFormat('@');
    } catch (e) { }
  }

  return { id: finalId, updated: true };
}

function upsertCompletedTask(task) {
  return upsertTask({ ...task, status: 'completed' });
}

function moveTaskToCompleted(task) {
  const now = new Date();
  const completedDateFormatted = formatDueDateToDdMm(task.completedAt) || (String(now.getDate()).padStart(2, '0') + '/' + String(now.getMonth() + 1).padStart(2, '0'));

  return upsertTask({
    ...task,
    status: 'completed',
    completedAt: completedDateFormatted,
    score: (task.score !== undefined && task.score !== null) ? task.score : 7
  });
}

function moveTaskToActive(task) {
  return upsertTask({
    ...task,
    status: 'in_progress',
    completedAt: '',
    score: '',
    _allowReactivate: true
  });
}

function saveTasksBatch(tasksList) {
  tasksList.forEach(t => upsertTask(t));
}

function upsertProduct(prod) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.PRODUCTS);
  if (!sheet) {
    setupSheets();
    sheet = ss.getSheetByName(SHEETS.PRODUCTS);
  } else {
    ensureProductHeaders(sheet);
  }

  const values = sheet.getDataRange().getValues();
  const headers = values.length > 0 ? values[0].map(h => String(h).toLowerCase().trim()) : [];
  const hasIdCol = headers.indexOf('id') !== -1;
  const idxId = hasIdCol ? headers.indexOf('id') : -1;
  const idxSku = headers.indexOf('sku') !== -1 ? headers.indexOf('sku') : (hasIdCol ? 1 : 0);

  let rowIndex = -1;
  const targetId = String(prod.id || '').trim();
  const targetSku = String(prod.sku || prod.id || '').toUpperCase().trim();

  // 1. Busca por ID exato
  if (hasIdCol && targetId && !targetId.startsWith('prod_')) {
    for (let i = 1; i < values.length; i++) {
      const rowId = String(values[i][idxId]).trim();
      if (rowId && (rowId === targetId || String(rowId).toLowerCase() === targetId.toLowerCase())) {
        rowIndex = i + 1;
        break;
      }
    }
  }

  // 2. Busca por SKU apenas se estiver editando um produto existente com o mesmo SKU
  if (rowIndex === -1 && targetSku) {
    for (let i = 1; i < values.length; i++) {
      const rowSku = String(values[i][idxSku] || '').toUpperCase().trim();
      if (rowSku === targetSku) {
        rowIndex = i + 1;
        break;
      }
    }
  }

  // Se já existe na planilha, mantém o ID original da linha; se for novo, gera um ID totalmente único
  let finalId = '';
  if (rowIndex > 0 && hasIdCol) {
    finalId = String(values[rowIndex - 1][idxId] || '').trim();
  }
  if (!finalId) {
    // Gera ID aleatório único que nunca colide com 1, 2, 3...
    finalId = getNextFormattedId(SHEETS.PRODUCTS);
  }

  const hasFotoCol = headers.some(h => h.includes('foto') || h.includes('imagem') || h.includes('img') || h.includes('url'));
  const fotoVal = prod.imageUrl || prod.foto || prod.image || '';

  const hasProdutoCol = headers.some(h => h === 'produto' || h.includes('produto') || h.includes('titulo') || h.includes('título') || h.includes('nome'));
  const prodNomeVal = prod.product || prod.title || prod.nome || prod.descricao || prod.sku || '';

  const hasPrecosCol = headers.some(h => h.includes('precos') || h.includes('channelprices') || h.includes('marketplaces_precos'));
  const precosVal = JSON.stringify(prod.channelPrices || {});

  // Garante que as novas colunas existam no cabeçalho da aba Produtos
  const requiredExtraCols = [
    'Foto',
    'Tipo Embalagem',
    'Custo Extra',
    'NCM',
    'CEST',
    'Largura Pronto Uso',
    'Comprimento Pronto Uso',
    'Altura Pronto Uso',
    'Peso Pronto Uso',
    'Shopee',
    'Mercado Livre',
    'Magalu',
    'Amazon',
    'Ponto de Venda',
    'Tipo ML'
  ];
  let headersChanged = false;
  requiredExtraCols.forEach(colTitle => {
    const colLower = colTitle.toLowerCase();
    if (!headers.includes(colLower)) {
      sheet.getRange(1, headers.length + 1).setValue(colTitle);
      headers.push(colLower);
      headersChanged = true;
    }
  });

  // Mapeamento dinâmico de colunas
  const idxColPrecoFabrica = headers.findIndex(h => h.includes('fabrica') || h.includes('fábrica'));
  const idxColEmbalagem = headers.findIndex(h => (h === 'embalagem' || h.includes('embalagem')) && !h.includes('tipo'));
  const idxColTipoEmbalagem = headers.findIndex(h => h.includes('tipo embalagem') || h === 'tipo_embalagem');
  const idxColCustoExtra = headers.findIndex(h => h.includes('custo extra') || h === 'custo_extra' || h === 'extra');
  const idxColNcm = headers.indexOf('ncm');
  const idxColCest = headers.indexOf('cest');
  const idxColLargPronto = headers.findIndex(h => h.includes('larg') && h.includes('pronto'));
  const idxColCompPronto = headers.findIndex(h => h.includes('comp') && h.includes('pronto'));
  const idxColAltPronto = headers.findIndex(h => h.includes('alt') && h.includes('pronto'));
  const idxColPesoPronto = headers.findIndex(h => h.includes('peso') && h.includes('pronto'));
  const idxColShopee = headers.findIndex(h => h === 'shopee' || h === 'preco shopee' || h === 'preço shopee');
  const idxColML = headers.findIndex(h => h === 'mercado livre' || h === 'mercadolivre' || h === 'ml' || h === 'preco ml');
  const idxColMagalu = headers.findIndex(h => h === 'magalu' || h === 'preco magalu' || h === 'preço magalu');
  const idxColAmazon = headers.findIndex(h => h === 'amazon' || h === 'preco amazon' || h === 'preço amazon');
  const idxColPdv = headers.findIndex(h => h === 'ponto de venda' || h === 'pdv' || h === 'preco pdv');
  const idxColMlTipo = headers.findIndex(h => h === 'tipo ml' || h === 'ml tipo' || h === 'anuncio ml' || h === 'anúncio ml');

  const chPrices = prod.channelPrices || {};

  // Se a planilha possuir colunas dedicadas, grava pontualmente em cada uma preservando fórmulas
  if (rowIndex > 0) {
    const targetRow = rowIndex;
    if (idxSku !== -1 && prod.sku) sheet.getRange(targetRow, idxSku + 1).setValue(prod.sku);
    if (hasIdCol && idxId !== -1) sheet.getRange(targetRow, idxId + 1).setValue(finalId);
    
    const idxProdCol = headers.findIndex(h => h === 'produto' || h.includes('produto') || h.includes('titulo') || h.includes('título') || h.includes('nome'));
    if (idxProdCol !== -1) sheet.getRange(targetRow, idxProdCol + 1).setValue(prodNomeVal);
    
    const idxFotoCol = headers.findIndex(h => h.includes('foto') || h.includes('imagem') || h.includes('img') || h.includes('url'));
    if (idxFotoCol !== -1) sheet.getRange(targetRow, idxFotoCol + 1).setValue(fotoVal);
    
    const idxCustoCol = headers.findIndex(h => h === 'custo' || h === 'preco' || h === 'preço');
    if (idxCustoCol !== -1 && prod.cost !== undefined) {
      const custoCell = sheet.getRange(targetRow, idxCustoCol + 1);
      // Preserva fórmulas na coluna Custo caso já exista uma fórmula configurada na planilha
      if (!custoCell.getFormula()) {
        custoCell.setValue(parseBrazilianNumber(prod.cost));
      }
    }

    if (idxColPrecoFabrica !== -1 && (prod.factoryPrice !== undefined || prod.precoFabrica !== undefined)) {
      sheet.getRange(targetRow, idxColPrecoFabrica + 1).setValue(parseBrazilianNumber(prod.factoryPrice !== undefined ? prod.factoryPrice : prod.precoFabrica));
    }
    if (idxColEmbalagem !== -1 && (prod.packaging !== undefined || prod.embalagem !== undefined)) {
      sheet.getRange(targetRow, idxColEmbalagem + 1).setValue(parseBrazilianNumber(prod.packaging !== undefined ? prod.packaging : prod.embalagem));
    }
    if (idxColTipoEmbalagem !== -1 && prod.packagingType !== undefined) {
      sheet.getRange(targetRow, idxColTipoEmbalagem + 1).setValue(String(prod.packagingType || ''));
    }
    if (idxColCustoExtra !== -1 && prod.extraCost !== undefined) {
      sheet.getRange(targetRow, idxColCustoExtra + 1).setValue(parseBrazilianNumber(prod.extraCost));
    }
    if (idxColNcm !== -1 && prod.ncm !== undefined) {
      sheet.getRange(targetRow, idxColNcm + 1).setValue(String(prod.ncm || ''));
    }
    if (idxColCest !== -1 && prod.cest !== undefined) {
      sheet.getRange(targetRow, idxColCest + 1).setValue(String(prod.cest || ''));
    }

    const idxLargCol = headers.findIndex(h => h === 'largura' || (h.includes('larg') && !h.includes('pronto')));
    if (idxLargCol !== -1 && prod.width !== undefined) sheet.getRange(targetRow, idxLargCol + 1).setValue(parseBrazilianNumber(prod.width));

    const idxCompCol = headers.findIndex(h => (h === 'comprimento' || h.includes('comp')) && !h.includes('pronto'));
    if (idxCompCol !== -1 && prod.length !== undefined) sheet.getRange(targetRow, idxCompCol + 1).setValue(parseBrazilianNumber(prod.length));

    const idxAltCol = headers.findIndex(h => h === 'altura' || (h.includes('altura') && !h.includes('pronto')));
    if (idxAltCol !== -1 && prod.height !== undefined) sheet.getRange(targetRow, idxAltCol + 1).setValue(parseBrazilianNumber(prod.height));

    const idxPesoCol = headers.findIndex(h => h === 'peso' || (h.includes('peso') && !h.includes('pronto')));
    if (idxPesoCol !== -1 && prod.weight !== undefined) sheet.getRange(targetRow, idxPesoCol + 1).setValue(parseBrazilianNumber(prod.weight));

    if (idxColLargPronto !== -1 && prod.readyWidth !== undefined) sheet.getRange(targetRow, idxColLargPronto + 1).setValue(parseBrazilianNumber(prod.readyWidth));
    if (idxColCompPronto !== -1 && prod.readyLength !== undefined) sheet.getRange(targetRow, idxColCompPronto + 1).setValue(parseBrazilianNumber(prod.readyLength));
    if (idxColAltPronto !== -1 && prod.readyHeight !== undefined) sheet.getRange(targetRow, idxColAltPronto + 1).setValue(parseBrazilianNumber(prod.readyHeight));
    if (idxColPesoPronto !== -1 && prod.readyWeight !== undefined) sheet.getRange(targetRow, idxColPesoPronto + 1).setValue(parseBrazilianNumber(prod.readyWeight));

    if (idxColShopee !== -1 && chPrices.shopee !== undefined) sheet.getRange(targetRow, idxColShopee + 1).setValue(parseBrazilianNumber(chPrices.shopee));
    if (idxColML !== -1 && chPrices.mercadoLivre !== undefined) sheet.getRange(targetRow, idxColML + 1).setValue(parseBrazilianNumber(chPrices.mercadoLivre));
    if (idxColMagalu !== -1 && chPrices.magalu !== undefined) sheet.getRange(targetRow, idxColMagalu + 1).setValue(parseBrazilianNumber(chPrices.magalu));
    if (idxColAmazon !== -1 && chPrices.amazon !== undefined) sheet.getRange(targetRow, idxColAmazon + 1).setValue(parseBrazilianNumber(chPrices.amazon));
    if (idxColPdv !== -1 && chPrices.pontoVenda !== undefined) sheet.getRange(targetRow, idxColPdv + 1).setValue(parseBrazilianNumber(chPrices.pontoVenda));
    if (idxColMlTipo !== -1 && prod.mlListingType !== undefined) sheet.getRange(targetRow, idxColMlTipo + 1).setValue(String(prod.mlListingType || 'premium'));

    const idxPrecosCol = headers.findIndex(h => h.includes('precos') || h.includes('channelprices') || h.includes('marketplaces_precos'));
    if (idxPrecosCol !== -1) sheet.getRange(targetRow, idxPrecosCol + 1).setValue(precosVal);
  } else {
    // Inserção de nova linha: monta o array exatamente conforme a ordem das colunas do cabeçalho da planilha
    const newRow = new Array(headers.length).fill('');
    headers.forEach((h, colIdx) => {
      if (h === 'id') newRow[colIdx] = finalId;
      else if (h === 'sku') newRow[colIdx] = prod.sku || prod.id || '';
      else if (h === 'produto' || h.includes('produto') || h.includes('titulo') || h.includes('título') || h.includes('nome')) newRow[colIdx] = prodNomeVal;
      else if (h.includes('foto') || h.includes('imagem') || h.includes('img') || h.includes('url')) newRow[colIdx] = fotoVal;
      else if (h.includes('fabrica') || h.includes('fábrica')) newRow[colIdx] = parseBrazilianNumber(prod.factoryPrice || prod.precoFabrica || 0);
      else if (h.includes('tipo embalagem') || h === 'tipo_embalagem') newRow[colIdx] = String(prod.packagingType || '');
      else if ((h === 'embalagem' || h.includes('embalagem')) && !h.includes('tipo')) newRow[colIdx] = parseBrazilianNumber(prod.packaging || prod.embalagem || 0);
      else if (h.includes('custo extra') || h === 'custo_extra' || h === 'extra') newRow[colIdx] = parseBrazilianNumber(prod.extraCost || 0);
      else if (h === 'ncm') newRow[colIdx] = String(prod.ncm || '');
      else if (h === 'cest') newRow[colIdx] = String(prod.cest || '');
      else if (h === 'custo' || h === 'preco' || h === 'preço') newRow[colIdx] = parseBrazilianNumber(prod.cost);
      else if (h.includes('larg') && h.includes('pronto')) newRow[colIdx] = parseBrazilianNumber(prod.readyWidth || 0);
      else if (h.includes('comp') && h.includes('pronto')) newRow[colIdx] = parseBrazilianNumber(prod.readyLength || 0);
      else if (h.includes('alt') && h.includes('pronto')) newRow[colIdx] = parseBrazilianNumber(prod.readyHeight || 0);
      else if (h.includes('peso') && h.includes('pronto')) newRow[colIdx] = parseBrazilianNumber(prod.readyWeight || 0);
      else if (h === 'largura' || (h.includes('larg') && !h.includes('pronto'))) newRow[colIdx] = parseBrazilianNumber(prod.width);
      else if ((h === 'comprimento' || h.includes('comp')) && !h.includes('pronto')) newRow[colIdx] = parseBrazilianNumber(prod.length);
      else if (h === 'altura' || (h.includes('altura') && !h.includes('pronto'))) newRow[colIdx] = parseBrazilianNumber(prod.height);
      else if (h === 'peso' || (h.includes('peso') && !h.includes('pronto'))) newRow[colIdx] = parseBrazilianNumber(prod.weight);
      else if (h === 'shopee' || h === 'preco shopee' || h === 'preço shopee') newRow[colIdx] = chPrices.shopee !== undefined ? parseBrazilianNumber(chPrices.shopee) : '';
      else if (h === 'mercado livre' || h === 'mercadolivre' || h === 'ml' || h === 'preco ml') newRow[colIdx] = chPrices.mercadoLivre !== undefined ? parseBrazilianNumber(chPrices.mercadoLivre) : '';
      else if (h === 'magalu' || h === 'preco magalu' || h === 'preço magalu') newRow[colIdx] = chPrices.magalu !== undefined ? parseBrazilianNumber(chPrices.magalu) : '';
      else if (h === 'amazon' || h === 'preco amazon' || h === 'preço amazon') newRow[colIdx] = chPrices.amazon !== undefined ? parseBrazilianNumber(chPrices.amazon) : '';
      else if (h === 'ponto de venda' || h === 'pdv' || h === 'preco pdv') newRow[colIdx] = chPrices.pontoVenda !== undefined ? parseBrazilianNumber(chPrices.pontoVenda) : '';
      else if (h === 'tipo ml' || h === 'ml tipo' || h === 'anuncio ml' || h === 'anúncio ml') newRow[colIdx] = String(prod.mlListingType || 'premium');
      else if (h.includes('precos') || h.includes('channelprices') || h.includes('marketplaces_precos')) newRow[colIdx] = precosVal;
    });

    sheet.appendRow(newRow);
  }

  try {
    const lastRow = sheet.getLastRow();
    const lastCol = sheet.getLastColumn();
    if (lastRow > 2) {
      const colSkuIndex = idxSku !== -1 ? (idxSku + 1) : (hasIdCol ? 2 : 1);
      sheet.getRange(2, 1, lastRow - 1, lastCol).sort({ column: colSkuIndex, ascending: true });
    }
  } catch (errSort) {
    Logger.log('Erro ao ordenar produtos: ' + errSort);
  }

  return { id: finalId, sku: prod.sku, updated: true };
}

function saveProductsBatch(productsList) {
  productsList.forEach(p => upsertProduct(p));
}

/**
 * Recebe uma imagem (PNG/JPG já comprimida em base64 pelo frontend),
 * salva na pasta "Taresk - Fotos Produtos" do Google Drive com acesso público por link,
 * e retorna a URL leve de miniatura para gravar na coluna Foto da planilha.
 */
function uploadProductImageToDrive(data) {
  if (!data || !data.base64Data) {
    throw new Error('Dados da imagem não fornecidos.');
  }

  const folderName = 'Taresk - Fotos Produtos';
  const folders = DriveApp.getFoldersByName(folderName);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);

  const mimeType = data.mimeType || 'image/jpeg';
  const safeSku = String(data.sku || 'produto').replace(/[^a-zA-Z0-9_-]/g, '_');
  const ext = mimeType.indexOf('png') !== -1 ? 'png' : 'jpg';
  const fileName = data.fileName || (safeSku + '_' + Date.now() + '.' + ext);

  const decoded = Utilities.base64Decode(data.base64Data);
  const blob = Utilities.newBlob(decoded, mimeType, fileName);
  const file = folder.createFile(blob);

  // Permite visualização por link para o Taresk exibir a miniatura
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const fileId = file.getId();
  const thumbUrl = 'https://lh3.googleusercontent.com/d/' + fileId + '=w400';

  return {
    fileId: fileId,
    url: thumbUrl
  };
}

/**
 * Garante que a aba "Embalagens" exista na planilha com cabeçalho padrão e "Embalagem de Fábrica"
 */
function ensurePackagingSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.PACKAGING);
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.PACKAGING);
    sheet.appendRow(['ID', 'Nome', 'Preço', 'Largura', 'Comprimento', 'Altura']);
    sheet.appendRow(['emb_fabrica', 'Embalagem de Fábrica', 0, '', '', '']);
  }
  return sheet;
}

function getPackagingTypesDataAsJson() {
  const sheet = ensurePackagingSheet();
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const idxNome = headers.findIndex(h => h === 'nome' || h.includes('embalagem'));
  const idxPreco = headers.findIndex(h => h === 'preço' || h === 'preco' || h.includes('valor') || h.includes('custo'));
  const idxLarg = headers.findIndex(h => h.includes('larg'));
  const idxComp = headers.findIndex(h => h.includes('comp'));
  const idxAlt = headers.findIndex(h => h.includes('alt'));

  return values.slice(1)
    .filter(r => String(r[idxNome !== -1 ? idxNome : 1] || '').trim() !== '')
    .map((r, i) => ({
      id: idxId !== -1 && r[idxId] ? String(r[idxId]).trim() : ('emb_' + (i + 1)),
      name: String(r[idxNome !== -1 ? idxNome : 1] || '').trim(),
      price: idxPreco !== -1 ? parseBrazilianNumber(r[idxPreco]) : 0,
      width: idxLarg !== -1 && r[idxLarg] !== '' ? parseBrazilianNumber(r[idxLarg]) : '',
      length: idxComp !== -1 && r[idxComp] !== '' ? parseBrazilianNumber(r[idxComp]) : '',
      height: idxAlt !== -1 && r[idxAlt] !== '' ? parseBrazilianNumber(r[idxAlt]) : ''
    }));
}

function upsertPackagingType(pkg) {
  const sheet = ensurePackagingSheet();
  const values = sheet.getDataRange().getValues();
  const targetId = String(pkg.id || '').trim();
  const targetName = String(pkg.name || '').trim();
  if (!targetName) throw new Error('Nome da embalagem obrigatório.');

  let rowIndex = -1;
  for (let i = 1; i < values.length; i++) {
    const rowId = String(values[i][0] || '').trim();
    const rowName = String(values[i][1] || '').trim().toLowerCase();
    if ((targetId && rowId === targetId) || rowName === targetName.toLowerCase()) {
      rowIndex = i + 1;
      break;
    }
  }

  const finalId = targetId || ('emb_' + Date.now());
  const rowData = [
    finalId,
    targetName,
    parseBrazilianNumber(pkg.price || 0),
    pkg.width !== '' && pkg.width !== null && pkg.width !== undefined ? parseBrazilianNumber(pkg.width) : '',
    pkg.length !== '' && pkg.length !== null && pkg.length !== undefined ? parseBrazilianNumber(pkg.length) : '',
    pkg.height !== '' && pkg.height !== null && pkg.height !== undefined ? parseBrazilianNumber(pkg.height) : ''
  ];

  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }
  return { id: finalId, name: targetName, saved: true };
}

function deletePackagingTypeRecord(pkgOrId) {
  const sheet = ensurePackagingSheet();
  const values = sheet.getDataRange().getValues();
  const targetId = typeof pkgOrId === 'object' ? String(pkgOrId.id || '').trim() : String(pkgOrId || '').trim();
  const targetName = typeof pkgOrId === 'object' ? String(pkgOrId.name || '').trim().toLowerCase() : '';

  for (let i = values.length - 1; i >= 1; i--) {
    const rowId = String(values[i][0] || '').trim();
    const rowName = String(values[i][1] || '').trim().toLowerCase();
    if ((targetId && rowId === targetId) || (targetName && rowName === targetName)) {
      sheet.deleteRow(i + 1);
      return { deleted: true, id: targetId };
    }
  }
  return { deleted: false };
}

function upsertPlatform(plat) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.PLATFORMS);
  if (!sheet) {
    setupSheets();
    sheet = ss.getSheetByName(SHEETS.PLATFORMS);
  }

  const values = sheet.getDataRange().getValues();
  const headers = values.length > 0 ? values[0].map(h => String(h).toLowerCase().trim()) : [];
  const hasIdCol = headers.indexOf('id') !== -1;
  const idxId = hasIdCol ? headers.indexOf('id') : -1;
  const idxNome = headers.findIndex(h => h === 'nome' || h.includes('plataforma'));

  let rowIndex = -1;
  const targetId = String(plat.id || '').trim();
  const targetName = String(plat.name || '').toLowerCase().trim();

  if (hasIdCol && targetId) {
    for (let i = 1; i < values.length; i++) {
      const rowId = String(values[i][idxId]).trim();
      if (rowId && (rowId === targetId || rowId.toLowerCase() === targetId.toLowerCase())) {
        rowIndex = i + 1;
        break;
      }
    }
  }

  if (rowIndex === -1 && targetName) {
    const colName = idxNome !== -1 ? idxNome : (hasIdCol ? 1 : 0);
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][colName]).toLowerCase().trim() === targetName) {
        rowIndex = i + 1;
        break;
      }
    }
  }

  let finalId = targetId && /^\d{5}$/.test(targetId) ? targetId : '';
  if (!finalId && rowIndex > 0 && hasIdCol) {
    finalId = String(values[rowIndex - 1][idxId] || '').trim();
  }
  if (!finalId) {
    finalId = getNextFormattedId(SHEETS.PLATFORMS);
  }

  const baseData = [
    plat.name || '',
    plat.color || '#5925dc'
  ];

  const rowData = hasIdCol ? [finalId, ...baseData] : baseData;

  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }

  return { id: finalId, name: plat.name, updated: true };
}

function savePlatformsBatch(platformsList) {
  platformsList.forEach(p => upsertPlatform(p));
}

function upsertUser(user) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.USERS);
  if (!sheet) {
    setupSheets();
    sheet = ss.getSheetByName(SHEETS.USERS);
  }

  const values = sheet.getDataRange().getValues();
  const headers = values.length > 0 ? values[0].map(h => String(h).toLowerCase().trim()) : [];
  const hasIdCol = headers.indexOf('id') !== -1;
  const idxId = hasIdCol ? headers.indexOf('id') : -1;
  const idxEmail = headers.findIndex(h => h.includes('email') || h.includes('login'));

  let rowIndex = -1;
  const targetId = String(user.id || '').trim();
  const targetEmail = String(user.email || '').toLowerCase().trim();

  if (hasIdCol && targetId) {
    for (let i = 1; i < values.length; i++) {
      const rowId = String(values[i][idxId]).trim();
      if (rowId && (rowId === targetId || rowId.toLowerCase() === targetId.toLowerCase())) {
        rowIndex = i + 1;
        break;
      }
    }
  }

  if (rowIndex === -1 && targetEmail) {
    const colEmail = idxEmail !== -1 ? idxEmail : (hasIdCol ? 2 : 1);
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][colEmail]).toLowerCase().trim() === targetEmail) {
        rowIndex = i + 1;
        break;
      }
    }
  }

  let finalId = targetId && /^\d{5}$/.test(targetId) ? targetId : '';
  if (!finalId && rowIndex > 0 && hasIdCol) {
    finalId = String(values[rowIndex - 1][idxId] || '').trim();
  }
  if (!finalId) {
    finalId = getNextFormattedId(SHEETS.USERS);
  }

  const baseData = [
    user.name || '',
    user.email || '',
    user.password || '123',
    JSON.stringify(user.platforms || [])
  ];

  const rowData = hasIdCol ? [finalId, ...baseData] : baseData;

  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }

  return { id: finalId, email: user.email, updated: true };
}

function saveUsersBatch(usersList) {
  usersList.forEach(u => upsertUser(u));
}

function deleteUserRecord(userOrData) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEETS.USERS);
  if (!sheet) return { deleted: false };

  const id = String((userOrData && userOrData.id) || '').trim();
  const email = String((userOrData && (userOrData.email || userOrData.id)) || '').toLowerCase().trim();

  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const idxEmail = headers.findIndex(h => h.includes('email') || h.includes('login'));

  if (idxId !== -1 && id) {
    for (let i = 1; i < values.length; i++) {
      const rowId = String(values[i][idxId]).trim();
      if (rowId === id || rowId.toLowerCase() === id.toLowerCase()) {
        sheet.deleteRow(i + 1);
        return { id: id, deleted: true, matchedBy: 'id' };
      }
    }
  }

  const colEmail = idxEmail !== -1 ? idxEmail : 1;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][colEmail]).toLowerCase().trim() === email) {
      sheet.deleteRow(i + 1);
      return { email: email, deleted: true, matchedBy: 'email' };
    }
  }

  return { deleted: false };
}

function deleteProductRecord(prodOrData) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEETS.PRODUCTS);
  if (!sheet) return { deleted: false };

  const id = String((prodOrData && prodOrData.id) || '').trim();
  const sku = String((prodOrData && (prodOrData.sku || prodOrData.id)) || '').toUpperCase().trim();
  const title = String((prodOrData && (prodOrData.title || prodOrData.product || prodOrData.nome)) || '').toLowerCase().trim();

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { deleted: false };

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const idxSku = headers.indexOf('sku') !== -1 ? headers.indexOf('sku') : 0;
  const idxProd = headers.findIndex(h => h === 'produto' || h.includes('produto') || h.includes('titulo') || h.includes('título') || h.includes('nome'));

  // 1. Busca por ID exato se não for ID temporário 'prod_'
  if (idxId !== -1 && id && !id.startsWith('prod_')) {
    for (let i = 1; i < values.length; i++) {
      const rowId = String(values[i][idxId]).trim();
      if (rowId && (rowId === id || rowId.toLowerCase() === id.toLowerCase())) {
        sheet.deleteRow(i + 1);
        return { id: id, deleted: true, matchedBy: 'id' };
      }
    }
  }

  // 2. Busca por SKU exato
  if (sku) {
    for (let i = 1; i < values.length; i++) {
      const rowSku = String(values[i][idxSku]).toUpperCase().trim();
      if (rowSku && (rowSku === sku || rowSku === id.toUpperCase())) {
        sheet.deleteRow(i + 1);
        return { sku: sku, deleted: true, matchedBy: 'sku' };
      }
    }
  }

  // 3. Fallback: Busca pelo nome/título do produto se fornecido
  if (idxProd !== -1 && title) {
    for (let i = 1; i < values.length; i++) {
      const rowProd = String(values[i][idxProd]).toLowerCase().trim();
      if (rowProd && rowProd === title) {
        sheet.deleteRow(i + 1);
        return { title: title, deleted: true, matchedBy: 'produto' };
      }
    }
  }

  // 4. Fallback final: se id foi passado como SKU diretamente
  if (id) {
    const idUpper = id.toUpperCase();
    for (let i = 1; i < values.length; i++) {
      const rowSku = String(values[i][idxSku]).toUpperCase().trim();
      if (rowSku && rowSku === idUpper) {
        sheet.deleteRow(i + 1);
        return { sku: idUpper, deleted: true, matchedBy: 'id_as_sku' };
      }
    }
  }

  return { deleted: false };
}

function deletePlatformRecord(platOrData) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEETS.PLATFORMS);
  if (!sheet) return { deleted: false };

  const id = String((platOrData && platOrData.id) || '').trim();
  const name = String((platOrData && (platOrData.name || platOrData.id)) || '').toLowerCase().trim();

  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const idxNome = headers.findIndex(h => h === 'nome' || h.includes('plataforma'));

  if (idxId !== -1 && id) {
    for (let i = 1; i < values.length; i++) {
      const rowId = String(values[i][idxId]).trim();
      if (rowId === id || rowId.toLowerCase() === id.toLowerCase()) {
        sheet.deleteRow(i + 1);
        return { id: id, deleted: true, matchedBy: 'id' };
      }
    }
  }

  const colNome = idxNome !== -1 ? idxNome : 0;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][colNome]).toLowerCase().trim() === name) {
      sheet.deleteRow(i + 1);
      return { name: name, deleted: true, matchedBy: 'name' };
    }
  }

  return { deleted: false };
}

function deleteTaskRecord(sheetName, taskOrData) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return { deleted: false };

  const id = String((taskOrData && taskOrData.id) || '').trim();
  const sku = String((taskOrData && (taskOrData.sku || taskOrData.productId)) || '').trim().toLowerCase();
  const title = String((taskOrData && taskOrData.title) || '').trim().toLowerCase();
  const assignedTo = String((taskOrData && (taskOrData.assignedTo || taskOrData.assignedByName)) || '').trim().toLowerCase();

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { deleted: false };

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const idxSku = headers.indexOf('sku') !== -1 ? headers.indexOf('sku') : headers.findIndex(h => h.includes('descri') || h.includes('produto') || h.includes('sku'));
  const idxAssignee = headers.findIndex(h => h.includes('usuário') || h.includes('usuario') || (h.includes('atrib') && h.includes('para')));

  // 1. Prioridade absoluta: Se tem ID, busca e exclui TODAS as linhas com esse ID (de baixo para cima)
  if (idxId !== -1 && id) {
    let deletedCount = 0;
    for (let i = values.length - 1; i >= 1; i--) {
      const rowId = String(values[i][idxId]).trim();
      if (rowId && (rowId === id || String(rowId).toLowerCase() === id.toLowerCase())) {
        sheet.deleteRow(i + 1);
        deletedCount++;
      }
    }
    if (deletedCount > 0) {
      return { deleted: true, matchedBy: 'id', id: id, count: deletedCount };
    }
  }

  // 2. Se e somente se NÃO tem ID (legado), busca por SKU + Atribuído
  if (!id) {
    for (let i = 1; i < values.length; i++) {
      const rowSku = idxSku !== -1 ? String(values[i][idxSku] || '').trim().toLowerCase() : String(values[i][1] || '').trim().toLowerCase();
      const rowAssignee = idxAssignee !== -1 ? String(values[i][idxAssignee] || '').trim().toLowerCase() : String(values[i][2] || '').trim().toLowerCase();

      const matchesAssignee = !assignedTo || rowAssignee === assignedTo || !rowAssignee;

      if (sku && rowSku === sku) {
        if (matchesAssignee) {
          sheet.deleteRow(i + 1);
          return { deleted: true, matchedBy: 'sku' };
        }
      }

      if (title && rowSku === title) {
        if (matchesAssignee) {
          sheet.deleteRow(i + 1);
          return { deleted: true, matchedBy: 'title' };
        }
      }
    }
  }

  return { deleted: false };
}

function getChecklistTemplatesDataAsJson() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.CHECKLIST_TEMPLATES);
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.CHECKLIST_TEMPLATES);
    sheet.appendRow(['ID', 'Nome', 'Itens_JSON', 'AtualizadoEm']);
    styleHeader(sheet);
    return [];
  }

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const idxName = headers.findIndex(h => h.includes('nome') || h.includes('modelo'));
  const idxItems = headers.findIndex(h => h.includes('itens') || h.includes('checklist'));

  const templates = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const name = String(row[idxName !== -1 ? idxName : 1] || '').trim();
    if (!name) continue;

    const id = idxId !== -1 && row[idxId] ? String(row[idxId]).trim() : formatToFiveDigits(i);
    let items = [];
    const rawItems = row[idxItems !== -1 ? idxItems : 2];
    if (typeof rawItems === 'string' && rawItems.trim().startsWith('[')) {
      try {
        items = JSON.parse(rawItems);
      } catch (e) {
        items = [];
      }
    } else if (Array.isArray(rawItems)) {
      items = rawItems;
    }

    templates.push({
      id: id,
      name: name,
      items: Array.isArray(items) ? items : []
    });
  }

  return templates;
}

function upsertChecklistTemplate(templateData) {
  if (!templateData || !templateData.name) {
    return { error: 'Nome do modelo é obrigatório.' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.CHECKLIST_TEMPLATES);
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.CHECKLIST_TEMPLATES);
    sheet.appendRow(['ID', 'Nome', 'Itens_JSON', 'AtualizadoEm']);
    styleHeader(sheet);
  }

  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const idxName = headers.findIndex(h => h.includes('nome') || h.includes('modelo'));
  const idxItems = headers.findIndex(h => h.includes('itens') || h.includes('checklist'));
  const idxUpdated = headers.findIndex(h => h.includes('atualizado') || h.includes('data'));

  const nameToMatch = String(templateData.name || '').trim().toLowerCase();
  const idToMatch = templateData.id ? String(templateData.id).trim() : '';
  const itemsJson = JSON.stringify(Array.isArray(templateData.items) ? templateData.items : []);
  const nowStr = new Date().toISOString();

  for (let i = 1; i < values.length; i++) {
    const rowId = idxId !== -1 ? String(values[i][idxId] || '').trim() : '';
    const rowName = idxName !== -1 ? String(values[i][idxName] || '').trim().toLowerCase() : '';

    const isMatch = (idToMatch && (rowId === idToMatch || rowId.toLowerCase() === idToMatch.toLowerCase())) ||
      (rowName && rowName === nameToMatch);

    if (isMatch) {
      const rowNum = i + 1;
      if (idxName !== -1) sheet.getRange(rowNum, idxName + 1).setValue(templateData.name.trim());
      if (idxItems !== -1) sheet.getRange(rowNum, idxItems + 1).setValue(itemsJson);
      if (idxUpdated !== -1) sheet.getRange(rowNum, idxUpdated + 1).setValue(nowStr);
      return { status: 'updated', id: rowId || templateData.id, name: templateData.name.trim() };
    }
  }

  const newId = getNextFormattedId([SHEETS.CHECKLIST_TEMPLATES]);
  const newRow = [];
  const colCount = Math.max(headers.length, 4);

  for (let c = 0; c < colCount; c++) {
    if (c === idxId) newRow.push(newId);
    else if (c === (idxName !== -1 ? idxName : 1)) newRow.push(templateData.name.trim());
    else if (c === (idxItems !== -1 ? idxItems : 2)) newRow.push(itemsJson);
    else if (c === (idxUpdated !== -1 ? idxUpdated : 3)) newRow.push(nowStr);
    else newRow.push('');
  }

  sheet.appendRow(newRow);
  return { status: 'created', id: newId, name: templateData.name.trim() };
}

function deleteChecklistTemplateRecord(templateData) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEETS.CHECKLIST_TEMPLATES);
  if (!sheet) return { deleted: false };

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { deleted: false };

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const idxName = headers.findIndex(h => h.includes('nome') || h.includes('modelo'));

  const id = templateData && templateData.id ? String(templateData.id).trim() : '';
  const name = templateData && templateData.name ? String(templateData.name).trim().toLowerCase() : '';

  for (let i = 1; i < values.length; i++) {
    const rowId = idxId !== -1 ? String(values[i][idxId] || '').trim() : '';
    const rowName = idxName !== -1 ? String(values[i][idxName] || '').trim().toLowerCase() : '';

    const isMatch = (id && (rowId === id || rowId.toLowerCase() === id.toLowerCase())) ||
      (name && rowName === name);

    if (isMatch) {
      sheet.deleteRow(i + 1);
      return { deleted: true, id: rowId, name: rowName };
    }
  }

  return { deleted: false };
}

function getAnnotationsDataAsJson() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.ANNOTATIONS) || ss.getSheetByName('Anotacao') || ss.getSheetByName('Anotações');
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const rows = values.slice(1);

  // Colunas oficiais: ID, Data, Marcador, Plataforma, SKU, Pedido, Descrição, Valor
  const idxId = headers.indexOf('id');
  const idxData = headers.findIndex(h => h.includes('data'));
  const idxMarcador = headers.findIndex(h => h.includes('marcador') || h.includes('tipo'));
  const idxPlat = headers.findIndex(h => h.includes('plat'));
  const idxSku = headers.findIndex(h => h.includes('sku') || h.includes('prod'));
  const idxPedido = headers.findIndex(h => h.includes('ped'));
  const idxDescricao = headers.findIndex(h => h.includes('desc') || h.includes('obs'));
  const idxValor = headers.findIndex(h => h.includes('val') || h.includes('preco') || h.includes('preço'));
  const idxCheck = headers.findIndex(h => h === 'check' || h.includes('check') || h.includes('conclu'));

  return rows.map((r, index) => {
    let rawDate = idxData !== -1 ? r[idxData] : '';
    let formattedDate = '';
    let fullDateTime = '';

    if (rawDate instanceof Date) {
      const dd = String(rawDate.getDate()).padStart(2, '0');
      const mm = String(rawDate.getMonth() + 1).padStart(2, '0');
      const hh = String(rawDate.getHours()).padStart(2, '0');
      const min = String(rawDate.getMinutes()).padStart(2, '0');
      const ss = String(rawDate.getSeconds()).padStart(2, '0');
      formattedDate = `${dd}/${mm}`;
      fullDateTime = `${dd}/${mm} ${hh}:${min}:${ss}`;
    } else {
      const strVal = String(rawDate || '').trim();
      fullDateTime = strVal;
      if (strVal.includes('/')) {
        const datePart = strVal.split(' ')[0];
        const parts = datePart.split('/');
        if (parts.length >= 2) formattedDate = parts[0].padStart(2, '0') + '/' + parts[1].padStart(2, '0');
      } else {
        formattedDate = strVal;
      }
    }

    let rawId = (idxId !== -1 && r[idxId]) ? String(r[idxId]).trim() : '';
    let formattedId = rawId || ('anot_' + (index + 1));

    let marcadorVal = idxMarcador !== -1 && r[idxMarcador] ? String(r[idxMarcador]).trim() : '';
    let platVal = idxPlat !== -1 && r[idxPlat] ? String(r[idxPlat]).trim() : '';
    let skuVal = idxSku !== -1 && r[idxSku] ? String(r[idxSku]).trim() : '';
    let orderVal = idxPedido !== -1 && r[idxPedido] ? String(r[idxPedido]).trim() : '';
    let descVal = idxDescricao !== -1 && r[idxDescricao] ? String(r[idxDescricao]).trim() : '';
    let valStr = idxValor !== -1 && r[idxValor] !== '' && r[idxValor] !== undefined ? String(r[idxValor]).trim() : '';

    // Normalização dos 6 marcadores
    const mLower = marcadorVal.toLowerCase();
    if (mLower.includes('envio') || mLower.includes('proprio') || mLower.includes('próprio') || mLower.includes('direta')) {
      marcadorVal = 'Envio Próprio';
    } else if (mLower.includes('local')) {
      marcadorVal = 'Entrega Local';
    } else if (mLower.includes('retirada') || mLower.includes('fabrica') || mLower.includes('fábrica')) {
      marcadorVal = 'Retirada Fábrica';
    } else if (mLower.includes('pontual') || mLower.includes('manual')) {
      marcadorVal = 'Gasto Pontual';
    } else if (mLower.includes('preju')) {
      marcadorVal = 'Prejuízo';
    } else if (!marcadorVal || mLower.includes('anota')) {
      marcadorVal = 'Anotação';
    }

    if (valStr && !valStr.startsWith('R$')) {
      const num = parseFloat(valStr.replace(/[^0-9,-.]/g, '').replace(',', '.'));
      if (!isNaN(num)) {
        valStr = 'R$ ' + num.toFixed(2).replace('.', ',');
      }
    }

    let rawCheckVal = idxCheck !== -1 ? r[idxCheck] : undefined;
    let checkedBool = undefined;
    if (idxCheck !== -1) {
      const cs = String(rawCheckVal === null || rawCheckVal === undefined ? '' : rawCheckVal).trim().toLowerCase();
      checkedBool = rawCheckVal === true || cs === 'true' || cs === 'sim' || cs === 'ok' || cs === '1' || cs === 'x';
    }

    const annotObj = {
      id: formattedId,
      date: formattedDate,
      dateTime: fullDateTime || formattedDate,
      dataHora: fullDateTime || formattedDate,
      type: marcadorVal,
      marcador: marcadorVal,
      platform: platVal,
      plataforma: platVal,
      sku: skuVal,
      orderNumber: orderVal,
      pedido: orderVal,
      description: descVal,
      notes: descVal,
      observacao: descVal,
      value: valStr,
      valor: valStr
    };
    if (checkedBool !== undefined) {
      annotObj.checked = checkedBool;
    }
    return annotObj;
  });
}

function saveAnnotationRecord(annotationData) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.ANNOTATIONS) || ss.getSheetByName('Anotacao') || ss.getSheetByName('Anotações');
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.ANNOTATIONS);
    sheet.appendRow(['ID', 'Data', 'Marcador', 'Plataforma', 'SKU', 'Pedido', 'Descrição', 'Valor']);
    styleHeader(sheet);
  }

  const values = sheet.getDataRange().getValues();
  const headers = values.length > 0 ? values[0].map(h => String(h).toLowerCase().trim()) : [];
  const idxId = headers.indexOf('id');
  const targetId = annotationData.id ? String(annotationData.id).trim() : '';

  let rowIndex = -1;
  if (idxId !== -1 && targetId) {
    for (let i = 1; i < values.length; i++) {
      const rowId = String(values[i][idxId]).trim();
      if (rowId && (rowId === targetId || rowId.toLowerCase() === targetId.toLowerCase())) {
        rowIndex = i + 1;
        break;
      }
    }
  }

  const hasIdCol = idxId !== -1;
  let finalId = '';
  if (rowIndex > 0 && hasIdCol) {
    finalId = String(values[rowIndex - 1][idxId] || '').trim();
  }
  if (!finalId && targetId && !targetId.startsWith('anot_')) {
    finalId = targetId;
  }
  if (!finalId) {
    finalId = getNextFormattedId([SHEETS.ANNOTATIONS]);
  }

  let dateStr = annotationData.dateTime || annotationData.dataHora || annotationData.date || annotationData.data || '';
  if (!dateStr || dateStr.length <= 5) {
    const now = new Date();
    dateStr = Utilities.formatDate(now, Session.getScriptTimeZone() || 'America/Sao_Paulo', 'dd/MM HH:mm:ss');
  }

  let marcador = String(annotationData.marcador || annotationData.type || annotationData.tipo || 'Anotação').trim();
  const mLower = marcador.toLowerCase();
  if (mLower.includes('envio') || mLower.includes('proprio') || mLower.includes('próprio') || mLower.includes('direta')) {
    marcador = 'Envio Próprio';
  } else if (mLower.includes('local')) {
    marcador = 'Entrega Local';
  } else if (mLower.includes('retirada') || mLower.includes('fabrica') || mLower.includes('fábrica')) {
    marcador = 'Retirada Fábrica';
  } else if (mLower.includes('pontual') || mLower.includes('manual')) {
    marcador = 'Gasto Pontual';
  } else if (mLower.includes('preju')) {
    marcador = 'Prejuízo';
  } else if (!marcador || mLower.includes('anota')) {
    marcador = 'Anotação';
  }

  let platform = String(annotationData.platform || annotationData.plataforma || '').trim();
  if (!platform || platform.toLowerCase() === 'nenhuma' || platform === '-' || platform.toLowerCase() === 'nenhum') {
    platform = '-';
  }

  const sku = String(annotationData.sku || '').trim();
  const orderNumber = String(annotationData.orderNumber || annotationData.pedido || '').trim();
  const description = String(annotationData.description || annotationData.notes || annotationData.observacao || '').trim();

  let value = String(annotationData.value || annotationData.valor || '').trim();
  if (value && !value.startsWith('R$')) {
    const num = parseFloat(value.replace(/[^0-9,-.]/g, '').replace(',', '.'));
    if (!isNaN(num)) {
      value = 'R$ ' + num.toFixed(2).replace('.', ',');
    }
  }

  const idxData = headers.findIndex(h => h.includes('data'));
  const idxMarcador = headers.findIndex(h => h.includes('marcador') || h.includes('tipo'));
  const idxPlat = headers.findIndex(h => h.includes('plat'));
  const idxSku = headers.findIndex(h => h.includes('sku') || h.includes('prod'));
  const idxPedido = headers.findIndex(h => h.includes('ped'));
  const idxDescricao = headers.findIndex(h => h.includes('desc') || h.includes('obs'));
  const idxValor = headers.findIndex(h => h.includes('val') || h.includes('preco') || h.includes('preço'));
  let idxCheck = headers.findIndex(h => h === 'check' || h.includes('check') || h.includes('conclu'));
  if (idxCheck === -1 && typeof annotationData.checked === 'boolean') {
    const newColIdx = Math.max(headers.length, 8);
    sheet.getRange(1, newColIdx + 1).setValue('Check');
    styleHeader(sheet);
    headers.push('check');
    idxCheck = newColIdx;
  }
  const checkStr = annotationData.checked ? 'Sim' : '';

  if (rowIndex > 0) {
    if (idxId !== -1) sheet.getRange(rowIndex, idxId + 1).setValue(finalId);
    if (idxData !== -1) sheet.getRange(rowIndex, idxData + 1).setValue(dateStr);
    if (idxMarcador !== -1) sheet.getRange(rowIndex, idxMarcador + 1).setValue(marcador);
    if (idxPlat !== -1) sheet.getRange(rowIndex, idxPlat + 1).setValue(platform);
    if (idxSku !== -1) sheet.getRange(rowIndex, idxSku + 1).setValue(sku);
    if (idxPedido !== -1) sheet.getRange(rowIndex, idxPedido + 1).setValue(orderNumber);
    if (idxDescricao !== -1) sheet.getRange(rowIndex, idxDescricao + 1).setValue(description);
    if (idxValor !== -1) sheet.getRange(rowIndex, idxValor + 1).setValue(value);
    if (idxCheck !== -1 && typeof annotationData.checked === 'boolean') sheet.getRange(rowIndex, idxCheck + 1).setValue(checkStr);
  } else {
    let newRow = [];
    if (headers.length > 0) {
      newRow = new Array(Math.max(headers.length, idxCheck + 1)).fill('');
      if (idxId !== -1) newRow[idxId] = finalId;
      if (idxData !== -1) newRow[idxData] = dateStr;
      if (idxMarcador !== -1) newRow[idxMarcador] = marcador;
      if (idxPlat !== -1) newRow[idxPlat] = platform;
      if (idxSku !== -1) newRow[idxSku] = sku;
      if (idxPedido !== -1) newRow[idxPedido] = orderNumber;
      if (idxDescricao !== -1) newRow[idxDescricao] = description;
      if (idxValor !== -1) newRow[idxValor] = value;
      if (idxCheck !== -1) newRow[idxCheck] = checkStr;
    } else {
      newRow = [finalId, dateStr, marcador, platform, sku, orderNumber, description, value, checkStr];
    }
    sheet.appendRow(newRow);
  }

  return { status: 'success', id: finalId, date: dateStr, platform: platform };
}

function deleteAnnotationRecord(data) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.ANNOTATIONS) || ss.getSheetByName('Anotacao') || ss.getSheetByName('Anotações');
  if (!sheet) return { deleted: false };

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { deleted: false };

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const targetId = data && data.id ? String(data.id).trim() : String(data || '').trim();

  for (let i = 1; i < values.length; i++) {
    const rowId = idxId !== -1 ? String(values[i][idxId] || '').trim() : '';
    if (rowId && (rowId === targetId || String(rowId).toLowerCase() === targetId.toLowerCase())) {
      sheet.deleteRow(i + 1);
      return { deleted: true, id: targetId };
    }
  }

  return { deleted: false };
}

function getDisputesDataAsJson() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.DISPUTES) || ss.getSheetByName('Disputa');
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const rows = values.slice(1);

  const idxId = headers.indexOf('id');
  const idxPlat = headers.findIndex(h => h.includes('plat'));
  const idxData = headers.findIndex(h => h.includes('data'));
  const idxProd = headers.findIndex(h => h.includes('prod'));
  const idxPedido = headers.findIndex(h => h.includes('ped'));
  const idxDesc = headers.findIndex(h => h.includes('desc'));
  const idxObs = headers.findIndex(h => h.includes('obs'));
  const idxDev = headers.findIndex(h => h.includes('devol'));
  const idxSit = headers.findIndex(h => h.includes('situa'));
  const idxCheck = headers.findIndex(h => h === 'check' || h.includes('check') || h.includes('conclu'));

  return rows.map((r, index) => {
    let rawDate = idxData !== -1 ? r[idxData] : '';
    let formattedDate = '';
    if (rawDate instanceof Date) {
      const dd = String(rawDate.getDate()).padStart(2, '0');
      const mm = String(rawDate.getMonth() + 1).padStart(2, '0');
      formattedDate = `${dd}/${mm}`;
    } else {
      formattedDate = String(rawDate || '').trim();
    }

    const dispObj = {
      id: idxId !== -1 && r[idxId] ? String(r[idxId]).trim() : ('disp_' + (index + 1)),
      platform: idxPlat !== -1 ? String(r[idxPlat] || '').trim() : 'SH',
      date: formattedDate,
      product: idxProd !== -1 ? String(r[idxProd] || '').trim() : '',
      orderNumber: idxPedido !== -1 ? String(r[idxPedido] || '').trim() : '',
      description: idxDesc !== -1 ? String(r[idxDesc] || '').trim() : '',
      notes: idxObs !== -1 ? String(r[idxObs] || '').trim() : '',
      returnCode: idxDev !== -1 ? String(r[idxDev] || '').trim() : '',
      status: idxSit !== -1 && r[idxSit] ? String(r[idxSit] || '').trim() : 'Em Disputa'
    };
    if (idxCheck !== -1) {
      const rawC = r[idxCheck];
      const cs = String(rawC === null || rawC === undefined ? '' : rawC).trim().toLowerCase();
      dispObj.checked = rawC === true || cs === 'true' || cs === 'sim' || cs === 'ok' || cs === '1' || cs === 'x';
    }
    return dispObj;
  });
}

function upsertDisputeRecord(dispute) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.DISPUTES) || ss.getSheetByName('Disputa');
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.DISPUTES);
    sheet.appendRow(['ID', 'Plataforma', 'Data', 'Produto', 'Pedido', 'Descrição', 'Observação', 'Devolução', 'Situação', 'Check']);
    styleHeader(sheet);
  }

  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  let idxCheck = headers.findIndex(h => h === 'check' || h.includes('check') || h.includes('conclu'));
  if (idxCheck === -1 && typeof dispute.checked === 'boolean') {
    const newColIdx = Math.max(headers.length, 9);
    sheet.getRange(1, newColIdx + 1).setValue('Check');
    styleHeader(sheet);
    headers.push('check');
    idxCheck = newColIdx;
  }
  const targetId = dispute.id ? String(dispute.id).trim() : '';

  let rowIndex = -1;
  if (idxId !== -1 && targetId) {
    for (let i = 1; i < values.length; i++) {
      const rowId = String(values[i][idxId] || '').trim();
      if (rowId && (rowId === targetId || String(rowId).toLowerCase() === targetId.toLowerCase())) {
        rowIndex = i + 1;
        break;
      }
    }
  }

  const hasIdCol = idxId !== -1;
  const finalId = targetId || (hasIdCol ? getNextFormattedId([SHEETS.DISPUTES, 'Disputa']) : '');
  const checkStr = dispute.checked ? 'Sim' : '';

  const rowData = [
    dispute.platform || 'SH',
    dispute.date || '',
    dispute.product || '',
    dispute.orderNumber || '',
    dispute.description || '',
    dispute.notes || '',
    dispute.returnCode || '',
    dispute.status || 'Em Disputa'
  ];

  const fullRow = hasIdCol ? [finalId, ...rowData] : rowData;
  if (idxCheck !== -1) {
    while (fullRow.length <= idxCheck) fullRow.push('');
    fullRow[idxCheck] = checkStr;
  }

  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, fullRow.length).setValues([fullRow]);
  } else {
    sheet.appendRow(fullRow);
  }

  return { status: 'success', id: finalId };
}

function deleteDisputeRecord(disputeData) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.DISPUTES) || ss.getSheetByName('Disputa');
  if (!sheet) return { deleted: false };

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { deleted: false };

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const targetId = disputeData && disputeData.id ? String(disputeData.id).trim() : String(disputeData || '').trim();

  for (let i = 1; i < values.length; i++) {
    const rowId = idxId !== -1 ? String(values[i][idxId] || '').trim() : '';
    if (rowId && (rowId === targetId || String(rowId).toLowerCase() === targetId.toLowerCase())) {
      sheet.deleteRow(i + 1);
      return { deleted: true, id: targetId };
    }
  }

  return { deleted: false };
}

function getBillsDataAsJson() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.BILLS) || ss.getSheetByName('Contas a Pagar');
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const idxDia = headers.findIndex(h => h === 'dia' || h === 'day');
  const idxMes = headers.findIndex(h => h === 'mês' || h === 'mes' || h === 'month');
  const idxAno = headers.findIndex(h => h === 'ano' || h === 'year');
  const idxDesc = headers.findIndex(h => h === 'descrição' || h === 'descricao' || h === 'description');
  const idxValor = headers.findIndex(h => h === 'valor' || h === 'value');
  const idxStatus = headers.findIndex(h => h === 'status' || h === 'situação' || h === 'situacao');
  const idxTipo = headers.findIndex(h => h === 'categoria' || h === 'tipo' || h === 'recorrente' || h === 'recorrencia' || h === 'recurring');
  const idxPaidMonths = headers.findIndex(h => h === 'paidmonths' || h.includes('paidmonths') || h.includes('mesespagos') || h.includes('histórico') || h.includes('historico'));

  const bills = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const desc = idxDesc !== -1 ? String(row[idxDesc] || '').trim() : '';
    const day = idxDia !== -1 ? parseInt(row[idxDia], 10) : 1;
    if (!desc && isNaN(day)) continue;

    const rawTipo = idxTipo !== -1 ? String(row[idxTipo] || '').trim() : '';
    const rawTipoLower = rawTipo.toLowerCase();
    
    // Mapeia a categoria/tipo salvo exatamente como na interface
    let billType = 'pontual';
    let categoriaLabel = 'Pontual';
    if (rawTipoLower === 'mensal') { billType = 'mensal'; categoriaLabel = 'Mensal'; }
    else if (rawTipoLower === 'cartão de crédito' || rawTipoLower === 'cartao de credito' || rawTipoLower === 'cartao') { billType = 'cartao'; categoriaLabel = 'Cartão de Crédito'; }
    else if (rawTipoLower === 'boleto') { billType = 'boleto'; categoriaLabel = 'Boleto'; }
    else if (rawTipoLower === 'empréstimo' || rawTipoLower === 'emprestimo') { billType = 'emprestimo'; categoriaLabel = 'Empréstimo'; }
    else if (rawTipoLower === 'cheque') { billType = 'cheque'; categoriaLabel = 'Cheque'; }
    else if (rawTipoLower === 'pontual') { billType = 'pontual'; categoriaLabel = 'Pontual'; }
    else {
      // Detecção inteligente por nome se for legado
      const descLower = desc.toLowerCase();
      if (descLower.includes('cart') || descLower.includes('mercado pago') || descLower.includes('inter') || descLower.includes('c6') || descLower.includes('nubank')) {
        billType = 'cartao';
        categoriaLabel = 'Cartão de Crédito';
      }
      else if (descLower.includes('empr')) { billType = 'emprestimo'; categoriaLabel = 'Empréstimo'; }
      else if (descLower.includes('cheq')) { billType = 'cheque'; categoriaLabel = 'Cheque'; }
      else if (descLower.includes('boleto')) { billType = 'boleto'; categoriaLabel = 'Boleto'; }
      else if (rawTipoLower === 'sim' || rawTipoLower === 'true') { billType = 'mensal'; categoriaLabel = 'Mensal'; }
    }

    const isRecurring = billType === 'mensal' || billType === 'cartao';

    let paidMonthsData = {};
    if (idxPaidMonths !== -1 && row[idxPaidMonths]) {
      try {
        paidMonthsData = JSON.parse(String(row[idxPaidMonths]));
      } catch (e) {
        paidMonthsData = {};
      }
    }

    bills.push({
      id: idxId !== -1 && row[idxId] ? String(row[idxId]).trim() : ('bill_' + i),
      day: isNaN(day) ? 1 : day,
      month: idxMes !== -1 ? (parseInt(row[idxMes], 10) || 1) : 1,
      year: idxAno !== -1 ? (parseInt(row[idxAno], 10) || new Date().getFullYear()) : new Date().getFullYear(),
      description: desc,
      value: idxValor !== -1 ? (row[idxValor] !== '' && row[idxValor] !== null ? row[idxValor] : '') : '',
      status: idxStatus !== -1 && row[idxStatus] ? String(row[idxStatus]).trim() : 'pending',
      paidMonths: paidMonthsData,
      billType: billType,
      tipo: categoriaLabel,
      categoria: categoriaLabel,
      isRecurring: isRecurring,
      recurringType: isRecurring ? 'monthly' : 'once'
    });
  }

  return bills;
}

function upsertBillRecord(bill) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.BILLS) || ss.getSheetByName('Contas a Pagar');
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.BILLS);
    sheet.appendRow(['ID', 'Dia', 'Mês', 'Ano', 'Descrição', 'Valor', 'Status', 'Categoria', 'PaidMonths']);
    styleHeader(sheet);
  }

  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const targetId = bill && bill.id ? String(bill.id).trim() : '';

  let rowIndex = -1;
  if (idxId !== -1 && targetId) {
    for (let i = 1; i < values.length; i++) {
      const rowId = String(values[i][idxId] || '').trim();
      if (rowId && (rowId === targetId || String(rowId).toLowerCase() === targetId.toLowerCase())) {
        rowIndex = i + 1;
        break;
      }
    }
  }

  const hasIdCol = idxId !== -1;
  const finalId = targetId || (hasIdCol ? ('bill_' + Date.now()) : '');

  // Formata o nome da Categoria para gravação elegante na coluna da planilha
  let categoriaLabel = 'Pontual';
  const bt = String(bill.categoria || bill.billType || bill.tipo || '').toLowerCase();
  if (bt === 'cartao' || bt === 'cartão de crédito' || bt === 'cartao de credito') categoriaLabel = 'Cartão de Crédito';
  else if (bt === 'mensal') categoriaLabel = 'Mensal';
  else if (bt === 'boleto') categoriaLabel = 'Boleto';
  else if (bt === 'emprestimo' || bt === 'empréstimo') categoriaLabel = 'Empréstimo';
  else if (bt === 'cheque') categoriaLabel = 'Cheque';
  else if (bill.isRecurring || bill.recurringType === 'monthly') categoriaLabel = 'Mensal';

  const paidMonthsStr = (bill.paidMonths && typeof bill.paidMonths === 'object' && Object.keys(bill.paidMonths).length > 0)
    ? JSON.stringify(bill.paidMonths)
    : '';

  const hasPaidMonthsCol = headers.findIndex(h => h === 'paidmonths' || h.includes('paidmonths') || h.includes('mesespagos')) !== -1;

  const rowData = [
    bill.day || 1,
    bill.month || 1,
    bill.year || new Date().getFullYear(),
    bill.description || '',
    bill.value || '',
    bill.status || 'pending',
    categoriaLabel
  ];

  if (hasPaidMonthsCol || paidMonthsStr) {
    rowData.push(paidMonthsStr);
  }

  const fullRow = hasIdCol ? [finalId, ...rowData] : rowData;

  if (rowIndex > 0) {
    // Se a planilha ainda não tem a coluna de cabeçalho PaidMonths mas precisa salvar
    if (paidMonthsStr && !hasPaidMonthsCol && headers.length < fullRow.length) {
      sheet.getRange(1, fullRow.length).setValue('PaidMonths');
    }
    sheet.getRange(rowIndex, 1, 1, fullRow.length).setValues([fullRow]);
  } else {
    if (paidMonthsStr && !hasPaidMonthsCol && headers.length < fullRow.length) {
      sheet.getRange(1, fullRow.length).setValue('PaidMonths');
    }
    sheet.appendRow(fullRow);
  }

  return { status: 'success', id: finalId };
}

function deleteBillRecord(billData) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.BILLS) || ss.getSheetByName('Contas a Pagar');
  if (!sheet) return { deleted: false };

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return { deleted: false };

  const headers = values[0].map(h => String(h).toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const targetId = billData && billData.id ? String(billData.id).trim() : String(billData || '').trim();

  for (let i = 1; i < values.length; i++) {
    const rowId = idxId !== -1 ? String(values[i][idxId] || '').trim() : '';
    if (rowId && (rowId === targetId || String(rowId).toLowerCase() === targetId.toLowerCase())) {
      sheet.deleteRow(i + 1);
      return { deleted: true, id: targetId };
    }
  }

  return { deleted: false };
}

function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * ============================================================================
 * MÓDULO FINANCEIRO (Resumo de Marketplaces e Pedidos por Mês)
 * ============================================================================
 */

/**
 * Retorna as abas mensais disponíveis na planilha (ex: "Nov 26", "Dez 26", "Jan 27")
 */
function getAvailableFinancialSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const allSheets = ss.getSheets();
  const monthRegex = /^(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\s*\d{2}$/i;
  
  const monthSheets = [];
  allSheets.forEach(sheet => {
    const name = sheet.getName().trim();
    if (monthRegex.test(name)) {
      monthSheets.push(name);
    }
  });

  // Se não encontrou pelo regex exato, procura abas que contenham nomes de meses e ano
  if (monthSheets.length === 0) {
    allSheets.forEach(sheet => {
      const name = sheet.getName().trim();
      if (/Nov\s*26/i.test(name) || /Dez\s*26/i.test(name) || /Jan\s*27/i.test(name)) {
        monthSheets.push(name);
      }
    });
  }

  // Fallback garantido
  if (monthSheets.length === 0) {
    monthSheets.push('Nov 26');
  }

  return monthSheets;
}

/**
 * Extrai os dados de Resumo (B1:J16) e Pedidos (B154:N1010) de uma aba mensal (ex: 'Nov 26')
 */
function getFinancialDataFromMonth(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const targetName = sheetName || 'Nov 26';
  let sheet = ss.getSheetByName(targetName);

  if (!sheet) {
    // Procura por aproximação
    const all = ss.getSheets();
    sheet = all.find(s => s.getName().trim().toLowerCase() === targetName.trim().toLowerCase());
  }

  if (!sheet) {
    return {
      sheetName: targetName,
      availableSheets: getAvailableFinancialSheets(),
      resumo: [],
      pedidos: [],
      error: 'Aba não encontrada: ' + targetName
    };
  }

  // 1. EXTRAI RESUMO: B1:J16 (Linhas 1 a 16, Colunas B=2 até J=10)
  // B: Plataforma, C: Margem, D: Faturamento, E: Descontos, F: Recebido, G: Lucro Bruto, H: Comissão, I: Lucro Líquido, J: Qtd
  const resumoValues = sheet.getRange(1, 2, 16, 9).getValues();
  const resumoList = [];

  // Linha 0 (linha 1 da planilha) pode ser o título "MARKETPLACES" ou cabeçalho.
  // Vamos ler as linhas a partir de onde começa os cabeçalhos/dados
  for (let r = 0; r < resumoValues.length; r++) {
    const row = resumoValues[r];
    const plataforma = String(row[0] || '').trim();
    if (!plataforma) continue;
    if (plataforma.toUpperCase() === 'MARKETPLACES') continue;
    if (plataforma.toLowerCase() === 'plataforma') continue; // cabeçalho

    resumoList.push({
      plataforma: plataforma,
      margem: row[1],
      faturamento: row[2],
      descontos: row[3],
      recebido: row[4],
      lucroBruto: row[5],
      comissao: row[6],
      lucroLiquido: row[7],
      qtd: row[8],
      isTotal: plataforma.toUpperCase() === 'TOTAL'
    });
  }

  // 2. EXTRAI PEDIDOS: B154:N1010
  // B: Marketplace, C: Unid, D: Produto, E: Preço, F: Recebido, G: Lucro Bruto, H: Comissão, I: Lucro Liq, J: P (pago?), K: Pedido, L: Situação, M: Entrega, N: Margem
  let pedidosList = [];
  const startRow = 154;
  const numRows = Math.min(sheet.getLastRow() - startRow + 1, 857); // até linha 1010 max

  if (numRows > 0) {
    const pedidosValues = sheet.getRange(startRow, 2, numRows, 13).getValues();
    for (let i = 0; i < pedidosValues.length; i++) {
      const row = pedidosValues[i];
      const mkp = String(row[0] || '').trim();
      const prod = String(row[2] || '').trim();
      const order = String(row[9] || '').trim();

      // Pula linha de cabeçalho "Marketplace" ou "MARKETPLACES" ou linhas em branco
      if (!mkp && !prod && !order) continue;
      if (mkp.toUpperCase() === 'MARKETPLACES' || mkp.toLowerCase() === 'marketplace') continue;

      pedidosList.push({
        id: 'ped_' + (startRow + i),
        marketplace: mkp,
        unid: row[1],
        produto: prod,
        preco: row[3],
        recebido: row[4],
        lucroBruto: row[5],
        comissao: row[6],
        lucroLiquido: row[7],
        pago: row[8] === true || String(row[8]).toLowerCase() === 'true' || String(row[8]).trim() === '✔' || String(row[8]).trim() === '✓',
        pedido: order,
        situacao: String(row[10] || '').trim(),
        entrega: String(row[11] || '').trim(),
        margem: row[12]
      });
    }
  }

  return {
    sheetName: targetName,
    availableSheets: getAvailableFinancialSheets(),
    resumo: resumoList,
    pedidos: pedidosList
  };
}

/**
 * ============================================================================
 * OPERAÇÕES DA ABA FULL (PLANEJAMENTO FULL)
 * Colunas: [ID, Data, Plataforma, TotalItens, Itens_JSON, CriadoEm]
 * ============================================================================
 */
function getFullPlanningsDataAsJson() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.FULL_PLANNING) || ss.getSheetByName('Planejamento Full') || ss.getSheetByName('Planejamento_Full');
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  const headers = values[0].map(h => String(h || '').toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const idxDate = headers.indexOf('data');
  const idxPlat = headers.indexOf('plataforma');
  const idxTotal = headers.indexOf('totalitens');
  const idxItems = headers.indexOf('itens_json') !== -1 ? headers.indexOf('itens_json') : headers.indexOf('itens');
  const idxCreated = headers.indexOf('criadoem');
  const idxStatus = headers.indexOf('status');

  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const id = idxId !== -1 ? String(row[idxId] || '') : ('full_' + i);
    if (!id && !row[idxDate] && !row[idxPlat]) continue;

    let items = [];
    if (idxItems !== -1 && row[idxItems]) {
      try {
        items = typeof row[idxItems] === 'string' ? JSON.parse(row[idxItems]) : row[idxItems];
      } catch (e) {
        items = [];
      }
    }

    let dateVal = idxDate !== -1 ? row[idxDate] : '';
    if (dateVal instanceof Date) {
      const dd = String(dateVal.getDate()).padStart(2, '0');
      const mm = String(dateVal.getMonth() + 1).padStart(2, '0');
      dateVal = `${dd}/${mm}`;
    } else {
      dateVal = String(dateVal || '').trim();
      if (dateVal.includes('GMT') || (dateVal.includes('-') && dateVal.length === 10)) {
        try {
          const d = new Date(dateVal);
          if (!isNaN(d.getTime())) {
            const dd = String(d.getDate()).padStart(2, '0');
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            dateVal = `${dd}/${mm}`;
          }
        } catch (e) {}
      }
    }

    let rawStatus = idxStatus !== -1 ? String(row[idxStatus] || '').trim().toLowerCase() : '';
    let status = 'embalar';
    if (rawStatus === 'enviado' || rawStatus === 'sent' || rawStatus === 'concluido' || rawStatus === 'concluído') {
      status = 'enviado';
    }

    list.push({
      id: id,
      date: dateVal,
      platformName: idxPlat !== -1 ? String(row[idxPlat] || '') : '',
      totalItems: idxTotal !== -1 ? Number(row[idxTotal] || 0) : items.length,
      items: Array.isArray(items) ? items : [],
      createdAt: idxCreated !== -1 ? String(row[idxCreated] || '') : '',
      status: status
    });
  }

  return list;
}

function upsertFullPlanningRecord(planning) {
  if (!planning) return { status: 'error', message: 'Dados vazios' };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.FULL_PLANNING) || ss.getSheetByName('Planejamento Full') || ss.getSheetByName('Planejamento_Full');
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.FULL_PLANNING);
    sheet.appendRow(['ID', 'Data', 'Plataforma', 'TotalItens', 'Itens_JSON', 'CriadoEm', 'Status']);
    styleHeader(sheet);
  }

  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h || '').toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const idxStatus = headers.indexOf('status');

  const targetId = planning.id ? String(planning.id).trim() : '';
  const finalId = targetId || ('full_' + Date.now());
  const totalQty = (planning.items || []).reduce((acc, curr) => acc + (Number(curr.quantity) || 0), 0);
  const itemsJson = JSON.stringify(planning.items || []);
  const createdDate = planning.createdAt || new Date().toISOString();
  const statusVal = String(planning.status || 'embalar').toLowerCase();

  let foundRow = -1;
  if (idxId !== -1 && targetId) {
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][idxId]).trim() === targetId) {
        foundRow = i + 1;
        break;
      }
    }
  }

  let formattedDate = planning.date || '';
  if (formattedDate && formattedDate.length > 10 && (formattedDate.includes('GMT') || formattedDate.includes('T'))) {
    try {
      const d = new Date(formattedDate);
      if (!isNaN(d.getTime())) {
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        formattedDate = `${dd}/${mm}`;
      }
    } catch (e) {}
  }

  // Se a coluna Status não existir no cabeçalho atual da planilha, adiciona
  if (idxStatus === -1) {
    const lastCol = sheet.getLastColumn();
    sheet.getRange(1, lastCol + 1).setValue('Status');
  }

  const rowData = [
    finalId,
    formattedDate,
    planning.platformName || planning.platformId || '',
    totalQty,
    itemsJson,
    createdDate,
    statusVal
  ];

  if (foundRow > 0) {
    sheet.getRange(foundRow, 1, 1, rowData.length).setValues([rowData]);
    return { status: 'success', message: 'Planejamento Full atualizado!', id: finalId };
  } else {
    sheet.appendRow(rowData);
    return { status: 'success', message: 'Planejamento Full criado!', id: finalId };
  }
}

function deleteFullPlanningRecord(planning) {
  if (!planning) return { status: 'error', message: 'Sem dados para deletar' };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.FULL_PLANNING) || ss.getSheetByName('Planejamento Full') || ss.getSheetByName('Planejamento_Full');
  if (!sheet) return { status: 'error', message: 'Aba não encontrada' };

  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h || '').toLowerCase().trim());
  const idxId = headers.indexOf('id');
  const targetId = typeof planning === 'object' ? String(planning.id || '').trim() : String(planning).trim();

  if (idxId === -1 || !targetId) return { status: 'error', message: 'ID não fornecido' };

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idxId]).trim() === targetId) {
      sheet.deleteRow(i + 1);
      return { status: 'success', message: 'Planejamento Full excluído!' };
    }
  }

  return { status: 'error', message: 'Planejamento não encontrado para exclusão' };
}