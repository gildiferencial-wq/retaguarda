"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { RefreshCw, CheckCircle, XCircle, AlertCircle } from "lucide-react"

export default function SincronizarUsuariosPage() {
  const [loading, setLoading] = useState(false)
  const [resultado, setResultado] = useState<any>(null)

  const sincronizar = async () => {
    setLoading(true)
    setResultado(null)
    
    try {
      const res = await fetch("/api/auth/sincronizar-usuarios", {
        method: "POST"
      })
      const data = await res.json()
      setResultado(data)
    } catch (error: any) {
      setResultado({ error: error.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>Sincronizar Usuários</CardTitle>
            <CardDescription>
              Esta ferramenta cria os usuários existentes na tabela usuarios_sistema no Supabase Auth,
              permitindo que eles façam login no sistema.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-medium text-amber-800">Importante</p>
                  <p className="text-sm text-amber-700">
                    Os usuários que não têm senha cadastrada receberão a senha padrão: <strong>Mudar@123</strong>
                    <br />
                    Eles devem trocar a senha no primeiro acesso.
                  </p>
                </div>
              </div>
            </div>

            <Button 
              onClick={sincronizar} 
              disabled={loading}
              className="w-full"
              size="lg"
            >
              {loading ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Sincronizando...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Sincronizar Usuários com Auth
                </>
              )}
            </Button>

            {resultado && (
              <div className="space-y-4">
                {resultado.error ? (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <p className="text-red-800">Erro: {resultado.error}</p>
                  </div>
                ) : (
                  <>
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <p className="font-medium text-green-800">{resultado.mensagem}</p>
                      <p className="text-sm text-green-700">Total de usuários processados: {resultado.total}</p>
                    </div>

                    <div className="space-y-2">
                      <p className="font-medium">Resultados:</p>
                      {resultado.resultados?.map((r: any, i: number) => (
                        <div 
                          key={i} 
                          className={`flex items-center gap-2 p-2 rounded ${
                            r.status.includes("sucesso") || r.status.includes("já existe") 
                              ? "bg-green-50" 
                              : "bg-red-50"
                          }`}
                        >
                          {r.status.includes("sucesso") || r.status.includes("já existe") ? (
                            <CheckCircle className="h-4 w-4 text-green-600" />
                          ) : (
                            <XCircle className="h-4 w-4 text-red-600" />
                          )}
                          <span className="text-sm">
                            <strong>{r.email}</strong>: {r.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
