"use client"

import React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { createBrowserClient } from "@/lib/supabase"
import { User, Lock, Store } from "lucide-react"

interface LoginPDVDialogProps {
  open: boolean
  empresaId: string // ID da empresa que o usuario tem acesso
  empresaNome?: string // Nome da empresa para exibir
  onSuccess: (operador: any, filial: any) => void
}

export function LoginPDVDialog({ open, empresaId, empresaNome, onSuccess }: LoginPDVDialogProps) {
  const [nome, setNome] = useState("")
  const [senha, setSenha] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    
    if (!nome.trim()) {
      setError("Informe o nome do operador")
      return
    }
    
    if (!senha.trim()) {
      setError("Informe a senha")
      return
    }

    setLoading(true)

    try {
      const supabase = createBrowserClient()

      // Validar que empresa foi informada
      if (!empresaId) {
        setError("Empresa nao identificada. Faca login no sistema primeiro.")
        setLoading(false)
        return
      }

      // Buscar operadores da empresa
      const { data: operadoresEmpresa, error: errorOp } = await supabase
        .from("operadores")
        .select("*, filiais(id, nome, codigo), empresas(id, razao_social, nome_fantasia), usuario_email")
        .eq("empresa_id", empresaId) // IMPORTANTE: Validar empresa
        .eq("ativo", true)

      if (errorOp) {
        setError("Erro ao buscar operador")
        setLoading(false)
        return
      }
      
      // Filtrar por nome (case insensitive) e senha
      const nomeInput = nome.trim().toLowerCase()
      const operadores = operadoresEmpresa?.filter(op => 
        op.nome?.toLowerCase() === nomeInput && op.senha_pdv === senha.trim()
      ) || []

      if (operadores.length === 0) {
        // Verificar se o operador existe mas nao pertence a empresa
        const { data: todosOps } = await supabase
          .from("operadores")
          .select("id, nome, empresa_id, empresas(razao_social)")
          .eq("ativo", true)
        
        const opOutraEmpresa = todosOps?.find(op => 
          op.nome?.toLowerCase() === nomeInput
        )
        
        if (opOutraEmpresa) {
          // Operador existe mas pertence a outra empresa
          setError(`Operador nao cadastrado para esta empresa.${empresaNome ? ` Voce esta acessando: ${empresaNome}` : ""}`)
        } else {
          setError("Usuario ou senha incorretos")
        }
        setLoading(false)
        return
      }

      const operador = operadores[0]

      // Verificar se o operador tem filial cadastrada
      if (!operador.filial_id) {
        setError("Operador sem filial cadastrada. Solicite ao administrador.")
        setLoading(false)
        return
      }

      // Buscar dados completos da filial
      let filial = operador.filiais
      if (!filial) {
        const { data: filialData } = await supabase
          .from("filiais")
          .select("*")
          .eq("id", operador.filial_id)
          .single()
        filial = filialData
      }

      if (!filial) {
        setError("Filial do operador nao encontrada")
        setLoading(false)
        return
      }

      // Sucesso - passa operador e filial
      onSuccess(operador, filial)

    } catch (err) {
      console.error("[v0] Erro no login:", err)
      setError("Erro ao fazer login. Tente novamente.")
    } finally {
      setLoading(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70">
      <Card className="w-full max-w-md mx-4 shadow-2xl">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <Store className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl">Login do PDV</CardTitle>
          {empresaNome && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 mt-2">
              <p className="text-sm font-medium text-blue-800">{empresaNome}</p>
            </div>
          )}
          <CardDescription>
            Informe seu nome e senha para acessar o caixa
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            {/* Nome do Operador */}
            <div className="space-y-2">
              <Label htmlFor="nome" className="flex items-center gap-2">
                <User className="h-4 w-4" />
                Nome do Operador
              </Label>
              <Input
                id="nome"
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Digite seu nome"
                autoFocus
                autoComplete="off"
              />
            </div>

            {/* Senha */}
            <div className="space-y-2">
              <Label htmlFor="senha" className="flex items-center gap-2">
                <Lock className="h-4 w-4" />
                Senha
              </Label>
              <Input
                id="senha"
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="Digite sua senha"
                autoComplete="off"
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            <Button type="submit" className="w-full h-12 text-lg" disabled={loading}>
              {loading ? "Entrando..." : "Entrar"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
