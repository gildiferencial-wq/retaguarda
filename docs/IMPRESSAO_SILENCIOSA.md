# Impressao Silenciosa de Cupons - Guia Completo

## Visao Geral

Este documento explica como configurar a impressao silenciosa de cupons (sem dialogo de impressao do Windows).

## Modo Recomendado: Pasta Local (File System API)

### Como Funciona

```
[PDV no Navegador] --salva arquivo--> [Pasta Local C:\Cupons] --monitora--> [PrintService] --imprime--> [Impressora]
```

1. O navegador salva o arquivo do cupom diretamente na pasta (ex: `C:\Cupons`)
2. O PrintService monitora essa pasta continuamente
3. Quando detecta um novo arquivo, envia para a impressora
4. O arquivo e removido apos a impressao

### Vantagens

- 100% silencioso - nenhum dialogo aparece
- Funciona offline - o PrintService e local
- Simples de configurar - uma unica vez
- Confiavel - usa APIs nativas do navegador

### Requisitos

- **Navegador**: Chrome 86+ ou Microsoft Edge 86+ (Firefox NAO suporta)
- **Sistema**: Windows 10/11, macOS ou Linux
- **PrintService**: Programa local para monitorar a pasta e imprimir

---

## Configuracao Passo a Passo

### 1. Configurar o PDV

1. Acesse o PDV
2. Clique no icone de engrenagem (Configuracoes)
3. Em "Modo de Impressao", selecione **"Pasta Local - File System API"**
4. Clique em **"Selecionar Pasta"**
5. Escolha ou crie uma pasta (ex: `C:\Cupons`)
6. Clique em "Selecionar Pasta" na janela do Windows
7. A permissao sera salva automaticamente

### 2. Instalar o PrintService

O PrintService e um programa que monitora a pasta e imprime os arquivos automaticamente.

**Opcao 1: Usar o PrintService do sistema**
- Nas configuracoes do PDV, selecione "PrintService - Impressao Automatica"
- Baixe e execute o instalador

**Opcao 2: Usar seu proprio programa**
- Qualquer programa que monitore uma pasta e imprima arquivos .txt funciona
- O arquivo contem texto puro formatado para impressora termica de 48 colunas

### 3. Testar a Configuracao

1. Nas configuracoes do PDV, clique em **"Testar Impressao"**
2. Um arquivo de teste sera criado na pasta
3. O PrintService deve imprimir automaticamente
4. Se funcionou, a configuracao esta completa!

---

## Detalhes Tecnicos

### Permissao do Navegador

- Na primeira vez, o navegador pede permissao para acessar a pasta
- A permissao fica salva no IndexedDB do navegador
- Se o navegador "esquecer" (raro), clique em "Reconectar Pasta"
- A permissao e por origem (dominio), nao por aba

### Formato do Arquivo

Os cupons sao salvos como arquivos de texto (.txt) com:
- Nome: `cupom_NNNNNNNNNN_TIMESTAMP.txt`
- Conteudo: Texto formatado para 48 colunas (impressora 80mm)
- Codificacao: UTF-8

Exemplo de nome: `cupom_0000000123_1712412345678.txt`

### Comandos ESC/POS (Opcional)

Para impressoras que suportam comandos binarios, o arquivo pode conter:
- Comandos de formatacao (negrito, tamanho)
- Corte de papel
- Abertura de gaveta
- QR Code

---

## Solucao de Problemas

### "Pasta nao configurada"
- Clique em "Selecionar Pasta" e escolha uma pasta

### "Precisa reconectar"
- O navegador perdeu a permissao (raro)
- Clique em "Reconectar Pasta"
- Ou selecione a pasta novamente

### "Permissao negada"
- Certifique-se de clicar no botao (nao e automatico)
- Tente fechar e reabrir o navegador
- Verifique se o Chrome/Edge esta atualizado

### "Arquivo nao imprime"
- Verifique se o PrintService esta rodando
- Verifique se a pasta monitorada e a mesma configurada no PDV
- Teste criando um arquivo .txt manualmente na pasta

### "Navegador nao suporta"
- Use Chrome 86+ ou Edge 86+
- Firefox NAO suporta File System Access API
- Safari tem suporte limitado

---

## Seguranca

- O navegador so tem acesso a pasta selecionada
- A permissao pode ser revogada nas configuracoes do navegador
- Os arquivos sao texto puro, sem dados sensiveis
- O PrintService roda localmente, sem conexao externa

---

## Comparacao com Outros Modos

| Modo | Silencioso | Requisitos | Complexidade |
|------|------------|------------|--------------|
| Pasta Local (File System) | Sim | Chrome/Edge, PrintService | Baixa |
| PrintService (Fila) | Sim | Servidor, PrintService | Media |
| Dialog do Navegador | Nao | Nenhum | Muito baixa |
| Chrome Kiosk | Sim | Chrome configurado | Media |
| USB/Serial ESC/POS | Sim | Impressora compativel | Alta |

---

## Codigo de Exemplo (para desenvolvedores)

```typescript
import { imprimirCupomViaPasta, verificarPastaConfigurada } from "@/lib/filesystem-printer"

// Verificar se esta configurado
const status = await verificarPastaConfigurada()
if (!status.configurada) {
  // Mostrar botao para configurar
}

// Imprimir cupom
const resultado = await imprimirCupomViaPasta(numeroCupom, conteudoCupom, "txt")
if (resultado.sucesso) {
  console.log("Cupom salvo:", resultado.nomeArquivo)
} else {
  console.error("Erro:", resultado.erro)
}
```
