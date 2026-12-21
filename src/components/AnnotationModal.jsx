import React, { useState } from 'react';
import { X, Check, Plus, Trash2 } from 'lucide-react';

// Helper de formatação de moeda R$ xx,yy
function formatCurrencyInput(val) {
  const digits = String(val || '').replace(/\D/g, '');
  if (!digits) return '';
  const num = parseInt(digits, 10) / 100;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Retorna data no formato dd/mm
function getTodayFormatted() {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

// Retorna data no formato ISO YYYY-MM-DD para input[type="date"]
function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Retorna data e hora formatada dd/mm hh:mm
function getNowDateTimeFormatted(isoDate) {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  
  if (isoDate && isoDate.includes('-')) {
    const [y, m, d] = isoDate.split('-');
    return `${d.padStart(2, '0')}/${m.padStart(2, '0')} ${hh}:${min}:${ss}`;
  }
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${min}:${ss}`;
}

// Os 6 marcadores oficiais solicitados
export const ANNOTATION_TYPES = [
  {
    id: 'entrega_local',
    label: 'Entrega Local',
    svg: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="3" width="15" height="13" rx="2" />
        <polygon points="16 8 20 8 23 11 23 16 16 16 8" />
        <circle cx="5.5" cy="18.5" r="2.5" />
        <circle cx="18.5" cy="18.5" r="2.5" />
      </svg>
    )
  },
  {
    id: 'retirada_fabrica',
    label: 'Retirada Fábrica',
    svg: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
        <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
        <path d="M2 7h20" />
        <rect x="3" y="16" width="4" height="4" rx="1" />
        <rect x="17" y="16" width="4" height="4" rx="1" />
      </svg>
    )
  },
  {
    id: 'gasto_pontual',
    label: 'Gasto Pontual',
    svg: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <line x1="12" y1="1" x2="12" y2="23" />
        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    )
  },
  {
    id: 'envio_proprio',
    label: 'Envio Próprio',
    svg: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
        <path d="m3.3 7 8.7 5 8.7-5" />
        <path d="M12 22V12" />
        <path d="m7 17-4 2" />
        <path d="m5 13-2 1" />
      </svg>
    )
  },
  {
    id: 'prejuizo',
    label: 'Prejuízo',
    svg: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2v4" />
        <path d="M12 18v4" />
        <path d="m4.93 4.93 2.83 2.83" />
        <path d="m16.24 16.24 2.83 2.83" />
        <path d="M2 12h4" />
        <path d="M18 12h4" />
        <path d="m4.93 19.07 2.83-2.83" />
        <path d="m16.24 7.76 2.83-2.83" />
        <circle cx="12" cy="12" r="4" />
      </svg>
    )
  },
  {
    id: 'anotacao',
    label: 'Anotação',
    svg: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
        <path d="m18 14-6 6" />
      </svg>
    )
  },
  {
    id: 'entrada',
    label: 'Entrada',
    svg: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v12" />
        <path d="m8 11 4 4 4-4" />
        <path d="M8 5H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4" />
      </svg>
    )
  },
  {
    id: 'transferencia',
    label: 'Transferência',
    svg: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m17 2 4 4-4 4" />
        <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
        <path d="m7 22-4-4 4-4" />
        <path d="M21 13v1a4 4 0 0 1-4 4H3" />
      </svg>
    )
  },
  {
    id: 'juros',
    label: 'Juros',
    svg: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <line x1="19" y1="5" x2="5" y2="19" />
        <circle cx="6.5" cy="6.5" r="2.5" />
        <circle cx="17.5" cy="17.5" r="2.5" />
      </svg>
    )
  },
  {
    id: 'gasto_recorrente',
    label: 'Gasto Recorrente',
    svg: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M3 3v5h5" />
        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
        <path d="M16 16h5v5" />
      </svg>
    )
  }
];

export default function AnnotationModal({
  isOpen,
  onClose,
  currentUser,
  platforms = [],
  products = [],
  onSave
}) {
  const [selectedType, setSelectedType] = useState('entrega_local');
  const [selectedDate, setSelectedDate] = useState(() => getTodayIso());
  const [selectedPlatform, setSelectedPlatform] = useState('');
  const [sku, setSku] = useState('');
  const [skuItems, setSkuItems] = useState([{ sku: '', qtd: '' }]);
  const [pedido, setPedido] = useState('');
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [successToast, setSuccessToast] = useState(false);

  if (!isOpen) return null;

  // Regras de exibição de campos por marcador:
  // - Entrega Local: Valor
  // - Retira Fábrica e Gasto Pontual: Descrição e Valor
  // - Entrada e Transferência: Múltiplos SKUs + Qtd e Descrição (sem Plataforma, Pedido ou Valor)
  // - Envio Próprio, Prejuízo e Anotação: Plataforma, SKU, Pedido, Descrição e Valor
  const isMultiSkuType = selectedType === 'entrada' || selectedType === 'transferencia';
  const showPlatform = selectedType === 'envio_proprio' || selectedType === 'prejuizo' || selectedType === 'anotacao' || selectedType === 'juros';
  const showSku = selectedType === 'envio_proprio' || selectedType === 'prejuizo' || selectedType === 'anotacao';
  const showPedido = selectedType === 'envio_proprio' || selectedType === 'prejuizo' || selectedType === 'anotacao';
  const showDescricao = selectedType !== 'entrega_local'; // Todos exceto Entrega Local
  const showValor = !isMultiSkuType; // Disponível em todos exceto Entrada e Transferência

  const handleAddSkuItem = () => {
    setSkuItems(prev => [...prev, { sku: '', qtd: '' }]);
  };

  const handleRemoveSkuItem = (idx) => {
    setSkuItems(prev => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleChangeSkuItem = (idx, field, val) => {
    setSkuItems(prev => prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item)));
  };

  const handleSelectType = (id) => {
    setSelectedType(id);
    if (id === 'entrega_local') {
      setSelectedPlatform('Nenhuma');
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    const chosenType = ANNOTATION_TYPES.find(t => t.id === selectedType);
    const marcadorLabel = chosenType ? chosenType.label : 'Anotação';

    const cleanPlatform = selectedPlatform.trim();
    const platValue = (!showPlatform || !cleanPlatform || cleanPlatform === 'Nenhuma' || cleanPlatform === '-') ? '-' : cleanPlatform;

    // Gera ID numérico único de 4 dígitos
    const randomId = String(Math.floor(1000 + Math.random() * 9000));

    // Data e Hora completas: dd/mm hh:mm:ss
    const dateTimeFormatted = getNowDateTimeFormatted(selectedDate);
    // Data simples dd/mm
    const dateSimple = (() => {
      if (selectedDate && selectedDate.includes('-')) {
        const [, m, d] = selectedDate.split('-');
        return `${d.padStart(2, '0')}/${m.padStart(2, '0')}`;
      }
      return getTodayFormatted();
    })();

    const formattedMultiSku = isMultiSkuType
      ? skuItems
          .filter(item => item.sku && item.sku.trim())
          .map(item => {
            const s = item.sku.trim();
            const q = String(item.qtd || '').trim();
            return q ? `${s} - ${q}` : s;
          })
          .join(', ')
      : '';

    const payload = {
      id: randomId,
      date: dateSimple,
      dateTime: dateTimeFormatted,
      dataHora: dateTimeFormatted,
      data: dateTimeFormatted,
      marcador: marcadorLabel,
      type: marcadorLabel,
      platform: platValue,
      plataforma: platValue,
      sku: isMultiSkuType ? formattedMultiSku : (showSku ? sku.trim() : ''),
      pedido: showPedido ? pedido.trim() : '',
      orderNumber: showPedido ? pedido.trim() : '',
      descricao: showDescricao ? descricao.trim() : '',
      description: showDescricao ? descricao.trim() : '',
      notes: showDescricao ? descricao.trim() : '',
      observacao: showDescricao ? descricao.trim() : '',
      valor: showValor ? valor.trim() : '',
      value: showValor ? valor.trim() : '',
      usuario: currentUser?.name || 'Allyson',
      createdAt: new Date().toISOString()
    };

    try {
      if (onSave) {
        await onSave(payload);
      }
      setSuccessToast(true);
      setTimeout(() => {
        setSuccessToast(false);
        // Limpa formulário e fecha
        setValor('');
        setSelectedPlatform('');
        setSku('');
        setSkuItems([{ sku: '', qtd: '' }]);
        setPedido('');
        setDescricao('');
        setSelectedType('entrega_local');
        onClose();
      }, 700);
    } catch (e) {
      console.error(e);
      alert('Ocorreu um erro ao salvar a anotação.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: 'rgba(15, 23, 42, 0.45)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        animation: 'fadeIn 0.2s ease-out'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
    >
      <div
        style={{
          background: '#ffffff',
          width: '100%',
          maxWidth: '460px',
          maxHeight: '92vh',
          overflowY: 'auto',
          borderRadius: '28px',
          boxShadow: '0 25px 50px -12px rgba(91, 33, 182, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          padding: '24px 22px',
          boxSizing: 'border-box'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Topo com Cabeçalho "Nota" e Botão Fechar (X) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
          <h2 style={{
            fontSize: '24px',
            fontWeight: '800',
            color: '#1e293b',
            letterSpacing: '-0.5px',
            margin: 0
          }}>
            Nota
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            title="Fechar"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: '#f1f5f9',
              color: '#64748b',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#e2e8f0';
              e.currentTarget.style.color = '#0f172a';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#f1f5f9';
              e.currentTarget.style.color = '#64748b';
            }}
          >
            <X size={20} strokeWidth={2.5} />
          </button>
        </div>

        {/* Grade com os 8 Ícones oficiais: 2 Linhas com 4 Ícones cada */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            columnGap: '8px',
            rowGap: '14px',
            marginBottom: '22px',
            justifyItems: 'center',
            alignItems: 'start',
            width: '100%'
          }}
        >
          {ANNOTATION_TYPES.map((t) => {
            const isSelected = selectedType === t.id;
            return (
              <div
                key={t.id}
                onClick={() => handleSelectType(t.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  cursor: 'pointer',
                  userSelect: 'none',
                  width: '100%',
                  maxWidth: '96px'
                }}
              >
                {/* Círculo do Ícone: Roxo (#6d28d9) ou Verde se selecionado (#22c55e) */}
                <div
                  style={{
                    width: '52px',
                    height: '52px',
                    borderRadius: '50%',
                    background: isSelected ? '#22c55e' : '#6d28d9',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: isSelected
                      ? '0 6px 14px rgba(34, 197, 94, 0.4)'
                      : '0 4px 10px rgba(109, 40, 217, 0.25)',
                    transform: isSelected ? 'scale(1.05)' : 'scale(1)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {t.svg}
                </div>

                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: isSelected ? '800' : '700',
                    color: isSelected ? '#15803d' : '#6d28d9',
                    textAlign: 'center',
                    marginTop: '6px',
                    lineHeight: '1.2',
                    wordBreak: 'break-word',
                    width: '100%'
                  }}
                >
                  {t.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Campos do Formulário Dinâmicos conforme o Marcador Selecionado */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
          {/* Campo: Data (Presente em todos os marcadores, padrão hoje) */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <label
              style={{
                fontSize: '16px',
                fontWeight: '800',
                color: '#0f172a',
                letterSpacing: '-0.3px',
                flexShrink: 0
              }}
            >
              Data
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              style={{
                width: '62%',
                height: '42px',
                borderRadius: '10px',
                border: '1.5px solid #cbd5e1',
                padding: '0 12px',
                fontSize: '14px',
                fontWeight: '700',
                color: '#0f172a',
                outline: 'none',
                boxSizing: 'border-box',
                background: '#ffffff',
                cursor: 'pointer'
              }}
            />
          </div>

          {/* Campo: Plataforma */}
          {showPlatform && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <label
                style={{
                  fontSize: '16px',
                  fontWeight: '800',
                  color: '#0f172a',
                  letterSpacing: '-0.3px',
                  flexShrink: 0
                }}
              >
                Plataforma
              </label>
              <select
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
                style={{
                  width: '62%',
                  height: '42px',
                  borderRadius: '10px',
                  border: '1.5px solid #cbd5e1',
                  padding: '0 12px',
                  fontSize: '14px',
                  fontWeight: '700',
                  color: selectedPlatform ? '#0f172a' : '#64748b',
                  outline: 'none',
                  boxSizing: 'border-box',
                  background: '#ffffff',
                  cursor: 'pointer'
                }}
              >
                <option value="">Selecione a plataforma...</option>
                <option value="Nenhuma">Nenhum</option>
                {platforms && platforms.length > 0 ? (
                  platforms.map((p) => {
                    const pName = typeof p === 'string' ? p : p.name;
                    const pId = typeof p === 'string' ? p : (p.id || p.name);
                    return (
                      <option key={pId} value={pName}>
                        {pName}
                      </option>
                    );
                  })
                ) : (
                  <>
                    <option value="Shopee JBC">Shopee JBC</option>
                    <option value="Shopee Izabela">Shopee Izabela</option>
                    <option value="Mercado Livre">Mercado Livre</option>
                    <option value="Amazon">Amazon</option>
                    <option value="Magalu">Magalu</option>
                    <option value="Shein">Shein</option>
                    <option value="Geral / Outros">Geral / Outros</option>
                  </>
                )}
              </select>
            </div>
          )}

          {/* Campo: Múltiplos SKUs + Quantidade (Entrada e Transferência) */}
          {isMultiSkuType && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label
                  style={{
                    fontSize: '15px',
                    fontWeight: '800',
                    color: '#0f172a',
                    letterSpacing: '-0.3px'
                  }}
                >
                  SKUs e Quantidades
                </label>
                <button
                  type="button"
                  onClick={handleAddSkuItem}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 10px',
                    borderRadius: '8px',
                    border: '1px solid #ddd6fe',
                    background: '#f5f3ff',
                    color: '#6d28d9',
                    fontSize: '12px',
                    fontWeight: '800',
                    cursor: 'pointer'
                  }}
                >
                  <Plus size={14} strokeWidth={2.5} />
                  <span>Adicionar SKU</span>
                </button>
              </div>

              {products && products.length > 0 && (
                <datalist id="annotation-multi-sku-list">
                  {products.map((p) => (
                    <option key={p.id} value={p.sku}>
                      {p.sku} {p.title ? `- ${p.title}` : ''}
                    </option>
                  ))}
                </datalist>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {skuItems.map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="text"
                      list={products && products.length > 0 ? 'annotation-multi-sku-list' : undefined}
                      value={item.sku}
                      onChange={(e) => handleChangeSkuItem(idx, 'sku', e.target.value)}
                      placeholder="SKU (ex: Band G)"
                      style={{
                        flex: 1,
                        height: '40px',
                        borderRadius: '10px',
                        border: '1.5px solid #cbd5e1',
                        padding: '0 10px',
                        fontSize: '14px',
                        fontWeight: '700',
                        color: '#0f172a',
                        outline: 'none',
                        boxSizing: 'border-box',
                        background: '#ffffff'
                      }}
                    />
                    <input
                      type="number"
                      min="1"
                      value={item.qtd}
                      onChange={(e) => handleChangeSkuItem(idx, 'qtd', e.target.value)}
                      placeholder="Qtd"
                      style={{
                        width: '78px',
                        height: '40px',
                        borderRadius: '10px',
                        border: '1.5px solid #cbd5e1',
                        padding: '0 10px',
                        fontSize: '14px',
                        fontWeight: '700',
                        color: '#0f172a',
                        outline: 'none',
                        boxSizing: 'border-box',
                        background: '#ffffff',
                        textAlign: 'center'
                      }}
                    />
                    {skuItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSkuItem(idx)}
                        title="Remover SKU"
                        style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '8px',
                          border: '1px solid #fecaca',
                          background: '#fef2f2',
                          color: '#dc2626',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          flexShrink: 0
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Campo: SKU (conforme lista de cadastro de produtos ou texto livre) */}
          {showSku && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <label
                style={{
                  fontSize: '16px',
                  fontWeight: '800',
                  color: '#0f172a',
                  letterSpacing: '-0.3px',
                  flexShrink: 0
                }}
              >
                SKU
              </label>
              {products && products.length > 0 ? (
                <div style={{ width: '62%', position: 'relative' }}>
                  <input
                    type="text"
                    list="annotation-sku-list"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="Selecione ou digite..."
                    style={{
                      width: '100%',
                      height: '42px',
                      borderRadius: '10px',
                      border: '1.5px solid #cbd5e1',
                      padding: '0 12px',
                      fontSize: '14px',
                      fontWeight: '700',
                      color: '#0f172a',
                      outline: 'none',
                      boxSizing: 'border-box',
                      background: '#ffffff'
                    }}
                  />
                  <datalist id="annotation-sku-list">
                    {products.map((p) => (
                      <option key={p.id} value={p.sku}>
                        {p.sku} {p.title ? `- ${p.title}` : ''}
                      </option>
                    ))}
                  </datalist>
                </div>
              ) : (
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="SKU do produto..."
                  style={{
                    width: '62%',
                    height: '42px',
                    borderRadius: '10px',
                    border: '1.5px solid #cbd5e1',
                    padding: '0 12px',
                    fontSize: '14px',
                    fontWeight: '700',
                    color: '#0f172a',
                    outline: 'none',
                    boxSizing: 'border-box',
                    background: '#ffffff'
                  }}
                />
              )}
            </div>
          )}

          {/* Campo: Pedido */}
          {showPedido && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <label
                style={{
                  fontSize: '16px',
                  fontWeight: '800',
                  color: '#0f172a',
                  letterSpacing: '-0.3px',
                  flexShrink: 0
                }}
              >
                Pedido
              </label>
              <input
                type="text"
                value={pedido}
                onChange={(e) => setPedido(e.target.value)}
                placeholder="Ex: 261104..."
                style={{
                  width: '62%',
                  height: '42px',
                  borderRadius: '10px',
                  border: '1.5px solid #cbd5e1',
                  padding: '0 12px',
                  fontSize: '14px',
                  fontWeight: '700',
                  color: '#0f172a',
                  outline: 'none',
                  boxSizing: 'border-box',
                  background: '#ffffff',
                  fontFamily: "'JetBrains Mono', monospace"
                }}
              />
            </div>
          )}

          {/* Campo: Descrição / Observação */}
          {showDescricao && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <label
                style={{
                  fontSize: '16px',
                  fontWeight: '800',
                  color: '#0f172a',
                  letterSpacing: '-0.3px',
                  flexShrink: 0
                }}
              >
                Descrição
              </label>
              {selectedType === 'juros' ? (
                <select
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  style={{
                    width: '62%',
                    height: '42px',
                    borderRadius: '10px',
                    border: '1.5px solid #cbd5e1',
                    padding: '0 12px',
                    fontSize: '14px',
                    fontWeight: '700',
                    color: descricao ? '#0f172a' : '#64748b',
                    outline: 'none',
                    boxSizing: 'border-box',
                    background: '#ffffff',
                    cursor: 'pointer'
                  }}
                >
                  <option value="">Selecione...</option>
                  <option value="Antecipação">Antecipação</option>
                  <option value="Cartão">Cartão</option>
                  <option value="Empréstimo">Empréstimo</option>
                </select>
              ) : (
                <input
                  type="text"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder=""
                  style={{
                    width: '62%',
                    height: '42px',
                    borderRadius: '10px',
                    border: '1.5px solid #cbd5e1',
                    padding: '0 12px',
                    fontSize: '14px',
                    fontWeight: '600',
                    color: '#0f172a',
                    outline: 'none',
                    boxSizing: 'border-box',
                    background: '#ffffff'
                  }}
                />
              )}
            </div>
          )}

          {/* Campo: Valor com máscara de moeda R$ xx,yy */}
          {showValor && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <label
                style={{
                  fontSize: '16px',
                  fontWeight: '800',
                  color: '#0f172a',
                  letterSpacing: '-0.3px',
                  flexShrink: 0
                }}
              >
                Valor
              </label>
              <input
                type="text"
                value={valor}
                onChange={(e) => setValor(formatCurrencyInput(e.target.value))}
                placeholder="R$ 0,00"
                style={{
                  width: '62%',
                  height: '42px',
                  borderRadius: '10px',
                  border: '1.5px solid #cbd5e1',
                  padding: '0 12px',
                  fontSize: '15px',
                  fontWeight: '700',
                  color: '#0f172a',
                  outline: 'none',
                  boxSizing: 'border-box',
                  background: '#ffffff'
                }}
              />
            </div>
          )}
        </div>

        {/* Botão Salvar */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '28px' }}>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            style={{
              background: successToast ? '#22c55e' : '#6d28d9',
              color: '#ffffff',
              border: 'none',
              borderRadius: '9999px',
              padding: '12px 32px',
              fontSize: '16px',
              fontWeight: '900',
              cursor: isSaving ? 'not-allowed' : 'pointer',
              boxShadow: successToast
                ? '0 6px 16px rgba(34, 197, 94, 0.4)'
                : '0 6px 16px rgba(109, 40, 217, 0.35)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s ease',
              minWidth: '120px',
              justifyContent: 'center'
            }}
            onMouseEnter={(e) => {
              if (!isSaving && !successToast) e.currentTarget.style.background = '#5b21b6';
            }}
            onMouseLeave={(e) => {
              if (!isSaving && !successToast) e.currentTarget.style.background = '#6d28d9';
            }}
          >
            {successToast ? (
              <>
                <Check size={20} strokeWidth={3} /> Salvo!
              </>
            ) : isSaving ? (
              'Salvando...'
            ) : (
              'Salvar'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
