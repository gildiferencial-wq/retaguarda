/**
 * Módulo Base de Integração com Marketplaces
 * Define interfaces e classes abstratas para integração
 */

export interface MarketplaceCredentials {
  clientId: string
  clientSecret: string
  sellerId?: string
  accessToken?: string
  refreshToken?: string
  tokenExpiresAt?: Date
  sandbox?: boolean
}

export interface MarketplaceProduct {
  id: string
  sku: string
  title: string
  description: string
  price: number
  stock: number
  images: string[]
  category?: string
  brand?: string
  attributes?: Record<string, string>
}

export interface MarketplaceOrder {
  id: string
  orderNumber: string
  status: string
  createdAt: Date
  buyer: {
    name: string
    email?: string
    phone?: string
    document?: string
  }
  shippingAddress: {
    street: string
    number: string
    complement?: string
    neighborhood: string
    city: string
    state: string
    zipCode: string
    country: string
  }
  items: {
    sku: string
    title: string
    quantity: number
    unitPrice: number
    totalPrice: number
  }[]
  shipping: {
    type: string
    cost: number
    trackingCode?: string
    labelUrl?: string
    deadline?: Date
  }
  totals: {
    products: number
    shipping: number
    discount: number
    total: number
  }
}

export interface SyncResult {
  success: boolean
  processed: number
  errors: number
  details?: string[]
  errorMessages?: string[]
}

export abstract class MarketplaceIntegration {
  protected credentials: MarketplaceCredentials
  protected baseUrl: string
  protected sandboxUrl: string

  constructor(credentials: MarketplaceCredentials) {
    this.credentials = credentials
    this.baseUrl = ""
    this.sandboxUrl = ""
  }

  protected get apiUrl(): string {
    return this.credentials.sandbox ? this.sandboxUrl : this.baseUrl
  }

  /**
   * Autentica com o marketplace e obtém tokens
   */
  abstract authenticate(): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date }>

  /**
   * Renova o token de acesso usando o refresh token
   */
  abstract refreshAccessToken(): Promise<{ accessToken: string; expiresAt: Date }>

  /**
   * Busca pedidos do marketplace
   */
  abstract getOrders(params: { 
    status?: string
    startDate?: Date
    endDate?: Date
    limit?: number
    offset?: number
  }): Promise<MarketplaceOrder[]>

  /**
   * Atualiza status de envio de um pedido
   */
  abstract updateShipping(orderId: string, trackingCode: string): Promise<boolean>

  /**
   * Obtém etiqueta de envio
   */
  abstract getShippingLabel(orderId: string): Promise<string>

  /**
   * Lista produtos publicados
   */
  abstract getProducts(params: {
    status?: string
    limit?: number
    offset?: number
  }): Promise<MarketplaceProduct[]>

  /**
   * Publica um produto
   */
  abstract publishProduct(product: MarketplaceProduct): Promise<string>

  /**
   * Atualiza preço de um produto
   */
  abstract updatePrice(productId: string, price: number): Promise<boolean>

  /**
   * Atualiza estoque de um produto
   */
  abstract updateStock(productId: string, stock: number): Promise<boolean>

  /**
   * Desativa/pausa um produto
   */
  abstract pauseProduct(productId: string): Promise<boolean>

  /**
   * Reativa um produto
   */
  abstract activateProduct(productId: string): Promise<boolean>

  /**
   * Verifica se o token está válido
   */
  protected isTokenValid(): boolean {
    if (!this.credentials.accessToken || !this.credentials.tokenExpiresAt) {
      return false
    }
    // Considera inválido se expira em menos de 5 minutos
    return new Date(this.credentials.tokenExpiresAt).getTime() > Date.now() + 5 * 60 * 1000
  }

  /**
   * Faz requisição HTTP autenticada
   */
  protected async makeRequest<T>(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    endpoint: string,
    data?: any,
    headers?: Record<string, string>
  ): Promise<T> {
    if (!this.isTokenValid()) {
      const newToken = await this.refreshAccessToken()
      this.credentials.accessToken = newToken.accessToken
      this.credentials.tokenExpiresAt = newToken.expiresAt
    }

    const url = `${this.apiUrl}${endpoint}`
    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.credentials.accessToken}`,
        ...headers,
      },
      body: data ? JSON.stringify(data) : undefined,
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`API Error: ${response.status} - ${errorText}`)
    }

    return response.json()
  }
}

/**
 * Factory para criar integrações de marketplace
 */
export class MarketplaceFactory {
  static async create(
    marketplace: string,
    credentials: MarketplaceCredentials
  ): Promise<MarketplaceIntegration> {
    switch (marketplace) {
      case "MERCADO_LIVRE":
        const { MercadoLivreIntegration } = await import("./mercado-livre")
        return new MercadoLivreIntegration(credentials)
      case "SHOPEE":
        const { ShopeeIntegration } = await import("./shopee")
        return new ShopeeIntegration(credentials)
      case "TIKTOK":
        const { TikTokIntegration } = await import("./tiktok")
        return new TikTokIntegration(credentials)
      case "AMAZON":
        const { AmazonIntegration } = await import("./amazon")
        return new AmazonIntegration(credentials)
      case "IFOOD":
        const { IFoodIntegration } = await import("./ifood")
        return new IFoodIntegration(credentials)
      default:
        throw new Error(`Marketplace não suportado: ${marketplace}`)
    }
  }
}
