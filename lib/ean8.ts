/**
 * Calcula o digito verificador EAN-8
 * 
 * Regra: 
 * 1. Soma dos digitos nas posicoes impares (1a, 3a, 5a, 7a) da esquerda para direita
 * 2. Multiplica o resultado por 3
 * 3. Soma dos digitos nas posicoes pares (2a, 4a, 6a)
 * 4. Soma os dois resultados
 * 5. O digito e o que falta para o proximo multiplo de 10
 */
export function calcularDigitoEAN8(seteDigitos: string): string {
  if (seteDigitos.length !== 7 || !/^\d{7}$/.test(seteDigitos)) {
    throw new Error("Informe exatamente 7 digitos numericos")
  }

  const digits = seteDigitos.split("").map(Number)

  // Posicoes impares (1, 3, 5, 7) = indices 0, 2, 4, 6
  const somaImpares = digits[0] + digits[2] + digits[4] + digits[6]
  // Multiplica por 3
  const imparesX3 = somaImpares * 3
  // Posicoes pares (2, 4, 6) = indices 1, 3, 5
  const somaPares = digits[1] + digits[3] + digits[5]
  // Soma total
  const somaTotal = imparesX3 + somaPares
  // Digito verificador: o que falta para o proximo multiplo de 10
  const digito = (10 - (somaTotal % 10)) % 10

  return digito.toString()
}

/**
 * Gera um codigo de barras EAN-8 completo a partir do numero sequencial
 * O numero sequencial sera preenchido com zeros a esquerda para ter 7 digitos
 */
export function gerarEAN8(sequencial: number): string {
  const seteDigitos = sequencial.toString().padStart(7, "0")
  const digito = calcularDigitoEAN8(seteDigitos)
  return seteDigitos + digito
}

/**
 * Valida um codigo de barras EAN-8
 */
export function validarEAN8(ean8: string): boolean {
  if (ean8.length !== 8 || !/^\d{8}$/.test(ean8)) return false
  const seteDigitos = ean8.substring(0, 7)
  const digitoEsperado = calcularDigitoEAN8(seteDigitos)
  return ean8[7] === digitoEsperado
}
