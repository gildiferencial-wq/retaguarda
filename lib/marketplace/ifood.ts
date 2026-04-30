/**
 * Integração com iFood (Merchant API)
 * Documentação: https://developer.ifood.com.br/
 */

import {
  MarketplaceIntegration,
  MarketplaceCredentials,
  MarketplaceOrder,
  MarketplaceProduct,
} from "./base"

export class IFoodIntegration extends MarketplaceIntegration {
  private merchantId: string

  constructor(credentials: MarketplaceCredentials) {
    super(credentials)
    this.baseUrl = "https://merchant-api.ifood.com.br"
    this.sandboxUrl = "https://merchant-api.ifood.com.br" // iFood não tem sandbox separado
    this.merchantId = credentials.sellerId || ""
  }

  async authenticate(): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date }> {
    const response = await fetch(`${this.apiUrl}/authentication/v1.0/oauth/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grantType: "client_credentials",
        clientId: this.credentials.clientId,
        clientSecret: this.credentials.clientSecret,
      }),
    })

    if (!response.ok) {
      throw new Error("Falha na autenticação com iFood")
    }

    const data = await response.json()

    return {
      accessToken: data.accessToken,
      refreshToken: "", // iFood usa client_credentials, sem refresh token
      expiresAt: new Date(Date.now() + data.expiresIn * 1000),
    }
  }

  async refreshAccessToken(): Promise<{ accessToken: string; expiresAt: Date }> {
    // iFood usa client_credentials, então re-autenticamos
    const auth = await this.authenticate()
    return {
      accessToken: auth.accessToken,
      expiresAt: auth.expiresAt,
    }
  }

  async getOrders(params: {
    status?: string
    startDate?: Date
    endDate?: Date
    limit?: number
    offset?: number
  }): Promise<MarketplaceOrder[]> {
    // Buscar eventos de pedido (iFood usa polling)
    const eventsResponse = await this.makeRequest<any[]>(
      "GET",
      `/order/v1.0/events:polling`
    )

    const orders: MarketplaceOrder[] = []

    for (const event of eventsResponse || []) {
      if (event.code === "PLC" || event.code === "CFM") {
        // PLC = Placed, CFM = Confirmed
        const orderDetail = await this.makeRequest<any>(
          "GET",
          `/order/v1.0/orders/${event.orderId}`
        )

        orders.push(this.mapOrder(orderDetail))

        // Acknowledge o evento
        await this.makeRequest(
          "POST",
          `/order/v1.0/events/acknowledgment`,
          [{ id: event.id }]
        )
      }
    }

    return orders
  }

  async updateShipping(orderId: string, trackingCode: string): Promise<boolean> {
    try {
      // iFood não usa código de rastreio tradicional
      // Marca como "em trânsito" ou "entregue"
      await this.makeRequest("POST", `/order/v1.0/orders/${orderId}/dispatch`, {})
      return true
    } catch (error) {
      console.error("Erro ao atualizar envio iFood:", error)
      return false
    }
  }

  async getShippingLabel(orderId: string): Promise<string> {
    // iFood não gera etiquetas de envio (delivery próprio)
    return ""
  }

  async getProducts(params: {
    status?: string
    limit?: number
    offset?: number
  }): Promise<MarketplaceProduct[]> {
    // Buscar catálogo do merchant
    const data = await this.makeRequest<any>(
      "GET",
      `/catalog/v2.0/merchants/${this.merchantId}/products`
    )

    return (data.elements || []).map((product: any) => this.mapProduct(product))
  }

  async publishProduct(product: MarketplaceProduct): Promise<string> {
    const ifoodProduct = {
      name: product.title,
      description: product.description,
      externalCode: product.sku,
      image: product.images[0] || "",
      selling_option: {
        minimum: 1,
        incremental: 1,
        availableUnits: ["UN"],
      },
      optionGroups: [],
      price: {
        value: product.price,
        originalValue: product.price,
      },
    }

    const data = await this.makeRequest<any>(
      "POST",
      `/catalog/v2.0/merchants/${this.merchantId}/products`,
      ifoodProduct
    )

    return data.id || ""
  }

  async updatePrice(productId: string, price: number): Promise<boolean> {
    try {
      await this.makeRequest(
        "PATCH",
        `/catalog/v2.0/merchants/${this.merchantId}/products/${productId}`,
        {
          price: {
            value: price,
            originalValue: price,
          },
        }
      )
      return true
    } catch (error) {
      console.error("Erro ao atualizar preço iFood:", error)
      return false
    }
  }

  async updateStock(productId: string, stock: number): Promise<boolean> {
    try {
      // iFood usa status de disponibilidade
      const status = stock > 0 ? "AVAILABLE" : "UNAVAILABLE"
      
      await this.makeRequest(
        "PATCH",
        `/catalog/v2.0/merchants/${this.merchantId}/products/${productId}`,
        { status }
      )
      return true
    } catch (error) {
      console.error("Erro ao atualizar estoque iFood:", error)
      return false
    }
  }

  async pauseProduct(productId: string): Promise<boolean> {
    try {
      await this.makeRequest(
        "PATCH",
        `/catalog/v2.0/merchants/${this.merchantId}/products/${productId}`,
        { status: "UNAVAILABLE" }
      )
      return true
    } catch (error) {
      console.error("Erro ao pausar produto iFood:", error)
      return false
    }
  }

  async activateProduct(productId: string): Promise<boolean> {
    try {
      await this.makeRequest(
        "PATCH",
        `/catalog/v2.0/merchants/${this.merchantId}/products/${productId}`,
        { status: "AVAILABLE" }
      )
      return true
    } catch (error) {
      console.error("Erro ao ativar produto iFood:", error)
      return false
    }
  }

  /**
   * Métodos específicos do iFood
   */

  async confirmOrder(orderId: string): Promise<boolean> {
    try {
      await this.makeRequest("POST", `/order/v1.0/orders/${orderId}/confirm`, {})
      return true
    } catch (error) {
      console.error("Erro ao confirmar pedido iFood:", error)
      return false
    }
  }

  async startPreparation(orderId: string): Promise<boolean> {
    try {
      await this.makeRequest("POST", `/order/v1.0/orders/${orderId}/startPreparation`, {})
      return true
    } catch (error) {
      console.error("Erro ao iniciar preparo iFood:", error)
      return false
    }
  }

  async readyToPickup(orderId: string): Promise<boolean> {
    try {
      await this.makeRequest("POST", `/order/v1.0/orders/${orderId}/readyToPickup`, {})
      return true
    } catch (error) {
      console.error("Erro ao marcar pronto iFood:", error)
      return false
    }
  }

  async cancelOrder(orderId: string, reason: string): Promise<boolean> {
    try {
      await this.makeRequest("POST", `/order/v1.0/orders/${orderId}/requestCancellation`, {
        cancellationCode: "501", // Problemas internos do restaurante
        reason,
      })
      return true
    } catch (error) {
      console.error("Erro ao cancelar pedido iFood:", error)
      return false
    }
  }

  async getMerchantStatus(): Promise<{
    available: boolean
    state: string
  }> {
    const data = await this.makeRequest<any>(
      "GET",
      `/merchant/v1.0/merchants/${this.merchantId}/status`
    )
    
    return {
      available: data.available,
      state: data.state,
    }
  }

  async setMerchantStatus(available: boolean): Promise<boolean> {
    try {
      await this.makeRequest(
        "PATCH",
        `/merchant/v1.0/merchants/${this.merchantId}/status`,
        { available }
      )
      return true
    } catch (error) {
      console.error("Erro ao alterar status do merchant iFood:", error)
      return false
    }
  }

  private mapOrder(ifoodOrder: any): MarketplaceOrder {
    const delivery = ifoodOrder.delivery || {}
    const customer = ifoodOrder.customer || {}
    const address = delivery.deliveryAddress || {}

    return {
      id: ifoodOrder.id,
      orderNumber: ifoodOrder.displayId || ifoodOrder.id,
      status: this.mapStatus(ifoodOrder.orderStatus),
      createdAt: new Date(ifoodOrder.createdAt),
      buyer: {
        name: customer.name || "",
        phone: customer.phone?.number ? `${customer.phone.localizer}${customer.phone.number}` : undefined,
        document: customer.documentNumber,
      },
      shippingAddress: {
        street: address.streetName || "",
        number: address.streetNumber || "",
        complement: address.complement || "",
        neighborhood: address.neighborhood || "",
        city: address.city || "",
        state: address.state || "",
        zipCode: address.postalCode || "",
        country: "Brasil",
      },
      items: (ifoodOrder.items || []).map((item: any) => ({
        sku: item.externalCode || item.id,
        title: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.totalPrice,
      })),
      shipping: {
        type: delivery.mode || "iFood Entrega",
        cost: ifoodOrder.total?.deliveryFee || 0,
        deadline: delivery.deliveryDateTime ? new Date(delivery.deliveryDateTime) : undefined,
      },
      totals: {
        products: ifoodOrder.total?.subTotal || 0,
        shipping: ifoodOrder.total?.deliveryFee || 0,
        discount: ifoodOrder.total?.benefits || 0,
        total: ifoodOrder.total?.orderAmount || 0,
      },
    }
  }

  private mapStatus(ifoodStatus: string): string {
    const statusMap: Record<string, string> = {
      PLC: "NOVO",
      CFM: "CONFIRMADO",
      DSP: "ENVIADO",
      CMP: "ENTREGUE",
      CAN: "CANCELADO",
    }
    return statusMap[ifoodStatus] || ifoodStatus
  }

  private mapProduct(ifoodProduct: any): MarketplaceProduct {
    return {
      id: ifoodProduct.id,
      sku: ifoodProduct.externalCode || ifoodProduct.id,
      title: ifoodProduct.name,
      description: ifoodProduct.description || "",
      price: ifoodProduct.price?.value || 0,
      stock: ifoodProduct.status === "AVAILABLE" ? 999 : 0,
      images: ifoodProduct.image ? [ifoodProduct.image] : [],
      category: ifoodProduct.categoryId,
    }
  }
}
