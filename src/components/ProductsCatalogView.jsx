import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit2, Check, Package, Eye, EyeOff, Copy, Box, X, Camera, Loader2, SlidersHorizontal } from 'lucide-react';
import { SheetsApi as sheetsApi } from '../services/sheetsApi';
import ProductSearchAutocomplete from './ProductSearchAutocomplete';
import {
  calculateShopee,
  calculateMercadoLivre,
  calculateAmazon,
  calculateMagalu,
  findPriceForTargetMargin
} from '../utils/pricingCalculators';

// Helper de estilo da margem líquida da Precificadora:
// < 10% = Vermelho
// 10% a 14.99% = Amarelo / Dourado
// >= 15% = Verde
function getMarginBadgeStyle(marginVal) {
  let num = 0;
  if (typeof marginVal === 'number') {
    num = marginVal;
  } else {
    const clean = String(marginVal || '').replace('%', '').replace(',', '.').trim();
    num = parseFloat(clean) || 0;
  }

  const rounded = Math.round(num * 10) / 10;

  if (rounded < 10) {
    return {
      bg: '#fee2e2',
      border: '#fca5a5',
      color: '#b91c1c',
      formatted: `${Math.round(rounded)}%`
    };
  } else if (rounded < 15) {
    return {
      bg: '#fef3c7',
      border: '#fcd34d',
      color: '#b45309',
      formatted: `${Math.round(rounded)}%`
    };
  } else {
    return {
      bg: '#dcfce7',
      border: '#86efac',
      color: '#15803d',
      formatted: `${Math.round(rounded)}%`
    };
  }
}

// Formata número para R$ XX,YY
function formatBrlNumber(num) {
  const n = typeof num === 'number' ? num : parseFloat(num) || 0;
  return `R$ ${n.toFixed(2).replace('.', ',')}`;
}

export default function ProductsCatalogView({
  products = [],
  tasks = [],
  currentUser = {},
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  platforms = []
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [visiblePlatformsProductIds, setVisiblePlatformsProductIds] = useState(new Set());
  const [hoveredCopyKey, setHoveredCopyKey] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);
  const [hoveredTooltipKey, setHoveredTooltipKey] = useState(null);
  const [uploadingPhotoId, setUploadingPhotoId] = useState(null);

  const handleUploadProductPhoto = async (prod, file) => {
    if (!file) return;
    setUploadingPhotoId(prod.id);
    try {
      const url = await sheetsApi.uploadProductImage(file, prod.sku || prod.id);
      if (onUpdateProduct) {
        onUpdateProduct(prod.id, { ...prod, imageUrl: url });
      }
    } catch (err) {
      console.error(err);
      alert('Erro ao enviar foto: ' + (err.message || 'Verifique se o Apps Script foi atualizado e autorizado no Google Drive.'));
    } finally {
      setUploadingPhotoId(null);
    }
  };

  // Definição de todas as colunas individuais e seus grupos
  const COLUMN_GROUPS = {
    basico: ['foto', 'sku', 'produto', 'custo'],
    embalado: ['embLarg', 'embComp', 'embAltura', 'embPeso'],
    prontoUso: ['prontoLarg', 'prontoComp', 'prontoAltura', 'prontoPeso'],
    extras: ['embalagem', 'custoExtra'],
    fiscal: ['ncm', 'cest'],
    marketplaces: ['shopee', 'mercadoLivre', 'magalu', 'amazon', 'pontoVenda']
  };

  // Padrão inicial caso o usuário ainda não tenha personalizado: Foto, SKU, Custo e Embalado
  const DEFAULT_VISIBLE_COLS = {
    foto: true,
    sku: true,
    produto: false,
    custo: true,
    embLarg: true,
    embComp: true,
    embAltura: true,
    embPeso: true,
    prontoLarg: false,
    prontoComp: false,
    prontoAltura: false,
    prontoPeso: false,
    embalagem: false,
    custoExtra: false,
    ncm: false,
    cest: false,
    shopee: false,
    mercadoLivre: false,
    magalu: false,
    amazon: false,
    pontoVenda: false
  };

  // Chave única por usuário para cada pessoa salvar sua própria visualização de colunas
  const userColsStorageKey = `taresk_products_visible_cols_${String(currentUser?.email || currentUser?.name || 'default').toLowerCase().trim()}`;

  // Controle de visibilidade individual de cada coluna (persistido por usuário no localStorage)
  const [visibleCols, setVisibleCols] = useState(() => {
    try {
      const saved = localStorage.getItem(userColsStorageKey);
      if (saved) return { ...DEFAULT_VISIBLE_COLS, ...JSON.parse(saved) };
    } catch (e) {}
    return DEFAULT_VISIBLE_COLS;
  });
  const [isColsMenuOpen, setIsColsMenuOpen] = useState(false);

  // Recarrega a preferência de colunas quando trocar de usuário logado
  useEffect(() => {
    try {
      const saved = localStorage.getItem(userColsStorageKey);
      if (saved) {
        setVisibleCols({ ...DEFAULT_VISIBLE_COLS, ...JSON.parse(saved) });
      } else {
        setVisibleCols(DEFAULT_VISIBLE_COLS);
      }
    } catch (e) {
      setVisibleCols(DEFAULT_VISIBLE_COLS);
    }
  }, [userColsStorageKey]);

  const persistVisibleCols = (next) => {
    setVisibleCols(next);
    try {
      localStorage.setItem(userColsStorageKey, JSON.stringify(next));
    } catch (e) {}
  };

  const toggleSingleColumn = (colKey) => {
    persistVisibleCols({ ...visibleCols, [colKey]: !visibleCols[colKey] });
  };

  const toggleColumnGroup = (groupKey) => {
    const cols = COLUMN_GROUPS[groupKey] || [groupKey];
    const allVisible = cols.every(c => !!visibleCols[c]);
    const next = { ...visibleCols };
    cols.forEach(c => { next[c] = !allVisible; });
    persistVisibleCols(next);
  };

  const isGroupActive = (groupKey) => {
    const cols = COLUMN_GROUPS[groupKey] || [groupKey];
    return cols.some(c => !!visibleCols[c]);
  };

  const getGroupCountLabel = (groupKey, baseLabel) => {
    const cols = COLUMN_GROUPS[groupKey];
    if (!cols || cols.length <= 1) return baseLabel;
    const activeCount = cols.filter(c => !!visibleCols[c]).length;
    return `${baseLabel} (${activeCount}/${cols.length})`;
  };

  // Cadastro de Tipos de Embalagem (nome + preço + medidas opcionais) persistido no localStorage
  const DEFAULT_PACKAGING_TYPES = [
    { id: 'emb_fabrica', name: 'Embalagem de Fábrica', price: 0, width: '', length: '', height: '' },
    { id: 'emb_1', name: 'Caixa P', price: 2.50, width: 20, length: 15, height: 10 },
    { id: 'emb_2', name: 'Caixa M', price: 4.00, width: 30, length: 20, height: 15 },
    { id: 'emb_3', name: 'Caixa G', price: 6.50, width: 40, length: 30, height: 20 }
  ];

  const [packagingTypes, setPackagingTypes] = useState(() => {
    try {
      const saved = localStorage.getItem('taresk_packaging_types');
      if (saved) {
        const parsed = JSON.parse(saved);
        const hasFabrica = parsed.some(p => (p.name || '').toLowerCase() === 'embalagem de fábrica');
        return hasFabrica ? parsed : [DEFAULT_PACKAGING_TYPES[0], ...parsed];
      }
    } catch (e) {}
    return DEFAULT_PACKAGING_TYPES;
  });
  const [isPackagingModalOpen, setIsPackagingModalOpen] = useState(false);
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgPrice, setNewPkgPrice] = useState('');
  const [newPkgWidth, setNewPkgWidth] = useState('');
  const [newPkgLength, setNewPkgLength] = useState('');
  const [newPkgHeight, setNewPkgHeight] = useState('');

  const savePackagingTypes = (list) => {
    setPackagingTypes(list);
    try {
      localStorage.setItem('taresk_packaging_types', JSON.stringify(list));
    } catch (e) {}
  };

  // Carrega os Tipos de Embalagem da aba "Embalagens" no Google Sheets ao abrir
  useEffect(() => {
    let active = true;
    sheetsApi.getPackagingTypes().then(remoteList => {
      if (active && Array.isArray(remoteList) && remoteList.length > 0) {
        const hasFabrica = remoteList.some(p => (p.name || '').toLowerCase() === 'embalagem de fábrica');
        const merged = hasFabrica ? remoteList : [DEFAULT_PACKAGING_TYPES[0], ...remoteList];
        savePackagingTypes(merged);
      }
    });
    return () => { active = false; };
  }, []);

  const handleAddPackagingType = (e) => {
    e.preventDefault();
    if (!newPkgName.trim()) return;
    const priceNum = parseFloat(String(newPkgPrice).replace(',', '.')) || 0;
    const wNum = newPkgWidth !== '' ? (parseFloat(String(newPkgWidth).replace(',', '.')) || '') : '';
    const lNum = newPkgLength !== '' ? (parseFloat(String(newPkgLength).replace(',', '.')) || '') : '';
    const hNum = newPkgHeight !== '' ? (parseFloat(String(newPkgHeight).replace(',', '.')) || '') : '';
    const newPkg = { id: 'emb_' + Date.now(), name: newPkgName.trim(), price: priceNum, width: wNum, length: lNum, height: hNum };
    const next = [...packagingTypes, newPkg];
    savePackagingTypes(next);
    sheetsApi.savePackagingType(newPkg);
    setNewPkgName('');
    setNewPkgPrice('');
    setNewPkgWidth('');
    setNewPkgLength('');
    setNewPkgHeight('');
  };

  const handleDeletePackagingType = (id) => {
    const target = packagingTypes.find(p => p.id === id);
    savePackagingTypes(packagingTypes.filter(p => p.id !== id));
    sheetsApi.deletePackagingType(target || id);
  };

  // Tipo de anúncio ML por produto ('classico' ou 'premium')
  const [productMlTypes, setProductMlTypes] = useState(() => {
    try {
      const saved = localStorage.getItem('taresk_product_ml_types');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  const handleToggleProductMlType = (prod) => {
    const currentType = productMlTypes[prod.id] || prod.mlListingType || 'premium';
    const nextType = currentType === 'classico' ? 'premium' : 'classico';
    const updated = { ...productMlTypes, [prod.id]: nextType };
    setProductMlTypes(updated);
    try {
      localStorage.setItem('taresk_product_ml_types', JSON.stringify(updated));
    } catch (e) {}
    if (onUpdateProduct) {
      onUpdateProduct(prod.id, { ...prod, mlListingType: nextType });
    }
  };

  const handleSelectPackagingForProduct = (prod, pkgName) => {
    const chosen = packagingTypes.find(p => p.name === pkgName);
    const pkgPrice = chosen ? (parseFloat(chosen.price) || 0) : 0;

    // Se a embalagem selecionada tiver medidas específicas (ex: Caixa P/M/G), aplica nas medidas Embalado.
    // Se for neutra (ex: Embalagem de Fábrica ou Saco 50x60 sem medidas), mantém as medidas atuais do produto!
    const updates = {
      ...prod,
      packagingType: pkgName,
      packaging: pkgPrice
    };
    if (chosen) {
      const w = parseFloat(chosen.width);
      const l = parseFloat(chosen.length);
      const h = parseFloat(chosen.height);
      if (!isNaN(w) && w > 0) updates.width = w;
      if (!isNaN(l) && l > 0) updates.length = l;
      if (!isNaN(h) && h > 0) updates.height = h;
    }

    if (onUpdateProduct) {
      onUpdateProduct(prod.id, updates);
    }
  };

  const handleCopyCell = (key, value) => {
    const text = String(value ?? '').trim();
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey(prev => (prev === key ? null : prev));
    }, 1500);
  };

  const renderCopyButton = (key, value) => {
    const isCopied = copiedKey === key;
    const isVisible = hoveredCopyKey === key || isCopied;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleCopyCell(key, value);
        }}
        title={isCopied ? 'Copiado!' : 'Copiar'}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '22px',
          height: '22px',
          padding: 0,
          borderRadius: '6px',
          border: isCopied ? '1px solid #86efac' : '1px solid #e2e8f0',
          background: isCopied ? '#f0fdf4' : '#ffffff',
          color: isCopied ? '#16a34a' : '#64748b',
          cursor: 'pointer',
          opacity: isVisible ? 1 : 0,
          pointerEvents: isVisible ? 'auto' : 'none',
          transition: 'opacity 0.15s ease, background 0.15s ease, color 0.15s ease',
          flexShrink: 0
        }}
      >
        {isCopied ? <Check size={12} /> : <Copy size={12} />}
      </button>
    );
  };

  const renderPriceBreakdownTooltip = (label, calc, costVal, openBelow = false) => {
    if (!calc) return null;
    const tarifaPct = calc.feeRate ?? calc.tarifaPct ?? calc.ratePct ?? 0;
    const tarifaVal = calc.tarifaValor ?? calc.rateValue ?? calc.tarifa ?? 0;
    const freteVal = (parseFloat(calc.frete) || 0) + (parseFloat(calc.fixedFee) || 0);
    const recebidoVal = calc.recebido ?? calc.valorRecebido ?? 0;
    const lucroBrutoVal = calc.lucroBruto ?? 0;
    const comissaoVal = calc.commission ?? calc.comissao ?? calc.comissaoVendedor ?? 0;
    const lucroLiqVal = calc.lucroLiquido ?? 0;
    const margemVal = calc.margemLiquida ?? 0;

    return (
      <div
        style={{
          position: 'absolute',
          ...(openBelow ? { top: 'calc(100% + 6px)' } : { bottom: 'calc(100% + 6px)' }),
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1000,
          background: '#0f172a',
          color: '#f8fafc',
          padding: '10px 12px',
          borderRadius: '10px',
          boxShadow: '0 10px 25px rgba(15, 23, 42, 0.35)',
          minWidth: '215px',
          textAlign: 'left',
          fontSize: '11px',
          lineHeight: '1.5',
          pointerEvents: 'none',
          whiteSpace: 'nowrap'
        }}
      >
        <div style={{ fontWeight: '800', color: '#fbbf24', marginBottom: '4px', borderBottom: '1px solid #334155', paddingBottom: '4px' }}>
          {label} — Simulação
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
          <span style={{ color: '#94a3b8' }}>Taxa ({Number(tarifaPct).toFixed(1).replace('.0', '')}%):</span>
          <strong style={{ color: '#fca5a5' }}>- {formatBrlNumber(tarifaVal)}</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
          <span style={{ color: '#94a3b8' }}>Frete / Fixa:</span>
          <strong style={{ color: '#fca5a5' }}>- {formatBrlNumber(freteVal)}</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
          <span style={{ color: '#94a3b8' }}>Recebido:</span>
          <strong>{formatBrlNumber(recebidoVal)}</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
          <span style={{ color: '#94a3b8' }}>Custo:</span>
          <strong style={{ color: '#fca5a5' }}>- {formatBrlNumber(costVal)}</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
          <span style={{ color: '#94a3b8' }}>Lucro Bruto:</span>
          <strong>{formatBrlNumber(lucroBrutoVal)}</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
          <span style={{ color: '#94a3b8' }}>Comissão (25%):</span>
          <strong style={{ color: '#fca5a5' }}>- {formatBrlNumber(comissaoVal)}</strong>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '4px', paddingTop: '4px', borderTop: '1px solid #334155' }}>
          <span style={{ color: '#cbd5e1', fontWeight: '700' }}>Lucro Líq.:</span>
          <strong style={{ color: '#4ade80' }}>{formatBrlNumber(lucroLiqVal)} ({Number(margemVal).toFixed(1).replace('.', ',')}%)</strong>
        </div>
      </div>
    );
  };

  const toggleProductPlatformsVisibility = (id) => {
    setVisiblePlatformsProductIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const [newProduct, setNewProduct] = useState({
    sku: '',
    title: '',
    cost: '',
    width: '',
    length: '',
    height: '',
    weight: ''
  });

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});

  // Armazena preços editados inline por produto e canal: { [productId]: { shopee: 29.9, mercadoLivre: 35.0, ... } }
  const [productChannelPrices, setProductChannelPrices] = useState(() => {
    try {
      const saved = localStorage.getItem('taresk_product_channel_prices');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  // Atualiza e persiste o preço de venda do marketplace para um produto
  const handleUpdateProductPrice = (productId, channelKey, newPrice) => {
    const updated = {
      ...productChannelPrices,
      [productId]: {
        ...(productChannelPrices[productId] || {}),
        [channelKey]: newPrice
      }
    };
    setProductChannelPrices(updated);
    try {
      localStorage.setItem('taresk_product_channel_prices', JSON.stringify(updated));
    } catch (e) {}

    // Salva também no objeto do produto caso seja persistido via onUpdateProduct
    const targetProd = products.find(p => p.id === productId);
    if (targetProd && onUpdateProduct) {
      const updatedChannelPrices = {
        ...(targetProd.channelPrices || {}),
        [channelKey]: newPrice
      };
      onUpdateProduct(productId, {
        ...targetProd,
        channelPrices: updatedChannelPrices
      });
    }
  };

  // Helper que obtém o preço atual (digitado pelo usuário ou calculado para 15% de margem padrão da precificadora)
  const getProductPriceAndMargin = (prod, channelKey) => {
    const cost = typeof prod.cost === 'number' && !isNaN(prod.cost)
      ? prod.cost
      : parseFloat(String(prod.cost || 0).replace(',', '.')) || 0;

    const savedPrice = productChannelPrices[prod.id]?.[channelKey] ?? prod.channelPrices?.[channelKey];
    const mlType = productMlTypes[prod.id] || prod.mlListingType || 'premium';
    const mlRate = mlType === 'classico' ? 12.0 : 16.5;

    let calcFn;
    if (channelKey === 'shopee') {
      calcFn = (p, c) => calculateShopee(p, c);
    } else if (channelKey === 'mercadoLivre') {
      calcFn = (p, c, pObj) => calculateMercadoLivre(p, c, pObj, mlRate);
    } else if (channelKey === 'amazon') {
      calcFn = (p, c, pObj) => calculateAmazon(p, c, pObj, 12.5);
    } else if (channelKey === 'magalu') {
      calcFn = (p, c, pObj) => calculateMagalu(p, c, pObj, 18.0);
    } else if (channelKey === 'pontoVenda') {
      calcFn = (p, c) => {
        const preco = parseFloat(p) || 0;
        const custoVal = parseFloat(c) || 0;
        const recebido = preco;
        const lucroBruto = recebido - custoVal;
        const commission = lucroBruto > 0 ? lucroBruto * 0.25 : 0;
        const lucroLiquido = lucroBruto - commission;
        const margemLiquida = preco > 0 ? (lucroLiquido / preco) * 100 : 0;
        return {
          price: preco,
          feeRate: 0,
          tarifaValor: 0,
          fixedFee: 0,
          frete: 0,
          recebido,
          custo: custoVal,
          lucroBruto,
          commission,
          lucroLiquido,
          margemLiquida
        };
      };
    }

    let finalPrice = 0;
    if (savedPrice !== undefined && savedPrice !== null && !isNaN(savedPrice) && savedPrice > 0) {
      finalPrice = parseFloat(savedPrice);
    } else {
      // Se ainda não houver preço digitado, calcula automaticamente o preço para atingir 15% de margem líquida
      finalPrice = findPriceForTargetMargin(calcFn, cost, prod, null, 15.0);
    }

    const calcResult = calcFn ? calcFn(finalPrice, cost, prod) : { margemLiquida: 0 };
    return {
      price: finalPrice,
      margin: calcResult.margemLiquida || 0,
      calc: calcResult,
      mlType
    };
  };

  const handleSaveNew = (e) => {
    e.preventDefault();
    if (!newProduct.sku.trim()) {
      alert('Preencha o SKU do produto.');
      return;
    }

    const costNum = parseFloat(String(newProduct.cost).replace(',', '.')) || 0;
    const widthNum = parseFloat(String(newProduct.width).replace(',', '.')) || 0;
    const lengthNum = parseFloat(String(newProduct.length).replace(',', '.')) || 0;
    const heightNum = parseFloat(String(newProduct.height).replace(',', '.')) || 0;
    const weightNum = parseFloat(String(newProduct.weight).replace(',', '.')) || 0;

    const prodToSave = {
      id: 'prod_' + Date.now(),
      sku: newProduct.sku.trim(),
      title: newProduct.title.trim() || newProduct.sku.trim(),
      product: newProduct.title.trim() || newProduct.sku.trim(),
      cost: costNum,
      width: widthNum,
      length: lengthNum,
      height: heightNum,
      weight: weightNum,
      platforms: []
    };

    onAddProduct(prodToSave);
    setNewProduct({
      sku: '',
      title: '',
      cost: '',
      width: '',
      length: '',
      height: '',
      weight: ''
    });
    setIsAdding(false);
  };

  const startEdit = (prod) => {
    setEditingId(prod.id);
    setEditForm({
      sku: prod.sku,
      title: prod.title || prod.product || '',
      cost: prod.cost,
      width: prod.width,
      length: prod.length,
      height: prod.height,
      weight: prod.weight,
      readyWidth: prod.readyWidth || 0,
      readyLength: prod.readyLength || 0,
      readyHeight: prod.readyHeight || 0,
      readyWeight: prod.readyWeight || 0,
      packagingType: prod.packagingType || '',
      packaging: prod.packaging || 0,
      extraCost: prod.extraCost || 0,
      ncm: prod.ncm || '',
      cest: prod.cest || ''
    });
  };

  const handleSaveEdit = (id) => {
    const costNum = parseFloat(String(editForm.cost).replace(',', '.')) || 0;
    const widthNum = parseFloat(String(editForm.width).replace(',', '.')) || 0;
    const lengthNum = parseFloat(String(editForm.length).replace(',', '.')) || 0;
    const heightNum = parseFloat(String(editForm.height).replace(',', '.')) || 0;
    const weightNum = parseFloat(String(editForm.weight).replace(',', '.')) || 0;
    const readyWidthNum = parseFloat(String(editForm.readyWidth).replace(',', '.')) || 0;
    const readyLengthNum = parseFloat(String(editForm.readyLength).replace(',', '.')) || 0;
    const readyHeightNum = parseFloat(String(editForm.readyHeight).replace(',', '.')) || 0;
    const readyWeightNum = parseFloat(String(editForm.readyWeight).replace(',', '.')) || 0;
    const packagingNum = parseFloat(String(editForm.packaging).replace(',', '.')) || 0;
    const extraCostNum = parseFloat(String(editForm.extraCost).replace(',', '.')) || 0;

    onUpdateProduct(id, {
      sku: editForm.sku.trim(),
      title: editForm.title.trim() || editForm.sku.trim(),
      product: editForm.title.trim() || editForm.sku.trim(),
      cost: costNum,
      width: widthNum,
      length: lengthNum,
      height: heightNum,
      weight: weightNum,
      readyWidth: readyWidthNum,
      readyLength: readyLengthNum,
      readyHeight: readyHeightNum,
      readyWeight: readyWeightNum,
      packagingType: editForm.packagingType || '',
      packaging: packagingNum,
      extraCost: extraCostNum,
      ncm: String(editForm.ncm || '').trim(),
      cest: String(editForm.cest || '').trim()
    });
    setEditingId(null);
  };

  const handleToggleProductPlatform = (prod, platformId) => {
    let currentPlatforms = prod.platforms;
    if (!currentPlatforms) {
      currentPlatforms = [];
      const relatedTasks = tasks.filter(t => t.productId === prod.id || (prod.sku && t.title?.toLowerCase().includes(prod.sku.toLowerCase())));
      const hasTaskActive = (key) => relatedTasks.some(t => t.marketplaces?.[key]?.active);
      if (hasTaskActive('shopee')) currentPlatforms.push('plat_shopee');
      if (hasTaskActive('mercadoLivre')) currentPlatforms.push('plat_ml');
      if (hasTaskActive('amazon')) currentPlatforms.push('plat_amazon');
      if (hasTaskActive('magalu')) currentPlatforms.push('plat_magalu');
    }

    const isCurrentlyActive = currentPlatforms.includes(platformId);
    const updatedPlatforms = isCurrentlyActive
      ? currentPlatforms.filter(id => id !== platformId)
      : [...currentPlatforms, platformId];

    onUpdateProduct(prod.id, {
      ...prod,
      platforms: updatedPlatforms
    });
  };

  const isProductPlatformActive = (prod, plat) => {
    if (Array.isArray(prod.platforms)) {
      return prod.platforms.includes(plat.id);
    }
    const relatedTasks = tasks.filter(t => t.productId === prod.id || (prod.sku && t.title?.toLowerCase().includes(prod.sku.toLowerCase())));
    const platName = plat.name?.toLowerCase() || '';
    if (platName.includes('shopee')) return relatedTasks.some(t => t.marketplaces?.shopee?.active);
    if (platName.includes('mercado') || platName.includes('ml')) return relatedTasks.some(t => t.marketplaces?.mercadoLivre?.active);
    if (platName.includes('amazon')) return relatedTasks.some(t => t.marketplaces?.amazon?.active);
    if (platName.includes('magalu')) return relatedTasks.some(t => t.marketplaces?.magalu?.active);
    return false;
  };

  return (
    <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '24px 20px', fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
      {/* Barra Superior de Título e Botão Novo Produto */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '24px'
        }}
      >
        <h1 style={{ margin: 0, fontSize: '28px', fontWeight: '900', color: '#1e293b', letterSpacing: '-0.5px' }}>
          Produtos
        </h1>

        {/* Botão Circular Roxo (+) padronizado */}
        <button
          onClick={() => setIsAdding(!isAdding)}
          title="Novo Produto"
          style={{
            width: '42px',
            height: '42px',
            borderRadius: '50%',
            background: '#5925dc',
            color: '#ffffff',
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(89, 37, 220, 0.4)',
            transition: 'all 0.15s ease',
            flexShrink: 0
          }}
          onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.08)'; e.currentTarget.style.background = '#4e1fc4'; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.background = '#5925dc'; }}
        >
          <Plus size={24} strokeWidth={3} />
        </button>
      </div>

      {/* Barra de Filtros com balão branco de canto a canto */}
      <div style={{
        background: '#ffffff',
        borderRadius: '16px',
        padding: '14px 20px',
        border: '1px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        marginBottom: '20px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
        width: '100%',
        boxSizing: 'border-box'
      }}>
        {/* Campo de Busca Rápida por SKU ou Nome com Autocomplete estilo Excel */}
        <div style={{ width: '320px', maxWidth: '100%' }}>
          <ProductSearchAutocomplete
            products={products}
            value={productSearch}
            onChange={(val) => setProductSearch(val)}
            onSelect={(prod) => setProductSearch(prod.sku || prod.title || '')}
            placeholder="Buscar por SKU ou Nome..."
            showCost={true}
          />
        </div>

        {/* Quantidade total de produtos ou botão de limpar filtro se houver busca */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {productSearch && (
            <button
              type="button"
              onClick={() => setProductSearch('')}
              style={{
                padding: '6px 14px',
                borderRadius: '8px',
                border: '1.5px solid #e2e8f0',
                background: '#ffffff',
                fontSize: '12px',
                fontWeight: '700',
                color: '#334155',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.borderColor = '#cbd5e1'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.borderColor = '#e2e8f0'; }}
            >
              Limpar Filtro
            </button>
          )}

          <div style={{
            fontSize: '13px',
            fontWeight: '700',
            color: '#64748b'
          }}>
            Total: <span style={{ color: '#0f172a', fontWeight: '800' }}>{products.length} produtos</span>
          </div>
        </div>
      </div>

      {/* Formulário Colapsável de Novo Produto */}
      {isAdding && (
        <form
          onSubmit={handleSaveNew}
          style={{
            background: '#ffffff',
            borderRadius: '16px',
            padding: '24px',
            marginBottom: '24px',
            border: '2px solid #ddd6fe',
            boxShadow: '0 10px 25px -5px rgba(108, 92, 231, 0.15)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: '16px',
            alignItems: 'flex-end'
          }}
        >
          <div>
            <label style={{ fontSize: '12px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '6px' }}>
              SKU *
            </label>
            <input
              type="text"
              placeholder="Ex: Band G"
              value={newProduct.sku}
              onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })}
              required
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                fontSize: '14px',
                fontWeight: '600'
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '6px' }}>
              Produto (Nome / Descrição)
            </label>
            <input
              type="text"
              placeholder="Ex: Bandeja G"
              value={newProduct.title}
              onChange={(e) => setNewProduct({ ...newProduct, title: e.target.value })}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                fontSize: '14px'
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '6px' }}>
              Custo (R$)
            </label>
            <input
              type="number"
              step="0.01"
              placeholder="Ex: 21.00"
              value={newProduct.cost}
              onChange={(e) => setNewProduct({ ...newProduct, cost: e.target.value })}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                fontSize: '14px'
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '6px' }}>
              Largura (cm)
            </label>
            <input
              type="number"
              step="0.1"
              placeholder="Ex: 20"
              value={newProduct.width}
              onChange={(e) => setNewProduct({ ...newProduct, width: e.target.value })}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                fontSize: '14px'
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '6px' }}>
              Comprimento (cm)
            </label>
            <input
              type="number"
              step="0.1"
              placeholder="Ex: 30"
              value={newProduct.length}
              onChange={(e) => setNewProduct({ ...newProduct, length: e.target.value })}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                fontSize: '14px'
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '6px' }}>
              Altura (cm)
            </label>
            <input
              type="number"
              step="0.1"
              placeholder="Ex: 5"
              value={newProduct.height}
              onChange={(e) => setNewProduct({ ...newProduct, height: e.target.value })}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                fontSize: '14px'
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '12px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '6px' }}>
              Peso (kg)
            </label>
            <input
              type="number"
              step="0.01"
              placeholder="Ex: 1.5"
              value={newProduct.weight}
              onChange={(e) => setNewProduct({ ...newProduct, weight: e.target.value })}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                fontSize: '14px'
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="submit"
              style={{
                padding: '11px 16px',
                borderRadius: '8px',
                background: '#10b981',
                color: '#fff',
                fontWeight: '700',
                fontSize: '13px',
                border: 'none',
                cursor: 'pointer',
                flex: 1
              }}
            >
              Salvar
            </button>
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              style={{
                padding: '11px 12px',
                borderRadius: '8px',
                background: '#e2e8f0',
                color: '#475569',
                fontWeight: '600',
                fontSize: '13px',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Barra de Controle de Colunas + Tipos de Embalagem */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        marginBottom: '14px',
        padding: '10px 14px',
        background: '#f8fafc',
        borderRadius: '12px',
        border: '1px solid #e2e8f0'
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '12px', fontWeight: '800', color: '#475569', marginRight: '4px' }}>
            Colunas:
          </span>
          {[
            { key: 'foto', label: 'Foto' },
            { key: 'embalado', label: 'Embalado' },
            { key: 'prontoUso', label: 'Pronto Uso' },
            { key: 'extras', label: 'Embalagem & Extra' },
            { key: 'fiscal', label: 'NCM & CEST' },
            { key: 'marketplaces', label: 'Marketplaces' }
          ].map(g => {
            const active = isGroupActive(g.key);
            return (
              <button
                key={g.key}
                type="button"
                onClick={() => toggleColumnGroup(g.key)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '5px 11px',
                  borderRadius: '999px',
                  border: active ? '1.5px solid #6d28d9' : '1.5px solid #cbd5e1',
                  background: active ? '#f5f3ff' : '#ffffff',
                  color: active ? '#6d28d9' : '#64748b',
                  fontSize: '12px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {active ? <Eye size={13} /> : <EyeOff size={13} />}
                <span>{getGroupCountLabel(g.key, g.label)}</span>
              </button>
            );
          })}

          {/* Botão dropdown para ocultar/exibir qualquer coluna individual */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setIsColsMenuOpen(prev => !prev)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 11px',
                borderRadius: '999px',
                border: isColsMenuOpen ? '1.5px solid #0f172a' : '1.5px solid #cbd5e1',
                background: isColsMenuOpen ? '#0f172a' : '#ffffff',
                color: isColsMenuOpen ? '#ffffff' : '#334155',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              <SlidersHorizontal size={13} />
              <span>Escolher Colunas</span>
            </button>

            {isColsMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  left: 0,
                  zIndex: 2000,
                  background: '#ffffff',
                  borderRadius: '14px',
                  border: '1.5px solid #e2e8f0',
                  boxShadow: '0 15px 35px rgba(15, 23, 42, 0.2)',
                  padding: '12px 14px',
                  width: '270px',
                  maxHeight: '380px',
                  overflowY: 'auto'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', paddingBottom: '8px', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: '12px', fontWeight: '800', color: '#0f172a' }}>Colunas Individuais</span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        const allOn = {};
                        Object.keys(DEFAULT_VISIBLE_COLS).forEach(k => { allOn[k] = true; });
                        persistVisibleCols(allOn);
                      }}
                      style={{ border: 'none', background: '#f5f3ff', color: '#6d28d9', fontSize: '11px', fontWeight: '700', padding: '3px 7px', borderRadius: '6px', cursor: 'pointer' }}
                    >
                      Todas
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsColsMenuOpen(false)}
                      style={{ border: 'none', background: '#f1f5f9', color: '#475569', fontSize: '11px', fontWeight: '700', padding: '3px 7px', borderRadius: '6px', cursor: 'pointer' }}
                    >
                      Fechar
                    </button>
                  </div>
                </div>

                {[
                  {
                    groupKey: 'basico',
                    title: 'Básico',
                    items: [
                      { key: 'foto', label: 'Foto' },
                      { key: 'sku', label: 'SKU' },
                      { key: 'produto', label: 'Produto' },
                      { key: 'custo', label: 'Custo' }
                    ]
                  },
                  {
                    groupKey: 'embalado',
                    title: 'Medidas Embalado',
                    items: [
                      { key: 'embLarg', label: 'Largura (Embalado)' },
                      { key: 'embComp', label: 'Comprimento (Embalado)' },
                      { key: 'embAltura', label: 'Altura (Embalado)' },
                      { key: 'embPeso', label: 'Peso (Embalado)' }
                    ]
                  },
                  {
                    groupKey: 'prontoUso',
                    title: 'Medidas Pronto Uso',
                    items: [
                      { key: 'prontoLarg', label: 'Largura (Pronto Uso)' },
                      { key: 'prontoComp', label: 'Comprimento (Pronto Uso)' },
                      { key: 'prontoAltura', label: 'Altura (Pronto Uso)' },
                      { key: 'prontoPeso', label: 'Peso (Pronto Uso)' }
                    ]
                  },
                  {
                    groupKey: 'extras',
                    title: 'Embalagem & Extras',
                    items: [
                      { key: 'embalagem', label: 'Embalagem' },
                      { key: 'custoExtra', label: 'Custo Extra' }
                    ]
                  },
                  {
                    groupKey: 'fiscal',
                    title: 'Fiscal',
                    items: [
                      { key: 'ncm', label: 'NCM' },
                      { key: 'cest', label: 'CEST' }
                    ]
                  },
                  {
                    groupKey: 'marketplaces',
                    title: 'Marketplaces',
                    items: [
                      { key: 'shopee', label: 'Shopee' },
                      { key: 'mercadoLivre', label: 'Mercado Livre' },
                      { key: 'magalu', label: 'Magalu' },
                      { key: 'amazon', label: 'Amazon' },
                      { key: 'pontoVenda', label: 'Ponto de Venda' }
                    ]
                  }
                ].map(section => (
                  <div key={section.title} style={{ marginBottom: '10px' }}>
                    <button
                      type="button"
                      onClick={() => toggleColumnGroup(section.groupKey)}
                      title={`Clique para marcar/desmarcar todo o grupo ${section.title}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                        border: 'none',
                        background: 'transparent',
                        padding: '3px 4px',
                        marginBottom: '4px',
                        cursor: 'pointer',
                        borderRadius: '6px',
                        textAlign: 'left'
                      }}
                    >
                      <span style={{ fontSize: '10px', fontWeight: '800', color: '#6d28d9', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                        {section.title}
                      </span>
                      <span style={{ fontSize: '10px', fontWeight: '700', color: '#94a3b8' }}>
                        {section.items.every(i => !!visibleCols[i.key]) ? 'Desmarcar' : 'Todos'}
                      </span>
                    </button>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {section.items.map(col => (
                        <label
                          key={col.key}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '12px',
                            fontWeight: '600',
                            color: '#334155',
                            cursor: 'pointer',
                            padding: '2px 4px',
                            borderRadius: '6px'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={!!visibleCols[col.key]}
                            onChange={() => toggleSingleColumn(col.key)}
                            style={{ accentColor: '#6d28d9', cursor: 'pointer' }}
                          />
                          <span>{col.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsPackagingModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            borderRadius: '10px',
            border: '1.5px solid #ddd6fe',
            background: '#ffffff',
            color: '#6d28d9',
            fontSize: '12px',
            fontWeight: '800',
            cursor: 'pointer'
          }}
        >
          <Box size={14} />
          <span>Tipos de Embalagem ({packagingTypes.length})</span>
        </button>
      </div>

      {/* Tabela de Produtos */}
      <div style={{
        background: '#ffffff',
        borderRadius: '16px',
        overflowX: 'auto',
        border: '1.5px solid #e2e8f0',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
        width: '100%',
        boxSizing: 'border-box'
      }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '720px' }}>
          <thead>
            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
              {visibleCols.foto && (
                <th style={{ padding: '16px 12px', fontSize: '13px', fontWeight: '700', color: '#0f172a', whiteSpace: 'nowrap', textAlign: 'center', width: '56px' }}>
                  Foto
                </th>
              )}
              {visibleCols.sku && (
                <th style={{ padding: '16px 20px', fontSize: '13px', fontWeight: '700', color: '#0f172a', whiteSpace: 'nowrap' }}>
                  SKU
                </th>
              )}
              {visibleCols.produto && (
                <th style={{ padding: '16px 16px', fontSize: '13px', fontWeight: '700', color: '#0f172a', whiteSpace: 'nowrap' }}>
                  Produto
                </th>
              )}
              {visibleCols.custo && (
                <th style={{ padding: '16px 14px', fontSize: '13px', fontWeight: '700', color: '#0f172a', whiteSpace: 'nowrap' }}>
                  Custo
                </th>
              )}
              {visibleCols.embLarg && (
                <th style={{ padding: '16px 6px', fontSize: '12px', fontWeight: '700', color: '#b45309', whiteSpace: 'nowrap', textAlign: 'center', background: '#fffbeb' }} title="Medidas Embalado">
                  Larg <span style={{ fontSize: '10px', color: '#d97706', display: 'block', fontWeight: '600' }}>Embalado</span>
                </th>
              )}
              {visibleCols.embComp && (
                <th style={{ padding: '16px 6px', fontSize: '12px', fontWeight: '700', color: '#b45309', whiteSpace: 'nowrap', textAlign: 'center', background: '#fffbeb' }} title="Medidas Embalado">
                  Comp <span style={{ fontSize: '10px', color: '#d97706', display: 'block', fontWeight: '600' }}>Embalado</span>
                </th>
              )}
              {visibleCols.embAltura && (
                <th style={{ padding: '16px 6px', fontSize: '12px', fontWeight: '700', color: '#b45309', whiteSpace: 'nowrap', textAlign: 'center', background: '#fffbeb' }} title="Medidas Embalado">
                  Altura <span style={{ fontSize: '10px', color: '#d97706', display: 'block', fontWeight: '600' }}>Embalado</span>
                </th>
              )}
              {visibleCols.embPeso && (
                <th style={{ padding: '16px 6px', fontSize: '12px', fontWeight: '700', color: '#b45309', whiteSpace: 'nowrap', textAlign: 'center', background: '#fffbeb' }} title="Medidas Embalado">
                  Peso <span style={{ fontSize: '10px', color: '#d97706', display: 'block', fontWeight: '600' }}>Embalado</span>
                </th>
              )}
              {visibleCols.prontoLarg && (
                <th style={{ padding: '16px 6px', fontSize: '12px', fontWeight: '700', color: '#0369a1', whiteSpace: 'nowrap', textAlign: 'center', background: '#f0f9ff' }}>
                  Larg <span style={{ fontSize: '10px', color: '#0284c7', display: 'block', fontWeight: '600' }}>Pronto Uso</span>
                </th>
              )}
              {visibleCols.prontoComp && (
                <th style={{ padding: '16px 6px', fontSize: '12px', fontWeight: '700', color: '#0369a1', whiteSpace: 'nowrap', textAlign: 'center', background: '#f0f9ff' }}>
                  Comp <span style={{ fontSize: '10px', color: '#0284c7', display: 'block', fontWeight: '600' }}>Pronto Uso</span>
                </th>
              )}
              {visibleCols.prontoAltura && (
                <th style={{ padding: '16px 6px', fontSize: '12px', fontWeight: '700', color: '#0369a1', whiteSpace: 'nowrap', textAlign: 'center', background: '#f0f9ff' }}>
                  Altura <span style={{ fontSize: '10px', color: '#0284c7', display: 'block', fontWeight: '600' }}>Pronto Uso</span>
                </th>
              )}
              {visibleCols.prontoPeso && (
                <th style={{ padding: '16px 6px', fontSize: '12px', fontWeight: '700', color: '#0369a1', whiteSpace: 'nowrap', textAlign: 'center', background: '#f0f9ff' }}>
                  Peso <span style={{ fontSize: '10px', color: '#0284c7', display: 'block', fontWeight: '600' }}>Pronto Uso</span>
                </th>
              )}
              {visibleCols.embalagem && (
                <th style={{ padding: '16px 10px', fontSize: '12px', fontWeight: '700', color: '#6d28d9', whiteSpace: 'nowrap', textAlign: 'center', background: '#f5f3ff' }}>
                  Embalagem
                </th>
              )}
              {visibleCols.custoExtra && (
                <th style={{ padding: '16px 10px', fontSize: '12px', fontWeight: '700', color: '#6d28d9', whiteSpace: 'nowrap', textAlign: 'center', background: '#f5f3ff' }}>
                  Custo Extra
                </th>
              )}
              {visibleCols.ncm && (
                <th style={{ padding: '16px 10px', fontSize: '12px', fontWeight: '700', color: '#0f766e', whiteSpace: 'nowrap', textAlign: 'center', background: '#f0fdfa' }}>
                  NCM
                </th>
              )}
              {visibleCols.cest && (
                <th style={{ padding: '16px 10px', fontSize: '12px', fontWeight: '700', color: '#0f766e', whiteSpace: 'nowrap', textAlign: 'center', background: '#f0fdfa' }}>
                  CEST
                </th>
              )}
              {visibleCols.shopee && (
                <th style={{ padding: '10px 10px', textAlign: 'center', whiteSpace: 'nowrap', background: '#ecfdf5' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img src="./icon_shopee.png" alt="Shopee" title="Shopee" style={{ width: '28px', height: '28px', objectFit: 'contain', borderRadius: '6px' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                  </div>
                </th>
              )}
              {visibleCols.mercadoLivre && (
                <th style={{ padding: '10px 10px', textAlign: 'center', whiteSpace: 'nowrap', background: '#ecfdf5' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img src="./icon_mercadolivre.png" alt="Mercado Livre" title="Mercado Livre" style={{ width: '28px', height: '28px', objectFit: 'contain', borderRadius: '6px' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                  </div>
                </th>
              )}
              {visibleCols.magalu && (
                <th style={{ padding: '10px 10px', textAlign: 'center', whiteSpace: 'nowrap', background: '#ecfdf5' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img src="./icon_magalu.png" alt="Magalu" title="Magalu" style={{ width: '28px', height: '28px', objectFit: 'contain', borderRadius: '6px' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                  </div>
                </th>
              )}
              {visibleCols.amazon && (
                <th style={{ padding: '10px 10px', textAlign: 'center', whiteSpace: 'nowrap', background: '#ecfdf5' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    <img src="./icon_amazon.png" alt="Amazon" title="Amazon" style={{ width: '28px', height: '28px', objectFit: 'contain', borderRadius: '6px' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                  </div>
                </th>
              )}
              {visibleCols.pontoVenda && (
                <th style={{ padding: '10px 10px', fontSize: '12px', fontWeight: '800', color: '#047857', textAlign: 'center', whiteSpace: 'nowrap', background: '#ecfdf5' }}>
                  PDV <span style={{ fontSize: '10px', color: '#059669', display: 'block', fontWeight: '600' }}>Ponto de Venda</span>
                </th>
              )}
              <th style={{ padding: '16px 20px', fontSize: '13px', fontWeight: '700', color: '#64748b', textAlign: 'right', whiteSpace: 'nowrap' }}>
                Ações
              </th>
            </tr>
          </thead>
          <tbody>
            {products
              .slice()
              .sort((a, b) => {
                const skuA = (a.sku || '').toUpperCase();
                const skuB = (b.sku || '').toUpperCase();
                return skuA.localeCompare(skuB, 'pt-BR', { numeric: true, sensitivity: 'base' });
              })
              .filter(prod => {
                if (productSearch.trim()) {
                  const q = productSearch.toLowerCase().trim();
                  const matchSku = (prod.sku || '').toLowerCase().includes(q);
                  const matchTitle = (prod.title || prod.product || '').toLowerCase().includes(q);
                  if (!matchSku && !matchTitle) return false;
                }
                return true;
              })
              .map((prod, rowIdx) => {
                const isEditing = editingId === prod.id;
                const isPlatVisible = visiblePlatformsProductIds.has(prod.id);
                const openTooltipBelow = rowIdx < 3;

                return (
                  <tr
                    key={prod.id}
                    style={{
                      borderBottom: '1px solid #f1f5f9',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = '#f8fafc'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    {/* Coluna Foto (Upload PNG/JPG -> Link Google Drive) */}
                    {visibleCols.foto && (
                      <td
                        style={{ padding: '10px 12px', textAlign: 'center', position: 'relative' }}
                        onMouseEnter={() => prod.imageUrl && setHoveredTooltipKey(`${prod.id}-photo-preview`)}
                        onMouseLeave={() => setHoveredTooltipKey(prev => (prev === `${prod.id}-photo-preview` ? null : prev))}
                      >
                        <label
                          title={prod.imageUrl ? 'Clique para trocar a foto' : 'Clique para enviar foto (PNG/JPG)'}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '38px',
                            height: '38px',
                            borderRadius: '10px',
                            border: prod.imageUrl ? '1.5px solid #e2e8f0' : '1.5px dashed #cbd5e1',
                            background: '#f8fafc',
                            cursor: uploadingPhotoId === prod.id ? 'wait' : 'pointer',
                            overflow: 'hidden',
                            position: 'relative'
                          }}
                        >
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            disabled={uploadingPhotoId === prod.id}
                            style={{ display: 'none' }}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleUploadProductPhoto(prod, file);
                              e.target.value = '';
                            }}
                          />
                          {uploadingPhotoId === prod.id ? (
                            <Loader2 size={16} color="#6d28d9" className="spin" />
                          ) : prod.imageUrl ? (
                            <img
                              src={prod.imageUrl}
                              alt={prod.sku}
                              loading="lazy"
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          ) : (
                            <Camera size={16} color="#94a3b8" />
                          )}
                        </label>
                        {hoveredTooltipKey === `${prod.id}-photo-preview` && prod.imageUrl && (
                          <div
                            style={{
                              position: 'absolute',
                              left: '56px',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              zIndex: 1000,
                              background: '#ffffff',
                              padding: '6px',
                              borderRadius: '12px',
                              boxShadow: '0 12px 30px rgba(15, 23, 42, 0.25)',
                              border: '1.5px solid #e2e8f0',
                              pointerEvents: 'none'
                            }}
                          >
                            <img
                              src={prod.imageUrl}
                              alt={prod.sku}
                              style={{ width: '160px', height: '160px', objectFit: 'contain', borderRadius: '8px', display: 'block' }}
                            />
                          </div>
                        )}
                      </td>
                    )}

                    {/* Coluna SKU */}
                    {visibleCols.sku && (
                    <td
                      style={{ padding: '16px 24px', whiteSpace: 'nowrap' }}
                      onMouseEnter={() => setHoveredCopyKey(`${prod.id}-sku`)}
                      onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-sku` ? null : prev))}
                    >
                      {isEditing ? (
                        <input
                          type="text"
                          value={editForm.sku}
                          onChange={(e) => setEditForm({ ...editForm, sku: e.target.value })}
                          style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600' }}
                        />
                      ) : (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '13px', fontWeight: '600', color: '#334155' }}>
                            {prod.sku}
                          </span>
                          {renderCopyButton(`${prod.id}-sku`, prod.sku)}
                        </div>
                      )}
                    </td>
                    )}

                    {/* Coluna Produto */}
                    {visibleCols.produto && (
                    <td
                      style={{ padding: '16px 20px', minWidth: '180px' }}
                      onMouseEnter={() => setHoveredCopyKey(`${prod.id}-title`)}
                      onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-title` ? null : prev))}
                    >
                      {isEditing ? (
                        <input
                          type="text"
                          value={editForm.title !== undefined ? editForm.title : (editForm.product || '')}
                          onChange={(e) => setEditForm({ ...editForm, title: e.target.value, product: e.target.value })}
                          style={{ width: '100%', minWidth: '160px', padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600' }}
                        />
                      ) : (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: '13px', fontWeight: '600', color: '#334155' }}>
                            {prod.title || prod.product || '-'}
                          </span>
                          {renderCopyButton(`${prod.id}-title`, prod.title || prod.product || '')}
                        </div>
                      )}
                    </td>
                    )}

                    {/* Coluna Custo (Hover mostra Custo = Custo Fábrica + Embalagem) */}
                    {visibleCols.custo && (
                    <td
                      style={{ padding: '16px 20px', whiteSpace: 'nowrap', position: 'relative' }}
                      onMouseEnter={() => {
                        setHoveredCopyKey(`${prod.id}-cost`);
                        setHoveredTooltipKey(`${prod.id}-cost-tip`);
                      }}
                      onMouseLeave={() => {
                        setHoveredCopyKey(prev => (prev === `${prod.id}-cost` ? null : prev));
                        setHoveredTooltipKey(prev => (prev === `${prod.id}-cost-tip` ? null : prev));
                      }}
                    >
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={editForm.cost}
                          onChange={(e) => setEditForm({ ...editForm, cost: e.target.value })}
                          style={{ width: '90px', padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600' }}
                        />
                      ) : (() => {
                        const costVal = typeof prod.cost === 'number' && !isNaN(prod.cost) ? prod.cost : parseFloat(String(prod.cost || 0).replace(',', '.')) || 0;
                        const costFormatted = costVal.toFixed(2).replace('.', ',');
                        const fabVal = parseFloat(prod.factoryPrice || 0) || 0;
                        const embVal = parseFloat(prod.packaging || 0) || 0;
                        return (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontSize: '13px', fontWeight: '600', color: '#334155', whiteSpace: 'nowrap', cursor: 'help', borderBottom: '1px dashed #cbd5e1' }}>
                              R$ {costFormatted}
                            </span>
                            {renderCopyButton(`${prod.id}-cost`, costFormatted)}
                            {hoveredTooltipKey === `${prod.id}-cost-tip` && (
                              <div
                                style={{
                                  position: 'absolute',
                                  ...(openTooltipBelow ? { top: 'calc(100% + 4px)' } : { bottom: 'calc(100% + 4px)' }),
                                  left: '16px',
                                  zIndex: 1000,
                                  background: '#0f172a',
                                  color: '#f8fafc',
                                  padding: '8px 12px',
                                  borderRadius: '10px',
                                  boxShadow: '0 10px 25px rgba(15, 23, 42, 0.35)',
                                  fontSize: '11px',
                                  lineHeight: '1.5',
                                  pointerEvents: 'none',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                <div style={{ fontWeight: '800', color: '#a78bfa', marginBottom: '3px' }}>
                                  Custo = Custo Fábrica + Embalagem
                                </div>
                                <div>Custo Fábrica: <strong>{formatBrlNumber(fabVal)}</strong></div>
                                <div>Embalagem: <strong>{formatBrlNumber(embVal)}</strong></div>
                                <div style={{ borderTop: '1px solid #334155', marginTop: '3px', paddingTop: '3px', color: '#4ade80' }}>
                                  Custo (Planilha): <strong>{formatBrlNumber(costVal)}</strong>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    )}

                    {/* Grupo EMBALADO (Larg, Comp, Altura, Peso) */}
                    {visibleCols.embLarg && (
                        <td
                          style={{ padding: '16px 6px', whiteSpace: 'nowrap', textAlign: 'center', background: '#fffdf5' }}
                          onMouseEnter={() => setHoveredCopyKey(`${prod.id}-width`)}
                          onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-width` ? null : prev))}
                        >
                          {isEditing ? (
                            <input type="number" step="0.1" value={editForm.width} onChange={(e) => setEditForm({ ...editForm, width: e.target.value })} style={{ width: '56px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', textAlign: 'center' }} />
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#92400e', whiteSpace: 'nowrap' }}>{prod.width || 0} cm</span>
                              {renderCopyButton(`${prod.id}-width`, prod.width || 0)}
                            </div>
                          )}
                        </td>
                    )}
                    {visibleCols.embComp && (
                        <td
                          style={{ padding: '16px 6px', whiteSpace: 'nowrap', textAlign: 'center', background: '#fffdf5' }}
                          onMouseEnter={() => setHoveredCopyKey(`${prod.id}-length`)}
                          onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-length` ? null : prev))}
                        >
                          {isEditing ? (
                            <input type="number" step="0.1" value={editForm.length} onChange={(e) => setEditForm({ ...editForm, length: e.target.value })} style={{ width: '56px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', textAlign: 'center' }} />
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#92400e', whiteSpace: 'nowrap' }}>{prod.length || 0} cm</span>
                              {renderCopyButton(`${prod.id}-length`, prod.length || 0)}
                            </div>
                          )}
                        </td>
                    )}
                    {visibleCols.embAltura && (
                        <td
                          style={{ padding: '16px 6px', whiteSpace: 'nowrap', textAlign: 'center', background: '#fffdf5' }}
                          onMouseEnter={() => setHoveredCopyKey(`${prod.id}-height`)}
                          onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-height` ? null : prev))}
                        >
                          {isEditing ? (
                            <input type="number" step="0.1" value={editForm.height} onChange={(e) => setEditForm({ ...editForm, height: e.target.value })} style={{ width: '56px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', textAlign: 'center' }} />
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#92400e', whiteSpace: 'nowrap' }}>{prod.height || 0} cm</span>
                              {renderCopyButton(`${prod.id}-height`, prod.height || 0)}
                            </div>
                          )}
                        </td>
                    )}
                    {visibleCols.embPeso && (
                        <td
                          style={{ padding: '16px 6px', whiteSpace: 'nowrap', textAlign: 'center', background: '#fffdf5' }}
                          onMouseEnter={() => setHoveredCopyKey(`${prod.id}-weight`)}
                          onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-weight` ? null : prev))}
                        >
                          {isEditing ? (
                            <input type="number" step="0.01" value={editForm.weight} onChange={(e) => setEditForm({ ...editForm, weight: e.target.value })} style={{ width: '58px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', textAlign: 'center' }} />
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#92400e', whiteSpace: 'nowrap' }}>{prod.weight || 0} kg</span>
                              {renderCopyButton(`${prod.id}-weight`, prod.weight || 0)}
                            </div>
                          )}
                        </td>
                    )}

                    {/* Grupo PRONTO USO (Larg, Comp, Altura, Peso) */}
                    {visibleCols.prontoLarg && (
                        <td
                          style={{ padding: '16px 6px', whiteSpace: 'nowrap', textAlign: 'center', background: '#f8fafc' }}
                          onMouseEnter={() => setHoveredCopyKey(`${prod.id}-rwidth`)}
                          onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-rwidth` ? null : prev))}
                        >
                          {isEditing ? (
                            <input type="number" step="0.1" value={editForm.readyWidth} onChange={(e) => setEditForm({ ...editForm, readyWidth: e.target.value })} style={{ width: '56px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', textAlign: 'center' }} />
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#0369a1' }}>{prod.readyWidth || 0} cm</span>
                              {renderCopyButton(`${prod.id}-rwidth`, prod.readyWidth || 0)}
                            </div>
                          )}
                        </td>
                    )}
                    {visibleCols.prontoComp && (
                        <td
                          style={{ padding: '16px 6px', whiteSpace: 'nowrap', textAlign: 'center', background: '#f8fafc' }}
                          onMouseEnter={() => setHoveredCopyKey(`${prod.id}-rlength`)}
                          onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-rlength` ? null : prev))}
                        >
                          {isEditing ? (
                            <input type="number" step="0.1" value={editForm.readyLength} onChange={(e) => setEditForm({ ...editForm, readyLength: e.target.value })} style={{ width: '56px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', textAlign: 'center' }} />
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#0369a1' }}>{prod.readyLength || 0} cm</span>
                              {renderCopyButton(`${prod.id}-rlength`, prod.readyLength || 0)}
                            </div>
                          )}
                        </td>
                    )}
                    {visibleCols.prontoAltura && (
                        <td
                          style={{ padding: '16px 6px', whiteSpace: 'nowrap', textAlign: 'center', background: '#f8fafc' }}
                          onMouseEnter={() => setHoveredCopyKey(`${prod.id}-rheight`)}
                          onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-rheight` ? null : prev))}
                        >
                          {isEditing ? (
                            <input type="number" step="0.1" value={editForm.readyHeight} onChange={(e) => setEditForm({ ...editForm, readyHeight: e.target.value })} style={{ width: '56px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', textAlign: 'center' }} />
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#0369a1' }}>{prod.readyHeight || 0} cm</span>
                              {renderCopyButton(`${prod.id}-rheight`, prod.readyHeight || 0)}
                            </div>
                          )}
                        </td>
                    )}
                    {visibleCols.prontoPeso && (
                        <td
                          style={{ padding: '16px 6px', whiteSpace: 'nowrap', textAlign: 'center', background: '#f8fafc' }}
                          onMouseEnter={() => setHoveredCopyKey(`${prod.id}-rweight`)}
                          onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-rweight` ? null : prev))}
                        >
                          {isEditing ? (
                            <input type="number" step="0.01" value={editForm.readyWeight} onChange={(e) => setEditForm({ ...editForm, readyWeight: e.target.value })} style={{ width: '58px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', textAlign: 'center' }} />
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#0369a1' }}>{prod.readyWeight || 0} kg</span>
                              {renderCopyButton(`${prod.id}-rweight`, prod.readyWeight || 0)}
                            </div>
                          )}
                        </td>
                    )}

                    {/* Grupo EMBALAGEM & CUSTO EXTRA */}
                    {visibleCols.embalagem && (
                        <td style={{ padding: '12px 10px', whiteSpace: 'nowrap', textAlign: 'center', background: '#faf5ff' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                            <select
                              value={prod.packagingType || ''}
                              onChange={(e) => handleSelectPackagingForProduct(prod, e.target.value)}
                              style={{ padding: '4px 6px', borderRadius: '6px', border: '1px solid #ddd6fe', background: '#ffffff', fontSize: '11px', fontWeight: '700', color: '#6d28d9', cursor: 'pointer', maxWidth: '125px' }}
                            >
                              <option value="">Sem tipo...</option>
                              {packagingTypes.map(pkg => (
                                <option key={pkg.id} value={pkg.name}>
                                  {pkg.name} ({formatBrlNumber(pkg.price)})
                                </option>
                              ))}
                            </select>
                            <span style={{ fontSize: '12px', fontWeight: '700', color: '#334155' }}>
                              {formatBrlNumber(prod.packaging || 0)}
                            </span>
                          </div>
                        </td>
                    )}
                    {visibleCols.custoExtra && (
                        <td
                          style={{ padding: '16px 10px', whiteSpace: 'nowrap', textAlign: 'center', background: '#faf5ff' }}
                          onMouseEnter={() => setHoveredCopyKey(`${prod.id}-extra`)}
                          onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-extra` ? null : prev))}
                        >
                          {isEditing ? (
                            <input type="number" step="0.01" value={editForm.extraCost} onChange={(e) => setEditForm({ ...editForm, extraCost: e.target.value })} style={{ width: '74px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', fontWeight: '600', textAlign: 'center' }} />
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#334155' }}>{formatBrlNumber(prod.extraCost || 0)}</span>
                              {renderCopyButton(`${prod.id}-extra`, (parseFloat(prod.extraCost || 0) || 0).toFixed(2).replace('.', ','))}
                            </div>
                          )}
                        </td>
                    )}

                    {/* Grupo FISCAL (NCM & CEST copiáveis) */}
                    {visibleCols.ncm && (
                        <td
                          style={{ padding: '16px 10px', whiteSpace: 'nowrap', textAlign: 'center', background: '#f0fdfa' }}
                          onMouseEnter={() => setHoveredCopyKey(`${prod.id}-ncm`)}
                          onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-ncm` ? null : prev))}
                        >
                          {isEditing ? (
                            <input type="text" value={editForm.ncm} onChange={(e) => setEditForm({ ...editForm, ncm: e.target.value })} placeholder="NCM" style={{ width: '92px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '600', textAlign: 'center' }} />
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '12px', fontWeight: '700', color: '#0f766e', fontFamily: 'monospace' }}>{prod.ncm || '-'}</span>
                              {prod.ncm && renderCopyButton(`${prod.id}-ncm`, prod.ncm)}
                            </div>
                          )}
                        </td>
                    )}
                    {visibleCols.cest && (
                        <td
                          style={{ padding: '16px 10px', whiteSpace: 'nowrap', textAlign: 'center', background: '#f0fdfa' }}
                          onMouseEnter={() => setHoveredCopyKey(`${prod.id}-cest`)}
                          onMouseLeave={() => setHoveredCopyKey(prev => (prev === `${prod.id}-cest` ? null : prev))}
                        >
                          {isEditing ? (
                            <input type="text" value={editForm.cest} onChange={(e) => setEditForm({ ...editForm, cest: e.target.value })} placeholder="CEST" style={{ width: '88px', padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '600', textAlign: 'center' }} />
                          ) : (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '12px', fontWeight: '700', color: '#0f766e', fontFamily: 'monospace' }}>{prod.cest || '-'}</span>
                              {prod.cest && renderCopyButton(`${prod.id}-cest`, prod.cest)}
                            </div>
                          )}
                        </td>
                    )}

                    {/* Grupo MARKETPLACES (Shopee, Mercado Livre C/P, Magalu, Amazon, Ponto de Venda) */}
                    {visibleCols.shopee && (
                    <td
                      style={{ padding: '12px 10px', textAlign: 'center', whiteSpace: 'nowrap', position: 'relative', background: '#f7fef9' }}
                      onMouseEnter={() => {
                        setHoveredCopyKey(`${prod.id}-shopee`);
                        setHoveredTooltipKey(`${prod.id}-shopee-tip`);
                      }}
                      onMouseLeave={() => {
                        setHoveredCopyKey(prev => (prev === `${prod.id}-shopee` ? null : prev));
                        setHoveredTooltipKey(prev => (prev === `${prod.id}-shopee-tip` ? null : prev));
                      }}
                    >
                      {(() => {
                        const { price, margin, calc } = getProductPriceAndMargin(prod, 'shopee');
                        const badgeStyle = getMarginBadgeStyle(margin);
                        const priceFormatted = price > 0 ? price.toFixed(2).replace('.', ',') : '';
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                            {hoveredTooltipKey === `${prod.id}-shopee-tip` && renderPriceBreakdownTooltip('Shopee', calc, prod.cost || 0, openTooltipBelow)}
                            <div style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '2px',
                              cursor: 'pointer'
                            }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>
                                R$
                              </span>
                              <input
                                type="text"
                                defaultValue={priceFormatted}
                                placeholder="0,00"
                                onBlur={(e) => {
                                  e.currentTarget.style.border = '1px solid transparent';
                                  e.currentTarget.style.background = 'transparent';
                                  e.currentTarget.style.boxShadow = 'none';
                                  const val = parseFloat(e.target.value.replace(/\./g, '').replace(',', '.')) || 0;
                                  handleUpdateProductPrice(prod.id, 'shopee', val);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  }
                                }}
                                style={{
                                  width: '52px',
                                  padding: '3px 4px',
                                  margin: 0,
                                  borderRadius: '6px',
                                  border: '1px solid transparent',
                                  background: 'transparent',
                                  fontSize: '13px',
                                  fontWeight: '600',
                                  color: '#0f172a',
                                  textAlign: 'left',
                                  outline: 'none',
                                  fontFamily: 'inherit',
                                  transition: 'all 0.15s ease'
                                }}
                                onFocus={(e) => {
                                  e.currentTarget.style.border = '1px solid #cbd5e1';
                                  e.currentTarget.style.background = '#ffffff';
                                  e.currentTarget.style.boxShadow = '0 1px 2px rgba(0, 0, 0, 0.05)';
                                  e.currentTarget.select();
                                }}
                              />
                              {renderCopyButton(`${prod.id}-shopee`, priceFormatted || '0,00')}
                            </div>
                            <span style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: '900',
                              background: badgeStyle.bg,
                              color: badgeStyle.color,
                              border: `1.5px solid ${badgeStyle.border}`
                            }}>
                              {badgeStyle.formatted}
                            </span>
                          </div>
                        );
                      })()}
                    </td>

                    )}

                    {/* Coluna MERCADO LIVRE (Preço R$ 00,00, Clássico/Premium e Margem) */}
                    {visibleCols.mercadoLivre && (
                    <td
                      style={{ padding: '12px 10px', textAlign: 'center', whiteSpace: 'nowrap', position: 'relative', background: '#f7fef9' }}
                      onMouseEnter={() => {
                        setHoveredCopyKey(`${prod.id}-ml`);
                        setHoveredTooltipKey(`${prod.id}-ml-tip`);
                      }}
                      onMouseLeave={() => {
                        setHoveredCopyKey(prev => (prev === `${prod.id}-ml` ? null : prev));
                        setHoveredTooltipKey(prev => (prev === `${prod.id}-ml-tip` ? null : prev));
                      }}
                    >
                      {(() => {
                        const { price, margin, calc, mlType } = getProductPriceAndMargin(prod, 'mercadoLivre');
                        const badgeStyle = getMarginBadgeStyle(margin);
                        const priceFormatted = price > 0 ? price.toFixed(2).replace('.', ',') : '';
                        const isClassico = mlType === 'classico';
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                            {hoveredTooltipKey === `${prod.id}-ml-tip` && renderPriceBreakdownTooltip(`Mercado Livre (${isClassico ? 'Clássico 12%' : 'Premium 16,5%'})`, calc, prod.cost || 0, openTooltipBelow)}
                            <div style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '2px',
                              cursor: 'pointer'
                            }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>
                                R$
                              </span>
                              <input
                                type="text"
                                defaultValue={priceFormatted}
                                placeholder="0,00"
                                onBlur={(e) => {
                                  e.currentTarget.style.border = '1px solid transparent';
                                  e.currentTarget.style.background = 'transparent';
                                  e.currentTarget.style.boxShadow = 'none';
                                  const val = parseFloat(e.target.value.replace(/\./g, '').replace(',', '.')) || 0;
                                  handleUpdateProductPrice(prod.id, 'mercadoLivre', val);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  }
                                }}
                                style={{
                                  width: '52px',
                                  padding: '3px 4px',
                                  margin: 0,
                                  borderRadius: '6px',
                                  border: '1px solid transparent',
                                  background: 'transparent',
                                  fontSize: '13px',
                                  fontWeight: '600',
                                  color: '#0f172a',
                                  textAlign: 'left',
                                  outline: 'none',
                                  fontFamily: 'inherit',
                                  transition: 'all 0.15s ease'
                                }}
                                onFocus={(e) => {
                                  e.currentTarget.style.border = '1px solid #cbd5e1';
                                  e.currentTarget.style.background = '#ffffff';
                                  e.currentTarget.style.boxShadow = '0 1px 2px rgba(0, 0, 0, 0.05)';
                                  e.currentTarget.select();
                                }}
                              />
                              {renderCopyButton(`${prod.id}-ml`, priceFormatted || '0,00')}
                            </div>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <button
                                type="button"
                                onClick={() => handleToggleProductMlType(prod)}
                                title={isClassico ? 'Anúncio Clássico (12%) — Clique para mudar para Premium (16,5%)' : 'Anúncio Premium (16,5%) — Clique para mudar para Clássico (12%)'}
                                style={{
                                  padding: '2px 6px',
                                  borderRadius: '6px',
                                  fontSize: '11px',
                                  fontWeight: '900',
                                  cursor: 'pointer',
                                  background: isClassico ? '#dcfce7' : '#dbeafe',
                                  color: isClassico ? '#15803d' : '#1d4ed8',
                                  border: isClassico ? '1.5px solid #86efac' : '1.5px solid #93c5fd'
                                }}
                              >
                                {isClassico ? 'C' : 'P'}
                              </button>
                              <span style={{
                                display: 'inline-block',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: '900',
                                background: badgeStyle.bg,
                                color: badgeStyle.color,
                                border: `1.5px solid ${badgeStyle.border}`
                              }}>
                                {badgeStyle.formatted}
                              </span>
                            </div>
                          </div>
                        );
                      })()}
                    </td>

                    )}

                    {/* Coluna MAGALU (Preço R$ 00,00 e Margem 00% com regras da precificadora) */}
                    {visibleCols.magalu && (
                    <td
                      style={{ padding: '12px 10px', textAlign: 'center', whiteSpace: 'nowrap', position: 'relative', background: '#f7fef9' }}
                      onMouseEnter={() => {
                        setHoveredCopyKey(`${prod.id}-magalu`);
                        setHoveredTooltipKey(`${prod.id}-magalu-tip`);
                      }}
                      onMouseLeave={() => {
                        setHoveredCopyKey(prev => (prev === `${prod.id}-magalu` ? null : prev));
                        setHoveredTooltipKey(prev => (prev === `${prod.id}-magalu-tip` ? null : prev));
                      }}
                    >
                      {(() => {
                        const { price, margin, calc } = getProductPriceAndMargin(prod, 'magalu');
                        const badgeStyle = getMarginBadgeStyle(margin);
                        const priceFormatted = price > 0 ? price.toFixed(2).replace('.', ',') : '';
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                            {hoveredTooltipKey === `${prod.id}-magalu-tip` && renderPriceBreakdownTooltip('Magalu', calc, prod.cost || 0, openTooltipBelow)}
                            <div style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '2px',
                              cursor: 'pointer'
                            }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>
                                R$
                              </span>
                              <input
                                type="text"
                                defaultValue={priceFormatted}
                                placeholder="0,00"
                                onBlur={(e) => {
                                  e.currentTarget.style.border = '1px solid transparent';
                                  e.currentTarget.style.background = 'transparent';
                                  e.currentTarget.style.boxShadow = 'none';
                                  const val = parseFloat(e.target.value.replace(/\./g, '').replace(',', '.')) || 0;
                                  handleUpdateProductPrice(prod.id, 'magalu', val);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  }
                                }}
                                style={{
                                  width: '52px',
                                  padding: '3px 4px',
                                  margin: 0,
                                  borderRadius: '6px',
                                  border: '1px solid transparent',
                                  background: 'transparent',
                                  fontSize: '13px',
                                  fontWeight: '600',
                                  color: '#0f172a',
                                  textAlign: 'left',
                                  outline: 'none',
                                  fontFamily: 'inherit',
                                  transition: 'all 0.15s ease'
                                }}
                                onFocus={(e) => {
                                  e.currentTarget.style.border = '1px solid #cbd5e1';
                                  e.currentTarget.style.background = '#ffffff';
                                  e.currentTarget.style.boxShadow = '0 1px 2px rgba(0, 0, 0, 0.05)';
                                  e.currentTarget.select();
                                }}
                              />
                              {renderCopyButton(`${prod.id}-magalu`, priceFormatted || '0,00')}
                            </div>
                            <span style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: '900',
                              background: badgeStyle.bg,
                              color: badgeStyle.color,
                              border: `1.5px solid ${badgeStyle.border}`
                            }}>
                              {badgeStyle.formatted}
                            </span>
                          </div>
                        );
                      })()}
                    </td>

                    )}

                    {/* Coluna AMAZON (Preço R$ 00,00 e Margem 00% com regras da precificadora) */}
                    {visibleCols.amazon && (
                    <td
                      style={{ padding: '12px 10px', textAlign: 'center', whiteSpace: 'nowrap', position: 'relative', background: '#f7fef9' }}
                      onMouseEnter={() => {
                        setHoveredCopyKey(`${prod.id}-amazon`);
                        setHoveredTooltipKey(`${prod.id}-amazon-tip`);
                      }}
                      onMouseLeave={() => {
                        setHoveredCopyKey(prev => (prev === `${prod.id}-amazon` ? null : prev));
                        setHoveredTooltipKey(prev => (prev === `${prod.id}-amazon-tip` ? null : prev));
                      }}
                    >
                      {(() => {
                        const { price, margin, calc } = getProductPriceAndMargin(prod, 'amazon');
                        const badgeStyle = getMarginBadgeStyle(margin);
                        const priceFormatted = price > 0 ? price.toFixed(2).replace('.', ',') : '';
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                            {hoveredTooltipKey === `${prod.id}-amazon-tip` && renderPriceBreakdownTooltip('Amazon', calc, prod.cost || 0, openTooltipBelow)}
                            <div style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '2px',
                              cursor: 'pointer'
                            }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>
                                R$
                              </span>
                              <input
                                type="text"
                                defaultValue={priceFormatted}
                                placeholder="0,00"
                                onBlur={(e) => {
                                  e.currentTarget.style.border = '1px solid transparent';
                                  e.currentTarget.style.background = 'transparent';
                                  e.currentTarget.style.boxShadow = 'none';
                                  const val = parseFloat(e.target.value.replace(/\./g, '').replace(',', '.')) || 0;
                                  handleUpdateProductPrice(prod.id, 'amazon', val);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.currentTarget.blur();
                                  }
                                }}
                                style={{
                                  width: '52px',
                                  padding: '3px 4px',
                                  margin: 0,
                                  borderRadius: '6px',
                                  border: '1px solid transparent',
                                  background: 'transparent',
                                  fontSize: '13px',
                                  fontWeight: '600',
                                  color: '#0f172a',
                                  textAlign: 'left',
                                  outline: 'none',
                                  fontFamily: 'inherit',
                                  transition: 'all 0.15s ease'
                                }}
                                onFocus={(e) => {
                                  e.currentTarget.style.border = '1px solid #cbd5e1';
                                  e.currentTarget.style.background = '#ffffff';
                                  e.currentTarget.style.boxShadow = '0 1px 2px rgba(0, 0, 0, 0.05)';
                                  e.currentTarget.select();
                                }}
                              />
                              {renderCopyButton(`${prod.id}-amazon`, priceFormatted || '0,00')}
                            </div>
                            <span style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: '900',
                              background: badgeStyle.bg,
                              color: badgeStyle.color,
                              border: `1.5px solid ${badgeStyle.border}`
                            }}>
                              {badgeStyle.formatted}
                            </span>
                          </div>
                        );
                      })()}
                    </td>
                    )}

                    {/* Coluna PONTO DE VENDA (PDV) */}
                    {visibleCols.pontoVenda && (
                    <td
                      style={{ padding: '12px 10px', textAlign: 'center', whiteSpace: 'nowrap', position: 'relative', background: '#f7fef9' }}
                      onMouseEnter={() => {
                        setHoveredCopyKey(`${prod.id}-pdv`);
                        setHoveredTooltipKey(`${prod.id}-pdv-tip`);
                      }}
                      onMouseLeave={() => {
                        setHoveredCopyKey(prev => (prev === `${prod.id}-pdv` ? null : prev));
                        setHoveredTooltipKey(prev => (prev === `${prod.id}-pdv-tip` ? null : prev));
                      }}
                    >
                      {(() => {
                        const { price, margin, calc } = getProductPriceAndMargin(prod, 'pontoVenda');
                        const badgeStyle = getMarginBadgeStyle(margin);
                        const priceFormatted = price > 0 ? price.toFixed(2).replace('.', ',') : '';
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                            {hoveredTooltipKey === `${prod.id}-pdv-tip` && renderPriceBreakdownTooltip('Ponto de Venda (PDV)', calc, prod.cost || 0, openTooltipBelow)}
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', cursor: 'pointer' }}>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>R$</span>
                              <input
                                type="text"
                                defaultValue={priceFormatted}
                                placeholder="0,00"
                                onBlur={(e) => {
                                  e.currentTarget.style.border = '1px solid transparent';
                                  e.currentTarget.style.background = 'transparent';
                                  e.currentTarget.style.boxShadow = 'none';
                                  const val = parseFloat(e.target.value.replace(/\./g, '').replace(',', '.')) || 0;
                                  handleUpdateProductPrice(prod.id, 'pontoVenda', val);
                                }}
                                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                                style={{ width: '52px', padding: '3px 4px', margin: 0, borderRadius: '6px', border: '1px solid transparent', background: 'transparent', fontSize: '13px', fontWeight: '600', color: '#0f172a', textAlign: 'left', outline: 'none', fontFamily: 'inherit', transition: 'all 0.15s ease' }}
                                onFocus={(e) => {
                                  e.currentTarget.style.border = '1px solid #cbd5e1';
                                  e.currentTarget.style.background = '#ffffff';
                                  e.currentTarget.style.boxShadow = '0 1px 2px rgba(0, 0, 0, 0.05)';
                                  e.currentTarget.select();
                                }}
                              />
                              {renderCopyButton(`${prod.id}-pdv`, priceFormatted || '0,00')}
                            </div>
                            <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: '900', background: badgeStyle.bg, color: badgeStyle.color, border: `1.5px solid ${badgeStyle.border}` }}>
                              {badgeStyle.formatted}
                            </span>
                          </div>
                        );
                      })()}
                    </td>
                    )}

                    {/* Ações: Editar, Duplicar, Excluir */}
                    <td style={{ padding: '16px 24px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {isEditing ? (
                        <button
                          onClick={() => handleSaveEdit(prod.id)}
                          style={{
                            background: '#10b981',
                            color: '#fff',
                            padding: '6px 12px',
                            borderRadius: '6px',
                            fontWeight: '700',
                            fontSize: '12px',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <Check size={14} /> Salvar
                        </button>
                      ) : (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            onClick={() => startEdit(prod)}
                            title="Editar"
                            style={{
                              padding: '6px 8px',
                              borderRadius: '8px',
                              background: '#f8fafc',
                              color: '#64748b',
                              border: '1px solid #e2e8f0',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const duplicated = {
                                ...prod,
                                id: 'prod_' + Date.now(),
                                sku: `${prod.sku} (Cópia)`
                              };
                              onAddProduct(duplicated);
                            }}
                            title="Duplicar"
                            style={{
                              padding: '6px 8px',
                              borderRadius: '8px',
                              background: '#f8fafc',
                              color: '#64748b',
                              border: '1px solid #e2e8f0',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <Copy size={15} />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Excluir ${prod.sku}?`)) onDeleteProduct(prod.id);
                            }}
                            title="Excluir"
                            style={{
                              padding: '6px 8px',
                              borderRadius: '8px',
                              background: '#fef2f2',
                              color: '#ef4444',
                              border: '1px solid #fecaca',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      {/* Modal de Cadastro de Tipos de Embalagem */}
      {isPackagingModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '16px'
          }}
          onClick={() => setIsPackagingModalOpen(false)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '460px',
              padding: '22px',
              boxShadow: '0 20px 45px rgba(0,0,0,0.25)',
              border: '1.5px solid #ddd6fe'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Box size={20} color="#6d28d9" />
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: '800', color: '#0f172a' }}>
                  Tipos de Embalagem
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPackagingModalOpen(false)}
                style={{ border: 'none', background: '#f1f5f9', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAddPackagingType} style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px', padding: '12px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', boxSizing: 'border-box', width: '100%' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: '8px', width: '100%' }}>
                <input
                  type="text"
                  placeholder="Nome (ex: Caixa P, Saco 50x60)"
                  value={newPkgName}
                  onChange={(e) => setNewPkgName(e.target.value)}
                  required
                  style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '8px 10px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '13px', fontWeight: '600' }}
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="Preço (R$)"
                  value={newPkgPrice}
                  onChange={(e) => setNewPkgPrice(e.target.value)}
                  style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '8px 10px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontSize: '13px', fontWeight: '600' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '8px', alignItems: 'center', width: '100%' }}>
                <input
                  type="number"
                  step="0.1"
                  placeholder="Larg (cm)"
                  value={newPkgWidth}
                  onChange={(e) => setNewPkgWidth(e.target.value)}
                  style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '7px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '600' }}
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="Comp (cm)"
                  value={newPkgLength}
                  onChange={(e) => setNewPkgLength(e.target.value)}
                  style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '7px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '600' }}
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="Alt (cm)"
                  value={newPkgHeight}
                  onChange={(e) => setNewPkgHeight(e.target.value)}
                  style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '7px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '600' }}
                />
                <button
                  type="submit"
                  style={{ padding: '7px 14px', borderRadius: '8px', border: 'none', background: '#6d28d9', color: '#ffffff', fontWeight: '800', fontSize: '12px', cursor: 'pointer', whiteSpace: 'nowrap' }}
                >
                  + Add
                </button>
              </div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>
                * Deixe Larg/Comp/Alt vazios para embalagens sem medida fixa (ex: Saco 50x60 ou Embalagem de Fábrica).
              </div>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '260px', overflowY: 'auto' }}>
              {packagingTypes.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px', padding: '16px' }}>
                  Nenhum tipo de embalagem cadastrado.
                </div>
              ) : (
                packagingTypes.map(pkg => {
                  const hasDims = (parseFloat(pkg.width) > 0) || (parseFloat(pkg.length) > 0) || (parseFloat(pkg.height) > 0);
                  return (
                    <div
                      key={pkg.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: '700', color: '#0f172a' }}>{pkg.name}</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                          <span style={{ fontSize: '12px', fontWeight: '700', color: '#6d28d9' }}>{formatBrlNumber(pkg.price)}</span>
                          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '600' }}>
                            {hasDims ? `${pkg.width || 0} × ${pkg.length || 0} × ${pkg.height || 0} cm` : 'Sem medida fixa (neutra)'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePackagingType(pkg.id)}
                        style={{ border: 'none', background: '#fef2f2', color: '#ef4444', borderRadius: '8px', padding: '6px', cursor: 'pointer', display: 'flex' }}
                        title="Remover"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
