"use client"

import { useState, useEffect, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ArrowLeft, Copy, Check, Printer, QrCode, Smartphone, ExternalLink } from "lucide-react"
import Link from "next/link"
import { QRCodeSVG } from "qrcode.react"
import Image from "next/image"

export default function MobileAccessPage() {
  const supabase = createClient()
  const [empresas, setEmpresas] = useState<any[]>([])
  const [filiais, setFiliais] = useState<any[]>([])
  const [empresaSelecionada, setEmpresaSelecionada] = useState("")
  const [filialSelecionada, setFilialSelecionada] = useState("todas")
  const [copiado, setCopiado] = useState(false)
  const [loading, setLoading] = useState(true)
  const [empresaLogada, setEmpresaLogada] = useState<any>(null)
  const printRef = useRef<HTMLDivElement>(null)
  
  const baseUrl = typeof window !== "undefined" ? window.location.origin : ""
  
  // Link do PDV Mobile com slug da empresa e filial
  const empresaAtual = empresas.find(e => e.id === empresaSelecionada)
  const linkMobile = empresaSelecionada 
    ? `${baseUrl}/pdv-mobile?${empresaAtual?.slug ? `slug=${empresaAtual.slug}` : `empresa_id=${empresaSelecionada}`}${filialSelecionada && filialSelecionada !== "todas" ? `&filial_id=${filialSelecionada}` : ""}`
    : ""
  
  useEffect(() => {
    carregarEmpresaLogada()
  }, [])
  
  useEffect(() => {
    if (empresaSelecionada) {
      carregarFiliais(empresaSelecionada)
    }
  }, [empresaSelecionada])
  
  // Carregar empresa do usuario logado
  async function carregarEmpresaLogada() {
    let empresaId: string | null = null
    let empresaNome: string | null = null
    
    // PRIMEIRO: Tentar localStorage (sessao salva pelo dashboard)
    try {
      const sessaoStr = localStorage.getItem("sessao_empresa")
      if (sessaoStr) {
        const sessao = JSON.parse(sessaoStr)
        if (sessao.empresaId) {
          empresaId = sessao.empresaId
          empresaNome = sessao.empresaNome
        }
      }
      
      // Fallback: operador no localStorage
      if (!empresaId) {
        const operadorStr = localStorage.getItem("operador")
        if (operadorStr) {
          const operador = JSON.parse(operadorStr)
          if (operador.empresa_id) {
            empresaId = operador.empresa_id
          }
        }
      }
    } catch (e) {
      console.error("[v0] Erro ao ler localStorage:", e)
    }
    
    // SEGUNDO: Tentar Supabase Auth se nao encontrou no localStorage
    if (!empresaId) {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user?.email) {
        const { data: usuarioSistema } = await supabase
          .from("usuarios_sistema")
          .select("empresa_id, filial_id")
          .ilike("email", user.email)
          .eq("ativo", true)
          .maybeSingle()
        
        if (usuarioSistema?.empresa_id) {
          empresaId = usuarioSistema.empresa_id
        }
      }
    }
    
    // Se encontrou empresa, carregar dados
    if (empresaId) {
      const { data: empresa } = await supabase
        .from("empresas")
        .select("id, razao_social, nome_fantasia, logo_url, slug")
        .eq("id", empresaId)
        .single()
      
      if (empresa) {
        setEmpresaLogada(empresa)
        setEmpresaSelecionada(empresa.id)
        setEmpresas([empresa])
        setLoading(false)
        return
      }
    }
    
    // Nenhuma empresa encontrada
    setLoading(false)
  }
  
  async function carregarFiliais(empresaId: string) {
    const { data } = await supabase
      .from("filiais")
      .select("id, nome, codigo")
      .eq("empresa_id", empresaId)
      .eq("ativa", true)
      .order("codigo")
    
    setFiliais(data || [])
    
    // Se houver apenas uma filial, selecionar automaticamente
    if (data && data.length === 1) {
      setFilialSelecionada(data[0].id)
    }
  }
  
  function copiarLink() {
    navigator.clipboard.writeText(linkMobile)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }
  
  function abrirLink() {
    window.open(linkMobile, "_blank")
  }
  
  function imprimirQRCode() {
    const conteudo = printRef.current
    if (!conteudo) return
    
    const janela = window.open("", "_blank")
    if (!janela) return
    
    const empresa = empresas.find(e => e.id === empresaSelecionada)
    const filial = filiais.find(f => f.id === filialSelecionada)
    
    janela.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>QR Code - PDV Mobile</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              padding: 20px;
              box-sizing: border-box;
            }
            .container {
              text-align: center;
              border: 2px dashed #ccc;
              padding: 30px;
              border-radius: 16px;
              max-width: 400px;
            }
            h1 {
              font-size: 24px;
              margin-bottom: 8px;
            }
            h2 {
              font-size: 18px;
              color: #666;
              margin-top: 0;
              margin-bottom: 20px;
            }
            .qr-container {
              background: white;
              padding: 20px;
              display: inline-block;
              border-radius: 12px;
              box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            }
            .instructions {
              margin-top: 20px;
              font-size: 14px;
              color: #666;
            }
            .link {
              font-size: 10px;
              color: #999;
              word-break: break-all;
              margin-top: 15px;
            }
            @media print {
              body { padding: 0; }
              .container { border: none; }
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>PDV Mobile</h1>
            <h2>${empresa?.nome_fantasia || empresa?.razao_social || ""}${filial ? ` - ${filial.nome}` : ""}</h2>
            <div class="qr-container">
              ${conteudo.innerHTML}
            </div>
            <p class="instructions">
              Escaneie o QR Code acima com a camera do celular<br>
              para acessar o PDV Mobile
            </p>
            <p class="link">${linkMobile}</p>
          </div>
          <script>window.print(); window.close();</script>
        </body>
      </html>
    `)
    janela.document.close()
  }
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }
  
  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link href="/caixa">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Acesso PDV Mobile</h1>
            <p className="text-muted-foreground">Gere o QR Code para acessar o caixa pelo celular</p>
          </div>
        </div>
        
        {/* Seleção de Empresa/Filial */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5" />
              Configurar Acesso
            </CardTitle>
            <CardDescription>
              Selecione a empresa e filial para gerar o QR Code de acesso
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {/* Empresa do usuario logado - exibicao fixa */}
              <div className="space-y-2">
                <Label>Empresa</Label>
                <div className="flex items-center gap-2 p-3 bg-muted rounded-md">
                  <span className="font-medium">
                    {empresaLogada?.nome_fantasia || empresaLogada?.razao_social || "Carregando..."}
                  </span>
                </div>
              </div>
              
              {/* Filial - mostrar se houver filiais */}
              {filiais.length > 1 && (
                <div className="space-y-2">
                  <Label>Filial <span className="text-red-500">*</span></Label>
                  <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                    <SelectTrigger className={filialSelecionada === "todas" ? "border-orange-300" : ""}>
                      <SelectValue placeholder="Selecione a filial" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas" className="text-orange-600">Selecione uma filial</SelectItem>
                      {filiais.map((fil) => (
                        <SelectItem key={fil.id} value={fil.id}>
                          {fil.codigo} - {fil.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {filialSelecionada === "todas" && (
                    <p className="text-xs text-orange-600">
                      Selecione uma filial para gerar o QR Code correto para emissao de NFCe
                    </p>
                  )}
                </div>
              )}
              
              {/* Se houver apenas uma filial, mostrar de forma fixa */}
              {filiais.length === 1 && (
                <div className="space-y-2">
                  <Label>Filial</Label>
                  <div className="flex items-center gap-2 p-3 bg-muted rounded-md">
                    <span className="font-medium">
                      {filiais[0].codigo} - {filiais[0].nome}
                    </span>
                  </div>
                </div>
              )}
            </div>
            
            {!empresaLogada && !loading && (
              <div className="text-center text-muted-foreground py-4">
                Carregando dados da empresa...
              </div>
            )}
          </CardContent>
        </Card>
        
        {/* Aviso quando filial não selecionada */}
        {empresaSelecionada && filiais.length > 1 && filialSelecionada === "todas" && (
          <Card className="border-orange-200 bg-orange-50">
            <CardContent className="py-6 text-center">
              <p className="text-orange-700 font-medium mb-2">
                Selecione uma filial para gerar o QR Code
              </p>
              <p className="text-orange-600 text-sm">
                Para emitir NFCe corretamente, o PDV Mobile precisa saber qual filial será utilizada
                para usar o certificado digital correto.
              </p>
            </CardContent>
          </Card>
        )}
        
        {/* QR Code e Link - só mostra quando filial está selecionada */}
        {empresaSelecionada && (filiais.length <= 1 || filialSelecionada !== "todas") && (
          <Card>
            <CardHeader className="text-center">
              {/* Logo da empresa */}
              {empresaLogada?.logo_url && (
                <div className="flex justify-center mb-4">
                  <Image
                    src={empresaLogada.logo_url}
                    alt={empresaLogada.nome_fantasia || empresaLogada.razao_social}
                    width={120}
                    height={60}
                    className="object-contain"
                  />
                </div>
              )}
              <CardTitle className="flex items-center justify-center gap-2">
                <QrCode className="h-5 w-5" />
                QR Code de Acesso
              </CardTitle>
              <CardDescription>
                {empresaLogada?.nome_fantasia || empresaLogada?.razao_social || "Escaneie com o celular ou copie o link abaixo"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* QR Code */}
              <div className="flex justify-center">
                <div ref={printRef} className="bg-white p-6 rounded-xl shadow-lg">
                  <QRCodeSVG
                    value={linkMobile}
                    size={200}
                    level="M"
                    includeMargin={true}
                  />
                </div>
              </div>
              
              {/* Link */}
              <div className="space-y-2">
                <Label>Link de Acesso</Label>
                <div className="flex gap-2">
                  <Input
                    readOnly
                    value={linkMobile}
                    className="font-mono text-sm"
                  />
                  <Button variant="outline" size="icon" onClick={copiarLink}>
                    {copiado ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
              
              {/* Botões de Ação */}
              <div className="flex flex-wrap gap-3 justify-center">
                <Button variant="outline" onClick={copiarLink}>
                  <Copy className="h-4 w-4 mr-2" />
                  {copiado ? "Copiado!" : "Copiar Link"}
                </Button>
                
                <Button variant="outline" onClick={imprimirQRCode}>
                  <Printer className="h-4 w-4 mr-2" />
                  Imprimir QR Code
                </Button>
                
                <Button onClick={abrirLink}>
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Abrir PDV Mobile
                </Button>
              </div>
              
              {/* Instruções */}
              <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg">
                <h4 className="font-medium text-blue-700 dark:text-blue-300 mb-2">
                  Como usar:
                </h4>
                <ol className="text-sm text-blue-600 dark:text-blue-400 space-y-1 list-decimal list-inside">
                  <li>Abra a camera do celular</li>
                  <li>Aponte para o QR Code acima</li>
                  <li>Toque no link que aparecer</li>
                  <li>Faca login com seu codigo de operador</li>
                </ol>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
