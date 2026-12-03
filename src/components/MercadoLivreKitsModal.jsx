import React, { useState, useEffect, useMemo } from 'react';
import { X, Layers, Info, Copy, Check } from 'lucide-react';
import ProductSearchAutocomplete from './ProductSearchAutocomplete';
import { getMLFreight, getConsideredWeight } from '../utils/pricingCalculators';

// Formata para moeda brasileira BRL R$ 0,00
function formatBRL(val) {
  const num = typeof val === 'number' ? val : parseFloat(val) || 0;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Formata número puro para valor monetário com máscara R$ 0,00 a partir de digitação (sem zero na frente)
function formatCurrencyInput(val) {
  if (val === null || val === undefined) return '';
  const digits = String(val).replace(/\D/g, '');
  if (!digits) return '';
  const num = parseInt(digits, 10) / 100;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Converte string monetária "R$ 49,90" ou número para float puro
function parseCurrencyToNumber(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val) return 0;
  const digits = String(val).replace(/\D/g, '');
  if (!digits) return 0;
  return parseInt(digits, 10) / 100;
}

/**
 * Retorna as cores da Margem e do Lucro Líquido conforme a regra:
 * < 5%         -> Vermelho
 * até 9,99%    -> Laranja
 * até 11,99%   -> Amarelo
 * até 19,99%   -> Verde
 * a partir 20% -> Azul
 */
function getMarginTheme(margemPct) {
  const m = parseFloat(margemPct) || 0;
  if (m < 5.0) {
    return {
      color: '#dc2626',
      bg: '#fef2f2',
      border: '#fca5a5'
    };
  } else if (m <= 9.99) {
    return {
      color: '#ea580c',
      bg: '#fff7ed',
      border: '#fdba74'
    };
  } else if (m <= 11.99) {
    return {
      color: '#d97706',
      bg: '#fefce8',
      border: '#fde047'
    };
  } else if (m <= 19.99) {
    return {
      color: '#16a34a',
      bg: '#f0fdf4',
      border: '#86efac'
    };
  } else {
    return {
      color: '#2563eb',
      bg: '#eff6ff',
      border: '#93c5fd'
    };
  }
}

export default function MercadoLivreKitsModal({
  isOpen,
  onClose,
  product = null,
  initialProduct = null,
  products = []
}) {
  // Produto selecionado no autocomplete de produtos
  const [selectedProd, setSelectedProd] = useState(null);
  const [productSearchText, setProductSearchText] = useState('');

  // Valores em formato monetário com máscara R$ 00,00 (sem zero na frente)
  const [custoStr, setCustoStr] = useState('');
  const [precoUnStr, setPrecoUnStr] = useState('');

  // Tipo de anúncio ML: 'classico' (12%) ou 'premium' (16.5%)
  const [listingType, setListingType] = useState('classico');

  // Peso unitário em kg (auto-preenchido pelo produto ou editável)
  const [pesoUnStr, setPesoUnStr] = useState('0.50');

  // Descontos em %
  const [desc2Unid, setDesc2Unid] = useState(5);
  const [desc3Unid, setDesc3Unid] = useState(10);
  const comissaoVendedor = 25; // em % do Lucro Bruto (25%)

  // Estado para indicar qual linha acabou de ser copiada
  const [copiedIndex, setCopiedIndex] = useState(null);

  const handleCopyPrice = (valor, idx) => {
    const formatted = typeof valor === 'number' ? valor.toFixed(2).replace('.', ',') : String(valor).replace('.', ',');
    navigator.clipboard.writeText(formatted);
    setCopiedIndex(idx);
    setTimeout(() => {
      setCopiedIndex(prev => (prev === idx ? null : prev));
    }, 1800);
  };

  // Quando o modal abre, sincroniza o produto inicial (se houver)
  useEffect(() => {
    if (isOpen) {
      const p = initialProduct || product;
      if (p && p.id) {
        setSelectedProd(p);
        const label = `${p.sku || ''} - ${p.title || p.product || p.nome || ''}`.replace(/^\s*-\s*/, '');
        setProductSearchText(label);
        const rawCost = typeof p.cost === 'number' ? p.cost : parseFloat(String(p.cost ?? p.custo ?? 0).replace(',', '.')) || 0;
        setCustoStr(formatBRL(rawCost));
        const initialPrice = rawCost > 0 ? (rawCost * 2) : 45.00;
        setPrecoUnStr(formatBRL(initialPrice));
        const pesoCons = getConsideredWeight(p);
        setPesoUnStr(pesoCons > 0 ? pesoCons.toFixed(2) : '0.50');
      } else {
        setSelectedProd(null);
        setProductSearchText('');
        setCustoStr(formatBRL(0));
        setPrecoUnStr('');
        setPesoUnStr('0.50');
      }
    }
  }, [isOpen, initialProduct, product]);

  const handleSelectProduct = (chosen) => {
    setSelectedProd(chosen);
    if (chosen) {
      const label = `${chosen.sku || ''} - ${chosen.title || chosen.product || chosen.nome || ''}`.replace(/^\s*-\s*/, '');
      setProductSearchText(label);
      const rawCost = typeof chosen.cost === 'number' ? chosen.cost : parseFloat(String(chosen.cost ?? chosen.custo ?? 0).replace(',', '.')) || 0;
      setCustoStr(formatBRL(rawCost));
      const initialPrice = rawCost > 0 ? (rawCost * 2) : 45.00;
      setPrecoUnStr(formatBRL(initialPrice));
      const pesoCons = getConsideredWeight(chosen);
      setPesoUnStr(pesoCons > 0 ? pesoCons.toFixed(2) : '0.50');
    } else {
      setProductSearchText('');
      setCustoStr(formatBRL(0));
      setPesoUnStr('0.50');
    }
  };

  const handleCustoChange = (e) => {
    const raw = e.target.value;
    const digits = raw.replace(/\D/g, '');
    if (!digits) {
      setCustoStr('');
      return;
    }
    setCustoStr(formatCurrencyInput(digits));
  };

  const handlePrecoUnChange = (e) => {
    const raw = e.target.value;
    const digits = raw.replace(/\D/g, '');
    if (!digits) {
      setPrecoUnStr('');
      return;
    }
    setPrecoUnStr(formatCurrencyInput(digits));
  };

  const custoNum = parseCurrencyToNumber(custoStr);
  const precoUnNum = parseCurrencyToNumber(precoUnStr);
  const pesoUnNum = Math.max(0.01, parseFloat(String(pesoUnStr).replace(',', '.')) || 0.5);
  const taxaPct = listingType === 'premium' ? 16.5 : 12;

  // Calcula os 3 cenários (1 unid, 2 unid, 3 unid)
  const rows = useMemo(() => {
    const d2 = (parseFloat(desc2Unid) || 0) / 100;
    const d3 = (parseFloat(desc3Unid) || 0) / 100;
    const comissaoPct = comissaoVendedor / 100;

    const configs = [
      { qtd: 1, label: '1 unid', preco: precoUnNum },
      { qtd: 2, label: '2 unid', preco: precoUnNum * 2 * (1 - d2) },
      { qtd: 3, label: '3 unid', preco: precoUnNum * 3 * (1 - d3) }
    ];

    return configs.map(cfg => {
      const preco = cfg.preco;
      const pesoKit = pesoUnNum * cfg.qtd;
      const frete = preco > 0 ? getMLFreight(preco, pesoKit) : 0;
      const tarifa = preco * (taxaPct / 100);
      const recebido = preco - tarifa - frete;
      const custoTotal = custoNum * cfg.qtd;
      const lucroBruto = recebido - custoTotal;
      const comissao = Math.max(0, lucroBruto * comissaoPct);
      const lucroLiq = lucroBruto - comissao;
      const margem = preco > 0 ? (lucroLiq / preco) * 100 : 0;
      const lucroPorUnid = cfg.qtd > 0 ? lucroLiq / cfg.qtd : 0;

      return {
        ...cfg,
        pesoKit,
        taxaPct,
        frete,
        recebido,
        lucroBruto,
        comissao,
        lucroLiq,
        margem,
        lucroPorUnid
      };
    });
  }, [custoNum, precoUnNum, pesoUnNum, taxaPct, desc2Unid, desc3Unid]);

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.7)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
        padding: '16px',
        overflowY: 'auto'
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: '18px',
          width: '100%',
          maxWidth: '1080px',
          maxHeight: '92vh',
          overflowY: 'auto',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.3)',
          border: '2px solid #eab308',
          display: 'flex',
          flexDirection: 'column'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Amarelo Mercado Livre */}
        <div
          style={{
            background: '#ffe600',
            color: '#0f172a',
            padding: '18px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTopLeftRadius: '16px',
            borderTopRightRadius: '16px',
            position: 'sticky',
            top: 0,
            zIndex: 10,
            borderBottom: '1px solid #eab308'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Layers size={22} />
            <div>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '800', letterSpacing: '-0.3px', color: '#0f172a' }}>
                Precificadora de Kits — Mercado Livre
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#334155', fontWeight: '600' }}>
                Simule preços, frete por peso e margem líquida para 1, 2 e 3 unidades
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(15, 23, 42, 0.1)',
              border: 'none',
              color: '#0f172a',
              borderRadius: '8px',
              width: '34px',
              height: '34px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
            title="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Corpo do Modal */}
        <div style={{ padding: '20px 24px 24px' }}>
          {/* Bloco Superior: Inputs de Referência (Esquerda) + Tabela de Taxas ML (Direita) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              gap: '20px',
              marginBottom: '22px',
              alignItems: 'start'
            }}
          >
            {/* Card Esquerdo: Parâmetros */}
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '14px',
                padding: '16px 18px'
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: '800', color: '#a16207', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px' }}>
                Dados de Referência
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {/* Produto (Autocomplete igual à aba Precificação) */}
                <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr', alignItems: 'center', gap: '10px' }}>
                  <label style={{ fontSize: '13px', fontWeight: '700', color: '#334155' }}>Produto</label>
                  <div style={{ position: 'relative' }}>
                    <ProductSearchAutocomplete
                      products={products}
                      selectedProduct={selectedProd}
                      onSelect={handleSelectProduct}
                      searchText={productSearchText}
                      onSearchChange={setProductSearchText}
                      placeholder="Pesquisar produto..."
                      showCost={true}
                    />
                  </div>
                </div>

                {/* Custo */}
                <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr', alignItems: 'center', gap: '10px' }}>
                  <label style={{ fontSize: '13px', fontWeight: '700', color: '#334155' }}>Custo</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={custoStr}
                    onChange={handleCustoChange}
                    placeholder="R$ 0,00"
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '14px',
                      fontWeight: '700',
                      color: '#0f172a',
                      background: '#ffffff',
                      outline: 'none'
                    }}
                  />
                </div>

                {/* Preço Un */}
                <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr', alignItems: 'center', gap: '10px' }}>
                  <label style={{ fontSize: '13px', fontWeight: '700', color: '#334155' }}>Preço Un</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={precoUnStr}
                    onChange={handlePrecoUnChange}
                    placeholder="R$ 0,00"
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '2px solid #eab308',
                      fontSize: '15px',
                      fontWeight: '800',
                      color: '#0f172a',
                      background: '#fefce8',
                      outline: 'none'
                    }}
                  />
                </div>

                {/* Tipo de Anúncio (Clássico 12% / Premium 16,5%) + Peso Un */}
                <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr', alignItems: 'center', gap: '10px' }}>
                  <label style={{ fontSize: '13px', fontWeight: '700', color: '#334155' }}>Anúncio</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setListingType('classico')}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        border: listingType === 'classico' ? '2px solid #16a34a' : '1px solid #cbd5e1',
                        background: listingType === 'classico' ? '#dcfce7' : '#ffffff',
                        color: listingType === 'classico' ? '#15803d' : '#475569',
                        fontWeight: '800',
                        fontSize: '12px',
                        cursor: 'pointer'
                      }}
                    >
                      C · Clássico (12%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setListingType('premium')}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        border: listingType === 'premium' ? '2px solid #2563eb' : '1px solid #cbd5e1',
                        background: listingType === 'premium' ? '#dbeafe' : '#ffffff',
                        color: listingType === 'premium' ? '#1d4ed8' : '#475569',
                        fontWeight: '800',
                        fontSize: '12px',
                        cursor: 'pointer'
                      }}
                    >
                      P · Premium (16,5%)
                    </button>
                  </div>
                </div>

                {/* Peso Unitário */}
                <div style={{ display: 'grid', gridTemplateColumns: '110px 1fr', alignItems: 'center', gap: '10px' }}>
                  <label style={{ fontSize: '13px', fontWeight: '700', color: '#334155' }}>Peso Un (kg)</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="number"
                      step="0.05"
                      min="0.01"
                      value={pesoUnStr}
                      onChange={(e) => setPesoUnStr(e.target.value)}
                      style={{
                        width: '100px',
                        padding: '7px 10px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '14px',
                        fontWeight: '700',
                        color: '#0f172a',
                        background: '#ffffff',
                        outline: 'none'
                      }}
                    />
                    <span style={{ fontSize: '11px', color: '#64748b' }}>
                      Kit 2un: {(pesoUnNum * 2).toFixed(2)}kg · 3un: {(pesoUnNum * 3).toFixed(2)}kg
                    </span>
                  </div>
                </div>

                {/* Descontos 2 e 3 unid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '4px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                      Desc 2 unid (%)
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="90"
                        value={desc2Unid}
                        onChange={(e) => setDesc2Unid(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '7px 26px 7px 10px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '14px',
                          fontWeight: '700',
                          color: '#0f172a',
                          background: '#ffffff',
                          boxSizing: 'border-box'
                        }}
                      />
                      <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '13px', fontWeight: '700', color: '#64748b' }}>%</span>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                      Desc 3 unid (%)
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="90"
                        value={desc3Unid}
                        onChange={(e) => setDesc3Unid(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '7px 26px 7px 10px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '14px',
                          fontWeight: '700',
                          color: '#0f172a',
                          background: '#ffffff',
                          boxSizing: 'border-box'
                        }}
                      />
                      <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '13px', fontWeight: '700', color: '#64748b' }}>%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Card Direito: Resumo das Regras Mercado Livre */}
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '14px',
                overflow: 'hidden'
              }}
            >
              <div
                style={{
                  background: '#ffe600',
                  color: '#0f172a',
                  padding: '8px 14px',
                  fontSize: '12px',
                  fontWeight: '800',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Info size={14} />
                <span>Regras Mercado Livre (Por Peso e Preço)</span>
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ background: '#fef9c3', borderBottom: '1px solid #fde047' }}>
                    <th style={{ padding: '7px 12px', textAlign: 'left', color: '#854d0e', fontWeight: '700' }}>Faixa de Preço</th>
                    <th style={{ padding: '7px 12px', textAlign: 'center', color: '#854d0e', fontWeight: '700' }}>Tarifa</th>
                    <th style={{ padding: '7px 12px', textAlign: 'right', color: '#854d0e', fontWeight: '700' }}>Frete / Taxa Fixa</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { faixa: 'Até R$ 18,99', taxa: `${taxaPct}%`, frete: 'Tabela peso (a partir R$ 5,65)' },
                    { faixa: 'R$ 19,00 a R$ 48,99', taxa: `${taxaPct}%`, frete: 'Tabela peso (a partir R$ 6,55)' },
                    { faixa: 'R$ 49,00 a R$ 78,99', taxa: `${taxaPct}%`, frete: 'Tabela peso (a partir R$ 7,75)' },
                    { faixa: 'R$ 79,00 a R$ 99,99', taxa: `${taxaPct}%`, frete: 'Frete grátis (a partir R$ 11,97)' },
                    { faixa: 'A partir de R$ 100,00', taxa: `${taxaPct}%`, frete: 'Tabela peso ML (100–200+)' }
                  ].map((item, idx) => (
                    <tr key={idx} style={{ borderBottom: idx < 4 ? '1px solid #e2e8f0' : 'none', background: idx % 2 === 0 ? '#ffffff' : '#fefce8' }}>
                      <td style={{ padding: '6px 12px', fontWeight: '600', color: '#334155' }}>{item.faixa}</td>
                      <td style={{ padding: '6px 12px', textAlign: 'center', fontWeight: '700', color: '#a16207' }}>{item.taxa}</td>
                      <td style={{ padding: '6px 12px', textAlign: 'right', fontWeight: '600', color: '#0f172a' }}>{item.frete}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Legenda de Cores da Margem */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '12px',
              fontSize: '11px',
              fontWeight: '700',
              color: '#475569'
            }}
          >
            <span>Legenda Margem:</span>
            <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#fef2f2', color: '#dc2626', border: '1px solid #fca5a5' }}>{'< 5% Vermelho'}</span>
            <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#fff7ed', color: '#ea580c', border: '1px solid #fdba74' }}>{'até 9,99% Laranja'}</span>
            <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#fefce8', color: '#d97706', border: '1px solid #fde047' }}>{'até 11,99% Amarelo'}</span>
            <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#f0fdf4', color: '#16a34a', border: '1px solid #86efac' }}>{'até 19,99% Verde'}</span>
            <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#eff6ff', color: '#2563eb', border: '1px solid #93c5fd' }}>{'≥ 20% Azul'}</span>
          </div>

          {/* Tabela Principal de Resultados (1, 2 e 3 unid) */}
          <div style={{ overflowX: 'auto', borderRadius: '14px', border: '1px solid #cbd5e1', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '840px' }}>
              <thead>
                <tr style={{ background: '#ffe600', color: '#0f172a' }}>
                  <th style={{ padding: '12px 12px', textAlign: 'left', fontWeight: '800' }}>Qtd</th>
                  <th style={{ padding: '12px 10px', textAlign: 'right', fontWeight: '800' }}>Preço</th>
                  <th style={{ padding: '12px 10px', textAlign: 'center', fontWeight: '800' }}>Taxa %</th>
                  <th style={{ padding: '12px 10px', textAlign: 'right', fontWeight: '800' }}>Frete</th>
                  <th style={{ padding: '12px 10px', textAlign: 'right', fontWeight: '800' }}>Recebido</th>
                  <th style={{ padding: '12px 10px', textAlign: 'right', fontWeight: '800' }}>Lucro Bruto</th>
                  <th style={{ padding: '12px 10px', textAlign: 'right', fontWeight: '800' }}>Comissão (25%)</th>
                  <th style={{ padding: '12px 10px', textAlign: 'right', fontWeight: '800' }}>Lucro Líq</th>
                  <th style={{ padding: '12px 10px', textAlign: 'center', fontWeight: '800' }}>Margem</th>
                  <th style={{ padding: '12px 12px', textAlign: 'right', fontWeight: '800' }}>Lucro por Unid</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, idx) => {
                  const mTheme = getMarginTheme(r.margem);
                  return (
                    <tr
                      key={r.qtd}
                      style={{
                        borderBottom: idx < rows.length - 1 ? '1px solid #e2e8f0' : 'none',
                        background: idx % 2 === 0 ? '#ffffff' : '#fefce8'
                      }}
                    >
                      <td style={{ padding: '13px 12px', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap' }}>
                        <div>{r.label}</div>
                        <div style={{ fontSize: '10px', fontWeight: '600', color: '#64748b' }}>
                          {r.pesoKit.toFixed(2)} kg
                        </div>
                      </td>
                      <td style={{ padding: '13px 10px', textAlign: 'right', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <span>{formatBRL(r.preco)}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyPrice(r.preco, idx)}
                            title="Copiar preço"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '4px',
                              borderRadius: '6px',
                              border: copiedIndex === idx ? '1px solid #86efac' : '1px solid #e2e8f0',
                              background: copiedIndex === idx ? '#f0fdf4' : '#f8fafc',
                              color: copiedIndex === idx ? '#16a34a' : '#64748b',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            {copiedIndex === idx ? <Check size={13} /> : <Copy size={13} />}
                          </button>
                        </div>
                      </td>
                      <td style={{ padding: '13px 10px', textAlign: 'center', fontWeight: '700', color: '#a16207' }}>
                        {r.taxaPct.toFixed(1).replace('.0', '')}%
                      </td>
                      <td style={{ padding: '13px 10px', textAlign: 'right', fontWeight: '600', color: '#475569', whiteSpace: 'nowrap' }}>
                        {formatBRL(r.frete)}
                      </td>
                      <td style={{ padding: '13px 10px', textAlign: 'right', fontWeight: '700', color: '#334155', whiteSpace: 'nowrap' }}>
                        {formatBRL(r.recebido)}
                      </td>
                      <td style={{ padding: '13px 10px', textAlign: 'right', fontWeight: '700', color: '#0f172a', whiteSpace: 'nowrap' }}>
                        {formatBRL(r.lucroBruto)}
                      </td>
                      <td style={{ padding: '13px 10px', textAlign: 'right', fontWeight: '600', color: '#64748b', whiteSpace: 'nowrap' }}>
                        {formatBRL(r.comissao)}
                      </td>
                      {/* Lucro Líquido com a cor da margem */}
                      <td
                        style={{
                          padding: '13px 10px',
                          textAlign: 'right',
                          fontWeight: '800',
                          color: mTheme.color,
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {formatBRL(r.lucroLiq)}
                      </td>
                      {/* Margem com badge colorido */}
                      <td style={{ padding: '13px 10px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '4px 10px',
                            borderRadius: '8px',
                            fontWeight: '800',
                            fontSize: '13px',
                            background: mTheme.bg,
                            color: mTheme.color,
                            border: `1px solid ${mTheme.border}`
                          }}
                        >
                          {r.margem.toFixed(1).replace('.', ',')}%
                        </span>
                      </td>
                      <td
                        style={{
                          padding: '13px 12px',
                          textAlign: 'right',
                          fontWeight: '800',
                          color: mTheme.color,
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {formatBRL(r.lucroPorUnid)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
