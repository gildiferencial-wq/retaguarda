/**
 * Integração com Shopee
 * Documentação: https://open.shopee.com/
 */

import crypto from "crypto"
import {
  MarketplaceIntegration,
  MarketplaceCredentials,
  MarketplaceOrder,
  MarketplaceProduct,
} from "./base"

export class ShopeeIntegration extends MarketplaceIntegration {
  private partnerId: string
  private partnerKey: string

  constructor(credentials: MarketplaceCredentials) {
    super(credentials)
    this.baseUrl = "https://partner.shopeemobile.com/api/v2"
    this.sandboxUrl = "https://partner.test-stable.shopeemobile.com/api/v2"
    this.partnerId = credentials.clientId
    this.partnerKey = credentials.clientSecret
  }

  private generateSignature(path: string, timestamp: number, accessToken?: string, shopId?: string): string {
    let baseString = `${this.partnerId}${path}${timestamp}`
    if (accessToken) baseString += accessToken
    if (shopId) baseString += shopId
    
    return crypto
      .createHmac("sha256", this.partnerKey)
      .update(baseString)
      .digest("hex")
  }

  async authenticate(): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date }> {
    const timestamp = Math.floor(Date.now() / 1000)
    const path = "/auth/token/get"
    const sign = this.generateSignature(path, timestamp)

    const response = await fetch(`${this.apiUrl}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        code: this.credentials.accessToken, // Authorization code
        shop_id: parseInt(this.credentials.sellerId || "0"),
        partner_id: parseInt(this.partnerId),
        timestamp,
        sign,
      }),
    })

    if (!response.ok) {
      throw new Error("Falha na autenticação com Shopee")
    }

    const data = await response.json()

    if (data.error) {
      throw new Error(data.message || "Erro de autenticação Shopee")
    }

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: new Date(Date.now() + data.expire_in * 1000),
    }
  }

  async refreshAccessToken(): Promise<{ accessToken: string; expiresAt: Date }> {
    const timestamp = Math.floor(Date.now() / 1000)
    const path = "/auth/access_token/get"
    const sign = this.generateSignature(path, timestamp)

    const response = await fetch(`${this.apiUrl}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        refresh_token: this.credentials.refreshToken,
        shop_id: parseInt(this.credentials.sellerId || "0"),
        partner_id: parseInt(this.partnerId),
        timestamp,
        sign,
      }),
    })

    if (!response.ok) {
      throw new Error("Falha ao renovar token Shopee")
    }

    const data = await response.json()

    return {
      accessToken: data.access_token,
      expiresAt: new Date(Date.now() + data.expire_in * 1000),
    }
  }

  protected async makeShopeeRequest<T>(
    method: "GET" | "POST",
    path: string,
    params?: Record<string, any>,
    body?: any
  ): Promise<T> {
    if (!this.isTokenValid()) {
      const newToken = await this.refreshAccessToken()
      this.credentials.accessToken = newToken.accessToken
      this.credentials.tokenExpiresAt = newToken.expiresAt
    }

    const timestamp = Math.floor(Date.now() / 1000)
    const shopId = this.credentials.sellerId || ""
    const sign = this.generateSignature(path, timestamp, this.credentials.accessToken, shopId)

    const queryParams = new URLSearchParams({
      partner_id: this.partnerId,
      timestamp: timestamp.toString(),
      access_token: this.credentials.accessToken || "",
      shop_id: shopId,
      sign,
      ...params,
    })

    const url = `${this.apiUrl}${path}?${queryParams.toString()}`

    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    })

    if (!response.ok) {
      throw new Error(`Shopee API Error: ${response.status}`)
    }

    const data = await response.json()

    if (data.error) {
      throw new Error(data.message || "Erro na API Shopee")
    }

    return data.response as T
  }

  async getOrders(params: {
    status?: string
    startDate?: Date
    endDate?: Date
    limit?: number
    offset?: number
  }): Promise<MarketplaceOrder[]> {
    const orderStatus = params.status || "READY_TO_SHIP"
    
    const data = await this.makeShopeeRequest<any>("GET", "/order/get_order_list", {
      time_range_field: "create_time",
      time_from: Math.floor((params.startDate?.getTime() || Date.now() - 7 * 24 * 60 * 60 * 1000) / 1000),
      time_to: Math.floor((params.endDate?.getTime() || Date.now()) / 1000),
      page_size: params.limit || 50,
      cursor: params.offset?.toString() || "",
      order_status: orderStatus,
      response_optional_fields: "buyer_user_id,buyer_username,estimated_shipping_fee,recipient_address,actual_shipping_fee,goods_to_declare,note,note_update_time,item_list,pay_time,dropshipper,credit_card_number,dropshipper_phone,split_up,buyer_cancel_reason,cancel_by,cancel_reason,actual_shipping_fee_confirmed,buyer_cpf_id,fulfillment_flag,pickup_done_time,package_list,shipping_carrier,payment_method,total_amount,buyer_username,invoice_data,checkout_shipping_carrier,reverse_shipping_fee,order_chargeable_weight_gram,edt_from,edt_to,prescription_images,prescription_check_status",
    })

    // Buscar detalhes de cada pedido
    const orders: MarketplaceOrder[] = []
    for (const orderSn of data.order_list || []) {
      const orderDetail = await this.makeShopeeRequest<any>("GET", "/order/get_order_detail", {
        order_sn_list: orderSn.order_sn,
        response_optional_fields: "buyer_user_id,buyer_username,estimated_shipping_fee,recipient_address,actual_shipping_fee,goods_to_declare,note,note_update_time,item_list,pay_time,dropshipper,dropshipper_phone,split_up,buyer_cancel_reason,cancel_by,cancel_reason,actual_shipping_fee_confirmed,buyer_cpf_id,fulfillment_flag,pickup_done_time,package_list,shipping_carrier,payment_method,total_amount,invoice_data,checkout_shipping_carrier,reverse_shipping_fee,order_chargeable_weight_gram,edt_from,edt_to",
      })

      if (orderDetail.order_list?.[0]) {
        orders.push(this.mapOrder(orderDetail.order_list[0]))
      }
    }

    return orders
  }

  async updateShipping(orderId: string, trackingCode: string): Promise<boolean> {
    try {
      await this.makeShopeeRequest("POST", "/logistics/ship_order", undefined, {
        order_sn: orderId,
        package_number: "",
        tracking_number: trackingCode,
      })
      return true
    } catch (error) {
      console.error("Erro ao atualizar envio Shopee:", error)
      return false
    }
  }

  async getShippingLabel(orderId: string): Promise<string> {
    const data = await this.makeShopeeRequest<any>("GET", "/logistics/get_shipping_document_result", {
      order_sn: orderId,
    })
    return data.result_list?.[0]?.document_url || ""
  }

  async getProducts(params: {
    status?: string
    limit?: number
    offset?: number
  }): Promise<MarketplaceProduct[]> {
    const data = await this.makeShopeeRequest<any>("GET", "/product/get_item_list", {
      offset: params.offset || 0,
      page_size: params.limit || 50,
      item_status: params.status || "NORMAL",
    })

    const products: MarketplaceProduct[] = []
    const itemIds = (data.item || []).map((item: any) => item.item_id)

    if (itemIds.length > 0) {
      const details = await this.makeShopeeRequest<any>("GET", "/product/get_item_base_info", {
        item_id_list: itemIds.join(","),
      })

      for (const item of details.item_list || []) {
        products.push(this.mapProduct(item))
      }
    }

    return products
  }

  async publishProduct(product: MarketplaceProduct): Promise<string> {
    const shopeeProduct = {
      original_price: product.price,
      description: product.description,
      weight: 0.5, // kg
      item_name: product.title,
      item_status: "NORMAL",
      dimension: { package_length: 10, package_width: 10, package_height: 10 },
      normal_stock: product.stock,
      logistic_info: [{ enabled: true, logistic_id: 0 }],
      attribute_list: [],
      category_id: parseInt(product.category || "0"),
      image: { image_id_list: [] },
      brand: { brand_id: 0, original_brand_name: product.brand || "" },
      item_sku: product.sku,
    }

    const data = await this.makeShopeeRequest<any>("POST", "/product/add_item", undefined, shopeeProduct)
    return data.item_id?.toString() || ""
  }

  async updatePrice(productId: string, price: number): Promise<boolean> {
    try {
      await this.makeShopeeRequest("POST", "/product/update_price", undefined, {
        item_id: parseInt(productId),
        price_list: [{ original_price: price }],
      })
      return true
    } catch (error) {
      console.error("Erro ao atualizar preço Shopee:", error)
      return false
    }
  }

  async updateStock(productId: string, stock: number): Promise<boolean> {
    try {
      await this.makeShopeeRequest("POST", "/product/update_stock", undefined, {
        item_id: parseInt(productId),
        stock_list: [{ normal_stock: stock }],
      })
      return true
    } catch (error) {
      console.error("Erro ao atualizar estoque Shopee:", error)
      return false
    }
  }

  async pauseProduct(productId: string): Promise<boolean> {
    try {
      await this.makeShopeeRequest("POST", "/product/unlist_item", undefined, {
        item_list: [{ item_id: parseInt(productId), unlist: true }],
      })
      return true
    } catch (error) {
      console.error("Erro ao pausar produto Shopee:", error)
      return false
    }
  }

  async activateProduct(productId: string): Promise<boolean> {
    try {
      await this.makeShopeeRequest("POST", "/product/unlist_item", undefined, {
        item_list: [{ item_id: parseInt(productId), unlist: false }],
      })
      return true
    } catch (error) {
      console.error("Erro ao ativar produto Shopee:", error)
      return false
    }
  }

  private mapOrder(shopeeOrder: any): MarketplaceOrder {
    const address = shopeeOrder.recipient_address || {}

    return {
      id: shopeeOrder.order_sn,
      orderNumber: shopeeOrder.order_sn,
      status: shopeeOrder.order_status,
      createdAt: new Date(shopeeOrder.create_time * 1000),
      buyer: {
        name: address.name || shopeeOrder.buyer_username,
        phone: address.phone,
        document: shopeeOrder.buyer_cpf_id,
      },
      shippingAddress: {
        street: address.full_address || "",
        number: "",
        complement: "",
        neighborhood: address.district || "",
        city: address.city || "",
        state: address.state || "",
        zipCode: address.zipcode || "",
        country: address.region || "Brasil",
      },
      items: (shopeeOrder.item_list || []).map((item: any) => ({
        sku: item.item_sku || item.item_id?.toString(),
        title: item.item_name,
        quantity: item.model_quantity_purchased,
        unitPrice: item.model_discounted_price || item.model_original_price,
        totalPrice: (item.model_discounted_price || item.model_original_price) * item.model_quantity_purchased,
      })),
      shipping: {
        type: shopeeOrder.shipping_carrier || "Shopee Envios",
        cost: shopeeOrder.actual_shipping_fee || shopeeOrder.estimated_shipping_fee || 0,
        trackingCode: shopeeOrder.tracking_number,
        deadline: shopeeOrder.ship_by_date ? new Date(shopeeOrder.ship_by_date * 1000) : undefined,
      },
      totals: {
        products: shopeeOrder.total_amount - (shopeeOrder.actual_shipping_fee || 0),
        shipping: shopeeOrder.actual_shipping_fee || 0,
        discount: 0,
        total: shopeeOrder.total_amount,
      },
    }
  }

  private mapProduct(shopeeItem: any): MarketplaceProduct {
    return {
      id: shopeeItem.item_id?.toString(),
      sku: shopeeItem.item_sku || shopeeItem.item_id?.toString(),
      title: shopeeItem.item_name,
      description: shopeeItem.description || "",
      price: shopeeItem.price_info?.[0]?.original_price || 0,
      stock: shopeeItem.stock_info_v2?.summary_info?.total_available_stock || 0,
      images: (shopeeItem.image?.image_url_list || []),
      category: shopeeItem.category_id?.toString(),
      brand: shopeeItem.brand?.original_brand_name,
    }
  }
}
