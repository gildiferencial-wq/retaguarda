"use client"

import { useState, useEffect, useMemo } from "react"
import { usePathname } from "next/navigation"
import { 
  HelpCircle, 
  Search, 
  ChevronRight, 
  ChevronDown,
  BookOpen,
  AlertCircle,
  Lightbulb,
  ArrowRight,
  Home,
  CheckCircle2,
  X,
  MessageCircle
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { 
  Accordion, 
  AccordionContent, 
  AccordionItem, 
  AccordionTrigger 
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  CONTEUDO_AJUDA,
  getAjudaPorRota,
  buscarAjuda,
  getModulos,
  getPaginasPorModulo,
  type ConteudoAjuda
} from "@/lib/autoajuda-content"
import Link from "next/link"

// Mapeamento de rotas para módulos
const ROTA_PARA_MODULO: Record<string, string> = {
  "/cadastros": "Cadastros",
  "/caixa-pdv": "Caixa PDV",
  "/vendas": "Vendas",
  "/compras": "Compras",
  "/estoque": "Estoque",
  "/inventario": "Inventario",
  "/fiscal": "Notas Fiscais",
  "/notas-fiscais": "Notas Fiscais",
  "/financeiro": "Financeiro",
  "/configuracoes": "Configuracoes",
  "/relatorios": "Relatorios",
  "/dashboard": "Dashboard",
}

function detectarModuloPorRota(pathname: string): string | null {
  // Verificar cada prefixo de rota
  for (const [prefixo, modulo] of Object.entries(ROTA_PARA_MODULO)) {
    if (pathname.startsWith(prefixo)) {
      return modulo
    }
  }
  return null
}

interface AutoAjudaButtonProps {
  variant?: "floating" | "sidebar"
}

export default function AutoAjudaButton({ variant = "floating" }: AutoAjudaButtonProps) {
  const [open, setOpen] = useState(false)
  const [busca, setBusca] = useState("")
  const [resultadosBusca, setResultadosBusca] = useState<ConteudoAjuda[]>([])
  const [conteudoAtual, setConteudoAtual] = useState<ConteudoAjuda | null>(null)
  const [moduloExpandido, setModuloExpandido] = useState<string | undefined>(undefined)
  const [visualizando, setVisualizando] = useState<ConteudoAjuda | null>(null)
  
  const pathname = usePathname()
  const modulos = getModulos()
  
  // Detecta módulo atual pela rota
  const moduloAtual = useMemo(() => {
    return detectarModuloPorRota(pathname)
  }, [pathname])
  
  // Detecta conteúdo da página atual
  useEffect(() => {
    if (pathname) {
      const ajuda = getAjudaPorRota(pathname)
      setConteudoAtual(ajuda)
    }
  }, [pathname])
  
  // Quando abrir, expandir o módulo correspondente à rota atual
  useEffect(() => {
    if (open && moduloAtual) {
      setModuloExpandido(moduloAtual)
    }
  }, [open, moduloAtual])
  
  // Busca de conteúdo
  useEffect(() => {
    if (busca.length >= 2) {
      setResultadosBusca(buscarAjuda(busca))
    } else {
      setResultadosBusca([])
    }
  }, [busca])
  
  const handleVisualizarAjuda = (ajuda: ConteudoAjuda) => {
    setVisualizando(ajuda)
    setBusca("")
    setResultadosBusca([])
  }
  
  const voltarParaInicio = () => {
    setVisualizando(null)
  }

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    if (!newOpen) {
      // Reset ao fechar
      setVisualizando(null)
      setBusca("")
      setResultadosBusca([])
    }
  }
  
  return (
    <>
      {/* Botão de Trigger */}
      {variant === "sidebar" ? (
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-gray-300 hover:bg-gray-700 hover:text-white"
          title="Central de Ajuda"
          onClick={() => setOpen(true)}
        >
          <HelpCircle className="h-5 w-5" />
        </Button>
      ) : (
        <Button
          variant="default"
          size="icon"
          className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg bg-blue-600 hover:bg-blue-700 z-50"
          title="Central de Ajuda"
          onClick={() => setOpen(true)}
        >
          <HelpCircle className="h-7 w-7" />
        </Button>
      )}
      
      {/* Dialog Centralizado */}
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-2xl h-[85vh] max-h-[700px] p-0 flex flex-col gap-0">
          {/* Header Fixo */}
          <DialogHeader className="p-4 pb-3 border-b bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-t-lg shrink-0">
            <DialogTitle className="flex items-center gap-2 text-white text-lg">
              <BookOpen className="h-5 w-5" />
              Central de Ajuda
            </DialogTitle>
            
            {/* Campo de Busca */}
            <div className="relative mt-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-200" />
              <Input
                placeholder="Buscar ajuda..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="pl-10 bg-blue-700/50 border-blue-500 text-white placeholder:text-blue-200 focus:bg-blue-800/50"
              />
              {busca && (
                <button 
                  onClick={() => setBusca("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-200 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </DialogHeader>
          
          {/* Conteúdo com Scroll */}
          <ScrollArea className="flex-1">
            {/* Resultados da busca */}
            {resultadosBusca.length > 0 && (
              <div className="p-4">
                <h3 className="text-sm font-medium text-muted-foreground mb-3">
                  {resultadosBusca.length} resultado(s) encontrado(s)
                </h3>
                <div className="grid gap-2 md:grid-cols-2">
                  {resultadosBusca.map((resultado, idx) => (
                    <Card 
                      key={idx} 
                      className="cursor-pointer hover:bg-accent hover:border-primary transition-colors"
                      onClick={() => handleVisualizarAjuda(resultado)}
                    >
                      <CardHeader className="p-3">
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-sm line-clamp-1">{resultado.titulo}</CardTitle>
                          <Badge variant="outline" className="text-xs shrink-0">{resultado.modulo}</Badge>
                        </div>
                        <CardDescription className="text-xs line-clamp-2">
                          {resultado.descricao}
                        </CardDescription>
                      </CardHeader>
                    </Card>
                  ))}
                </div>
              </div>
            )}
            
            {/* Sem resultados de busca - mostrar conteúdo normal */}
            {resultadosBusca.length === 0 && !visualizando && (
              <div className="p-4">
                {/* Ajuda da página atual */}
                {conteudoAtual && (
                  <Card className="mb-4 border-blue-200 bg-blue-50">
                    <CardHeader className="p-3">
                      <div className="flex items-center gap-2">
                        <Lightbulb className="h-4 w-4 text-blue-600" />
                        <CardTitle className="text-sm text-blue-800">Ajuda desta página</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent className="p-3 pt-0">
                      <p className="text-sm font-medium mb-1">{conteudoAtual.titulo}</p>
                      <p className="text-xs text-muted-foreground mb-2">{conteudoAtual.descricao}</p>
                      <Button 
                        size="sm" 
                        variant="outline"
                        className="text-xs"
                        onClick={() => handleVisualizarAjuda(conteudoAtual)}
                      >
                        Ver guia completo
                        <ArrowRight className="ml-1 h-3 w-3" />
                      </Button>
                    </CardContent>
                  </Card>
                )}
                
                {/* Lista de módulos */}
                <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
                  <Home className="h-4 w-4" />
                  Todos os Modulos
                  {moduloAtual && (
                    <Badge variant="secondary" className="text-xs ml-2">
                      Voce esta em: {moduloAtual}
                    </Badge>
                  )}
                </h3>
                
                <Accordion 
                  type="single" 
                  collapsible 
                  className="w-full"
                  value={moduloExpandido}
                  onValueChange={setModuloExpandido}
                >
                  {modulos.map((modulo) => {
                    const isModuloAtual = modulo === moduloAtual
                    return (
                      <AccordionItem 
                        key={modulo} 
                        value={modulo}
                        className={isModuloAtual ? "border-blue-200 bg-blue-50/50 rounded-lg mb-1" : ""}
                      >
                        <AccordionTrigger className={`text-sm hover:no-underline ${isModuloAtual ? "text-blue-700 font-medium" : ""}`}>
                          <span className="flex items-center gap-2">
                            {modulo}
                            {isModuloAtual && (
                              <Badge variant="default" className="text-xs bg-blue-600">Atual</Badge>
                            )}
                          </span>
                        </AccordionTrigger>
                        <AccordionContent>
                          <div className="grid gap-1 pl-2 md:grid-cols-2">
                            {getPaginasPorModulo(modulo).map((pagina, idx) => (
                              <Button
                                key={idx}
                                variant="ghost"
                                size="sm"
                                className="w-full justify-start text-xs h-8"
                                onClick={() => handleVisualizarAjuda(pagina)}
                              >
                                <ChevronRight className="h-3 w-3 mr-1" />
                                {pagina.pagina}
                              </Button>
                            ))}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    )
                  })}
                </Accordion>
              </div>
            )}
            
            {/* Visualização de conteúdo específico */}
            {visualizando && (
              <div className="p-4">
                {/* Botão voltar */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={voltarParaInicio}
                  className="mb-3 -ml-2"
                >
                  <ChevronDown className="h-4 w-4 mr-1 rotate-90" />
                  Voltar
                </Button>
                
                {/* Título e descrição */}
                <div className="mb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="secondary">{visualizando.modulo}</Badge>
                    <ChevronRight className="h-3 w-3 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">{visualizando.pagina}</span>
                  </div>
                  <h2 className="text-lg font-bold">{visualizando.titulo}</h2>
                  <p className="text-sm text-muted-foreground mt-1">{visualizando.descricao}</p>
                </div>
                
                <Tabs defaultValue="guia" className="w-full">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="guia" className="text-xs">Passo a Passo</TabsTrigger>
                    <TabsTrigger value="campos" className="text-xs">Campos</TabsTrigger>
                    <TabsTrigger value="dicas" className="text-xs">Dicas</TabsTrigger>
                  </TabsList>
                  
                  {/* Guia Passo a Passo */}
                  <TabsContent value="guia" className="mt-3">
                    {/* Pré-requisitos */}
                    {visualizando.prerequisitos && visualizando.prerequisitos.length > 0 && (
                      <Card className="mb-4 border-amber-200 bg-amber-50">
                        <CardHeader className="p-3 pb-2">
                          <CardTitle className="text-sm flex items-center gap-2 text-amber-800">
                            <AlertCircle className="h-4 w-4" />
                            Antes de comecar
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="p-3 pt-0">
                          <p className="text-xs text-amber-700 mb-2">
                            Verifique se estes cadastros ja foram feitos:
                          </p>
                          <div className="space-y-2">
                            {visualizando.prerequisitos.map((prereq, idx) => (
                              <div key={idx} className="flex items-center justify-between bg-white p-2 rounded border border-amber-200">
                                <div>
                                  <p className="text-xs font-medium">{prereq.titulo}</p>
                                  <p className="text-xs text-muted-foreground">{prereq.descricao}</p>
                                </div>
                                <Link href={prereq.link}>
                                  <Button size="sm" variant="outline" className="text-xs h-7">
                                    Acessar
                                  </Button>
                                </Link>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    )}
                    
                    {/* Passos do Guia */}
                    {visualizando.guiaPasso && visualizando.guiaPasso.length > 0 ? (
                      <div className="space-y-3">
                        {visualizando.guiaPasso.map((passo) => (
                          <div key={passo.numero} className="flex gap-3">
                            <div className="flex-shrink-0">
                              <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-bold">
                                {passo.numero}
                              </div>
                            </div>
                            <div className="flex-1 pt-0.5">
                              <p className="text-sm font-medium">{passo.titulo}</p>
                              <p className="text-xs text-muted-foreground">{passo.descricao}</p>
                              {passo.dica && (
                                <p className="text-xs text-blue-600 mt-1 flex items-center gap-1">
                                  <Lightbulb className="h-3 w-3" />
                                  {passo.dica}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        Guia passo a passo nao disponivel para esta pagina.
                      </p>
                    )}
                  </TabsContent>
                  
                  {/* Campos */}
                  <TabsContent value="campos" className="mt-3">
                    {visualizando.campos && visualizando.campos.length > 0 ? (
                      <div className="grid gap-2 md:grid-cols-2">
                        {visualizando.campos.map((campo, idx) => (
                          <Card key={idx} className="overflow-hidden">
                            <CardHeader className="p-3 pb-2">
                              <div className="flex items-center justify-between">
                                <CardTitle className="text-sm">{campo.nome}</CardTitle>
                                {campo.obrigatorio ? (
                                  <Badge variant="destructive" className="text-xs">Obrigatorio</Badge>
                                ) : (
                                  <Badge variant="secondary" className="text-xs">Opcional</Badge>
                                )}
                              </div>
                            </CardHeader>
                            <CardContent className="p-3 pt-0">
                              <p className="text-xs text-muted-foreground">{campo.descricao}</p>
                              {campo.dica && (
                                <p className="text-xs text-blue-600 mt-1 flex items-center gap-1">
                                  <Lightbulb className="h-3 w-3" />
                                  {campo.dica}
                                </p>
                              )}
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        Descricao de campos nao disponivel para esta pagina.
                      </p>
                    )}
                  </TabsContent>
                  
                  {/* Dicas */}
                  <TabsContent value="dicas" className="mt-3">
                    {visualizando.dicasImportantes && visualizando.dicasImportantes.length > 0 ? (
                      <div className="grid gap-2 md:grid-cols-2">
                        {visualizando.dicasImportantes.map((dica, idx) => (
                          <div key={idx} className="flex gap-2 p-3 bg-green-50 rounded-lg border border-green-200">
                            <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0 mt-0.5" />
                            <p className="text-xs text-green-800">{dica}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        Nenhuma dica especial para esta pagina.
                      </p>
                    )}
                  </TabsContent>
                </Tabs>
              </div>
            )}
          </ScrollArea>
          
          {/* Rodapé Fixo */}
          <div className="p-3 border-t bg-muted/50 flex items-center justify-between shrink-0 rounded-b-lg">
            <p className="text-xs text-muted-foreground">
              Precisa de mais ajuda?
            </p>
            <Button size="sm" variant="outline" className="text-xs gap-1">
              <MessageCircle className="h-3 w-3" />
              Contatar Suporte
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
