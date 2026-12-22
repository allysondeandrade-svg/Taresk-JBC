import React, { useState, useEffect } from 'react';
import { Search, Calculator, DollarSign, ArrowRight, Info, AlertTriangle, TrendingUp, Box, Scale, Layers, Truck } from 'lucide-react';
import ShopeeKitsModal from './ShopeeKitsModal';
import MercadoLivreKitsModal from './MercadoLivreKitsModal';
import AmazonKitsModal from './AmazonKitsModal';
import FreteProprioModal from './FreteProprioModal';
import PlatformFreightTableModal from './PlatformFreightTableModal';
import ProductSearchAutocomplete from './ProductSearchAutocomplete';
import { DEFAULT_PRICING_CONFIGS } from '../data/initialData';
import {
  getConsideredWeight,
  calculateShopee,
  calculateMercadoLivre,
  calculateAmazon,
  calculateTikTok,
  applyTaxToCalc,
  findPriceForTargetMargin
} from '../utils/pricingCalculators';

// Formata número para string monetária brasileira BRL (ex: 10 -> "10,00", 259.9 -> "259,90")
function formatCurrency(val) {
  const num = typeof val === 'number' ? val : parseFloat(val) || 0;
  return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function PricingView({ products = [] }) {
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id || '');
  const [productSearch, setProductSearch] = useState('');

  // Preço de venda em centavos/valor numérico para cada canal
  const [channelPrices, setChannelPrices] = useState({
    shopee: 0,
    mercadoLivre: 0,
    amazon: 0,
    tiktok: 0
  });

  // Tarifas % personalizadas (se null, usa a regra automática do canal)
  const [customRates, setCustomRates] = useState({
    shopee: null,
    mercadoLivre: null,
    amazon: null,
    tiktok: null
  });

  // Texto bruto digitado no input de tarifa para permitir livre digitação de vírgula (ex: "18,", "18,5")
  const [rateTextInputs, setRateTextInputs] = useState({
    shopee: '',
    mercadoLivre: '',
    amazon: '',
    tiktok: ''
  });

  // Frete ou Tarifa Fixa personalizada (se null, usa a tabela oficial automática)
  const [customFreights, setCustomFreights] = useState({
    shopee: null, // Tarifa fixa Shopee
    mercadoLivre: null, // Frete Mercado Livre
    amazon: null, // Frete Amazon DBA
    tiktok: null // Tarifa fixa TikTok Shop
  });

  // Imposto % editável por canal (padrão 4%)
  const [taxRates, setTaxRates] = useState({
    shopee: 4,
    mercadoLivre: 4,
    amazon: 4,
    tiktok: 4
  });
  const [taxTextInputs, setTaxTextInputs] = useState({
    shopee: '4',
    mercadoLivre: '4',
    amazon: '4',
    tiktok: '4'
  });

  // Tipo de anúncio no Mercado Livre: 'classico' ou 'premium'
  const [mlListingType, setMlListingType] = useState('premium');
  const [mlPriceEdited, setMlPriceEdited] = useState(false);
  const [isKitsModalOpen, setIsKitsModalOpen] = useState(false);
  const [isMlKitsModalOpen, setIsMlKitsModalOpen] = useState(false);
  const [isAmazonKitsModalOpen, setIsAmazonKitsModalOpen] = useState(false);
  const [isFreteProprioModalOpen, setIsFreteProprioModalOpen] = useState(false);
  const [activeTableModal, setActiveTableModal] = useState(null); // 'shopee', 'mercadoLivre', 'amazon', 'magalu'

  const selectedProduct = products.find(p => p.id === selectedProductId) || products[0] || {
    title: 'Produto de Teste',
    sku: 'PROD-CUSTOM',
    cost: 145.00,
    width: 30,
    length: 30,
    height: 30,
    weight: 3.50
  };

  // Ao selecionar ou trocar de produto (ou na inicialização), calcula os preços padrão para atingir 15% de margem líquida.
  // Se o usuário editar o preço ou alterar a Tarifa %, o preço digitado permanece intacto!
  useEffect(() => {
    if (!selectedProduct || !selectedProduct.cost) return;

    const cost = parseFloat(selectedProduct.cost) || 0;
    const mlRate = mlListingType === 'classico' ? 12.0 : 16.5;

    const shopee15 = findPriceForTargetMargin((p, c) => applyTaxToCalc(calculateShopee(p, c, null, null), taxRates.shopee), cost, selectedProduct, null, 15.0);
    const ml15 = findPriceForTargetMargin((p, c, prod, rate) => applyTaxToCalc(calculateMercadoLivre(p, c, prod, rate, null), taxRates.mercadoLivre), cost, selectedProduct, mlRate, 15.0);
    const amazon15 = findPriceForTargetMargin((p, c, prod, rate) => applyTaxToCalc(calculateAmazon(p, c, prod, rate, null), taxRates.amazon), cost, selectedProduct, 12.5, 15.0);
    const tiktok15 = findPriceForTargetMargin((p, c) => applyTaxToCalc(calculateTikTok(p, c, null, null), taxRates.tiktok), cost, selectedProduct, null, 15.0);

    setChannelPrices({
      shopee: shopee15,
      mercadoLivre: ml15,
      amazon: amazon15,
      tiktok: tiktok15
    });
    setMlPriceEdited(false);

    // Reseta tarifas e textos personalizados para o novo produto
    setCustomRates({
      shopee: null,
      mercadoLivre: null,
      amazon: null,
      tiktok: null
    });
    setRateTextInputs({
      shopee: '',
      mercadoLivre: '',
      amazon: '',
      tiktok: ''
    });
    setCustomFreights({
      shopee: null,
      mercadoLivre: null,
      amazon: null,
      tiktok: null
    });
  }, [selectedProductId, selectedProduct.cost]);

  // Altera o preço de venda de um canal com suporte a digitação fluida em centavos
  const handlePriceRawInput = (channelKey, rawString) => {
    const cleanDigits = rawString.replace(/\D/g, '');
    const cents = parseInt(cleanDigits, 10);
    const newPrice = isNaN(cents) ? 0 : cents / 100;

    if (channelKey === 'mercadoLivre') {
      setMlPriceEdited(true);
    }

    setChannelPrices(prev => ({
      ...prev,
      [channelKey]: newPrice
    }));
  };

  // Altera a tarifa % do canal
  const handleRateRawInput = (channelKey, rawString) => {
    // Permite apenas dígitos e no máximo uma vírgula ou ponto
    let formatted = rawString.replace('.', ',');
    // Se tiver mais de uma vírgula, preserva apenas a primeira
    const parts = formatted.split(',');
    if (parts.length > 2) {
      formatted = parts[0] + ',' + parts.slice(1).join('').replace(/,/g, '');
    }
    // Remove qualquer outro caractere não numérico
    formatted = formatted.replace(/[^0-9,]/g, '');

    setRateTextInputs(prev => ({
      ...prev,
      [channelKey]: formatted
    }));

    if (formatted === '') {
      setCustomRates(prev => ({ ...prev, [channelKey]: null }));
      return;
    }

    const clean = formatted.replace(',', '.');
    const val = parseFloat(clean);
    setCustomRates(prev => ({
      ...prev,
      [channelKey]: isNaN(val) ? 0 : val
    }));
  };

  // Altera o Frete ou Tarifa Fixa do canal (formato monetário)
  const handleFreightRawInput = (channelKey, rawString) => {
    if (rawString === '') {
      setCustomFreights(prev => ({ ...prev, [channelKey]: null }));
      return;
    }
    const cleanDigits = rawString.replace(/\D/g, '');
    const cents = parseInt(cleanDigits, 10);
    const newFreight = isNaN(cents) ? 0 : cents / 100;
    setCustomFreights(prev => ({
      ...prev,
      [channelKey]: newFreight
    }));
  };

  // Altera o Imposto % do canal (padrão 4%)
  const handleTaxRawInput = (channelKey, rawString) => {
    let formatted = rawString.replace('.', ',');
    const parts = formatted.split(',');
    if (parts.length > 2) {
      formatted = parts[0] + ',' + parts.slice(1).join('').replace(/,/g, '');
    }
    formatted = formatted.replace(/[^0-9,]/g, '');

    setTaxTextInputs(prev => ({ ...prev, [channelKey]: formatted }));
    if (formatted === '') {
      setTaxRates(prev => ({ ...prev, [channelKey]: 0 }));
      return;
    }
    const val = parseFloat(formatted.replace(',', '.'));
    setTaxRates(prev => ({ ...prev, [channelKey]: isNaN(val) ? 0 : val }));
  };

  // Restaura configurações padrão do canal
  const handleResetChannel = (channelKey) => {
    setCustomRates(prev => ({ ...prev, [channelKey]: null }));
    setRateTextInputs(prev => ({ ...prev, [channelKey]: '' }));
    setCustomFreights(prev => ({ ...prev, [channelKey]: null }));
    setTaxRates(prev => ({ ...prev, [channelKey]: 4 }));
    setTaxTextInputs(prev => ({ ...prev, [channelKey]: '4' }));
  };

  // Cálculos de cada Marketplace (já aplicando o Imposto %)
  const cost = parseFloat(selectedProduct.cost) || 0;
  const realWeight = parseFloat(selectedProduct.weight) || 0;
  const length = parseFloat(selectedProduct.length) || 0;
  const width = parseFloat(selectedProduct.width) || 0;
  const height = parseFloat(selectedProduct.height) || 0;
  const cubicWeight = (length * width * height) / 6000;
  const consideredWeight = Math.max(realWeight, cubicWeight);

  const shopeeCalc = applyTaxToCalc(calculateShopee(channelPrices.shopee, cost, customRates.shopee, customFreights.shopee), taxRates.shopee);
  const mlRate = customRates.mercadoLivre !== null ? customRates.mercadoLivre : (mlListingType === 'classico' ? 12.0 : 16.5);
  const mlCalc = applyTaxToCalc(calculateMercadoLivre(channelPrices.mercadoLivre, cost, selectedProduct, mlRate, customFreights.mercadoLivre), taxRates.mercadoLivre);
  const amazonCalc = applyTaxToCalc(calculateAmazon(channelPrices.amazon, cost, selectedProduct, customRates.amazon || 12.5, customFreights.amazon), taxRates.amazon);
  const tiktokCalc = applyTaxToCalc(calculateTikTok(channelPrices.tiktok, cost, customRates.tiktok, customFreights.tiktok), taxRates.tiktok);

  // Filtro de produtos para o dropdown estilo Excel
  const filteredProducts = products.filter(p => {
    if (!productSearch) return true;
    const q = productSearch.toLowerCase();
    const sku = (p.sku || '').toLowerCase();
    const title = (p.title || p.product || '').toLowerCase();
    return sku.includes(q) || title.includes(q);
  });

  return (
    <div style={{
      maxWidth: '1600px',
      margin: '0 auto',
      padding: '24px 20px',
      fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif"
    }}>
      <style>{`
        @media (min-width: 1024px) {
          .pricing-cards-grid {
            grid-template-columns: repeat(4, 1fr) !important;
          }
        }
      `}</style>
      {/* Título da Aba no canto superior esquerdo padronizado */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px',
        marginBottom: '24px'
      }}>
        <h1 style={{
          margin: 0,
          fontSize: '28px',
          fontWeight: '900',
          color: '#1e293b',
          letterSpacing: '-0.5px'
        }}>
          Precificadora
        </h1>
        {/* Espaço reservado para alinhamento com os botões redondos de ação */}
        <div style={{ width: '42px', height: '42px', flexShrink: 0 }} />
      </div>

      {/* Barra branca unificada contendo a Busca de SKU/Nome + Métricas do Produto */}
      <div style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '16px',
        padding: '14px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: '20px',
        flexWrap: 'wrap',
        boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
        marginBottom: '20px',
        width: '100%',
        boxSizing: 'border-box'
      }}>
        {/* Campo de Busca de SKU/Nome dentro da barra branca */}
        <div style={{ width: '280px', maxWidth: '100%', flexShrink: 0 }}>
          <ProductSearchAutocomplete
            products={products}
            value={productSearch}
            placeholder="Buscar por SKU ou Nome..."
            showCost={true}
            onSelect={(p) => {
              setSelectedProductId(p.id);
              setProductSearch(`${p.sku} - ${p.title || p.product || ''}`);
            }}
            inputStyle={{
              borderRadius: '10px',
              border: '1.5px solid #cbd5e1',
              padding: '8px 12px 8px 36px',
              fontSize: '13px'
            }}
          />
        </div>

        {/* Custo Base */}
        <div>
          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', display: 'block' }}>Custo Base</span>
          <span style={{ fontSize: '16px', fontWeight: '900', color: '#0f172a' }}>
            R$ {(typeof selectedProduct.cost === 'number' && !isNaN(selectedProduct.cost) ? selectedProduct.cost : parseFloat(String(selectedProduct.cost || 0).replace(',', '.')) || 0).toFixed(2).replace('.', ',')}
          </span>
        </div>

        <div style={{ height: '24px', width: '1px', background: '#cbd5e1' }} />

        {/* Medidas (CxLxA) */}
        <div>
          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', display: 'block' }}>Medidas (CxLxA)</span>
          <span style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>
            {selectedProduct.length || 0} x {selectedProduct.width || 0} x {selectedProduct.height || 0} cm
          </span>
        </div>

        <div style={{ height: '24px', width: '1px', background: '#cbd5e1' }} />

        {/* Peso Balança */}
        <div>
          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', display: 'block' }}>Peso Balança</span>
          <span style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>
            {realWeight.toFixed(2)} kg
          </span>
        </div>

        <div style={{ height: '24px', width: '1px', background: '#cbd5e1' }} />

        {/* Peso Cubado */}
        <div>
          <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', display: 'block' }}>Peso Cubado (÷ 6000)</span>
          <span style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>
            {cubicWeight.toFixed(2)} kg
          </span>
        </div>

        <div style={{ height: '24px', width: '1px', background: '#cbd5e1' }} />

        {/* Peso Considerado */}
        <div style={{
          background: '#ede9fe',
          padding: '5px 12px',
          borderRadius: '8px',
          border: '1px solid #c4b5fd'
        }}>
          <span style={{ fontSize: '10px', fontWeight: '800', color: '#5925dc', display: 'block' }}>
            Peso Considerado (Maior)
          </span>
          <span style={{ fontSize: '14px', fontWeight: '900', color: '#0f172a' }}>
            {consideredWeight.toFixed(2)} kg
          </span>
        </div>
      </div>

      {/* Botões Precificadora de Kits Shopee e Frete Próprio logo abaixo da barra branca */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        flexWrap: 'wrap',
        marginBottom: '28px'
      }}>
        {/* Botão Precificadora de Kits Shopee */}
        <button
          type="button"
          onClick={() => setIsKitsModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            borderRadius: '12px',
            border: 'none',
            background: '#ff5722',
            color: '#ffffff',
            fontWeight: '800',
            fontSize: '13px',
            cursor: 'pointer',
            boxShadow: '0 3px 10px rgba(255, 87, 34, 0.3)',
            transition: 'all 0.15s ease'
          }}
          onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.background = '#f4511e'; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.background = '#ff5722'; }}
        >
          <Layers size={16} />
          <span>Precificadora de Kits Shopee</span>
        </button>

        {/* Botão Precificadora de Kits Mercado Livre */}
        <button
          type="button"
          onClick={() => setIsMlKitsModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            borderRadius: '12px',
            border: '1px solid #eab308',
            background: '#ffe600',
            color: '#0f172a',
            fontWeight: '800',
            fontSize: '13px',
            cursor: 'pointer',
            boxShadow: '0 3px 10px rgba(234, 179, 8, 0.3)',
            transition: 'all 0.15s ease'
          }}
          onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.background = '#facc15'; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.background = '#ffe600'; }}
        >
          <Layers size={16} />
          <span>Precificadora de Kits Mercado Livre</span>
        </button>

        {/* Botão Precificadora de Kits Amazon */}
        <button
          type="button"
          onClick={() => setIsAmazonKitsModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            borderRadius: '12px',
            border: 'none',
            background: '#131921',
            color: '#ffffff',
            fontWeight: '800',
            fontSize: '13px',
            cursor: 'pointer',
            boxShadow: '0 3px 10px rgba(19, 25, 33, 0.3)',
            transition: 'all 0.15s ease'
          }}
          onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.background = '#232f3e'; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.background = '#131921'; }}
        >
          <Layers size={16} color="#ff9900" />
          <span>Precificadora de Kits Amazon</span>
        </button>

        {/* Botão Frete Próprio */}
        <button
          type="button"
          onClick={() => setIsFreteProprioModalOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            borderRadius: '12px',
            border: 'none',
            background: '#2563eb',
            color: '#ffffff',
            fontWeight: '800',
            fontSize: '13px',
            cursor: 'pointer',
            boxShadow: '0 3px 10px rgba(37, 99, 235, 0.3)',
            transition: 'all 0.15s ease'
          }}
          onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.background = '#1d4ed8'; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.background = '#2563eb'; }}
        >
          <Truck size={16} />
          <span>Frete Próprio</span>
        </button>
      </div>

      {/* Grid com os 4 Cards de Canais em linha única no Desktop (4 colunas) */}
      <div
        className="pricing-cards-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
          gap: '18px',
          alignItems: 'stretch',
          width: '100%'
        }}
      >
        {/* CARD 1: SHOPEE */}
        <PricingCard
          title="Shopee"
          brandBg="#ff5722"
          brandTextColor="#ffffff"
          calc={shopeeCalc}
          channelKey="shopee"
          isShopeeStyle={true}
          selectedProduct={selectedProduct}
          taxTextInput={taxTextInputs.shopee}
          onTaxRawInput={handleTaxRawInput}
          onPriceRawInput={handlePriceRawInput}
          onOpenTableModal={() => setActiveTableModal('shopee')}
          customRate={customRates.shopee}
          rateTextInput={rateTextInputs.shopee}
          customFreight={customFreights.shopee}
          onRateRawInput={handleRateRawInput}
          onFreightRawInput={handleFreightRawInput}
          onResetChannel={handleResetChannel}
        />

        {/* CARD 2: MERCADO LIVRE */}
        <PricingCard
          title="Mercado Livre"
          brandBg="#ffe600"
          brandTextColor="#000000"
          calc={mlCalc}
          channelKey="mercadoLivre"
          hasListingSelector={true}
          mlListingType={mlListingType}
          selectedProduct={selectedProduct}
          taxTextInput={taxTextInputs.mercadoLivre}
          onTaxRawInput={handleTaxRawInput}
          onChangeListingType={(type) => {
            setMlListingType(type);
            setCustomRates(prev => ({ ...prev, mercadoLivre: null }));
            setRateTextInputs(prev => ({ ...prev, mercadoLivre: '' }));
            if (!mlPriceEdited && cost > 0) {
              const newRate = type === 'classico' ? 12.0 : 16.5;
              const newMl15 = findPriceForTargetMargin(
                (p, c, prod, rate) => applyTaxToCalc(calculateMercadoLivre(p, c, prod, rate, customFreights.mercadoLivre), taxRates.mercadoLivre),
                cost,
                selectedProduct,
                newRate,
                15.0
              );
              setChannelPrices(prev => ({ ...prev, mercadoLivre: newMl15 }));
            }
          }}
          onOpenTableModal={() => setActiveTableModal('mercadoLivre')}
          onPriceRawInput={handlePriceRawInput}
          customRate={customRates.mercadoLivre}
          rateTextInput={rateTextInputs.mercadoLivre}
          customFreight={customFreights.mercadoLivre}
          onRateRawInput={handleRateRawInput}
          onFreightRawInput={handleFreightRawInput}
          onResetChannel={handleResetChannel}
        />

        {/* CARD 3: AMAZON */}
        <PricingCard
          title="Amazon"
          brandBg="#131921"
          brandTextColor="#ffffff"
          calc={amazonCalc}
          channelKey="amazon"
          selectedProduct={selectedProduct}
          taxTextInput={taxTextInputs.amazon}
          onTaxRawInput={handleTaxRawInput}
          onOpenTableModal={() => setActiveTableModal('amazon')}
          onPriceRawInput={handlePriceRawInput}
          customRate={customRates.amazon}
          rateTextInput={rateTextInputs.amazon}
          customFreight={customFreights.amazon}
          onRateRawInput={handleRateRawInput}
          onFreightRawInput={handleFreightRawInput}
          onResetChannel={handleResetChannel}
        />

        {/* CARD 4: TIKTOK */}
        <PricingCard
          title="TikTok"
          brandBg="#010101"
          brandTextColor="#ffffff"
          calc={tiktokCalc}
          channelKey="tiktok"
          isShopeeStyle={true}
          selectedProduct={selectedProduct}
          taxTextInput={taxTextInputs.tiktok}
          onTaxRawInput={handleTaxRawInput}
          onOpenTableModal={() => setActiveTableModal('tiktok')}
          onPriceRawInput={handlePriceRawInput}
          customRate={customRates.tiktok}
          rateTextInput={rateTextInputs.tiktok}
          customFreight={customFreights.tiktok}
          onRateRawInput={handleRateRawInput}
          onFreightRawInput={handleFreightRawInput}
          onResetChannel={handleResetChannel}
        />
      </div>

      {/* Modal Popup da Precificadora de Kits Shopee */}
      <ShopeeKitsModal
        isOpen={isKitsModalOpen}
        onClose={() => setIsKitsModalOpen(false)}
        products={products}
        initialProduct={selectedProduct}
      />

      {/* Modal Popup da Precificadora de Kits Mercado Livre */}
      <MercadoLivreKitsModal
        isOpen={isMlKitsModalOpen}
        onClose={() => setIsMlKitsModalOpen(false)}
        products={products}
        initialProduct={selectedProduct}
      />

      {/* Modal Popup da Precificadora de Kits Amazon */}
      <AmazonKitsModal
        isOpen={isAmazonKitsModalOpen}
        onClose={() => setIsAmazonKitsModalOpen(false)}
        products={products}
        initialProduct={selectedProduct}
      />

      {/* Modal Popup da Precificadora de Frete Próprio */}
      <FreteProprioModal
        isOpen={isFreteProprioModalOpen}
        onClose={() => setIsFreteProprioModalOpen(false)}
        products={products}
        initialProduct={selectedProduct}
      />

      {/* Modal Popup da Tabela de Frete da Plataforma (Ver Tabela) */}
      <PlatformFreightTableModal
        isOpen={Boolean(activeTableModal)}
        onClose={() => setActiveTableModal(null)}
        platformKey={activeTableModal}
      />
    </div>
  );
}

function PricingCard({
  title,
  subtitle,
  brandBg,
  brandTextColor = '#ffffff',
  calc,
  channelKey,
  isShopeeStyle = false,
  selectedProduct = null,
  taxTextInput = '4',
  onTaxRawInput,
  onPriceRawInput,
  hasListingSelector = false,
  mlListingType = 'premium',
  onChangeListingType,
  onOpenTableModal,
  customRate = null,
  rateTextInput = '',
  customFreight = null,
  onRateRawInput,
  onFreightRawInput,
  onResetChannel
}) {
  const [showRecebidoTip, setShowRecebidoTip] = useState(false);
  const [showCustoTip, setShowCustoTip] = useState(false);
  const hasCustomValues = customRate !== null || customFreight !== null;

  // Valor a ser exibido no input de Tarifa %
  const displayRate = rateTextInput !== ''
    ? rateTextInput
    : (customRate !== null
      ? String(customRate).replace('.', ',')
      : (calc.feeRate % 1 === 0 ? String(calc.feeRate) : calc.feeRate.toFixed(1).replace('.', ',')));

  return (
    <div style={{
      background: '#ffffff',
      borderRadius: '24px',
      overflow: 'hidden',
      boxShadow: '0 10px 25px -5px rgba(0,0,0,0.06), 0 4px 6px -2px rgba(0,0,0,0.03)',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      border: '1.5px solid #e2e8f0',
      transition: 'transform 0.2s ease, box-shadow 0.2s ease',
      color: '#0f172a',
      fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif"
    }}>
      {/* Topo do Card com altura fixa padronizada */}
      <div>
        <div style={{
          padding: '22px 20px 18px',
          textAlign: 'center',
          minHeight: '118px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          borderBottom: '1px solid rgba(0,0,0,0.06)',
          background: brandBg,
          color: brandTextColor,
          position: 'relative'
        }}>
          <h3 style={{
            fontSize: '26px',
            fontWeight: '900',
            color: brandTextColor,
            letterSpacing: '-0.5px',
            margin: 0,
            lineHeight: 1.15
          }}>
            {title}
          </h3>

          {/* Link / Botão 'Ver Tabela' centralizado e sublinhado exatamente como no print do usuário */}
          <button
            type="button"
            onClick={onOpenTableModal}
            title={`Ver tabela oficial de regras de frete e tarifas da ${title}`}
            style={{
              marginTop: '8px',
              fontSize: '13px',
              fontWeight: '700',
              color: brandTextColor,
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              textDecoration: 'underline',
              padding: '2px 6px',
              borderRadius: '4px',
              transition: 'opacity 0.15s ease',
              opacity: 0.95
            }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.85'; }}
          >
            Ver Tabela
          </button>

          {/* Botão de Restaurar Padrão do canal se houver valores editados */}
          {hasCustomValues && (
            <button
              type="button"
              onClick={() => onResetChannel(channelKey)}
              title="Restaurar tarifas e fretes automáticos deste canal"
              style={{
                position: 'absolute',
                top: '12px',
                right: '12px',
                background: 'rgba(255,255,255,0.9)',
                border: 'none',
                borderRadius: '8px',
                padding: '4px 8px',
                fontSize: '10px',
                fontWeight: '800',
                color: '#0f172a',
                cursor: 'pointer',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
              }}
            >
              Restaurar
            </button>
          )}
        </div>

        {/* 3 & 4: Linhas de métricas com a mesma fonte de Precificadora ('Plus Jakarta Sans') e balões de escrita simplificados */}
        <div style={{
          padding: '20px 24px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          color: '#0f172a'
        }}>
          {/* Preço de Venda */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '110px 1fr',
            alignItems: 'center',
            minHeight: '40px'
          }}>
            <span style={{ fontSize: '15px', fontWeight: '800', color: '#0f172a' }}>Preço</span>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              border: '1.5px solid #cbd5e1',
              borderRadius: '10px',
              background: '#ffffff',
              padding: '6px 12px',
              justifyContent: 'space-between',
              boxSizing: 'border-box'
            }}>
              <span style={{ fontSize: '13px', fontWeight: '700', color: '#94a3b8' }}>R$</span>
              <input
                type="text"
                inputMode="numeric"
                value={formatCurrency(calc.price)}
                onChange={(e) => onPriceRawInput(channelKey, e.target.value)}
                title="Digite o preço em formato R$ 00,00"
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontWeight: '800',
                  fontSize: '15px',
                  textAlign: 'right',
                  color: '#0f172a',
                  outline: 'none',
                  width: '100%'
                }}
                onFocus={(e) => e.currentTarget.select()}
              />
            </div>
          </div>

          {/* Tarifa % */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '110px 1fr',
            alignItems: 'center',
            minHeight: '38px'
          }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>Tarifa %</span>
              {customRate !== null && (
                <span style={{ fontSize: '10px', fontWeight: '800', color: '#7c3aed' }}>Personalizada</span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
              {/* Botões C (Clássico - Verde) e P (Premium - Azul) no Mercado Livre */}
              {hasListingSelector && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {/* Botão C (Verde) */}
                  <button
                    type="button"
                    onClick={() => onChangeListingType('classico')}
                    title="Anúncio Clássico (12% tarifa)"
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      border: mlListingType === 'classico' ? '2px solid #15803d' : '1.5px solid #bbf7d0',
                      background: mlListingType === 'classico' ? '#16a34a' : '#dcfce7',
                      color: mlListingType === 'classico' ? '#ffffff' : '#15803d',
                      opacity: mlListingType === 'classico' ? 1 : 0.38,
                      fontWeight: '900',
                      fontSize: '14px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: mlListingType === 'classico' ? '0 2px 8px rgba(22, 163, 74, 0.45)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    C
                  </button>

                  {/* Botão P (Azul) */}
                  <button
                    type="button"
                    onClick={() => onChangeListingType('premium')}
                    title="Anúncio Premium (16,5% tarifa)"
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      border: mlListingType === 'premium' ? '2px solid #0369a1' : '1.5px solid #bae6fd',
                      background: mlListingType === 'premium' ? '#0284c7' : '#e0f2fe',
                      color: mlListingType === 'premium' ? '#ffffff' : '#0369a1',
                      opacity: mlListingType === 'premium' ? 1 : 0.38,
                      fontWeight: '900',
                      fontSize: '14px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: mlListingType === 'premium' ? '0 2px 8px rgba(2, 132, 199, 0.45)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    P
                  </button>
                </div>
              )}

              <div style={{
                display: 'flex',
                alignItems: 'center',
                border: customRate !== null ? '1.5px solid #8b5cf6' : '1.5px solid #cbd5e1',
                borderRadius: '10px',
                background: customRate !== null ? '#faf5ff' : '#ffffff',
                padding: '6px 12px',
                justifyContent: 'space-between',
                boxSizing: 'border-box',
                flex: 1
              }}>
                <input
                  type="text"
                  inputMode="decimal"
                  value={displayRate}
                  onChange={(e) => onRateRawInput(channelKey, e.target.value)}
                  placeholder={calc.feeRate % 1 === 0 ? String(calc.feeRate) : calc.feeRate.toFixed(1).replace('.', ',')}
                  title="Alíquota % do canal"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    fontWeight: '800',
                    fontSize: '14px',
                    textAlign: 'right',
                    color: customRate !== null ? '#6b21a8' : '#0f172a',
                    outline: 'none',
                    width: '100%'
                  }}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <span style={{ fontSize: '13px', fontWeight: '700', color: '#94a3b8', marginLeft: '6px' }}>%</span>
              </div>
            </div>
          </div>

          {/* Tarifa Fixa ou Frete */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '110px 1fr',
            alignItems: 'center',
            minHeight: '38px'
          }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>
                {isShopeeStyle ? 'Tarifa Fixa' : 'Frete'}
              </span>
              {customFreight !== null && (
                <span style={{ fontSize: '10px', fontWeight: '800', color: '#7c3aed' }}>Personalizado</span>
              )}
            </div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              border: customFreight !== null ? '1.5px solid #8b5cf6' : '1.5px solid #cbd5e1',
              borderRadius: '10px',
              background: customFreight !== null ? '#faf5ff' : '#ffffff',
              padding: '6px 12px',
              justifyContent: 'space-between',
              boxSizing: 'border-box'
            }}>
              <span style={{ fontSize: '13px', fontWeight: '700', color: '#94a3b8' }}>R$</span>
              <input
                type="text"
                inputMode="numeric"
                value={formatCurrency(isShopeeStyle ? (customFreight !== null ? customFreight : calc.fixedFee) : (customFreight !== null ? customFreight : calc.frete))}
                onChange={(e) => onFreightRawInput(channelKey, e.target.value)}
                title={isShopeeStyle ? "Tarifa Fixa" : "Frete"}
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontWeight: '800',
                  fontSize: '14px',
                  textAlign: 'right',
                  color: customFreight !== null ? '#6b21a8' : '#0f172a',
                  outline: 'none',
                  width: '100%'
                }}
                onFocus={(e) => e.currentTarget.select()}
              />
            </div>
          </div>

          {/* Imposto % editável (padrão 4%) */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '110px 1fr',
            alignItems: 'center',
            minHeight: '38px'
          }}>
            <span style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>Imposto</span>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              border: '1.5px solid #cbd5e1',
              borderRadius: '10px',
              background: '#ffffff',
              padding: '6px 12px',
              justifyContent: 'space-between',
              boxSizing: 'border-box'
            }}>
              <input
                type="text"
                inputMode="decimal"
                value={taxTextInput}
                onChange={(e) => onTaxRawInput && onTaxRawInput(channelKey, e.target.value)}
                placeholder="4"
                title="Alíquota de Imposto % sobre o preço de venda"
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontWeight: '800',
                  fontSize: '14px',
                  textAlign: 'right',
                  color: '#0f172a',
                  outline: 'none',
                  width: '100%'
                }}
                onFocus={(e) => e.currentTarget.select()}
              />
              <span style={{ fontSize: '13px', fontWeight: '700', color: '#94a3b8', marginLeft: '6px' }}>%</span>
            </div>
          </div>

          {/* Divisor */}
          <div style={{ height: '1px', background: '#e2e8f0', margin: '4px 0' }} />

          {/* Recebido (Hover mostra Taxa em R$, Frete/Fixa, Imposto em R$) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '110px 1fr',
              alignItems: 'center',
              minHeight: '30px',
              position: 'relative',
              cursor: 'help'
            }}
            onMouseEnter={() => setShowRecebidoTip(true)}
            onMouseLeave={() => setShowRecebidoTip(false)}
          >
            <span style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a', borderBottom: '1px dashed #cbd5e1', width: 'fit-content' }}>
              Recebido
            </span>
            <span style={{
              fontSize: '15px',
              fontWeight: '900',
              textAlign: 'right',
              color: '#0f172a',
              fontVariantNumeric: 'tabular-nums'
            }}>
              R$ {calc.recebido.toFixed(2).replace('.', ',')}
            </span>
            {showRecebidoTip && (
              <div style={{
                position: 'absolute',
                bottom: 'calc(100% + 6px)',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 1000,
                background: '#0f172a',
                color: '#f8fafc',
                padding: '10px 12px',
                borderRadius: '10px',
                boxShadow: '0 10px 25px rgba(15, 23, 42, 0.35)',
                minWidth: '210px',
                fontSize: '11px',
                lineHeight: '1.5',
                pointerEvents: 'none',
                whiteSpace: 'nowrap'
              }}>
                <div style={{ fontWeight: '800', color: '#fbbf24', marginBottom: '4px', borderBottom: '1px solid #334155', paddingBottom: '4px' }}>
                  Detalhamento do Recebido
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: '#94a3b8' }}>Preço de Venda:</span>
                  <strong>R$ {(calc.price || 0).toFixed(2).replace('.', ',')}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: '#94a3b8' }}>Taxa ({Number(calc.feeRate || 0).toFixed(1).replace('.0', '')}%):</span>
                  <strong style={{ color: '#fca5a5' }}>- R$ {(calc.tarifaValor || 0).toFixed(2).replace('.', ',')}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: '#94a3b8' }}>{isShopeeStyle ? 'Tarifa Fixa:' : 'Frete:'}</span>
                  <strong style={{ color: '#fca5a5' }}>- R$ {((calc.frete || 0) + (calc.fixedFee || 0)).toFixed(2).replace('.', ',')}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: '#94a3b8' }}>Imposto ({Number(calc.taxRate || 0).toFixed(1).replace('.0', '')}%):</span>
                  <strong style={{ color: '#fca5a5' }}>- R$ {(calc.impostoValor || 0).toFixed(2).replace('.', ',')}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '4px', paddingTop: '4px', borderTop: '1px solid #334155' }}>
                  <span style={{ color: '#cbd5e1', fontWeight: '700' }}>Recebido:</span>
                  <strong style={{ color: '#4ade80' }}>R$ {(calc.recebido || 0).toFixed(2).replace('.', ',')}</strong>
                </div>
              </div>
            )}
          </div>

          {/* Custo (Hover mostra Custo Fábrica e Embalagem) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '110px 1fr',
              alignItems: 'center',
              minHeight: '30px',
              position: 'relative',
              cursor: 'help'
            }}
            onMouseEnter={() => setShowCustoTip(true)}
            onMouseLeave={() => setShowCustoTip(false)}
          >
            <span style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a', borderBottom: '1px dashed #cbd5e1', width: 'fit-content' }}>
              Custo
            </span>
            <span style={{
              fontSize: '15px',
              fontWeight: '900',
              textAlign: 'right',
              color: '#0f172a',
              fontVariantNumeric: 'tabular-nums'
            }}>
              R$ {calc.custo.toFixed(2).replace('.', ',')}
            </span>
            {showCustoTip && (
              <div style={{
                position: 'absolute',
                bottom: 'calc(100% + 6px)',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 1000,
                background: '#0f172a',
                color: '#f8fafc',
                padding: '8px 12px',
                borderRadius: '10px',
                boxShadow: '0 10px 25px rgba(15, 23, 42, 0.35)',
                minWidth: '195px',
                fontSize: '11px',
                lineHeight: '1.5',
                pointerEvents: 'none',
                whiteSpace: 'nowrap'
              }}>
                <div style={{ fontWeight: '800', color: '#a78bfa', marginBottom: '3px' }}>
                  Custo = Custo Fábrica + Embalagem
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: '#94a3b8' }}>Custo Fábrica:</span>
                  <strong>R$ {(parseFloat(selectedProduct?.factoryPrice || 0) || 0).toFixed(2).replace('.', ',')}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: '#94a3b8' }}>Embalagem:</span>
                  <strong>R$ {(parseFloat(selectedProduct?.packaging || 0) || 0).toFixed(2).replace('.', ',')}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', borderTop: '1px solid #334155', marginTop: '3px', paddingTop: '3px', color: '#4ade80' }}>
                  <span>Custo:</span>
                  <strong>R$ {(calc.custo || 0).toFixed(2).replace('.', ',')}</strong>
                </div>
              </div>
            )}
          </div>

          {/* Lucro Bruto */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '110px 1fr',
            alignItems: 'center',
            minHeight: '30px'
          }}>
            <span style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>Lucro Bruto</span>
            <span style={{
              fontSize: '15px',
              fontWeight: '900',
              textAlign: 'right',
              color: '#0f172a',
              fontVariantNumeric: 'tabular-nums'
            }}>
              R$ {calc.lucroBruto.toFixed(2).replace('.', ',')}
            </span>
          </div>

          {/* Comissão */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '110px 1fr',
            alignItems: 'center',
            minHeight: '30px'
          }}>
            <span style={{ fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>Comissão</span>
            <span style={{
              fontSize: '15px',
              fontWeight: '900',
              textAlign: 'right',
              color: '#0f172a',
              fontVariantNumeric: 'tabular-nums'
            }}>
              R$ {calc.commission.toFixed(2).replace('.', ',')}
            </span>
          </div>
        </div>
      </div>

      {/* Bloco de Rodapé do Card com Lucro Líquido e Margem Líquida */}
      <div style={{
        padding: '0 24px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px'
      }}>
        <div style={{ height: '1px', background: '#e2e8f0', marginBottom: '4px' }} />

        {/* Lucro Líquido */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '130px 1fr',
          alignItems: 'center',
          background: '#f8fafc',
          padding: '11px 16px',
          borderRadius: '14px',
          border: '1.5px solid #e2e8f0'
        }}>
          <span style={{ fontSize: '15px', fontWeight: '800', color: '#0f172a' }}>
            Lucro Líquido
          </span>
          <span style={{
            fontSize: '18px',
            fontWeight: '900',
            textAlign: 'right',
            fontVariantNumeric: 'tabular-nums',
            color: '#0f172a'
          }}>
            R$ {calc.lucroLiquido.toFixed(2).replace('.', ',')}
          </span>
        </div>

        {/* Margem Líquida */}
        {(() => {
          const m = calc.margemLiquida;
          let marginBg = '#f1f5f9';
          let marginBorder = '#e2e8f0';

          const roundedMargin = Math.round(m * 10) / 10;

          if (roundedMargin < 10) {
            marginBg = '#fee2e2';
            marginBorder = '#fca5a5';
          } else if (roundedMargin < 15) {
            marginBg = '#fef3c7';
            marginBorder = '#fcd34d';
          } else {
            marginBg = '#dcfce7';
            marginBorder = '#86efac';
          }

          return (
            <div style={{
              display: 'grid',
              gridTemplateColumns: '130px 1fr',
              alignItems: 'center',
              background: marginBg,
              padding: '11px 16px',
              borderRadius: '14px',
              border: `1.5px solid ${marginBorder}`,
              transition: 'background-color 0.2s ease, border-color 0.2s ease'
            }}>
              <span style={{ fontSize: '15px', fontWeight: '800', color: '#0f172a' }}>
                Margem Líquida
              </span>
              <span style={{
                fontSize: '18px',
                fontWeight: '900',
                textAlign: 'right',
                fontVariantNumeric: 'tabular-nums',
                color: '#0f172a'
              }}>
                {calc.margemLiquida.toFixed(1).replace('.', ',')}%
              </span>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
