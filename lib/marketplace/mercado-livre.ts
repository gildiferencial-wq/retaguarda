/**
 * Integração com Mercado Livre
 * Documentação: https://developers.mercadolivre.com.br/
 */

import {
  MarketplaceIntegration,
  MarketplaceCredentials,
  MarketplaceOrder,
  MarketplaceProduct,
} from "./base"

export class MercadoLivreIntegration extends MarketplaceIntegration {
  constructor(credentials: MarketplaceCredentials) {
    super(credentials)
    this.baseUrl = "https://api.mercadolibre.com"
    this.sandboxUrl = "https://api.mercadolibre.com" // ML usa mesmo endpoint, com flag de teste
  }

  async authenticate(): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date }> {
    const response = await fetch("https://api.mercadolibre.com/oauth/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: this.credentials.clientId,
        client_secret: this.credentials.clientSecret,
        code: this.credentials.accessToken || "", // Código de autorização inicial
        redirect_uri: `${process.env.NEXT_PUBLIC_APP_URL}/api/marketplace/mercado-livre/callback`,
      }),
    })

    if (!response.ok) {
      throw new Error("Falha na autenticação com Mercado Livre")
    }

    const data = await response.json()
    
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: new Date(Date.now() + data.expires_in * 1000),
    }
  }

  async refreshAccessToken(): Promise<{ accessToken: string; expiresAt: Date }> {
    const response = await fetch("https://api.mercadolibre.com/oauth/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: this.credentials.clientId,
        client_secret: this.credentials.clientSecret,
        refresh_token: this.credentials.refreshToken || "",
      }),
    })

    if (!response.ok) {
      throw new Error("Falha ao renovar token do Mercado Livre")
    }

    const data = await response.json()

    return {
      accessToken: data.access_token,
      expiresAt: new Date(Date.now() + data.expires_in * 1000),
    }
  }

  async getOrders(params: {
    status?: string
    startDate?: Date
    endDate?: Date
    limit?: number
    offset?: number
  }): Promise<MarketplaceOrder[]> {
    const queryParams = new URLSearchParams()
    
    if (params.status) queryParams.append("order.status", params.status)
    if (params.startDate) queryParams.append("order.date_created.from", params.startDate.toISOString())
    if (params.endDate) queryParams.append("order.date_created.to", params.endDate.toISOString())
    if (params.limit) queryParams.append("limit", params.limit.toString())
    if (params.offset) queryParams.append("offset", params.offset.toString())

    const sellerId = this.credentials.sellerId
    const data = await this.makeRequest<any>(
      "GET",
      `/orders/search?seller=${sellerId}&${queryParams.toString()}`
    )

    return data.results.map((order: any) => this.mapOrder(order))
  }

  async updateShipping(orderId: string, trackingCode: string): Promise<boolean> {
    try {
      // Buscar informações do pedido
      const order = await this.makeRequest<any>("GET", `/orders/${orderId}`)
      const shipmentId = order.shipping?.id

      if (!shipmentId) {
        throw new Error("Pedido não possui envio associado")
      }

      // Atualizar código de rastreio
      await this.makeRequest("POST", `/shipments/${shipmentId}/tracking_number`, {
        tracking_number: trackingCode,
      })

      return true
    } catch (error) {
      console.error("Erro ao atualizar envio ML:", error)
      return false
    }
  }

  async getShippingLabel(orderId: string): Promise<string> {
    const order = await this.makeRequest<any>("GET", `/orders/${orderId}`)
    const shipmentId = order.shipping?.id

    if (!shipmentId) {
      throw new Error("Pedido não possui envio associado")
    }

    // Retorna URL da etiqueta em formato ZPL ou PDF
    return `https://api.mercadolibre.com/shipment_labels?shipment_ids=${shipmentId}&savePdf=Y`
  }

  async getProducts(params: {
    status?: string
    limit?: number
    offset?: number
  }): Promise<MarketplaceProduct[]> {
    const sellerId = this.credentials.sellerId
    const queryParams = new URLSearchParams()
    
    if (params.status) queryParams.append("status", params.status)
    if (params.limit) queryParams.append("limit", params.limit.toString())
    if (params.offset) queryParams.append("offset", params.offset.toString())

    const data = await this.makeRequest<any>(
      "GET",
      `/users/${sellerId}/items/search?${queryParams.toString()}`
    )

    // Buscar detalhes de cada item
    const products: MarketplaceProduct[] = []
    for (const itemId of data.results.slice(0, 50)) {
      const item = await this.makeRequest<any>("GET", `/items/${itemId}`)
      products.push(this.mapProduct(item))
    }

    return products
  }

  async publishProduct(product: MarketplaceProduct): Promise<string> {
    const mlProduct = {
      title: product.title,
      category_id: product.category || "MLB1051", // Categoria padrão
      price: product.price,
      currency_id: "BRL",
      available_quantity: product.stock,
      buying_mode: "buy_it_now",
      condition: "new",
      listing_type_id: "gold_special",
      description: { plain_text: product.description },
      pictures: product.images.map((url) => ({ source: url })),
      attributes: product.attributes
        ? Object.entries(product.attributes).map(([name, value]) => ({
            id: name,
            value_name: value,
          }))
        : [],
    }

    const response = await this.makeRequest<any>("POST", "/items", mlProduct)
    return response.id
  }

  async updatePrice(productId: string, price: number): Promise<boolean> {
    try {
      await this.makeRequest("PUT", `/items/${productId}`, { price })
      return true
    } catch (error) {
      console.error("Erro ao atualizar preço ML:", error)
      return false
    }
  }

  async updateStock(productId: string, stock: number): Promise<boolean> {
    try {
      await this.makeRequest("PUT", `/items/${productId}`, {
        available_quantity: stock,
      })
      return true
    } catch (error) {
      console.error("Erro ao atualizar estoque ML:", error)
      return false
    }
  }

  async pauseProduct(productId: string): Promise<boolean> {
    try {
      await this.makeRequest("PUT", `/items/${productId}`, {
        status: "paused",
      })
      return true
    } catch (error) {
      console.error("Erro ao pausar produto ML:", error)
      return false
    }
  }

  async activateProduct(productId: string): Promise<boolean> {
    try {
      await this.makeRequest("PUT", `/items/${productId}`, {
        status: "active",
      })
      return true
    } catch (error) {
      console.error("Erro ao ativar produto ML:", error)
      return false
    }
  }

  private mapOrder(mlOrder: any): MarketplaceOrder {
    const shipping = mlOrder.shipping || {}
    const buyer = mlOrder.buyer || {}

    return {
      id: mlOrder.id.toString(),
      orderNumber: mlOrder.id.toString(),
      status: mlOrder.status,
      createdAt: new Date(mlOrder.date_created),
      buyer: {
        name: `${buyer.first_name || ""} ${buyer.last_name || ""}`.trim(),
        email: buyer.email,
        phone: buyer.phone?.number,
        document: buyer.billing_info?.doc_number,
      },
      shippingAddress: {
        street: shipping.receiver_address?.street_name || "",
        number: shipping.receiver_address?.street_number || "",
        complement: shipping.receiver_address?.comment || "",
        neighborhood: shipping.receiver_address?.neighborhood?.name || "",
        city: shipping.receiver_address?.city?.name || "",
        state: shipping.receiver_address?.state?.name || "",
        zipCode: shipping.receiver_address?.zip_code || "",
        country: shipping.receiver_address?.country?.name || "Brasil",
      },
      items: (mlOrder.order_items || []).map((item: any) => ({
        sku: item.item?.seller_sku || item.item?.id,
        title: item.item?.title || "",
        quantity: item.quantity || 1,
        unitPrice: item.unit_price || 0,
        totalPrice: (item.unit_price || 0) * (item.quantity || 1),
      })),
      shipping: {
        type: shipping.shipping_option?.name || "Mercado Envios",
        cost: shipping.cost || 0,
        trackingCode: shipping.tracking_number,
        deadline: shipping.estimated_delivery_time?.date
          ? new Date(shipping.estimated_delivery_time.date)
          : undefined,
      },
      totals: {
        products: mlOrder.total_amount || 0,
        shipping: shipping.cost || 0,
        discount: 0,
        total: (mlOrder.total_amount || 0) + (shipping.cost || 0),
      },
    }
  }

  private mapProduct(mlItem: any): MarketplaceProduct {
    return {
      id: mlItem.id,
      sku: mlItem.seller_custom_field || mlItem.id,
      title: mlItem.title,
      description: mlItem.description?.plain_text || "",
      price: mlItem.price,
      stock: mlItem.available_quantity,
      images: (mlItem.pictures || []).map((p: any) => p.secure_url || p.url),
      category: mlItem.category_id,
      brand: mlItem.attributes?.find((a: any) => a.id === "BRAND")?.value_name,
      attributes: mlItem.attributes?.reduce((acc: any, attr: any) => {
        acc[attr.id] = attr.value_name
        return acc
      }, {}),
    }
  }
}
