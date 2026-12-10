import React, { useState, useEffect, useCallback, useRef } from 'react';
import Header from './components/Header';
import LoginScreen from './components/LoginScreen';
import TasksView from './components/TasksView';
import ProductsCatalogView from './components/ProductsCatalogView';
import PricingView from './components/PricingView';
import ContasView from './components/ContasView';
import NewTaskModal from './components/NewTaskModal';
import ChecklistModal from './components/ChecklistModal';
import DopamineCelebrationModal from './components/DopamineCelebrationModal';
import CompletedTasksView from './components/CompletedTasksView';
import SettingsModal, { APP_THEMES } from './components/SettingsModal';
import MobileAppView from './components/MobileAppView';
import AnnotationModal from './components/AnnotationModal';
import DisputesView from './components/DisputesView';
import AnnotationsView from './components/AnnotationsView';
import ConciliacaoView from './components/ConciliacaoView';
import FullPlanningView from './components/FullPlanningView';
import { NotificationService } from './services/notificationService';
import { SheetsApi, resolveSafeTaskUser } from './services/sheetsApi';
import {
  INITIAL_USERS,
  INITIAL_PRODUCTS,
  INITIAL_TASKS,
  INITIAL_PLATFORMS,
  DEFAULT_CHECKLIST_ITEMS
} from './data/initialData';

export default function App() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(null);

  // Controle de exibição Mobile vs Desktop
  const checkIfMobile = () => {
    if (typeof window === 'undefined') return false;
    const isMobileHash = window.location.hash.toLowerCase().includes('mobile');
    if (isMobileHash) return true;
    const savedPref = localStorage.getItem('taresk_view_mode');
    if (savedPref === 'mobile') return true;
    if (savedPref === 'desktop') return false;
    
    // Detecção por largura de tela e userAgent (dispositivos móveis Android/iPhone)
    const isSmallScreen = window.innerWidth <= 900;
    const isMobileUserAgent = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    return isSmallScreen || isMobileUserAgent;
  };

  const [isMobileMode, setIsMobileMode] = useState(checkIfMobile);

  useEffect(() => {
    const handleResize = () => {
      const savedPref = localStorage.getItem('taresk_view_mode');
      if (!savedPref) {
        setIsMobileMode(checkIfMobile());
      }
    };

    const handleHashChange = () => {
      const isHashMobile = window.location.hash.toLowerCase().includes('mobile');
      if (isHashMobile) {
        setIsMobileMode(true);
        localStorage.setItem('taresk_view_mode', 'mobile');
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);


  // Carrega estado persistente do localStorage para não perder edições
  const [users, setUsers] = useState(() => {
    const saved = localStorage.getItem('taresk_users');
    return saved ? JSON.parse(saved) : INITIAL_USERS;
  });

  const [platforms, setPlatforms] = useState(() => {
    const saved = localStorage.getItem('taresk_platforms');
    return saved ? JSON.parse(saved) : INITIAL_PLATFORMS;
  });

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('taresk_current_user');
      if (saved) return JSON.parse(saved);
      // Se não houver usuário salvo ainda (primeira vez ou mobile), inicializa com Allyson ou Master
      const defaultUser = INITIAL_USERS.find(u => u.name.toLowerCase().includes('allyson')) || INITIAL_USERS[0];
      if (defaultUser) {
        localStorage.setItem('taresk_current_user', JSON.stringify(defaultUser));
        return defaultUser;
      }
      return null;
    } catch (e) {
      return INITIAL_USERS[0] || null;
    }
  });

  const [products, setProducts] = useState(() => {
    const parseNum = (v) => {
      if (typeof v === 'number') return isNaN(v) ? 0 : v;
      if (!v) return 0;
      const s = String(v).replace(/[^0-9,-.]/g, '').trim();
      if (s.includes('.') && s.includes(',')) return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
      if (s.includes(',')) return parseFloat(s.replace(',', '.')) || 0;
      return parseFloat(s) || 0;
    };
    const saved = localStorage.getItem('taresk_products');
    if (!saved) return INITIAL_PRODUCTS;
    try {
      const list = JSON.parse(saved);
      if (Array.isArray(list)) {
        return list.map(p => ({
          ...p,
          cost: parseNum(p.cost),
          width: parseNum(p.width),
          length: parseNum(p.length),
          height: parseNum(p.height),
          weight: parseNum(p.weight)
        }));
      }
      return INITIAL_PRODUCTS;
    } catch {
      return INITIAL_PRODUCTS;
    }
  });

  const [tasks, setTasks] = useState(() => {
    try {
      const saved = localStorage.getItem('taresk_tasks');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.map(t => resolveSafeTaskUser(t));
      }
    } catch { }
    return INITIAL_TASKS;
  });

  // Controle temporário em memória (15s) de tarefas excluídas/criadas localmente
  // (NÃO bloqueia permanentemente via localStorage — a Planilha Google é sempre a fonte da verdade)
  const deletedTaskTimestampsRef = useRef({});
  const createdTaskTimestampsRef = useRef({});
  const lastAutoSyncRef = useRef(0);

  // Limpa qualquer bloqueio antigo preso no localStorage de versões anteriores
  useEffect(() => {
    try {
      localStorage.removeItem('taresk_deleted_task_ids');
    } catch { }
  }, []);

  const [completedTasks, setCompletedTasks] = useState(() => {
    try {
      const saved = localStorage.getItem('taresk_completed_tasks');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.map(t => resolveSafeTaskUser(t));
      }
    } catch { }
    return [];
  });


  const [annotations, setAnnotations] = useState(() => {
    const saved = localStorage.getItem('taresk_annotations');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { return []; }
    }
    return [];
  });

  const [disputes, setDisputes] = useState(() => {
    const saved = localStorage.getItem('taresk_disputes');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { return []; }
    }
    // Dados iniciais de exemplo conforme imagem de referência
    return [
      { id: 'disp_00001', platform: 'SH', date: '06/10', product: 'ET 4 Band Dupla', orderNumber: '260910NPVMRD39', description: 'Vidro Quebrado', notes: '', returnCode: '', status: 'Em Disputa' },
      { id: 'disp_00002', platform: 'SH', date: '04/10', product: 'CH 40X80', orderNumber: '26092602CW990RN', description: '', notes: '', returnCode: '', status: 'Disputa Perdida' },
      { id: 'disp_00003', platform: 'SH', date: '04/10', product: 'et 4 Dupla', orderNumber: '260918B32DYCSQ', description: 'Vidro Quebrado', notes: '', returnCode: '26092602CW990RN', status: 'Em Disputa' },
      { id: 'disp_00004', platform: 'SH', date: '02/10', product: 'ET 2 Band', orderNumber: '2609057YPE2F2X', description: 'Vidro Quebrado', notes: 'Shopee Izabela', returnCode: '', status: 'Em Disputa' },
      { id: 'disp_00005', platform: 'SH', date: '24/09', product: 'CH 40X80', orderNumber: '260910KP2896FJ', description: 'Avariado', notes: '', returnCode: '2609190DHVYU2TS', status: 'Em Disputa' },
      { id: 'disp_00006', platform: 'SH', date: '23/09', product: 'ET 6 Dupla', orderNumber: '260913UTT598KH', description: 'Vidro Quebrado', notes: '', returnCode: '2609200HSYTJM7T', status: 'Em Disputa' },
      { id: 'disp_00007', platform: 'SH', date: '20/09', product: 'ET 2 Band', orderNumber: '26090575W9Q48V', description: 'Vidro Quebrado', notes: 'Shopee Izabela', returnCode: '2609130UUNKKM3J', status: 'Em Disputa' },
      { id: 'disp_00008', platform: 'SH', date: '28/08', product: 'ET 3 Band', orderNumber: '260814BPWCYYPP', description: 'Vidro Quebrado', notes: 'Shopee Izabela', returnCode: '2608210UWRR6MQ8', status: 'Disputa Ganha' },
      { id: 'disp_00009', platform: 'SH', date: '28/08', product: 'ET 3 Band', orderNumber: '260814APR11917', description: 'Vidro Quebrado', notes: 'Shopee Izabela', returnCode: '2608200SVGTQKUQ', status: 'Em Disputa' }
    ];
  });

  // Contas a Pagar (Aba Contas)
  const [bills, setBills] = useState(() => {
    const saved = localStorage.getItem('taresk_bills');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { return []; }
    }
    return [
      { id: 'bill_1', day: 5, month: 11, year: 2026, description: 'Boleto Grenada', value: '', status: 'pending' },
      { id: 'bill_2', day: 16, month: 11, year: 2026, description: 'Conta de Água', value: '', status: 'pending' }
    ];
  });

  // Planejamento Full (Aba Full)
  const [fullPlannings, setFullPlannings] = useState(() => {
    const saved = localStorage.getItem('taresk_full_plannings');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { return []; }
    }
    return [];
  });

  useEffect(() => {
    localStorage.setItem('taresk_full_plannings', JSON.stringify(fullPlannings));
  }, [fullPlannings]);

  const [appTheme, setAppTheme] = useState(() => {
    const saved = localStorage.getItem('taresk_app_theme');
    if (saved === 'dark') return 'dark';
    return 'light';
  });

  useEffect(() => {
    if (appTheme === 'dark') {
      document.documentElement.classList.add('dark-mode');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark-mode');
      document.documentElement.setAttribute('data-theme', 'light');
    }
  }, [appTheme]);

  // Lista padrão de checklist editável nas Configurações (Foto 2)
  const [defaultChecklist, setDefaultChecklist] = useState(() => {
    const saved = localStorage.getItem('taresk_default_checklist');
    return saved ? JSON.parse(saved) : DEFAULT_CHECKLIST_ITEMS;
  });

  // Modelos de Checklist sincronizados com a planilha
  const [checklistTemplates, setChecklistTemplates] = useState(() => {
    try {
      const saved = localStorage.getItem('taresk_checklist_templates');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // Ordem personalizada das abas configurável nas Configurações
  const [tabsOrder, setTabsOrder] = useState(() => {
    try {
      const saved = localStorage.getItem('taresk_tabs_order');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [
      { id: 'tarefas', label: 'Tarefas' },
      { id: 'produtos', label: 'Produtos' },
      { id: 'anotacoes', label: 'Anotações' },
      { id: 'full', label: 'Full' },
      { id: 'disputas', label: 'Disputas' },
      { id: 'precificadora', label: 'Precificadora' },
      { id: 'contas', label: 'Contas' },
      { id: 'conciliacao', label: 'Financeiro' }
    ];
  });

  const handleUpdateTabsOrder = (newOrder) => {
    setTabsOrder(newOrder);
    try {
      localStorage.setItem('taresk_tabs_order', JSON.stringify(newOrder));
    } catch (e) {}
  };

  // Aba ativa: 'tarefas', 'cadastro', 'precificadora', 'relatorio', 'tarefas_concluidas'
  const [activeTab, setActiveTab] = useState('tarefas');

  // Modais
  const [isNewTaskModalOpen, setIsNewTaskModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isAnnotationModalOpen, setIsAnnotationModalOpen] = useState(false);
  const [activeChecklistTask, setActiveChecklistTask] = useState(null);
  const [celebratingTask, setCelebratingTask] = useState(null); // Tarefa em celebração dopaminérgica

  // Sincronização localStorage
  useEffect(() => {
    localStorage.setItem('taresk_users', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    localStorage.setItem('taresk_platforms', JSON.stringify(platforms));
  }, [platforms]);

  useEffect(() => {
    localStorage.setItem('taresk_products', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem('taresk_tasks', JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem('taresk_completed_tasks', JSON.stringify(completedTasks));
  }, [completedTasks]);

  useEffect(() => {
    localStorage.setItem('taresk_default_checklist', JSON.stringify(defaultChecklist));
  }, [defaultChecklist]);

  useEffect(() => {
    localStorage.setItem('taresk_checklist_templates', JSON.stringify(checklistTemplates));
  }, [checklistTemplates]);

  useEffect(() => {
    localStorage.setItem('taresk_disputes', JSON.stringify(disputes));
  }, [disputes]);

  useEffect(() => {
    localStorage.setItem('taresk_annotations', JSON.stringify(annotations));
  }, [annotations]);

  useEffect(() => {
    localStorage.setItem('taresk_bills', JSON.stringify(bills));
    // Dispara checagem de notificações ao alterar contas (exclusivo para Allyson)
    NotificationService.checkAndNotifyBills(bills, currentUser);
  }, [bills, currentUser]);

  // Checagem periódica diária de notificações de contas a pagar (a cada 30 minutos em background)
  useEffect(() => {
    NotificationService.checkAndNotifyBills(bills, currentUser);
    const interval = setInterval(() => {
      NotificationService.checkAndNotifyBills(bills, currentUser);
    }, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, [bills, currentUser]);

  // Rastreia timestamps das tarefas modificadas localmente recentemente para o polling não sobrescrever com dados antigos do Sheets
  const localTaskUpdatesRef = useRef({});
  // Rastreia os IDs de tarefas conhecidas para detectar novas tarefas atribuídas ao usuário
  const knownTaskIdsRef = useRef(new Set());
  const isInitialTasksLoadedRef = useRef(false);

  // Inicializa o conjunto de IDs de tarefas conhecidas com as tarefas salvas no localStorage
  useEffect(() => {
    if (tasks && tasks.length > 0 && knownTaskIdsRef.current.size === 0) {
      tasks.forEach(t => {
        if (t?.id) knownTaskIdsRef.current.add(String(t.id));
      });
      isInitialTasksLoadedRef.current = true;
    }
  }, []);

  // Carrega e atualiza dados do Google Sheets
  const refreshFromSheets = useCallback(async (showIndicator = false) => {
    if (!SheetsApi.getUrl()) return;
    if (showIndicator) setIsSyncing(true);

    try {
      const data = await SheetsApi.fetchAllData();
      if (data) {
        if (Array.isArray(data.tasks)) {
          const sanitizedAllTasks = data.tasks
            .filter(t => {
              if (!t) return false;
              const hasRealContent = Boolean(
                (t.sku && String(t.sku).trim()) ||
                (t.productId && String(t.productId).trim()) ||
                (t.assignedTo && String(t.assignedTo).trim()) ||
                (t.dueDate && String(t.dueDate).trim()) ||
                (t.title && String(t.title).trim() && !/^Tarefa \d+$/.test(String(t.title).trim()))
              );
              return hasRealContent;
            })
            .map(t => {
              let chk = t.checklist;
              let mp = t.marketplaces;
              if (typeof chk === 'string') {
                try { chk = JSON.parse(chk); } catch (e) { chk = []; }
              }
              if (!Array.isArray(chk) && typeof t.notes === 'string' && t.notes.startsWith('[')) {
                try { chk = JSON.parse(t.notes); } catch (e) { }
              }
              if (typeof mp === 'string') {
                try { mp = JSON.parse(mp); } catch (e) { mp = {}; }
              }
              const cleanUserTask = resolveSafeTaskUser(t, (Array.isArray(data.users) && data.users.length > 0) ? data.users : users);
              return {
                ...cleanUserTask,
                checklist: Array.isArray(chk) ? chk : [],
                marketplaces: (mp && typeof mp === 'object') ? mp : {}
              };
            });

          // Separa tarefas concluídas (Status === 'completed' ou 'Concluída')
          const incomingCompleted = sanitizedAllTasks.filter(t => 
            t.status === 'completed' || t.status === 'Concluída' || t.status === 'concluida'
          );

          // Separa tarefas ativas (Status !== 'completed')
          const incomingActive = sanitizedAllTasks.filter(t => 
            t.status !== 'completed' && t.status !== 'Concluída' && t.status !== 'concluida'
          );

          // Atualiza lista de concluídas (e mescla com completedTasks antigas caso existam)
          setCompletedTasks(prevCompleted => {
            const latestUsersList = (Array.isArray(data.users) && data.users.length > 0) ? data.users : users;
            const completedFromCompletedSheet = Array.isArray(data.completedTasks)
              ? data.completedTasks.map(ct => resolveSafeTaskUser(ct, latestUsersList))
              : [];
            const allCompletedSources = [...incomingCompleted, ...completedFromCompletedSheet];
            const seen = new Set();
            const mergedCompleted = [];
            allCompletedSources.forEach(ct => {
              const strId = String(ct.id || '');
              if (!strId || !seen.has(strId)) {
                if (strId) seen.add(strId);
                mergedCompleted.push({ ...ct, status: 'completed' });
              }
            });
            try {
              localStorage.setItem('taresk_completed_tasks', JSON.stringify(mergedCompleted));
            } catch (e) {}
            return mergedCompleted;
          });

          // Espelha exatamente a planilha como fonte da verdade, protegendo apenas ações locais dos últimos 15 segundos
          setTasks(prevTasks => {
            const now = Date.now();
            const OPTIMISTIC_WINDOW_MS = 15000;
            const incomingIds = new Set(incomingActive.map(t => String(t.id)));
            const completedIds = new Set(incomingCompleted.map(t => String(t.id)));

            // Expira marcas temporárias com mais de 15 segundos
            Object.keys(deletedTaskTimestampsRef.current).forEach(k => {
              if (now - deletedTaskTimestampsRef.current[k] > OPTIMISTIC_WINDOW_MS) {
                delete deletedTaskTimestampsRef.current[k];
              }
            });
            Object.keys(createdTaskTimestampsRef.current).forEach(k => {
              if (now - createdTaskTimestampsRef.current[k] > OPTIMISTIC_WINDOW_MS) {
                delete createdTaskTimestampsRef.current[k];
              }
            });

            // Ignora somente tarefas que acabaram de ser excluídas neste dispositivo (< 15s)
            const activeIncoming = incomingActive.filter(inc => {
              const strId = String(inc.id || '');
              const deletedAt = deletedTaskTimestampsRef.current[strId] || 0;
              return !(deletedAt && (now - deletedAt < OPTIMISTIC_WINDOW_MS));
            });

            // Notifica o usuário se novas tarefas forem atribuídas a ele via sincronização do Sheets
            if (isInitialTasksLoadedRef.current) {
              activeIncoming.forEach(incomingTask => {
                const strId = String(incomingTask.id);
                if (!knownTaskIdsRef.current.has(strId)) {
                  NotificationService.notifyTaskAssigned(incomingTask, currentUser, data.users || users);
                  knownTaskIdsRef.current.add(strId);
                }
              });
            } else {
              activeIncoming.forEach(incomingTask => {
                if (incomingTask.id) knownTaskIdsRef.current.add(String(incomingTask.id));
              });
              isInitialTasksLoadedRef.current = true;
            }

            // 1. Tarefas da planilha têm autoridade total, exceto edições locais ainda em envio (< 15s)
            const updatedIncoming = activeIncoming.map(incomingTask => {
              const strId = String(incomingTask.id || '');
              const localMatch = prevTasks.find(pt => pt.id && strId && String(pt.id) === strId);
              const lastLocalUpdate = localMatch ? (localTaskUpdatesRef.current[localMatch.id] || localTaskUpdatesRef.current[strId] || 0) : 0;
              if (localMatch && (now - lastLocalUpdate < OPTIMISTIC_WINDOW_MS)) {
                return localMatch;
              }
              return incomingTask;
            });

            // 2. Preserva localmente APENAS tarefas recém-criadas nos últimos 15s que ainda estão chegando na planilha
            const pendingLocalTasks = prevTasks.filter(pt => {
              const strId = String(pt.id || '');
              if (deletedTaskTimestampsRef.current[strId]) return false;
              if (completedIds.has(strId)) return false;
              if (incomingIds.has(strId)) return false;
              const createdAt = createdTaskTimestampsRef.current[strId] || 0;
              return createdAt > 0 && (now - createdAt < OPTIMISTIC_WINDOW_MS);
            });

            const merged = [...pendingLocalTasks, ...updatedIncoming];
            try {
              localStorage.setItem('taresk_tasks', JSON.stringify(merged));
            } catch (e) {
              console.error('Erro ao salvar tarefas no localStorage:', e);
            }
            return merged;
          });
        }
        if (Array.isArray(data.products) && data.products.length > 0) {
          const parseNum = (v) => {
            if (typeof v === 'number') return isNaN(v) ? 0 : v;
            if (!v) return 0;
            const s = String(v).replace(/[^0-9,-.]/g, '').trim();
            if (s.includes('.') && s.includes(',')) return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
            if (s.includes(',')) return parseFloat(s.replace(',', '.')) || 0;
            return parseFloat(s) || 0;
          };

          const sanitizedProducts = data.products.map(p => {
            const rawCost = parseNum(p.cost);
            const factoryPrice = parseNum(p.factoryPrice || p.precoFabrica);
            const packaging = parseNum(p.packaging || p.embalagem);
            // Preço = Preço Fábrica + Embalagem (se houver essas colunas na planilha)
            const computedCost = (factoryPrice > 0 || packaging > 0) ? (factoryPrice + packaging) : rawCost;

            return {
              ...p,
              cost: computedCost,
              factoryPrice: factoryPrice,
              packaging: packaging,
              width: parseNum(p.width),
              length: parseNum(p.length),
              height: parseNum(p.height),
              weight: parseNum(p.weight),
              channelPrices: p.channelPrices && typeof p.channelPrices === 'object' ? p.channelPrices : {}
            };
          });
          setProducts(sanitizedProducts);
        }
        if (Array.isArray(data.users) && data.users.length > 0) setUsers(data.users);
        if (Array.isArray(data.platforms) && data.platforms.length > 0) setPlatforms(data.platforms);
        if (Array.isArray(data.checklistTemplates) && data.checklistTemplates.length > 0) {
          setChecklistTemplates(data.checklistTemplates);
        }
        if (Array.isArray(data.disputes)) {
          let localDisputeChecks = {};
          try {
            localDisputeChecks = JSON.parse(localStorage.getItem('taresk_disputes_checked') || '{}');
          } catch { }
          const mergedDisputes = data.disputes.map(d => {
            const idKey = String(d.id || '');
            const hasSheetCheck = typeof d.checked === 'boolean';
            const checkedVal = hasSheetCheck ? d.checked : Boolean(localDisputeChecks[idKey]);
            return { ...d, checked: checkedVal };
          });
          setDisputes(mergedDisputes);
        }
        if (Array.isArray(data.annotations)) {
          let localAnnotChecks = {};
          try {
            localAnnotChecks = JSON.parse(localStorage.getItem('taresk_annotations_checked') || '{}');
          } catch { }
          const mergedAnnotations = data.annotations.map(a => {
            const idKey = String(a.id || '');
            const hasSheetCheck = typeof a.checked === 'boolean';
            const checkedVal = hasSheetCheck ? a.checked : Boolean(localAnnotChecks[idKey]);
            return { ...a, checked: checkedVal };
          });
          setAnnotations(mergedAnnotations);
        }
        if (Array.isArray(data.bills)) {
          // Deduplica por id e preserva qualquer conta recente
          const seenBillIds = new Set();
          const cleanBills = [];
          for (const b of data.bills) {
            const bIdStr = String(b.id || '');
            if (!bIdStr || !seenBillIds.has(bIdStr)) {
              if (bIdStr) seenBillIds.add(bIdStr);
              cleanBills.push(b);
            }
          }
          setBills(cleanBills);
        }
        if (Array.isArray(data.fullPlannings)) {
          // Formata e sanitiza os itens de full plannings
          // Mescla com o estado local/localStorage para preservar status 'enviado' caso a planilha ainda não tenha a coluna ou retorne vazio
          let localMap = new Map();
          try {
            const rawSaved = localStorage.getItem('taresk_full_plannings');
            if (rawSaved) {
              const parsed = JSON.parse(rawSaved);
              if (Array.isArray(parsed)) {
                parsed.forEach(p => {
                  if (p && p.id) localMap.set(String(p.id), p);
                });
              }
            }
          } catch (e) {}

          const sanitizedFull = data.fullPlannings.map(fp => {
            let dStr = fp.date || '';
            if (dStr && (dStr.includes('GMT') || dStr.includes('T'))) {
              try {
                const d = new Date(dStr);
                if (!isNaN(d.getTime())) {
                  const dd = String(d.getDate()).padStart(2, '0');
                  const mm = String(d.getMonth() + 1).padStart(2, '0');
                  dStr = `${dd}/${mm}`;
                }
              } catch (e) {}
            }
            const localMatch = localMap.get(String(fp.id));
            let finalStatus = String(fp.status || '').toLowerCase().trim();
            // Se na planilha veio vazio ou 'embalar', mas localmente já foi marcado como 'enviado', preserva 'enviado'
            if ((!finalStatus || finalStatus === 'embalar') && localMatch && String(localMatch.status).toLowerCase() === 'enviado') {
              finalStatus = 'enviado';
            }
            if (!finalStatus) finalStatus = 'embalar';

            return {
              ...fp,
              date: dStr,
              status: finalStatus,
              sentAt: fp.sentAt || (localMatch ? localMatch.sentAt : undefined),
              items: Array.isArray(fp.items) ? fp.items : []
            };
          });
          setFullPlannings(sanitizedFull);
        }
        setLastSyncTime(new Date());
      }
    } catch (e) {
      console.warn('Erro ao atualizar do Sheets:', e);
    } finally {
      if (showIndicator) setIsSyncing(false);
    }
  }, []);

  // Carrega os dados da planilha ao iniciar, ao voltar para a aba/janela e periodicamente a cada 25s (apenas se a aba estiver visível)
  useEffect(() => {
    refreshFromSheets(true);
    lastAutoSyncRef.current = Date.now();

    const triggerSafeSync = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastAutoSyncRef.current < 8000) return;
      lastAutoSyncRef.current = now;
      refreshFromSheets(false);
    };

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        lastAutoSyncRef.current = Date.now();
        refreshFromSheets(false);
      }
    }, 25000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerSafeSync();
      }
    };

    const handleManualEventRefresh = () => {
      lastAutoSyncRef.current = Date.now();
      refreshFromSheets(false);
    };

    window.addEventListener('focus', triggerSafeSync);
    window.addEventListener('taresk:refresh', handleManualEventRefresh);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', triggerSafeSync);
      window.removeEventListener('taresk:refresh', handleManualEventRefresh);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refreshFromSheets]);

  // Handlers de Autenticação
  const handleLogin = (user) => {
    setCurrentUser(user);
    if (user) {
      localStorage.setItem('taresk_current_user', JSON.stringify(user));
    }
    setActiveTab('tarefas');
    refreshFromSheets(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('taresk_current_user');
    setCurrentUser(null);
  };

  // Handlers de Tarefas com Sincronização Imediata
  const handleCreateTask = async (newTask) => {
    const now = Date.now();
    const safeNewTask = resolveSafeTaskUser(newTask, users);
    localTaskUpdatesRef.current[safeNewTask.id] = now;
    if (safeNewTask?.id) {
      const strId = String(safeNewTask.id);
      knownTaskIdsRef.current.add(strId);
      createdTaskTimestampsRef.current[strId] = now;
      delete deletedTaskTimestampsRef.current[strId];
    }
    setTasks(prev => {
      const updated = [safeNewTask, ...prev];
      try {
        localStorage.setItem('taresk_tasks', JSON.stringify(updated));
      } catch (e) { }
      return updated;
    });

    // Notifica o usuário atribuído sobre a nova tarefa criada
    NotificationService.notifyTaskAssigned(safeNewTask, currentUser, users);

    await SheetsApi.syncTask(safeNewTask);
  };

  const handleDuplicateTask = (taskToDuplicate) => {
    const now = Date.now();
    const newId = 'task_' + now;
    localTaskUpdatesRef.current[newId] = now;
    createdTaskTimestampsRef.current[newId] = now;

    // Clona os checklists gerando novos ids para os itens
    const clonedChecklist = Array.isArray(taskToDuplicate.checklist)
      ? taskToDuplicate.checklist.map((item, idx) => ({
          ...item,
          id: `item_${Date.now()}_${idx}`,
          completed: false // inicia desmarcado para a nova tarefa duplicada
        }))
      : [];

    // Clona os marketplaces resetando o progresso para a nova tarefa
    const clonedMarketplaces = {};
    if (taskToDuplicate.marketplaces && typeof taskToDuplicate.marketplaces === 'object') {
      Object.keys(taskToDuplicate.marketplaces).forEach(key => {
        const orig = taskToDuplicate.marketplaces[key];
        clonedMarketplaces[key] = {
          ...orig,
          u: false,
          o: false,
          active: false,
          status: 'pending'
        };
      });
    }

    const duplicatedTask = {
      ...taskToDuplicate,
      id: newId,
      title: taskToDuplicate.title ? `${taskToDuplicate.title} (Cópia)` : 'Tarefa Copiada',
      status: 'in_progress',
      completedAt: null,
      finishedTimestamp: null,
      checklist: clonedChecklist,
      marketplaces: clonedMarketplaces,
      createdAt: new Date().toISOString()
    };

    setTasks(prev => [duplicatedTask, ...prev]);
    SheetsApi.syncTask(duplicatedTask);
  };

  const handleToggleMarketplace = (taskId, channelKey, btnType) => {
    localTaskUpdatesRef.current[taskId] = Date.now();
    setTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        const currentChannel = t.marketplaces?.[channelKey] || { box: false, rocket: false, pie: false, u: false, o: false, p: false, active: false };
        const updatedVal = !currentChannel[btnType];
        
        // Mapeamento bidirecional retrocompatível:
        // box <-> u, rocket <-> o, pie <-> p
        const updatedChannel = {
          ...currentChannel,
          [btnType]: updatedVal
        };

        if (btnType === 'box' || btnType === 'u') {
          updatedChannel.box = updatedVal;
          updatedChannel.u = updatedVal;
        } else if (btnType === 'rocket' || btnType === 'o') {
          updatedChannel.rocket = updatedVal;
          updatedChannel.o = updatedVal;
        } else if (btnType === 'pie' || btnType === 'p') {
          updatedChannel.pie = updatedVal;
          updatedChannel.p = updatedVal;
        }

        const isBoxDone = Boolean(updatedChannel.box || updatedChannel.u);
        const isRocketDone = Boolean(updatedChannel.rocket || updatedChannel.o);
        const isPieDone = Boolean(updatedChannel.pie || updatedChannel.p);

        updatedChannel.active = isBoxDone && isRocketDone && isPieDone;
        updatedChannel.status = updatedChannel.active ? 'published' : 'pending';

        const updatedTask = {
          ...t,
          marketplaces: {
            ...t.marketplaces,
            [channelKey]: updatedChannel
          }
        };
        SheetsApi.syncTask(updatedTask);
        return updatedTask;
      }
      return t;
    }));
  };

  const handleToggleChecklistItem = (taskId, itemId) => {
    localTaskUpdatesRef.current[taskId] = Date.now();
    setTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        const updatedChecklist = t.checklist.map(item => {
          if (item.id === itemId) {
            return { ...item, completed: !item.completed };
          }
          return item;
        });

        const updatedTask = { ...t, checklist: updatedChecklist };
        if (activeChecklistTask && activeChecklistTask.id === taskId) {
          setActiveChecklistTask(updatedTask);
        }
        SheetsApi.syncTask(updatedTask);
        return updatedTask;
      }
      return t;
    }));
  };

  const handleAddChecklistItem = (taskId, label) => {
    localTaskUpdatesRef.current[taskId] = Date.now();
    setTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        const newItem = {
          id: `item_${Date.now()}`,
          label,
          completed: false
        };
        const updatedTask = {
          ...t,
          checklist: [...(t.checklist || []), newItem]
        };
        if (activeChecklistTask && activeChecklistTask.id === taskId) {
          setActiveChecklistTask(updatedTask);
        }
        SheetsApi.syncTask(updatedTask);
        return updatedTask;
      }
      return t;
    }));
  };

  const handleUpdateTaskChecklist = (taskId, newChecklist) => {
    localTaskUpdatesRef.current[taskId] = Date.now();
    setTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        const updatedTask = {
          ...t,
          checklist: newChecklist
        };
        if (activeChecklistTask && activeChecklistTask.id === taskId) {
          setActiveChecklistTask(updatedTask);
        }
        SheetsApi.syncTask(updatedTask);
        return updatedTask;
      }
      return t;
    }));
  };

  const handleSaveChecklistTemplate = (newTemplate) => {
    setChecklistTemplates(prev => {
      const filtered = prev.filter(tmpl => tmpl.name.toLowerCase() !== newTemplate.name.toLowerCase());
      return [...filtered, newTemplate];
    });
    SheetsApi.saveChecklistTemplate(newTemplate);
  };

  const handleDeleteChecklistTemplate = (templateId) => {
    setChecklistTemplates(prev => prev.filter(t => t.id !== templateId));
    SheetsApi.deleteChecklistTemplate(templateId);
  };

  const handleReassignTask = (taskId, newAssigneeId) => {
    localTaskUpdatesRef.current[taskId] = Date.now();
    setTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        const updated = resolveSafeTaskUser({
          ...t,
          assignedTo: newAssigneeId,
          assignedByName: ''
        }, users);
        NotificationService.notifyTaskAssigned(updated, currentUser, users);
        SheetsApi.syncTask(updated);
        return updated;
      }
      return t;
    }));
  };

  // Handlers para Editar e Excluir Tarefas Ativas
  const handleUpdateTask = (id, updatedFields) => {
    const strId = String(id);
    const now = Date.now();
    localTaskUpdatesRef.current[id] = now;
    localTaskUpdatesRef.current[strId] = now;
    setTasks(prev => prev.map(t => {
      if (String(t.id) === strId || t.id === id) {
        const isReassigned = updatedFields.assignedTo && updatedFields.assignedTo !== t.assignedTo;
        const updated = resolveSafeTaskUser({
          ...t,
          ...updatedFields
        }, users);
        if (isReassigned) {
          NotificationService.notifyTaskAssigned(updated, currentUser, users);
        }
        SheetsApi.syncTask(updated);
        return updated;
      }
      return t;
    }));
  };

  const handleDeleteTask = (taskOrId) => {
    const id = typeof taskOrId === 'object' ? taskOrId.id : taskOrId;
    const strId = String(id || '');
    if (strId) {
      delete localTaskUpdatesRef.current[id];
      delete localTaskUpdatesRef.current[strId];
      delete createdTaskTimestampsRef.current[strId];
      deletedTaskTimestampsRef.current[strId] = Date.now();
    }

    setTasks(prev => {
      const filtered = prev.filter(t => !(t.id === id || String(t.id) === strId));
      try {
        localStorage.setItem('taresk_tasks', JSON.stringify(filtered));
      } catch (e) { }
      return filtered;
    });
    SheetsApi.deleteTask(taskOrId);
  };

  // Handlers para Tarefas Finalizadas / Concluídas
  const [savingTaskModal, setSavingTaskModal] = useState({
    isOpen: false,
    isSaving: false,
    step: '',
    progress: 0,
    error: '',
    finishedTask: null
  });
  const [allysonEditOthersEnabled, setAllysonEditOthersEnabled] = useState(false);

  const isAllysonUser = String(currentUser?.name || '').toLowerCase().includes('allyson');

  const isTaskOwnedByCurrentUser = (task) => {
    if (!currentUser?.name || !task) return true;
    const me = String(currentUser.name).trim().toLowerCase();
    const owner = String(task.assignedTo || task.responsible || task.user || '').trim().toLowerCase();
    return !owner || owner === me;
  };

  const canModifyTask = (task) => {
    if (isTaskOwnedByCurrentUser(task)) return true;
    if (isAllysonUser && allysonEditOthersEnabled) return true;
    if (isAllysonUser) {
      alert('Esta tarefa pertence a outro usuário. Clique em "Liberar Edição (Outros Usuários)" no topo para poder editar sem risco de conflito.');
    }
    return false;
  };

  // Trava do navegador enquanto estiver salvando a conclusão no Google Sheets
  useEffect(() => {
    if (!savingTaskModal.isSaving) return;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = 'Salvamento em andamento. Não feche a página enquanto está salvando.';
      return e.returnValue;
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [savingTaskModal.isSaving]);

  const visibleTasks = isAllysonUser ? tasks : tasks.filter(isTaskOwnedByCurrentUser);
  const visibleCompletedTasks = isAllysonUser ? completedTasks : completedTasks.filter(isTaskOwnedByCurrentUser);
  const visibleUsers = isAllysonUser
    ? users
    : users.filter(u => String(u.name || '').trim().toLowerCase() === String(currentUser?.name || '').trim().toLowerCase());

  const executeFinishTaskSync = async (finishedTask) => {
    setSavingTaskModal({
      isOpen: true,
      isSaving: true,
      step: 'Gravando informação no Google Sheets...',
      progress: 65,
      error: '',
      finishedTask
    });

    const ok = await SheetsApi.finishTask(finishedTask, (msg) => {
      setSavingTaskModal(prev => ({ ...prev, step: msg, progress: 75 }));
    });

    if (ok) {
      setSavingTaskModal({
        isOpen: true,
        isSaving: false,
        step: 'Confirmado na planilha!',
        progress: 100,
        error: '',
        finishedTask
      });
      setTimeout(() => {
        setSavingTaskModal({ isOpen: false, isSaving: false, step: '', progress: 0, error: '', finishedTask: null });
        setCelebratingTask(finishedTask);
      }, 350);
    } else {
      setSavingTaskModal({
        isOpen: true,
        isSaving: false,
        step: 'Não foi possível confirmar o salvamento no Google Sheets.',
        progress: 65,
        error: 'Verifique sua conexão e clique em Tentar novamente para garantir que a tarefa não volte para Atual.',
        finishedTask
      });
    }
  };

  const handleFinishTask = (taskToFinish) => {
    if (!canModifyTask(taskToFinish)) return;

    setSavingTaskModal({
      isOpen: true,
      isSaving: true,
      step: 'Calculando pontuação...',
      progress: 30,
      error: '',
      finishedTask: null
    });

    const now = new Date();
    const completedDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    // Calcula pontuação da tarefa finalizada estritamente por Data Concluída vs Data Prevista:
    // - 2 dias antes ou mais: 7 pontos
    // - Dia anterior (1 dia antes): 6 pontos
    // - Dia previsto (mesmo dia): 5 pontos
    // - Dia seguinte (1 dia de atraso): 2 pontos
    // - A partir do 3º dia (2 dias ou mais de atraso): 1 ponto
    let calculatedScore = 5;
    try {
      const [d, m] = String(taskToFinish.dueDate || '').split('/').map(Number);
      if (d && m) {
        const dueDay = new Date(now.getFullYear(), m - 1, d);
        const compDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        let diffDays = Math.round((compDay - dueDay) / (1000 * 60 * 60 * 24));
        if (diffDays < -180) diffDays += 365;
        else if (diffDays > 180) diffDays -= 365;

        if (diffDays <= -2) calculatedScore = 7;
        else if (diffDays === -1) calculatedScore = 6;
        else if (diffDays === 0) calculatedScore = 5;
        else if (diffDays === 1) calculatedScore = 2;
        else calculatedScore = 1;
      }
    } catch (e) {}

    const rawType = String(taskToFinish.type || '').trim().toLowerCase();
    const rawMarcador = String(taskToFinish.marcador || '').trim().toLowerCase();
    const isExplicitSimple = rawMarcador === 'simples' || rawType === 'simple' || rawType === 'simples' || rawType === 'special' || rawType === 'especial';
    const isRecurrent = rawMarcador === 'recorrente' || rawType === 'recurrent' || rawType === 'recorrente';
    const isProduct = !isExplicitSimple && !isRecurrent && (
      rawMarcador === 'produto' ||
      rawType === 'product_catalog' ||
      rawType === 'produto' ||
      (taskToFinish.productId && String(taskToFinish.productId) !== 'null') ||
      (taskToFinish.sku && taskToFinish.sku !== taskToFinish.title)
    );
    const marcador = isRecurrent ? 'Recorrente' : (isProduct ? 'Produto' : 'Simples');

    const finishedTask = resolveSafeTaskUser({
      ...taskToFinish,
      id: taskToFinish.id, // Preserva exatamente o mesmo ID
      type: isExplicitSimple ? 'simple' : (isRecurrent ? 'recurrent' : 'product_catalog'),
      productId: isProduct ? (taskToFinish.productId || taskToFinish.sku || null) : null,
      sku: isProduct ? (taskToFinish.sku || taskToFinish.productId || '') : '',
      status: 'completed',
      completedAt: completedDate,
      finishedTimestamp: Date.now(),
      score: calculatedScore,
      marcador: marcador,
      descricao: isProduct ? (taskToFinish.sku || taskToFinish.title || taskToFinish.productId || '') : (taskToFinish.title || taskToFinish.sku || '')
    }, users);

    if (taskToFinish?.id) {
      const strId = String(taskToFinish.id);
      const nowTs = Date.now();
      localTaskUpdatesRef.current[taskToFinish.id] = nowTs;
      localTaskUpdatesRef.current[strId] = nowTs;
      deletedTaskTimestampsRef.current[strId] = nowTs;
      delete createdTaskTimestampsRef.current[strId];
    }

    setTasks(prev => prev.filter(t => t.id !== taskToFinish.id));
    setCompletedTasks(prev => [finishedTask, ...prev]);

    executeFinishTaskSync(finishedTask);

    // Se for Tarefa Recorrente, agenda automaticamente o próximo ciclo na lista de tarefas ativas
    if (taskToFinish.type === 'recurrent') {
      const freq = taskToFinish.recurrence?.frequency || 'semanal';
      const nextDate = new Date();

      if (freq === 'diaria') {
        nextDate.setDate(nextDate.getDate() + 1);
      } else if (freq === 'seg_sex') {
        nextDate.setDate(nextDate.getDate() + 1);
        // Se cair no sábado (6), pula para segunda (+2)
        if (nextDate.getDay() === 6) nextDate.setDate(nextDate.getDate() + 2);
        // Se cair no domingo (0), pula para segunda (+1)
        else if (nextDate.getDay() === 0) nextDate.setDate(nextDate.getDate() + 1);
      } else if (freq === 'quinzenal') {
        nextDate.setDate(nextDate.getDate() + 15);
      } else if (freq === 'mensal') {
        nextDate.setMonth(nextDate.getMonth() + 1);
      } else {
        // semanal: adiciona 7 dias por padrão
        nextDate.setDate(nextDate.getDate() + 7);
      }

      const formattedNextDue = `${String(nextDate.getDate()).padStart(2, '0')}/${String(nextDate.getMonth() + 1).padStart(2, '0')}`;
      const nextTaskId = 'task_' + Date.now();

      // Clona subtarefas com status não concluído
      const resetChecklist = Array.isArray(taskToFinish.checklist)
        ? taskToFinish.checklist.map((item, idx) => ({
            ...item,
            id: `rec_${Date.now()}_${idx}`,
            completed: false
          }))
        : [];

      // Clona marketplaces com status pendente
      const resetMarketplaces = {};
      if (taskToFinish.marketplaces && typeof taskToFinish.marketplaces === 'object') {
        Object.keys(taskToFinish.marketplaces).forEach(k => {
          const orig = taskToFinish.marketplaces[k];
          resetMarketplaces[k] = {
            ...orig,
            u: false,
            o: false,
            active: false,
            status: 'pending'
          };
        });
      }

      const nextRecurrentTask = {
        ...taskToFinish,
        id: nextTaskId,
        status: 'in_progress',
        dueDate: formattedNextDue,
        completedAt: null,
        finishedTimestamp: null,
        checklist: resetChecklist,
        marketplaces: resetMarketplaces,
        createdAt: new Date().toISOString()
      };

      localTaskUpdatesRef.current[nextTaskId] = Date.now();
      createdTaskTimestampsRef.current[nextTaskId] = Date.now();
      setTimeout(() => {
        setTasks(prev => [nextRecurrentTask, ...prev]);
        SheetsApi.syncTask(nextRecurrentTask);
      }, 500);
    }
  };

  const handleUnfinishTask = (taskToReactivate) => {
    if (!canModifyTask(taskToReactivate)) return;
    const now = Date.now();
    const reactivated = resolveSafeTaskUser({
      ...taskToReactivate,
      status: 'in_progress',
      completedAt: null
    }, users);

    if (reactivated?.id) {
      const strId = String(reactivated.id);
      createdTaskTimestampsRef.current[strId] = now;
      localTaskUpdatesRef.current[strId] = now;
      delete deletedTaskTimestampsRef.current[strId];
    }

    setCompletedTasks(prev => prev.filter(t => t.id !== taskToReactivate.id));
    setTasks(prev => [reactivated, ...prev]);

    SheetsApi.unfinishTask(reactivated);
  };

  const handleDeleteCompletedTask = (taskOrId) => {
    const id = typeof taskOrId === 'object' ? taskOrId.id : taskOrId;
    setCompletedTasks(prev => prev.filter(t => {
      if (t.id === id) return false;
      if (typeof taskOrId === 'object' && taskOrId.sku && t.sku === taskOrId.sku && t.assignedTo === taskOrId.assignedTo) {
        return false;
      }
      return true;
    }));
    SheetsApi.deleteCompletedTask(taskOrId);
  };

  const handleUpdateCompletedTask = (id, updatedFields) => {
    setCompletedTasks(prev => prev.map(t => {
      if (t.id === id) {
        const updated = { ...t, ...updatedFields };
        SheetsApi.syncCompletedTask(updated);
        return updated;
      }
      return t;
    }));
  };

  // Handler de Anotações (Foto 1 e 2 - Salva na aba Anotação da Planilha)
  const handleSaveAnnotation = async (annotationData) => {
    return await SheetsApi.saveAnnotation(annotationData);
  };

  // Handlers para Anotações
  const handleAddAnnotation = async (newAnnotation) => {
    setAnnotations(prev => [newAnnotation, ...prev]);
    await SheetsApi.saveAnnotation(newAnnotation);
  };

  const handleUpdateAnnotation = async (id, updatedFields) => {
    if (typeof updatedFields?.checked === 'boolean') {
      try {
        const saved = JSON.parse(localStorage.getItem('taresk_annotations_checked') || '{}');
        saved[String(id)] = updatedFields.checked;
        localStorage.setItem('taresk_annotations_checked', JSON.stringify(saved));
      } catch { }
    }
    setAnnotations(prev => {
      const updated = prev.map(a => String(a.id) === String(id) ? { ...a, ...updatedFields } : a);
      const target = updated.find(a => String(a.id) === String(id));
      if (target) SheetsApi.saveAnnotation(target);
      return updated;
    });
  };

  const handleDeleteAnnotation = async (id) => {
    setAnnotations(prev => prev.filter(a => String(a.id) !== String(id)));
    await SheetsApi.deleteAnnotation(id);
  };

  // Handlers de Disputas (Aba Disputas)
  const handleAddDispute = async (newDispute) => {
    setDisputes(prev => [newDispute, ...prev]);
    await SheetsApi.syncDispute(newDispute);
  };

  const handleUpdateDispute = async (id, updatedFields) => {
    if (typeof updatedFields?.checked === 'boolean') {
      try {
        const saved = JSON.parse(localStorage.getItem('taresk_disputes_checked') || '{}');
        saved[String(id)] = updatedFields.checked;
        localStorage.setItem('taresk_disputes_checked', JSON.stringify(saved));
      } catch { }
    }
    setDisputes(prev => {
      const updated = prev.map(d => String(d.id) === String(id) ? { ...d, ...updatedFields } : d);
      const target = updated.find(d => String(d.id) === String(id));
      if (target) SheetsApi.syncDispute(target);
      return updated;
    });
  };

  const handleDeleteDispute = async (disputeOrId) => {
    const id = typeof disputeOrId === 'object' ? disputeOrId.id : disputeOrId;
    setDisputes(prev => prev.filter(d => d.id !== id));
    await SheetsApi.deleteDispute(disputeOrId);
  };

  // Handlers de Contas a Pagar (Aba Contas)
  const handleAddBill = async (newBill) => {
    setBills(prev => [...prev, newBill]);
    await SheetsApi.syncBill(newBill);
  };

  const handleUpdateBill = async (id, updatedFields) => {
    setBills(prev => {
      const updated = prev.map(b => b.id === id ? { ...b, ...updatedFields } : b);
      const target = updated.find(b => b.id === id);
      if (target) SheetsApi.syncBill(target);
      return updated;
    });
  };

  const handleDeleteBill = async (billOrId) => {
    const id = typeof billOrId === 'object' ? billOrId.id : billOrId;
    setBills(prev => prev.filter(b => b.id !== id));
    await SheetsApi.deleteBill(billOrId);
  };

  // Handlers de Planejamento Full (Aba Full)
  const handleSaveFullPlanning = async (planning) => {
    setFullPlannings(prev => {
      const idx = prev.findIndex(p => String(p.id) === String(planning.id));
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = planning;
        return next;
      }
      return [planning, ...prev];
    });
    await SheetsApi.saveFullPlanning(planning);
  };

  const handleDeleteFullPlanning = async (planningOrId) => {
    const id = typeof planningOrId === 'object' ? planningOrId.id : planningOrId;
    setFullPlannings(prev => prev.filter(p => String(p.id) !== String(id)));
    await SheetsApi.deleteFullPlanning(planningOrId);
  };

  const handleToggleFullItemComplete = async (planningId, itemId) => {
    let targetToSync = null;
    setFullPlannings(prev => prev.map(p => {
      if (String(p.id) !== String(planningId)) return p;
      const updated = {
        ...p,
        items: p.items.map(it => {
          if (String(it.id) !== String(itemId)) return it;
          return { ...it, completed: !it.completed };
        })
      };
      targetToSync = updated;
      return updated;
    }));
    if (targetToSync) {
      await SheetsApi.saveFullPlanning(targetToSync);
    }
  };

  const handleDeleteFullItem = async (planningId, itemId) => {
    let targetToSync = null;
    let willDeleteAll = false;
    setFullPlannings(prev => {
      const matched = prev.find(p => String(p.id) === String(planningId));
      if (matched && matched.items.filter(it => String(it.id) !== String(itemId)).length === 0) {
        willDeleteAll = true;
        return prev.filter(p => String(p.id) !== String(planningId));
      }
      return prev.map(p => {
        if (String(p.id) !== String(planningId)) return p;
        const updated = {
          ...p,
          items: p.items.filter(it => String(it.id) !== String(itemId))
        };
        targetToSync = updated;
        return updated;
      });
    });

    if (willDeleteAll) {
      await SheetsApi.deleteFullPlanning(planningId);
    } else if (targetToSync) {
      await SheetsApi.saveFullPlanning(targetToSync);
    }
  };

  // Handlers de Produtos
  const handleAddProduct = (newProd) => {
    // Insere o produto e mantém a lista de produtos ordenada alfabeticamente por SKU / Título
    setProducts(prev => {
      const updatedList = [...prev, newProd];
      return updatedList.sort((a, b) => {
        const skuA = String(a.sku || a.product || a.title || '').toUpperCase();
        const skuB = String(b.sku || b.product || b.title || '').toUpperCase();
        return skuA.localeCompare(skuB, 'pt-BR');
      });
    });
    SheetsApi.syncProduct(newProd);
  };

  const handleUpdateProduct = (id, updatedProd) => {
    setProducts(products.map(p => {
      if (p.id === id) {
        const updated = { ...p, ...updatedProd };
        SheetsApi.syncProduct(updated);
        return updated;
      }
      return p;
    }));
  };

  const handleDeleteProduct = (prodOrId) => {
    const targetId = typeof prodOrId === 'object' && prodOrId !== null ? prodOrId.id : prodOrId;
    const targetSku = typeof prodOrId === 'object' && prodOrId !== null ? (prodOrId.sku || prodOrId.id) : null;
    
    // Encontra o objeto completo do produto para repassar ao sheetsApi caso tenha vindo apenas o ID
    const prodObj = typeof prodOrId === 'object' && prodOrId !== null
      ? prodOrId
      : products.find(p => String(p.id) === String(targetId) || String(p.sku).toUpperCase() === String(targetId).toUpperCase());

    setProducts(prev => prev.filter(p => {
      if (targetId && String(p.id) === String(targetId)) return false;
      if (targetSku && String(p.sku).toUpperCase() === String(targetSku).toUpperCase()) return false;
      return true;
    }));

    SheetsApi.deleteProduct(prodObj || { id: targetId, sku: targetSku || targetId });
  };

  // Handler de Usuários (adicionar, editar, excluir)
  const handleAddUser = (newUser) => {
    setUsers([...users, newUser]);
    SheetsApi.syncUser(newUser);
  };

  const handleUpdateUser = (id, updatedFields) => {
    setUsers(users.map(u => {
      if (u.id === id) {
        const updated = { ...u, ...updatedFields };
        SheetsApi.syncUser(updated);
        return updated;
      }
      return u;
    }));
    if (currentUser && currentUser.id === id) {
      setCurrentUser(prev => ({ ...prev, ...updatedFields }));
    }
  };

  const handleDeleteUser = (id) => {
    setUsers(users.filter(u => u.id !== id));
    SheetsApi.deleteUser(id);
  };

  // Handlers de Plataformas (adicionar, editar, excluir)
  const handleAddPlatform = (newPlat) => {
    setPlatforms([...platforms, newPlat]);
    SheetsApi.syncPlatform(newPlat);
  };

  const handleUpdatePlatform = (id, updatedFields) => {
    setPlatforms(platforms.map(p => {
      if (p.id === id) {
        const updated = { ...p, ...updatedFields };
        SheetsApi.syncPlatform(updated);
        return updated;
      }
      return p;
    }));
  };

  const handleDeletePlatform = (id) => {
    setPlatforms(platforms.filter(p => p.id !== id));
    SheetsApi.deletePlatform(id);
  };

  // Se não estiver logado, exibe a tela de login idêntica à Página 1 do PDF
  if (!currentUser) {
    return (
      <>
        <LoginScreen
          onLogin={handleLogin}
          users={users}
          onOpenSettings={() => setIsSettingsModalOpen(true)}
          isSyncing={isSyncing}
          onSync={() => refreshFromSheets(true)}
        />
        <SettingsModal
          isOpen={isSettingsModalOpen}
          onClose={() => {
            setIsSettingsModalOpen(false);
            refreshFromSheets(true);
          }}
          currentTheme={appTheme}
          onSelectTheme={(thId) => {
            setAppTheme(thId);
            localStorage.setItem('taresk_app_theme', thId);
          }}
          defaultChecklistItems={defaultChecklist}
          onUpdateDefaultChecklist={setDefaultChecklist}
          isMobileMode={isMobileMode}
          onToggleViewMode={(mode) => {
            const isMob = mode === 'mobile';
            setIsMobileMode(isMob);
            localStorage.setItem('taresk_view_mode', mode);
            if (isMob) {
              window.location.hash = 'mobile';
            } else {
              if (window.location.hash.toLowerCase().includes('mobile')) {
                window.location.hash = '';
              }
            }
          }}
          users={users}
          platforms={platforms}
          currentUser={currentUser}
          onAddUser={handleAddUser}
          onUpdateUser={handleUpdateUser}
          onDeleteUser={handleDeleteUser}
          onAddPlatform={handleAddPlatform}
          onUpdatePlatform={handleUpdatePlatform}
          onDeletePlatform={handleDeletePlatform}
        />
      </>
    );
  }

  if (isMobileMode) {
    const isDark = appTheme === 'dark';
    return (
      <div style={{ minHeight: '100vh', background: isDark ? '#0b0f19' : '#f1f5f9' }} className={isDark ? 'dark-mode' : ''}>
        <MobileAppView
          tasks={visibleTasks}
          completedTasks={visibleCompletedTasks}
          users={visibleUsers}
          platforms={platforms}
          currentUser={currentUser}
          products={products}
          annotations={annotations}
          bills={bills}
          onAddBill={handleAddBill}
          onUpdateBill={handleUpdateBill}
          onDeleteBill={handleDeleteBill}
          appTheme={appTheme}
          onOpenChecklistModal={(task) => setActiveChecklistTask(task)}
          onToggleMarketplace={handleToggleMarketplace}
          onOpenNewTaskModal={() => setIsNewTaskModalOpen(true)}
          onFinishTask={handleFinishTask}
          onUnfinishTask={handleUnfinishTask}
          onDeleteCompletedTask={handleDeleteCompletedTask}
          onUpdateCompletedTask={handleUpdateCompletedTask}
          onToggleChecklistItem={handleToggleChecklistItem}
          onUpdateTask={handleUpdateTask}
          onDeleteTask={handleDeleteTask}
          onDuplicateTask={handleDuplicateTask}
          onLogout={handleLogout}
          onChangeCurrentUser={handleLogin}
          onAddProduct={handleAddProduct}
          onUpdateProduct={handleUpdateProduct}
          onDeleteProduct={handleDeleteProduct}
          onAddAnnotation={handleAddAnnotation}
          onUpdateAnnotation={handleUpdateAnnotation}
          onDeleteAnnotation={handleDeleteAnnotation}
          onOpenSettings={() => setIsSettingsModalOpen(true)}
          onSync={refreshFromSheets}
          isSyncing={isSyncing}
          onSwitchToDesktop={() => {
            setIsMobileMode(false);
            localStorage.setItem('taresk_view_mode', 'desktop');
            if (window.location.hash.toLowerCase().includes('mobile')) {
              window.location.hash = '';
            }
          }}
          fullPlannings={fullPlannings}
          onSaveFullPlanning={handleSaveFullPlanning}
          onDeleteFullPlanning={handleDeleteFullPlanning}
          onToggleFullItemComplete={handleToggleFullItemComplete}
          onDeleteFullItem={handleDeleteFullItem}
          onOpenAnnotationModal={() => setIsAnnotationModalOpen(true)}
        />

        {/* Modais compartilhados para uso no mobile e desktop */}
        <AnnotationModal
          isOpen={isAnnotationModalOpen}
          onClose={() => setIsAnnotationModalOpen(false)}
          currentUser={currentUser}
          platforms={platforms}
          products={products}
          onSave={async (annot) => {
            await handleAddAnnotation(annot);
            return true;
          }}
        />

        <NewTaskModal
          isOpen={isNewTaskModalOpen}
          onClose={() => setIsNewTaskModalOpen(false)}
          products={products}
          users={users}
          platforms={platforms}
          currentUser={currentUser}
          onCreateTask={handleCreateTask}
          defaultChecklistItems={defaultChecklist}
        />

        <ChecklistModal
          isOpen={!!activeChecklistTask}
          onClose={() => setActiveChecklistTask(null)}
          task={activeChecklistTask}
          onToggleChecklistItem={handleToggleChecklistItem}
          onAddChecklistItem={handleAddChecklistItem}
          onUpdateTaskChecklist={handleUpdateTaskChecklist}
          templates={checklistTemplates}
          onSaveTemplate={handleSaveChecklistTemplate}
          onDeleteTemplate={handleDeleteChecklistTemplate}
        />

        <DopamineCelebrationModal
          isOpen={!!celebratingTask}
          onClose={() => setCelebratingTask(null)}
          taskTitle={celebratingTask?.title}
          assigneeName={users.find(u => u.id === celebratingTask?.assignedTo)?.name}
        />

        <SettingsModal
          isOpen={isSettingsModalOpen}
          onClose={() => {
            setIsSettingsModalOpen(false);
            refreshFromSheets(true);
          }}
          currentTheme={appTheme}
          onSelectTheme={(thId) => {
            setAppTheme(thId);
            localStorage.setItem('taresk_app_theme', thId);
          }}
          defaultChecklistItems={defaultChecklist}
          onUpdateDefaultChecklist={setDefaultChecklist}
          isMobileMode={isMobileMode}
          onToggleViewMode={(mode) => {
            const isMob = mode === 'mobile';
            setIsMobileMode(isMob);
            localStorage.setItem('taresk_view_mode', mode);
            if (isMob) {
              window.location.hash = 'mobile';
            } else {
              if (window.location.hash.toLowerCase().includes('mobile')) {
                window.location.hash = '';
              }
            }
          }}
          users={users}
          platforms={platforms}
          currentUser={currentUser}
          onAddUser={handleAddUser}
          onUpdateUser={handleUpdateUser}
          onDeleteUser={handleDeleteUser}
          onAddPlatform={handleAddPlatform}
          onUpdatePlatform={handleUpdatePlatform}
          onDeletePlatform={handleDeletePlatform}
        />
      </div>
    );
  }

  const isDark = appTheme === 'dark';
  return (
    <div
      style={{
        height: '100vh',
        maxHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: isDark ? '#0b0f19' : '#f8fafc',
        overflow: 'hidden'
      }}
      className={isDark ? 'dark-mode' : ''}
    >
      {/* Header com Abas e Perfil */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenNewTaskModal={() => setIsNewTaskModalOpen(true)}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        onSync={refreshFromSheets}
        isSyncing={isSyncing}
        lastSyncTime={lastSyncTime}
        tabsOrder={tabsOrder}
      />


      {/* Conteúdo Principal de acordo com a Aba Ativa */}
      <main
        style={{
          flex: 1,
          height: 'calc(100vh - 74px)',
          overflowY: activeTab === 'contas' ? 'hidden' : 'auto',
          scrollbarGutter: 'stable',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {isAllysonUser && (activeTab === 'tarefas' || activeTab === 'tarefas_concluidas') && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            padding: '8px 20px',
            background: allysonEditOthersEnabled ? '#fef2f2' : '#f8fafc',
            borderBottom: allysonEditOthersEnabled ? '1.5px solid #fecaca' : '1px solid #e2e8f0',
            fontSize: '12px',
            fontWeight: '700',
            color: allysonEditOthersEnabled ? '#991b1b' : '#475569'
          }}>
            <span>
              {allysonEditOthersEnabled
                ? '🔓 Edição de tarefas de outros usuários LIBERADA (cuidado para não gerar conflito)'
                : '🔒 Modo Visualização para tarefas de outros usuários (suas próprias tarefas continuam liberadas)'}
            </span>
            <button
              type="button"
              onClick={() => setAllysonEditOthersEnabled(prev => !prev)}
              style={{
                padding: '5px 12px',
                borderRadius: '8px',
                border: 'none',
                background: allysonEditOthersEnabled ? '#dc2626' : '#6d28d9',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: '800',
                cursor: 'pointer'
              }}
            >
              {allysonEditOthersEnabled ? 'Bloquear Edição de Outros' : 'Liberar Edição (Outros Usuários)'}
            </button>
          </div>
        )}

        {activeTab === 'tarefas' && (
          <TasksView
            tasks={visibleTasks}
            completedTasks={visibleCompletedTasks}
            users={visibleUsers}
            products={products}
            platforms={platforms}
            currentUser={currentUser}
            onOpenChecklistModal={(task) => setActiveChecklistTask(task)}
            onToggleMarketplace={(taskId, ...args) => {
              const t = tasks.find(x => x.id === taskId);
              if (t && !canModifyTask(t)) return;
              handleToggleMarketplace(taskId, ...args);
            }}
            onOpenNewTaskModal={() => setIsNewTaskModalOpen(true)}
            onFinishTask={handleFinishTask}
            onToggleChecklistItem={(taskId, ...args) => {
              const t = tasks.find(x => x.id === taskId);
              if (t && !canModifyTask(t)) return;
              handleToggleChecklistItem(taskId, ...args);
            }}
            onUpdateTask={(taskId, ...args) => {
              const t = tasks.find(x => x.id === taskId);
              if (t && !canModifyTask(t)) return;
              handleUpdateTask(taskId, ...args);
            }}
            onDeleteTask={(taskId, ...args) => {
              const t = tasks.find(x => x.id === taskId);
              if (t && !canModifyTask(t)) return;
              handleDeleteTask(taskId, ...args);
            }}
            onDuplicateTask={handleDuplicateTask}
            setActiveTab={setActiveTab}
          />
        )}

        {activeTab === 'tarefas_concluidas' && (
          <CompletedTasksView
            completedTasks={visibleCompletedTasks}
            users={visibleUsers}
            products={products}
            currentUser={currentUser}
            onOpenChecklistModal={(task) => setActiveChecklistTask(task)}
            onUnfinishTask={handleUnfinishTask}
            onDeleteCompletedTask={(taskId) => {
              const t = completedTasks.find(x => x.id === taskId);
              if (t && !canModifyTask(t)) return;
              handleDeleteCompletedTask(taskId);
            }}
            onUpdateCompletedTask={(taskId, updates) => {
              const t = completedTasks.find(x => x.id === taskId);
              if (t && !canModifyTask(t)) return;
              handleUpdateCompletedTask(taskId, updates);
            }}
            onOpenNewTaskModal={() => setIsNewTaskModalOpen(true)}
            setActiveTab={setActiveTab}
          />
        )}

        {(activeTab === 'produtos' || activeTab === 'cadastro') && (
          <ProductsCatalogView
            products={products}
            tasks={tasks}
            currentUser={currentUser}
            onAddProduct={handleAddProduct}
            onUpdateProduct={handleUpdateProduct}
            onDeleteProduct={handleDeleteProduct}
            platforms={platforms}
          />
        )}

        {activeTab === 'precificadora' && (
          <PricingView products={products} />
        )}

        {activeTab === 'disputas' && (
          <DisputesView
            disputes={disputes}
            platforms={platforms}
            products={products}
            users={users}
            onAddDispute={handleAddDispute}
            onUpdateDispute={handleUpdateDispute}
            onDeleteDispute={handleDeleteDispute}
          />
        )}

        {activeTab === 'contas' && (
          <ContasView
            bills={bills}
            onAddBill={handleAddBill}
            onUpdateBill={handleUpdateBill}
            onDeleteBill={handleDeleteBill}
          />
        )}

        
        {activeTab === 'anotacoes' && (
          <AnnotationsView
            annotations={annotations}
            currentUser={currentUser}
            platforms={platforms}
            products={products}
            users={users}
            onOpenModal={() => setIsAnnotationModalOpen(true)}
            onAddAnnotation={handleAddAnnotation}
            onUpdateAnnotation={handleUpdateAnnotation}
            onDeleteAnnotation={handleDeleteAnnotation}
          />
        )}

        {activeTab === 'full' && (
          <FullPlanningView
            platforms={platforms}
            products={products}
            currentUser={currentUser}
            plannings={fullPlannings}
            onSavePlanning={handleSaveFullPlanning}
            onDeletePlanning={handleDeleteFullPlanning}
            onToggleItemComplete={handleToggleFullItemComplete}
            onDeleteItem={handleDeleteFullItem}
          />
        )}

        {activeTab === 'conciliacao' && (
          <ConciliacaoView
            users={users}
            platforms={platforms}
          />
        )}
      </main>

      {/* Modais da Aplicação */}
      <NewTaskModal
        isOpen={isNewTaskModalOpen}
        onClose={() => setIsNewTaskModalOpen(false)}
        products={products}
        users={users}
        platforms={platforms}
        currentUser={currentUser}
        onCreateTask={handleCreateTask}
        defaultChecklistItems={defaultChecklist}
      />

      <ChecklistModal
        isOpen={!!activeChecklistTask}
        onClose={() => setActiveChecklistTask(null)}
        task={activeChecklistTask}
        onToggleChecklistItem={handleToggleChecklistItem}
        onAddChecklistItem={handleAddChecklistItem}
        onUpdateTaskChecklist={handleUpdateTaskChecklist}
        templates={checklistTemplates}
        onSaveTemplate={handleSaveChecklistTemplate}
        onDeleteTemplate={handleDeleteChecklistTemplate}
      />

      <DopamineCelebrationModal
        isOpen={!!celebratingTask}
        onClose={() => setCelebratingTask(null)}
        taskTitle={celebratingTask?.title}
        assigneeName={users.find(u => u.id === celebratingTask?.assignedTo)?.name}
      />

      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        currentTheme={appTheme}
        onSelectTheme={(thId) => {
          setAppTheme(thId);
          localStorage.setItem('taresk_app_theme', thId);
        }}
        defaultChecklistItems={defaultChecklist}
        onUpdateDefaultChecklist={(updatedList) => {
          setDefaultChecklist(updatedList);
        }}
        isMobileMode={isMobileMode}
        onToggleViewMode={(mode) => {
          const isMob = mode === 'mobile';
          setIsMobileMode(isMob);
          localStorage.setItem('taresk_view_mode', mode);
          if (isMob) {
            window.location.hash = 'mobile';
          } else {
            if (window.location.hash.toLowerCase().includes('mobile')) {
              window.location.hash = '';
            }
          }
        }}
        users={users}
        platforms={platforms}
        currentUser={currentUser}
        onAddUser={handleAddUser}
        onUpdateUser={handleUpdateUser}
        onDeleteUser={handleDeleteUser}
        onAddPlatform={handleAddPlatform}
        onUpdatePlatform={handleUpdatePlatform}
        onDeletePlatform={handleDeletePlatform}
        tabsOrder={tabsOrder}
        onUpdateTabsOrder={handleUpdateTabsOrder}
      />

      {/* Modal de Anotação (Desktop e Mobile) */}
      <AnnotationModal
        isOpen={isAnnotationModalOpen}
        onClose={() => setIsAnnotationModalOpen(false)}
        currentUser={currentUser}
        platforms={platforms}
        products={products}
        onSave={async (annot) => {
          await handleAddAnnotation(annot);
          return true;
        }}
      />

      {/* Modal de Progresso de Salvamento ao Concluir Tarefa */}
      {savingTaskModal.isOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100000,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '400px',
              padding: '24px',
              boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.35)',
              border: savingTaskModal.error ? '2px solid #fca5a5' : '2px solid #ddd6fe',
              textAlign: 'center'
            }}
          >
            <div style={{ fontSize: '16px', fontWeight: '800', color: savingTaskModal.error ? '#b91c1c' : '#0f172a', marginBottom: '10px' }}>
              {savingTaskModal.step}
            </div>

            {/* Barra de Progresso */}
            <div style={{ width: '100%', height: '10px', background: '#f1f5f9', borderRadius: '999px', overflow: 'hidden', marginBottom: '14px' }}>
              <div
                style={{
                  width: `${savingTaskModal.progress}%`,
                  height: '100%',
                  background: savingTaskModal.error ? '#ef4444' : (savingTaskModal.progress >= 100 ? '#22c55e' : '#6d28d9'),
                  borderRadius: '999px',
                  transition: 'width 0.3s ease'
                }}
              />
            </div>

            {savingTaskModal.error ? (
              <>
                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 16px' }}>
                  {savingTaskModal.error}
                </p>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                  <button
                    type="button"
                    onClick={() => executeFinishTaskSync(savingTaskModal.finishedTask)}
                    style={{ padding: '9px 16px', borderRadius: '10px', border: 'none', background: '#6d28d9', color: '#ffffff', fontWeight: '800', fontSize: '13px', cursor: 'pointer' }}
                  >
                    Tentar novamente
                  </button>
                  <button
                    type="button"
                    onClick={() => setSavingTaskModal({ isOpen: false, isSaving: false, step: '', progress: 0, error: '', finishedTask: null })}
                    style={{ padding: '9px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#475569', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}
                  >
                    Fechar
                  </button>
                </div>
              </>
            ) : (
              <div style={{
                padding: '8px 12px',
                borderRadius: '10px',
                background: '#fffbeb',
                border: '1px solid #fde68a',
                color: '#92400e',
                fontSize: '12px',
                fontWeight: '700'
              }}>
                ⚠️ Não feche a página enquanto está salvando.
              </div>
            )}
          </div>
        </div>
      )}

{/* Botão Flutuante de Anotação apenas no Mobile (removido do Desktop) */}
    </div>
  );
}
