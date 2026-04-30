"use client"

import React, { useState, useEffect, useCallback } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Loader2, Search, CheckCircle, XCircle } from "lucide-react"
import { 
  limparDocumento, 
  formatarDocumento, 
  validarDocumento, 
  detectarTipoDocumento,
  consultarCNPJ,
  type DadosCNPJ
} from "@/lib/utils/documento"
import { cn } from "@/lib/utils"

interface InputDocumentoProps {
  value: string
  onChange: (value: string, valido: boolean, dados?: DadosCNPJ) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  showConsulta?: boolean
  onConsultaCompleta?: (dados: DadosCNPJ) => void
  tipo?: "CPF" | "CNPJ" | "AMBOS"
  id?: string
  label?: string
}

export function InputDocumento({
  value,
  onChange,
  placeholder = "CPF ou CNPJ",
  disabled = false,
  className,
  showConsulta = true,
  onConsultaCompleta,
  tipo = "AMBOS",
  id,
  label,
}: InputDocumentoProps) {
  const [valorInterno, setValorInterno] = useState(value)
  const [valido, setValido] = useState<boolean | null>(null)
  const [consultando, setConsultando] = useState(false)
  const [tipoDoc, setTipoDoc] = useState<"CPF" | "CNPJ" | "INVALIDO">("INVALIDO")

  // Sincronizar valor externo
  useEffect(() => {
    if (value !== limparDocumento(valorInterno)) {
      setValorInterno(formatarDocumento(value))
    }
  }, [value])

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    let inputValue = e.target.value
    const docLimpo = limparDocumento(inputValue)
    
    // Limitar tamanho
    const maxLength = tipo === "CPF" ? 11 : tipo === "CNPJ" ? 14 : 14
    if (docLimpo.length > maxLength) return
    
    // Formatar enquanto digita
    const valorFormatado = formatarDocumento(docLimpo)
    setValorInterno(valorFormatado)
    
    // Detectar tipo
    const tipoDetectado = detectarTipoDocumento(docLimpo)
    setTipoDoc(tipoDetectado)
    
    // Validar quando completo
    if ((tipoDetectado === "CPF" && docLimpo.length === 11) || 
        (tipoDetectado === "CNPJ" && docLimpo.length === 14)) {
      const ehValido = validarDocumento(docLimpo)
      setValido(ehValido)
      onChange(docLimpo, ehValido)
    } else {
      setValido(null)
      onChange(docLimpo, false)
    }
  }, [onChange, tipo])

  const handleConsulta = async () => {
    if (tipoDoc !== "CNPJ" || !valido) return
    
    setConsultando(true)
    try {
      const dados = await consultarCNPJ(valorInterno)
      if (dados && onConsultaCompleta) {
        onConsultaCompleta(dados)
      }
    } catch (error) {
      console.error("[v0] Erro na consulta:", error)
    } finally {
      setConsultando(false)
    }
  }

  const getPlaceholder = () => {
    if (tipo === "CPF") return "000.000.000-00"
    if (tipo === "CNPJ") return "00.000.000/0000-00"
    return placeholder
  }

  const showBotaoConsulta = showConsulta && tipoDoc === "CNPJ" && valido === true

  return (
    <div className="relative">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium mb-1.5">
          {label}
        </label>
      )}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Input
            id={id}
            type="text"
            value={valorInterno}
            onChange={handleChange}
            placeholder={getPlaceholder()}
            disabled={disabled}
            className={cn(
              "pr-10",
              valido === true && "border-green-500 focus:border-green-500",
              valido === false && "border-red-500 focus:border-red-500",
              className
            )}
          />
          {valido !== null && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              {valido ? (
                <CheckCircle className="h-4 w-4 text-green-500" />
              ) : (
                <XCircle className="h-4 w-4 text-red-500" />
              )}
            </div>
          )}
        </div>
        
        {showBotaoConsulta && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleConsulta}
            disabled={consultando || disabled}
            title="Consultar CNPJ"
          >
            {consultando ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
          </Button>
        )}
      </div>
      
      {valido === false && (
        <p className="text-xs text-red-500 mt-1">
          {tipoDoc === "CPF" ? "CPF inválido" : tipoDoc === "CNPJ" ? "CNPJ inválido" : "Documento inválido"}
        </p>
      )}
      
      {tipoDoc !== "INVALIDO" && valido === true && (
        <p className="text-xs text-green-600 mt-1">
          {tipoDoc} válido
        </p>
      )}
    </div>
  )
}

/**
 * Componente de busca por documento
 * Permite buscar clientes/fornecedores por CPF ou CNPJ
 */
interface BuscaDocumentoProps {
  onBuscar: (documento: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

export function BuscaDocumento({
  onBuscar,
  placeholder = "Buscar por CPF/CNPJ...",
  disabled = false,
  className,
}: BuscaDocumentoProps) {
  const [valor, setValor] = useState("")
  const [buscando, setBuscando] = useState(false)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const docLimpo = limparDocumento(e.target.value)
    const valorFormatado = formatarDocumento(docLimpo)
    setValor(valorFormatado)
    
    // Buscar automaticamente quando tiver 11 (CPF) ou 14 (CNPJ) dígitos
    if (docLimpo.length === 11 || docLimpo.length === 14) {
      setBuscando(true)
      onBuscar(docLimpo)
      setTimeout(() => setBuscando(false), 500)
    }
  }

  return (
    <div className="relative">
      <Input
        type="text"
        value={valor}
        onChange={handleChange}
        placeholder={placeholder}
        disabled={disabled || buscando}
        className={cn("pr-10", className)}
      />
      <div className="absolute right-3 top-1/2 -translate-y-1/2">
        {buscando ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : (
          <Search className="h-4 w-4 text-muted-foreground" />
        )}
      </div>
    </div>
  )
}
