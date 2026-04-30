"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Check, X, Settings, RefreshCw, Link2, Unlink, Store, ShoppingCart, Package, TrendingUp, AlertCircle, ExternalLink } from "lucide-react"
import { createBrowserClient } from "@supabase/ssr"
import { useToast } from "@/hooks/use-toast"
import Link from "next/link"

interface MarketplaceConfig {
  id: string
  empresa_id: string
  marketplace: string
  nome_loja: string | null
  client_id: string | null
  client_secret: string | null
  access_token: string | null
  refresh_token: string | null
  token_expires_at: string | null
  seller_id: string | null
  sandbox: boolean
  sincronizar_estoque: boolean
  sincronizar_precos: boolean
  sincronizar_pedidos: boolean
  markup_percentual: number
  ativo: boolean
  ultima_sincronizacao: string | null
  status_conexao: string
  mensagem_erro: string | null
  created_at: string
  updated_at: string
}

const MARKETPLACES = [
  {
    id: "MERCADO_LIVRE",
    nome: "Mercado Livre",
    icone: "/marketplace-icons/mercado-livre.png",
    cor: "#FFE600",
    descricao: "Maior marketplace da América Latina",
    campos: ["client_id", "client_secret", "seller_id"],
    urlAuth: "https://auth.mercadolivre.com.br/authorization",
  },
  {
    id: "SHOPEE",
    nome: "Shopee",
    icone: "/marketplace-icons/shopee.png",
    cor: "#EE4D2D",
    descricao: "Marketplace focado em preços competitivos",
    campos: ["client_id", "client_secret", "shop_id"],
    urlAuth: "https://partner.shopeemobile.com/api/v2/shop/auth_partner",
  },
  {
    id: "TIKTOK",
    nome: "TikTok Shop",
    icone: "/marketplace-icons/tiktok.png",
    cor: "#000000",
    descricao: "Venda através do TikTok",
    campos: ["app_key", "app_secret", "shop_id"],
    urlAuth: "https://auth.tiktok-shops.com/oauth/authorize",
  },
  {
    id: "AMAZON",
    nome: "Amazon",
    icone: "/marketplace-icons/amazon.png",
    cor: "#FF9900",
    descricao: "Maior e-commerce do mundo",
    campos: ["client_id", "client_secret", "seller_id", "mws_auth_token"],
    urlAuth: "https://sellercentral.amazon.com.br/apps/authorize/consent",
  },
  {
    id: "IFOOD",
    nome: "iFood",
    icone: "/marketplace-icons/ifood.png",
    cor: "#EA1D2C",
    descricao: "Delivery de alimentos e produtos",
    campos: ["client_id", "client_secret", "merchant_id"],
    urlAuth: "https://merchant-api.ifood.com.br/authentication/v1.0/oauth/token",
  },
  {
    id: "MAGALU",
    nome: "Magazine Luiza",
    icone: "/marketplace-icons/magalu.png",
    cor: "#0086FF",
    descricao: "Marketplace varejista brasileiro",
    campos: ["client_id", "client_secret", "seller_id"],
    urlAuth: "https://api.magazineluiza.com.br/oauth/authorize",
  },
]

export default function MarketplacesPage() {
  const [configs, setConfigs] = useState<MarketplaceConfig[]>([])
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [showConfigModal, setShowConfigModal] = useState(false)
  const [selectedMarketplace, setSelectedMarketplace] = useState<typeof MARKETPLACES[0] | null>(null)
  const [editingConfig, setEditingConfig] = useState<MarketplaceConfig | null>(null)
  const [formData, setFormData] = useState({
    nome_loja: "",
    client_id: "",
    client_secret: "",
    seller_id: "",
    sandbox: false,
    sincronizar_estoque: true,
    sincronizar_precos: true,
    sincronizar_pedidos: true,
    markup_percentual: 0,
  })
  const [saving, setSaving] = useState(false)
  const [syncing, setSyncing] = useState<string | null>(null)
  
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { toast } = useToast()

  useEffect(() => {
    carregarDados()
  }, [])

  async function carregarDados() {
    setLoading(true)
    
    // Buscar empresa do usuário
    const slug = window.location.pathname.split("/")[1]
    if (slug && slug !== "configuracoes") {
      const { data: empresa } = await supabase
        .from("empresas")
        .select("id")
        .or(`slug.eq.${slug},slug_online.eq.${slug}`)
        .maybeSingle()
      
      if (empresa) {
        setEmpresaId(empresa.id)
        
        // Buscar configurações de marketplaces
        const { data: configsData } = await supabase
          .from("marketplace_config")
          .select("*")
          .eq("empresa_id", empresa.id)
          .order("marketplace")
        
        if (configsData) {
          setConfigs(configsData)
        }
      }
    } else {
      // Buscar empresa pela URL do sistema
      const { data: empresa } = await supabase
        .from("empresas")
        .select("id")
        .limit(1)
        .maybeSingle()
      
      if (empresa) {
        setEmpresaId(empresa.id)
        
        const { data: configsData } = await supabase
          .from("marketplace_config")
          .select("*")
          .eq("empresa_id", empresa.id)
          .order("marketplace")
        
        if (configsData) {
          setConfigs(configsData)
        }
      }
    }
    
    setLoading(false)
  }

  function abrirConfiguracao(marketplace: typeof MARKETPLACES[0]) {
    const configExistente = configs.find(c => c.marketplace === marketplace.id)
    setSelectedMarketplace(marketplace)
    
    if (configExistente) {
      setEditingConfig(configExistente)
      setFormData({
        nome_loja: configExistente.nome_loja || "",
        client_id: configExistente.client_id || "",
        client_secret: configExistente.client_secret || "",
        seller_id: configExistente.seller_id || "",
        sandbox: configExistente.sandbox,
        sincronizar_estoque: configExistente.sincronizar_estoque,
        sincronizar_precos: configExistente.sincronizar_precos,
        sincronizar_pedidos: configExistente.sincronizar_pedidos,
        markup_percentual: configExistente.markup_percentual,
      })
    } else {
      setEditingConfig(null)
      setFormData({
        nome_loja: "",
        client_id: "",
        client_secret: "",
        seller_id: "",
        sandbox: false,
        sincronizar_estoque: true,
        sincronizar_precos: true,
        sincronizar_pedidos: true,
        markup_percentual: 0,
      })
    }
    
    setShowConfigModal(true)
  }

  async function salvarConfiguracao() {
    if (!empresaId || !selectedMarketplace) return
    
    setSaving(true)
    
    const dados = {
      empresa_id: empresaId,
      marketplace: selectedMarketplace.id,
      nome_loja: formData.nome_loja || null,
      client_id: formData.client_id || null,
      client_secret: formData.client_secret || null,
      seller_id: formData.seller_id || null,
      sandbox: formData.sandbox,
      sincronizar_estoque: formData.sincronizar_estoque,
      sincronizar_precos: formData.sincronizar_precos,
      sincronizar_pedidos: formData.sincronizar_pedidos,
      markup_percentual: formData.markup_percentual,
      ativo: true,
      updated_at: new Date().toISOString(),
    }
    
    if (editingConfig) {
      const { error } = await supabase
        .from("marketplace_config")
        .update(dados)
        .eq("id", editingConfig.id)
      
      if (error) {
        toast({ title: "Erro", description: "Erro ao atualizar configuração", variant: "destructive" })
      } else {
        toast({ title: "Sucesso", description: "Configuração atualizada!" })
        setShowConfigModal(false)
        carregarDados()
      }
    } else {
      const { error } = await supabase
        .from("marketplace_config")
        .insert(dados)
      
      if (error) {
        toast({ title: "Erro", description: "Erro ao criar configuração", variant: "destructive" })
      } else {
        toast({ title: "Sucesso", description: "Marketplace configurado!" })
        setShowConfigModal(false)
        carregarDados()
      }
    }
    
    setSaving(false)
  }

  async function desconectarMarketplace(config: MarketplaceConfig) {
    if (!confirm(`Deseja desconectar ${config.marketplace}?`)) return
    
    const { error } = await supabase
      .from("marketplace_config")
      .update({ 
        ativo: false, 
        status_conexao: "DESCONECTADO",
        access_token: null,
        refresh_token: null,
        updated_at: new Date().toISOString()
      })
      .eq("id", config.id)
    
    if (error) {
      toast({ title: "Erro", description: "Erro ao desconectar", variant: "destructive" })
    } else {
      toast({ title: "Sucesso", description: "Marketplace desconectado!" })
      carregarDados()
    }
  }

  async function sincronizarMarketplace(config: MarketplaceConfig) {
    setSyncing(config.id)
    
    // Simular sincronização (a ser implementado com APIs reais)
    await new Promise(resolve => setTimeout(resolve, 2000))
    
    await supabase
      .from("marketplace_config")
      .update({ 
        ultima_sincronizacao: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq("id", config.id)
    
    toast({ title: "Sucesso", description: `${config.marketplace} sincronizado!` })
    carregarDados()
    setSyncing(null)
  }

  function getConfigByMarketplace(marketplaceId: string) {
    return configs.find(c => c.marketplace === marketplaceId && c.ativo)
  }

  const totalConectados = configs.filter(c => c.ativo && c.status_conexao === "CONECTADO").length
  const totalPedidosHoje = 0 // A ser calculado
  const totalProdutosSincronizados = 0 // A ser calculado

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="border-b">
        <div className="flex h-16 items-center px-6">
          <Link href="/configuracoes">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar
            </Button>
          </Link>
          <div className="ml-4 flex items-center gap-3">
            <Store className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">Marketplaces</h1>
              <p className="text-sm text-muted-foreground">Configure integrações com marketplaces e e-commerces</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 space-y-6 p-6">
        {/* Cards de Resumo */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Marketplaces Conectados</CardTitle>
              <Link2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalConectados}</div>
              <p className="text-xs text-muted-foreground">de {MARKETPLACES.length} disponíveis</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pedidos Hoje</CardTitle>
              <ShoppingCart className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalPedidosHoje}</div>
              <p className="text-xs text-muted-foreground">de todos os marketplaces</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Produtos Sincronizados</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalProdutosSincronizados}</div>
              <p className="text-xs text-muted-foreground">publicados nos marketplaces</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Taxa de Conversão</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">0%</div>
              <p className="text-xs text-muted-foreground">visitas x vendas</p>
            </CardContent>
          </Card>
        </div>

        {/* Lista de Marketplaces */}
        <Card>
          <CardHeader>
            <CardTitle>Marketplaces Disponíveis</CardTitle>
            <CardDescription>Conecte seu sistema aos principais marketplaces do Brasil</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {MARKETPLACES.map((marketplace) => {
                const config = getConfigByMarketplace(marketplace.id)
                const isConnected = config && config.status_conexao === "CONECTADO"
                const isConfigured = !!config
                
                return (
                  <Card key={marketplace.id} className="relative overflow-hidden">
                    <div 
                      className="absolute top-0 left-0 right-0 h-1"
                      style={{ backgroundColor: marketplace.cor }}
                    />
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div 
                            className="flex h-12 w-12 items-center justify-center rounded-lg text-2xl font-bold text-white"
                            style={{ backgroundColor: marketplace.cor }}
                          >
                            {marketplace.nome.charAt(0)}
                          </div>
                          <div>
                            <CardTitle className="text-base">{marketplace.nome}</CardTitle>
                            <CardDescription className="text-xs">{marketplace.descricao}</CardDescription>
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Status:</span>
                        {isConnected ? (
                          <Badge className="bg-green-500">
                            <Check className="mr-1 h-3 w-3" />
                            Conectado
                          </Badge>
                        ) : isConfigured ? (
                          <Badge variant="secondary">
                            <AlertCircle className="mr-1 h-3 w-3" />
                            Configurado
                          </Badge>
                        ) : (
                          <Badge variant="outline">
                            <X className="mr-1 h-3 w-3" />
                            Não conectado
                          </Badge>
                        )}
                      </div>
                      
                      {config && (
                        <>
                          {config.nome_loja && (
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-muted-foreground">Loja:</span>
                              <span className="font-medium">{config.nome_loja}</span>
                            </div>
                          )}
                          {config.ultima_sincronizacao && (
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-muted-foreground">Última sync:</span>
                              <span>{new Date(config.ultima_sincronizacao).toLocaleDateString("pt-BR")}</span>
                            </div>
                          )}
                        </>
                      )}
                      
                      <div className="flex gap-2 pt-2">
                        <Button 
                          variant={isConfigured ? "outline" : "default"} 
                          size="sm" 
                          className="flex-1"
                          onClick={() => abrirConfiguracao(marketplace)}
                        >
                          <Settings className="mr-2 h-4 w-4" />
                          {isConfigured ? "Configurar" : "Conectar"}
                        </Button>
                        {isConfigured && (
                          <>
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => sincronizarMarketplace(config!)}
                              disabled={syncing === config?.id}
                            >
                              <RefreshCw className={`h-4 w-4 ${syncing === config?.id ? "animate-spin" : ""}`} />
                            </Button>
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => desconectarMarketplace(config!)}
                            >
                              <Unlink className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Instruções */}
        <Card>
          <CardHeader>
            <CardTitle>Como Funciona</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">1</div>
                  <span className="font-medium text-foreground">Configure as Credenciais</span>
                </div>
                <p>Obtenha as credenciais de API no painel de desenvolvedor de cada marketplace</p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">2</div>
                  <span className="font-medium text-foreground">Vincule os Produtos</span>
                </div>
                <p>Selecione quais produtos deseja publicar em cada marketplace</p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">3</div>
                  <span className="font-medium text-foreground">Gerencie os Pedidos</span>
                </div>
                <p>Receba pedidos de todos os marketplaces em uma única tela</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Modal de Configuração */}
      <Dialog open={showConfigModal} onOpenChange={setShowConfigModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedMarketplace && (
                <div 
                  className="flex h-8 w-8 items-center justify-center rounded text-white text-sm font-bold"
                  style={{ backgroundColor: selectedMarketplace.cor }}
                >
                  {selectedMarketplace.nome.charAt(0)}
                </div>
              )}
              Configurar {selectedMarketplace?.nome}
            </DialogTitle>
            <DialogDescription>
              Insira as credenciais de API para conectar ao marketplace
            </DialogDescription>
          </DialogHeader>
          
          <Tabs defaultValue="credenciais" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="credenciais">Credenciais</TabsTrigger>
              <TabsTrigger value="opcoes">Opções</TabsTrigger>
            </TabsList>
            
            <TabsContent value="credenciais" className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>Nome da Loja</Label>
                <Input 
                  placeholder="Minha Loja no Marketplace"
                  value={formData.nome_loja}
                  onChange={(e) => setFormData({ ...formData, nome_loja: e.target.value })}
                />
              </div>
              
              <div className="space-y-2">
                <Label>Client ID / App Key</Label>
                <Input 
                  placeholder="Seu Client ID ou App Key"
                  value={formData.client_id}
                  onChange={(e) => setFormData({ ...formData, client_id: e.target.value })}
                />
              </div>
              
              <div className="space-y-2">
                <Label>Client Secret / App Secret</Label>
                <Input 
                  type="password"
                  placeholder="Seu Client Secret"
                  value={formData.client_secret}
                  onChange={(e) => setFormData({ ...formData, client_secret: e.target.value })}
                />
              </div>
              
              <div className="space-y-2">
                <Label>Seller ID / Shop ID / Merchant ID</Label>
                <Input 
                  placeholder="ID do vendedor no marketplace"
                  value={formData.seller_id}
                  onChange={(e) => setFormData({ ...formData, seller_id: e.target.value })}
                />
              </div>
              
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label>Modo Sandbox</Label>
                  <p className="text-xs text-muted-foreground">Usar ambiente de testes</p>
                </div>
                <Switch 
                  checked={formData.sandbox}
                  onCheckedChange={(checked) => setFormData({ ...formData, sandbox: checked })}
                />
              </div>
              
              {selectedMarketplace && (
                <Button variant="outline" size="sm" className="w-full" asChild>
                  <a href={selectedMarketplace.urlAuth} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Abrir Painel do Desenvolvedor
                  </a>
                </Button>
              )}
            </TabsContent>
            
            <TabsContent value="opcoes" className="space-y-4 pt-4">
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label>Sincronizar Estoque</Label>
                  <p className="text-xs text-muted-foreground">Atualizar estoque automaticamente</p>
                </div>
                <Switch 
                  checked={formData.sincronizar_estoque}
                  onCheckedChange={(checked) => setFormData({ ...formData, sincronizar_estoque: checked })}
                />
              </div>
              
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label>Sincronizar Preços</Label>
                  <p className="text-xs text-muted-foreground">Atualizar preços automaticamente</p>
                </div>
                <Switch 
                  checked={formData.sincronizar_precos}
                  onCheckedChange={(checked) => setFormData({ ...formData, sincronizar_precos: checked })}
                />
              </div>
              
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label>Sincronizar Pedidos</Label>
                  <p className="text-xs text-muted-foreground">Importar pedidos automaticamente</p>
                </div>
                <Switch 
                  checked={formData.sincronizar_pedidos}
                  onCheckedChange={(checked) => setFormData({ ...formData, sincronizar_pedidos: checked })}
                />
              </div>
              
              <div className="space-y-2">
                <Label>Markup (%)</Label>
                <Input 
                  type="number"
                  placeholder="0"
                  value={formData.markup_percentual}
                  onChange={(e) => setFormData({ ...formData, markup_percentual: Number(e.target.value) })}
                />
                <p className="text-xs text-muted-foreground">
                  Percentual adicional sobre o preço de venda para cobrir taxas
                </p>
              </div>
            </TabsContent>
          </Tabs>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfigModal(false)}>
              Cancelar
            </Button>
            <Button onClick={salvarConfiguracao} disabled={saving}>
              {saving ? "Salvando..." : "Salvar Configuração"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
