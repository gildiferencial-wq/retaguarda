"use client"

import React from "react"

import { useState, useRef, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"

interface LoginOperadorFormProps {
  empresaId: string
  caixaId: string
  onSuccess: (operador: any) => void
  onCancel: () => void
}

export function LoginOperadorForm({
  empresaId,
  caixaId,
  onSuccess,
  onCancel,
}: LoginOperadorFormProps) {
  const [codigo, setCodigo] = useState("")
  const [senha, setSenha] = useState("")
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState("")
  const codigoRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    codigoRef.current?.focus()
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro("")
    setLoading(true)

    const supabase = createClient()

    try {
      // Buscar operador pelo codigo OU nome (case insensitive)
      const { data: operadores, error } = await supabase
        .from("operadores")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .or(`codigo.ilike.${codigo},nome.ilike.${codigo}`)

      if (error || !operadores || operadores.length === 0) {
        setErro("Usuario ou senha invalidos")
        setLoading(false)
        return
      }

      // Verificar senha do operador encontrado
      const operador = operadores.find(op => op.senha_pdv === senha)
      
      if (!operador) {
        setErro("Usuario ou senha invalidos")
        setLoading(false)
        return
      }

      onSuccess(operador)
    } catch (err) {
      setErro("Erro ao fazer login")
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleLogin} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="codigo">Usuario</Label>
        <Input
          ref={codigoRef}
          id="codigo"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          placeholder="Codigo do operador"
          required
          autoComplete="off"
        />
      </div>
      
      <div className="space-y-2">
        <Label htmlFor="senha">Senha</Label>
        <Input
          id="senha"
          type="password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          placeholder="Senha do PDV"
          required
          autoComplete="off"
        />
      </div>
      
      {erro && (
        <p className="text-sm text-red-600 text-center">{erro}</p>
      )}
      
      <div className="flex gap-2 pt-2">
        <Button 
          type="button" 
          variant="outline" 
          onClick={onCancel}
          disabled={loading}
          className="flex-1 bg-transparent"
        >
          Cancelar
        </Button>
        <Button 
          type="submit" 
          disabled={loading}
          className="flex-1"
          style={{ backgroundColor: "#006699" }}
        >
          {loading ? "Entrando..." : "Entrar"}
        </Button>
      </div>
    </form>
  )
}
