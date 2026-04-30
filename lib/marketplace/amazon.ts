/**
 * Integração com Amazon SP-API (Selling Partner API)
 * Documentação: https://developer-docs.amazon.com/sp-api/
 */

import crypto from "crypto"
import {
  MarketplaceIntegration,
  MarketplaceCredentials,
  MarketplaceOrder,
  MarketplaceProduct,
} from "./base"

export class AmazonIntegration extends MarketplaceIntegration {
  private lwaClientId: string
  private lwaClientSecret: string
  private marketplaceId: string = "A2Q3Y263D00KWC" // Brasil

  constructor(credentials: MarketplaceCredentials) {
    super(credentials)
    this.baseUrl = "https://sellingpartnerapi-sa-east-1.amazon.com"
    this.sandboxUrl = "https://sandbox.sellingpartnerapi-sa-east-1.amazon.com"
    this.lwaClientId = credentials.clientId
    this.lwaClientSecret = credentials.clientSecret
  }

  async authenticate(): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date }> {
    const response = await fetch("https://api.amazon.com/auth/o2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: this.credentials.accessToken || "",
        client_id: this.lwaClientId,
        client_secret: this.lwaClientSecret,
      }),
    })

    if (!response.ok) {
      throw new Error("Falha na autenticação com Amazon")
    }

    const data = await response.json()

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: new Date(Date.now() + data.expires_in * 1000),
    }
  }

  async refreshAccessToken(): Promise<{ accessToken: string; expiresAt: Date }> {
    const response = await fetch("https://api.amazon.com/auth/o2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: this.credentials.refreshToken || "",
        client_id: this.lwaClientId,
        client_secret: this.lwaClientSecret,
      }),
    })

    if (!response.ok) {
      throw new Error("Falha ao renovar token Amazon")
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
    const queryParams = new URLSearchParams({
      MarketplaceIds: this.marketplaceId,
      CreatedAfter: (params.startDate || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).toISOString(),
      MaxResultsPerPage: (params.limit || 50).toString(),
    })

    if (params.status) {
      queryParams.append("OrderStatuses", params.status)
    }

    const data = await this.makeRequest<any>(
      "GET",
      `/orders/v0/orders?${queryParams.toString()}`
    )

    const orders: MarketplaceOrder[] = []
    
    for (const order of data.payload?.Orders || []) {
      // Buscar itens do pedido
      const orderItems = await this.makeRequest<any>(
        "GET",
        `/orders/v0/orders/${order.AmazonOrderId}/orderItems`
      )

      orders.push(this.mapOrder(order, orderItems.payload?.OrderItems || []))
    }

    return orders
  }

  async updateShipping(orderId: string, trackingCode: string): Promise<boolean> {
    try {
      await this.makeRequest("POST", `/orders/v0/orders/${orderId}/shipment`, {
        marketplaceId: this.marketplaceId,
        shipmentConfirmationInfo: {
          packageReferenceId: "1",
          items: [],
          codCollectionMethod: "DirectPayment",
          deliveryWindowStartDate: new Date().toISOString(),
          deliveryWindowEndDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          shipmentDates: {
            shippedDate: new Date().toISOString(),
          },
          trackingInfo: {
            trackingId: trackingCode,
          },
        },
      })
      return true
    } catch (error) {
      console.error("Erro ao atualizar envio Amazon:", error)
      return false
    }
  }

  async getShippingLabel(orderId: string): Promise<string> {
    // Amazon usa MWS para etiquetas ou Easy Ship
    return ""
  }

  async getProducts(params: {
    status?: string
    limit?: number
    offset?: number
  }): Promise<MarketplaceProduct[]> {
    // Buscar via Catalog Items API
    const data = await this.makeRequest<any>(
      "GET",
      `/catalog/2022-04-01/items?marketplaceIds=${this.marketplaceId}&pageSize=${params.limit || 50}`
    )

    return (data.items || []).map((item: any) => this.mapProduct(item))
  }

  async publishProduct(product: MarketplaceProduct): Promise<string> {
    // Criar via Listings API
    const listingData = {
      productType: "PRODUCT",
      requirements: "LISTING",
      attributes: {
        item_name: [{ value: product.title, marketplace_id: this.marketplaceId }],
        product_description: [{ value: product.description, marketplace_id: this.marketplaceId }],
        list_price: [{ value: product.price, currency: "BRL", marketplace_id: this.marketplaceId }],
        fulfillment_availability: [
          {
            fulfillment_channel_code: "DEFAULT",
            quantity: product.stock,
            marketplace_id: this.marketplaceId,
          },
        ],
        main_product_image_locator: product.images[0]
          ? [{ value: product.images[0], marketplace_id: this.marketplaceId }]
          : undefined,
        item_type_keyword: [{ value: product.category || "other", marketplace_id: this.marketplaceId }],
        brand: product.brand
          ? [{ value: product.brand, marketplace_id: this.marketplaceId }]
          : undefined,
        merchant_suggested_asin: [{ value: product.sku, marketplace_id: this.marketplaceId }],
      },
    }

    const data = await this.makeRequest<any>(
      "PUT",
      `/listings/2021-08-01/items/${this.credentials.sellerId}/${product.sku}?marketplaceIds=${this.marketplaceId}`,
      listingData
    )

    return data.sku || product.sku
  }

  async updatePrice(productId: string, price: number): Promise<boolean> {
    try {
      await this.makeRequest(
        "PATCH",
        `/listings/2021-08-01/items/${this.credentials.sellerId}/${productId}?marketplaceIds=${this.marketplaceId}`,
        {
          productType: "PRODUCT",
          patches: [
            {
              op: "replace",
              path: "/attributes/list_price",
              value: [{ value: price, currency: "BRL", marketplace_id: this.marketplaceId }],
            },
          ],
        }
      )
      return true
    } catch (error) {
      console.error("Erro ao atualizar preço Amazon:", error)
      return false
    }
  }

  async updateStock(productId: string, stock: number): Promise<boolean> {
    try {
      await this.makeRequest(
        "PATCH",
        `/listings/2021-08-01/items/${this.credentials.sellerId}/${productId}?marketplaceIds=${this.marketplaceId}`,
        {
          productType: "PRODUCT",
          patches: [
            {
              op: "replace",
              path: "/attributes/fulfillment_availability",
              value: [
                {
                  fulfillment_channel_code: "DEFAULT",
                  quantity: stock,
                  marketplace_id: this.marketplaceId,
                },
              ],
            },
          ],
        }
      )
      return true
    } catch (error) {
      console.error("Erro ao atualizar estoque Amazon:", error)
      return false
    }
  }

  async pauseProduct(productId: string): Promise<boolean> {
    try {
      await this.makeRequest(
        "DELETE",
        `/listings/2021-08-01/items/${this.credentials.sellerId}/${productId}?marketplaceIds=${this.marketplaceId}`
      )
      return true
    } catch (error) {
      console.error("Erro ao pausar produto Amazon:", error)
      return false
    }
  }

  async activateProduct(productId: string): Promise<boolean> {
    // Amazon não tem conceito de "reativar", precisa republicar
    console.log("Amazon: Para reativar, republicar o produto")
    return false
  }

  private mapOrder(amazonOrder: any, items: any[]): MarketplaceOrder {
    const address = amazonOrder.ShippingAddress || {}

    return {
      id: amazonOrder.AmazonOrderId,
      orderNumber: amazonOrder.AmazonOrderId,
      status: amazonOrder.OrderStatus,
      createdAt: new Date(amazonOrder.PurchaseDate),
      buyer: {
        name: address.Name || amazonOrder.BuyerInfo?.BuyerEmail?.split("@")[0] || "",
        email: amazonOrder.BuyerInfo?.BuyerEmail,
        phone: address.Phone,
      },
      shippingAddress: {
        street: `${address.AddressLine1 || ""} ${address.AddressLine2 || ""}`.trim(),
        number: "",
        complement: address.AddressLine3 || "",
        neighborhood: address.District || "",
        city: address.City || "",
        state: address.StateOrRegion || "",
        zipCode: address.PostalCode || "",
        country: address.CountryCode || "BR",
      },
      items: items.map((item: any) => ({
        sku: item.SellerSKU || item.ASIN,
        title: item.Title,
        quantity: item.QuantityOrdered,
        unitPrice: parseFloat(item.ItemPrice?.Amount || "0"),
        totalPrice: parseFloat(item.ItemPrice?.Amount || "0") * item.QuantityOrdered,
      })),
      shipping: {
        type: amazonOrder.ShipmentServiceLevelCategory || "Standard",
        cost: parseFloat(amazonOrder.ShippingPrice?.Amount || "0"),
        trackingCode: undefined,
        deadline: amazonOrder.LatestShipDate ? new Date(amazonOrder.LatestShipDate) : undefined,
      },
      totals: {
        products: parseFloat(amazonOrder.OrderTotal?.Amount || "0") - parseFloat(amazonOrder.ShippingPrice?.Amount || "0"),
        shipping: parseFloat(amazonOrder.ShippingPrice?.Amount || "0"),
        discount: 0,
        total: parseFloat(amazonOrder.OrderTotal?.Amount || "0"),
      },
    }
  }

  private mapProduct(amazonItem: any): MarketplaceProduct {
    const summaries = amazonItem.summaries?.[0] || {}
    const attributes = amazonItem.attributes || {}

    return {
      id: amazonItem.asin,
      sku: attributes.merchant_suggested_asin?.[0]?.value || amazonItem.asin,
      title: summaries.itemName || attributes.item_name?.[0]?.value || "",
      description: attributes.product_description?.[0]?.value || "",
      price: attributes.list_price?.[0]?.value || 0,
      stock: attributes.fulfillment_availability?.[0]?.quantity || 0,
      images: amazonItem.images?.map((img: any) => img.link) || [],
      category: summaries.productType,
      brand: summaries.brand || attributes.brand?.[0]?.value,
    }
  }
}
