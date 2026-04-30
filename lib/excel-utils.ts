import * as XLSX from "xlsx"

export function gerarExcel(headers: string[], rows: (string | number)[][], filename: string) {
  // Criar worksheet com headers e dados
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows])
  
  // Ajustar largura das colunas
  const colWidths = headers.map((header, i) => {
    const maxLength = Math.max(
      header.length,
      ...rows.map(row => String(row[i] || "").length)
    )
    return { wch: Math.min(maxLength + 2, 50) }
  })
  ws["!cols"] = colWidths
  
  // Criar workbook
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, "Dados")
  
  // Gerar arquivo e fazer download
  XLSX.writeFile(wb, `${filename}.xlsx`)
}

export function lerExcel(file: File): Promise<Record<string, any>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: "array" })
        const sheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[sheetName]
        
        // Converter para JSON com headers automáticos
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: "" })
        
        // Normalizar nomes das colunas (lowercase, sem espaços, etc.)
        const normalizedData = jsonData.map((row: any) => {
          const normalizedRow: Record<string, any> = {}
          for (const key of Object.keys(row)) {
            // Normaliza: lowercase, remove espaços, acentos e caracteres especiais
            const normalizedKey = key
              .toLowerCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .replace(/\s+/g, "_")
              .replace(/[^a-z0-9_]/g, "")
            normalizedRow[normalizedKey] = row[key]
          }
          return normalizedRow
        })
        
        resolve(normalizedData)
      } catch (error) {
        reject(error)
      }
    }
    
    reader.onerror = () => reject(new Error("Erro ao ler arquivo"))
    reader.readAsArrayBuffer(file)
  })
}
