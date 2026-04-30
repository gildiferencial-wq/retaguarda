-- Criar tabela de usuários do sistema com vinculação a filial
CREATE TABLE IF NOT EXISTS public.usuarios_sistema_completo (
  id BIGSERIAL PRIMARY KEY,
  codigo INTEGER UNIQUE NOT NULL,
  nome_usuario TEXT NOT NULL,
  nome_acesso TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  loja_id BIGINT REFERENCES public.lojas_grupo(id),
  nivel_acesso INTEGER NOT NULL DEFAULT 1, -- 1: Operacional, 2: Administrativo, 3: Gerencial, 4: Diretoria
  ativo BOOLEAN DEFAULT true,
  bloqueado BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Criar tabela de permissões de menu
CREATE TABLE IF NOT EXISTS public.permissoes_menu (
  id BIGSERIAL PRIMARY KEY,
  usuario_id BIGINT REFERENCES public.usuarios_sistema_completo(id) ON DELETE CASCADE,
  menu_codigo INTEGER NOT NULL,
  menu_nome TEXT NOT NULL,
  indice INTEGER NOT NULL,
  perm_incluir BOOLEAN DEFAULT false,
  perm_alterar BOOLEAN DEFAULT false,
  perm_excluir BOOLEAN DEFAULT false,
  perm_consultar BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(usuario_id, menu_codigo)
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_usuarios_sistema_completo_codigo ON public.usuarios_sistema_completo(codigo);
CREATE INDEX IF NOT EXISTS idx_usuarios_sistema_completo_nome_acesso ON public.usuarios_sistema_completo(nome_acesso);
CREATE INDEX IF NOT EXISTS idx_usuarios_sistema_completo_loja ON public.usuarios_sistema_completo(loja_id);
CREATE INDEX IF NOT EXISTS idx_permissoes_menu_usuario ON public.permissoes_menu(usuario_id);

-- RLS
ALTER TABLE public.usuarios_sistema_completo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissoes_menu ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para usuarios_sistema_completo
DROP POLICY IF EXISTS "Permitir leitura para autenticados" ON public.usuarios_sistema_completo;
CREATE POLICY "Permitir leitura para autenticados" 
ON public.usuarios_sistema_completo FOR SELECT 
TO authenticated USING (true);

DROP POLICY IF EXISTS "Permitir inserção para autenticados" ON public.usuarios_sistema_completo;
CREATE POLICY "Permitir inserção para autenticados" 
ON public.usuarios_sistema_completo FOR INSERT 
TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir atualização para autenticados" ON public.usuarios_sistema_completo;
CREATE POLICY "Permitir atualização para autenticados" 
ON public.usuarios_sistema_completo FOR UPDATE 
TO authenticated USING (true);

DROP POLICY IF EXISTS "Permitir exclusão para autenticados" ON public.usuarios_sistema_completo;
CREATE POLICY "Permitir exclusão para autenticados" 
ON public.usuarios_sistema_completo FOR DELETE 
TO authenticated USING (true);

-- Políticas RLS para permissoes_menu
DROP POLICY IF EXISTS "Permitir leitura de permissões" ON public.permissoes_menu;
CREATE POLICY "Permitir leitura de permissões" 
ON public.permissoes_menu FOR SELECT 
TO authenticated USING (true);

DROP POLICY IF EXISTS "Permitir inserção de permissões" ON public.permissoes_menu;
CREATE POLICY "Permitir inserção de permissões" 
ON public.permissoes_menu FOR INSERT 
TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir atualização de permissões" ON public.permissoes_menu;
CREATE POLICY "Permitir atualização de permissões" 
ON public.permissoes_menu FOR UPDATE 
TO authenticated USING (true);

DROP POLICY IF EXISTS "Permitir exclusão de permissões" ON public.permissoes_menu;
CREATE POLICY "Permitir exclusão de permissões" 
ON public.permissoes_menu FOR DELETE 
TO authenticated USING (true);

-- Inserir menus disponíveis (baseado na imagem)
CREATE TABLE IF NOT EXISTS public.menus_disponiveis (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  indice INTEGER NOT NULL UNIQUE,
  categoria TEXT NOT NULL
);

INSERT INTO public.menus_disponiveis (nome, indice, categoria) VALUES
('Cad - Produtos', 11, 'Cadastros'),
('Cad - Seção', 12, 'Cadastros'),
('Cad - Grupos', 13, 'Cadastros'),
('Cad - SubGrupos', 14, 'Cadastros'),
('Cad - Consulta Geral', 21, 'Cadastros'),
('Cad - Família de Produtos', 22, 'Cadastros'),
('Cad - Alíquotas de Impostos', 15, 'Cadastros'),
('Cad - Unidades de Medidas', 16, 'Cadastros'),
('Cad - Empresa', 17, 'Cadastros'),
('Cad - Usuários do Sistema', 18, 'Cadastros'),
('Cad - Lojas do Grupo', 23, 'Cadastros'),
('Cad - Plano de Contas', 24, 'Cadastros'),
('Cad - Grupo Empresarial', 30, 'Cadastros'),
('Vnd - Clientes', 101, 'Vendas'),
('Vnd - Cartão de Crédito', 102, 'Vendas')
ON CONFLICT (indice) DO NOTHING;
