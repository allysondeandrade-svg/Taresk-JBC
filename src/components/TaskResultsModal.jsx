import React, { useState, useEffect, useMemo } from 'react';
import { X, TrendingUp, Sparkles, User, Award } from 'lucide-react';

/**
 * Converte string de data ('dd/mm', 'yyyy-mm-dd', ISO etc.) em Date com ano corrente
 */
function parseDateStringToDate(dateStr) {
  if (!dateStr) return null;
  const str = String(dateStr).trim();

  if (/^\d{1,2}\/\d{1,2}$/.test(str)) {
    const [d, m] = str.split('/').map(Number);
    const now = new Date();
    return new Date(now.getFullYear(), m - 1, d, 12, 0, 0);
  }

  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    return d;
  }
  return null;
}

/**
 * Formata data para 'dd/mm'
 */
function formatDisplayDate(dateVal) {
  if (!dateVal) return '-';
  const str = String(dateVal).trim();
  if (/^\d{1,2}\/\d{1,2}$/.test(str)) {
    const [d, m] = str.split('/');
    return `${d.padStart(2, '0')}/${m.padStart(2, '0')}`;
  }
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const day = String(parsed.getDate()).padStart(2, '0');
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}`;
  }
  return str;
}

/**
 * Calcula a pontuação da tarefa estritamente pela comparação de dias (Data Concluída vs Data Prevista):
 * - Mais de 2 dias antes: 7 pontos
 * - 2 dias antes: 7 pontos
 * - Dia anterior (1 dia antes): 6 pontos
 * - Dia previsto (no mesmo dia): 5 pontos
 * - Dia seguinte (1 dia de atraso): 2 pontos
 * - A partir do 3º dia (2 dias ou mais de atraso): 1 ponto
 */
export function calculateTaskScore(task) {
  if (!task) return 0;
  // Se a tarefa já tiver score pré-definido e válido diferente de nulo
  if (task.score !== undefined && task.score !== null && task.score !== '' && !isNaN(Number(task.score))) {
    return Number(task.score);
  }
  if (task.pontuacao !== undefined && task.pontuacao !== null && task.pontuacao !== '' && !isNaN(Number(task.pontuacao))) {
    return Number(task.pontuacao);
  }

  const completedDateObj = parseDateStringToDate(task.completedAt || task.updatedAt || task.finalizadoEm);
  const dueDateObj = parseDateStringToDate(task.dueDate);

  // Se não tiver datas válidas para comparar, pontuação padrão de 5 (dia previsto)
  if (!completedDateObj || !dueDateObj) {
    return 5;
  }

  // Normaliza para início do dia para comparar
  const compDay = new Date(completedDateObj.getFullYear(), completedDateObj.getMonth(), completedDateObj.getDate());
  const dueDay = new Date(dueDateObj.getFullYear(), dueDateObj.getMonth(), dueDateObj.getDate());

  const diffMs = compDay.getTime() - dueDay.getTime();
  let diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < -180) diffDays += 365;
  else if (diffDays > 180) diffDays -= 365;
  // diffDays:
  // <= -2 : 2 ou mais dias antes -> 7 pontos
  // == -1 : 1 dia antes (dia anterior) -> 6 pontos
  // == 0  : dia previsto -> 5 pontos
  // == 1  : dia seguinte (1 dia de atraso) -> 2 pontos
  // >= 2  : a partir de 2 dias de atraso (3º dia a contar do prazo) -> 1 ponto

  if (diffDays <= -2) {
    return 7;
  } else if (diffDays === -1) {
    return 6;
  } else if (diffDays === 0) {
    return 5;
  } else if (diffDays === 1) {
    return 2;
  } else {
    return 1;
  }
}

/**
 * Retorna selo de desempenho:
 * Excelente: > 80%
 * Bom: 60% a 80%
 * Médio: 40% a 60%
 * Ruim: 20% a 40%
 * Péssimo: 0% a 20%
 */
export function getPerformanceBadge(percentage, totalCompleted = 1) {
  if (totalCompleted === 0) {
    return { label: 'Sem Tarefas', color: '#64748b', bg: '#f8fafc', border: '#e2e8f0' };
  }
  if (percentage > 80) {
    return { label: 'Excelente', color: '#16a34a', bg: '#f0fdf4', border: '#86efac' };
  } else if (percentage >= 60) {
    return { label: 'Bom', color: '#0f172a', bg: '#f8fafc', border: '#e2e8f0' };
  } else if (percentage >= 40) {
    return { label: 'Médio', color: '#d97706', bg: '#fffbeb', border: '#fde68a' };
  } else if (percentage >= 20) {
    return { label: 'Ruim', color: '#ea580c', bg: '#fff7ed', border: '#fed7aa' };
  } else {
    return { label: 'Péssimo', color: '#dc2626', bg: '#fef2f2', border: '#fecaca' };
  }
}

export default function TaskResultsModal({
  isOpen,
  onClose,
  completedTasks = [],
  users = [],
  currentUser = null
}) {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 768);
  const [selectedMonth, setSelectedMonth] = useState(() => String(new Date().getMonth() + 1).padStart(2, '0'));

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Dispara sincronização imediata com a planilha sempre que o modal Resultados é aberto
  useEffect(() => {
    if (isOpen) {
      window.dispatchEvent(new Event('taresk:refresh'));
    }
  }, [isOpen]);

  // Normalizador de busca de usuário
  const norm = (s) => String(s || '').toLowerCase().trim();

  // Ordem prioritária exigida: Jeremias, Johnathan, Allyson, João
  const ORDER_PRIORITY = ['jeremias', 'johnathan', 'jonathan', 'allyson', 'joao', 'joão'];

  const sortedUsers = useMemo(() => {
    if (!users || users.length === 0) return [];
    return [...users].sort((a, b) => {
      const nameA = norm(a.name);
      const nameB = norm(b.name);
      let idxA = ORDER_PRIORITY.findIndex(p => nameA.includes(p));
      let idxB = ORDER_PRIORITY.findIndex(p => nameB.includes(p));
      if (idxA === -1) idxA = 999;
      if (idxB === -1) idxB = 999;
      if (idxA !== idxB) return idxA - idxB;
      return nameA.localeCompare(nameB);
    });
  }, [users]);

  // Usuário selecionado no modal (inicia com Jeremias, ou currentUser, ou primeiro da lista ordenada)
  const [selectedUserId, setSelectedUserId] = useState(() => {
    if (currentUser?.id) {
      const matchInSorted = sortedUsers.find(u => norm(u.id) === norm(currentUser.id) || norm(u.name) === norm(currentUser.name));
      if (matchInSorted) return matchInSorted.id;
    }
    return sortedUsers[0]?.id || users[0]?.id || 'all';
  });

  // Encontra usuário selecionado
  const selectedUser = sortedUsers.find(u => {
    const uId = norm(u.id);
    const uName = norm(u.name);
    const target = norm(selectedUserId);
    return uId === target || uName === target;
  }) || users.find(u => {
    const uId = norm(u.id);
    const uName = norm(u.name);
    const target = norm(selectedUserId);
    return uId === target || uName === target;
  }) || sortedUsers[0] || users[0] || { name: 'Colaborador', id: 'default' };

  // Mapeamento dinâmico de avatares com base no usuário selecionado:
  // Jeremias: avatar_jeremias.png
  // Johnathan: avatar_johnathan.png
  // Allyson: avatar_allyson.png
  // João: avatar_joao.png
  const userAvatarImage = useMemo(() => {
    if (!selectedUser) return null;
    const uName = norm(selectedUser.name);
    const uId = norm(selectedUser.id);

    if (uName.includes('jeremias') || uId.includes('jeremias')) {
      return './avatar_jeremias.png';
    }
    if (uName.includes('johnathan') || uName.includes('jonathan') || uId.includes('johnathan') || uId.includes('jonathan')) {
      return './avatar_johnathan.png';
    }
    if (uName.includes('allyson') || uId.includes('allyson')) {
      return './avatar_allyson.png';
    }
    if (uName.includes('joao') || uName.includes('joão') || uId.includes('joao') || uId.includes('joão')) {
      return './avatar_joao.png';
    }
    return selectedUser.photoUrl || selectedUser.avatarUrl || null;
  }, [selectedUser]);

  if (!isOpen) return null;

  const MONTHS_LIST = [
    { value: 'all', label: 'Todos os Meses' },
    { value: '01', label: 'Janeiro' },
    { value: '02', label: 'Fevereiro' },
    { value: '03', label: 'Março' },
    { value: '04', label: 'Abril' },
    { value: '05', label: 'Maio' },
    { value: '06', label: 'Junho' },
    { value: '07', label: 'Julho' },
    { value: '08', label: 'Agosto' },
    { value: '09', label: 'Setembro' },
    { value: '10', label: 'Outubro' },
    { value: '11', label: 'Novembro' },
    { value: '12', label: 'Dezembro' }
  ];

  // Helper para verificar se a tarefa pertence ao mês selecionado considerando a Data Prevista (dueDate)
  const isTaskInSelectedMonth = (task) => {
    if (!task) return false;
    if (selectedMonth === 'all') return true;
    const targetMonthIdx = parseInt(selectedMonth, 10) - 1;
    const dateStr = task.dueDate || task.completedAt || task.updatedAt || task.finalizadoEm;
    if (!dateStr) return true;

    const str = String(dateStr).trim();
    if (/^\d{1,2}\/\d{1,2}$/.test(str)) {
      const [, m] = str.split('/').map(Number);
      return (m - 1) === targetMonthIdx;
    }

    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      return d.getMonth() === targetMonthIdx;
    }
    return true;
  };

  // Filtra tarefas concluídas do usuário selecionado no mês escolhido
  const safeCompletedTasks = Array.isArray(completedTasks) ? completedTasks : [];
  const userCompletedTasks = safeCompletedTasks.filter(t => {
    if (!t) return false;
    // 1. Filtro por mês
    if (!isTaskInSelectedMonth(t)) return false;

    // 2. Deve pertencer ao usuário selecionado (verifica assignedTo e assignedByName)
    if (selectedUserId === 'all') return true;
    const taskAssignee = norm(t.assignedTo);
    const taskAssigneeName = norm(t.assignedByName);
    const uId = norm(selectedUser?.id);
    const uName = norm(selectedUser?.name);
    return (
      taskAssignee === uId ||
      taskAssignee === uName ||
      taskAssigneeName === uName ||
      (uName && (taskAssignee.includes(uName) || taskAssigneeName.includes(uName)))
    );
  });

  // Estatísticas do Usuário
  const totalCompleted = userCompletedTasks.length;
  
  // Total de pontos
  const totalPoints = userCompletedTasks.reduce((acc, t) => acc + calculateTaskScore(t), 0);

  // Concluídas no prazo (pontuação >= 5 significa que foi entregue no dia previsto, com antecedência ou bônus)
  const onTimeCount = userCompletedTasks.filter(t => calculateTaskScore(t) >= 5).length;

  const onTimePercentage = totalCompleted > 0 ? Math.round((onTimeCount / totalCompleted) * 100) : 0;

  const badgeInfo = getPerformanceBadge(onTimePercentage, totalCompleted);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(15, 23, 42, 0.45)',
        backdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: isMobile ? '8px' : '20px'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: isMobile ? '18px' : '24px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          width: '100%',
          maxWidth: '1120px',
          maxHeight: isMobile ? '96vh' : '90vh',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          overflow: 'hidden',
          border: '1px solid #f1f5f9'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Botão de Fechar Elegante */}
        <button
          onClick={onClose}
          title="Fechar"
          style={{
            position: 'absolute',
            top: isMobile ? '12px' : '20px',
            right: isMobile ? '12px' : '20px',
            zIndex: 10,
            width: isMobile ? '34px' : '38px',
            height: isMobile ? '34px' : '38px',
            borderRadius: '50%',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: '#64748b',
            transition: 'all 0.15s ease'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = '#fee2e2';
            e.currentTarget.style.color = '#ef4444';
            e.currentTarget.style.borderColor = '#fca5a5';
            e.currentTarget.style.transform = 'scale(1.05)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = '#f8fafc';
            e.currentTarget.style.color = '#64748b';
            e.currentTarget.style.borderColor = '#e2e8f0';
            e.currentTarget.style.transform = 'scale(1)';
          }}
        >
          <X size={isMobile ? 18 : 20} strokeWidth={2.5} />
        </button>

        {/* Topo do Modal: Seletor de Usuários + Seletor de Mês */}
        <div style={{ padding: isMobile ? '16px 14px 12px 14px' : '24px 28px 16px 28px', borderBottom: '1px solid #f1f5f9' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', paddingRight: '48px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflowX: 'auto' }}>
              {sortedUsers.map(u => {
                const isSelected = norm(selectedUserId) === norm(u.id) || norm(selectedUserId) === norm(u.name);
                return (
                  <button
                    key={u.id}
                    onClick={() => setSelectedUserId(u.id)}
                    style={{
                      padding: isMobile ? '6px 12px' : '8px 18px',
                      borderRadius: '9999px',
                      fontSize: isMobile ? '12px' : '13px',
                      fontWeight: '700',
                      border: isSelected ? '1.5px solid #7c3aed' : '1px solid #e2e8f0',
                      background: isSelected ? '#ede9fe' : '#ffffff',
                      color: isSelected ? '#6d28d9' : '#64748b',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <span style={{ fontSize: '13px' }}>👤</span>
                    <span>{u.name}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: '#64748b' }}>Mês:</span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                style={{
                  padding: isMobile ? '5px 10px' : '7px 12px',
                  borderRadius: '10px',
                  border: '1.5px solid #e2e8f0',
                  background: '#f8fafc',
                  color: '#0f172a',
                  fontSize: isMobile ? '12px' : '13px',
                  fontWeight: '700',
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                {MONTHS_LIST.map(m => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Corpo Principal com Grid: Tabela + Painel do Usuário/Avatar (empilhado no mobile) */}
        <div
          style={{
            display: 'flex',
            flexDirection: isMobile ? 'column-reverse' : 'row',
            gap: isMobile ? '18px' : '24px',
            padding: isMobile ? '14px 12px' : '24px 28px',
            overflowY: 'auto',
            flex: 1
          }}
        >
          {/* Coluna de Tarefas Concluídas */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              width: '100%',
              boxSizing: 'border-box'
            }}
          >
            {/* Cabeçalho da Tabela */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '70px 1fr 65px 65px 45px' : '110px 1fr 100px 110px 85px',
                padding: isMobile ? '10px 8px' : '14px 20px',
                background: '#f8fafc',
                borderBottom: '1px solid #e2e8f0',
                fontSize: isMobile ? '11px' : '12px',
                fontWeight: '800',
                color: '#1e293b',
                letterSpacing: '0.2px'
              }}
            >
              <div>Marcador</div>
              <div>Tarefa</div>
              <div style={{ textAlign: 'center' }}>Prevista</div>
              <div style={{ textAlign: 'center' }}>Concluída</div>
              <div style={{ textAlign: 'center' }}>Pts</div>
            </div>

            {/* Linhas da Tabela */}
            <div style={{ overflowY: 'auto', maxHeight: isMobile ? '240px' : '480px' }}>
              {userCompletedTasks.length === 0 ? (
                <div style={{ padding: '40px 16px', textAlign: 'center', color: '#94a3b8' }}>
                  <TrendingUp size={30} color="#cbd5e1" style={{ marginBottom: '8px' }} />
                  <p style={{ margin: 0, fontSize: '13px', fontWeight: '600' }}>
                    Nenhuma tarefa concluída encontrada para este usuário.
                  </p>
                </div>
              ) : (
                userCompletedTasks.map((t, idx) => {
                  const score = calculateTaskScore(t);
                  const rawType = String(t.type || '').trim().toLowerCase();
                  const rawMarcador = String(t.marcador || '').trim().toLowerCase();
                  const isExplicitSimple = rawMarcador === 'simples' || rawType === 'simple' || rawType === 'simples' || rawType === 'special' || rawType === 'especial';
                  const isProduct = !isExplicitSimple && (rawMarcador === 'produto' || rawType === 'product_catalog' || rawType === 'produto' || Boolean(t.productId && String(t.productId) !== 'null'));
                  const marcador = isProduct ? 'Produto' : 'Simples';
                  const taskDesc = t.title || t.sku || t.productId || 'Tarefa';
                  const prevDate = formatDisplayDate(t.dueDate);
                  const conclDate = formatDisplayDate(t.completedAt || t.updatedAt || t.finalizadoEm);

                  return (
                    <div
                      key={t.id || idx}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: isMobile ? '70px 1fr 65px 65px 45px' : '110px 1fr 100px 110px 85px',
                        padding: isMobile ? '12px 8px' : '16px 20px',
                        borderBottom: '1px solid #f1f5f9',
                        alignItems: 'center',
                        fontSize: isMobile ? '11px' : '13px',
                        transition: 'background 0.15s ease'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#fcfdfe'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                    >
                      {/* Marcador */}
                      <div style={{ fontWeight: '600', color: '#334155' }}>
                        {marcador}
                      </div>

                      {/* Tarefa */}
                      <div style={{ fontWeight: '800', color: '#0f172a', paddingRight: '8px', wordBreak: 'break-word' }}>
                        {taskDesc}
                      </div>

                      {/* Data Prevista */}
                      <div style={{ textAlign: 'center', fontWeight: '700', color: '#334155' }}>
                        {prevDate}
                      </div>

                      {/* Data Concluída */}
                      <div style={{ textAlign: 'center', fontWeight: '700', color: '#334155' }}>
                        {conclDate}
                      </div>

                      {/* Pontuação */}
                      <div style={{ textAlign: 'center', fontWeight: '900', color: '#0f172a', fontSize: isMobile ? '13px' : '14px' }}>
                        {score}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Coluna Avatar e Métricas do Usuário conforme Foto 1 */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-start',
              padding: isMobile ? '4px 8px' : '10px 10px',
              position: 'relative',
              width: isMobile ? '100%' : '340px',
              flexShrink: 0,
              boxSizing: 'border-box'
            }}
          >
            {/* Avatar em Destaque (Sem sombra e tamanho adaptável) */}
            <div style={{ width: isMobile ? '160px' : '220px', height: isMobile ? '190px' : '270px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '8px' }}>
              {userAvatarImage ? (
                <img
                  src={userAvatarImage}
                  alt={selectedUser.name}
                  style={{
                    maxHeight: '100%',
                    maxWidth: '100%',
                    objectFit: 'contain'
                  }}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    if (e.currentTarget.nextSibling) e.currentTarget.nextSibling.style.display = 'flex';
                  }}
                />
              ) : null}
              <div
                style={{
                  display: userAvatarImage ? 'none' : 'flex',
                  width: isMobile ? '120px' : '160px',
                  height: isMobile ? '120px' : '160px',
                  borderRadius: '50%',
                  background: '#f1f5f9',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: isMobile ? '48px' : '64px'
                }}
              >
                👤
              </div>
            </div>

            {/* Informações abaixo do Avatar conforme Foto 1 */}
            <div style={{ width: '100%', maxWidth: '280px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Selo de Desempenho Centralizado */}
              <div style={{ textAlign: 'center', marginBottom: '2px' }}>
                <span
                  style={{
                    fontSize: isMobile ? '22px' : '26px',
                    fontWeight: '900',
                    color: badgeInfo.color === '#0f172a' ? '#16a34a' : badgeInfo.color,
                    letterSpacing: '-0.3px'
                  }}
                >
                  {badgeInfo.label}
                </span>
              </div>

              {/* Linha 1: Tarefas Concluídas (Texto à esquerda, Número gigante à direita) */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: isMobile ? '14px' : '15px', fontWeight: '800', color: '#1e293b' }}>
                  Tarefas Concluídas
                </span>
                <span style={{ fontSize: isMobile ? '34px' : '42px', fontWeight: '900', color: '#0f172a', lineHeight: 1 }}>
                  {totalCompleted}
                </span>
              </div>

              {/* Linha 2: Pontos (Texto à esquerda, Número gigante à direita) */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: isMobile ? '14px' : '15px', fontWeight: '800', color: '#1e293b' }}>
                  Pontos
                </span>
                <span style={{ fontSize: isMobile ? '38px' : '46px', fontWeight: '900', color: '#0f172a', lineHeight: 1 }}>
                  {totalPoints}
                </span>
              </div>

              {/* Linha 3: Concluídas no Prazo (Texto à esquerda, Porcentagem gigante à direita) */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: isMobile ? '14px' : '15px', fontWeight: '800', color: '#1e293b' }}>
                  Concluídas no Prazo
                </span>
                <span style={{ fontSize: isMobile ? '32px' : '38px', fontWeight: '900', color: '#0f172a', lineHeight: 1 }}>
                  {onTimePercentage}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
