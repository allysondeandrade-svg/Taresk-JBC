import React, { useState, useMemo } from 'react';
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
 * Calcula a pontuação da tarefa conforme a nova regra:
 * Se concluída antes de 12h: 10 pontos (bônus super antecipado)
 * Comparação de dias (Data Concluída vs Data Prevista):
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

  // Se tem timestamp de conclusão ou objeto de data com hora
  let finishedHour = null;
  if (task.finishedTimestamp) {
    finishedHour = new Date(task.finishedTimestamp).getHours();
  } else if (task.updatedAt || task.finalizadoEm) {
    const t = new Date(task.updatedAt || task.finalizadoEm);
    if (!isNaN(t.getTime())) finishedHour = t.getHours();
  }

  // Se concluiu antes de 12h: 10 pontos
  if (finishedHour !== null && finishedHour < 12) {
    return 10;
  }

  // Se não tiver datas válidas para comparar, pontuação padrão de 5 (dia previsto)
  if (!completedDateObj || !dueDateObj) {
    return 5;
  }

  // Normaliza para início do dia para comparar
  const compDay = new Date(completedDateObj.getFullYear(), completedDateObj.getMonth(), completedDateObj.getDate());
  const dueDay = new Date(dueDateObj.getFullYear(), dueDateObj.getMonth(), dueDateObj.getDate());

  const diffMs = compDay.getTime() - dueDay.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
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

  // Obtém o mês atual (0-indexado) e ano atual
  const now = new Date();
  const currentMonth = now.getMonth(); // 0 a 11
  const currentYear = now.getFullYear();

  // Helper para verificar se a tarefa concluída pertence ao mês atual
  const isTaskInCurrentMonth = (task) => {
    if (!task) return false;
    const dateStr = task.completedAt || task.updatedAt || task.finalizadoEm || task.dueDate;
    if (!dateStr) return true; // Se não tem data especificada, conta como atual

    const str = String(dateStr).trim();
    if (/^\d{1,2}\/\d{1,2}$/.test(str)) {
      const [, m] = str.split('/').map(Number);
      return (m - 1) === currentMonth;
    }

    const d = new Date(str);
    if (!isNaN(d.getTime())) {
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    }
    return true;
  };

  // Filtra tarefas concluídas do usuário selecionado NO MÊS ATUAL
  const safeCompletedTasks = Array.isArray(completedTasks) ? completedTasks : [];
  const userCompletedTasks = safeCompletedTasks.filter(t => {
    if (!t) return false;
    // 1. Deve pertencer ao mês atual
    if (!isTaskInCurrentMonth(t)) return false;

    // 2. Deve pertencer ao usuário selecionado
    if (selectedUserId === 'all') return true;
    const taskAssignee = norm(t.assignedTo);
    const uId = norm(selectedUser?.id);
    const uName = norm(selectedUser?.name);
    return taskAssignee === uId || taskAssignee === uName || (uName && taskAssignee.includes(uName));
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
        padding: '20px'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: '24px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          width: '100%',
          maxWidth: '1120px',
          maxHeight: '90vh',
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
            top: '20px',
            right: '20px',
            zIndex: 10,
            width: '38px',
            height: '38px',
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
          <X size={20} strokeWidth={2.5} />
        </button>

        {/* Topo do Modal: Seletor de Usuários na ordem Jeremias, Johnathan, Allyson, João */}
        <div style={{ padding: '24px 28px 16px 28px', borderBottom: '1px solid #f1f5f9' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflowX: 'auto', paddingRight: '48px' }}>
            {sortedUsers.map(u => {
              const isSelected = norm(selectedUserId) === norm(u.id) || norm(selectedUserId) === norm(u.name);
              return (
                <button
                  key={u.id}
                  onClick={() => setSelectedUserId(u.id)}
                  style={{
                    padding: '8px 18px',
                    borderRadius: '9999px',
                    fontSize: '13px',
                    fontWeight: '700',
                    border: isSelected ? '1.5px solid #7c3aed' : '1px solid #e2e8f0',
                    background: isSelected ? '#ede9fe' : '#ffffff',
                    color: isSelected ? '#6d28d9' : '#64748b',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span style={{ fontSize: '14px' }}>👤</span>
                  <span>{u.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Corpo Principal com Grid: Tabela à Esquerda + Painel do Usuário/Avatar à Direita */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) 340px',
            gap: '24px',
            padding: '24px 28px',
            overflowY: 'auto',
            flex: 1
          }}
        >
          {/* Coluna da Esquerda: Tabela de Tarefas Concluídas */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            {/* Cabeçalho da Tabela */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '110px 1fr 100px 110px 85px',
                padding: '14px 20px',
                background: '#f8fafc',
                borderBottom: '1px solid #e2e8f0',
                fontSize: '12px',
                fontWeight: '800',
                color: '#1e293b',
                letterSpacing: '0.2px'
              }}
            >
              <div>Marcador</div>
              <div>Tarefa</div>
              <div style={{ textAlign: 'center' }}>Data Prevista</div>
              <div style={{ textAlign: 'center' }}>Data Concluída</div>
              <div style={{ textAlign: 'center' }}>Pontuação</div>
            </div>

            {/* Linhas da Tabela */}
            <div style={{ overflowY: 'auto', maxHeight: '480px' }}>
              {userCompletedTasks.length === 0 ? (
                <div style={{ padding: '60px 20px', textAlign: 'center', color: '#94a3b8' }}>
                  <TrendingUp size={36} color="#cbd5e1" style={{ marginBottom: '12px' }} />
                  <p style={{ margin: 0, fontSize: '14px', fontWeight: '600' }}>
                    Nenhuma tarefa concluída encontrada para este usuário.
                  </p>
                </div>
              ) : (
                userCompletedTasks.map((t, idx) => {
                  const score = calculateTaskScore(t);
                  const isProduct = t.type === 'product_catalog' || t.productId;
                  const marcador = isProduct ? 'Produto' : 'Simples';
                  const taskDesc = t.title || t.sku || t.productId || 'Tarefa';
                  const prevDate = formatDisplayDate(t.dueDate);
                  const conclDate = formatDisplayDate(t.completedAt || t.updatedAt || t.finalizadoEm);

                  return (
                    <div
                      key={t.id || idx}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '110px 1fr 100px 110px 85px',
                        padding: '16px 20px',
                        borderBottom: '1px solid #f1f5f9',
                        alignItems: 'center',
                        fontSize: '13px',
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
                      <div style={{ fontWeight: '800', color: '#0f172a', paddingRight: '12px' }}>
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
                      <div style={{ textAlign: 'center', fontWeight: '900', color: '#0f172a', fontSize: '14px' }}>
                        {score}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Coluna da Direita: Avatar e Métricas do Usuário conforme Foto 1 */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-start',
              padding: '10px 10px',
              position: 'relative'
            }}
          >
            {/* Avatar em Destaque (Sem sombra e tamanho aumentado) */}
            <div style={{ width: '220px', height: '270px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px' }}>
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
                  width: '160px',
                  height: '160px',
                  borderRadius: '50%',
                  background: '#f1f5f9',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '64px'
                }}
              >
                👤
              </div>
            </div>

            {/* Informações abaixo do Avatar conforme Foto 1 */}
            <div style={{ width: '100%', maxWidth: '280px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Selo de Desempenho Centralizado */}
              <div style={{ textAlign: 'center', marginBottom: '4px' }}>
                <span
                  style={{
                    fontSize: '26px',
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
                <span style={{ fontSize: '15px', fontWeight: '800', color: '#1e293b' }}>
                  Tarefas Concluídas
                </span>
                <span style={{ fontSize: '42px', fontWeight: '900', color: '#0f172a', lineHeight: 1 }}>
                  {totalCompleted}
                </span>
              </div>

              {/* Linha 2: Pontos (Texto à esquerda, Número gigante à direita) */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '15px', fontWeight: '800', color: '#1e293b' }}>
                  Pontos
                </span>
                <span style={{ fontSize: '46px', fontWeight: '900', color: '#0f172a', lineHeight: 1 }}>
                  {totalPoints}
                </span>
              </div>

              {/* Linha 3: Concluídas no Prazo (Texto à esquerda, Porcentagem gigante à direita) */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '15px', fontWeight: '800', color: '#1e293b' }}>
                  Concluídas no Prazo
                </span>
                <span style={{ fontSize: '38px', fontWeight: '900', color: '#0f172a', lineHeight: 1 }}>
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
