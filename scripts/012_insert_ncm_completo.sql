-- Inserir códigos NCM mais utilizados em supermercados
-- Organizado por categorias de produtos

-- ============================================
-- ALIMENTOS E BEBIDAS
-- ============================================

-- Carnes e derivados
INSERT INTO ncm (codigo, descricao) VALUES 
('0201.10.00', 'Carnes de bovino frescas ou refrigeradas - em carcaças ou meias-carcaças'),
('0201.20.00', 'Carnes de bovino frescas ou refrigeradas - outros cortes não desossados'),
('0201.30.00', 'Carnes de bovino frescas ou refrigeradas - desossadas'),
('0202.10.00', 'Carnes de bovino congeladas - em carcaças ou meias-carcaças'),
('0202.20.00', 'Carnes de bovino congeladas - outros cortes não desossados'),
('0202.30.00', 'Carnes de bovino congeladas - desossadas'),
('0203.11.00', 'Carnes de suíno frescas ou refrigeradas - carcaças e meias-carcaças'),
('0203.12.00', 'Carnes de suíno frescas ou refrigeradas - pernas, pás e respectivos pedaços, não desossados'),
('0203.19.00', 'Carnes de suíno frescas ou refrigeradas - outras'),
('0207.11.00', 'Carnes e miudezas, comestíveis, frescas ou refrigeradas, de galos e de galinhas - não cortadas em pedaços'),
('0207.12.00', 'Carnes e miudezas, comestíveis, frescas ou refrigeradas, de galos e de galinhas - cortadas em pedaços'),
('0207.14.00', 'Carnes e miudezas, comestíveis, congeladas, de galos e de galinhas - não cortadas em pedaços'),
('0210.11.00', 'Carnes e miudezas, comestíveis, salgadas - pernas, pás e respectivos pedaços, não desossados'),
('1601.00.00', 'Enchidos (salsichas, linguiças) e produtos semelhantes, de carne, miudezas ou de sangue');

-- Peixes e frutos do mar
INSERT INTO ncm (codigo, descricao) VALUES
('0302.11.00', 'Peixes vivos, ornamentais - de água doce'),
('0303.14.00', 'Peixes congelados - Atuns-brancos (Thunnus alalunga)'),
('0304.31.00', 'Filés de peixes e outra carne de peixes - tilápias'),
('0306.16.00', 'Crustáceos congelados - camarões de água fria'),
('0307.43.00', 'Moluscos - lulas e potas, congeladas');

-- Leite e laticínios
INSERT INTO ncm (codigo, descricao) VALUES
('0401.10.10', 'Leite não concentrado, não adicionado de açúcar nem de outros edulcorantes - com um teor, em peso, de matérias gordas, não superior a 1%'),
('0401.20.10', 'Leite não concentrado, não adicionado de açúcar nem de outros edulcorantes - com um teor, em peso, de matérias gordas, superior a 1% mas não superior a 6%'),
('0402.10.10', 'Leite em pó, em blocos ou em formas semelhantes - não superior a 1,5%'),
('0402.21.10', 'Leite em pó, em blocos ou em formas semelhantes, sem adição de açúcar - superior a 1,5%'),
('0403.10.00', 'Iogurtes'),
('0403.90.00', 'Leitelho, leite e creme de leite coalhados, quefir e outros'),
('0405.10.00', 'Manteiga'),
('0406.10.00', 'Queijos frescos (não curados), incluindo o queijo de soro de leite, e requeijão'),
('0406.20.00', 'Queijos ralados ou em pó, de qualquer tipo'),
('0406.30.00', 'Queijos fundidos, exceto ralados ou em pó'),
('0406.40.00', 'Queijos de pasta mofada e outros queijos que apresentem veios obtidos utilizando Penicillium roqueforti'),
('0406.90.90', 'Outros queijos');

-- Ovos
INSERT INTO ncm (codigo, descricao) VALUES
('0407.11.00', 'Ovos de aves, com casca, frescos, conservados ou cozidos - de galinhas'),
('0407.19.00', 'Ovos de aves, com casca, frescos, conservados ou cozidos - outros'),
('0407.90.00', 'Ovos de aves, sem casca, e gemas de ovos');

-- Frutas e vegetais frescos
INSERT INTO ncm (codigo, descricao) VALUES
('0702.00.00', 'Tomates, frescos ou refrigerados'),
('0703.10.00', 'Cebolas e alhos silvestres, frescos ou refrigerados'),
('0704.10.00', 'Couves-flores e brócolos, frescos ou refrigerados'),
('0705.11.00', 'Alfaces repollhudas, frescas ou refrigeradas'),
('0707.00.00', 'Pepinos e pepininhos (conserva), frescos ou refrigerados'),
('0709.60.00', 'Pimentões e pimentos dos géneros Capsicum ou Pimenta, frescos ou refrigerados'),
('0803.10.00', 'Bananas-da-terra, frescas ou secas'),
('0803.90.00', 'Bananas, exceto bananas-da-terra, frescas ou secas'),
('0804.50.00', 'Goiabas, mangas e mangostões, frescos ou secos'),
('0805.10.00', 'Laranjas, frescas ou secas'),
('0805.20.00', 'Tangerinas (incluindo as mandarinas e as clementinas), frescas ou secas'),
('0805.40.00', 'Toranjas e pomelos, frescos ou secos'),
('0805.50.00', 'Limões (Citrus limon, Citrus limonum) e limas (Citrus aurantifolia, Citrus latifolia), frescos ou secos'),
('0806.10.00', 'Uvas frescas'),
('0807.11.00', 'Melancias, frescas'),
('0807.19.00', 'Melões e mamões (papaias), frescos'),
('0808.10.00', 'Maçãs, frescas'),
('0809.10.00', 'Damascos, frescos'),
('0809.30.00', 'Pêssegos, incluindo as nectarinas, frescos'),
('0810.10.00', 'Morangos, frescos'),
('0810.90.10', 'Caquis, frescos'),
('0810.90.20', 'Maracujás, frescos');

-- Cereais e grãos
INSERT INTO ncm (codigo, descricao) VALUES
('1001.11.00', 'Trigo duro - para semeadura'),
('1001.91.00', 'Outros trigos - para semeadura'),
('1001.99.00', 'Outros trigos - outros'),
('1003.10.00', 'Cevada - para semeadura'),
('1005.10.00', 'Milho - para semeadura'),
('1005.90.00', 'Milho - outro'),
('1006.10.00', 'Arroz com casca (arroz paddy)'),
('1006.20.00', 'Arroz descascado (arroz cargo ou castanho)'),
('1006.30.00', 'Arroz semibranqueado ou branqueado, mesmo polido ou brunido'),
('1006.40.00', 'Arroz quebrado'),
('1008.21.00', 'Painço - para semeadura'),
('1008.29.00', 'Painço - outro'),
('1008.50.00', 'Quinoa (Chenopodium quinoa)');

-- Farinhas e massas
INSERT INTO ncm (codigo, descricao) VALUES
('1101.00.10', 'Farinha de trigo'),
('1102.20.00', 'Farinha de milho'),
('1103.11.00', 'Grumos e sêmolas de trigo'),
('1103.13.00', 'Grumos e sêmolas de milho'),
('1104.19.00', 'Grãos de cereais trabalhados de outro modo - outros'),
('1902.11.00', 'Massas alimentícias não cozidas, nem recheadas, nem preparadas de outro modo - contendo ovos'),
('1902.19.00', 'Massas alimentícias não cozidas, nem recheadas, nem preparadas de outro modo - outras'),
('1902.20.00', 'Massas alimentícias recheadas (mesmo cozidas ou preparadas de outro modo)'),
('1902.30.00', 'Outras massas alimentícias'),
('1905.90.10', 'Pães');

-- Óleos e gorduras
INSERT INTO ncm (codigo, descricao) VALUES
('1507.10.00', 'Óleo de soja, em bruto, mesmo degomado'),
('1507.90.11', 'Óleo de soja refinado, em recipientes com capacidade inferior ou igual a 5 litros'),
('1509.10.00', 'Azeite de oliva virgem'),
('1511.10.00', 'Óleo de palma, em bruto'),
('1512.11.10', 'Óleo de girassol ou de cártamo, em bruto'),
('1512.19.11', 'Óleo de girassol ou de cártamo, refinado'),
('1513.11.00', 'Óleo de coco, em bruto'),
('1514.11.00', 'Óleo de canola, em bruto'),
('1515.21.00', 'Óleo de milho, em bruto'),
('1515.29.10', 'Óleo de milho refinado, em recipientes com capacidade inferior ou igual a 5 litros'),
('1515.90.22', 'Óleo de gergelim refinado'),
('1517.10.00', 'Margarina, exceto a margarina líquida'),
('1517.90.10', 'Misturas de óleos refinados, em recipientes com capacidade inferior ou igual a 5 litros');

-- Açúcares e doces
INSERT INTO ncm (codigo, descricao) VALUES
('1701.12.00', 'Açúcar de cana, em bruto, sem adição de aromatizantes ou de corantes - de beterraba'),
('1701.13.00', 'Açúcar de cana especificado na Nota 2 de subposição do presente Capítulo'),
('1701.14.00', 'Outros açúcares de cana'),
('1701.91.00', 'Açúcar refinado - com adição de aromatizantes ou de corantes'),
('1701.99.00', 'Outros açúcares - outros'),
('1702.30.00', 'Glucose e xarope de glucose, sem frutose ou com um teor de frutose, em peso, sobre o produto seco, inferior a 20%'),
('1702.40.00', 'Glucose e xarope de glucose, com um teor de frutose sobre o produto seco de 20% até 50%, em peso, exceto açúcar invertido'),
('1702.50.00', 'Frutose quimicamente pura'),
('1702.60.00', 'Outras frutoses e xaropes de frutose, com um teor de frutose sobre o produto seco superior a 50%, em peso, exceto açúcar invertido'),
('1702.90.00', 'Outros açúcares, incluindo a lactose, maltose, glucose e frutose, quimicamente puras, no estado sólido; xaropes de açúcares sem adição de aromatizantes ou de corantes; sucedâneos do mel, mesmo misturados com mel natural; açúcares e melaços caramelizados - outros'),
('1704.10.00', 'Gomas de mascar (pastilhas elásticas), mesmo revestidas de açúcar'),
('1704.90.10', 'Bombons, caramelos, confeitos e pastilhas'),
('1806.31.10', 'Chocolate e outras preparações alimentícias contendo cacau - recheados - em embalagens de conteúdo inferior ou igual a 1 kg'),
('1806.32.10', 'Chocolate e outras preparações alimentícias contendo cacau - não recheados - em embalagens de conteúdo inferior ou igual a 1 kg'),
('1806.90.00', 'Chocolate e outras preparações alimentícias contendo cacau - outros');

-- Café, chá e especiarias
INSERT INTO ncm (codigo, descricao) VALUES
('0901.11.10', 'Café não torrado - não descafeinado - em grão'),
('0901.12.00', 'Café não torrado - descafeinado'),
('0901.21.00', 'Café torrado - não descafeinado'),
('0901.22.00', 'Café torrado - descafeinado'),
('0901.90.00', 'Cascas e películas de café; sucedâneos do café contendo café'),
('0902.10.00', 'Chá verde (não fermentado) em embalagens imediatas de conteúdo não superior a 3 kg'),
('0902.20.00', 'Outro chá verde (não fermentado)'),
('0902.30.00', 'Chá preto (fermentado) e chá parcialmente fermentado, em embalagens imediatas de conteúdo não superior a 3 kg'),
('0902.40.00', 'Outro chá preto (fermentado) e outro chá parcialmente fermentado'),
('0904.11.00', 'Pimenta - não triturada nem em pó'),
('0904.12.00', 'Pimenta - triturada ou em pó'),
('0905.10.00', 'Baunilha - não triturada nem em pó'),
('0906.11.00', 'Canela e flores de caneleira - não trituradas nem em pó'),
('0907.10.00', 'Cravo-da-índia (frutos, flores e pedúnculos) - não triturado nem em pó'),
('0908.11.00', 'Noz-moscada - não triturada nem em pó'),
('0909.21.00', 'Sementes de coentro - não trituradas nem em pó'),
('0910.11.00', 'Gengibre - não triturado nem em pó');

-- Bebidas
INSERT INTO ncm (codigo, descricao) VALUES
('2201.10.00', 'Águas minerais e águas gaseificadas'),
('2201.90.00', 'Outras águas, incluindo as águas minerais e as águas gaseificadas, adicionadas de açúcar ou de outros edulcorantes ou aromatizadas, e outras bebidas não alcoólicas, exceto sucos de frutas ou de produtos hortícolas'),
('2202.10.00', 'Águas, incluindo as águas minerais e as águas gaseificadas, adicionadas de açúcar ou de outros edulcorantes ou aromatizadas'),
('2202.91.00', 'Cerveja sem álcool'),
('2202.99.00', 'Outras bebidas não alcoólicas'),
('2203.00.00', 'Cervejas de malte'),
('2204.10.00', 'Vinhos espumantes e vinhos espumosos'),
('2204.21.00', 'Outros vinhos; mostos de uvas - em recipientes de capacidade não superior a 2 litros'),
('2204.29.00', 'Outros vinhos; mostos de uvas - outros'),
('2205.10.00', 'Vermutes e outros vinhos de uvas frescas aromatizados por plantas ou por substâncias aromáticas - em recipientes de capacidade não superior a 2 litros'),
('2206.00.10', 'Sidra'),
('2207.10.00', 'Álcool etílico não desnaturado, com um teor alcoólico em volume igual ou superior a 80% vol'),
('2208.20.00', 'Aguardentes de vinho ou de bagaço de uvas'),
('2208.30.00', 'Uísques'),
('2208.40.00', 'Aguardentes de cana'),
('2208.60.00', 'Vodka'),
('2208.70.00', 'Licores'),
('2208.90.00', 'Outras bebidas espirituosas (alcoólicas)'),
('2209.00.00', 'Vinagres e seus sucedâneos obtidos a partir do ácido acético, para usos alimentares');

-- Conservas e alimentos preparados
INSERT INTO ncm (codigo, descricao) VALUES
('2001.90.00', 'Outros produtos hortícolas, frutas e outras partes comestíveis de plantas, preparados ou conservados em vinagre ou em ácido acético'),
('2003.10.00', 'Cogumelos preparados ou conservados, exceto em vinagre ou em ácido acético'),
('2004.10.00', 'Batatas preparadas ou conservadas, exceto em vinagre ou em ácido acético, congeladas'),
('2005.10.00', 'Outros produtos hortícolas preparados ou conservados, exceto em vinagre ou em ácido acético, não congelados - produtos hortícolas homogeneizados'),
('2005.20.00', 'Outros produtos hortícolas preparados ou conservados, exceto em vinagre ou em ácido acético, não congelados - batatas'),
('2005.40.00', 'Outros produtos hortícolas preparados ou conservados, exceto em vinagre ou em ácido acético, não congelados - ervilhas (Pisum sativum)'),
('2005.51.00', 'Outros produtos hortícolas preparados ou conservados, exceto em vinagre ou em ácido acético, não congelados - feijões em grão'),
('2005.70.00', 'Outros produtos hortícolas preparados ou conservados, exceto em vinagre ou em ácido acético, não congelados - azeitonas'),
('2005.80.00', 'Outros produtos hortícolas preparados ou conservados, exceto em vinagre ou em ácido acético, não congelados - milho doce (Zea mays var. saccharata)'),
('2005.91.00', 'Outros produtos hortícolas preparados ou conservados, exceto em vinagre ou em ácido acético, não congelados - brotos de bambu'),
('2005.99.10', 'Outros produtos hortícolas preparados ou conservados, exceto em vinagre ou em ácido acético, não congelados - palmito'),
('2008.11.00', 'Frutas e outras partes comestíveis de plantas preparadas ou conservadas de outro modo - amendoins'),
('2008.19.00', 'Frutas e outras partes comestíveis de plantas preparadas ou conservadas de outro modo - outras, incluindo as misturas'),
('2008.20.00', 'Frutas e outras partes comestíveis de plantas preparadas ou conservadas de outro modo - abacaxis'),
('2008.30.00', 'Frutas e outras partes comestíveis de plantas preparadas ou conservadas de outro modo - citrinos'),
('2008.40.00', 'Frutas e outras partes comestíveis de plantas preparadas ou conservadas de outro modo - peras'),
('2008.50.00', 'Frutas e outras partes comestíveis de plantas preparadas ou conservadas de outro modo - damascos'),
('2008.60.00', 'Frutas e outras partes comestíveis de plantas preparadas ou conservadas de outro modo - cerejas'),
('2008.70.00', 'Frutas e outras partes comestíveis de plantas preparadas ou conservadas de outro modo - pêssegos'),
('2008.80.00', 'Frutas e outras partes comestíveis de plantas preparadas ou conservadas de outro modo - morangos'),
('2008.93.00', 'Frutas e outras partes comestíveis de plantas preparadas ou conservadas de outro modo - cranberries (Vaccinium macrocarpon, Vaccinium oxycoccos, Vaccinium vitis-idaea)'),
('2008.97.00', 'Frutas e outras partes comestíveis de plantas preparadas ou conservadas de outro modo - misturas'),
('2008.99.00', 'Frutas e outras partes comestíveis de plantas preparadas ou conservadas de outro modo - outras');

-- Molhos e temperos
INSERT INTO ncm (codigo, descricao) VALUES
('2103.10.10', 'Molho de soja'),
('2103.20.10', 'Catchup'),
('2103.30.10', 'Farinha de mostarda'),
('2103.30.21', 'Mostarda preparada'),
('2103.90.11', 'Maionese'),
('2103.90.21', 'Condimentos e temperos, compostos'),
('2103.90.91', 'Outros molhos e preparações para molhos');

-- Sorvetes
INSERT INTO ncm (codigo, descricao) VALUES
('2105.00.10', 'Sorvetes de qualquer espécie, mesmo contendo cacau - de creme de leite'),
('2105.00.90', 'Sorvetes de qualquer espécie, mesmo contendo cacau - outros');

-- ============================================
-- PRODUTOS DE LIMPEZA E HIGIENE
-- ============================================

INSERT INTO ncm (codigo, descricao) VALUES
('3401.11.90', 'Sabões e produtos orgânicos tensoativos - de toucador (sabonete)'),
('3401.19.00', 'Sabões e produtos orgânicos tensoativos - outros sabões'),
('3401.20.10', 'Sabões sob outras formas'),
('3402.20.00', 'Preparações tensoativas, para lavagem e limpeza'),
('3402.90.31', 'Outras preparações tensoativas - agentes orgânicos de superfície (exceto sabões)'),
('3808.94.19', 'Outros desinfetantes'),
('3924.10.00', 'Utensílios de mesa ou de cozinha, de plásticos');

-- Produtos de higiene pessoal
INSERT INTO ncm (codigo, descricao) VALUES
('3303.00.10', 'Perfumes (extratos)'),
('3303.00.20', 'Águas-de-colônia'),
('3304.10.00', 'Produtos de maquiagem para os lábios'),
('3304.20.00', 'Produtos de maquiagem para os olhos'),
('3304.91.00', 'Pós, incluídos os compactos'),
('3304.99.10', 'Cremes de beleza, cremes nutritivos e loções tônicas'),
('3305.10.00', 'Xampus'),
('3305.20.00', 'Preparações para ondulação ou alisamento, permanentes, dos cabelos'),
('3305.30.00', 'Laquês para o cabelo'),
('3305.90.00', 'Outras preparações capilares'),
('3306.10.00', 'Dentifrícios'),
('3306.20.00', 'Fios para limpeza dos espaços interdentais (fios dentais)'),
('3306.90.00', 'Outras preparações para higiene bucal ou dentária'),
('3307.10.00', 'Preparações para barbear (antes, durante ou após)'),
('3307.20.00', 'Desodorantes (desodorizantes) corporais e antiperspirantes'),
('3307.30.00', 'Sais perfumados e outras preparações para banhos'),
('3307.90.00', 'Outros produtos de perfumaria ou de toucador preparados');

-- Papel higiênico e fraldas
INSERT INTO ncm (codigo, descricao) VALUES
('4818.10.00', 'Papel higiênico'),
('4818.20.00', 'Lenços (incluídos os de maquilhagem) e toalhas de mão'),
('4818.30.00', 'Toalhas e guardanapos, de mesa'),
('4818.50.00', 'Vestuário e seus acessórios'),
('4818.90.90', 'Outras obras de pasta de papel, papel, cartão, guata de celulose'),
('9619.00.00', 'Absorventes e tampões higiênicos, fraldas para bebês e artigos higiênicos semelhantes, de qualquer matéria');

-- ============================================
-- UTENSÍLIOS DOMÉSTICOS
-- ============================================

INSERT INTO ncm (codigo, descricao) VALUES
('3923.10.00', 'Caixas, caixotes, engradados e artigos semelhantes, de plásticos'),
('3923.30.00', 'Garrafões, garrafas, frascos e artigos semelhantes, de plásticos'),
('3924.90.00', 'Outros artefatos de uso doméstico e artigos de higiene ou de toucador, de plásticos'),
('6911.10.10', 'Louça de porcelana para serviço de mesa e cozinha'),
('6911.10.90', 'Outros artigos de uso doméstico e de higiene ou de toucador, de porcelana'),
('6912.00.00', 'Louça, outros artigos de uso doméstico e artigos de higiene ou de toucador, de cerâmica, exceto de porcelana'),
('7013.37.00', 'Copos de vidro, exceto de vitrocerâmica - de cristal de chumbo'),
('7013.41.00', 'Outros artigos de vidro para serviço de mesa, cozinha, toucador, escritório, ornamentação de interiores ou usos semelhantes - de cristal de chumbo'),
('7323.10.00', 'Lãs de ferro ou aço; esponjas, esfregões, luvas e artefatos semelhantes para limpeza, polimento ou usos semelhantes, de ferro ou aço'),
('7323.93.00', 'Outros artefatos de uso doméstico e suas partes, de ferro ou aço; palha de ferro ou aço - de aço inoxidável');

-- ============================================
-- PRODUTOS ELETRÔNICOS E ELETRODOMÉSTICOS
-- ============================================

INSERT INTO ncm (codigo, descricao) VALUES
('8418.10.00', 'Combinações de refrigeradores e congeladores ("freezers"), munidos de portas exteriores separadas'),
('8418.21.00', 'Refrigeradores de tipo doméstico, de compressão'),
('8418.30.00', 'Congeladores ("freezers") horizontais tipo arca, de capacidade não superior a 800 litros'),
('8418.40.00', 'Congeladores ("freezers") verticais tipo armário, de capacidade não superior a 900 litros'),
('8421.12.10', 'Secadores de roupa de uso doméstico'),
('8450.11.00', 'Máquinas de lavar roupa, mesmo com dispositivos de secagem - máquinas inteiramente automáticas'),
('8450.12.00', 'Máquinas de lavar roupa, mesmo com dispositivos de secagem - outras máquinas, com secador centrífugo incorporado'),
('8450.19.00', 'Máquinas de lavar roupa, mesmo com dispositivos de secagem - outras'),
('8451.21.00', 'Máquinas de secar de uso doméstico'),
('8471.30.12', 'Computadores portáteis'),
('8471.30.19', 'Outras máquinas automáticas para processamento de dados, portáteis'),
('8471.41.10', 'Computadores de mesa (desktops)'),
('8517.12.31', 'Telefones celulares'),
('8517.62.55', 'Moduladores/demoduladores (modems)'),
('8519.81.90', 'Outros aparelhos de reprodução de som'),
('8521.90.90', 'Outros aparelhos videofônicos de gravação ou de reprodução'),
('8528.71.00', 'Aparelhos receptores de televisão - não concebidos para incorporar um dispositivo de visualização ou um ecrã de vídeo'),
('8528.72.00', 'Aparelhos receptores de televisão - outros, a cores');

-- Eletrodomésticos menores
INSERT INTO ncm (codigo, descricao) VALUES
('8509.40.00', 'Trituradores e misturadores de alimentos; espremedores de frutas ou de produtos hortícolas'),
('8509.80.10', 'Batedeiras de uso doméstico'),
('8516.60.00', 'Fornos; fogões de cozinha, fogareiros (incluídas as chapas de cocção), grelhas e assadeiras'),
('8516.71.00', 'Outros aparelhos eletrotérmicos de uso doméstico - Cafeteiras'),
('8516.72.00', 'Outros aparelhos eletrotérmicos de uso doméstico - Torradeiras'),
('8516.79.00', 'Outros aparelhos eletrotérmicos de uso doméstico - outros');

-- ============================================
-- BRINQUEDOS E ARTIGOS ESPORTIVOS
-- ============================================

INSERT INTO ncm (codigo, descricao) VALUES
('9503.00.10', 'Triciclos, patinetes, carros de pedais e outros brinquedos semelhantes de rodas; carrinhos para bonecos'),
('9503.00.21', 'Bonecos(as) representando exclusivamente a figura humana'),
('9503.00.31', 'Brinquedos que representem animais ou seres não humanos'),
('9503.00.40', 'Trens elétricos, incluídos os trilhos, sinais e outros acessórios'),
('9503.00.50', 'Modelos reduzidos, mesmo animados, em conjuntos para montagem, exceto os do item 9503.00.40'),
('9503.00.60', 'Outros conjuntos e brinquedos, para construção'),
('9503.00.70', 'Quebra-cabeças (puzzles)'),
('9503.00.80', 'Outros brinquedos, apresentados em sortidos ou em panóplias'),
('9503.00.91', 'Instrumentos e aparelhos, musicais, de brinquedo'),
('9503.00.99', 'Outros brinquedos'),
('9504.50.00', 'Consoles e máquinas de jogos de vídeo, exceto os classificados na subposição 9504.30'),
('9506.11.00', 'Esquis'),
('9506.12.00', 'Fixadores de esquis'),
('9506.61.00', 'Bolas de tênis'),
('9506.62.00', 'Bolas infláveis'),
('9506.70.00', 'Patins para gelo e patins de rodas, incluídos os fixados em calçado');

-- ============================================
-- VESTUÁRIO E CALÇADOS
-- ============================================

INSERT INTO ncm (codigo, descricao) VALUES
('6109.10.00', 'T-shirts e camisetas interiores, de malha - de algodão'),
('6109.90.00', 'T-shirts e camisetas interiores, de malha - de outras matérias têxteis'),
('6110.20.00', 'Camisolas (pulôveres), cardigãs e artigos semelhantes, de malha - de algodão'),
('6203.42.00', 'Calças, jardineiras, bermudas e shorts (calções), de uso masculino - de algodão'),
('6204.62.00', 'Calças, jardineiras, bermudas e shorts (calções), de uso feminino - de algodão'),
('6211.11.00', 'Fatos-macacos e conjuntos de esqui - de malha'),
('6211.12.00', 'Fatos-macacos e conjuntos de esqui - de outras matérias têxteis'),
('6402.20.00', 'Calçado com parte superior de tiras ou correias, fixados à sola por pregos, tachas, pinos e semelhantes'),
('6402.91.00', 'Outro calçado - que cubra o tornozelo'),
('6402.99.00', 'Outro calçado - outro'),
('6403.51.00', 'Calçado com sola exterior de borracha, plásticos, couro natural ou reconstituído e parte superior de couro natural - que cubra o tornozelo'),
('6403.59.00', 'Calçado com sola exterior de borracha, plásticos, couro natural ou reconstituído e parte superior de couro natural - outro'),
('6404.11.00', 'Calçado com sola exterior de borracha ou plásticos - Calçado de desporto; calçado de tênis, basquetebol, ginástica, treino e semelhantes'),
('6404.19.00', 'Calçado com sola exterior de borracha ou plásticos - outro');

-- ============================================
-- MEDICAMENTOS E PRODUTOS FARMACÊUTICOS
-- ============================================

INSERT INTO ncm (codigo, descricao) VALUES
('3003.90.99', 'Outros medicamentos (exceto os produtos das posições 30.02, 30.05 ou 30.06) constituídos por produtos misturados entre si, preparados para fins terapêuticos ou profiláticos, mas não apresentados em doses nem acondicionados para venda a retalho'),
('3004.10.00', 'Medicamentos contendo penicilinas ou derivados destes produtos, com a estrutura do ácido penicilânico, ou estreptomicinas ou derivados destes produtos'),
('3004.20.00', 'Medicamentos contendo outros antibióticos'),
('3004.32.00', 'Medicamentos contendo corticosteróides'),
('3004.39.00', 'Medicamentos contendo outros hormônios ou esteróides'),
('3004.40.00', 'Medicamentos contendo alcalóides ou seus derivados, mas não contendo hormônios nem esteróides nem antibióticos'),
('3004.50.00', 'Outros medicamentos contendo vitaminas ou outros produtos da posição 29.36'),
('3004.90.99', 'Outros medicamentos'),
('3006.60.00', 'Preparações químicas contraceptivas à base de hormônios ou de espermicidas'),
('3006.70.00', 'Preparações em gel próprias para serem utilizadas em medicina ou veterinária, como lubrificante em partes do corpo para operações cirúrgicas ou exames médicos ou como intermediário de acoplamento entre o corpo e os instrumentos médicos');

-- ============================================
-- PRODUTOS DIVERSOS
-- ============================================

-- Pilhas e baterias
INSERT INTO ncm (codigo, descricao) VALUES
('8506.10.10', 'Pilhas de dióxido de manganês'),
('8506.30.00', 'Pilhas de óxido de mercúrio'),
('8506.40.00', 'Pilhas de óxido de prata'),
('8506.50.00', 'Pilhas de lítio'),
('8506.60.00', 'Pilhas de ar-zinco'),
('8507.60.00', 'Acumuladores de íons de lítio');

-- Produtos de papelaria
INSERT INTO ncm (codigo, descricao) VALUES
('4802.56.00', 'Papel e cartão, não revestidos, dos tipos utilizados para escrita, impressão ou outros fins gráficos, e papel e cartão para fabricar cartões ou fitas perfuradas, não perfurados, em rolos ou em folhas de forma quadrada ou retangular, de quaisquer dimensões'),
('4810.13.00', 'Papel e cartão revestidos de caulim ou de outras substâncias inorgânicas numa ou nas duas faces, com ou sem aglutinantes, sem qualquer outro revestimento'),
('4820.10.00', 'Livros de registro e de contabilidade, blocos de notas, de encomendas, de recibos, de apontamentos, de papel para cartas, agendas e artigos semelhantes'),
('9608.10.00', 'Canetas esferográficas'),
('9608.20.00', 'Canetas e marcadores, de feltro ou com outras pontas porosas'),
('9608.30.00', 'Canetas-tinteiro (canetas de tinta permanente) e outras canetas'),
('9608.40.00', 'Lapiseiras'),
('9609.10.00', 'Lápis'),
('9609.20.00', 'Minas para lápis ou para lapiseiras');

-- Velas
INSERT INTO ncm (codigo, descricao) VALUES
('3406.00.00', 'Velas, pavios, círios e artigos semelhantes');

ON CONFLICT (codigo) DO NOTHING;
