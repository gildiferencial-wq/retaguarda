"use client"

import React from "react"

import { useState } from "react"
import { ArrowLeft, Bell, Mail, MessageSquare, AlertTriangle, Package, DollarSign, Users, Save } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface NotificacaoConfig {
  id: string
  titulo: string
  descricao: string
  icone: React.ElementType
  ativo: boolean
  email: boolean
  sistema: boolean
}

export default function NotificacoesPage() {
  const [salvando, setSalvando] = useState(false)
  const [emailNotificacoes, setEmailNotificacoes] = useState("")
  
  const [notificacoes, setNotificacoes] = useState<NotificacaoConfig[]>([
    {
      id: "estoque_baixo",
      titulo: "Estoque Baixo",
      descricao: "Alertar quando produtos atingirem o estoque mínimo",
      icone: Package,
      ativo: true,
      email: true,
      sistema: true,
    },
    {
      id: "venda_realizada",
      titulo: "Venda Realizada",
      descricao: "Notificar quando uma venda for concluída",
      icone: DollarSign,
      ativo: true,
      email: false,
      sistema: true,
    },
    {
      id: "conta_vencer",
      titulo: "Contas a Vencer",
      descricao: "Alertar sobre contas próximas do vencimento",
      icone: AlertTriangle,
      ativo: true,
      email: true,
      sistema: true,
    },
    {
      id: "conta_vencida",
      titulo: "Contas Vencidas",
      descricao: "Alertar sobre contas em atraso",
      icone: AlertTriangle,
      ativo: true,
      email: true,
      sistema: true,
    },
    {
      id: "novo_cliente",
      titulo: "Novo Cliente",
      descricao: "Notificar quando um novo cliente for cadastrado",
      icone: Users,
      ativo: false,
      email: false,
      sistema: true,
    },
    {
      id: "pedido_app",
      titulo: "Pedido via App",
      descricao: "Alertar quando um pedido for feito pelo app de vendas",
      icone: MessageSquare,
      ativo: true,
      email: true,
      sistema: true,
    },
  ])

  const toggleNotificacao = (id: string, campo: "ativo" | "email" | "sistema") => {
    setNotificacoes(prev =>
      prev.map(n =>
        n.id === id ? { ...n, [campo]: !n[campo] } : n
      )
    )
  }

  const salvarConfiguracoes = async () => {
    setSalvando(true)
    // Simular salvamento
    await new Promise(resolve => setTimeout(resolve, 1000))
    setSalvando(false)
    alert("Configurações salvas com sucesso!")
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Link href="/configuracoes">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex-1">
            <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
              <Bell className="h-8 w-8 text-yellow-500" />
              Notificações
            </h1>
            <p className="text-slate-600 mt-1">Configure alertas e avisos do sistema</p>
          </div>
          <Button onClick={salvarConfiguracoes} disabled={salvando}>
            <Save className="h-4 w-4 mr-2" />
            {salvando ? "Salvando..." : "Salvar"}
          </Button>
        </div>

        <Tabs defaultValue="alertas" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="alertas">Alertas do Sistema</TabsTrigger>
            <TabsTrigger value="email">Configurações de Email</TabsTrigger>
          </TabsList>

          <TabsContent value="alertas" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Tipos de Notificação</CardTitle>
                <CardDescription>
                  Configure quais eventos devem gerar notificações e como você deseja recebê-las
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {notificacoes.map((notificacao) => (
                  <div
                    key={notificacao.id}
                    className="flex items-start gap-4 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                  >
                    <div className="bg-primary/10 p-2 rounded-lg">
                      <notificacao.icone className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium">{notificacao.titulo}</h3>
                      <p className="text-sm text-muted-foreground">{notificacao.descricao}</p>
                      <div className="flex gap-6 mt-3">
                        <div className="flex items-center gap-2">
                          <Switch
                            id={`${notificacao.id}-ativo`}
                            checked={notificacao.ativo}
                            onCheckedChange={() => toggleNotificacao(notificacao.id, "ativo")}
                          />
                          <Label htmlFor={`${notificacao.id}-ativo`} className="text-sm">
                            Ativo
                          </Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch
                            id={`${notificacao.id}-sistema`}
                            checked={notificacao.sistema}
                            onCheckedChange={() => toggleNotificacao(notificacao.id, "sistema")}
                            disabled={!notificacao.ativo}
                          />
                          <Label htmlFor={`${notificacao.id}-sistema`} className="text-sm">
                            No Sistema
                          </Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch
                            id={`${notificacao.id}-email`}
                            checked={notificacao.email}
                            onCheckedChange={() => toggleNotificacao(notificacao.id, "email")}
                            disabled={!notificacao.ativo}
                          />
                          <Label htmlFor={`${notificacao.id}-email`} className="text-sm">
                            Por Email
                          </Label>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="email" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="h-5 w-5" />
                  Configurações de Email
                </CardTitle>
                <CardDescription>
                  Configure o endereço de email para receber as notificações
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email para Notificações</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="seu@email.com"
                    value={emailNotificacoes}
                    onChange={(e) => setEmailNotificacoes(e.target.value)}
                  />
                  <p className="text-sm text-muted-foreground">
                    Este email receberá todas as notificações marcadas como "Por Email"
                  </p>
                </div>

                <div className="pt-4 border-t">
                  <h3 className="font-medium mb-3">Resumo de Notificações por Email</h3>
                  <div className="space-y-2">
                    {notificacoes.filter(n => n.ativo && n.email).map((notificacao) => (
                      <div key={notificacao.id} className="flex items-center gap-2 text-sm">
                        <notificacao.icone className="h-4 w-4 text-muted-foreground" />
                        <span>{notificacao.titulo}</span>
                      </div>
                    ))}
                    {notificacoes.filter(n => n.ativo && n.email).length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        Nenhuma notificação por email configurada
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
