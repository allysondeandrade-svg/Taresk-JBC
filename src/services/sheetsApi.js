/**
 * Serviço de Conexão com o Google Sheets (Apps Script Web App)
 */

// URL do Apps Script oficial da JBC Eletro
const DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycby8f8_gggTpEgxWEblfw5o4JU1OVh0CYZpmD7rhcpoMNaR-FSC87Tql3_TbIl7-GeBn/exec';

export function isDateLikeUserValue(val) {
  if (!val) return false;
  if (val instanceof Date) return true;
  const s = String(val).trim().toLowerCase();
  if (!s) return false;
  if (/^(mon|tue|wed|thu|fri|sat|sun)\b/.test(s)) return true;
  if (s.includes('gmt') || s.includes('utc') || s.includes('00:00:00') || s.includes('horário padrão') || s.includes('horario padrao')) return true;
  if (/^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(s)) return true;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return true;
  if (/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/.test(s) && /\b20\d{2}\b/.test(s)) return true;
  return false;
}

export function resolveSafeTaskUser(task, usersListOverride = null) {
  if (!task || typeof task !== 'object') return task;

  let usersList = Array.isArray(usersListOverride) ? usersListOverride : [];
  if (usersList.length === 0) {
    try {
      const savedUsers = localStorage.getItem('taresk_users');
      if (savedUsers) usersList = JSON.parse(savedUsers);
    } catch { }
  }

  const findUserName = (raw) => {
    if (!raw || isDateLikeUserValue(raw)) return '';
    const s = String(raw).trim();
    const lower = s.toLowerCase();
    if (!s || lower === 'colaborador' || lower === 'desconhecido' || lower === 'não atribuído' || lower === 'nao atribuido') return '';

    const matched = usersList.find(u => {
      if (!u) return false;
      const uId = String(u.id || '').trim().toLowerCase();
      const uName = String(u.name || '').trim().toLowerCase();
      const uEmail = String(u.email || '').trim().toLowerCase();
      return (uId && uId === lower) || (uName && uName === lower) || (uEmail && uEmail === lower);
    });
    if (matched?.name) return String(matched.name).trim();

    if (lower === 'user_master' || lower.includes('master')) {
      const admin = usersList.find(u => u && (u.role === 'premium_admin' || String(u.name || '').toLowerCase().includes('allyson')));
      return admin?.name || 'Allyson';
    }

    if (lower.startsWith('user_')) {
      const clean = s.replace(/^user_/i, '').replace(/_40.*$/i, '').replace(/@.*$/, '').replace(/_+/g, ' ').trim();
      if (clean && !isDateLikeUserValue(clean)) {
        const approx = usersList.find(u => u?.name && (u.name.toLowerCase().includes(clean.toLowerCase()) || clean.toLowerCase().includes(u.name.toLowerCase())));
        if (approx?.name) return approx.name;
        return clean.split(' ').map(w => w ? w.charAt(0).toUpperCase() + w.slice(1) : '').join(' ');
      }
      return '';
    }

    return s;
  };

  // Prioriza assignedTo (que vem da coluna Usuário da planilha ou do seletor Atribuir Para) antes de assignedByName
  const resolvedName = findUserName(task.assignedTo) || findUserName(task.assignedByName) || '';
  const safeAssignedTo = isDateLikeUserValue(task.assignedTo) ? resolvedName : (task.assignedTo || resolvedName);
  const safeAssignedByName = resolvedName || (isDateLikeUserValue(task.assignedByName) ? '' : (task.assignedByName || ''));

  // Normalização estrita de Tipo / Marcador / ProductId:
  // Tarefa Simples NUNCA pode virar Produto só porque a planilha preencheu productId ou sku
  const rawType = String(task.type || '').trim().toLowerCase();
  const rawMarcador = String(task.marcador || '').trim().toLowerCase();
  let normalizedType = task.type || '';
  let normalizedMarcador = task.marcador || '';
  let normalizedProductId = task.productId;
  let normalizedSku = task.sku;

  if (rawMarcador === 'simples' || rawType === 'simple' || rawType === 'simples' || rawType === 'special' || rawType === 'especial') {
    normalizedType = rawType === 'special' || rawType === 'especial' ? 'special' : 'simple';
    normalizedMarcador = 'Simples';
    normalizedProductId = null;
    normalizedSku = '';
  } else if (rawMarcador === 'recorrente' || rawType === 'recurrent' || rawType === 'recorrente') {
    normalizedType = 'recurrent';
    normalizedMarcador = 'Recorrente';
  } else if (rawMarcador === 'produto' || rawType === 'product_catalog' || rawType === 'produto' || rawType === 'cadastro') {
    normalizedType = 'product_catalog';
    normalizedMarcador = 'Produto';
  }

  const rawStatus = String(task.status || '').trim().toLowerCase();
  const isCompletedStatus = rawStatus === 'completed' || rawStatus === 'concluída' || rawStatus === 'concluida';

  return {
    ...task,
    type: normalizedType || task.type,
    marcador: normalizedMarcador || task.marcador,
    productId: normalizedProductId,
    sku: normalizedSku,
    completedAt: isCompletedStatus ? (task.completedAt || '') : '',
    assignedTo: safeAssignedTo,
    assignedByName: safeAssignedByName || safeAssignedTo || ''
  };
}

// Fila FIFO por ID de tarefa para impedir que requisições simultâneas (ex: marcar checkbox + finalizar tarefa)
// cheguem fora de ordem no Google Apps Script e sobrescrevam 'Concluída' de volta para 'Atual'
const taskRequestQueues = new Map();

function enqueueTaskRequest(taskKey, taskFn) {
  const key = String(taskKey || '__global_task__');
  const prev = taskRequestQueues.get(key) || Promise.resolve();
  const next = prev.catch(() => {}).then(() => taskFn());
  taskRequestQueues.set(key, next);
  next.finally(() => {
    if (taskRequestQueues.get(key) === next) {
      taskRequestQueues.delete(key);
    }
  });
  return next;
}

export const SheetsApi = {
  getUrl: () => localStorage.getItem('taresk_sheets_api_url') || DEFAULT_APPS_SCRIPT_URL,
  setUrl: (url) => localStorage.setItem('taresk_sheets_api_url', url.trim()),

  /**
   * Baixa todos os dados da planilha Google (Tarefas, Produtos, Usuários, Precificações)
   */
  async fetchAllData() {
    const url = this.getUrl();
    if (!url) return null;

    try {
      const resp = await fetch(`${url}?action=getAllData&_t=${Date.now()}`, {
        cache: 'no-store'
      });
      const json = await resp.json();
      if (json.status === 'success') {
        return json.data;
      }
      console.warn('Erro ao carregar dados do Sheets:', json.message);
      return null;
    } catch (err) {
      console.error('Falha de rede ao conectar com Google Apps Script:', err);
      return null;
    }
  },

  /**
   * Sincroniza uma tarefa criada/editada diretamente na planilha (enfileirado em ordem FIFO por ID)
   */
  async syncTask(task) {
    const url = this.getUrl();
    if (!url) return false;

    const cleanTask = resolveSafeTaskUser(task);

    return enqueueTaskRequest(cleanTask?.id, async () => {
      try {
        await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({
            action: 'saveTask',
            data: cleanTask
          })
        });
        return true;
      } catch (err) {
        console.error('Erro ao sincronizar tarefa com Sheets:', err);
        return false;
      }
    });
  },

  /**
   * Sincroniza um produto cadastrado ou atualizado
   */
  async syncProduct(product) {
    const url = this.getUrl();
    if (!url) return false;

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'saveProduct',
          data: product
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao sincronizar produto com Sheets:', err);
      return false;
    }
  },

  /**
   * Comprime uma imagem PNG/JPG no navegador (máx 600px, JPEG 0.8) e envia ao Apps Script
   * para salvar no Google Drive e retornar apenas o link curto de miniatura.
   */
  async uploadProductImage(file, sku = 'produto') {
    const url = this.getUrl();
    if (!url) throw new Error('URL do Google Apps Script não configurada.');

    const compressToJpegBase64 = (imgFile) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 600;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          const base64Data = dataUrl.split(',')[1];
          resolve(base64Data);
        };
        img.onerror = reject;
        img.src = ev.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(imgFile);
    });

    const base64Data = await compressToJpegBase64(file);
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        action: 'uploadProductImage',
        data: {
          sku,
          mimeType: 'image/jpeg',
          base64Data
        }
      })
    });
    const json = await resp.json();
    const uploadedUrl = json?.result?.url || json?.data?.url || json?.url;
    if (json.status === 'success' && uploadedUrl) {
      return uploadedUrl;
    }
    throw new Error(json?.result?.error || json?.message || 'Falha ao enviar imagem para o Google Drive.');
  },

  /**
   * Busca os Tipos de Embalagem cadastrados na aba Embalagens da planilha
   */
  async getPackagingTypes() {
    const url = this.getUrl();
    if (!url) return null;
    try {
      const resp = await fetch(`${url}?action=getPackagingTypes&_t=${Date.now()}`);
      const json = await resp.json();
      if (json.status === 'success' && Array.isArray(json.data)) {
        return json.data;
      }
      return null;
    } catch (err) {
      console.error('Erro ao buscar embalagens do Sheets:', err);
      return null;
    }
  },

  /**
   * Salva ou atualiza um Tipo de Embalagem na aba Embalagens da planilha
   */
  async savePackagingType(pkg) {
    const url = this.getUrl();
    if (!url) return false;
    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ action: 'savePackagingType', data: pkg })
      });
      return true;
    } catch (err) {
      console.error('Erro ao salvar embalagem no Sheets:', err);
      return false;
    }
  },

  /**
   * Remove um Tipo de Embalagem da aba Embalagens da planilha
   */
  async deletePackagingType(pkgOrId) {
    const url = this.getUrl();
    if (!url) return false;
    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ action: 'deletePackagingType', data: pkgOrId })
      });
      return true;
    } catch (err) {
      console.error('Erro ao excluir embalagem no Sheets:', err);
      return false;
    }
  },

  /**
   * Exclui uma tarefa ativa (enfileirado em ordem FIFO por ID)
   */
  async deleteTask(taskOrId) {
    const url = this.getUrl();
    if (!url) return false;

    const payloadData = typeof taskOrId === 'object'
      ? {
          id: taskOrId.id,
          sku: taskOrId.sku || taskOrId.productId || taskOrId.title,
          title: taskOrId.title,
          productId: taskOrId.productId,
          assignedTo: taskOrId.assignedTo,
          assignedByName: taskOrId.assignedByName
        }
      : { id: taskOrId, sku: taskOrId, title: taskOrId };

    return enqueueTaskRequest(payloadData?.id, async () => {
      try {
        await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({
            action: 'deleteTask',
            data: payloadData
          })
        });
        return true;
      } catch (err) {
        console.error('Erro ao excluir tarefa no Sheets:', err);
        return false;
      }
    });
  },

  /**
   * Finaliza uma tarefa (enfileirado em ordem FIFO por ID com retry automático até 3x)
   */
  async finishTask(task, onProgress = null) {
    const url = this.getUrl();
    if (!url) return false;

    const cleanTask = resolveSafeTaskUser(task);

    return enqueueTaskRequest(cleanTask?.id, async () => {
      const maxAttempts = 3;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          if (onProgress) {
            onProgress(attempt === 1 ? 'Gravando informação no Google Sheets...' : `Tentando novamente (${attempt}/${maxAttempts})...`);
          }
          const resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({
              action: 'finishTask',
              data: cleanTask
            })
          });
          if (resp.ok) {
            try {
              const json = await resp.json();
              if (json && json.status === 'error') {
                throw new Error(json.message || 'Erro no Apps Script');
              }
            } catch (parseErr) {
              // Se resposta não for JSON estrito mas HTTP 200, considera sucesso
            }
            return true;
          }
          throw new Error(`HTTP ${resp.status}`);
        } catch (err) {
          console.error(`Erro ao finalizar tarefa no Sheets (tentativa ${attempt}/${maxAttempts}):`, err);
          if (attempt < maxAttempts) {
            await new Promise(r => setTimeout(r, 800 * attempt));
          }
        }
      }
      return false;
    });
  },

  /**
   * Reativa uma tarefa finalizada (enfileirado em ordem FIFO por ID)
   */
  async unfinishTask(task) {
    const url = this.getUrl();
    if (!url) return false;

    const cleanTask = resolveSafeTaskUser(task);

    return enqueueTaskRequest(cleanTask?.id, async () => {
      try {
        await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({
            action: 'unfinishTask',
            data: cleanTask
          })
        });
        return true;
      } catch (err) {
        console.error('Erro ao reativar tarefa no Sheets:', err);
        return false;
      }
    });
  },

  /**
   * Sincroniza / atualiza tarefa finalizada (enfileirado em ordem FIFO por ID)
   */
  async syncCompletedTask(task) {
    const url = this.getUrl();
    if (!url) return false;

    const cleanTask = resolveSafeTaskUser(task);

    return enqueueTaskRequest(cleanTask?.id, async () => {
      try {
        await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({
            action: 'saveCompletedTask',
            data: cleanTask
          })
        });
        return true;
      } catch (err) {
        console.error('Erro ao atualizar tarefa finalizada no Sheets:', err);
        return false;
      }
    });
  },

  /**
   * Exclui tarefa finalizada
   */
  async deleteCompletedTask(taskOrId) {
    const url = this.getUrl();
    if (!url) return false;

    const payloadData = typeof taskOrId === 'object'
      ? {
          id: taskOrId.id,
          sku: taskOrId.sku || taskOrId.productId || taskOrId.title,
          title: taskOrId.title,
          productId: taskOrId.productId,
          assignedTo: taskOrId.assignedTo,
          assignedByName: taskOrId.assignedByName
        }
      : { id: taskOrId, sku: taskOrId, title: taskOrId };

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'deleteCompletedTask',
          data: payloadData
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao excluir tarefa concluída no Sheets:', err);
      return false;
    }
  },

  /**
   * Exclui um produto da planilha (envia id, sku e título para garantir exclusão perfeita)
   */
  async deleteProduct(prodOrId) {
    const url = this.getUrl();
    if (!url) return false;

    const payloadData = typeof prodOrId === 'object' && prodOrId !== null
      ? {
          id: prodOrId.id,
          sku: prodOrId.sku || prodOrId.id,
          title: prodOrId.title || prodOrId.product || prodOrId.nome || ''
        }
      : { id: prodOrId, sku: prodOrId };

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'deleteProduct',
          data: payloadData
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao excluir produto no Sheets:', err);
      return false;
    }
  },

  /**
   * Salva ou atualiza um usuário (Nome, Email, Senha, Cargo)
   */
  async syncUser(user) {
    const url = this.getUrl();
    if (!url) return false;

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'saveUser',
          data: user
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao salvar usuário no Sheets:', err);
      return false;
    }
  },

  /**
   * Exclui um usuário da planilha
   */
  async deleteUser(userId) {
    const url = this.getUrl();
    if (!url) return false;

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'deleteUser',
          data: { id: userId }
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao excluir usuário no Sheets:', err);
      return false;
    }
  },

  /**
   * Salva ou atualiza uma plataforma (Shopee, ML, etc)
   */
  async syncPlatform(platform) {
    const url = this.getUrl();
    if (!url) return false;

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'savePlatform',
          data: platform
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao salvar plataforma no Sheets:', err);
      return false;
    }
  },

  /**
   * Exclui uma plataforma da planilha
   */
  async deletePlatform(platformId) {
    const url = this.getUrl();
    if (!url) return false;

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'deletePlatform',
          data: { id: platformId }
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao excluir plataforma no Sheets:', err);
      return false;
    }
  },

  /**
   * Sincronização em lote de todas as coleções
   */
  async syncAllBatch(tasks, products, users, platforms) {
    const url = this.getUrl();
    if (!url) return false;

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'syncAllData',
          data: { tasks, products, users, platforms }
        })
      });
      return true;
    } catch (err) {
      console.error('Erro na sincronização em lote com Sheets:', err);
      return false;
    }
  },

  /**
   * Salva um Modelo de Checklist na planilha Google
   */
  async saveChecklistTemplate(template) {
    const url = this.getUrl();
    if (!url) return false;

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'saveChecklistTemplate',
          data: template
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao salvar modelo de checklist no Sheets:', err);
      return false;
    }
  },

  /**
   * Exclui um Modelo de Checklist da planilha Google
   */
  async deleteChecklistTemplate(templateOrId) {
    const url = this.getUrl();
    if (!url) return false;

    const payload = typeof templateOrId === 'object'
      ? templateOrId
      : { id: templateOrId };

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'deleteChecklistTemplate',
          data: payload
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao excluir modelo de checklist no Sheets:', err);
      return false;
    }
  },

  /**
   * Salva ou atualiza uma Anotação na aba 'Anotação' da planilha Google
   */
  async saveAnnotation(annotation) {
    const url = this.getUrl();
    if (!url) return false;

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'saveAnnotation',
          data: annotation
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao salvar anotação no Sheets:', err);
      return false;
    }
  },

  /**
   * Exclui uma Anotação da aba 'Anotação' da planilha Google
   */
  async deleteAnnotation(annotationOrId) {
    const url = this.getUrl();
    if (!url) return false;

    const payload = typeof annotationOrId === 'object' ? annotationOrId : { id: annotationOrId };

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'deleteAnnotation',
          data: payload
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao excluir anotação no Sheets:', err);
      return false;
    }
  },

  /**
   * Sincroniza (salva ou atualiza) uma disputa na aba Disputas
   */
  async syncDispute(dispute) {
    const url = this.getUrl();
    if (!url) return false;

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'saveDispute',
          data: dispute
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao sincronizar disputa no Sheets:', err);
      return false;
    }
  },

  /**
   * Exclui uma disputa da planilha
   */
  async deleteDispute(disputeOrId) {
    const url = this.getUrl();
    if (!url) return false;

    const payload = typeof disputeOrId === 'object' ? disputeOrId : { id: disputeOrId };

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'deleteDispute',
          data: payload
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao excluir disputa no Sheets:', err);
      return false;
    }
  },

  /**
   * Salva ou atualiza uma Conta a Pagar na planilha
   */
  async syncBill(bill) {
    const url = this.getUrl();
    if (!url) return false;

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'saveBill',
          data: bill
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao salvar conta no Sheets:', err);
      return false;
    }
  },

  /**
   * Exclui uma Conta a Pagar da planilha
   */
  async deleteBill(billOrId) {
    const url = this.getUrl();
    if (!url) return false;

    const payload = typeof billOrId === 'object' ? billOrId : { id: billOrId };

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'deleteBill',
          data: payload
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao excluir conta no Sheets:', err);
      return false;
    }
  },

  /**
   * Carrega os dados Financeiros (Resumo B1:J16 e Pedidos B154:N1010) de uma aba mensal (ex: 'Nov 26')
   */
  async fetchFinancialData(monthSheet = 'Nov 26') {
    const url = this.getUrl();
    if (!url) return null;

    try {
      const resp = await fetch(`${url}?action=getFinancialData&monthSheet=${encodeURIComponent(monthSheet)}&_t=${Date.now()}`, {
        cache: 'no-store'
      });
      const json = await resp.json();
      if (json.status === 'success' && json.data) {
        return json.data;
      }
      return null;
    } catch (err) {
      console.warn('Erro ao carregar dados financeiros via GET, tentando POST fallback:', err);
      try {
        const resp2 = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({
            action: 'getFinancialData',
            data: { monthSheet }
          })
        });
        const json2 = await resp2.json();
        if (json2.status === 'success' && json2.result) {
          return json2.result;
        }
      } catch (e2) {
        console.error('Erro no fallback financeiro:', e2);
      }
      return null;
    }
  },

  /**
   * Retorna a lista de abas mensais disponíveis na planilha (ex: ["Nov 26", "Dez 26", "Jan 27"])
   */
  async fetchFinancialSheets() {
    const url = this.getUrl();
    if (!url) return ['Nov 26'];

    try {
      const resp = await fetch(`${url}?action=getFinancialSheets&_t=${Date.now()}`, {
        cache: 'no-store'
      });
      const json = await resp.json();
      if (json.status === 'success' && Array.isArray(json.data) && json.data.length > 0) {
        return json.data;
      }
      return ['Nov 26'];
    } catch (err) {
      return ['Nov 26'];
    }
  },

  /**
   * Busca todos os planejamentos Full da planilha Google
   */
  async fetchFullPlannings() {
    const url = this.getUrl();
    if (!url) return [];

    try {
      const resp = await fetch(`${url}?action=getFullPlannings&_t=${Date.now()}`, {
        cache: 'no-store'
      });
      const json = await resp.json();
      if (json.status === 'success' && Array.isArray(json.data)) {
        return json.data;
      }
      return [];
    } catch (err) {
      console.error('Erro ao buscar planejamentos Full do Sheets:', err);
      return [];
    }
  },

  /**
   * Sincroniza / salva um planejamento Full no Google Sheets
   */
  async saveFullPlanning(planning) {
    const url = this.getUrl();
    if (!url) return false;

    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'saveFullPlanning',
          data: planning
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao salvar Planejamento Full no Sheets:', err);
      return false;
    }
  },

  /**
   * Exclui um planejamento Full no Google Sheets
   */
  async deleteFullPlanning(planningOrId) {
    const url = this.getUrl();
    if (!url) return false;

    try {
      const payload = typeof planningOrId === 'object' ? planningOrId : { id: planningOrId };
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          action: 'deleteFullPlanning',
          data: payload
        })
      });
      return true;
    } catch (err) {
      console.error('Erro ao excluir Planejamento Full no Sheets:', err);
      return false;
    }
  }
};
