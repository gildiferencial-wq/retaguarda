"use client"

import { Button } from "@/components/ui/button"
import { Printer, Loader2 } from "lucide-react"
import { createBrowserClient } from "@/lib/supabase/client"
import { useState } from "react"

interface BotaoImprimirProps {
  pedido: any
  itens: any[]
}

export function BotaoImprimir({ pedido, itens }: BotaoImprimirProps) {
  const [loading, setLoading] = useState(false)
  
  if (!pedido) return null
  
  const valorTotal = itens.reduce((acc, item) => acc + (item.valor_total || 0), 0)
  
  async function handleImprimir() {
    setLoading(true)
    try {
      const supabase = createBrowserClient()
      
      // Buscar empresa_id do usuário logado
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        alert("Usuário não autenticado")
        setLoading(false)
        return
      }
      
      // Tentar buscar empresa de usuarios_empresa ou company_users
      let empresaId: string | null = null
      
      const { data: usuarioEmpresa } = await supabase
        .from("usuarios_empresa")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()
      
      empresaId = usuarioEmpresa?.empresa_id || null
      
      // Fallback para company_users se nao encontrou
      if (!empresaId) {
        const { data: companyUser } = await supabase
          .from("company_users")
          .select("empresa_id")
          .eq("user_id", user.id)
          .maybeSingle()
        empresaId = companyUser?.empresa_id || null
      }
      
      // Se ainda nao encontrou, tentar do localStorage
      if (!empresaId) {
        const empresaStr = localStorage.getItem("empresa")
        if (empresaStr) {
          try {
            const empresaLocal = JSON.parse(empresaStr)
            empresaId = empresaLocal.id
          } catch {
            // ignorar
          }
        }
      }
      
      if (!empresaId) {
        alert("Empresa nao encontrada")
        setLoading(false)
        return
      }
      
      // Buscar dados da empresa do usuario logado
      const { data: empresa } = await supabase
        .from("empresas")
        .select("*")
        .eq("id", empresaId)
        .single()
      
      // Dados da empresa ou valores padrao
      const nomeEmpresa = empresa?.razao_social || empresa?.nome_fantasia || 'Empresa'
      const endereco = empresa ? `${empresa.logradouro || ''}, ${empresa.numero || ''} - ${empresa.bairro || ''} - ${empresa.cidade || ''}/${empresa.uf || ''} - CEP: ${empresa.cep || ''}` : 'Endereco nao cadastrado'
      const telefone = empresa?.telefone || empresa?.fone || ''
      const cnpj = empresa?.cnpj || ''
      const logoUrl = empresa?.logo_url || empresa?.logotipo || ''
      
      // Converter logo para base64 para garantir que apareca no PDF
      let logoBase64 = ''
      if (logoUrl) {
        try {
          const response = await fetch(logoUrl)
          const blob = await response.blob()
          logoBase64 = await new Promise<string>((resolve) => {
            const reader = new FileReader()
            reader.onloadend = () => resolve(reader.result as string)
            reader.readAsDataURL(blob)
          })
        } catch (err) {
          console.error("[v0] Erro ao converter logo para base64:", err)
        }
      }
      
      // Verificar se algum item tem desconto para mostrar ou ocultar a coluna
      const temDesconto = itens.some(item => (item.desconto_percentual || 0) > 0)
      
      const printWindow = window.open('', '_blank')
      if (printWindow) {
        
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>Pedido ${pedido.codigo}</title>
            <style>
              * { margin: 0; padding: 0; box-sizing: border-box; }
              body { font-family: 'Segoe UI', Arial, sans-serif; padding: 20px; color: #1e293b; }
              .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #3b82f6; padding-bottom: 20px; margin-bottom: 20px; }
              .logo-section { display: flex; align-items: center; gap: 15px; }
              .logo { width: 80px; height: 80px; border-radius: 12px; object-fit: contain; }
              .logo-placeholder { width: 80px; height: 80px; background: linear-gradient(135deg, #334155 0%, #1e293b 100%); border-radius: 12px; display: flex; align-items: center; justify-content: center; }
              .logo-placeholder svg { width: 40px; height: 40px; }
              .company-info h1 { font-size: 22px; color: #1e40af; margin-bottom: 5px; }
              .company-info p { font-size: 12px; color: #64748b; }
              .pedido-info { text-align: right; }
              .pedido-numero { font-size: 14px; color: #64748b; }
              .pedido-codigo { font-size: 20px; font-weight: bold; color: #1e40af; }
              .pedido-data { font-size: 12px; color: #64748b; margin-top: 5px; }
              .section { background: #f8fafc; border-radius: 8px; padding: 15px; margin-bottom: 15px; }
              .section-title { font-size: 12px; font-weight: 600; color: #3b82f6; text-transform: uppercase; margin-bottom: 10px; }
              .cliente-nome { font-size: 16px; font-weight: 600; color: #1e293b; }
              .cliente-doc { font-size: 13px; color: #64748b; }
              .info-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-bottom: 20px; }
              .info-item label { font-size: 11px; color: #64748b; display: block; }
              .info-item span { font-size: 14px; font-weight: 500; color: #1e293b; }
              table { width: 100%; border-collapse: collapse; margin-top: 10px; }
              th { background: #1e40af; color: white; padding: 10px 8px; text-align: left; font-size: 11px; font-weight: 600; }
              th:last-child, th:nth-child(3), th:nth-child(4), th:nth-child(5), th:nth-child(6) { text-align: right; }
              td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; font-size: 12px; }
              td:last-child, td:nth-child(3), td:nth-child(4), td:nth-child(5), td:nth-child(6) { text-align: right; }
              tr:nth-child(even) { background: #f8fafc; }
              .total-section { display: flex; justify-content: flex-end; margin-top: 20px; }
              .total-box { background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%); color: white; padding: 15px 30px; border-radius: 8px; text-align: right; }
              .total-label { font-size: 12px; opacity: 0.9; }
              .total-value { font-size: 24px; font-weight: bold; }
              .footer { margin-top: 30px; padding-top: 15px; border-top: 1px solid #e2e8f0; text-align: center; }
              .footer p { font-size: 11px; color: #94a3b8; }
              .obs-section { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin-top: 15px; border-radius: 0 8px 8px 0; }
              .obs-title { font-size: 11px; font-weight: 600; color: #92400e; }
              .obs-text { font-size: 12px; color: #78350f; margin-top: 5px; }
              @media print { body { padding: 0; } }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="logo-section">
                ${logoBase64 ? `<img src="${logoBase64}" class="logo" alt="Logo" />` : logoUrl ? `<img src="${logoUrl}" class="logo" alt="Logo" crossorigin="anonymous" />` : `
                <div class="logo-placeholder">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="3"></circle>
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                  </svg>
                </div>
                `}
                <div class="company-info">
                  <h1>${nomeEmpresa}</h1>
                  <p>${endereco}</p>
                  <p>${telefone ? `Tel: ${telefone} | ` : ''}${cnpj ? `CNPJ: ${cnpj}` : ''}</p>
                </div>
              </div>
              <div class="pedido-info">
                <div class="pedido-numero">PEDIDO DE VENDA</div>
                <div class="pedido-codigo">${pedido.codigo}</div>
                <div class="pedido-data">${new Date(pedido.data_pedido).toLocaleDateString('pt-BR')}</div>
              </div>
            </div>
            
            <div class="section">
              <div class="section-title">Dados do Cliente</div>
              <div class="cliente-nome">${pedido.clientes?.codigo || ''} ${pedido.clientes?.nome_razao_social || '-'}</div>
              <div class="cliente-doc">CNPJ/CPF: ${pedido.clientes?.cpf_cnpj || '-'}</div>
            </div>
            
            <div class="info-grid">
              <div class="info-item">
                <label>Representante</label>
                <span>${pedido.representantes?.nome || '-'}</span>
              </div>
              <div class="info-item">
                <label>Prazo de Pagamento</label>
                <span>${pedido.prazo_pagamento || 30} Dias</span>
              </div>
              <div class="info-item">
                <label>Previsao de Entrega</label>
                <span>${pedido.previsao_entrega ? new Date(pedido.previsao_entrega).toLocaleDateString('pt-BR') : '-'}</span>
              </div>
            </div>
            
            <div class="section">
              <div class="section-title">Itens do Pedido</div>
              <table>
                <thead>
                  <tr>
                    <th>Codigo</th>
                    <th>Descricao</th>
                    <th>Qtd</th>
                    <th>Preco Unit.</th>
                    ${temDesconto ? '<th>Desc.%</th>' : ''}
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${itens.map(item => `
                    <tr>
                      <td>${item.codigo_produto || ''}</td>
                      <td>${item.descricao || ''}</td>
                      <td>${item.quantidade_pedido?.toFixed(2) || item.quantidade?.toFixed(2) || '0.00'}</td>
                      <td>R$ ${item.preco_unitario?.toFixed(2) || '0.00'}</td>
                      ${temDesconto ? `<td>${item.desconto_percentual?.toFixed(2) || '0.00'}%</td>` : ''}
                      <td>R$ ${item.valor_total?.toFixed(2) || '0.00'}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            
            ${pedido.observacao ? `
              <div class="obs-section">
                <div class="obs-title">OBSERVACOES</div>
                <div class="obs-text">${pedido.observacao}</div>
              </div>
            ` : ''}
            
            <div class="total-section">
              <div class="total-box">
                <div class="total-label">VALOR TOTAL DO PEDIDO</div>
                <div class="total-value">R$ ${valorTotal.toFixed(2)}</div>
              </div>
            </div>
            
            <div class="footer">
              <p>Documento gerado em ${new Date().toLocaleString('pt-BR')} | Sistema Retaguarda v1.0.0</p>
            </div>
          </body>
          </html>
        `)
        printWindow.document.close()
        printWindow.print()
      }
    } catch (error) {
      console.error("[v0] Erro ao buscar dados da empresa:", error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button 
      variant="outline" 
      className="gap-2 bg-white"
      onClick={handleImprimir}
      disabled={loading}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
      Imprimir
    </Button>
  )
}
