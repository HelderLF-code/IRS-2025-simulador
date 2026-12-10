# Simulador de IRS 2025 (offline)

Aplicação web local (corre 100% no browser, sem ligação à internet) para calcular uma
estimativa de IRS, gerar uma carta de estimativa para o cliente, e exportar o XML da
declaração no formato `Modelo3IRSv2026` usado pelo Portal das Finanças.

## Como correr

Usa o ficheiro `simulador-irs.html` — é um único ficheiro autónomo (sem pastas, sem
dependências), gerado a partir dos ficheiros em `src/` e `data/`. Basta abri-lo com
duplo-clique; abre diretamente no browser por defeito. Não precisa de instalação de
nada (nem Python, nem servidor, nem ligação à internet).

`index.html` (a versão modular, que carrega `src/*.js` separadamente) é só para
desenvolvimento — não é o que se distribui ao utilizador final, porque depende dos
caminhos relativos para as pastas `src/` e `data/` se manterem intactos.

Depois de alterar algo em `src/` ou `data/`, correr `node scripts/build.js` para
regenerar o `simulador-irs.html`.

## Estado atual

- **Linhas da Demonstração de Liquidação implementadas nesta ronda**: as seguintes linhas,
  anteriormente marcadas "não modelado" no painel interno, passam a ter cálculo (ou campo
  manual, quando a aplicação não tem como derivar o valor sozinha):
  - **Despesas da Categoria B por titular, separadas do e-fatura geral**: até aqui, o único
    campo de despesas (e-fatura "despesas gerais e familiares") era reutilizado tanto para a
    dedução geral à coleta (art.º 78.º) como, por aproximação, para o mínimo de despesas da
    Categoria B (art.º 31.º, n.º 13) — sem distinguir titular. Agora há um campo próprio,
    por sujeito passivo, só para esse efeito ("Despesas (e-Fatura) — Deduções à Coleta" →
    "Despesas afetas à atividade (Categoria B)"), espelhando a coluna "Outras despesas" da
    tabela "Verificação das despesas da categoria B" da Demonstração de Liquidação da AT —
    confirmado que a fórmula resultante bate certo com o "Acréscimo ao rendimento" real
    quando se usa o valor da coluna "Despesas Calculadas" da AT (não o da coluna "Despesas
    Declaradas" — são colunas diferentes: a AT recalcula a partir do e-fatura, não aceita
    sempre o valor declarado pelo contribuinte).
  - **Despesas e-fatura gerais (dedução do art.º 78.º) também por sujeito passivo**: os 5
    campos do separador "Despesas e-Fatura" (despesas gerais e familiares, saúde, educação,
    imóveis, exigência de fatura) deixam de ser um único valor por agregado e passam a ter
    um campo por titular — como cada fatura do e-fatura real fica associada ao NIF de quem a
    pediu. Para as duas categorias cujo limite de dedução é "por sujeito passivo" (despesas
    gerais e familiares, exigência de fatura — art.º 78.º-B, n.º 1), o limite (€250) passa a
    aplicar-se a CADA titular separadamente antes de somar, em vez de somar as despesas dos
    dois titulares e só depois aplicar um limite duplicado (€500) — o método anterior deixava
    passar despesas de um só titular acima do seu próprio limite individual, desde que a
    soma do casal não excedesse o limite duplicado. As restantes categorias (saúde,
    educação, imóveis) continuam com um único limite por agregado, somando primeiro as
    despesas dos dois titulares — confirmado que esse limite não duplica por titular.
  - **Taxa efetiva de tributação**: corrigida de "coleta líquida ÷ rendimento coletável"
    para "imposto apurado ÷ Rendimento Global" (como pedido), que só coincide com a fórmula
    anterior quando não há retenções na fonte nem pagamentos por conta.
  - **Taxa adicional de solidariedade (art.º 68.º-A)**: 2,5% sobre o rendimento coletável
    entre €80.000 e €250.000, 5% acima disso; em tributação conjunta aplica-se a metade do
    rendimento coletável e duplica-se o resultado (não ao quociente familiar completo, só à
    divisão por 2 da tributação conjunta). Parâmetros sem alteração desde 2016, por isso sem
    data-dependência adicional nesta aplicação (ano único, 2025).
  - **Perdas a recuperar, Benefício Municipal e Acréscimos à coleta**: três campos manuais
    novos no Rosto ("Ajustes manuais da liquidação") — nenhum tem forma de ser derivado
    sozinho por esta aplicação (histórico de prejuízos fiscais de anos anteriores, decisão
    do município do ano, ou valores apurados fora da declaração). Não fazem parte do XML.
  - **Abatimento por mínimo de existência (art.º 70.º)**: implementado com uma simplificação
    importante — só se calcula quando o agregado não tiver nenhum rendimento de Categoria
    E/F/G/H (nacional), porque essas categorias não têm titular próprio nesta aplicação e a
    norma exige apurar a "predominância" de rendimentos de trabalho/pensões por titular;
    nesses casos o abatimento fica a zero (nunca concede um abatimento indevido, só pode
    deixar de conceder um devido). Além disso, a fórmula dos n.ºs 2/3 do artigo perdeu os
    parêntesis na consolidação em texto simples (originalmente uma fração/tabela) — a
    leitura adotada é a que faz o valor "L" ficar coerente com a estrutura da norma, mas
    **não está confirmada contra a fórmula simplificada que a própria AT publica todos os
    anos** (n.º 6 do artigo) — por confirmar antes de usar num caso real em que este
    abatimento não seja zero (não é o caso de nenhum exemplo real testado até agora, todos
    com rendimento demasiado alto ou com Categoria E/F/G presente).
  - **Limite global e decrescente às deduções à coleta (art.º 78.º, n.ºs 7/8)**: a soma das
    deduções das alíneas c) a h), k) e m) do n.º 1 (despesas de saúde, educação, imóveis,
    pensões de alimentos, exigência de fatura, lares e benefícios fiscais — "lares" e a al.
    m), trabalho doméstico, não estão modeladas nesta aplicação, logo nunca contribuem para a
    soma) não pode exceder um limite que depende do rendimento coletável, já dividido pelo
    quociente familiar (art.º 69.º): sem limite até ao 1.º escalão do art.º 68.º (€8.059 em
    2025), decrescente linearmente de €2.500 para €1.000 entre esse valor e o limiar do
    art.º 68.º-A (€80.000), fixo em €1.000 acima disso — fórmula confirmada contra a página
    de deduções do Portal das Finanças, por não vir em texto simples no Código (é mostrada
    como imagem/fórmula). Majoração de 5% quando o agregado tem 3 ou mais dependentes a
    cargo (n.º 8) — lida como 5% × número total de dependentes, não confirmada com um
    exemplo numérico oficial. Validado contra um exemplo real (Demonstração de Liquidação da
    AT, NIFs 153253622/153253630): a app reproduz exatamente a estrutura "Total das Deduções
    sujeitas a limite (art 78)" / "Limite" / "Dedução Efetiva" desse documento (nesse caso
    concreto, o limite calculado não chegava a cortar nada — confirmado, não só assumido).
    As despesas gerais e familiares (al. b) e a dedução por deficiência (al. i) ficam
    corretamente fora deste limite, por a lei as excluir expressamente.
- **Marcador visual de campos preenchidos**: qualquer input de texto/número/data ou select
  com um valor (não vazio, nem a opção "(não indicado)") fica com um contorno e fundo verde
  subtil, em todos os separadores. Atualiza-se em tempo real ao escrever/escolher (inclui
  linhas de tabela criadas depois, por delegação de eventos) e também ao importar uma
  declaração XML, para se ver logo o que veio preenchido. Não marca checkboxes — aí o estado
  desmarcado já é um valor válido, não há "vazio" a assinalar.
- Rosto (separador "Rosto" — inclui o agregado familiar, que corresponde ao Quadro 6):
  Quadros 1, 2, 3 (ano/NIF), 4/5 (tributação conjunta), 6 (dependentes, incluindo
  deficiência e guarda conjunta), 8A (residência fiscal — Continente/Açores/Madeira), 9
  (IBAN + "associar IBAN ao NIF"), 10 (natureza da declaração — 1.ª declaração/
  substituição), 11 (consignação do IRS/IVA) e 13 (prazos especiais). Os nomes dos campos
  (`Q08B01`, `Q09B01`/`Q09B01b`, `Q10B01`) do Quadro 8A/9/10 foram **confirmados** contra
  um exemplo real (residente Continente, 1.ª declaração, associar IBAN = Sim). O padrão
  observado: um quadro pode ter um único campo cujo valor é o número do campo do papel
  assinalado (Quadro 4, 8A, 10, 13), e/ou vários campos independentes com nomes próprios
  por grupo de escolha (Quadro 8B — não residente). Quando o quadro importado já tem
  conteúdo (mesmo que inclua campos não modelados, como o Quadro 8B de não residentes),
  esse conteúdo original tem sempre prioridade sobre o valor calculado a partir dos campos
  da interface — só se gera a partir do zero quando o quadro vem vazio. Quadro 7
  (ascendentes/colaterais) e Quadro 8B (não residentes) têm significado conhecido mas ainda
  sem interface própria — os dados são preservados tal como vieram ao importar. **Quadro 11
  (consignação do IRS/IVA) e Quadro 13 (prazos especiais) já têm interface própria**,
  construída a partir das instruções de preenchimento oficiais do Rosto fornecidas pelo
  utilizador, mas com uma ressalva importante: o único exemplo real disponível tem ambos os
  quadros vazios (`<Quadro11/>` e `<Quadro13><Rostoq13T01/></Quadro13>`), pelo que **nenhum
  nome de campo foi confirmado contra dados reais preenchidos** — só se confirmou, de
  caminho, que o nome da tabela de linhas do Quadro 13 (`Rostoq13T01`) está correto (é o
  único elemento visível dentro de um Quadro13 vazio). O Quadro 11 identifica a entidade
  beneficiária da consignação (1101 — comunidade religiosa/IPSS; 1102 — utilidade pública
  de fins ambientais; 1103 — instituições culturais; 1104 — associações juvenis, elegível
  só para 0,5% do IRS, nunca para o IVA) seguindo o mesmo padrão de "uma tag fixa, valor
  igual ao número do campo assinalado" já confirmado no Quadro 10 (`Q11B01`); o NIF da
  entidade e os dois quadros Sim/Não "IRS"/"IVA" (extrapolados como `Q11C02`/`Q11B01a`/
  `Q11B01b`, por analogia com `Q09B01b`) **não estão confirmados**. O Quadro 13 segue o
  mesmo padrão para o motivo (`Q13B01`, valores 01/02/03/05/06/07 das instruções oficiais)
  e tem campo de data (`Q13C04`, campo 04, só relevante para os motivos 01-03) e, para o
  motivo 06 (rendimentos de anos anteriores, art.º 74.º n.º 3), uma tabela de linhas
  ano/categoria (códigos AA/HA/BB/EE/FF/GG/AJ/HJ/BJ/EJ/FJ/GJ, confirmados contra as
  instruções oficiais) — os nomes dos campos de cada linha (`AnoRecebimento`,
  `CategoriaRendimentos`) não estão confirmados. Porque estes nomes não estão confirmados,
  e tal como no Quadro 8B, **o conteúdo original importado tem sempre prioridade** sobre o
  valor reconstruído a partir da interface — só se gera a partir do zero quando o quadro
  vem vazio, para nunca arriscar substituir um XML real por uma reconstrução com nomes de
  campo errados.
- Anexo A: Quadro 4 completo (rendimentos/retenções/contribuições, pagamentos por
  conta, outras deduções, seguros de desgaste rápido, incentivos fiscais, ex-residentes,
  IRS Jovem, estudantes dependentes).
- Anexo B: **suporta um `<AnexoB>` próprio por sujeito passivo** (um casal em que ambos têm
  atividade empresarial/profissional própria — confirmado com um exemplo real em que ambos
  tinham o seu próprio Anexo B, à semelhança do Anexo J/L; corrigido um bug grave em que só o
  Anexo B do titular A era lido, fazendo desaparecer do cálculo todo o rendimento de
  Categoria B do titular B — ver "Correção" na secção de limitações conhecidas). A interface
  só tem formulário de edição para UM Anexo B (sempre tratado como titular A, com o seletor
  "a quem pertence esta atividade" já existente); o segundo Anexo B, quando vem de uma
  declaração importada, fica preservado tal como veio (não é visível/editável na interface)
  mas **entra corretamente no cálculo da estimativa e na reexportação**. Quadros 1 (regime),
  3 (titular/atividade), 4 (rendimentos brutos, todos os
  códigos 4A/4B/4C), 5 (regras da categoria A), 6 (retenções na fonte/pagamentos por
  conta), 7 (encargos em caso de opção pela categoria A ou ato isolado > €200.000), 8
  (alienação/desafetação/afetação de imóveis — Quadros 8A/8B/8C.1/8C.2), 9 (mais-valias —
  reinvestimento do valor de realização) e 10 (partes sociais adquiridas ao abrigo do
  regime de neutralidade fiscal). Nomes de campo dos Quadros 7, 8, 9 e 10 confirmados
  contra um exemplo real, exceto a modalidade de pagamento do Quadro 10C (só "imediato"
  confirmado). O efeito no cálculo da estimativa dos Quadros 7 (regras da categoria A) e 8
  a 10 (mais-valias) **ainda não está implementado** — regras próprias e complexas
  (art.ºs 44.º e seguintes do CIRS para mais-valias imobiliárias, art.º 10.º-A para partes
  sociais), só a captura/exportação dos dados. Quadro 17 (despesas e encargos para efeitos
  do mínimo de despesas da categoria B — 17A/17B confirmados num exemplo real, 17C/17D
  extrapolados do mesmo padrão, por confirmar). Quadro 13 (informações complementares) —
  confirmado contra as instruções de preenchimento oficiais do Anexo B fornecidas pelo
  utilizador: só o Quadro 13B (total das vendas e das prestações de serviços/outros
  rendimentos dos últimos 3 anos — campos 1301-1306, com o "SomaC01/02/03" recalculado a
  partir dos valores declarados, por ser um campo de preenchimento automático no impresso
  oficial) e o 13G (criptoativos/perda da qualidade de residente — confirmando, de
  caminho, que os seus pares Sim/Não "03/04" e "05/06" seguem o mesmo padrão de tag fixa já
  corrigido no Anexo L, Quadro 6/7: uma só tag, valor "S"/"N") têm interface própria e
  entram na exportação; os restantes sub-quadros (13A — subsídios recebidos; 13C —
  rendimentos de anos anteriores incluídos no Quadro 4, regime do art.º 74.º; 13D — prédios
  com gastos previstos no art.º 41.º CIRS; 13E — contribuições de proprietários/produtores
  florestais; 13F — alojamento local em área de contenção; 13H — imóveis de alojamento
  local transferidos para arrendamento, art.º 74.º-A EBF) continuam só capturados tal como
  vieram de um XML importado (três fragmentos preservados nas posições corretas em torno
  dos campos acima, para o ficheiro reexportado ficar byte-a-byte igual ao original),
  porque as suas tabelas não apareceram preenchidas em nenhum exemplo real disponível —
  nomes de campo das linhas por confirmar antes de lhes dar interface própria. Quadros 11,
  12, 14, 15, 16 e 18 (prejuízos fiscais em sucessão, tributação autónoma,
  alojamento local/RNH, alienação de imóveis dos AIMI, despesas do art.º 31.º-A,
  mais-valias por incêndios florestais) ainda sem interface própria.
- Anexo E (rendimentos de capitais): Quadro 4A (rendimentos sujeitos a taxas especiais,
  art.º 72.º CIRS), opção pelo englobamento, Quadro 4B (rendimentos sujeitos a taxas
  liberatórias, art.º 71.º CIRS — só relevante com englobamento) e Quadro 5A/5B
  (rendimentos de anos anteriores, art.º 74.º CIRS). Nomes de campo confirmados contra um
  exemplo real. Entra no cálculo da estimativa: sem optar pelo englobamento, os
  rendimentos do Quadro 4A são tributados à taxa especial `taxaEspecialCategoriaE`
  (28% por omissão) e essa coleta soma-se diretamente à coleta líquida (não passa pelos
  escalões nem pelas deduções à coleta gerais); com englobamento, os rendimentos dos
  Quadros 4A e 4B somam-se ao rendimento global e são tributados nos escalões gerais, com
  crédito das retenções do Quadro 4B. **A taxa de 28% é só a mais comum — o art.º 72.º do
  CIRS tem outras taxas consoante o tipo de rendimento que as instruções de preenchimento
  não especificam por código — por confirmar antes de uso real com rendimentos sujeitos a
  taxa diferente de 28%/35%.**
  Duas regras adicionais, por cima da taxa base: (1) taxa agravada de 35% (art.º 72.º,
  n.º 18, al. a) nas linhas do Quadro 4A assinaladas com a opção "Paraíso fiscal" — um
  campo só de apoio ao cálculo (sem nome de campo XML confirmado), para entidades
  domiciliadas num território com regime fiscal claramente mais favorável, sem retenção na
  fonte; (2) exclusão de 50% nos dividendos (códigos E10 e E33, Quadros 4A e 4B) quando há
  opção pelo englobamento, para evitar a dupla tributação económica (art.º 40.º-A do CIRS)
  — só se aplica com englobamento; sem englobamento, os dividendos são tributados pela taxa
  especial sobre o valor total, como qualquer outro rendimento do Quadro 4A. O regime de
  rendimentos de anos anteriores (Quadro 5A/5B, art.º 74.º) continua só capturado/exportado,
  sem efeito no cálculo.
- Anexo G (mais-valias e outros incrementos patrimoniais): Quadro 4 (alienação onerosa de
  imóveis) completo — 4 (tabela principal), 4A (imóveis recuperados/reabilitação), 4B1
  (afetação de bens à atividade, até 2020), 4B2 (afetação de bens móveis, 2021+), 4B3
  (afetação de imóveis, regime transitório 2021+), 4C (alienação a EGF/UGF), 4D (imóveis
  com apoio não reembolsável), 4E (imóveis afetos à atividade alienados <3 anos após
  transferência) e 4F (alienação ao Estado/RA/entidades públicas); e Quadro 5 (reinvestimento
  do valor de realização em habitação própria e permanente, art.º 10.º CIRS) — 1.ª e 2.ª
  alienação reinvestidas no mesmo ano, identificação do imóvel adquirido, Quadro 5A2
  (contrato de seguro/fundo de pensões/regime público de capitalização) e Quadro 5B
  (amortização de empréstimo); Quadro 6 (propriedade intelectual), Quadro 7 (cessão de
  posições contratuais/estruturas fiduciárias — códigos G71/G72), Quadro 8 (cessão de
  créditos/prestações acessórias e suplementares), Quadro 10 (organismos de investimento
  coletivo — resgate/liquidação com opção pelo englobamento, códigos G30-G35), Quadro 13
  (instrumentos financeiros derivados/warrants/certificados, códigos G51-G54), Quadro 15
  (opção pelo englobamento), Quadro 16 (pagamentos por conta), Quadro 17 (total de
  rendimentos no estrangeiro, para não residentes), Quadro 18 (alienação onerosa de
  criptoativos — grupo A, detidos <365 dias/perda de residência; grupo B, contraparte não
  residente fora da UE/EEE sem ADT) e Quadro 19 (amortização de crédito à habitação em
  transmissão de terrenos/imóveis não destinados a HPP, Lei n.º 56/2023); Quadro 9
  (alienação onerosa de partes sociais e outros valores mobiliários, códigos G01-G26, com
  sub-quadros A a E — micro/pequenas empresas, neutralidade fiscal, permuta/fusão/cisão,
  recapitalização, EGF/UGF), Quadro 11 (organismos de investimento alternativo imobiliário,
  códigos G40-G45), Quadro 12 (perda da qualidade de residente em território português,
  art.º 10.º-A CIRS) e Quadro 14 (outros incrementos patrimoniais, códigos G61-G63, com
  anos anteriores 14A.1/14A.2). Nomes de campo confirmados contra um exemplo real — este é o
  anexo mais extenso do Modelo 3 (19 quadros) e está **totalmente implementado** em termos
  de captura/exportação de dados. No Quadro 12, o campo da modalidade de pagamento (B11,
  valores 1/2/3 para imediato/diferido/fracionado) foi extrapolado por analogia com o padrão
  usado no Q11B01 do Rosto — não totalmente confirmado.
  **Cálculo de mais-valias — Quadro 4 (alienação onerosa de imóveis)**: por linha,
  mais-valia/menos-valia = valor de realização - (valor de aquisição × coeficiente de
  desvalorização da moeda, quando decorreram mais de 24 meses entre aquisição e realização,
  art.º 50.º CIRS) - despesas e encargos. Ao saldo global é ainda subtraído o ganho excluído
  por reinvestimento em habitação própria e permanente (Quadro 5, art.º 10.º, n.º 5, do
  CIRS): por cada bloco de reinvestimento (1.ª/2.ª alienação), a fração excluída = ganho
  da(s) linha(s) do Quadro 4 referenciadas × [valor efetivamente reinvestido / (valor de
  realização - valor do empréstimo amortizado com o produto da venda)], limitada a 100%. Só
  contam para o valor reinvestido os campos "reinvestimento efetuado" (5007-5011, 5013-5016
  e réplica 5027-5040) — os campos de "intenção de reinvestimento" (5006/5012 e réplica) são
  só informativos e não entram na fórmula. O que resta do saldo (após a exclusão por
  reinvestimento) só é tributado em 50% quando positivo (art.º 43.º, n.º 2, CIRS) e entra no
  rendimento global por englobamento — **exceto as linhas referenciadas no Quadro 4D**
  (apoio público não reembolsável acima de 30% do valor patrimonial tributário do imóvel):
  perdem a exclusão de 50% (contam a 100%) quando vendidas antes de decorridos 10 anos sobre
  o ano/mês do apoio declarado (aproximação — a lei conta a partir da receção da obra/último
  pagamento do apoio, quando posterior, campo que a aplicação não tem). Os coeficientes de
  desvalorização da moeda são os da Portaria n.º 382/2025/1, de 11 de novembro (bens
  alienados em 2025) — confirmados pelo utilizador. Ficam de fora deste cálculo (tratamento
  próprio, ainda não implementado): linhas referenciadas no Quadro 4A (imóveis recuperados/
  reabilitação — tributação autónoma), linhas referenciadas no Quadro 4C (alienação a
  EGF/UGF — tributação autónoma) e linhas referenciadas no Quadro 4F (alienação ao Estado/RA
  — isentas, corretamente excluídas do saldo). **Quadro 7** (cessão onerosa de posições
  contratuais/direitos sobre bens imóveis e estruturas fiduciárias): ganho por linha = valor
  de realização do direito - valor de aquisição do direito (sem despesas/encargos nem
  correção monetária — não previstos para este quadro), com a mesma exclusão de 50% do
  saldo positivo; ao contrário dos Quadros 6, 8, 9, 10, 11B, 13, 14 e 18, o Quadro 7 não tem
  opção de tributação autónoma alternativa (não consta da lista do Quadro 15).

  **Motor combinado dos restantes quadros "mobiliários"** (Quadros 6, 8, 9, 10, 11B, 13, 14
  e 18), controlados por uma única opção de englobamento (Quadro 15): por omissão,
  tributados à taxa especial de `taxaEspecialCategoriaE` (28%, partilhada com a Categoria E
  por derivarem do mesmo art.º 72.º do CIRS), somando-se diretamente à coleta líquida; por
  opção pelo englobamento, somam-se ao rendimento global. Quadro 6 (propriedade intelectual):
  ganho - despesas, com a mesma exclusão de 50% do Quadro 4/7 (art.º 43.º, n.º 2, al. c)).
  Quadro 8 (cessão de créditos/prestações) e Quadro 14 (outros incrementos patrimoniais):
  saldo a 100%, sem exclusão. Quadro 9 (partes sociais/valores mobiliários): exclui as
  linhas referenciadas nos sub-quadros 9B (neutralidade fiscal — sem tributação nesta
  transmissão) e 9E (EGF/UGF — tributação autónoma própria, não implementada); às restantes,
  quando o ganho da linha é positivo, aplica uma única exclusão — 50% se referenciada no
  sub-quadro 9A (micro/pequena empresa não cotada, art.º 43.º, n.º 3) ou, senão, consoante o
  prazo de detenção (10%/20%/30% para 2-5/5-8/8+ anos) se marcada como "valores mobiliários
  admitidos à negociação/OIC abertos" (art.º 43.º, n.º 5) — aplicadas sempre, com ou sem
  englobamento (n.º 6). Quadros 10 e 11B (OIC e OIC imobiliário alternativo): a exclusão já
  vem embutida no próprio código do rendimento (G33-G35 e G42-G45), sem precisar de prazo de
  detenção. Quadro 13 (derivados/warrants/certificados): soma o "rendimento líquido" de cada
  linha diretamente, sem mais nenhuma dedução. Quadro 18 (criptoativos): isenção total do
  ganho (e da perda) quando detidos há 365 dias ou mais (art.º 43.º, n.º 22) — calculada a
  partir das datas de aquisição/realização de cada linha, não da simples colocação em 18A ou
  18B; não se aplica às linhas do Quadro 18B (contraparte fora da UE/EEE sem convenção
  aplicável — n.º 24), mesmo que detidos há mais tempo. Os Quadros 9 e 13 têm ainda um campo
  "Paraíso fiscal" por linha (só de apoio ao cálculo, sem nome oficial confirmado): aplica a
  taxa agravada de 35% em vez dos 28% gerais (art.º 72.º, n.º 18) quando não há englobamento.
  Ficam de fora do cálculo: Quadro 4A/4C (imóveis reabilitados/EGF-UGF — tributação autónoma
  com regras próprias ainda por confirmar), Quadro 9D (recapitalização — incentivo fiscal,
  não um ajuste ao ganho), Quadro 11A (alienação de UP's em OIAI — sempre englobado, sem
  exclusão, ainda não implementado), Quadro 12 (perda de residência — exit tax) e Quadro 19
  (amortização de crédito à habitação em transmissão de terrenos, Lei n.º 56/2023).
- Anexo H: Quadro 4 (rendimentos isentos — só capturado/exportado, sem efeito no cálculo:
  junta 15 códigos muito díspares — diplomatas, NATO, missões humanitárias, ex-residentes de
  um regime antigo, prémios de produtividade, etc. —, cada um com base legal própria no EBF;
  alguns exigiriam "isenção com progressividade", art.º 22.º, n.º 4, do CIRS, mas não foi
  confirmado caso a caso quais), Quadro 5 (propriedade intelectual isenta — **implementado**:
  art.º 58.º do EBF, o montante só conta por 50% no englobamento, com a exclusão limitada a
  €10.000, reduzindo diretamente o rendimento global — o valor bruto já deve estar declarado
  noutra categoria, ex: Anexo B, código 406), Quadro 6A (pensões de alimentos — dedução
  direta à coleta, art.º 83.º-A) e Quadro 6B (benefícios fiscais/deficiência — códigos 601 a
  607 com cálculo próprio; código com campo de código dá sugestões via lista de
  autocompletar). Quadro 6C (opção de declarar despesas em alternativa às comunicadas à AT) e
  Quadros 7-10 ainda sem interface própria.
- Anexo J (rendimentos obtidos no estrangeiro): Quadro 3A (identificação do titular do
  rendimento e nacionalidades) e Quadro 4 completo (trabalho dependente, Categoria A) — 4A
  (códigos A01/A02/A03, com país da fonte, rendimento bruto, contribuições para regimes de
  proteção social, imposto pago no estrangeiro e retenções em Portugal), 4B (pagamentos por
  conta), 4C (informações complementares para eliminação da dupla tributação — dias de
  permanência, trabalhador fronteiriço, motivo de residência para remunerações públicas),
  4D (regime fiscal de ex-residentes) e 4E/4E.1 (IRS Jovem, art.º 12.º-B CIRS). Nomes de
  campo confirmados contra um exemplo real, exceto os campos "TrabalhadorFronteirico",
  "TornouResidenteFuncaoPublica" e "NaoTornouResidenteFuncaoPublica" do Quadro 4C, que não
  apareciam preenchidos nesse exemplo — extrapolados por analogia com os campos vizinhos
  confirmados (mesmo valor literal "true", não "S"/"N" como é habitual nos restantes
  anexos); e Quadro 5 completo (pensões, Categoria H) — 5A (códigos H01-H04, com país da
  fonte, rendimento bruto, contribuições para regimes de proteção social e imposto pago no
  estrangeiro — sem colunas de NIF/retenção em Portugal, ao contrário do Quadro 4A), 5B
  (pagamentos por conta), 5C (origem da pensão — emprego anterior/segurança social/outra —
  e contribuições iniciais para rendas temporárias/vitalícias) e 5D (opção pelo
  englobamento das pensões de alimentos, código H03, tributadas autonomamente a 20% por
  omissão, art.º 72.º CIRS). O campo "OrigemPensaoOutra" do Quadro 5C não aparecia
  preenchido no exemplo — extrapolado por analogia, não confirmado; e Quadro 6 completo
  (empresariais/profissionais, Categoria B) — 6A (códigos B01-B13, com país da fonte,
  existência de estabelecimento estável/instalação fixa, rendimento, contribuições para
  regimes de proteção social, imposto pago no estrangeiro e retenções em Portugal) e 6B
  (dias de permanência no país da prestação dos serviços, para os códigos B03/B04 sem
  estabelecimento estável). O campo de referência à linha com rendimentos de herança
  indivisa (fora da tabela do Quadro 6B) não aparecia preenchido no exemplo — não
  implementado; e Quadro 7 completo (rendimentos prediais, Categoria F) — 7A (código único
  F01, com país da fonte, rendimento líquido e imposto pago no estrangeiro), 7B (opção pelo
  englobamento, tributados autonomamente a 28% por omissão, art.º 72.º CIRS) e 7C
  (pagamentos por conta). O campo "AnexoJq07C03" do Quadro 7C não aparecia preenchido no
  exemplo — nome extrapolado por analogia com o padrão dos Quadros 4B/5B, não confirmado —
  e, à semelhança dos campos de nacionalidade do Quadro 3A, é omitido por completo (nem
  sequer como tag vazia) quando não preenchido, ao contrário da convenção habitual de
  auto-fecho dos restantes campos opcionais; e Quadro 8 completo (rendimentos de capitais,
  Categoria E) — 8A (códigos E01 a E99 da Tabela V, com país da fonte, rendimento bruto,
  imposto pago no estrangeiro no país da fonte, imposto pago no estrangeiro no país do
  agente pagador — código do país e imposto retido, aplicável apenas ao código E23 da
  Diretiva da Poupança —, NIF da entidade retentora e retenção na fonte em Portugal) e 8B
  (opção pelo englobamento, art.º 22.º n.º 5 CIRS). Nomes de campo confirmados contra um
  exemplo real, incluindo a fórmula de cada uma das 4 somas (rendimento bruto, imposto pago
  no estrangeiro no país da fonte, imposto retido pelo agente pagador e retenção na fonte em
  Portugal); e Quadro 9 completo (mais-valias e outros incrementos patrimoniais no
  estrangeiro, Categoria G) — 9.1A (alienação onerosa de imóveis, englobamento obrigatório,
  com correção monetária e exclusão de 50% asseguradas pela liquidação automática, à
  semelhança do Anexo G), 9.1B (outros incrementos de englobamento obrigatório, código único
  G99 da Tabela VI), 9.2A (alienação de partes sociais e valores mobiliários, opção de
  englobamento, códigos G01 a G90 da Tabela VII, incluindo a coluna "respeita a valores
  mobiliários/OIC aberto?" introduzida pela Lei n.º 31/2024), 9.2A1 (identificação das
  alienações de partes sociais de micro/pequenas empresas, por referência à linha do
  Quadro 9.2A — saldo considerado em 50%, art.º 43.º n.º 3 CIRS), 9.2B (outros incrementos
  de opção de englobamento, códigos G30 a G98 da Tabela VIII), 9.2C (opção pelo
  englobamento dos Quadros 9.2A e 9.2B), 9.3 (pagamentos por conta) e 9.4A/9.4B (alienação
  de criptoativos que não constituam valores mobiliários, detidos há menos de 365 dias ou
  com perda da qualidade de residente, e respetiva opção pelo englobamento). Nomes de campo
  confirmados contra um exemplo real, incluindo a fórmula de cada soma; de notar que o
  campo de opção do Quadro 9.2C é exportado com a tag "AnexoJq092B01" — continuação da
  numeração de campos do Quadro 9.2B, e não "092C01" como seria de esperar pelo número do
  quadro nas instruções — e que o Quadro 9.4A usa "CodPaisFonte" em vez de "CodPais" como
  nos restantes sub-quadros; e Quadro 11 completo (contas de depósito/títulos abertas em
  instituição financeira não residente em Portugal — art.º 63.º-A n.ºs 8/9 LGT) — Tabela 1
  (identificação por IBAN, até 34 carateres, e BIC, até 11 carateres) e Tabela 2 (outro
  número de identificação, quando a conta não pode ser identificada por IBAN nem BIC). Nomes
  de campo confirmados contra um exemplo real; e Quadro 10 completo (rendimentos de anos
  anteriores incluídos nos Quadros 4, 5, 6, 7, 8 ou 9.1B, regime do art.º 74.º CIRS) — 10A
  (regime do n.º 1: quadro e linha de origem, ano dos rendimentos, montante e número de
  anos/fração) e 10B (opção pelo regime do n.º 3: quadro e linha de origem, ano, montante,
  contribuições para regimes de proteção social, imposto pago no estrangeiro e retenção na
  fonte). **Atenção**: o único exemplo real disponível tem este quadro vazio
  (`<AnexoJq10AT01/><AnexoJq10BT01/>`) — os nomes dos dois contentores estão confirmados,
  mas os nomes dos campos de cada linha (Quadro/NLinha/AnoRendimentos/Rendimento/...) foram
  extrapolados por analogia com o padrão já confirmado do Quadro 14 do Anexo G para o mesmo
  regime do art.º 74.º, com os nomes mais descritivos próprios do resto do Anexo J
  (ContribSocial, ImpostoPagoEstrangeiro, RetencaoFonte). Ao contrário dos restantes
  quadros do Anexo J, onde cada campo foi confirmado contra dados reais antes de
  implementar, estes ficam por confirmar até haver um exemplo preenchido — testado apenas
  com um ciclo preencher → exportar → importar → exportar de novo, idêntico, mas sem um
  ficheiro real da AT para validar os nomes escolhidos. Este anexo espelha as categorias
  A/H/B/F/E/G do território português, mas para rendimentos obtidos fora de Portugal — e
  tem agora os 11 quadros com interface própria.
  **Multi-titular** (corrigido nesta versão): cada sujeito passivo (A/B) tem o seu próprio
  Anexo J — como no XML real de um casal em que ambos têm rendimentos do estrangeiro, com um
  `<AnexoJ id="NIF">` por titular. A versão anterior só suportava um Anexo J por declaração
  (com um seletor calc-only indicando a quem pertencia), pelo que o Anexo J do segundo
  titular era simplesmente ignorado na importação — confirmado ao testar com um XML real de
  um casal em que ambos tinham Anexo J e Anexo L próprios. A interface mostra um titular de
  cada vez (abas "Sujeito passivo A/B" no topo do painel); os dados de cada titular ficam
  guardados em memória ao trocar de aba (`trocarTitularAnexoJ`), e tanto o cálculo como a
  exportação XML usam sempre os dois. A importação lê todos os `<AnexoJ>`/`<AnexoL>` do
  ficheiro e associa cada um ao titular A ou B comparando o atributo `id` com o NIF de cada
  sujeito passivo (Rosto, Quadro 03).
  **Entra no cálculo da estimativa**: Quadro 4 (trabalho dependente) e Quadro 5
  (pensões) somam-se ao mesmo titular da Categoria A nacional — a mesma dedução específica
  do art.º 25.º aplica-se ao conjunto. Quadro 6 (empresarial/profissional) soma-se à
  Categoria B, com os coeficientes do regime simplificado aplicados por analogia direta de
  código (B01-B13 → os mesmos 0,15/0,75/0,35/0,95/0,30 do art.º 31.º, com B07 — a parte já
  isenta da propriedade intelectual — a 0%, e B08/B10/B11 — artistas/desportistas, sem
  equivalente direto — ao coeficiente de omissão), sem a regra do "mínimo de despesas" (não
  há Quadro 17 equivalente aqui). Quadro 7 (prediais, Categoria F) tem motor próprio —
  **esta aplicação não tem um "Anexo F" nacional** (a categoria F não tem interface própria
  para rendimentos portugueses) — tributado a 28% por omissão ou englobado por opção (Quadro
  7B). Quadro 8 (capitais, Categoria E) soma-se à Categoria E com o mesmo padrão (28% por
  omissão, Quadro 8B para englobar). Quadro 9: imóveis (9.1A) e outros incrementos
  patrimoniais (9.1B) de englobamento obrigatório somam-se sempre ao rendimento global, sem
  correção monetária nem reinvestimento (dados não capturados no Anexo J); partes sociais
  (9.2A, com as mesmas exclusões do Anexo G — 50% para micro/pequenas empresas via 9.2A1,
  10/20/30% por prazo de detenção para valores mobiliários admitidos/OIC abertos) e outros
  incrementos (9.2B) têm opção de englobamento (Quadro 9.2C); criptoativos (9.4A) têm a
  mesma isenção total a 365 dias do Anexo G (sem o equivalente ao Quadro 18B — não há tabela
  separada para contraparte fora da UE/EEE) e opção de englobamento própria (Quadro 9.4B).
  Todos os rendimentos do estrangeiro dão direito a um crédito de imposto por dupla
  tributação jurídica internacional (art.º 81.º do CIRS) — o menor entre o imposto pago no
  estrangeiro e a fração do imposto português correspondente a esse rendimento, por
  categoria (coleta especial à taxa própria, se tributado autonomamente; fração proporcional
  da coleta geral, se englobado). Simplificação: sem o limite adicional por convenção (art.º
  81.º, n.º 2 — por país/tratado, não implementado) nem a distinção entre os métodos de
  isenção ou crédito consoante a convenção aplicável a cada país (n.ºs 9/10) — assume-se
  sempre o método do crédito, o mais comum. Ficam de fora: Quadro 10 (rendimentos de anos
  anteriores) e as informações complementares dos Quadros 4C/5C/6B (dias de permanência,
  trabalhador fronteiriço, regime de ex-residentes/IRS Jovem do estrangeiro) — continuam
  capturadas e exportadas, sem efeito no cálculo.
- Anexo L (residente não habitual — RNH — e incentivo fiscal à investigação científica e
  inovação — IFICI, art.º 58.º-A EBF): os 7 quadros têm interface própria. Quadro 1 (regime:
  RNH ou IFICI), Quadro 3A/3B (titular e se obteve o estatuto de RNH até 31/12/2019), Quadro
  4 (rendimentos obtidos em território nacional já mencionados nos Anexos A/B/C/D, por
  atividade de elevado valor acrescentado ou IFICI — 4A/4B/4C/4D, cada um com NIF da
  entidade, campo de referência no anexo de origem, códigos de atividade RNH (Portarias
  12/2010 e 230/2019) e IFICI (Portaria 352/2024/1) e código de entidade IFICI), Quadro 5
  (rendimentos obtidos no estrangeiro, já mencionados no Anexo J — 5A para as categorias A e
  B de elevado valor acrescentado, 5B para a categoria H e outros rendimentos do n.º 12 do
  art.º 72.º CIRS, anos 2020+, com os códigos A91/A92/A93 quando a origem é o Quadro 4A),
  Quadro 6 (opções de tributação para RNH — autónoma/englobamento separadas por categoria A
  e B, pergunta sobre ter-se tornado residente até 31/03/2020, opção pelo novo regime do
  n.º 12 do art.º 72.º, e método de eliminação da dupla tributação internacional, separado
  para os anos até 2019/regime transitório — Q6C1 — e para 2020 em diante — Q6C2) e Quadro 7
  (as mesmas opções de autónoma/englobamento, mas para o regime do incentivo fiscal à
  investigação científica e inovação). As escolhas exclusivas (tributação autónoma vs.
  englobamento; método de isenção vs. crédito de imposto) partilham, cada par, uma única tag
  fixa — a do campo de número mais baixo do par — cujo conteúdo é o número do campo
  efetivamente escolhido (ex: Categoria B, campos 03/04: a tag é sempre "AnexoLq06B03", com
  valor "3" se autónoma ou "4" se englobamento); **correção**: a versão anterior desta nota
  assumia que a própria tag variava com o campo escolhido (ex: campo 02 → tag "AnexoLq06B02")
  — hipótese refutada ao confrontar um exemplo real de declaração conjunta em que os dois
  titulares escolheram opções diferentes do mesmo par e a tag exportada foi a mesma nos dois
  casos, só o valor mudou; o erro afetava tanto a exportação como a importação (que inferia
  a escolha de qual tag estava presente, em vez de ler o valor dentro dela), impedindo
  importar corretamente a opção pela tributação autónoma sempre que não fosse a de número
  mais baixo do par. Nomes de campo confirmados contra um exemplo real. **Multi-titular**:
  tal como o Anexo J, cada sujeito passivo tem o seu próprio Anexo L (abas "Sujeito passivo
  A/B"); o emparelhamento com o Anexo J do mesmo titular é agora estrutural (cada par
  Anexo J/Anexo L de um titular é processado junto), já não depende de um seletor calc-only
  a indicar a quem cada anexo pertence. Cálculo: (1) IFICI — taxa
  especial de 20% (art.º 58.º-A, n.º 2, do EBF) sobre o rendimento líquido aproximado das
  Categorias A/B nacionais já cruzadas no Quadro 4A/4B (a mesma proporção líquido/bruto do
  titular, em Categoria A, ou da atividade modelada no Anexo B, em Categoria B — só há uma
  por declaração nesta aplicação), com opção pelo englobamento no Quadro 7; exclui-se do
  rendimento global a parte não englobada. (1-RNH) Mesmo cálculo, mas para o regime
  transitório do RNH (ver nota de correção abaixo), com a taxa de 20% do art.º 72.º, n.º 10,
  CIRS (redação em vigor até 2019-10-01) e a opção pelo englobamento no Quadro 6A, em vez do
  Quadro 7 do IFICI. (2) Isenção dos rendimentos do estrangeiro (Anexo J) do titular
  correspondente — o rendimento isento não entra na coleta. Para RNH (art.º 81.º, n.ºs
  4/5/6, na redação em vigor até 2019-10-01 — regime transitório) e para IFICI (art.º 81.º,
  n.º 4, redação atual), cobre as Categorias A/B/E/F/G, de forma incondicional e confiando
  na elegibilidade declarada pelo utilizador (sem verificar as condições de tributação no
  outro Estado por convenção) — como o Anexo L não tem tabela de cruzamento própria para o
  estrangeiro do IFICI nem para a Categoria E/F/G do RNH, trata-se todo o Anexo J do
  titular correspondente (ou só as Categorias A/B/H confirmadas pelo Quadro 5A/5B, no caso
  do RNH) como isento, com base só no regime declarado. A Categoria A/H isenta é excluída
  da fusão com a Categoria A nacional desse titular (deixa de passar pelo 5.º parâmetro de
  `processarCategoriaA`) e as restantes categorias isentas ficam fora do englobamento, da
  coleta especial e do crédito de imposto. **A Categoria A/B/H conta para a taxa aplicada
  ao resto do rendimento coletável** (isenção *com* progressividade — aproximação pela taxa
  média, técnica "exemption with progression" da OCDE, não a fórmula mais intrincada do
  art.º 22.º, n.º 7, por risco de má implementação), em ambos os regimes. **A Categoria
  E/F/G do RNH não conta** — isenção *sem* progressividade (ver "Correção" seguinte); a do
  IFICI conta, tal como a A/B/H (o art.º 81.º, n.º 4, atual não tem a exceção que o RNH tem
  nesta matéria). **Correção (Categoria E/F/G do RNH, regime transitório):** até aqui só a
  Categoria A/B/H do RNH era tratada como isenta — a E/F/G seguia o percurso normal do
  Anexo J (tributação autónoma às taxas do art.º 72.º, normalmente 28%/35%), por o Anexo L
  não ter um quadro de cruzamento próprio para estas categorias (ao contrário do Quadro
  5A/5B para A/B/H). Mas o n.º 5 do art.º 81.º, na redação então em vigor (preservada pelo
  art.º 329.º, n.º 2, da Lei n.º 2/2020, tal como a taxa de 20% abaixo), aplica o método da
  isenção também às Categorias E, F e G do RNH — confirmado por pesquisa datada do art.º
  81.º a 2019-06-01. Corrigido para tratar as 3 categorias como isentas tal como a A/B/H,
  mas com uma distinção adicional: o n.º 7 do mesmo artigo, nessa redação, exclui do
  englobamento obrigatório para taxa precisamente "as alíneas c) a e) do n.º 1 e o n.º 6 do
  artigo 72.º" — rendimentos de capitais, mais-valias e prediais (Categorias E/F/G) — pelo
  que esta isenção não eleva a taxa do resto do rendimento (isenção *sem* progressividade,
  ao contrário da A/B/H); confirmado com um exemplo real em que, sem esta distinção, um
  rendimento de Categoria E do estrangeiro de um RNH inflacionava artificialmente o
  imposto apurado (quer tributado a 28%, antes da 1.ª parte desta correção, quer isento
  *com* progressividade, se a isenção não distinguisse a exceção do n.º 7). **Correção
  (Categoria E/F/G do RNH/IFICI — a isenção não é obrigatória)**: a isenção acima não é
  automática/incondicional — o art.º 81.º, n.º 8 (redação então em vigor), deixa o titular
  optar pelo método do crédito de imposto em vez da isenção, desde que, nesse caso, englobe
  o rendimento (opção já capturada por esta aplicação por categoria — Quadro 7B do Anexo J
  para a Categoria F, Quadro 8B para a E, Quadro 9.2C/9.4B para a G — e já usada para decidir
  entre tributação autónoma/englobamento quando o regime não é RNH/IFICI). Esta aplicação
  tratava como isenta qualquer Categoria E/F/G de um titular RNH/IFICI incondicionalmente,
  ignorando essa opção — **confirmado com o comprovativo de entrega real de uma declaração**
  em que um titular RNH optou explicitamente pelo englobamento de um ganho com criptoativos
  (Quadro 9.4B do Anexo J) em vez de usufruir da isenção (provavelmente por a contraparte
  não residir num Estado com convenção/troca de informações aplicável a este tipo de ativo,
  uma das condições do n.º 5, alínea b) — tratá-lo como isento inflacionava o Rendimento
  Global ao incluir, na isenção, um ganho que o próprio titular já tinha corretamente optado
  por não isentar. Corrigido para a isenção automática só se aplicar quando o titular NÃO
  tiver optado pelo englobamento dessa categoria especificamente (a Categoria G, com vários
  sub-grupos — imóveis/outros incrementos de englobamento obrigatório, partes sociais,
  criptoativos —, considera-se com opção pelo englobamento quando qualquer sub-grupo com
  rendimento estiver de facto englobado). **Correção (Categoria E do RNH — código E22 fora
  dos EUA nunca é isento):** a isenção do n.º 5 do art.º 81.º exige, na sua alínea b), que o
  rendimento PUDESSE ser tributado no Estado da fonte segundo a convenção para eliminar a
  dupla tributação aplicável (ou, na sua falta, o critério do Modelo de Convenção da OCDE). O
  código E22 ("outros rendimentos de capitais sem retenção") corresponde ao artigo "Outros
  rendimentos" desse modelo, que a generalidade das convenções segue à letra — atribuindo a
  tributação em exclusivo ao Estado de residência (Portugal), nunca ao da fonte. Essa condição
  falha, portanto, para este código, pelo que a isenção RNH não se aplica — EXCETO quando a
  fonte são os EUA: a convenção Portugal-EUA tem, no artigo equivalente, uma redação diferente
  que permite também a tributação no Estado da fonte. Esta exceção aplica-se mesmo quando o
  resto da Categoria E desse titular estiver isento (e independentemente da opção pelo
  englobamento da categoria) — a parcela de rendimento E22 de fonte fora dos EUA é sempre
  separada do resto e tributada à parte, à taxa normal do art.º 72.º (28%), com direito ao
  respetivo crédito de imposto por dupla tributação. **Correção
  (regime transitório do RNH, taxa de 20% nacional):** uma
  pesquisa datada anterior tinha confirmado que a taxa fixa de 20% para atividades de
  elevado valor acrescentado do RNH (art.º 72.º, n.º 10, CIRS) está "(Revogado.)" na redação
  atual/em vigor desde 2024-01-01 — mas essa redação só se aplica a quem se inscreveu como
  RNH depois de 2020-03-31 ou que, estando abrangido pelo regime antigo, tenha optado pelo
  novo; o art.º 329.º, n.º 2, da Lei n.º 2/2020 preserva a redação anterior (em vigor até
  2019-10-01, que previa a taxa de 20%) para quem já estivesse inscrito como RNH a essa
  data, durante todo o período dos 10 anos do regime — confirmado por pesquisa datada do
  art.º 72.º a 2019-06-01 e pela disposição transitória da Lei n.º 2/2020, e validado contra
  uma nota de liquidação real de 2025 em que a AT aplicou exatamente esta taxa a um RNH com
  rendimentos de Categoria B de elevado valor acrescentado. Implementado em
  `processarAnexoLRNHNacional` (paralelo a `processarAnexoLIFICINacional`), com a mesma
  taxa de 20% (`taxaRNHCategoriaAB`) sobre o Quadro 4, mas usando a opção autónoma/
  englobamento do Quadro 6A (em vez do Quadro 7 do IFICI) e sem exigir confirmação adicional
  da elegibilidade transitória (Quadro 6B, campos 07/09) — num exemplo real esses campos não
  constavam do XML exportado apesar de a taxa de 20% estar claramente a ser aplicada pela
  AT, pelo que se segue a mesma filosofia da isenção do estrangeiro acima: confia-se na
  opção do Quadro 6A como prova suficiente de elegibilidade, só desconsiderando quando o
  campo 09 (opta pelo novo regime) estiver explicitamente assinalado. O "novo regime do
  n.º 12 do art.º 72.º" (pensões RNH desde 2020, Quadro 6B) continua "(Revogado.)" na
  redação em vigor para 2025 — sem efeito de cálculo a implementar. Ficam fora do cálculo:
  Quadros 4C/4D (contabilidade organizada/rendimentos imputados — sem Anexo C/D nesta
  aplicação) e Quadro 6C (eliminação da dupla tributação por convenção).
  **Limitação conhecida (regimes mistos entre titulares):** o cálculo por titular (acima) é
  sempre exato — cada Anexo J/L é processado com o regime e a isenção do seu próprio
  titular. Mas a carta ao cliente e o painel interno "Demonstração de liquidação" ainda
  mostram os totais de isenção/estrangeiro combinados dos dois titulares numa única secção
  (não separada por titular); num agregado em que só um dos dois beneficia de RNH/IFICI, as
  notas de isenção aparecem como aplicando-se "ao estrangeiro" em geral, sem indicar que só
  cobrem o titular correspondente — o valor da coleta continua certo, só a redação da nota
  é que fica menos precisa nesse caso específico.
- Cálculo: Categoria A/H (dedução específica — maior valor entre 8,54×IAS, art.º 25.º,
  n.º 1, al. a) e n.º 2, do CIRS, e as contribuições obrigatórias efetivamente descontadas
  — aplicada **por titular** (sujeito passivo A, B e cada dependente com rendimento próprio
  de Categoria A), não uma vez só por agregado — mais quotizações sindicais (art.º 25.º,
  n.º 1, al. c): majoradas em 100%, até 1% do bruto desse titular, ou seja até 2% do bruto
  depois de majoradas). Regimes especiais do Anexo A, também calculados por titular (secção
  "Regimes especiais do titular", dentro do separador Anexo A): exclusão de 50% para
  ex-residentes nos códigos 410/411 (art.º 12.º-A, até ao limite superior do 1.º escalão da
  taxa adicional de solidariedade do art.º 68.º-A — não a tabela geral de escalões — ou
  seja €250.000); isenção parcial do IRS Jovem (art.º 12.º-B, na redação em vigor desde
  2025-01-01: 100% no 1.º ano, 75% do 2.º ao 4.º, 50% do 5.º ao 7.º, 25% do 8.º ao 10.º,
  limite de 55×IAS por ano — só esta versão, não as fórmulas anteriores de quem entrou no
  regime em 2020-2024); redução de base por deficiência do titular (art.º 56.º-A: só 85% do
  rendimento bruto conta, exclusão máxima de €2.500); exclusão de 65% nas rendas vitalícias/
  temporárias, código 406 (art.º 54.º, n.º 2, quando a parte de capital não vem
  discriminada); e pensões de alimentos recebidas, código 405, tributadas à parte a 20%
  (art.º 72.º, n.º 9) salvo opção pelo englobamento (n.º 13 do mesmo artigo) — quando não
  englobadas, saem do rendimento global e entram como coleta especial. **Correção
  (deficiência do titular A — campo do Rosto confirmado):** a deficiência do titular era
  um campo só de apoio ao cálculo, sem nome de campo XML confirmado, por isso nunca vinha de
  uma declaração importada — tinha de se marcar sempre à mão depois de importar. Confirmado
  agora, com um exemplo real, que o Rosto, Quadro03, tem um campo `Q03C01a` com o grau de
  incapacidade do titular A (um exemplo com o valor 80 só batia certo com a Demonstração de
  Liquidação real da AT depois de se aplicar a exclusão do art.º 56.º-A — sem ela, o
  Rendimento Global calculado ficava exatamente €2.500 acima do valor real, o limite de
  exclusão desse artigo). A importação de XML passou a ler este campo e a marcar
  automaticamente a checkbox de deficiência do titular A quando o grau for ≥60% (o limiar
  legal), com uma nota a avisar; a reexportação volta a escrever `Q03C01a`, mas só enquanto
  essa checkbox continuar marcada (se o utilizador a desmarcar depois de importar, essa
  escolha explícita prevalece). O campo análogo do titular B continua por confirmar — o
  mesmo exemplo tinha, no Quadro05, um `Q05B03b` sem outro valor para comparar, pelo que se
  preserva tal como veio (sem se presumir o que significa) em vez de se ligar à deficiência
  desse titular. O ano do regime do IRS Jovem continua a ser um campo só de apoio ao cálculo
  (sem campo no XML) e por isso não é exportado; a opção pelo IRS Jovem em si (sem
  o ano) já é exportada no campo oficial do Quadro 4G do Anexo A (`AnexoAq04FT02`). O campo
  "Quotizações sindicais" da tabela do Anexo A já existia no esquema XML oficial
  (`AnexoAq04AT01SomaC05`) mas não estava ligado a nenhum campo da interface; passou a estar.
  Categoria B em regime simplificado (coeficientes do art.º 31.º, n.º 1, do CIRS — corrigidos
  nesta ronda os códigos 412/413/414/422, que não correspondiam ao texto em vigor da lei —, e
  o "acréscimo ao rendimento" quando as despesas comprovadas não atingem 15% dos rendimentos
  sujeitos a coeficiente reduzido — validado contra uma Demonstração de Liquidação real da
  AT). A este mínimo de 15% aplica-se agora a mesma fórmula da dedução específica da
  Categoria A (8,54×IAS ou, se superior, as contribuições obrigatórias para a Segurança
  Social que não tenham já sido deduzidas pelo art.º 31.º, n.º 2 — antes era um valor fixo
  à parte, que por coincidência tinha o mesmo valor numérico mas não a mesma fórmula).
  Acrescenta-se a dedução do art.º 31.º, n.º 2: as contribuições para a Segurança Social que
  excedam 10% do rendimento bruto sujeito a coeficiente 0,75/0,35 são deduzidas ao
  rendimento líquido desse titular, até à sua concorrência. Inclui ainda, para quem está no
  regime simplificado (secção "Regimes especiais do titular", no Anexo B): redução dos
  coeficientes 0,75/0,35/0,10 em 50%/25% nos dois primeiros anos de início de atividade
  (art.º 31.º, n.º 10); extensão à Categoria B da deficiência do titular (art.º 56.º-A) e do
  IRS Jovem (art.º 12.º-B) já capturados no Anexo A — reutiliza-se o mesmo campo da pessoa,
  indicando apenas a quem (sujeito passivo A ou B) pertence a atividade deste Anexo B; e uma
  exclusão de 50% para ex-residentes (art.º 12.º-A), com um novo campo próprio deste anexo
  (não há, no Anexo B, códigos equivalentes aos 410/411 do Anexo A para sinalizar isto). O
  limite de 55×IAS do IRS Jovem é combinado entre a Categoria A e a Categoria B do mesmo
  titular (é um único limite para as duas categorias, não um por categoria — art.º 12.º-B,
  n.º 5) e repartido proporcionalmente entre as duas quando a soma das duas bases excede o
  limite. Continua sem efeito no cálculo: a opção pelas regras da categoria A (Quadro 5/7 do
  Anexo B — tributação com despesas reais em vez de coeficientes) e as mais-valias dos
  Quadros 8 (afetação/alienação de imóveis afetos à atividade), 9 (reinvestimento) e 10
  (partes sociais em regime de neutralidade fiscal) — os dados continuam a ser capturados e
  exportados no XML, só não entram ainda na estimativa.
  Quociente familiar (art.º 69.º e art.º 68.º, n.º 4, do CIRS): o divisor não é só 1 ou 2 —
  soma-se 0,3 (tributação conjunta ou sujeito passivo não casado/unido de facto) ou 0,15
  (casados/unidos de facto em tributação separada) por cada dependente, com um limite à
  redução de coleta daí resultante (300/625/1.000 € para 1/2/3+ dependentes; usa-se sempre
  este limite, mais baixo que o de família monoparental — estatuto não modelado nesta
  aplicação — para nunca sobrestimar o benefício). Escalões de IRS (art.º 68.º, n.º 1,
  coluna "Normal (A)", redação em vigor desde 2025-07-23 — Lei n.º 55-A/2025 — aplicável aos
  rendimentos de 2025); dedução à coleta por dependente (art.º 78.º-A): 600 € fixos por
  dependente (300 € em responsabilidade parental conjunta com residência alternada), com
  majorações por idade em 31/12 não cumuláveis entre si — novo campo calc-only "Idade em
  31/12" na tabela de Dependentes (não exportado; sem idade indicada, não se aplica
  majoração) — +126 €/+63 € até aos 3 anos, ou, a partir do 2.º dependente por ordem de
  idade (do mais velho para o mais novo), +300 €/+150 € até aos 6 anos. Não modela a divisão
  a 50% entre duas declarações do mesmo dependente em guarda conjunta (art.º 78.º, n.ºs
  9-12 — depende de dados da declaração do outro progenitor). Dedução por pensões de
  alimentos e por benefícios/despesas de pessoas com deficiência — códigos 601
  (PPR), 602 (regimes complementares), 603 (Regime Público de Capitalização), 604-606
  (deficiência) e 607 (reabilitação urbana), com limites por idade nos códigos 601/602 —
  e deduções à coleta por despesas do e-fatura (art.º 78.º e seguintes do CIRS — gerais e
  familiares, saúde, educação, imóveis, exigência de fatura), cujos totais declarados
  também contam para o mínimo de despesas da Categoria B. As despesas comprovadas para
  esse mínimo somam ainda as contribuições para a Segurança Social e as importações/
  aquisições intracomunitárias relacionadas com a atividade (Anexo B, Quadro 17A); se o
  titular optar por declarar despesas com pessoal/rendas de imóveis/outras despesas em
  alternativa ao e-fatura (Quadro 17C), só essas contam (não se somam ao e-fatura). Os
  restantes códigos do Quadro 6B do Anexo H (mecenato científico/social/cultural/
  ambiental, donativos a igrejas, etc.) ficam registados no XML mas fora do cálculo.
  **Importante**: estas despesas não podem ser importadas de um XML — confirmado ao testar
  com uma declaração real: a AT calcula-as a partir da sua própria base de dados de faturas
  no momento da liquidação, não a partir de um campo da declaração submetida, pelo que não
  constam de nenhum Modelo 3 exportado (nem deste, nem de nenhum outro). Têm de ser
  introduzidas manualmente a partir da consulta de despesas do e-fatura no Portal das
  Finanças, ou da nota de liquidação de um caso já tratado — nota acrescentada ao painel
  correspondente da aplicação.
- Exportação XML validada byte-a-byte contra 4 exemplos reais fornecidos (esqueleto vazio,
  sujeito passivo único, casal com tributação conjunta e dependente em guarda conjunta,
  e uma declaração completa com todos os anexos preenchidos).
- Estimativa no ecrã e carta ao cliente estruturadas como a Demonstração de Liquidação de
  IRS da AT (Rendimento Coletável → Coleta → Coleta Líquida → Retenções/Pagamentos →
  Resultado), simplificada, com valores formatados com separador de milhares (100.000,00).
  A estimativa no ecrã (`index.html`, `#resultado`) mostra ainda um painel de referência
  interna com a estrutura e numeração completas das 25 linhas da Demonstração de
  Liquidação (ver nota de código em `renderizarDemonstracaoLiquidacao`) — não se destina ao
  cliente, só para conferir a estimativa linha a linha contra uma liquidação real.
- **Carta ao cliente em papel timbrado da RFF** (Rogério Fernandes Ferreira &amp; Associados):
  logótipo embutido em base64 (`assets/rff-logo.png`, incluído também em `src/letter.js`),
  paleta e tipografia de carta de escritório de advogados (sem caixas cinzentas género
  aplicação web), estrutura de carta formal (assunto, corpo, despedida, assinatura do
  escritório) e um rodapé legal próprio, em vez do aviso genérico anterior. As notas
  explicativas de cada regime foram encurtadas para o essencial (uma frase, sem repetir
  "simplificação:" a cada linha) — o detalhe técnico completo com todas as simplificações
  fica apenas no painel de referência interna, não na carta. Nova secção "Rendimentos de
  jurisdições com regime fiscal privilegiado": cruza o código de país de cada linha do
  Anexo J com a lista da Portaria n.º 150/2004 (parâmetro
  `paraisosFiscaisPortaria150_2004`, confirmada em vigor a 2025-09-06) e discrimina, por
  país, os rendimentos do estrangeiro daí provenientes — informativo, sem efeito de
  cálculo além do já refletido pelas taxas agravadas existentes.
  **Seleção de idioma (português/inglês/francês)**: novo seletor junto ao botão "Gerar
  carta ao cliente" (`index.html`, campo `cartaIdioma`); `gerarCartaHTML` passa a aceitar
  um parâmetro `idioma` (por omissão `"pt"`) e traduz toda a carta — textos fixos,
  frases narrativas por categoria, formatação de moeda/percentagem (separadores
  "1.234,56" em português, "1,234.56" em inglês, "1 234,56" em francês, com o símbolo €
  antes do valor em inglês) e os nomes dos 73 países/territórios da Portaria n.º
  150/2004 e dos rótulos das deduções do art.º 78.º/Anexo H Quadro 6B mais comuns
  (parâmetros `deducoesArt78Traducao`/`deducoesAnexoHQuadro6BTraducao`). Os termos
  técnicos específicos do sistema fiscal português (IRS, Categoria A-H, IAS, NIF) mantêm-se
  por não terem equivalente direto, com glosa em inglês/francês nas linhas onde aparecem.
  Tradução cuidada mas não revista por um falante nativo de cada língua — convém que
  alguém do escritório confirme antes de enviar a um cliente real.
  **Rodapé legal reescrito**: o aviso genérico anterior (focado em "não substitui a
  declaração... nem constitui aconselhamento definitivo") deu lugar a um texto mais direto,
  nas três línguas, que primeiro afirma a conformidade com a legislação fiscal portuguesa e
  a base (informação/documentação disponibilizada até à data) em que assenta a estimativa, e
  só depois esclarece, em poucas palavras, a sua natureza meramente indicativa e que a
  liquidação final da AT pode divergir do valor apurado, por efeito dos critérios de
  interpretação da própria AT.
- **Importação de XML**: permite carregar uma declaração já exportada do Portal das
  Finanças e continuar a trabalhar a partir dela, em vez de começar sempre em branco.
  Testado com round-trip perfeito (importar e voltar a exportar sem alterar nada dá
  exatamente o mesmo ficheiro) em todos os exemplos fornecidos.
- **Documentos anexados**: novo separador "Documentos" para carregar ficheiros de apoio
  (comprovativos, a declaração XML original, a Demonstração de Liquidação da AT, etc.) —
  ficam listados com nome, tipo, tamanho, data e uma nota editável, com opção de transferir
  ou remover cada um. Guardados em base64 (`FileReader.readAsDataURL`), só no browser, nunca
  enviados para lado nenhum; servem para facilitar a revisão de quem valida a estimativa e
  como registo para consulta futura — mas só persistem entre sessões dentro de um "ficheiro
  de trabalho" (ver abaixo), não fazem parte do XML (Modelo 3) oficial.
- **Guardar/Abrir ficheiro de trabalho**: até agora só era possível exportar o Modelo 3
  oficial (que não tem campo para despesas e-fatura, ajustes manuais, documentos anexados,
  nem alguns regimes especiais sem campo XML confirmado — ver nota em `parse.js`) — ou seja,
  dava para trabalhar no simulador, mas não para guardar o progresso e continuar depois.
  Os botões "Guardar ficheiro de trabalho" (ação, junto a "Exportar XML") e "Abrir ficheiro
  de trabalho" (topo da página, junto a "Importar XML") gravam/restauram TODO o estado da
  aplicação num ficheiro `.json` descarregável: por baixo, embrulha o mesmo XML que
  "Exportar XML" gera (reaproveitando toda a fidelidade do round-trip já testada, via
  `construirModeloXML`/`processarXMLImportado`, ambos partilhados entre as duas
  funcionalidades) mais um objeto `extras` com tudo o que não tem campo oficial — despesas
  e-fatura, despesas da atividade da Categoria B, os 3 ajustes manuais da liquidação, nomes
  dos titulares, idioma da carta, regimes especiais sem campo XML (deficiência do titular B,
  ano do regime do IRS Jovem) e os documentos anexados. Testado de ponta a ponta: guardar,
  recarregar a página do zero (simula fechar o browser) e reabrir repõe exatamente o mesmo
  estado.
- **Navegação por separadores**: o formulário está organizado em separadores (Agregado
  Familiar, Anexo A, Anexo B, Despesas e-Fatura, Anexo H) com uma barra lateral de
  navegação, para não ficar uma página só a crescer à medida que se adicionam anexos.
  Os botões "Calcular estimativa" / "Exportar XML" / "Gerar carta" ficam sempre visíveis,
  fora dos separadores.
- **Quadros retráteis**: dentro de cada separador, cada Quadro (ex: "Alienação onerosa de
  imóveis (Quadro 4)") é um cartão que se fecha/abre ao clicar no título — fechado por
  defeito, exceto o primeiro de cada anexo. Anexos grandes como o G (19 quadros) ou o J
  (11 quadros) deixam de mostrar dezenas de tabelas todas abertas ao mesmo tempo; em vez
  disso mostram um índice de títulos clicáveis, reduzindo drasticamente o scroll e o
  "peso" visual. Os quadros do Anexo J (9, 10, 11) e do Anexo L (4-7) que por sua vez
  agrupam vários sub-quadros ficam com dois níveis: um cartão exterior mais claro
  (`grupo-quadros`) a conter os cartões dos sub-quadros. É puramente estrutural — gerado
  por um script de transformação (não commitado) que envolve cada `<h3>`/`<h2>` interno
  num `<details>`, sem tocar em nenhum id, classe ou lógica JS — e as tabelas de cada
  quadro ganharam também um contentor com scroll horizontal próprio (em vez de alargar a
  página toda) para as tabelas mais largas (Quadro 18, FIFO, etc.). No Anexo J (originalmente
  uma lista plana de ~20 quadros, difícil de percorrer), os Quadros 4A-4E.1, 5A-5D, 6A-6B,
  7A-7C e 8A-8B ganharam o mesmo agrupamento por categoria de rendimento (Categoria A, H, B,
  F, E — o Quadro 9, Categoria G, já tinha o seu próprio agrupamento), reduzindo a 9 os
  cartões de topo visíveis de imediato, sem alterar nenhum id, classe ou lógica.
  página toda) para as tabelas mais largas (Quadro 18, FIFO, etc.).
- **Modelos Excel (.xlsx) para preencher linhas fora da aplicação**: em tabelas
  selecionadas, os botões "Descarregar modelo (Excel)" / "Importar Excel preenchido"
  permitem descarregar um ficheiro `.xlsx` real com os cabeçalhos da tabela e, nas colunas
  de código (ex: código de rendimento, titular, tipo de imóvel, país da fonte), uma lista
  pendente (dropdown) com os valores válidos — construída a partir dos mesmos `<datalist>`
  já usados na interface, para nunca haver duas fontes de verdade diferentes para os mesmos
  códigos. Depois de preenchido em Excel (ou LibreOffice Calc, Google Sheets, etc.) e
  voltado a importar, as linhas aparecem automaticamente na tabela, sem ter de digitar uma
  a uma na aplicação.

  As 31 colunas de país (código do país da fonte/contraparte/entidade gestora, nos Anexos
  G, H, J e L) têm uma lista pendente comum (`<datalist id="listaPaises">`, 244 países,
  territórios e regiões) construída a partir da Tabela X — a lista oficial de países e
  respetivos códigos que consta no final das instruções de preenchimento dos Anexos G, J e
  L — e que passou também a estar disponível diretamente na interface (não só no modelo
  Excel), ao contrário dos outros campos de código que já tinham `<datalist>` próprio desde
  o início.

  O ficheiro `.xlsx` é construído **à mão, sem bibliotecas externas** (`index.html`,
  secção "Modelos Excel"): é tecnicamente um ZIP com XML lá dentro, escrito byte a byte
  (incluindo o CRC32 e a estrutura de diretório central do ZIP) e gerado sempre sem
  compressão ("store"), o que simplifica a escrita. A leitura (do ficheiro já editado e
  gravado pelo Excel) tem de lidar com compressão "deflate", que é o que o Excel usa
  sempre ao gravar — para isso usam-se as APIs nativas do browser
  `CompressionStream`/`DecompressionStream` (sem bibliotecas; precisam de um browser
  razoavelmente recente, 2022 em diante). A leitura resolve a folha de dados pelo *nome*
  ("Dados") através de `workbook.xml` + `workbook.xml.rels` — não por um caminho fixo —
  e sabe interpretar tanto texto inline como a tabela de "shared strings" que o Excel usa
  ao gravar, para aguentar um ficheiro real reaberto e editado em Excel, não só o que a
  própria aplicação gerou. Testado com um ciclo completo: gerar o modelo, preenchê-lo
  programaticamente com a biblioteca Python `openpyxl` (simulando o Excel, incluindo a
  compressão "deflate" e referências de "shared strings" que o Excel escreve), e
  reimportar — valores de texto, números e os campos com dropdown ficam todos corretos.

  Disponível em **todas as 80 tabelas de linhas** da aplicação (Anexos A, B, Dependentes,
  E, G, H, J e L) — a única tabela de "linhas" sem este mecanismo é a grelha fixa de
  despesas do Quadro 7 do Anexo B (encargos em caso de opção pela categoria A/ato isolado
  superior a €200.000), que não tem botão de adicionar linha porque o número de linhas é
  fixo pela própria AT, não havendo "modelo" que faça sentido descarregar. O mecanismo é
  genérico (`CONFIG_MODELOS_TABELA` em `index.html`): alargar
  a outra tabela nova no futuro é só acrescentar uma entrada à configuração e os dois
  botões junto à tabela em causa. As colunas de checkbox da interface (ex: "sem imposto
  pago no estrangeiro", "opta pela guarda conjunta") tornam-se um dropdown Sim/Não no
  modelo, e são interpretadas de volta como verdadeiro/falso ao importar (aceita "Sim",
  "S", "1", "true" ou "X", sem distinguir maiúsculas/minúsculas, como verdadeiro).

  A configuração de todas as 78 tabelas foi gerada por um pequeno script de extração
  (não faz parte da aplicação) que lê cada função `adicionarLinhaX` de `index.html` e
  infere a estrutura de colunas (classe CSS, tipo de campo, lista de opções) diretamente
  do HTML de cada linha — para garantir que a configuração reflete exatamente o que já
  está implementado, sem transcrever à mão classe a classe. Esse processo apanhou duas
  armadilhas reais que valem a pena registar: (1) uma primeira versão do extrator,
  baseada em expressões regulares à procura do fecho de cada função, confundiu o fecho de
  uma função curta de uma linha com o de uma função posterior, atribuindo as colunas
  erradas a uma tabela errada — corrigido reescrevendo o extrator com contagem de
  chavetas; (2) as colunas de checkbox nem sempre têm os atributos HTML pela mesma ordem
  (`class` antes de `type="checkbox"` nalgumas tabelas, a ordem inversa noutras), o que
  inicialmente fez com que 18 das 20 colunas de checkbox da aplicação fossem classificadas
  como texto simples — corrigido com um extrator de atributos independente da ordem.

- **Calculadora FIFO para criptoativos (Anexo G, Quadro 18)**: um "livro de transações"
  autónomo (tabela "Calculadora FIFO para criptoativos", entre o Quadro 18 e o Quadro 19
  do Anexo G) onde se regista cada compra e venda de cada criptoativo (ativo, tipo, data,
  quantidade, valor total e despesas), por qualquer ordem — a aplicação ordena
  automaticamente por data. O botão "Calcular FIFO e preencher Quadro 18" aplica o método
  FIFO ("First In, First Out", exigido pelo Código do IRS para criptoativos fungíveis): para
  cada venda, consome primeiro as unidades compradas mais antigas ainda disponíveis para
  esse ativo, dividindo a venda por vários "lotes" de compra quando uma só venda esgota mais
  do que um lote (cada lote parcialmente consumido gera uma linha própria no Quadro 18, com
  a data/valor de aquisição e uma fração proporcional do valor de realização e das despesas
  da venda). As despesas de compra somam-se ao valor de aquisição do lote (custo de
  aquisição); as despesas de venda são divididas proporcionalmente pelas linhas geradas a
  partir dessa venda. Cada venda indica para qual sub-quadro deve ir (18A ou 18B) — a
  aplicação não consegue inferir essa classificação legal (residência da contraparte,
  existência de ADT, etc.) a partir do livro de transações, por isso fica a cargo de quem
  preenche; se não for indicado, assume-se 18A com um aviso. Vendas sem lotes de compra
  suficientes no livro (histórico incompleto) geram um aviso explícito em vez de um valor
  silenciosamente errado, e a parte sem cobertura não é incluída no Quadro 18. Antes de
  substituir as linhas do Quadro 18A/18B, mostra uma confirmação com o resumo do que vai
  mudar e a lista de avisos.

  Esta tabela tem o mesmo suporte de modelo Excel (download/upload) das restantes — incluindo
  dropdowns para o tipo de transação, o quadro destino, o titular e os países — pelo que o
  livro de transações também pode ser mantido num ficheiro Excel entre sessões (a própria
  aplicação não grava o livro em lado nenhum, só o resultado já aplicado ao Quadro 18). É
  uma **ferramenta de apoio ao preenchimento, não um campo do XML oficial**: o livro de
  transações em si nunca é exportado para a declaração — só os valores que resultam do
  cálculo, já dentro das linhas normais do Quadro 18A/18B.

- **Calculadora FIFO para partes sociais e valores mobiliários (Anexo G, Quadro 9 /
  Anexo J, Quadro 9.2A)**: o mesmo mecanismo do parágrafo anterior, mas para ações,
  quotas, obrigações, unidades de participação, etc. (tabela "Calculadora FIFO para
  partes sociais e valores mobiliários", a seguir ao Quadro 9 do Anexo G). O ativo é
  identificado livremente (p. ex. pelo ISIN ou pelo nome do título) para agrupar as
  compras/vendas do mesmo título. Cada venda indica para onde deve ir o resultado —
  Quadro 9 do Anexo G (sujeitos passivos residentes) ou Quadro 9.2A do Anexo J (não
  residentes, opção de englobamento) — já que os dois quadros pedem campos diferentes
  (o Anexo G tem titular e NIF da sociedade; o Anexo J tem país da fonte e imposto pago
  no estrangeiro, mas não titular) e usam listas de códigos de rendimento distintas
  (G01-G26 num, G01-G90 no outro, com significados que não coincidem código a código).
  Por isso a coluna "Código" muda de lista pendente automaticamente consoante o quadro
  destino escolhido nessa linha, tanto na interface como (com uma lista fixa de base,
  por ser uma só coluna por ficheiro) no modelo Excel. O imposto pago no estrangeiro de
  cada venda é também dividido proporcionalmente pelos lotes consumidos, tal como o
  valor de realização e as despesas. Tal como na calculadora de criptoativos, é apenas
  uma ferramenta de apoio — o livro de transações não é exportado no XML, só o resultado
  já aplicado às linhas do Quadro 9/9.2A — e não cobre as sub-tabelas de regimes especiais
  do Quadro 9 (9A-9E, que são referências por número de linha a um regime especial, não
  compras/vendas a calcular).

- **Nota/origem por linha de rendimento, discriminada na carta para cliente**: todas as
  tabelas de rendimento com nota (Anexo A, Anexo B — Quadro 4, Anexo E — Quadros 4A/4B,
  Anexo G — Quadros 4, 7, 9 e 18A/18B, e as tabelas principais do Anexo J — 4A, 5A, 6A,
  7A, 8A, 9.1A, 9.2A, 9.4A) ganharam uma coluna extra, opcional, de "Nota/origem": um
  texto livre para identificar de onde vem aquele rendimento (ex: "EDP", "JP Morgan",
  "Fidelity"). Não é um campo oficial — não é exportado no XML da declaração, existe só
  para apoiar o preenchimento e a comunicação com o cliente, e por isso também não é
  usado em mais nenhum cálculo.

  Ao gerar a carta, cada categoria já coberta pelo motor de cálculo (Categoria A,
  Categoria B, Categoria E — conforme opção pelo englobamento, Categoria G dos Quadros
  4 e 7) passa a mostrar, numa frase narrativa a seguir ao total da categoria, o que foi
  considerado e de onde veio — só quando pelo menos uma linha tem nota preenchida (sem
  notas, a categoria fica só com o total, sem mais nada a dizer). Quando uma única nota
  cobre a totalidade do valor da categoria, a frase não repete o montante: "Foram
  considerados 50.000,00 € de rendimentos do trabalho dependente e de pensões
  (Categoria A), pagos pela entidade EDP." Com várias origens — ou quando as notas não
  cobrem a totalidade — enumera cada uma com o seu valor e, havendo diferença, refere-a
  como "origem não especificada": "Foram considerados 9.000,00 € de rendimentos de
  capitais — juros e dividendos (Categoria E), provenientes de JP Morgan (5.000,00 €) e
  Fidelity (4.000,00 €)." Linhas sem nota continuam a somar normalmente para o total da
  categoria, sem forçar menção própria. Nos Quadros 4 e 7 do Anexo G, como o valor
  mostrado na categoria já é o resultado do cálculo da mais-valia (50% do saldo, com
  eventuais exclusões por reinvestimento), a frase usa antes o valor de realização
  somado de todas as linhas (identificado como tal na própria frase), que não é o mesmo
  valor da categoria — é só informação do montante considerado por origem, não uma
  reconciliação do cálculo.

  As tabelas com nota que **ainda não entram no motor de cálculo** (Anexo G Quadros 9 e
  18A/18B, e todo o Anexo J — regime de não residentes, ver "Por confirmar/próximos
  passos") também geram frase, mas numa secção própria da carta, "Outros elementos
  registados", e com o verbo "registados" em vez de "considerados" — para não sugerir
  que esses valores influenciaram a estimativa quando na realidade ainda não entram no
  cálculo. Esta secção só aparece quando há pelo menos uma nota preenchida nessas
  tabelas.

- **Notas administrativas na carta (regime de tributação, dependentes, contas no
  estrangeiro, IBAN)**: logo após a saudação, a carta lista, em formato compacto, o
  regime de tributação (conjunta/separada — não existe um campo de "estado civil"
  próprio; usa-se o que a aplicação já sabe, sem inventar informação não indicada), os
  dependentes considerados (por nome, quando preenchido — ver abaixo — ou por NIF), as
  contas no estrangeiro declaradas no Quadro 11 do Anexo J (por IBAN ou outro número de
  identificação) e o IBAN indicado para reembolso. Cada item só aparece quando há algo a
  dizer (nunca mostra "0 contas" ou uma lista vazia).

  A tabela de Dependentes ganhou um campo opcional "Nome", só para a carta (fora do
  XML — a declaração oficial só pede o NIF), para a nota poder identificar cada
  dependente por nome em vez de pelo NIF.

- **Nome do(s) sujeito(s) passivo(s), para a carta soar a carta de acompanhamento**:
  dois campos opcionais no Rosto ("Nome Sujeito Passivo A/B", só para a carta — não
  fazem parte do XML) permitem personalizar a abertura da carta para cliente. Quando
  preenchidos, a carta substitui a antiga linha solta "Sujeito passivo A — NIF X" por
  uma saudação ("Exmo(a). Senhor(a) Maria Silva," ou, em tributação conjunta com os
  dois nomes, "Exmos. Senhores Maria Silva e João Silva,") seguida de uma frase de
  abertura ao estilo de uma carta de acompanhamento ("Junto se remete a estimativa do
  Imposto sobre o Rendimento das Pessoas Singulares (IRS) relativa aos rendimentos de
  X, elaborada com base nos elementos disponibilizados.") e só depois a identificação
  por NIF, em letra mais pequena. Sem nome preenchido, mantém-se o comportamento
  anterior (linha simples por NIF), para não haver saudações vazias/estranhas.

A estrutura XML dos Anexos G1, SS ainda **não** está mapeada em detalhe — são emitidos
apenas com o cabeçalho ano/NIF quando se começa em branco. O mesmo se aplica aos Quadros
11-16 e 18 do Anexo B e ao Quadro 6C + Quadros 7-10 do Anexo H (os Anexos G, J e L já estão
mapeados na íntegra — embora os nomes de campo do Quadro 10 do Anexo J não estejam
confirmados contra dados reais, ver nota acima). Ao **importar** uma declaração que
já tenha dados nessas secções, esses dados são preservados tal como estavam (mas ainda não
podem ser vistos/editados na interface) e mantidos ao exportar de novo — para não haver
perda de informação.

## Por confirmar / próximos passos

1. **Rosto Quadros 7 e 8B** — significado já conhecido, mas ainda sem interface própria.
   **Rosto Quadros 11 e 13** — já têm interface própria (ver secção "Rosto" acima), mas os
   nomes de campo do NIF/IRS/IVA do Quadro 11 e das linhas do Quadro 13 (ano/categoria)
   continuam por confirmar contra um exemplo real preenchido — só o padrão de tag fixa do
   motivo/entidade (`Q11B01`, `Q13B01`) e o nome da tabela `Rostoq13T01` estão confirmados.
2. **Anexo B com 2 sujeitos passivos** — resolvido. O segundo anexo repete-se exatamente
   como o Anexo J/L: um `<AnexoB>` com atributo `id` = NIF de cada titular, confirmado com
   um XML real de um casal em que ambos tinham Anexo B próprio. **Correção**: até aqui a
   aplicação só lia o primeiro `<AnexoB>` do ficheiro — ao importar uma declaração em que
   ambos os titulares tinham atividade empresarial/profissional própria, todo o rendimento
   de Categoria B do segundo titular desaparecia silenciosamente do cálculo (e, quando esse
   titular tinha optado pelo englobamento do seu regime especial de Anexo L — RNH/IFICI —,
   o rendimento tributável desse regime ficava a zero em vez de entrar no Rendimento Global),
   produzindo uma estimativa muito distorcida (Rendimento Global muito abaixo do real,
   tributações autónomas desproporcionalmente dominantes no total). Corrigido em parse.js/
   build.js/calc.js: `anexoBPorTitular` passa a ser lido, exportado e usado no cálculo por
   titular, tal como o Anexo J/L. A interface só tem formulário de edição para UM Anexo B
   (sempre tratado como titular A); o Anexo B do segundo titular, quando vem de uma
   declaração importada, fica preservado tal como veio (sem interface própria ainda) mas
   entra corretamente no cálculo e na reexportação — com um aviso visível ao importar.
   **Limitação conhecida**: as despesas de e-fatura (usadas como proxy das despesas da
   Categoria B, art.º 31.º, n.º 13) só têm secção própria na interface para o titular A; ao
   segundo titular aplica-se 0, o que pode sobrestimar ligeiramente o seu "acréscimo ao
   rendimento" por falta de despesas comprovadas — nunca subestima o imposto apurado.
   **Anexo SS com 2 sujeitos passivos** continua por confirmar (não testado).
3. **Anexo B, Quadro 17C/17D** — nomes de campo (`AnexoBq17C17051-17054`, `AnexoBq17DT01`)
   extrapolados do padrão confirmado no 17A/17B, não validados contra um exemplo com a
   opção "declarar despesas em alternativa" preenchida. **Anexo B, Quadro 10C — modalidade
   de pagamento** — só se confirmou o valor 1 = imediato; 2 = diferido e 3 = fracionado são
   extrapolados por analogia (ordem no formulário), não confirmados. **Anexo B, Quadros 7 a
   10 → efeito no cálculo**: os dados de encargos da opção pela categoria A (Quadro 7,
   limites dos artigos 25.º/27.º do CIRS) e de mais-valias (Quadros 8, 9 e 10 — alienação
   de imóveis, reinvestimento, partes sociais) já são capturados e exportados, mas a
   estimativa ainda não os usa no cálculo — regras próprias e complexas (correção
   monetária, percentagem de exclusão de tributação, prazos de detenção, etc.) por
   implementar. **Anexo B, Quadros 11, 12, 14, 15, 16 e 18** — prejuízos fiscais em
   sucessão, tributação autónoma, alojamento local/RNH, alienação de imóveis dos AIMI,
   despesas do art.º 31.º-A, mais-valias por incêndios florestais — ainda sem interface
   própria. **Anexo B, Quadro 13A/13C/13D/13E/13F/13H** — semântica confirmada contra as
   instruções de preenchimento oficiais (ver secção "Anexo B" acima), mas nomes de campo
   das respetivas tabelas por confirmar contra um exemplo real preenchido antes de lhes dar
   interface própria (só o 13B e o 13G já têm).
4. **Anexo H, Quadro 6B** — calculados os códigos 601 a 607; os de mecenato (609 em
   diante — científico/social/cultural/ambiental/donativos, dezenas de códigos com
   condições de elegibilidade próprias) continuam só registados no XML, sem entrar no
   cálculo. Os limites/taxas de 601-607 são os que têm menos confirmação em toda a app —
   as instruções do anexo não indicam percentagens (vêm do Estatuto dos Benefícios
   Fiscais), por confirmar antes de uso real, principalmente os códigos 603 a 606.
   Quadro 6C (despesas declaradas em alternativa às da AT) e Quadros 7-10 também por
   implementar.
5. **Anexo G — cálculo de mais-valias** — os Quadros 4 (imóveis) e 7 (cessão de posições
   contratuais) entram na estimativa, com correção monetária e isenção por reinvestimento
   em habitação própria (só o Quadro 4) e exclusão de 50%. Não trata ainda os imóveis do
   Quadro 4A/4C (tributação autónoma) nem os isentos do Quadro 4F (corretamente excluídos
   do saldo, mas sem cálculo próprio). Os coeficientes de desvalorização da moeda usados são
   os da Portaria n.º 382/2025/1 (bens alienados em 2025) — fornecidos pelo utilizador.
   Ainda por implementar: tributação autónoma do Quadro 4A/4C, e os restantes quadros do
   anexo (6, 8, 9, 10, 11, 12, 13, 14, 18 — vários dependem de taxas de tributação autónoma
   do art.º 72.º CIRS ainda por confirmar, para quando não se opta pelo englobamento no
   Quadro 15; os Quadros 10/11A/11B/14, sem essa dependência, são bons candidatos para a
   próxima ronda). Cada anexo novo por implementar do zero (G1, SS) vai precisar de um
   exemplo XML preenchido + as respetivas instruções de preenchimento, tal como foi feito
   para os Anexos A, B, E, G, H, J e L.
6. **Anexo J — confirmar os nomes de campo do Quadro 10** (rendimentos de anos anteriores,
   regime do art.º 74.º CIRS) contra um exemplo real preenchido — implementado por
   extrapolação a partir do padrão confirmado do Quadro 14 do Anexo G (ver nota acima),
   porque o único exemplo disponível tem este quadro vazio. Continua só registado no XML,
   sem entrar no cálculo (ver secção "Anexo J" acima para o que já entra). O Anexo L
   (RNH/IFICI) já tem a taxa especial do IFICI e a isenção com progressividade do
   estrangeiro (ver secção "Anexo L" acima); ficam por confirmar as taxas liberatórias do
   art.º 71.º CIRS que o Quadro 8B do Anexo J usa por omissão quando não se opta pelo
   englobamento dos capitais (28%, igual à Categoria E nacional) — variam por tipo de
   rendimento (código) e ainda não foram confirmadas uma a uma, ao contrário de outras taxas
   autónomas já confirmadas (Quadro 5A código H03, pensões de alimentos a 20%; Quadro 7B,
   rendimentos prediais a 28%).
7. **Parâmetros fiscais em `data/parametros_2025.js`** (escalões, IAS, deduções) são a
   melhor estimativa disponível — devem ser confirmados contra a Tabela de Retenção/OE2025
   antes de qualquer estimativa ser entregue a um cliente real.
8. **Deduções à coleta (art.º 78.º e seguintes do CIRS)** — implementadas (despesas gerais
   e familiares, saúde, educação, imóveis, exigência de fatura), com taxas e limites em
   `data/parametros_2025.js` (a validar). Falta ainda o limite geral e decrescente por
   escalão de rendimento (art.º 78.º-B) que reduz o total de deduções para rendimentos
   coletáveis mais altos — a app aplica os limites por categoria mas não esse teto global.

## Convenção: campos de código

Todos os campos de "código" (código de rendimento, código de benefício, etc.) usam um
`<input>` de texto normal com uma lista de sugestões (`<datalist>`) ao lado da tabela —
nunca um `<select>` rígido. Isto porque:

- Um `<select>` só com os códigos mais comuns causa perda silenciosa de dados ao importar
  uma declaração com um código fora dessa lista (foi um bug real, corrigido no Anexo A —
  o campo de código do Quadro 4A só tinha 4 das 19 opções possíveis).
- O `<datalist>` dá as sugestões mais úteis, mas continua a aceitar qualquer valor, incluindo
  códigos raros que a app ainda não lista (ex: os códigos de mecenato do Anexo H).

Ao adicionar um anexo novo com um campo de código, seguir o mesmo padrão: `<input list="idDoDatalist">`
+ `<datalist id="idDoDatalist">` com as opções mais comuns desse quadro, com o código e uma
descrição curta (`<option value="401">401 — Descrição</option>`).

## Estrutura do código

```
index.html          formulário e interface
src/calc.js          motor de cálculo (Categoria A)
src/xml/build.js      gerador do XML Modelo3IRSv2026
src/xml/parse.js      importador do XML Modelo3IRSv2026
src/letter.js         gerador da carta/estimativa em HTML
data/parametros_2025.js  escalões, deduções, IAS (a validar)
examples/             modelos de dados de teste, validados contra XML reais
```

Todos os ficheiros `.js` são scripts normais (não módulos), carregados por `index.html`
via `<script src="...">`, precisamente para que a aplicação funcione ao abrir o ficheiro
diretamente (`file://`) sem precisar de servidor.
