// Marketplace Integration Hub
// Módulo central para gerenciar todas as integrações de marketplace

import { MercadoLivreIntegration } from './mercado-livre'
import { ShopeeIntegration } from './shopee'
import { TikTokIntegration } from './tiktok'
import { AmazonIntegration } from './amazon'
import { IFoodIntegration } from './ifood'
import type { MarketplaceCredentials, MarketplaceOrder, MarketplaceProduct } from './base'
import { MarketplaceIntegration } from './base'

export type MarketplaceType = 'mercado_livre' | 'shopee' | 'tiktok' | 'amazon' | 'ifood' | 'magalu' | 'americanas'

// Factory para criar instância do marketplace
export function createMarketplaceIntegration(
  tipo: MarketplaceType,
  credentials: MarketplaceCredentials
): MarketplaceIntegration {
  switch (tipo) {
    case 'mercado_livre':
      return new MercadoLivreIntegration(credentials)
    case 'shopee':
      return new ShopeeIntegration(credentials)
    case 'tiktok':
      return new TikTokIntegration(credentials)
    case 'amazon':
      return new AmazonIntegration(credentials)
    case 'ifood':
      return new IFoodIntegration(credentials)
    default:
      throw new Error(`Marketplace ${tipo} não suportado`)
  }
}

// Informações sobre cada marketplace
export const MARKETPLACES_INFO: Record<MarketplaceType, {
  nome: string
  descricao: string
  cor: string
  icone: string
  urlCadastro: string
  urlDocumentacao: string
  recursos: string[]
}> = {
  mercado_livre: {
    nome: 'Mercado Livre',
    descricao: 'Maior marketplace da América Latina',
    cor: '#FFE600',
    icone: 'M',
    urlCadastro: 'https://developers.mercadolivre.com.br/',
    urlDocumentacao: 'https://developers.mercadolivre.com.br/pt_br/api-docs-pt-br',
    recursos: ['Anúncios', 'Pedidos', 'Estoque', 'Perguntas', 'Envios', 'Mensagens']
  },
  shopee: {
    nome: 'Shopee',
    descricao: 'Plataforma líder no sudeste asiático e Brasil',
    cor: '#EE4D2D',
    icone: 'S',
    urlCadastro: 'https://open.shopee.com/',
    urlDocumentacao: 'https://open.shopee.com/documents',
    recursos: ['Produtos', 'Pedidos', 'Estoque', 'Chat', 'Logística', 'Promoções']
  },
  tiktok: {
    nome: 'TikTok Shop',
    descricao: 'Comércio integrado ao TikTok',
    cor: '#000000',
    icone: 'T',
    urlCadastro: 'https://seller.tiktokglobalshop.com/',
    urlDocumentacao: 'https://partner.tiktokshop.com/docv2/page/home',
    recursos: ['Produtos', 'Pedidos', 'Estoque', 'Lives', 'Vídeos', 'Afiliados']
  },
  amazon: {
    nome: 'Amazon',
    descricao: 'Maior e-commerce do mundo',
    cor: '#FF9900',
    icone: 'A',
    urlCadastro: 'https://sellercentral.amazon.com.br/',
    urlDocumentacao: 'https://developer-docs.amazon.com/sp-api/',
    recursos: ['Catálogo', 'Pedidos', 'FBA', 'Estoque', 'Relatórios', 'Feeds']
  },
  ifood: {
    nome: 'iFood',
    descricao: 'Maior plataforma de delivery do Brasil',
    cor: '#EA1D2C',
    icone: 'i',
    urlCadastro: 'https://partner.ifood.com.br/',
    urlDocumentacao: 'https://developer.ifood.com.br/',
    recursos: ['Cardápio', 'Pedidos', 'Status', 'Avaliações', 'Financeiro']
  },
  magalu: {
    nome: 'Magazine Luiza',
    descricao: 'Marketplace Magalu',
    cor: '#0086FF',
    icone: 'M',
    urlCadastro: 'https://marketplace.magalu.com/',
    urlDocumentacao: 'https://dev.magalu.com/',
    recursos: ['Produtos', 'Pedidos', 'Estoque', 'Envios']
  },
  americanas: {
    nome: 'Americanas',
    descricao: 'Marketplace B2W (Americanas, Submarino, Shoptime)',
    cor: '#E60014',
    icone: 'A',
    urlCadastro: 'https://marketplace.b2w.io/',
    urlDocumentacao: 'https://api.b2w.io/docs',
    recursos: ['Produtos', 'Pedidos', 'Estoque', 'Envios', 'SAC']
  }
}

// Status possíveis dos pedidos
export const STATUS_PEDIDO = {
  PENDENTE: 'pendente',
  PAGO: 'pago',
  SEPARACAO: 'separacao',
  ENVIADO: 'enviado',
  ENTREGUE: 'entregue',
  CANCELADO: 'cancelado',
  DEVOLVIDO: 'devolvido'
} as const

// Mapeamento de status por marketplace
export const MAPEAMENTO_STATUS: Record<MarketplaceType, Record<string, string>> = {
  mercado_livre: {
    'pending': STATUS_PEDIDO.PENDENTE,
    'paid': STATUS_PEDIDO.PAGO,
    'handling': STATUS_PEDIDO.SEPARACAO,
    'shipped': STATUS_PEDIDO.ENVIADO,
    'delivered': STATUS_PEDIDO.ENTREGUE,
    'cancelled': STATUS_PEDIDO.CANCELADO
  },
  shopee: {
    'UNPAID': STATUS_PEDIDO.PENDENTE,
    'READY_TO_SHIP': STATUS_PEDIDO.PAGO,
    'PROCESSED': STATUS_PEDIDO.SEPARACAO,
    'SHIPPED': STATUS_PEDIDO.ENVIADO,
    'COMPLETED': STATUS_PEDIDO.ENTREGUE,
    'CANCELLED': STATUS_PEDIDO.CANCELADO
  },
  tiktok: {
    'AWAITING_PAYMENT': STATUS_PEDIDO.PENDENTE,
    'AWAITING_SHIPMENT': STATUS_PEDIDO.PAGO,
    'AWAITING_COLLECTION': STATUS_PEDIDO.SEPARACAO,
    'IN_TRANSIT': STATUS_PEDIDO.ENVIADO,
    'DELIVERED': STATUS_PEDIDO.ENTREGUE,
    'CANCELLED': STATUS_PEDIDO.CANCELADO
  },
  amazon: {
    'Pending': STATUS_PEDIDO.PENDENTE,
    'Unshipped': STATUS_PEDIDO.PAGO,
    'PartiallyShipped': STATUS_PEDIDO.SEPARACAO,
    'Shipped': STATUS_PEDIDO.ENVIADO,
    'Delivered': STATUS_PEDIDO.ENTREGUE,
    'Canceled': STATUS_PEDIDO.CANCELADO
  },
  ifood: {
    'PLC': STATUS_PEDIDO.PENDENTE,
    'CFM': STATUS_PEDIDO.PAGO,
    'RTP': STATUS_PEDIDO.SEPARACAO,
    'DSP': STATUS_PEDIDO.ENVIADO,
    'CON': STATUS_PEDIDO.ENTREGUE,
    'CAN': STATUS_PEDIDO.CANCELADO
  },
  magalu: {
    'new': STATUS_PEDIDO.PENDENTE,
    'approved': STATUS_PEDIDO.PAGO,
    'shipped': STATUS_PEDIDO.ENVIADO,
    'delivered': STATUS_PEDIDO.ENTREGUE,
    'canceled': STATUS_PEDIDO.CANCELADO
  },
  americanas: {
    'NEW': STATUS_PEDIDO.PENDENTE,
    'APPROVED': STATUS_PEDIDO.PAGO,
    'SHIPPED': STATUS_PEDIDO.ENVIADO,
    'DELIVERED': STATUS_PEDIDO.ENTREGUE,
    'CANCELLED': STATUS_PEDIDO.CANCELADO
  }
}

// Exportar tipos e classes
export type { MarketplaceCredentials, MarketplaceOrder, MarketplaceProduct }
export { MarketplaceIntegration }
export { MercadoLivreIntegration } from './mercado-livre'
export { ShopeeIntegration } from './shopee'
export { TikTokIntegration } from './tiktok'
export { AmazonIntegration } from './amazon'
export { IFoodIntegration } from './ifood'
