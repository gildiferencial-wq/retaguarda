/**
 * Integração com TikTok Shop
 * Documentação: https://partner.tiktokshop.com/doc
 */

import crypto from "crypto"
import {
  MarketplaceIntegration,
  MarketplaceCredentials,
  MarketplaceOrder,
  MarketplaceProduct,
} from "./base"

export class TikTokIntegration extends MarketplaceIntegration {
  private appKey: string
  private appSecret: string

  constructor(credentials: MarketplaceCredentials) {
    super(credentials)
    this.baseUrl = "https://open-api.tiktokglobalshop.com"
    this.sandboxUrl = "https://open-api-sandbox.tiktokglobalshop.com"
    this.appKey = credentials.clientId
    this.appSecret = credentials.clientSecret
  }

  private generateSignature(path: string, params: Record<string, string>, timestamp: number): string {
    const sortedParams = Object.keys(params)
      .sort()
      .map((key) => `${key}${params[key]}`)
      .join("")

    const baseString = `${this.appSecret}${path}${sortedParams}${timestamp}${this.appSecret}`
    
    return crypto
      .createHmac("sha256", this.appSecret)
      .update(baseString)
      .digest("hex")
  }

  async authenticate(): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date }> {
    const timestamp = Math.floor(Date.now() / 1000)
    const path = "/api/v2/token/get"
    
    const params = {
      app_key: this.appKey,
      auth_code: this.credentials.accessToken || "",
      grant_type: "authorized_code",
    }

    const sign = this.generateSignature(path, params, timestamp)

    const queryParams = new URLSearchParams({
      ...params,
      timestamp: timestamp.toString(),
      sign,
    })

    const response = await fetch(`${this.apiUrl}${path}?${queryParams.toString()}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      throw new Error("Falha na autenticação com TikTok Shop")
    }

    const data = await response.json()

    if (data.code !== 0) {
      throw new Error(data.message || "Erro de autenticação TikTok")
    }

    return {
      accessToken: data.data.access_token,
      refreshToken: data.data.refresh_token,
      expiresAt: new Date(data.data.access_token_expire_in * 1000),
    }
  }

  async refreshAccessToken(): Promise<{ accessToken: string; expiresAt: Date }> {
    const timestamp = Math.floor(Date.now() / 1000)
    const path = "/api/v2/token/refresh"
    
    const params = {
      app_key: this.appKey,
      refresh_token: this.credentials.refreshToken || "",
      grant_type: "refresh_token",
    }

    const sign = this.generateSignature(path, params, timestamp)

    const queryParams = new URLSearchParams({
      ...params,
      timestamp: timestamp.toString(),
      sign,
    })

    const response = await fetch(`${this.apiUrl}${path}?${queryParams.toString()}`, {
      method: "GET",
    })

    if (!response.ok) {
      throw new Error("Falha ao renovar token TikTok")
    }

    const data = await response.json()

    return {
      accessToken: data.data.access_token,
      expiresAt: new Date(data.data.access_token_expire_in * 1000),
    }
  }

  protected async makeTikTokRequest<T>(
    method: "GET" | "POST",
    path: string,
    queryParams?: Record<string, string>,
    body?: any
  ): Promise<T> {
    if (!this.isTokenValid()) {
      const newToken = await this.refreshAccessToken()
      this.credentials.accessToken = newToken.accessToken
      this.credentials.tokenExpiresAt = newToken.expiresAt
    }

    const timestamp = Math.floor(Date.now() / 1000)
    const shopId = this.credentials.sellerId || ""
    
    const params = {
      app_key: this.appKey,
      access_token: this.credentials.accessToken || "",
      shop_id: shopId,
      ...queryParams,
    }

    const sign = this.generateSignature(path, params, timestamp)

    const finalParams = new URLSearchParams({
      ...params,
      timestamp: timestamp.toString(),
      sign,
    })

    const url = `${this.apiUrl}${path}?${finalParams.toString()}`

    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    })

    if (!response.ok) {
      throw new Error(`TikTok API Error: ${response.status}`)
    }

    const data = await response.json()

    if (data.code !== 0) {
      throw new Error(data.message || "Erro na API TikTok")
    }

    return data.data as T
  }

  async getOrders(params: {
    status?: string
    startDate?: Date
    endDate?: Date
    limit?: number
    offset?: number
  }): Promise<MarketplaceOrder[]> {
    const data = await this.makeTikTokRequest<any>("POST", "/api/orders/search", undefined, {
      order_status: params.status ? [params.status] : undefined,
      create_time_ge: params.startDate ? Math.floor(params.startDate.getTime() / 1000) : undefined,
      create_time_lt: params.endDate ? Math.floor(params.endDate.getTime() / 1000) : undefined,
      page_size: params.limit || 50,
      cursor: params.offset?.toString() || "",
    })

    return (data.orders || []).map((order: any) => this.mapOrder(order))
  }

  async updateShipping(orderId: string, trackingCode: string): Promise<boolean> {
    try {
      await this.makeTikTokRequest("POST", "/api/fulfillment/ship", undefined, {
        order_id: orderId,
        tracking_number: trackingCode,
      })
      return true
    } catch (error) {
      console.error("Erro ao atualizar envio TikTok:", error)
      return false
    }
  }

  async getShippingLabel(orderId: string): Promise<string> {
    const data = await this.makeTikTokRequest<any>("GET", "/api/fulfillment/shipping_document", {
      order_id: orderId,
    })
    return data.doc_url || ""
  }

  async getProducts(params: {
    status?: string
    limit?: number
    offset?: number
  }): Promise<MarketplaceProduct[]> {
    const data = await this.makeTikTokRequest<any>("POST", "/api/products/search", undefined, {
      page_size: params.limit || 50,
      page_number: Math.floor((params.offset || 0) / (params.limit || 50)) + 1,
    })

    return (data.products || []).map((product: any) => this.mapProduct(product))
  }

  async publishProduct(product: MarketplaceProduct): Promise<string> {
    const tiktokProduct = {
      product_name: product.title,
      description: product.description,
      category_id: product.category || "",
      brand_id: "",
      images: product.images.map((url) => ({ url })),
      skus: [
        {
          outer_sku_id: product.sku,
          sales_attributes: [],
          stock_infos: [
            {
              available_stock: product.stock,
            },
          ],
          price: {
            amount: Math.round(product.price * 100).toString(),
            currency: "BRL",
          },
        },
      ],
    }

    const data = await this.makeTikTokRequest<any>("POST", "/api/products", undefined, tiktokProduct)
    return data.product_id || ""
  }

  async updatePrice(productId: string, price: number): Promise<boolean> {
    try {
      await this.makeTikTokRequest("POST", "/api/products/prices", undefined, {
        product_id: productId,
        skus: [
          {
            price: {
              amount: Math.round(price * 100).toString(),
              currency: "BRL",
            },
          },
        ],
      })
      return true
    } catch (error) {
      console.error("Erro ao atualizar preço TikTok:", error)
      return false
    }
  }

  async updateStock(productId: string, stock: number): Promise<boolean> {
    try {
      await this.makeTikTokRequest("POST", "/api/products/stocks", undefined, {
        product_id: productId,
        skus: [
          {
            stock_infos: [{ available_stock: stock }],
          },
        ],
      })
      return true
    } catch (error) {
      console.error("Erro ao atualizar estoque TikTok:", error)
      return false
    }
  }

  async pauseProduct(productId: string): Promise<boolean> {
    try {
      await this.makeTikTokRequest("POST", "/api/products/deactivate", undefined, {
        product_ids: [productId],
      })
      return true
    } catch (error) {
      console.error("Erro ao pausar produto TikTok:", error)
      return false
    }
  }

  async activateProduct(productId: string): Promise<boolean> {
    try {
      await this.makeTikTokRequest("POST", "/api/products/activate", undefined, {
        product_ids: [productId],
      })
      return true
    } catch (error) {
      console.error("Erro ao ativar produto TikTok:", error)
      return false
    }
  }

  private mapOrder(tiktokOrder: any): MarketplaceOrder {
    const address = tiktokOrder.recipient_address || {}

    return {
      id: tiktokOrder.order_id,
      orderNumber: tiktokOrder.order_id,
      status: tiktokOrder.order_status,
      createdAt: new Date(tiktokOrder.create_time * 1000),
      buyer: {
        name: address.name || tiktokOrder.buyer_message?.buyer_id,
        phone: address.phone_number,
      },
      shippingAddress: {
        street: address.address_detail || "",
        number: "",
        complement: "",
        neighborhood: address.district_info?.[0]?.district_name || "",
        city: address.city || "",
        state: address.state || "",
        zipCode: address.postal_code || "",
        country: address.region_code || "BR",
      },
      items: (tiktokOrder.item_list || []).map((item: any) => ({
        sku: item.seller_sku || item.sku_id,
        title: item.product_name,
        quantity: item.quantity,
        unitPrice: parseFloat(item.sku_original_price || "0") / 100,
        totalPrice: (parseFloat(item.sku_original_price || "0") / 100) * item.quantity,
      })),
      shipping: {
        type: tiktokOrder.shipping_provider || "TikTok Envios",
        cost: parseFloat(tiktokOrder.shipping_fee || "0") / 100,
        trackingCode: tiktokOrder.tracking_number,
        deadline: tiktokOrder.delivery_sla ? new Date(tiktokOrder.delivery_sla * 1000) : undefined,
      },
      totals: {
        products: parseFloat(tiktokOrder.payment?.product_total_price || "0") / 100,
        shipping: parseFloat(tiktokOrder.payment?.shipping_fee || "0") / 100,
        discount: parseFloat(tiktokOrder.payment?.discount_total || "0") / 100,
        total: parseFloat(tiktokOrder.payment?.total_amount || "0") / 100,
      },
    }
  }

  private mapProduct(tiktokProduct: any): MarketplaceProduct {
    const sku = tiktokProduct.skus?.[0]

    return {
      id: tiktokProduct.product_id,
      sku: sku?.outer_sku_id || tiktokProduct.product_id,
      title: tiktokProduct.product_name,
      description: tiktokProduct.description || "",
      price: parseFloat(sku?.price?.amount || "0") / 100,
      stock: sku?.stock_infos?.[0]?.available_stock || 0,
      images: (tiktokProduct.images || []).map((img: any) => img.url),
      category: tiktokProduct.category_id,
      brand: tiktokProduct.brand?.name,
    }
  }
}
