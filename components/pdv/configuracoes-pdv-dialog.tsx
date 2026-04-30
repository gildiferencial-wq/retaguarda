"use client"

import React from "react"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Printer, Upload, TestTube, CheckCircle, AlertCircle, FileText, Percent, Usb, Unplug, Wifi, Download, Link2, Copy, FolderOpen, RefreshCw } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { createClient } from "@/lib/supabase/client"
import { getDataBrasil } from "@/lib/utils"
// Import dinamico do escpos-printer (Web APIs - so funciona no browser)
const getEscPosModule = () => import("@/lib/escpos-printer")

interface ConfiguracoesPDVDialogProps {
  open: boolean
  onClose: () => void
  empresaId: string
  empresaSlug?: string
}

export function ConfiguracoesPDVDialog({ open, onClose, empresaId, empresaSlug }: ConfiguracoesPDVDialogProps) {
  // Gerar URL do PDV Mobile usando slug (preferido) ou empresa_id
  const pdvMobileUrl = typeof window !== "undefined" 
    ? empresaSlug 
      ? `${window.location.origin}/pdv-mobile?slug=${empresaSlug}` 
      : `${window.location.origin}/pdv-mobile?empresa_id=${empresaId}`
    : ""
  const [impressoraSelecionada, setImpressoraSelecionada] = useState("Impressora Padrao")
  const [impressorasDisponiveis, setImpressorasDisponiveis] = useState<string[]>([])
  const [logoUrl, setLogoUrl] = useState("")
  const [testando, setTestando] = useState(false)
  const [resultadoTeste, setResultadoTeste] = useState<"success" | "error" | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [numeroCaixaFixo, setNumeroCaixaFixo] = useState<string>("")
  const [idMaquina, setIdMaquina] = useState<string>("")
  const [usarNfce, setUsarNfce] = useState(false)
  const [ambienteNfce, setAmbienteNfce] = useState<string>(() => {
    if (typeof window !== "undefined") return localStorage.getItem("pdv_ambiente_nfce") || "2"
    return "2"
  })
  // Condicoes de emissao NFCe
  const [nfceQuandoCpf, setNfceQuandoCpf] = useState(true)
  const [nfceQuandoCredito, setNfceQuandoCredito] = useState(true)
  const [nfceQuandoDebito, setNfceQuandoDebito] = useState(true)
  const [nfceQuandoPix, setNfceQuandoPix] = useState(true)
  const [nfceQuandoDinheiro, setNfceQuandoDinheiro] = useState(true)
  const [nfceSempre, setNfceSempre] = useState(true)
  const [locaisCobranca, setLocaisCobranca] = useState<{ id: string; nome: string; codigo: string }[]>([])
  const [localCobrancaDestino, setLocalCobrancaDestino] = useState<string>("")
  const [localCobrancaOrigemCaixa, setLocalCobrancaOrigemCaixa] = useState<string>("")
  const [numeroNfceAtual, setNumeroNfceAtual] = useState<string>("")
  const [filialId, setFilialId] = useState<string | null>(null)
  const [permitirDescontoItem, setPermitirDescontoItem] = useState(true)
  const [permitirDescontoCupom, setPermitirDescontoCupom] = useState(true)
  const [impressoraConectada, setImpressoraConectada] = useState(false)
  const [conectandoImpressora, setConectandoImpressora] = useState(false)
  const [modoImpressao, setModoImpressao] = useState<string>("dialog") // "dialog" | "qztray" | "usb" | "serial" | "xml" | "pastalocal"
  const [pastaXmlImpressao, setPastaXmlImpressao] = useState<string>("")
  // Estados para Pasta Local (File System Access API)
  const [pastaLocalNome, setPastaLocalNome] = useState<string>("")
  const [pastaLocalConfigurada, setPastaLocalConfigurada] = useState(false)
  const [pastaLocalPrecisaPermissao, setPastaLocalPrecisaPermissao] = useState(false)
  const [configurandoPastaLocal, setConfigurandoPastaLocal] = useState(false)
  const [testandoPastaLocal, setTestandoPastaLocal] = useState(false)


  // Gerar ID unico da maquina baseado no navegador
  useEffect(() => {
    const gerarIdMaquina = () => {
      // Verificar se ja existe um ID salvo para esta maquina
      let id = localStorage.getItem("pdv_maquina_id")
      if (!id) {
        // Gerar novo ID baseado em timestamp + random
        id = `PDV-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`
        localStorage.setItem("pdv_maquina_id", id)
      }
      setIdMaquina(id)
    }
    gerarIdMaquina()
  }, [])

  // Carregar configuracoes salvas
  useEffect(() => {
    const carregarConfiguracoes = async () => {
      const supabase = createClient()
      
      const { data: config } = await supabase
        .from("configuracoes_pdv")
        .select("*")
        .eq("empresa_id", empresaId)
        .single()
      
      if (config) {
        setImpressoraSelecionada(config.impressora_nome || "Impressora Padrao")
        setLogoUrl(config.logo_url || "")
        setPermitirDescontoItem(config.permitir_desconto_item ?? true)
        setPermitirDescontoCupom(config.permitir_desconto_cupom ?? true)
      }
      
      // Carregar numero do caixa fixo do localStorage desta maquina
      const caixaFixo = localStorage.getItem("pdv_caixa_numero")
      if (caixaFixo) {
        setNumeroCaixaFixo(caixaFixo)
      }
      
      // Carregar configuracao de NFCe do localStorage
      const usarNfceLocal = localStorage.getItem("pdv_usar_nfce")
      if (usarNfceLocal === "true") {
        setUsarNfce(true)
      }
      
      // Carregar condicoes de emissao NFCe
      const condicoes = localStorage.getItem("pdv_nfce_condicoes")
      if (condicoes) {
        try {
          const c = JSON.parse(condicoes)
          setNfceQuandoCpf(c.cpf ?? true)
          setNfceQuandoCredito(c.credito ?? true)
          setNfceQuandoDebito(c.debito ?? true)
          setNfceQuandoPix(c.pix ?? true)
          setNfceQuandoDinheiro(c.dinheiro ?? true)
          setNfceSempre(c.sempre ?? true)
        } catch {}
      }
      
      // Buscar ambiente NFCe e numero atual da empresa
      const { data: empresa } = await supabase
        .from("empresas")
        .select("ambiente_nfce, numero_nfce_atual")
        .eq("id", empresaId)
        .single()
      
      if (empresa?.ambiente_nfce) {
        setAmbienteNfce(empresa.ambiente_nfce)
        localStorage.setItem("pdv_ambiente_nfce", empresa.ambiente_nfce)
      }
      
      // Buscar filial pelo numero do caixa para obter numero NFCe
      if (caixaFixo) {
        // Buscar filial pelo numero do caixa
        const { data: caixaData } = await supabase
          .from("caixas")
          .select("filial_id, filiais(id, numero_nfce_atual)")
          .eq("empresa_id", empresaId)
          .eq("numero", parseInt(caixaFixo))
          .single()
        
        if (caixaData?.filial_id) {
          setFilialId(caixaData.filial_id)
          const filialNumero = (caixaData.filiais as any)?.numero_nfce_atual
          setNumeroNfceAtual(String(filialNumero || empresa?.numero_nfce_atual || 0))
        } else {
          setNumeroNfceAtual(String(empresa?.numero_nfce_atual || 0))
        }
      } else {
        setNumeroNfceAtual(String(empresa?.numero_nfce_atual || 0))
      }
      
      // Buscar locais de cobranca
      const { data: locais, error: erroLocais } = await supabase
        .from("locais_cobranca")
        .select("id, nome, codigo")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("codigo")
      
      setLocaisCobranca(locais || [])
      
      // Carregar local de cobranca destino da configuracao do PDV (sangrias)
      if (config?.local_cobranca_destino_id) {
        setLocalCobrancaDestino(config.local_cobranca_destino_id)
      }
      
      // Carregar local de cobranca origem do caixa inicial
      if (config?.local_cobranca_origem_caixa_id) {
        setLocalCobrancaOrigemCaixa(config.local_cobranca_origem_caixa_id)
      }
      
      // Verificar modo de impressao salvo
      const modoSalvo = localStorage.getItem("pdv_modo_impressao") || "dialog"
      setModoImpressao(modoSalvo)
      
      // Carregar pasta XML de impressao
      const pastaXml = localStorage.getItem("pdv_pasta_xml_impressao") || ""
      setPastaXmlImpressao(pastaXml)
      
      // Verificar configuracao da Pasta Local (File System Access API)
      try {
        const { verificarPastaConfigurada } = await import("@/lib/filesystem-printer")
        const statusPasta = await verificarPastaConfigurada()
        setPastaLocalNome(statusPasta.nomePasta)
        setPastaLocalConfigurada(statusPasta.configurada)
        setPastaLocalPrecisaPermissao(statusPasta.precisaPermissao)
      } catch { 
        setPastaLocalConfigurada(false) 
      }
      
      // Verificar se ha impressora ESC/POS conectada
      try {
        const escPos = await getEscPosModule()
        const printer = escPos.getImpressoraConectada()
        setImpressoraConectada(printer !== null)
      } catch { setImpressoraConectada(false) }
      
      setImpressorasDisponiveis([])
    }
    
    if (open) {
      carregarConfiguracoes()
    }
  }, [open, empresaId])

  const handleTesteImpressao = async () => {
    setTestando(true)
    setResultadoTeste(null)
    
    try {
      // Modo Pasta Local - File System Access API
      if (modoImpressao === "pastalocal") {
        const { imprimirCupomViaPasta } = await import("@/lib/filesystem-printer")
        const conteudoTeste = [
          "==========================================",
          "        *** TESTE DE IMPRESSAO ***",
          "==========================================",
          "",
          "Data: " + new Date().toLocaleString("pt-BR"),
          "Modo: Pasta Local (File System API)",
          "",
          "------------------------------------------",
          "001 PRODUTO TESTE 1.............R$ 10,00",
          "002 PRODUTO TESTE 2.............R$ 15,00",
          "003 PRODUTO TESTE 3.............R$ 25,00",
          "------------------------------------------",
          "",
          "TOTAL:                         R$ 50,00",
          "==========================================",
          "",
          "        *** FIM DO TESTE ***",
          "",
          "",
          ""
        ].join("\n")
        
        const resultado = await imprimirCupomViaPasta("TESTE", conteudoTeste, "txt")
        if (resultado.sucesso) {
          setResultadoTeste("success")
          alert(`Arquivo criado: ${resultado.nomeArquivo}\nVerifique se o PrintService imprimiu.`)
        } else {
          throw new Error(resultado.erro || "Erro ao salvar arquivo")
        }
        return
      }
      
      // Modo PrintService - envia para fila de impressao
      if (modoImpressao === "printservice") {
        // Monta texto do cupom teste
        const linhasTexto = [
          "==========================================",
          "        *** TESTE DE IMPRESSAO ***",
          "==========================================",
          "",
          "Data: " + new Date().toLocaleString("pt-BR"),
          "Modo: PrintService (Fila de Impressao)",
          "",
          "------------------------------------------",
          "001 PRODUTO TESTE 1",
          "                    1,000 x R$ 10,00 = R$ 10,00",
          "002 PRODUTO TESTE 2",
          "                    1,000 x R$ 15,00 = R$ 15,00",
          "003 PRODUTO TESTE 3",
          "                    1,000 x R$ 25,00 = R$ 25,00",
          "------------------------------------------",
          "",
          "SUBTOTAL:                          R$ 50,00",
          "==========================================",
          ">>> TOTAL:                         R$ 50,00",
          "==========================================",
          "",
          "      OBRIGADO PELA PREFERENCIA!",
          "           VOLTE SEMPRE",
          "",
          "        *** FIM DO TESTE ***",
          "",
          "",
          ""
        ].join("\n")
        // Comandos ESC/POS desabilitados temporariamente
        // const cmdCorte = String.fromCharCode(0x1D, 0x56, 0x42, 0x00)
        // const cmdGaveta = String.fromCharCode(0x1B, 0x70, 0x00, 0x19, 0xFA)
        const textoTeste = linhasTexto
        
        const { enviarParaFilaImpressao } = await import("@/lib/print-queue")
        const resultado = await enviarParaFilaImpressao({
          empresa_id: empresaId,
          tipo: "cupom",
          conteudo: textoTeste,
        })
        
        if (resultado.sucesso) {
          setResultadoTeste("success")
          alert("Teste enviado para a fila! Verifique se o PrintService esta rodando.")
        } else {
          throw new Error(resultado.erro || "Erro ao enviar para fila")
        }
        return
      }
      
      const escPos = await getEscPosModule()
      const printer = escPos.getImpressoraConectada()
      
      if (printer && (modoImpressao === "usb" || modoImpressao === "serial")) {
        // Impressao direta ESC/POS
        printer.init()
        printer.align("center")
        printer.bold(true)
        printer.setTextSize(2, 2)
        printer.textLine("TESTE")
        printer.setTextSize(1, 1)
        printer.textLine("*** TESTE DE IMPRESSAO ***")
        printer.bold(false)
        printer.separator()
        printer.align("left")
        printer.textLine(`Data: ${new Date().toLocaleString("pt-BR")}`)
        printer.textLine(`Modo: ${modoImpressao === "usb" ? "USB" : "Serial"} (ESC/POS)`)
        printer.separator()
        printer.textLine("Item 1 - Teste............R$ 10,00")
        printer.textLine("Item 2 - Teste............R$ 15,00")
        printer.textLine("Item 3 - Teste............R$ 25,00")
        printer.separator()
        printer.align("center")
        printer.bold(true)
        printer.setTextSize(2, 1)
        printer.textLine("TOTAL: R$ 50,00")
        printer.setTextSize(1, 1)
        printer.bold(false)
        printer.separator()
        printer.textLine("QR Code de teste:")
        printer.qrCode("https://lojas-caraibeiras.vercel.app", 5)
        printer.newLine()
        printer.textLine("*** FIM DO TESTE ***")
        printer.cut()
        await printer.print()
        setResultadoTeste("success")
      } else {
        // Impressao pelo dialog do Windows (comportamento antigo)
        const testeWindow = window.open("", "_blank", "width=300,height=400")
        if (testeWindow) {
          testeWindow.document.write(`
            <html>
              <head>
                <title>Teste de Impressao</title>
                <style>
                  body { font-family: monospace; font-size: 12px; width: 280px; padding: 10px; }
                  .center { text-align: center; }
                  .divider { border-top: 1px dashed #000; margin: 10px 0; }
                  h2 { margin: 5px 0; }
                </style>
              </head>
              <body>
                <div class="center">
                  <h2>*** TESTE DE IMPRESSAO ***</h2>
                  <p>================================</p>
                  <p>CUPOM DE TESTE</p>
                  <p>================================</p>
                </div>
                <div class="divider"></div>
                <p>Data: ${new Date().toLocaleString("pt-BR")}</p>
                <p>Modo: Dialog do Windows</p>
                <div class="divider"></div>
                <p>Item 1 - Teste............R$ 10,00</p>
                <p>Item 2 - Teste............R$ 15,00</p>
                <p>Item 3 - Teste............R$ 25,00</p>
                <div class="divider"></div>
                <p class="center"><strong>TOTAL: R$ 50,00</strong></p>
                <div class="divider"></div>
                <p class="center">*** FIM DO TESTE ***</p>
              </body>
            </html>
          `)
          testeWindow.document.close()
          testeWindow.print()
        }
        setResultadoTeste("success")
      }
    } catch (error) {
      console.error("[v0] Erro no teste de impressao:", error)
      setResultadoTeste("error")
    } finally {
      setTestando(false)
    }
  }

  const handleSalvar = async () => {
    setSalvando(true)
    
    try {
      const supabase = createClient()
      
      // Verificar se ja existe configuracao
      const { data: existente } = await supabase
        .from("configuracoes_pdv")
        .select("id")
        .eq("empresa_id", empresaId)
        .single()
      
  const configData = {
  empresa_id: empresaId,
  impressora_nome: impressoraSelecionada,
  logo_url: logoUrl,
  permitir_desconto_item: permitirDescontoItem,
  permitir_desconto_cupom: permitirDescontoCupom,
  local_cobranca_destino_id: localCobrancaDestino || null,
  local_cobranca_origem_caixa_id: localCobrancaOrigemCaixa || null,
  updated_at: getDataBrasil(),
  }
      
      if (existente) {
        await supabase
          .from("configuracoes_pdv")
          .update(configData)
          .eq("id", existente.id)
      } else {
        await supabase
          .from("configuracoes_pdv")
          .insert(configData)
      }
      
      // Salvar tambem no localStorage para acesso rapido
      localStorage.setItem("pdv_impressora", impressoraSelecionada)
      localStorage.setItem("pdv_logo", logoUrl)
      
      // Salvar numero do caixa fixo para esta maquina
      if (numeroCaixaFixo) {
        localStorage.setItem("pdv_caixa_numero", numeroCaixaFixo)
      } else {
        localStorage.removeItem("pdv_caixa_numero")
      }
      
      // Salvar configuracao de NFCe
      localStorage.setItem("pdv_usar_nfce", usarNfce ? "true" : "false")
      localStorage.setItem("pdv_ambiente_nfce", ambienteNfce)
      
      // Salvar condicoes de emissao NFCe
      localStorage.setItem("pdv_nfce_condicoes", JSON.stringify({
        cpf: nfceQuandoCpf,
        credito: nfceQuandoCredito,
        debito: nfceQuandoDebito,
        pix: nfceQuandoPix,
        dinheiro: nfceQuandoDinheiro,
        sempre: nfceSempre,
      }))
      
      // Salvar modo de impressao
      localStorage.setItem("pdv_modo_impressao", modoImpressao)
      
      // Salvar pasta XML de impressao
      if (pastaXmlImpressao) {
        localStorage.setItem("pdv_pasta_xml_impressao", pastaXmlImpressao)
      } else {
        localStorage.removeItem("pdv_pasta_xml_impressao")
      }
      
  // Local de cobranca destino para sangrias agora e salvo no banco de dados
      
      // Verificar se NFCe esta em homologacao
      let avisoHomologacao = ""
      if (usarNfce && ambienteNfce === "2") {
        avisoHomologacao = "\n\nATENCAO: NFCe esta em ambiente de HOMOLOGACAO. Para emitir notas reais, altere para Producao em Configuracoes Fiscais."
      }
      
      alert("Configuracoes salvas com sucesso!\n\nO numero do caixa sera usado automaticamente ao abrir o PDV nesta maquina." + avisoHomologacao)
      onClose()
    } catch (error) {
      console.error("[v0] Erro ao salvar configuracoes:", error)
      alert("Erro ao salvar configuracoes")
    } finally {
      setSalvando(false)
    }
  }

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    
    try {
      // Converter para base64 para persistir no banco
      const reader = new FileReader()
      reader.onloadend = () => {
        const base64String = reader.result as string
        setLogoUrl(base64String)
      }
      reader.readAsDataURL(file)
    } catch (error) {
      console.error("[v0] Erro ao processar logo:", error)
      alert("Erro ao processar imagem")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl w-[90vw] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="h-5 w-5" />
            Configuracoes do PDV
          </DialogTitle>
          <DialogDescription>
            Configure a impressora termica e personalize o PDV
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Card Links de Acesso */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Link2 className="h-5 w-5" />
                Links de Acesso
              </CardTitle>
              <CardDescription>
                Copie os links para acessar o PDV em outros dispositivos
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* PDV Mobile */}
              <div className="space-y-2">
                <Label>PDV Mobile (Celular/Tablet)</Label>
                <div className="flex gap-2">
                  <Input 
                    readOnly 
                    value={pdvMobileUrl} 
                    className="font-mono text-sm"
                  />
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="icon"
                    onClick={() => {
                      navigator.clipboard.writeText(pdvMobileUrl)
                      alert("Link copiado!\n\nAcesse este link no celular para usar o PDV Mobile.")
                    }}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Acesse este link no celular para usar o PDV Mobile com camera para leitura de codigo de barras.
                </p>
              </div>

              {/* PDV Desktop */}
              <div className="space-y-2">
                <Label>PDV Desktop</Label>
                <div className="flex gap-2">
                  <Input 
                    readOnly 
                    value={typeof window !== "undefined" ? `${window.location.origin}/pdv` : ""} 
                    className="font-mono text-sm"
                  />
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="icon"
                    onClick={() => {
                      const url = `${window.location.origin}/pdv`
                      navigator.clipboard.writeText(url)
                      alert("Link copiado!")
                    }}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* QR Code para PDV Mobile */}
              <div className="flex items-center justify-center p-4 bg-white rounded-lg border">
                <div className="text-center">
                  <p className="text-sm font-medium mb-2">QR Code - PDV Mobile</p>
                  <img 
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(pdvMobileUrl)}`}
                    alt="QR Code PDV Mobile"
                    className="mx-auto"
                    width={150}
                    height={150}
                  />
                  <p className="text-xs text-muted-foreground mt-2">Escaneie com o celular</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card Impressora */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Impressora Termica (80mm)</CardTitle>
              <CardDescription>
                Configure a impressora para emissao de cupons e NFC-e
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Modo de Impressao */}
              <div className="space-y-2">
                <Label htmlFor="modoImpressao">Modo de Impressao</Label>
                <Select value={modoImpressao} onValueChange={setModoImpressao}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o modo" />
                  </SelectTrigger>
  <SelectContent>
  <SelectItem value="dialog">Impressao pelo Navegador (padrao)</SelectItem>
  <SelectItem value="printservice">PrintService - Impressao Automatica</SelectItem>
  <SelectItem value="pastalocal">Pasta Local - File System API (NOVO!)</SelectItem>
  <SelectItem value="qztray">Impressao Silenciosa - Chrome Kiosk</SelectItem>
  <SelectItem value="xml">XML para Servico Externo</SelectItem>
  <SelectItem value="usb">ESC/POS - USB (avancado)</SelectItem>
  <SelectItem value="serial">ESC/POS - Serial/COM (avancado)</SelectItem>
  </SelectContent>
                </Select>
              </div>

              {/* Modo PrintService */}
              {modoImpressao === "printservice" && (
                <div className="space-y-3">
                  <div className="rounded-md bg-green-50 border border-green-200 p-3">
                    <p className="text-xs text-green-800 font-medium mb-1">PrintService - Impressao Automatica:</p>
                    <p className="text-xs text-green-700">
                      Instale o PrintService no computador e a impressao sera automatica! 
                      O cupom e enviado para a fila e o PrintService imprime instantaneamente.
                    </p>
                  </div>

                  <div className="rounded-md bg-blue-50 border border-blue-200 p-3">
                    <p className="text-xs text-blue-800 font-medium mb-2">Instalacao em 3 passos:</p>
                    <div className="text-xs text-blue-700 space-y-1">
                      <p>1. Se nao tem Python, instale: python.org/downloads</p>
                      <p>2. Baixe os 2 arquivos abaixo na MESMA PASTA</p>
                      <p>3. Execute o instalar.bat (duplo clique)</p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => window.open("/api/printservice/download?file=python", "_blank")}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      1. Baixar print_service.py
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => window.open("/api/printservice/download?file=installer", "_blank")}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      2. Baixar instalar.bat
                    </Button>
                    <p className="text-xs text-muted-foreground text-center">
                      Depois de baixar, execute o instalar.bat
                    </p>
                  </div>
                </div>
              )}

              {/* Modo Pasta Local - File System Access API */}
              {modoImpressao === "pastalocal" && (
                <div className="space-y-3">
                  <div className="rounded-md bg-emerald-50 border border-emerald-200 p-3">
                    <p className="text-xs text-emerald-800 font-medium mb-1">Pasta Local - Impressao 100% Silenciosa:</p>
                    <p className="text-xs text-emerald-700">
                      Os cupons sao salvos automaticamente em uma pasta local (ex: C:\Cupons).
                      Seu PrintService monitora a pasta e imprime instantaneamente. 
                      Nenhum dialogo de impressao ou download aparece!
                    </p>
                  </div>

                  {/* Status da Pasta */}
                  <div className={`rounded-md p-3 border ${pastaLocalConfigurada && !pastaLocalPrecisaPermissao ? "bg-green-50 border-green-200" : "bg-amber-50 border-amber-200"}`}>
                    <div className="flex items-center gap-2 mb-2">
                      {pastaLocalConfigurada && !pastaLocalPrecisaPermissao ? (
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-amber-600" />
                      )}
                      <span className={`text-sm font-medium ${pastaLocalConfigurada && !pastaLocalPrecisaPermissao ? "text-green-800" : "text-amber-800"}`}>
                        {pastaLocalConfigurada && !pastaLocalPrecisaPermissao 
                          ? `Pasta configurada: ${pastaLocalNome}` 
                          : pastaLocalPrecisaPermissao 
                            ? `Pasta: ${pastaLocalNome} (precisa reconectar)`
                            : "Pasta nao configurada"}
                      </span>
                    </div>
                  </div>

                  {/* Botoes de Configuracao */}
                  <div className="flex flex-col gap-2">
                    <Button
                      type="button"
                      variant={pastaLocalConfigurada ? "outline" : "default"}
                      onClick={async () => {
                        setConfigurandoPastaLocal(true)
                        try {
                          const { selecionarPastaImpressao } = await import("@/lib/filesystem-printer")
                          const resultado = await selecionarPastaImpressao()
                          if (resultado.sucesso) {
                            setPastaLocalNome(resultado.nomePasta)
                            setPastaLocalConfigurada(true)
                            setPastaLocalPrecisaPermissao(false)
                            alert(`Pasta "${resultado.nomePasta}" configurada com sucesso!\n\nOs cupons serao salvos automaticamente nesta pasta.`)
                          } else if (resultado.erro && !resultado.erro.includes("cancelada")) {
                            alert("Erro: " + resultado.erro)
                          }
                        } catch (err: any) {
                          alert("Erro: " + (err.message || "Falha ao configurar pasta"))
                        } finally {
                          setConfigurandoPastaLocal(false)
                        }
                      }}
                      disabled={configurandoPastaLocal}
                    >
                      <FolderOpen className="h-4 w-4 mr-2" />
                      {configurandoPastaLocal ? "Aguarde..." : pastaLocalConfigurada ? "Alterar Pasta" : "Selecionar Pasta"}
                    </Button>

                    {pastaLocalPrecisaPermissao && (
                      <Button
                        type="button"
                        variant="default"
                        onClick={async () => {
                          try {
                            const { solicitarPermissaoNovamente, verificarPastaConfigurada } = await import("@/lib/filesystem-printer")
                            const ok = await solicitarPermissaoNovamente()
                            if (ok) {
                              setPastaLocalPrecisaPermissao(false)
                              alert("Permissao concedida! A pasta esta pronta para uso.")
                            } else {
                              alert("Permissao negada. Tente selecionar a pasta novamente.")
                            }
                          } catch (err: any) {
                            alert("Erro: " + (err.message || "Falha ao solicitar permissao"))
                          }
                        }}
                      >
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Reconectar Pasta
                      </Button>
                    )}

                    {/* Botao de Teste */}
                    {pastaLocalConfigurada && !pastaLocalPrecisaPermissao && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={async () => {
                          setTestandoPastaLocal(true)
                          try {
                            const { imprimirCupomViaPasta } = await import("@/lib/filesystem-printer")
                            const conteudoTeste = [
                              "==========================================",
                              "        *** TESTE DE IMPRESSAO ***",
                              "==========================================",
                              "",
                              "Modo: Pasta Local (File System API)",
                              `Data: ${new Date().toLocaleString("pt-BR")}`,
                              `Pasta: ${pastaLocalNome}`,
                              "",
                              "------------------------------------------",
                              "001 PRODUTO TESTE 1.............R$ 10,00",
                              "002 PRODUTO TESTE 2.............R$ 15,00",
                              "003 PRODUTO TESTE 3.............R$ 25,00",
                              "------------------------------------------",
                              "",
                              "TOTAL:                         R$ 50,00",
                              "==========================================",
                              "",
                              "Se este arquivo apareceu na pasta,",
                              "a configuracao esta funcionando!",
                              "",
                              "O PrintService deve imprimir este cupom",
                              "automaticamente.",
                              "",
                              "        *** FIM DO TESTE ***",
                              "",
                              "",
                              ""
                            ].join("\n")
                            
                            const resultado = await imprimirCupomViaPasta("TESTE", conteudoTeste, "txt")
                            if (resultado.sucesso) {
                              alert(`Arquivo de teste criado com sucesso!\n\nArquivo: ${resultado.nomeArquivo}\nPasta: ${pastaLocalNome}\n\nVerifique se o PrintService imprimiu o cupom.`)
                            } else {
                              alert("Erro ao criar arquivo: " + resultado.erro)
                            }
                          } catch (err: any) {
                            alert("Erro no teste: " + (err.message || "Falha desconhecida"))
                          } finally {
                            setTestandoPastaLocal(false)
                          }
                        }}
                        disabled={testandoPastaLocal}
                      >
                        <TestTube className="h-4 w-4 mr-2" />
                        {testandoPastaLocal ? "Testando..." : "Testar Impressao"}
                      </Button>
                    )}
                  </div>

                  {/* Instrucoes */}
                  <div className="rounded-md bg-blue-50 border border-blue-200 p-3">
                    <p className="text-xs text-blue-800 font-medium mb-2">Como funciona:</p>
                    <div className="text-xs text-blue-700 space-y-1">
                      <p>1. Selecione uma pasta (ex: C:\Cupons)</p>
                      <p>2. A permissao fica salva no navegador</p>
                      <p>3. Ao finalizar vendas, cupons sao salvos automaticamente</p>
                      <p>4. Seu PrintService monitora a pasta e imprime</p>
                    </div>
                  </div>

                  <div className="rounded-md bg-amber-50 border border-amber-200 p-3">
                    <p className="text-xs text-amber-800 font-medium mb-1">Requisitos:</p>
                    <p className="text-xs text-amber-700">
                      Chrome 86+ ou Edge 86+ (Firefox nao suporta).
                      PrintService rodando para monitorar a pasta.
                    </p>
                  </div>
                </div>
              )}

              {/* Modo XML para Servico Externo */}
              {modoImpressao === "xml" && (
                <div className="space-y-3">
                  <div className="rounded-md bg-purple-50 border border-purple-200 p-3">
                    <p className="text-xs text-purple-800 font-medium mb-1">XML para Servico Externo:</p>
                    <p className="text-xs text-purple-700">
                      Gera um arquivo XML com os dados do cupom e grava na pasta especificada. 
                      Um servico externo (como o seu PrintService) pode monitorar a pasta e imprimir automaticamente.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="pastaXml">Pasta de Destino do XML</Label>
                    <Input
                      id="pastaXml"
                      placeholder="Ex: C:\Cupons ou /home/usuario/cupons"
                      value={pastaXmlImpressao}
                      onChange={(e) => setPastaXmlImpressao(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Informe o caminho completo da pasta onde os arquivos XML serao gravados.
                      O servico de impressao deve monitorar esta pasta.
                    </p>
                  </div>

                  <div className="rounded-md bg-amber-50 border border-amber-200 p-3">
                    <p className="text-xs text-amber-800 font-medium mb-1">Importante:</p>
                    <p className="text-xs text-amber-700">
                      Como o navegador nao pode gravar arquivos diretamente no sistema, 
                      o XML sera enviado via API para o servidor. Configure seu servico 
                      para monitorar a pasta ou use o endpoint da API.
                    </p>
                  </div>

                  <div className="rounded-md bg-blue-50 border border-blue-200 p-3">
                    <p className="text-xs text-blue-800 font-medium mb-2">Estrutura do XML:</p>
                    <div className="text-xs text-blue-700 font-mono bg-white p-2 rounded border">
                      {`<cupom>
  <empresa>...</empresa>
  <data>...</data>
  <itens>...</itens>
  <total>...</total>
  <pagamentos>...</pagamentos>
</cupom>`}
                    </div>
                  </div>
                </div>
              )}

              {/* Modo Dialog */}
              {modoImpressao === "dialog" && (
                <div className="space-y-3">
                  <div className="rounded-md bg-blue-50 border border-blue-200 p-3">
                    <p className="text-xs text-blue-800 font-medium mb-1">Como funciona:</p>
                    <p className="text-xs text-blue-700">
                      Ao pressionar S para imprimir, o cupom e enviado para a impressora selecionada. 
                      A EPSON TM-T20 ja aparece automaticamente no dialog.
                    </p>
                  </div>

                  <div className="rounded-md bg-green-50 border border-green-200 p-3">
                    <p className="text-xs text-green-800 font-medium mb-2">Eliminar o dialog de impressao (opcional):</p>
                    <div className="text-xs text-green-700 space-y-2">
                      <p>Para imprimir <strong>sem o dialog do Chrome</strong>, abra o PDV pelo atalho abaixo:</p>
                      <Button
                        type="button"
                        size="sm"
                        className="w-full"
                        onClick={() => {
                          const siteUrl = typeof window !== "undefined" ? window.location.origin : ""
                          const batContent = [
                            `@echo off`,
                            `REM =============================================`,
                            `REM  PDV - Impressao Direta (sem dialog)`,
                            `REM  Feche TODAS as janelas do Chrome antes!`,
                            `REM =============================================`,
                            ``,
                            `start "" "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk-printing "${siteUrl}/pdv"`,
                            ``,
                            `REM Se nao abrir, tente o caminho abaixo (descomente removendo o REM):`,
                            `REM start "" "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe" --kiosk-printing "${siteUrl}/pdv"`,
                            ``
                          ].join("\r\n")
                          const blob = new Blob([batContent], { type: "application/bat" })
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement("a")
                          a.href = url
                          a.download = "PDV_Impressao_Direta.bat"
                          a.click()
                          URL.revokeObjectURL(url)
                        }}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Baixar atalho "PDV Impressao Direta.bat"
                      </Button>
                      <div className="mt-2 space-y-1">
                        <p><strong>1.</strong> Defina a impressora termica como padrao no Windows</p>
                        <p><strong>2.</strong> Feche TODAS as janelas do Chrome</p>
                        <p><strong>3.</strong> Execute o .bat baixado acima</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Modo Impressao Silenciosa via Chrome Kiosk */}
              {modoImpressao === "qztray" && (
                <div className="space-y-3">
                  <div className="rounded-md bg-green-50 border border-green-200 p-3">
                    <p className="text-xs text-green-800 font-medium mb-1">Impressao Silenciosa (Chrome):</p>
                    <p className="text-xs text-green-700">
                      Imprime diretamente na impressora padrao do Windows sem abrir nenhum dialog. 
                      Nao requer instalacao de software adicional!
                    </p>
                  </div>
                  
                  <div className="rounded-md bg-blue-50 border border-blue-200 p-3">
                    <p className="text-xs text-blue-800 font-medium mb-2">Como configurar (uma unica vez):</p>
                    <div className="text-xs text-blue-700 space-y-2">
                      <p><strong>1.</strong> Configure a impressora padrao do Windows para sua impressora termica</p>
                      <p><strong>2.</strong> Crie um atalho do Chrome na area de trabalho</p>
                      <p><strong>3.</strong> Clique com botao direito no atalho {">"} Propriedades</p>
                      <p><strong>4.</strong> No campo "Destino", adicione ao final:</p>
                      <div className="bg-gray-900 text-green-400 p-2 rounded font-mono text-xs mt-1 select-all">
                        --kiosk-printing
                      </div>
                      <p className="text-xs text-blue-600 mt-1">
                        Exemplo completo: "C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk-printing
                      </p>
                      <p><strong>5.</strong> Sempre abra o PDV por este atalho</p>
                    </div>
                  </div>

                  <Button 
                    variant="outline" 
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      const url = window.location.origin + "/pdv"
                      const script = `@echo off
chcp 65001 >nul
echo.
echo ========================================
echo   Criando Atalho do PDV Caraibeiras
echo ========================================
echo.

REM Encontrar o Chrome automaticamente
set "CHROME_PATH="
if exist "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" (
    set "CHROME_PATH=C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
)
if exist "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe" (
    set "CHROME_PATH=C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"
)

if "%CHROME_PATH%"=="" (
    echo ERRO: Google Chrome nao encontrado!
    echo Instale o Chrome e tente novamente.
    pause
    exit /b 1
)

echo Chrome encontrado em: %CHROME_PATH%
echo.
echo Criando atalho na area de trabalho...

REM Criar o atalho usando PowerShell
powershell -ExecutionPolicy Bypass -Command ^
  "$desktop = [Environment]::GetFolderPath('Desktop'); ^
   $WshShell = New-Object -ComObject WScript.Shell; ^
   $Shortcut = $WshShell.CreateShortcut($desktop + '\\PDV Caraibeiras.lnk'); ^
   $Shortcut.TargetPath = '%CHROME_PATH%'; ^
   $Shortcut.Arguments = '--kiosk-printing ${url}'; ^
   $Shortcut.WorkingDirectory = '%CHROME_PATH%\\..'; ^
   $Shortcut.Description = 'PDV Caraibeiras - Impressao Silenciosa'; ^
   $Shortcut.Save(); ^
   Write-Host 'Atalho criado com sucesso!' -ForegroundColor Green"

echo.
echo ========================================
echo   CONCLUIDO!
echo ========================================
echo.
echo O atalho "PDV Caraibeiras" foi criado na area de trabalho.
echo Sempre use este atalho para abrir o PDV com impressao silenciosa.
echo.
pause`
                      
                      const blob = new Blob([script], { type: 'application/bat' })
                      const downloadUrl = URL.createObjectURL(blob)
                      const a = document.createElement('a')
                      a.href = downloadUrl
                      a.download = 'Criar_Atalho_PDV.bat'
                      a.click()
                      URL.revokeObjectURL(downloadUrl)
                      
                      alert("Arquivo 'Criar_Atalho_PDV.bat' baixado!\n\n1. Execute o arquivo (clique duplo)\n2. Um atalho 'PDV Caraibeiras' sera criado na area de trabalho\n3. Sempre abra o PDV por este atalho para impressao silenciosa")
                    }}
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Baixar Script de Configuracao
                  </Button>

                  <div className="rounded-md bg-amber-50 border border-amber-200 p-3">
                    <p className="text-xs text-amber-800 font-medium mb-1">Importante:</p>
                    <p className="text-xs text-amber-700">
                      Certifique-se que a impressora termica esta configurada como <strong>impressora padrao</strong> do Windows 
                      antes de usar a impressao silenciosa.
                    </p>
                  </div>
                </div>
              )}

              {/* Modo ESC/POS - conexao direta */}
              {(modoImpressao === "usb" || modoImpressao === "serial") && (
                <div className="space-y-3">
                  <div className={`flex items-center justify-between p-3 rounded-lg border ${
                    impressoraConectada 
                      ? "bg-green-50 border-green-200" 
                      : "bg-gray-50 border-gray-200"
                  }`}>
                    <div className="flex items-center gap-2">
                      {impressoraConectada ? (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      ) : (
                        <Usb className="h-5 w-5 text-gray-400" />
                      )}
                      <div>
                        <p className={`text-sm font-medium ${impressoraConectada ? "text-green-800" : "text-gray-600"}`}>
                          {impressoraConectada ? "Impressora conectada" : "Impressora nao conectada"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {modoImpressao === "usb" ? "Via USB (Web USB API)" : "Via Serial/COM (Web Serial API)"}
                        </p>
                      </div>
                    </div>
                    
                    {impressoraConectada ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          const escPos = await getEscPosModule()
                          await escPos.desconectarImpressora()
                          setImpressoraConectada(false)
                        }}
                        className="bg-transparent text-red-600 border-red-200 hover:bg-red-50"
                      >
                        <Unplug className="h-4 w-4 mr-1" />
                        Desconectar
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={async () => {
                          setConectandoImpressora(true)
                          try {
                            const escPos = await getEscPosModule()
                            if (modoImpressao === "usb") {
                              await escPos.conectarImpressoraUSB()
                            } else {
                              await escPos.conectarImpressoraSerial(9600)
                            }
                            setImpressoraConectada(true)
                            setResultadoTeste("success")
                          } catch (err: any) {
                            alert("Erro ao conectar: " + err.message)
                            setResultadoTeste("error")
                          } finally {
                            setConectandoImpressora(false)
                          }
                        }}
                        disabled={conectandoImpressora}
                      >
                        <Usb className="h-4 w-4 mr-1" />
                        {conectandoImpressora ? "Conectando..." : "Conectar Impressora"}
                      </Button>
                    )}
                  </div>

                  <div className="rounded-md bg-blue-50 border border-blue-200 p-3">
                    <p className="text-xs text-blue-800 font-medium mb-1">Impressao Direta (ESC/POS):</p>
                    <ul className="text-xs text-blue-700 space-y-1 ml-3 list-disc">
                      <li>Imprime direto na impressora, sem dialog do Windows</li>
                      <li>QR Code da NFC-e gerado nativamente (alta qualidade)</li>
                      <li>Abre gaveta automaticamente apos impressao</li>
                      <li>Corte automatico do papel</li>
                      <li>Compativel com Epson, Bematech, Daruma, Elgin, etc.</li>
                    </ul>
                  </div>

                  <div className="rounded-md bg-amber-50 border border-amber-200 p-3">
                    <p className="text-xs text-amber-800 font-medium mb-1">Recomendacao - Windows:</p>
                    <p className="text-xs text-amber-700">
                      Se o modo USB der erro de "Acesso negado", use o modo <strong>Serial</strong>. 
                      Impressoras termicas USB no Windows aparecem como porta COM virtual e 
                      funcionam melhor via Serial. Verifique a porta COM no Gerenciador de Dispositivos.
                    </p>
                  </div>

                  {modoImpressao === "usb" && (
                    <div className="rounded-md bg-amber-50 border border-amber-200 p-3">
                      <p className="text-xs text-amber-800 font-medium mb-1">Requisitos USB:</p>
                      <p className="text-xs text-amber-700">
                        Use Chrome ou Edge. Ao clicar "Conectar", selecione sua impressora na lista.
                        A conexao sera mantida enquanto o PDV estiver aberto.
                      </p>
                    </div>
                  )}

                  {modoImpressao === "serial" && (
                    <div className="rounded-md bg-amber-50 border border-amber-200 p-3">
                      <p className="text-xs text-amber-800 font-medium mb-1">Requisitos Serial:</p>
                      <p className="text-xs text-amber-700">
                        Use Chrome ou Edge. Selecione a porta COM da impressora.
                        Verifique a velocidade (baud rate) no manual da impressora (padrao: 9600).
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Teste e Gaveta - para todos os modos */}
              <div className="flex items-center gap-4">
                <Button 
                  variant="outline" 
                  onClick={handleTesteImpressao}
                  disabled={testando}
                  className="bg-transparent"
                >
                  <TestTube className="h-4 w-4 mr-2" />
                  {testando ? "Testando..." : "Teste de Impressao"}
                </Button>
                
                {resultadoTeste === "success" && (
                  <span className="flex items-center gap-1 text-green-600 text-sm">
                    <CheckCircle className="h-4 w-4" />
                    Teste realizado!
                  </span>
                )}
                
                {resultadoTeste === "error" && (
                  <span className="flex items-center gap-1 text-red-600 text-sm">
                    <AlertCircle className="h-4 w-4" />
                    Erro no teste
                  </span>
                )}
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  <strong>Abertura de Gaveta:</strong> Pressione F5 no PDV ou automaticamente ao imprimir.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Card Numero do Caixa Fixo */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Numero do Caixa (Fixo nesta Maquina)</CardTitle>
              <CardDescription>
                Define qual caixa sera aberto automaticamente nesta maquina/computador
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="numeroCaixa">Numero do Caixa</Label>
                  <Input
                    id="numeroCaixa"
                    type="number"
                    min="1"
                    max="99"
                    placeholder="Ex: 1, 2, 3..."
                    value={numeroCaixaFixo}
                    onChange={(e) => setNumeroCaixaFixo(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Deixe em branco para selecionar manualmente ao abrir
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>ID desta Maquina</Label>
                  <div className="bg-slate-100 p-2 rounded text-sm font-mono break-all">
                    {idMaquina || "Gerando..."}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Identificador unico gerado para este computador
                  </p>
                </div>
              </div>
              
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <p className="text-sm text-yellow-800">
                  <strong>Importante:</strong> Cada maquina pode ter um caixa fixo diferente. 
                  Ao configurar o caixa 1 aqui, sempre que abrir o PDV neste computador, 
                  o caixa 1 sera selecionado automaticamente.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Card NFCe */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Nota Fiscal ao Consumidor (NFCe)
              </CardTitle>
              <CardDescription>
                Habilite a emissao de NFCe neste terminal
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-3">
                <Checkbox
                  id="usarNfce"
                  checked={usarNfce}
                  onCheckedChange={(checked) => setUsarNfce(checked === true)}
                />
                <Label htmlFor="usarNfce" className="text-base font-medium cursor-pointer">
                  Usar NFCe neste PDV
                </Label>
              </div>
              
              {usarNfce && (
                <div className="ml-6 space-y-4">
                  <div className={`p-3 rounded-lg border ${ambienteNfce === "1" ? "bg-green-50 border-green-200" : "bg-amber-50 border-amber-200"}`}>
                    <p className={`text-sm font-medium ${ambienteNfce === "1" ? "text-green-800" : "text-amber-800"}`}>
                      Ambiente atual: <strong>{ambienteNfce === "1" ? "PRODUCAO" : "HOMOLOGACAO"}</strong>
                    </p>
                    {ambienteNfce === "2" && (
                      <p className="text-xs text-amber-700 mt-1">
                        Em homologacao as notas sao apenas para teste e nao tem valor fiscal.
                        Para alterar, acesse Configuracoes Fiscais.
                      </p>
                    )}
                    {ambienteNfce === "1" && (
                      <p className="text-xs text-green-700 mt-1">
                        Notas emitidas terao valor fiscal e serao transmitidas para a SEFAZ.
                      </p>
                    )}
                  </div>

                  {/* Ultimo numero de NFCe */}
                  <div className="space-y-2">
                    <Label htmlFor="numeroNfceAtual">Último Número de NFC-e (Cupom Fiscal Paulista)</Label>
                    <div className="flex gap-2">
                      <Input
                        id="numeroNfceAtual"
                        type="number"
                        min="0"
                        placeholder="Ex: 100"
                        value={numeroNfceAtual}
                        onChange={(e) => setNumeroNfceAtual(e.target.value)}
                        className="max-w-[200px]"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={async () => {
                          if (!numeroNfceAtual || isNaN(parseInt(numeroNfceAtual))) {
                            alert("Informe um número válido")
                            return
                          }
                          
                          const supabase = createClient()
                          const novoNumero = parseInt(numeroNfceAtual)
                          
                          try {
                            // Atualizar na filial se existir, senão na empresa
                            if (filialId) {
                              await supabase
                                .from("filiais")
                                .update({ numero_nfce_atual: novoNumero })
                                .eq("id", filialId)
                            }
                            
                            // Sempre atualizar também na empresa
                            await supabase
                              .from("empresas")
                              .update({ numero_nfce_atual: novoNumero })
                              .eq("id", empresaId)
                            
                            alert(`Número atualizado para ${novoNumero}.\nA próxima NFC-e será emitida com número ${novoNumero + 1}.`)
                          } catch (error) {
                            console.error("[v0] Erro ao atualizar número NFCe:", error)
                            alert("Erro ao atualizar número")
                          }
                        }}
                        className="bg-transparent"
                      >
                        Salvar Número
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Informe o último número de NFC-e emitido. A próxima nota usará o número seguinte.
                      {filialId && " (Número da filial do caixa configurado)"}
                    </p>
                  </div>

                  {/* Condicoes de emissao NFCe */}
                  <div className="space-y-3">
                    <Label className="text-sm font-semibold">Quando emitir NFCe?</Label>
                    <p className="text-xs text-muted-foreground -mt-1">
                      Marque em quais situacoes o PDV deve emitir a nota fiscal automaticamente
                    </p>

                    <div className="space-y-2 rounded-lg border p-3">
                      <div className="flex items-center space-x-3">
                        <Checkbox
                          id="nfceSempre"
                          checked={nfceSempre}
                          onCheckedChange={(checked) => {
                            setNfceSempre(checked === true)
                            if (checked) {
                              setNfceQuandoCpf(true)
                              setNfceQuandoCredito(true)
                              setNfceQuandoDebito(true)
                              setNfceQuandoPix(true)
                              setNfceQuandoDinheiro(true)
                            }
                          }}
                        />
                        <Label htmlFor="nfceSempre" className="text-sm font-medium cursor-pointer">
                          Sempre emitir (todas as vendas)
                        </Label>
                      </div>

                      {!nfceSempre && (
                        <>
                          <div className="border-t my-2" />
                          <p className="text-xs text-muted-foreground font-medium">Emitir quando:</p>
                          
                          <div className="flex items-center space-x-3">
                            <Checkbox
                              id="nfceQuandoCpf"
                              checked={nfceQuandoCpf}
                              onCheckedChange={(checked) => setNfceQuandoCpf(checked === true)}
                            />
                            <Label htmlFor="nfceQuandoCpf" className="text-sm cursor-pointer">
                              Cliente informar CPF/CNPJ (F7) - Cupom Fiscal Paulista
                            </Label>
                          </div>

                          <div className="flex items-center space-x-3">
                            <Checkbox
                              id="nfceQuandoCredito"
                              checked={nfceQuandoCredito}
                              onCheckedChange={(checked) => setNfceQuandoCredito(checked === true)}
                            />
                            <Label htmlFor="nfceQuandoCredito" className="text-sm cursor-pointer">
                              Pagamento com Cartao de Credito
                            </Label>
                          </div>

                          <div className="flex items-center space-x-3">
                            <Checkbox
                              id="nfceQuandoDebito"
                              checked={nfceQuandoDebito}
                              onCheckedChange={(checked) => setNfceQuandoDebito(checked === true)}
                            />
                            <Label htmlFor="nfceQuandoDebito" className="text-sm cursor-pointer">
                              Pagamento com Cartao de Debito
                            </Label>
                          </div>

                          <div className="flex items-center space-x-3">
                            <Checkbox
                              id="nfceQuandoPix"
                              checked={nfceQuandoPix}
                              onCheckedChange={(checked) => setNfceQuandoPix(checked === true)}
                            />
                            <Label htmlFor="nfceQuandoPix" className="text-sm cursor-pointer">
                              Pagamento com PIX
                            </Label>
                          </div>

                          <div className="flex items-center space-x-3">
                            <Checkbox
                              id="nfceQuandoDinheiro"
                              checked={nfceQuandoDinheiro}
                              onCheckedChange={(checked) => setNfceQuandoDinheiro(checked === true)}
                            />
                            <Label htmlFor="nfceQuandoDinheiro" className="text-sm cursor-pointer">
                              Pagamento em Dinheiro
                            </Label>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  <strong>Requisitos:</strong> Para emitir NFCe e necessario ter configurado o Certificado Digital A1 e o CSC (Codigo de Seguranca do Contribuinte) na pagina de Configuracoes Fiscais.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Card Configuracao de Descontos */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Percent className="h-5 w-5" />
                Politica de Descontos (F3)
              </CardTitle>
              <CardDescription>
                Configure onde os operadores podem aplicar descontos
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <Checkbox
                    id="permitirDescontoItem"
                    checked={permitirDescontoItem}
                    onCheckedChange={(checked) => setPermitirDescontoItem(checked === true)}
                  />
                  <Label htmlFor="permitirDescontoItem" className="text-base font-medium cursor-pointer">
                    Permitir desconto no item individual
                  </Label>
                </div>
                <p className="text-xs text-muted-foreground ml-7">
                  Operador pode selecionar um item e pressionar F3 para dar desconto somente naquele produto
                </p>
                
                <div className="flex items-center space-x-3">
                  <Checkbox
                    id="permitirDescontoCupom"
                    checked={permitirDescontoCupom}
                    onCheckedChange={(checked) => setPermitirDescontoCupom(checked === true)}
                  />
                  <Label htmlFor="permitirDescontoCupom" className="text-base font-medium cursor-pointer">
                    Permitir desconto no fechamento do cupom
                  </Label>
                </div>
                <p className="text-xs text-muted-foreground ml-7">
                  Operador pode pressionar F3 ao finalizar a venda (F2) para dar desconto no valor total
                </p>
              </div>
              
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-sm text-amber-800">
                  <strong>Limite de desconto:</strong> O desconto maximo e definido no cadastro de cada operador. 
                  O sistema nao permite ultrapassar esse limite, somando todos os descontos aplicados.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Card Local de Cobranca para Sangrias */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Destino das Sangrias</CardTitle>
              <CardDescription>
                Configure para qual conta sera direcionado o valor das sangrias
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="localCobranca">Local de Cobranca (Conta)</Label>
                <Select value={localCobrancaDestino} onValueChange={setLocalCobrancaDestino}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o local de cobranca" />
                  </SelectTrigger>
                  <SelectContent>
                    {locaisCobranca.map((local) => (
                      <SelectItem key={local.id} value={local.id}>
                        {local.codigo} - {local.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Quando uma sangria for realizada, o valor sera creditado nesta conta
                </p>
              </div>
              
              <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                <p className="text-sm text-green-800">
                  <strong>Como funciona:</strong> Ao fazer uma sangria no caixa, o dinheiro retirado sera registrado como CREDITO na conta selecionada. Isso permite rastrear o destino do dinheiro (cofre, banco, etc).
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Card Local de Cobranca para Caixa Inicial */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Origem do Caixa Inicial</CardTitle>
              <CardDescription>
                Configure de qual conta sera retirado o valor do caixa inicial
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="localCobrancaOrigem">Local de Cobranca (Conta de Origem)</Label>
                <Select value={localCobrancaOrigemCaixa} onValueChange={setLocalCobrancaOrigemCaixa}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o local de cobranca de origem" />
                  </SelectTrigger>
                  <SelectContent>
                    {locaisCobranca.map((local) => (
                      <SelectItem key={local.id} value={local.id}>
                        {local.codigo} - {local.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Quando o caixa for aberto com valor inicial, o valor sera debitado desta conta
                </p>
              </div>
              
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  <strong>Como funciona:</strong> Ao abrir o caixa com um valor inicial, o dinheiro sera retirado da conta selecionada (ex: Tesouraria, Cofre) e transferido para o caixa. Isso permite rastrear a origem do dinheiro do troco.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Card Logo */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Logotipo da Empresa</CardTitle>
              <CardDescription>
                O logo sera exibido no cabecalho do cupom e na tela do PDV
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                {logoUrl && (
                  <div className="w-24 h-24 border rounded-lg overflow-hidden bg-gray-50 flex items-center justify-center">
                    <img 
                      src={logoUrl || "/placeholder.svg"} 
                      alt="Logo" 
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                )}
                
                <div className="flex-1 space-y-2">
                  <Label htmlFor="logo">Carregar Logotipo</Label>
                  <Input
                    id="logo"
                    type="file"
                    accept="image/*"
                    onChange={handleUploadLogo}
                    className="cursor-pointer"
                  />
                  <p className="text-xs text-muted-foreground">
                    Formatos: PNG, JPG. Tamanho recomendado: 200x100px
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} className="bg-transparent">
            Cancelar
          </Button>
          <Button onClick={handleSalvar} disabled={salvando}>
            {salvando ? "Salvando..." : "Salvar Configuracoes"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
