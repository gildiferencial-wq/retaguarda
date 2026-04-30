"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  CheckCircle2,
  Package,
  AlertTriangle,
  Clock,
  Phone,
  Building2,
  User,
  ShoppingCart,
  Sparkles
} from "lucide-react"
import Image from "next/image"

interface Item {
  id: string
  produto_id: string
  descricao: string
  codigo: string
  unidade: string
  quantidade: number
  preco_unitario: number
  preco_total: number
  selecionado: boolean
  quantidade_selecionada: number
  produtos: {
    imagem_url: string | null
  } | null
}

interface Proposta {
  id: string
  numero_proposta: number
  titulo: string
  mensagem_personalizada: string
  status: string
  valor_total: number
  valor_selecionado: number
  data_validade: string
  validade_dias: number
  representantes: {
    id: number
    nome: string
    telefone: string
  }
  clientes: {
    id: number
    nome_razao_social: string
    fantasia?: string
  }
  empresas: {
    id: string
    razao_social: string
    nome_fantasia?: string
    logo_url: string | null
  }
}

interface Props {
  proposta: Proposta
  itens: Item[]
  expirada: boolean
  token: string
}

export default function PropostaClienteForm({ proposta, itens: itensIniciais, expirada, token }: Props) {
  const [itens, setItens] = useState(itensIniciais)
  const [assinando, setAssinando] = useState(false)
  const [assinado, setAssinado] = useState(proposta.status === "assinada" || proposta.status === "convertida")
  const [nomeAssinatura, setNomeAssinatura] = useState("")

  const toggleItem = (itemId: string) => {
    if (assinado || expirada) return
    
    setItens(prev => prev.map(item => {
      if (item.id === itemId) {
        const novoSelecionado = !item.selecionado
        return {
          ...item,
          selecionado: novoSelecionado,
          quantidade_selecionada: novoSelecionado ? item.quantidade : 0
        }
      }
      return item
    }))
  }

  const alterarQuantidade = (itemId: string, novaQtd: number) => {
    if (assinado || expirada) return
    
    setItens(prev => prev.map(item => {
      if (item.id === itemId) {
        const qtdFinal = Math.min(Math.max(0, novaQtd), item.quantidade)
        return {
          ...item,
          quantidade_selecionada: qtdFinal,
          selecionado: qtdFinal > 0
        }
      }
      return item
    }))
  }

  const itensSelecionados = itens.filter(i => i.selecionado)
  const valorSelecionado = itensSelecionados.reduce((sum, item) => {
    return sum + (item.preco_unitario * item.quantidade_selecionada)
  }, 0)

  const handleAssinar = async () => {
    if (!nomeAssinatura.trim()) {
      alert("Por favor, digite seu nome para confirmar")
      return
    }

    if (itensSelecionados.length === 0) {
      alert("Selecione pelo menos um item para confirmar o pedido")
      return
    }

    setAssinando(true)
    const supabase = createClient()

    try {
      // Atualizar itens selecionados
      for (const item of itens) {
        await supabase
          .from("propostas_representante_itens")
          .update({
            selecionado: item.selecionado,
            quantidade_selecionada: item.quantidade_selecionada
          })
          .eq("id", item.id)
      }

      // Atualizar proposta
      await supabase
        .from("propostas_representante")
        .update({
          status: "assinada",
          valor_selecionado: valorSelecionado,
          data_assinatura: new Date().toISOString(),
          nome_assinatura: nomeAssinatura,
          ip_assinatura: "", // Sera preenchido pelo servidor se necessario
          user_agent_assinatura: navigator.userAgent
        })
        .eq("id", proposta.id)

      setAssinado(true)
    } catch (error) {
      console.error("Erro ao assinar proposta:", error)
      alert("Erro ao confirmar. Tente novamente.")
    } finally {
      setAssinando(false)
    }
  }

  const diasRestantes = proposta.data_validade 
    ? Math.ceil((new Date(proposta.data_validade).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : proposta.validade_dias

  return (
    <div className="min-h-dvh bg-gradient-to-b from-emerald-50 to-white">
      {/* Header com Logo */}
      <header className="bg-white shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="flex items-center justify-center gap-3">
            {proposta.empresas?.logo_url ? (
              <div className="h-12 w-12 relative">
                <Image
                  src={proposta.empresas.logo_url}
                  alt={proposta.empresas.nome_fantasia || proposta.empresas.razao_social}
                  fill
                  className="object-contain rounded-lg"
                />
              </div>
            ) : (
              <div className="h-12 w-12 bg-emerald-100 rounded-lg flex items-center justify-center">
                <Building2 className="h-6 w-6 text-emerald-600" />
              </div>
            )}
            <div className="text-center">
              <h1 className="font-bold text-lg">{proposta.empresas?.nome_fantasia || proposta.empresas?.razao_social || "Proposta Comercial"}</h1>
              <p className="text-xs text-muted-foreground">Proposta #{proposta.numero_proposta}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-4">
        {/* Saudacao Personalizada */}
        <Card className="p-4 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="font-bold text-lg">Ola, {(proposta.clientes?.fantasia || proposta.clientes?.nome_razao_social)?.split(" ")[0]}!</p>
              <p className="text-sm text-white/90 mt-1">
                {proposta.mensagem_personalizada || "Preparamos uma proposta especial para voce! Confira os produtos abaixo e selecione os que deseja."}
              </p>
            </div>
          </div>
        </Card>

        {/* Status */}
        {expirada && !assinado && (
          <Card className="p-4 bg-red-50 border-red-200">
            <div className="flex items-center gap-3 text-red-700">
              <AlertTriangle className="h-5 w-5" />
              <div>
                <p className="font-medium">Proposta Expirada</p>
                <p className="text-sm">Esta proposta nao esta mais valida. Entre em contato com o representante.</p>
              </div>
            </div>
          </Card>
        )}

        {assinado && (
          <Card className="p-4 bg-green-50 border-green-200">
            <div className="flex items-center gap-3 text-green-700">
              <CheckCircle2 className="h-5 w-5" />
              <div>
                <p className="font-medium">Pedido Confirmado!</p>
                <p className="text-sm">Sua confirmacao foi recebida. Em breve entraremos em contato.</p>
              </div>
            </div>
          </Card>
        )}

        {!expirada && !assinado && (
          <Card className="p-3 bg-blue-50 border-blue-200">
            <div className="flex items-center gap-2 text-blue-700 text-sm">
              <Clock className="h-4 w-4" />
              <span>Valida por mais {diasRestantes} dia{diasRestantes !== 1 ? "s" : ""}</span>
            </div>
          </Card>
        )}

        {/* Lista de Produtos */}
        <div>
          <h2 className="font-bold mb-3 flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-emerald-600" />
            Produtos da Proposta
          </h2>
          
          <div className="space-y-3">
            {itens.map((item) => (
              <Card 
                key={item.id} 
                className={`p-3 transition-all ${
                  item.selecionado 
                    ? "border-emerald-400 bg-emerald-50/50 shadow-md" 
                    : "hover:bg-gray-50"
                } ${(assinado || expirada) ? "opacity-80" : "cursor-pointer"}`}
                onClick={() => !assinado && !expirada && toggleItem(item.id)}
              >
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={item.selecionado}
                    disabled={assinado || expirada}
                    className="mt-1"
                    onCheckedChange={() => toggleItem(item.id)}
                  />
                  
                  {item.produtos?.imagem_url ? (
                    <div className="w-14 h-14 relative rounded overflow-hidden flex-shrink-0">
                      <Image
                        src={item.produtos.imagem_url}
                        alt={item.descricao}
                        fill
                        className="object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-14 h-14 bg-gray-100 rounded flex items-center justify-center flex-shrink-0">
                      <Package className="h-6 w-6 text-gray-400" />
                    </div>
                  )}
                  
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">{item.descricao}</p>
                    <p className="text-xs text-muted-foreground">{item.codigo}</p>
                    
                    <div className="flex items-center justify-between mt-2">
                      <div>
                        <p className="text-xs text-muted-foreground">Preco unitario</p>
                        <p className="font-bold text-emerald-600">
                          R$ {item.preco_unitario.toFixed(2).replace(".", ",")}
                        </p>
                      </div>
                      
                      {item.selecionado && !assinado && !expirada && (
                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => alterarQuantidade(item.id, item.quantidade_selecionada - 1)}
                          >
                            -
                          </Button>
                          <Input
                            type="number"
                            value={item.quantidade_selecionada}
                            onChange={(e) => alterarQuantidade(item.id, Number(e.target.value))}
                            className="w-14 h-7 text-center text-sm"
                            min={0}
                            max={item.quantidade}
                          />
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => alterarQuantidade(item.id, item.quantidade_selecionada + 1)}
                          >
                            +
                          </Button>
                        </div>
                      )}
                      
                      {(assinado || !item.selecionado || expirada) && (
                        <div className="text-right">
                          <p className="text-xs text-muted-foreground">Qtde</p>
                          <p className="font-medium">
                            {assinado ? item.quantidade_selecionada : item.quantidade} {item.unidade}
                          </p>
                        </div>
                      )}
                    </div>
                    
                    {item.selecionado && (
                      <div className="mt-2 pt-2 border-t text-right">
                        <span className="text-sm text-muted-foreground">Subtotal: </span>
                        <span className="font-bold text-emerald-600">
                          R$ {(item.preco_unitario * item.quantidade_selecionada).toFixed(2).replace(".", ",")}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Total Selecionado */}
        {itensSelecionados.length > 0 && (
          <Card className="p-4 bg-gray-900 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">Total Selecionado</p>
                <p className="text-xs text-gray-500">{itensSelecionados.length} itens</p>
              </div>
              <p className="text-2xl font-bold">
                R$ {valorSelecionado.toFixed(2).replace(".", ",")}
              </p>
            </div>
          </Card>
        )}

        {/* Area de Assinatura */}
        {!assinado && !expirada && itensSelecionados.length > 0 && (
          <Card className="p-4 space-y-4">
            <div>
              <h3 className="font-bold mb-2">Confirmar Pedido</h3>
              <p className="text-sm text-muted-foreground">
                Ao confirmar, voce esta solicitando os itens selecionados acima. 
                O representante entrara em contato para finalizar os detalhes da entrega e pagamento.
              </p>
            </div>

            <div>
              <label className="text-sm font-medium">Digite seu nome completo para confirmar:</label>
              <Input
                placeholder="Seu nome completo"
                value={nomeAssinatura}
                onChange={(e) => setNomeAssinatura(e.target.value)}
                className="mt-1"
              />
            </div>

            <div className="text-xs text-muted-foreground p-3 bg-gray-50 rounded">
              <p className="font-medium mb-1">Termo de Responsabilidade:</p>
              <p>
                Ao clicar em "Assinar e Confirmar Pedido", declaro que estou ciente de que esta confirmacao 
                representa meu interesse nos produtos selecionados e autorizo o representante a dar 
                continuidade ao processo de venda.
              </p>
            </div>

            <Button
              className="w-full bg-emerald-500 hover:bg-emerald-600 h-12 text-lg"
              onClick={handleAssinar}
              disabled={assinando || !nomeAssinatura.trim()}
            >
              {assinando ? "Confirmando..." : "Assinar e Confirmar Pedido"}
            </Button>
          </Card>
        )}

        {/* Contato do Representante */}
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <User className="h-5 w-5 text-blue-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm text-muted-foreground">Seu representante</p>
              <p className="font-medium">{proposta.representantes?.nome}</p>
            </div>
            {proposta.representantes?.telefone && (
              <a
                href={`tel:${proposta.representantes.telefone}`}
                className="p-2 bg-green-100 rounded-full text-green-600"
              >
                <Phone className="h-5 w-5" />
              </a>
            )}
          </div>
        </Card>
      </main>

      {/* Footer */}
      <footer className="text-center py-6 text-xs text-muted-foreground">
        <p>Proposta gerada por {proposta.empresas?.nome_fantasia || proposta.empresas?.razao_social}</p>
      </footer>
    </div>
  )
}
