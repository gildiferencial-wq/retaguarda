"use client"

// Banco de conteúdo de AutoAjuda do sistema
// Organizado por módulo/página com pré-requisitos, campos e guias

export interface CampoAjuda {
  nome: string
  descricao: string
  obrigatorio: boolean
  dica?: string
}

export interface PreRequisito {
  titulo: string
  descricao: string
  link: string
}

export interface PassoGuia {
  numero: number
  titulo: string
  descricao: string
  dica?: string
}

export interface ConteudoAjuda {
  modulo: string
  pagina: string
  titulo: string
  descricao: string
  icone?: string
  prerequisitos?: PreRequisito[]
  campos?: CampoAjuda[]
  guiaPasso?: PassoGuia[]
  dicasImportantes?: string[]
  videosRelacionados?: { titulo: string; url: string }[]
}

export const CONTEUDO_AJUDA: Record<string, ConteudoAjuda> = {
  // ==================== CADASTROS ====================
  
  "cadastros/produtos": {
    modulo: "Cadastros",
    pagina: "Produtos",
    titulo: "Cadastro de Produtos",
    descricao: "O cadastro de produtos é o coração do sistema. Aqui você registra todos os itens que sua empresa comercializa, incluindo informações fiscais, preços, estoque e muito mais.",
    prerequisitos: [
      {
        titulo: "Grupos",
        descricao: "Cadastre os grupos de produtos (ex: Bebidas, Alimentos, Limpeza)",
        link: "/cadastros/grupos"
      },
      {
        titulo: "Subgrupos", 
        descricao: "Cadastre os subgrupos dentro de cada grupo (ex: Refrigerantes, Sucos)",
        link: "/cadastros/subgrupos"
      },
      {
        titulo: "Seções",
        descricao: "Cadastre as seções para organização física (ex: Corredor 1, Prateleira A)",
        link: "/cadastros/secoes"
      },
      {
        titulo: "Unidades de Medida",
        descricao: "Cadastre as unidades (UN, KG, LT, CX, etc.)",
        link: "/cadastros/unidades"
      },
      {
        titulo: "CFOP",
        descricao: "Verifique se os CFOPs necessários estão cadastrados para operações fiscais",
        link: "/fiscal/cfop"
      }
    ],
    campos: [
      { nome: "Código", descricao: "Código interno do produto (gerado automaticamente ou manual)", obrigatorio: true },
      { nome: "Código de Barras (EAN)", descricao: "Código de barras do produto. Use o leitor ou digite manualmente", obrigatorio: false, dica: "Se não tiver código de barras, deixe em branco ou use código interno" },
      { nome: "Descrição", descricao: "Nome completo do produto como aparecerá nas vendas e notas fiscais", obrigatorio: true },
      { nome: "Descrição Reduzida", descricao: "Nome curto para exibição no PDV e etiquetas", obrigatorio: false },
      { nome: "Grupo", descricao: "Categoria principal do produto", obrigatorio: true },
      { nome: "Subgrupo", descricao: "Subcategoria dentro do grupo", obrigatorio: true },
      { nome: "Seção", descricao: "Localização física do produto na loja", obrigatorio: false },
      { nome: "Unidade", descricao: "Unidade de venda (UN, KG, LT, etc.)", obrigatorio: true },
      { nome: "Preço de Venda", descricao: "Preço que será cobrado do cliente", obrigatorio: true },
      { nome: "Preço de Custo", descricao: "Preço de aquisição/fabricação do produto", obrigatorio: false, dica: "Importante para cálculo de margem e lucro" },
      { nome: "NCM", descricao: "Nomenclatura Comum do Mercosul - código fiscal do produto", obrigatorio: true, dica: "Consulte a tabela NCM ou peça ao contador" },
      { nome: "CFOP", descricao: "Código Fiscal de Operações - define o tipo de operação", obrigatorio: true },
      { nome: "CST/CSOSN", descricao: "Código de Situação Tributária - define a tributação", obrigatorio: true },
      { nome: "Estoque Mínimo", descricao: "Quantidade mínima antes de gerar alerta", obrigatorio: false },
      { nome: "Estoque Máximo", descricao: "Quantidade máxima recomendada em estoque", obrigatorio: false }
    ],
    guiaPasso: [
      { numero: 1, titulo: "Verifique os pré-requisitos", descricao: "Antes de cadastrar produtos, certifique-se que Grupos, Subgrupos, Seções e Unidades já estão cadastrados." },
      { numero: 2, titulo: "Acesse Cadastros > Produtos", descricao: "No menu lateral, clique em CADASTROS e depois em Produtos." },
      { numero: 3, titulo: "Clique em Novo Produto", descricao: "Clique no botão 'Novo' ou '+' para abrir o formulário de cadastro." },
      { numero: 4, titulo: "Preencha os dados básicos", descricao: "Informe Código, Descrição, Grupo, Subgrupo e Unidade." },
      { numero: 5, titulo: "Informe os preços", descricao: "Digite o Preço de Custo e o Preço de Venda. O sistema calcula a margem automaticamente." },
      { numero: 6, titulo: "Configure dados fiscais", descricao: "Preencha NCM, CFOP e CST. Em caso de dúvida, consulte seu contador." },
      { numero: 7, titulo: "Salve o produto", descricao: "Clique em Salvar. O produto estará disponível para vendas e compras." }
    ],
    dicasImportantes: [
      "Sempre mantenha o cadastro atualizado com os preços corretos",
      "O código de barras facilita a venda no PDV",
      "Configure o estoque mínimo para receber alertas de reposição",
      "Os dados fiscais (NCM, CFOP, CST) são obrigatórios para emissão de NF-e"
    ]
  },

  "cadastros/clientes": {
    modulo: "Cadastros",
    pagina: "Clientes",
    titulo: "Cadastro de Clientes",
    descricao: "Cadastre seus clientes para vendas a prazo, emissão de notas fiscais e controle de relacionamento.",
    campos: [
      { nome: "Tipo Pessoa", descricao: "Física (CPF) ou Jurídica (CNPJ)", obrigatorio: true },
      { nome: "CPF/CNPJ", descricao: "Documento de identificação do cliente", obrigatorio: true, dica: "O sistema valida automaticamente" },
      { nome: "Nome/Razão Social", descricao: "Nome completo ou razão social da empresa", obrigatorio: true },
      { nome: "Nome Fantasia", descricao: "Apelido ou nome fantasia (para empresas)", obrigatorio: false },
      { nome: "Telefone", descricao: "Telefone principal de contato", obrigatorio: false },
      { nome: "Celular/WhatsApp", descricao: "Número do celular para contato rápido", obrigatorio: false },
      { nome: "E-mail", descricao: "E-mail para envio de notas e comunicações", obrigatorio: false },
      { nome: "CEP", descricao: "CEP do endereço - preenche cidade/estado automaticamente", obrigatorio: false },
      { nome: "Endereço", descricao: "Logradouro, número e complemento", obrigatorio: false },
      { nome: "Limite de Crédito", descricao: "Valor máximo para vendas a prazo", obrigatorio: false }
    ],
    guiaPasso: [
      { numero: 1, titulo: "Acesse Cadastros > Clientes", descricao: "No menu, clique em CADASTROS e depois em Clientes." },
      { numero: 2, titulo: "Clique em Novo Cliente", descricao: "Clique no botão 'Novo' para abrir o formulário." },
      { numero: 3, titulo: "Selecione o tipo de pessoa", descricao: "Escolha Pessoa Física (CPF) ou Jurídica (CNPJ)." },
      { numero: 4, titulo: "Informe o documento", descricao: "Digite o CPF ou CNPJ. O sistema valida automaticamente." },
      { numero: 5, titulo: "Preencha nome e contatos", descricao: "Informe nome, telefone, celular e e-mail." },
      { numero: 6, titulo: "Preencha o endereço", descricao: "Digite o CEP e os campos serão preenchidos. Complete número e complemento." },
      { numero: 7, titulo: "Salve o cliente", descricao: "Clique em Salvar. O cliente estará disponível para vendas." }
    ],
    dicasImportantes: [
      "O CPF/CNPJ é usado para identificar o cliente na NF-e",
      "Mantenha telefone e e-mail atualizados para comunicação",
      "O limite de crédito controla vendas a prazo (convênio)"
    ]
  },

  "cadastros/fornecedores": {
    modulo: "Cadastros",
    pagina: "Fornecedores",
    titulo: "Cadastro de Fornecedores",
    descricao: "Cadastre seus fornecedores para controle de compras, entrada de notas fiscais e gestão de pagamentos.",
    campos: [
      { nome: "CNPJ", descricao: "CNPJ do fornecedor", obrigatorio: true },
      { nome: "Razão Social", descricao: "Nome oficial da empresa", obrigatorio: true },
      { nome: "Nome Fantasia", descricao: "Nome comercial do fornecedor", obrigatorio: false },
      { nome: "Inscrição Estadual", descricao: "IE do fornecedor para operações fiscais", obrigatorio: false },
      { nome: "Telefone", descricao: "Telefone principal de contato", obrigatorio: false },
      { nome: "E-mail", descricao: "E-mail para pedidos e comunicação", obrigatorio: false },
      { nome: "Contato", descricao: "Nome do representante ou vendedor", obrigatorio: false },
      { nome: "Endereço", descricao: "Endereço completo do fornecedor", obrigatorio: false },
      { nome: "Prazo de Entrega", descricao: "Dias médios para entrega após pedido", obrigatorio: false },
      { nome: "Condição de Pagamento", descricao: "Forma de pagamento padrão", obrigatorio: false }
    ],
    guiaPasso: [
      { numero: 1, titulo: "Acesse Cadastros > Fornecedores", descricao: "No menu, clique em CADASTROS e depois em Fornecedores." },
      { numero: 2, titulo: "Clique em Novo Fornecedor", descricao: "Clique no botão 'Novo' para abrir o formulário." },
      { numero: 3, titulo: "Informe o CNPJ", descricao: "Digite o CNPJ. O sistema pode buscar dados automaticamente." },
      { numero: 4, titulo: "Complete os dados", descricao: "Preencha razão social, telefone, e-mail e endereço." },
      { numero: 5, titulo: "Configure condições", descricao: "Informe prazo de entrega e condição de pagamento padrão." },
      { numero: 6, titulo: "Salve o fornecedor", descricao: "Clique em Salvar. O fornecedor estará disponível para compras." }
    ],
    dicasImportantes: [
      "Mantenha o contato do representante atualizado",
      "O prazo de entrega ajuda no planejamento de compras",
      "Vincule produtos aos fornecedores para facilitar reposição"
    ]
  },

  "cadastros/grupos": {
    modulo: "Cadastros",
    pagina: "Grupos",
    titulo: "Cadastro de Grupos de Produtos",
    descricao: "Os grupos são as categorias principais dos produtos. Organize seus produtos em grupos para facilitar relatórios e buscas.",
    campos: [
      { nome: "Código", descricao: "Código do grupo (pode ser automático)", obrigatorio: true },
      { nome: "Descrição", descricao: "Nome do grupo (ex: Bebidas, Alimentos, Limpeza)", obrigatorio: true },
      { nome: "Margem Padrão", descricao: "Margem de lucro padrão para produtos deste grupo", obrigatorio: false }
    ],
    guiaPasso: [
      { numero: 1, titulo: "Planeje sua organização", descricao: "Antes de criar, pense em como quer organizar seus produtos (por tipo, departamento, etc.)." },
      { numero: 2, titulo: "Acesse Cadastros > Grupos", descricao: "No menu, clique em CADASTROS e depois em Grupos." },
      { numero: 3, titulo: "Crie os grupos principais", descricao: "Exemplos: Bebidas, Alimentos, Higiene, Limpeza, Padaria, Açougue." },
      { numero: 4, titulo: "Depois crie os Subgrupos", descricao: "Após criar grupos, crie subgrupos para cada um (ex: dentro de Bebidas: Refrigerantes, Sucos, Águas)." }
    ],
    dicasImportantes: [
      "Crie grupos antes de cadastrar produtos",
      "Use nomes claros e objetivos",
      "Não crie grupos muito específicos - use subgrupos para isso",
      "A margem padrão pode ser usada para sugestão de preços"
    ]
  },

  "cadastros/subgrupos": {
    modulo: "Cadastros",
    pagina: "Subgrupos",
    titulo: "Cadastro de Subgrupos de Produtos",
    descricao: "Os subgrupos são subdivisões dos grupos. Permitem uma organização mais detalhada dos produtos.",
    prerequisitos: [
      {
        titulo: "Grupos",
        descricao: "Cadastre primeiro os grupos de produtos",
        link: "/cadastros/grupos"
      }
    ],
    campos: [
      { nome: "Código", descricao: "Código do subgrupo (pode ser automático)", obrigatorio: true },
      { nome: "Descrição", descricao: "Nome do subgrupo (ex: Refrigerantes, Sucos)", obrigatorio: true },
      { nome: "Grupo", descricao: "Grupo ao qual o subgrupo pertence", obrigatorio: true }
    ],
    guiaPasso: [
      { numero: 1, titulo: "Verifique se o Grupo existe", descricao: "O subgrupo precisa estar vinculado a um grupo existente." },
      { numero: 2, titulo: "Acesse Cadastros > Subgrupos", descricao: "No menu, clique em CADASTROS e depois em Subgrupos." },
      { numero: 3, titulo: "Selecione o Grupo", descricao: "Escolha o grupo ao qual o subgrupo pertencerá." },
      { numero: 4, titulo: "Informe a descrição", descricao: "Digite o nome do subgrupo (ex: se o grupo é Bebidas, subgrupo pode ser Refrigerantes)." },
      { numero: 5, titulo: "Salve o subgrupo", descricao: "Clique em Salvar." }
    ],
    dicasImportantes: [
      "Sempre crie o Grupo antes do Subgrupo",
      "Use subgrupos para detalhamento (ex: Grupo: Bebidas, Subgrupo: Refrigerantes)",
      "Subgrupos ajudam em relatórios mais detalhados"
    ]
  },

  "cadastros/secoes": {
    modulo: "Cadastros",
    pagina: "Seções",
    titulo: "Cadastro de Seções",
    descricao: "As seções representam a localização física dos produtos na loja (corredores, prateleiras, departamentos).",
    campos: [
      { nome: "Código", descricao: "Código da seção", obrigatorio: true },
      { nome: "Descrição", descricao: "Nome da seção (ex: Corredor 1, Geladeira, Padaria)", obrigatorio: true }
    ],
    guiaPasso: [
      { numero: 1, titulo: "Mapeie sua loja", descricao: "Identifique as áreas/setores da sua loja." },
      { numero: 2, titulo: "Acesse Cadastros > Seções", descricao: "No menu, clique em CADASTROS e depois em Seções." },
      { numero: 3, titulo: "Crie as seções", descricao: "Exemplos: Corredor 1, Corredor 2, Refrigerados, Padaria, Açougue." },
      { numero: 4, titulo: "Vincule aos produtos", descricao: "Ao cadastrar produtos, selecione a seção onde ele fica localizado." }
    ],
    dicasImportantes: [
      "Seções ajudam na organização física da loja",
      "Útil para inventário por seção",
      "Facilita a localização de produtos pelos funcionários"
    ]
  },

  "cadastros/unidades": {
    modulo: "Cadastros",
    pagina: "Unidades",
    titulo: "Cadastro de Unidades de Medida",
    descricao: "Unidades de medida definem como os produtos são vendidos (por unidade, quilo, litro, caixa, etc.).",
    campos: [
      { nome: "Sigla", descricao: "Abreviação da unidade (UN, KG, LT, CX)", obrigatorio: true },
      { nome: "Descrição", descricao: "Nome completo (Unidade, Quilograma, Litro)", obrigatorio: true },
      { nome: "Permite Fração", descricao: "Se permite venda de quantidade quebrada (ex: 0,5 kg)", obrigatorio: false }
    ],
    guiaPasso: [
      { numero: 1, titulo: "Acesse Cadastros > Unidades", descricao: "No menu, clique em CADASTROS e depois em Unidades." },
      { numero: 2, titulo: "Verifique unidades existentes", descricao: "O sistema já vem com unidades padrão (UN, KG, LT, etc.)." },
      { numero: 3, titulo: "Crie novas se necessário", descricao: "Se precisar de uma unidade específica, clique em Novo." },
      { numero: 4, titulo: "Configure fração", descricao: "Marque 'Permite Fração' para produtos vendidos por peso (KG, G)." }
    ],
    dicasImportantes: [
      "UN = Unidade (produtos vendidos por peça)",
      "KG = Quilograma (produtos pesados)",
      "LT = Litro (líquidos)",
      "CX = Caixa (vendas por caixa fechada)",
      "FR = Fração (para receitas e produção)"
    ]
  },

  // ==================== CAIXA PDV ====================
  
  "caixa/abertura": {
    modulo: "Caixa PDV",
    pagina: "Abertura de Caixa",
    titulo: "Como Abrir o Caixa",
    descricao: "A abertura de caixa é o primeiro passo do dia. Informe o valor inicial em dinheiro para começar as vendas.",
    guiaPasso: [
      { numero: 1, titulo: "Acesse o Caixa PDV", descricao: "No menu lateral, clique em CAIXA PDV." },
      { numero: 2, titulo: "Sistema detecta caixa fechado", descricao: "Se não houver caixa aberto, aparecerá a tela de abertura." },
      { numero: 3, titulo: "Informe o valor inicial", descricao: "Digite o valor em dinheiro que está iniciando o caixa (fundo de troco)." },
      { numero: 4, titulo: "Confirme a abertura", descricao: "Clique em Abrir Caixa. O sistema registra data, hora e operador." },
      { numero: 5, titulo: "Pronto para vender", descricao: "O caixa está aberto. Você pode iniciar as vendas." }
    ],
    dicasImportantes: [
      "Sempre confira o valor físico antes de informar",
      "O valor de abertura aparecerá no fechamento",
      "Apenas um caixa pode estar aberto por operador"
    ]
  },

  "caixa/venda": {
    modulo: "Caixa PDV",
    pagina: "Realizar Venda",
    titulo: "Como Realizar uma Venda",
    descricao: "Passo a passo para registrar uma venda no PDV.",
    guiaPasso: [
      { numero: 1, titulo: "Com caixa aberto, inicie a venda", descricao: "A tela do PDV já está pronta para receber produtos." },
      { numero: 2, titulo: "Adicione produtos", descricao: "Use o leitor de código de barras, digite o código ou busque pelo nome." },
      { numero: 3, titulo: "Ajuste quantidade se necessário", descricao: "Clique na quantidade para alterar ou use F4 antes de bipar." },
      { numero: 4, titulo: "Finalize a venda", descricao: "Pressione F2 ou clique em Finalizar Venda." },
      { numero: 5, titulo: "Selecione forma de pagamento", descricao: "Escolha: Dinheiro, Cartão Débito, Cartão Crédito, PIX ou Convênio." },
      { numero: 6, titulo: "Confirme o pagamento", descricao: "Para dinheiro, informe o valor recebido. O sistema calcula o troco." },
      { numero: 7, titulo: "Venda concluída", descricao: "O cupom é impresso e a venda registrada." }
    ],
    dicasImportantes: [
      "F2 = Finalizar Venda",
      "F4 = Informar Quantidade",
      "F5 = Buscar Produto",
      "F8 = Cancelar Item",
      "F9 = Cancelar Venda",
      "Esc = Voltar/Fechar"
    ]
  },

  "caixa/fechamento": {
    modulo: "Caixa PDV",
    pagina: "Fechamento de Caixa",
    titulo: "Como Fechar o Caixa",
    descricao: "O fechamento de caixa é feito no final do dia. Confira os valores e finalize o expediente.",
    guiaPasso: [
      { numero: 1, titulo: "Acesse Fechar Caixa", descricao: "No menu do PDV ou F10, selecione Fechar Caixa." },
      { numero: 2, titulo: "Confira o resumo", descricao: "O sistema mostra: vendas por forma de pagamento, sangrias e valor esperado." },
      { numero: 3, titulo: "Informe valores conferidos", descricao: "Digite o valor físico de cada forma de pagamento." },
      { numero: 4, titulo: "Verifique diferenças", descricao: "O sistema mostra se há sobra ou falta de valores." },
      { numero: 5, titulo: "Adicione observações", descricao: "Se necessário, explique diferenças encontradas." },
      { numero: 6, titulo: "Confirme o fechamento", descricao: "Clique em Fechar Caixa. O sistema gera relatório." }
    ],
    dicasImportantes: [
      "Sempre conte o dinheiro físico antes de informar",
      "Sangrias reduzem o valor esperado em dinheiro",
      "Diferenças são registradas para controle gerencial"
    ]
  },

  // ==================== ESTOQUE ====================

  "estoque/posicao": {
    modulo: "Estoque",
    pagina: "Posição de Estoque",
    titulo: "Consultar Posição de Estoque",
    descricao: "Consulte a quantidade atual de produtos em estoque, com filtros por grupo, subgrupo e seção.",
    guiaPasso: [
      { numero: 1, titulo: "Acesse Estoque > Posição", descricao: "No menu, clique em ESTOQUE e depois em Posição de Estoque." },
      { numero: 2, titulo: "Use os filtros", descricao: "Filtre por grupo, subgrupo, seção ou busque por nome/código." },
      { numero: 3, titulo: "Analise as quantidades", descricao: "Veja estoque atual, estoque mínimo e status (normal, baixo, zerado)." },
      { numero: 4, titulo: "Exporte se necessário", descricao: "Use o botão Exportar para gerar relatório Excel." }
    ],
    dicasImportantes: [
      "Produtos em vermelho estão abaixo do estoque mínimo",
      "Clique no produto para ver movimentações",
      "O estoque é atualizado automaticamente com vendas e compras"
    ]
  },

  "estoque/movimentacoes": {
    modulo: "Estoque",
    pagina: "Movimentações",
    titulo: "Histórico de Movimentações",
    descricao: "Consulte todas as entradas e saídas de produtos do estoque.",
    guiaPasso: [
      { numero: 1, titulo: "Acesse Estoque > Movimentações", descricao: "No menu, clique em ESTOQUE e depois em Movimentações." },
      { numero: 2, titulo: "Selecione o período", descricao: "Defina data inicial e final para consulta." },
      { numero: 3, titulo: "Filtre por produto", descricao: "Busque um produto específico se desejar." },
      { numero: 4, titulo: "Analise os registros", descricao: "Veja entradas (compras, devoluções) e saídas (vendas, perdas)." }
    ],
    dicasImportantes: [
      "Entradas aparecem em verde (positivo)",
      "Saídas aparecem em vermelho (negativo)",
      "Cada movimentação mostra origem (venda, compra, ajuste)"
    ]
  },

  // ==================== INVENTÁRIO ====================

  "inventario/contagem": {
    modulo: "Inventário",
    pagina: "Contagem de Estoque",
    titulo: "Como Fazer Inventário",
    descricao: "O inventário é a contagem física dos produtos para ajustar o estoque no sistema.",
    guiaPasso: [
      { numero: 1, titulo: "Planeje o inventário", descricao: "Defina data, horário e equipe. Preferencialmente com loja fechada." },
      { numero: 2, titulo: "Exporte produtos", descricao: "Em Inventário, exporte a lista de produtos para o aplicativo de contagem." },
      { numero: 3, titulo: "Realize a contagem", descricao: "Use o app ou planilha para contar todos os produtos fisicamente." },
      { numero: 4, titulo: "Importe a contagem", descricao: "Importe o arquivo com as quantidades contadas." },
      { numero: 5, titulo: "Confira divergências", descricao: "O sistema mostra diferenças entre estoque sistema x contagem." },
      { numero: 6, titulo: "Aprove o inventário", descricao: "Após conferir, aprove para atualizar o estoque." }
    ],
    dicasImportantes: [
      "Faça backup antes de aprovar o inventário",
      "Produtos não contados mantém estoque atual",
      "O sistema zera e recadastra o estoque com a contagem aprovada"
    ]
  },

  // ==================== VENDAS ====================

  "vendas/pedidos": {
    modulo: "Vendas",
    pagina: "Pedidos de Venda",
    titulo: "Gerenciar Pedidos de Venda",
    descricao: "Crie e gerencie pedidos de venda para clientes, com controle de situação e faturamento.",
    prerequisitos: [
      {
        titulo: "Clientes",
        descricao: "Cadastre o cliente antes de criar o pedido",
        link: "/cadastros/clientes"
      },
      {
        titulo: "Produtos",
        descricao: "Os produtos devem estar cadastrados",
        link: "/cadastros/produtos"
      }
    ],
    guiaPasso: [
      { numero: 1, titulo: "Acesse Pedidos", descricao: "No menu, clique em VENDAS ou PEDIDOS." },
      { numero: 2, titulo: "Clique em Novo Pedido", descricao: "Clique no botão para criar novo pedido." },
      { numero: 3, titulo: "Selecione o cliente", descricao: "Busque e selecione o cliente do pedido." },
      { numero: 4, titulo: "Adicione produtos", descricao: "Busque produtos, informe quantidade e preço." },
      { numero: 5, titulo: "Revise o pedido", descricao: "Confira itens, quantidades e valores totais." },
      { numero: 6, titulo: "Salve o pedido", descricao: "Clique em Salvar. O pedido fica com status ABERTO." },
      { numero: 7, titulo: "Fature quando necessário", descricao: "Ao entregar/receber, fature o pedido para gerar NF." }
    ],
    dicasImportantes: [
      "Pedidos podem ser editados enquanto ABERTOS",
      "Faturar gera nota fiscal e baixa estoque",
      "Use o romaneio para organizar entregas"
    ]
  },

  // ==================== NOTAS FISCAIS ====================

  "notas-fiscais/emitir": {
    modulo: "Notas Fiscais",
    pagina: "Emitir NF-e",
    titulo: "Como Emitir Nota Fiscal Eletrônica",
    descricao: "Emita NF-e para vendas, devoluções e outras operações.",
    prerequisitos: [
      {
        titulo: "Certificado Digital",
        descricao: "A empresa precisa ter certificado digital configurado",
        link: "/configuracoes/empresa"
      },
      {
        titulo: "Produtos com dados fiscais",
        descricao: "Produtos precisam ter NCM, CFOP e CST cadastrados",
        link: "/cadastros/produtos"
      }
    ],
    guiaPasso: [
      { numero: 1, titulo: "Acesse Notas Fiscais > Emitir", descricao: "No menu, clique em NOTAS FISCAIS." },
      { numero: 2, titulo: "Selecione o tipo de operação", descricao: "Venda, Devolução, Transferência, etc." },
      { numero: 3, titulo: "Informe o destinatário", descricao: "Selecione o cliente/fornecedor." },
      { numero: 4, titulo: "Adicione os produtos", descricao: "Inclua os itens da nota com quantidades e valores." },
      { numero: 5, titulo: "Revise dados fiscais", descricao: "Confira CFOP, CST e impostos de cada item." },
      { numero: 6, titulo: "Transmita a NF-e", descricao: "Clique em Transmitir. O sistema envia à SEFAZ." },
      { numero: 7, titulo: "Aguarde autorização", descricao: "A nota fica autorizada ou rejeitada. Verifique status." }
    ],
    dicasImportantes: [
      "Notas rejeitadas mostram o motivo do erro",
      "Guarde o XML e DANFE por 5 anos",
      "Em contingência, a nota pode ser emitida offline",
      "Consulte seu contador para dúvidas fiscais"
    ]
  },

  // ==================== FINANCEIRO ====================

  "financeiro/contas-pagar": {
    modulo: "Financeiro",
    pagina: "Contas a Pagar",
    titulo: "Controle de Contas a Pagar",
    descricao: "Gerencie suas obrigações financeiras com fornecedores e despesas.",
    guiaPasso: [
      { numero: 1, titulo: "Acesse Financeiro > Contas a Pagar", descricao: "No menu, clique em FINANCEIRO e depois em Contas a Pagar." },
      { numero: 2, titulo: "Visualize pendências", descricao: "Veja contas em aberto, vencidas e a vencer." },
      { numero: 3, titulo: "Para incluir manualmente", descricao: "Clique em Novo para lançar despesa avulsa." },
      { numero: 4, titulo: "Para baixar/pagar", descricao: "Selecione a conta e clique em Baixar/Pagar." },
      { numero: 5, titulo: "Informe dados do pagamento", descricao: "Data, valor pago, conta bancária utilizada." }
    ],
    dicasImportantes: [
      "Contas de NF-e são geradas automaticamente",
      "Contas vencidas aparecem em destaque",
      "Use filtros para visualizar por período ou fornecedor"
    ]
  },

  "financeiro/contas-receber": {
    modulo: "Financeiro",
    pagina: "Contas a Receber",
    titulo: "Controle de Contas a Receber",
    descricao: "Gerencie os recebimentos de clientes e vendas a prazo.",
    guiaPasso: [
      { numero: 1, titulo: "Acesse Financeiro > Contas a Receber", descricao: "No menu, clique em FINANCEIRO e depois em Contas a Receber." },
      { numero: 2, titulo: "Visualize pendências", descricao: "Veja recebíveis em aberto, vencidos e a vencer." },
      { numero: 3, titulo: "Para receber", descricao: "Selecione a conta e clique em Receber/Baixar." },
      { numero: 4, titulo: "Informe dados do recebimento", descricao: "Data, valor recebido, forma de pagamento." }
    ],
    dicasImportantes: [
      "Vendas a prazo (convênio) geram contas automaticamente",
      "Acompanhe inadimplência pelo relatório",
      "Use filtros por cliente ou período"
    ]
  },

  // ==================== PRODUÇÃO ====================

  "producao/fichas-tecnicas": {
    modulo: "Produção",
    pagina: "Fichas Técnicas",
    titulo: "Cadastro de Fichas Técnicas / Receitas",
    descricao: "Cadastre receitas de produção com insumos, etapas de preparo e cálculo automático de custo.",
    prerequisitos: [
      {
        titulo: "Produtos (Insumos)",
        descricao: "Os ingredientes/matérias-primas devem estar cadastrados como produtos",
        link: "/cadastros/produtos"
      },
      {
        titulo: "Produto Final",
        descricao: "O produto que será fabricado deve estar cadastrado",
        link: "/cadastros/produtos"
      }
    ],
    campos: [
      { nome: "Produto", descricao: "Produto que será fabricado", obrigatorio: true },
      { nome: "Rendimento", descricao: "Quantidade produzida pela receita", obrigatorio: true },
      { nome: "Unidade Rendimento", descricao: "Unidade do rendimento (UN, KG, etc.)", obrigatorio: true },
      { nome: "Insumos", descricao: "Lista de ingredientes/matérias-primas", obrigatorio: true },
      { nome: "Quantidade Insumo", descricao: "Quantidade de cada ingrediente", obrigatorio: true },
      { nome: "Apontamento Final", descricao: "Se marcado, quantidade será informada na ordem de produção", obrigatorio: false },
      { nome: "Etapas", descricao: "Passos do modo de preparo", obrigatorio: false }
    ],
    guiaPasso: [
      { numero: 1, titulo: "Acesse Produção > Fichas Técnicas", descricao: "No menu, clique em PRODUÇÃO e depois em Fichas Técnicas." },
      { numero: 2, titulo: "Clique em Nova Ficha", descricao: "Clique no botão para criar nova receita." },
      { numero: 3, titulo: "Selecione o produto", descricao: "Escolha o produto que será fabricado." },
      { numero: 4, titulo: "Informe o rendimento", descricao: "Quantidade que a receita produz (ex: 10 UN, 5 KG)." },
      { numero: 5, titulo: "Adicione os insumos", descricao: "Inclua os ingredientes com suas quantidades." },
      { numero: 6, titulo: "Configure apontamento", descricao: "Marque 'Final' para insumos medidos na produção." },
      { numero: 7, titulo: "Adicione etapas (opcional)", descricao: "Descreva o modo de preparo passo a passo." },
      { numero: 8, titulo: "Salve a ficha técnica", descricao: "O sistema calcula automaticamente o custo unitário." }
    ],
    dicasImportantes: [
      "O custo unitário é calculado: (soma custos insumos) / rendimento",
      "Insumos com 'Final' marcado são informados na ordem de produção",
      "Use 'Atualizar Custos' para recalcular com preços atuais",
      "Etapas ajudam na padronização do processo"
    ]
  },

  "producao/ordens": {
    modulo: "Produção",
    pagina: "Ordens de Produção",
    titulo: "Gerenciar Ordens de Produção",
    descricao: "Crie e acompanhe ordens de produção baseadas nas fichas técnicas.",
    prerequisitos: [
      {
        titulo: "Fichas Técnicas",
        descricao: "A receita do produto deve estar cadastrada",
        link: "/producao/fichas-tecnicas"
      }
    ],
    guiaPasso: [
      { numero: 1, titulo: "Acesse Produção > Ordens", descricao: "No menu, clique em PRODUÇÃO e depois em Ordens de Produção." },
      { numero: 2, titulo: "Clique em Nova Ordem", descricao: "Clique no botão para criar nova ordem." },
      { numero: 3, titulo: "Selecione a ficha técnica", descricao: "Escolha qual produto será produzido." },
      { numero: 4, titulo: "Informe a quantidade", descricao: "Quantas unidades serão produzidas." },
      { numero: 5, titulo: "Inicie a produção", descricao: "O sistema reserva os insumos do estoque." },
      { numero: 6, titulo: "Finalize a produção", descricao: "Ao concluir, informe o rendimento real." },
      { numero: 7, titulo: "Sistema ajusta estoque", descricao: "Baixa insumos e dá entrada no produto fabricado." }
    ],
    dicasImportantes: [
      "Insumos com 'Final' serão solicitados na finalização",
      "O rendimento real pode ser diferente do previsto",
      "O sistema calcula custo real com base no consumo"
    ]
  },

  // ==================== CONFIGURAÇÕES ====================

  "configuracoes/empresa": {
    modulo: "Configurações",
    pagina: "Dados da Empresa",
    titulo: "Configurar Dados da Empresa",
    descricao: "Configure os dados cadastrais e fiscais da empresa.",
    campos: [
      { nome: "CNPJ", descricao: "CNPJ da empresa", obrigatorio: true },
      { nome: "Razão Social", descricao: "Nome oficial registrado", obrigatorio: true },
      { nome: "Nome Fantasia", descricao: "Nome comercial da empresa", obrigatorio: true },
      { nome: "Inscrição Estadual", descricao: "IE para operações estaduais", obrigatorio: true },
      { nome: "Regime Tributário", descricao: "Simples Nacional, Lucro Presumido, etc.", obrigatorio: true },
      { nome: "Endereço", descricao: "Endereço completo da empresa", obrigatorio: true },
      { nome: "Certificado Digital", descricao: "Certificado A1 para emissão de NF-e", obrigatorio: true }
    ],
    dicasImportantes: [
      "Dados incorretos podem invalidar notas fiscais",
      "O certificado digital tem validade de 1 ano (A1) ou 3 anos (A3)",
      "Alterações de regime tributário devem ser feitas pelo contador"
    ]
  },

  "configuracoes/usuarios": {
    modulo: "Configurações",
    pagina: "Usuários do Sistema",
    titulo: "Gerenciar Usuários",
    descricao: "Cadastre operadores e defina permissões de acesso ao sistema.",
    campos: [
      { nome: "Nome", descricao: "Nome completo do usuário", obrigatorio: true },
      { nome: "E-mail", descricao: "E-mail para login", obrigatorio: true },
      { nome: "Senha", descricao: "Senha de acesso", obrigatorio: true },
      { nome: "Perfil/Cargo", descricao: "Nível de acesso (Admin, Operador, etc.)", obrigatorio: true },
      { nome: "Módulos", descricao: "Módulos que o usuário pode acessar", obrigatorio: true }
    ],
    guiaPasso: [
      { numero: 1, titulo: "Acesse Configurações > Usuários", descricao: "No menu, acesse a área de usuários." },
      { numero: 2, titulo: "Clique em Novo Usuário", descricao: "Clique para cadastrar novo operador." },
      { numero: 3, titulo: "Preencha os dados", descricao: "Nome, e-mail e senha inicial." },
      { numero: 4, titulo: "Defina o perfil", descricao: "Escolha o nível de acesso do usuário." },
      { numero: 5, titulo: "Configure módulos", descricao: "Marque quais módulos o usuário pode acessar." },
      { numero: 6, titulo: "Salve o usuário", descricao: "O usuário receberá acesso com as permissões definidas." }
    ],
    dicasImportantes: [
      "Cada usuário deve ter seu próprio login",
      "Restrinja acesso a módulos sensíveis (Financeiro, Config)",
      "Operadores de caixa precisam apenas do módulo PDV"
    ]
  }
}

// Função para buscar conteúdo por rota/página atual
export function getAjudaPorRota(rota: string): ConteudoAjuda | null {
  // Normaliza a rota removendo barras iniciais e /app
  const rotaNormalizada = rota.replace(/^\/?(app\/)?/, "").replace(/\/$/, "")
  
  // Tenta encontrar correspondência direta
  if (CONTEUDO_AJUDA[rotaNormalizada]) {
    return CONTEUDO_AJUDA[rotaNormalizada]
  }
  
  // Tenta encontrar correspondência parcial
  for (const key of Object.keys(CONTEUDO_AJUDA)) {
    if (rotaNormalizada.includes(key) || key.includes(rotaNormalizada)) {
      return CONTEUDO_AJUDA[key]
    }
  }
  
  return null
}

// Função para buscar conteúdo por texto
export function buscarAjuda(termo: string): ConteudoAjuda[] {
  const termoLower = termo.toLowerCase()
  
  return Object.values(CONTEUDO_AJUDA).filter(ajuda => {
    return (
      ajuda.titulo.toLowerCase().includes(termoLower) ||
      ajuda.descricao.toLowerCase().includes(termoLower) ||
      ajuda.modulo.toLowerCase().includes(termoLower) ||
      ajuda.pagina.toLowerCase().includes(termoLower) ||
      ajuda.campos?.some(c => c.nome.toLowerCase().includes(termoLower) || c.descricao.toLowerCase().includes(termoLower)) ||
      ajuda.guiaPasso?.some(p => p.titulo.toLowerCase().includes(termoLower) || p.descricao.toLowerCase().includes(termoLower))
    )
  })
}

// Lista de todos os módulos
export function getModulos(): string[] {
  const modulos = new Set<string>()
  Object.values(CONTEUDO_AJUDA).forEach(ajuda => modulos.add(ajuda.modulo))
  return Array.from(modulos)
}

// Lista de páginas por módulo
export function getPaginasPorModulo(modulo: string): ConteudoAjuda[] {
  return Object.values(CONTEUDO_AJUDA).filter(ajuda => ajuda.modulo === modulo)
}
