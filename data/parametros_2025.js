// Parâmetros fiscais (escalões, deduções, IAS) para os rendimentos de 2025.
//
// Escalões de IRS (art.º 68.º, n.º 1, coluna "Normal (A)"), IAS e deduções dos
// descendentes/ascendentes (art.º 78.º-A) confirmados contra a redação do CIRS em vigor a
// 2025-12-31 (Lei n.º 55-A/2025, de 22 de julho, alterou os escalões a partir dos
// rendimentos de 2025) e a Portaria n.º 6-B/2025/1 (IAS). Os restantes valores (coeficientes
// do regime simplificado, taxas especiais, limites de deduções por despesas, etc.) mantêm a
// proveniência documentada em cada bloco abaixo; os assinalados "a confirmar" continuam por
// validar antes de uso com clientes reais.
//
// Ficheiro carregado como <script> normal (não módulo) para poder ser aberto
// diretamente com duplo-clique, sem servidor. Expõe-se em window.PARAMETROS_2025.

(function (root) {

const PARAMETROS_2025 = {
  ano: 2025,
  IAS: 522.50,
  // Art.º 68.º, n.º 1, do CIRS, coluna "Normal (A)" — redação em vigor desde 2025-07-23
  // (Lei n.º 55-A/2025), aplicável aos rendimentos do ano de 2025. A coluna "Média (B)" da
  // tabela oficial não é um conjunto de taxas adicional: é só o resultado acumulado de
  // aplicar estas taxas normais progressivamente (conferido: taxa média ao limite de cada
  // escalão = coleta acumulada até esse limite ÷ esse limite) — por isso basta esta tabela
  // de taxas marginais para reproduzir a fórmula do art.º 68.º, n.º 2.
  escaloesIRS: [
    { ate: 8059,  taxa: 0.125 },
    { ate: 12160, taxa: 0.16  },
    { ate: 17233, taxa: 0.215 },
    { ate: 22306, taxa: 0.244 },
    { ate: 28400, taxa: 0.314 },
    { ate: 41629, taxa: 0.349 },
    { ate: 44987, taxa: 0.431 },
    { ate: 83696, taxa: 0.446 },
    { ate: null,  taxa: 0.48  }
  ],
  // Art.º 68.º-A do CIRS (taxa adicional de solidariedade), sem alterações desde 2016-03-31
  // (mesmos limiares usados há anos — ver também `exResidentesCategoriaA.limiteExclusao`,
  // que cita o mesmo 1.º escalão de €250.000). Incide sobre o rendimento coletável que
  // exceda €80.000 (2,5%) e, acima de €250.000, mais 5% sobre o excedente. Em tributação
  // conjunta, aplica-se a metade do rendimento coletável e multiplica-se o resultado por 2
  // (n.º 3) — não ao quociente familiar completo (por dependentes), só à divisão por 2 da
  // tributação conjunta.
  taxaAdicionalSolidariedade: {
    limiar: 80000,
    limiarSuperior: 250000,
    taxaIntermedia: 0.025,
    taxaSuperior: 0.05
  },
  // Art.º 25.º, n.º 1, al. a) e n.º 2, do CIRS: 8,54×IAS (= 4462,15€ em 2025), ou as
  // contribuições obrigatórias para segurança social/subsistemas de saúde se excederem
  // esse valor — por cada titular que tenha rendimentos de Categoria A.
  deducaoEspecificaCategoriaA: {
    coeficienteIAS: 8.54,
    descricao: "Maior valor entre 8,54×IAS e as contribuições obrigatórias efetivamente descontadas (SS/CGA/ADSE), por titular."
  },
  // Art.º 25.º, n.º 1, al. c): quotizações sindicais dedutíveis, majoradas em 100%, até
  // 1% do rendimento bruto de Categoria A desse sujeito passivo (ou seja, até 2% do bruto
  // depois de majoradas).
  quotizacoesSindicaisCategoriaA: {
    limitePercentualBruto: 0.01,
    majoracao: 1.00
  },
  // Art.º 56.º-A do CIRS: só 85% do rendimento bruto de Categoria A (e B) de um sujeito
  // passivo com deficiência conta para efeitos de IRS, com um limite de exclusão de
  // €2.500 por categoria. O benefício exige um grau de incapacidade permanente igual ou
  // superior a 60% (devidamente comprovado) — é o grau declarado no Rosto, Quadro03,
  // campo Q03C01a, usado na importação de XML para marcar automaticamente a checkbox de
  // deficiência do titular A (ver index.html, `importarXML`).
  art56ADeficiencia: {
    percentagemConsiderada: 0.85,
    exclusaoMaxima: 2500,
    grauMinimo: 60
  },
  // Art.º 12.º-A do CIRS (ex-residentes): exclusão de 50% dos rendimentos de trabalho
  // dependente/empresariais, até ao limite superior do 1.º escalão da taxa adicional de
  // solidariedade (art.º 68.º-A, n.º 1 — tabela que começa em €80.000, não a tabela geral
  // de taxas do art.º 68.º) — esse 1.º escalão vai de €80.000 a €250.000, logo o limite é
  // €250.000. Não modela o prazo de 5 anos em si (assume-se que só se preenchem os
  // códigos 410/411 nos anos em que o regime se aplica).
  exResidentesCategoriaA: {
    percentagemExcluida: 0.50,
    limiteExclusao: 250000
  },
  // Art.º 12.º-B do CIRS (IRS Jovem), redação em vigor desde 2025-01-01: isenção parcial
  // dos rendimentos de Categoria A/B nos primeiros 10 anos de obtenção de rendimentos,
  // com o limite de 55×IAS. Só a fórmula atual — não cobre os sub-regimes de quem entrou
  // no regime em 2020-2024 (fórmulas antigas, diferentes).
  irsJovem2025: {
    limiteIAS: 55,
    percentagemPorAno: { 1: 1.00, 2: 0.75, 3: 0.75, 4: 0.75, 5: 0.50, 6: 0.50, 7: 0.50, 8: 0.25, 9: 0.25, 10: 0.25 }
  },
  // Pensões de alimentos recebidas (Anexo A, código 405): tributação autónoma a 20%
  // (art.º 72.º, n.º 9, CIRS), salvo opção pelo englobamento (n.º 13 do mesmo artigo).
  taxaEspecialPensoesAlimentos: 0.20,
  // Art.º 78.º-A do CIRS (dedução à coleta por dependentes): 600 € fixos por dependente
  // (al. a), ou 300 € quando há responsabilidade parental conjunta com residência alternada
  // (al. b) — aplicado em cada declaração, sem replicar a divisão a 50% entre as duas
  // declarações do art.º 78.º, n.ºs 9 a 12, que esta aplicação não modela (depende de dados
  // da OUTRA declaração do progenitor, que não são verificáveis aqui). A estes montantes
  // somam-se majorações por idade do dependente em 31/12 (n.ºs 2/3, não cumuláveis entre si,
  // n.º 4): +126 €/+63 € se até aos 3 anos; ou, a partir do 2.º dependente por ordem de idade
  // (do mais velho para o mais novo — "independentemente da idade do primeiro dependente"),
  // +300 €/+150 € se até aos 6 anos (sempre o valor mais alto quando ambas se aplicam). Sem
  // idade indicada, não se aplica majoração (resultado mais conservador).
  deducaoDependentes: {
    base: 600,
    baseResidenciaAlternada: 300,
    majoracaoAte3Anos: 126,
    majoracaoAte3AnosResidenciaAlternada: 63,
    majoracaoSegundoEmDianteAte6Anos: 300,
    majoracaoSegundoEmDianteAte6AnosResidenciaAlternada: 150
  },
  // Art.º 78.º-A, n.º 1, al. c): dedução por ascendente — não modelada nesta aplicação (sem
  // captura de ascendentes/colaterais, Quadro 7 do Rosto); mantido só por referência.
  deducaoAscendente: { base: 525, majoracaoAscendenteUnico: 110 },
  quocienteConjugal: {
    divisorCasadosConjunta: 2,
    divisorOutros: 1
  },
  // Art.º 69.º (casados/unidos de facto) e art.º 68.º, n.º 4 (demais sujeitos passivos):
  // o divisor do quociente familiar não é só 1 ou 2 — soma-se 0,3 (tributação conjunta ou
  // sujeito passivo não casado/unido de facto) ou 0,15 (casados/unidos de facto em
  // tributação separada) por cada dependente/ascendente do agregado. Art.º 69.º, n.º 5: a
  // redução de coleta daí resultante (só a parcela do dependente, não a do divisor base 1/2)
  // tem um limite por agregado, consoante o número de dependentes (1/2/3 ou mais) — usa-se
  // sempre o limite de "tributação separada", mais baixo que o de "família monoparental"
  // (não modelada nesta aplicação, por depender de um estatuto que esta aplicação não
  // captura; resultado mais conservador, nunca sobrestima o benefício).
  quocienteFamiliar: {
    fatorConjunta: 0.3,
    fatorSeparadaCasado: 0.15,
    fatorSeparadaSemConjuge: 0.3,
    limiteReducaoSeparada: [300, 625, 1000],
    limiteReducaoConjunta: [600, 1250, 2000]
  },
  // Coeficientes do regime simplificado (art.º 31.º do CIRS) por código de rendimento
  // do Anexo B. Cobre os códigos mais comuns — os que faltarem usam coeficienteOmissao
  // (1.00 = sem redução, resultado mais conservador/mais alto enquanto não confirmado).
  // Confirmados contra o texto em vigor do art.º 31.º, n.º 1, do CIRS (al. a a f): 412 e
  // 414 são "restantes rendimentos da categoria B" (al. f, 0,10); 413 são "subsídios não
  // destinados à exploração" (al. e, 0,30); 422 é mineração de criptoativos (al. d, 0,95).
  coeficientesCategoriaB: {
    401: 0.15, 402: 0.15, 419: 0.15, 420: 0.15, 421: 0.15,
    415: 0.15, 416: 0.15, 417: 0.35,
    403: 0.75,
    404: 0.35,
    405: 0.95, 406: 0.95, 408: 0.95, 410: 0.95, 411: 0.95, 422: 0.95,
    412: 0.10, 414: 0.10,
    413: 0.30,
    451: 0.15, 452: 0.15,
    454: 0.95,
    455: 0.30,
    457: 0.15, 458: 0.15,
    460: 0
  },
  coeficienteOmissao: 1.00,
  // Regra do "acréscimo ao rendimento" (mínimo de despesas, regime simplificado, art.º
  // 31.º, n.º 13, do CIRS): para os rendimentos sujeitos a estes coeficientes (atividades da
  // tabela do art.º 151.º e outras prestações de serviços), as despesas comprovadas têm de
  // atingir 15% desse rendimento; o que faltar acresce ao rendimento tributável.
  coeficientesComMinimoDespesas: [0.75, 0.35],
  // Art.º 31.º, n.º 10, do CIRS: estes coeficientes (os mesmos sujeitos à regra do mínimo de
  // despesas, mais os "restantes rendimentos" da al. f) são reduzidos em 50%/25% nos dois
  // primeiros períodos de tributação de início de atividade, desde que o titular não tenha
  // nesses períodos rendimentos de Categoria A ou H.
  coeficientesReduziveisInicioAtividade: [0.75, 0.35, 0.10],
  // Art.º 31.º, n.º 2, do CIRS: contribuições obrigatórias para a Segurança Social conexas
  // com a atividade, na parte que exceda este limite (percentagem do bruto sujeito aos
  // coeficientes do mínimo de despesas), dedutíveis até à concorrência do rendimento líquido
  // já obtido com esses coeficientes.
  deducaoContribuicoesCategoriaB: {
    limitePercentualBruto: 0.10
  },
  // Taxa especial aplicada aos rendimentos de capitais do Anexo E — Quadro 4A (art.º 72.º,
  // n.º 1, al. d), do CIRS) quando NÃO se opta pelo englobamento — 28% é a taxa geral para
  // rendimentos de capitais sem retenção na fonte. A taxa agravada de 35% (art.º 72.º,
  // n.º 18, al. a) — entidades sediadas em território com regime fiscal claramente mais
  // favorável) é tratada à parte, pela flag "paraisoFiscal" de cada linha do Quadro 4A (ver
  // `taxaParaisoFiscalCategoriaE`). A VALIDAR antes de uso real para outros casos de taxas
  // diferentes de 28%/35% que o art.º 72.º preveja e as instruções do Anexo E não
  // especifiquem por código.
  taxaEspecialCategoriaE: 0.28,
  // Art.º 72.º, n.º 18, al. a), do CIRS: rendimentos de capitais devidos por entidades não
  // residentes sem estabelecimento estável, domiciliadas em território com regime fiscal
  // claramente mais favorável (lista de paraísos fiscais), quando não sujeitos a retenção
  // na fonte — aplicável só às linhas do Quadro 4A assinaladas como tal.
  taxaParaisoFiscalCategoriaE: 0.35,
  // Art.º 40.º-A do CIRS: lucros/dividendos (códigos E10 e E33) só contam a 50% do seu
  // valor quando há opção pelo englobamento — evita a dupla tributação económica (já
  // tributados em sede de IRC). Não se aplica aos outros códigos da Categoria E nem fora do
  // englobamento (nesse caso tributam-se pela taxa especial/liberatória sobre o valor total).
  codigosDividendosCategoriaE: ["E10", "E33"],
  // Art.º 43.º, n.º 2, al. a), do CIRS: um imóvel do Quadro 4 do Anexo G perde a exclusão de
  // 50% (passa a contar a 100%) quando beneficiou de apoio não reembolsável do Estado/
  // entidades públicas acima desta percentagem do valor patrimonial tributário (Quadro 4D)
  // e foi vendido antes de decorrido este prazo — aproximação: conta-se a partir do ano/mês
  // do apoio declarado (não há campo próprio para a data de receção da obra/último
  // pagamento, que é o que a lei usa quando posterior).
  apoioNaoReembolsavelLimitePercentual: 0.30,
  apoioNaoReembolsavelPrazoAnos: 10,
  // Art.º 43.º, n.º 3 e n.º 5, do CIRS: exclusões aplicadas ao ganho (quando positivo) das
  // partes sociais/valores mobiliários do Quadro 9 do Anexo G, antes e independentemente da
  // opção pelo englobamento (n.º 6) — 50% para micro/pequenas empresas não cotadas (Quadro
  // 9A); para os restantes valores mobiliários admitidos à negociação ou OIC abertos (exceto
  // os de n.º 3 e os do art.º 72.º, n.º 18, als. b)/c)), uma percentagem crescente consoante
  // o prazo de detenção. "prazoDetencao" está do maior para o menor; usa-se o primeiro cujo
  // limiar de anos seja atingido.
  exclusaoPartesSociaisCategoriaG: {
    microPequenasEmpresas: 0.50,
    prazoDetencao: [
      { anos: 8, percentagem: 0.30 },
      { anos: 5, percentagem: 0.20 },
      { anos: 2, percentagem: 0.10 }
    ]
  },
  // Exclusões já embutidas no próprio código de rendimento dos Quadros 10 (organismos de
  // investimento coletivo) e 11B (organismos de investimento alternativo imobiliário) do
  // Anexo G — não dependem de prazo de detenção nem de cálculo, o código já as identifica.
  exclusoesCodigoCategoriaG: {
    G33: 0.10, G34: 0.20, G35: 0.30,
    G42: 0.025, G43: 0.05, G44: 0.075, G45: 0.10
  },
  // Art.º 43.º, n.º 22, do CIRS: ganhos (e perdas) com criptoativos detidos há 365 dias ou
  // mais ficam totalmente excluídos de tributação — exceto quando a contraparte não for
  // residente na UE/EEE ou em Estado com convenção para evitar a dupla tributação aplicável
  // (n.º 24 — Quadro 18B do Anexo G), caso em que a isenção não se aplica independentemente
  // do prazo de detenção.
  prazoIsencaoCriptoativosDias: 365,
  // Deduções à coleta por despesas gerais (art.º 78.º e seguintes do CIRS), a partir dos
  // totais anuais registados no e-fatura. "porAgregado: true" nos limites significa que o
  // limite duplica em tributação conjunta (2 sujeitos passivos); os restantes são já por
  // agregado.
  deducoesArt78: {
    geraisFamiliares: { taxa: 0.35, limite: 250, porAgregado: true, label: "Despesas gerais e familiares" },
    saude: { taxa: 0.15, limite: 1000, porAgregado: false, label: "Despesas de saúde e seguros de saúde" },
    educacao: { taxa: 0.30, limite: 800, porAgregado: false, label: "Despesas de educação e formação" },
    imoveis: { taxa: 0.15, limite: 296, porAgregado: false, label: "Encargos com imóveis (juros/rendas habitação)" },
    exigenciaFatura: { taxa: 0.15, limite: 250, porAgregado: true, label: "Dedução por exigência de fatura (IVA)" }
  },
  // Art.º 78.º, n.ºs 7/8: limite global e decrescente, por escalão de rendimento coletável
  // (após o divisor do quociente familiar, art.º 69.º), à soma das deduções das alíneas c) a
  // h), k) e m) do n.º 1 (saúde, educação, imóveis, pensões de alimentos, exigência de
  // fatura, lares e benefícios fiscais — "lares" e a al. m), encargos com trabalho
  // doméstico, não estão modeladas nesta aplicação, logo nunca contribuem para a soma).
  // `valorMaximo`/`valorMinimo` confirmados contra a página de deduções do Portal das
  // Finanças (fórmula "1.000 € + [(2.500 € − 1.000 €) × ((80.000 € − rendimento coletável) /
  // (80.000 € − 1.º escalão))]"); sem limite até ao 1.º escalão do art.º 68.º (array
  // `escaloesIRS`), 1.000 € fixo acima do limiar do art.º 68.º-A (€80.000, já usado em
  // `taxaAdicionalSolidariedade.limiar`). `majoracaoPorDependente`/`limiarDependentes`:
  // majoração de 5% "por cada dependente" quando o agregado tiver 3 ou mais dependentes a
  // cargo (n.º 8) — leitura adotada: 5% × número total de dependentes (não apenas os que
  // excedem 2), por ser a leitura mais direta do texto ("majorados... por cada
  // dependente"), não confirmada com um exemplo numérico oficial.
  limiteGlobalDeducoesColeta: {
    valorMinimo: 1000,
    valorMaximo: 2500,
    majoracaoPorDependente: 0.05,
    limiarDependentes: 3
  },
  // Deduções à coleta do Anexo H, Quadro 6B — só os códigos mais comuns (PPR, regimes
  // complementares de poupança-reforma, e despesas/benefícios de pessoas com deficiência).
  // Os restantes códigos do quadro (mecenato científico/social/cultural/ambiental, doações
  // a igrejas, etc. — dezenas de códigos, cada um com condições de elegibilidade próprias)
  // ficam de fora do cálculo, mas continuam a ser exportados no XML tal como preenchidos.
  //
  // *** Estes valores são os que têm menos confirmação em toda a app — as instruções do
  // anexo não indicam percentagens/limites (vêm do Estatuto dos Benefícios Fiscais e do
  // CIRS). Confirmar antes de qualquer uso real, em especial os limites dos códigos 603 a 606. ***
  //
  // "limitePorIdade" aplica-se a 601/602: o limite depende da idade do titular em 31/12.
  // Se a idade não for indicada, usa-se por omissão o escalão mais baixo (>50 anos), para
  // não sobrestimar a dedução.
  deducoesAnexoHQuadro6B: {
    601: {
      label: "PPR — Planos individuais de poupança-reforma",
      taxa: 0.20,
      limitePorIdade: [
        { ateIdade: 35, limite: 400 },
        { ateIdade: 50, limite: 350 },
        { ateIdade: null, limite: 300 }
      ]
    },
    602: {
      label: "Regimes complementares de segurança social",
      taxa: 0.25,
      limitePorIdade: [
        { ateIdade: 35, limite: 400 },
        { ateIdade: 50, limite: 350 },
        { ateIdade: null, limite: 300 }
      ]
    },
    603: { label: "Regime Público de Capitalização", taxa: 0.20, limite: null },
    604: { label: "Contribuições reforma por velhice (sujeito passivo com deficiência)", taxa: 0.25, limite: null },
    605: { label: "Seguros de vida / contribuições (pessoas com deficiência)", taxa: 0.25, limite: null },
    606: { label: "Despesas de educação e reabilitação (pessoas com deficiência)", taxa: 0.30, limite: null },
    607: { label: "Encargos com reabilitação urbana", taxa: 0.30, limite: 500 }
  },
  // Art.º 58.º do EBF (Anexo H, Quadro 5): rendimentos de propriedade literária, artística e
  // científica auferidos pelo autor/titular originário só contam por 50% do valor no
  // englobamento, com a importância excluída (a outra metade) limitada a este teto.
  propriedadeIntelectualEBF: {
    percentagemExcluida: 0.50,
    limiteExclusao: 10000
  },
  // Anexo J (rendimentos obtidos no estrangeiro), Quadro 6A — Categoria B: coeficientes do
  // regime simplificado por código (os mesmos do art.º 31.º, n.º 1, do CIRS, aplicados por
  // analogia direta aos códigos equivalentes do Anexo J). B06 (propriedade intelectual
  // art.º 58.º EBF, parte não isenta) usa o mesmo 0,95 do B05; B07 é já "a parte isenta", logo
  // coeficiente 0 (não volta a ser tributada). B08/B10/B11 (artistas/desportistas) usam o
  // coeficiente de omissão por não ter um equivalente direto nos códigos nacionais.
  coeficientesCategoriaBAnexoJ: {
    B01: 0.15, B02: 0.15, B03: 0.75, B04: 0.35, B05: 0.95, B06: 0.95, B07: 0,
    B09: 0.95, B12: 0.15, B13: 0.95
  },
  // Art.º 72.º, n.º 1, al. e), do CIRS: taxa especial para rendimentos prediais não previstos
  // no n.º 2 (arrendamento habitacional, que seria 25%) — usada para os rendimentos prediais
  // do estrangeiro (Anexo J, Quadro 7A) sem optar pelo englobamento (Quadro 7B). Partilhada
  // com a mesma incerteza da Categoria E: por confirmar consoante o tipo de arrendamento.
  taxaEspecialCategoriaFAnexoJ: 0.28,
  // Art.º 81.º do CIRS: crédito de imposto por dupla tributação jurídica internacional — o
  // menor entre o imposto pago no estrangeiro e a fração da coleta portuguesa correspondente
  // a esse rendimento. Simplificação: calculado por categoria (A/H, B, F, E, G), agregando
  // todos os países juntos, sem o limite adicional por convenção (n.º 2 — tratado por tratado,
  // não implementado) nem a distinção de método isenção/crédito por convenção aplicável
  // (n.ºs 9/10 — assume-se sempre o método do crédito, o mais comum na ausência de confirmação
  // da convenção aplicável a cada país).
  // Art.º 58.º-A do EBF (IFICI): taxa especial de 20% sobre o rendimento líquido das
  // Categorias A e B auferido no âmbito da atividade qualificada (Anexo L, Quadro 4A/4B),
  // com opção pelo englobamento (Quadro 7).
  taxaIFICICategoriaAB: 0.20,
  // Art.º 72.º, n.º 10, CIRS, na redação em vigor até 2019-10-01 (preservada pelo art.º
  // 329.º, n.º 2, da Lei n.º 2/2020, para RNH já inscritos à data da sua entrada em vigor,
  // 2020-03-31): taxa especial de 20% sobre o rendimento líquido das Categorias A e B
  // auferido em atividades de elevado valor acrescentado (Anexo L, Quadro 4A/4B), com opção
  // pelo englobamento (Quadro 6A).
  taxaRNHCategoriaAB: 0.20,
  // Coeficientes de desvalorização da moeda a aplicar aos bens e direitos alienados durante
  // o ano de 2025 (Portaria n.º 382/2025/1, de 11 de novembro — art.ºs 47.º do CIRC e 50.º
  // do CIRS). Usados na correção monetária do valor de aquisição de imóveis (Anexo G,
  // Quadro 4) quando tiverem decorrido mais de 24 meses entre a aquisição e a realização.
  // "de" em falta significa "sem limite inferior" (anos até 1903).
  coeficientesDesvalorizacaoMoeda: [
    { ate: 1903, coeficiente: 5585.78 },
    { de: 1904, ate: 1910, coeficiente: 5199.71 },
    { de: 1911, ate: 1914, coeficiente: 4987.11 },
    { de: 1915, ate: 1915, coeficiente: 4437.01 },
    { de: 1916, ate: 1916, coeficiente: 3631.71 },
    { de: 1917, ate: 1917, coeficiente: 2899.18 },
    { de: 1918, ate: 1918, coeficiente: 2068.48 },
    { de: 1919, ate: 1919, coeficiente: 1585.26 },
    { de: 1920, ate: 1920, coeficiente: 1047.47 },
    { de: 1921, ate: 1921, coeficiente: 683.44 },
    { de: 1922, ate: 1922, coeficiente: 506.14 },
    { de: 1923, ate: 1923, coeficiente: 309.74 },
    { de: 1924, ate: 1924, coeficiente: 260.75 },
    { de: 1925, ate: 1936, coeficiente: 224.73 },
    { de: 1937, ate: 1939, coeficiente: 218.25 },
    { de: 1940, ate: 1940, coeficiente: 183.66 },
    { de: 1941, ate: 1941, coeficiente: 163.12 },
    { de: 1942, ate: 1942, coeficiente: 140.83 },
    { de: 1943, ate: 1943, coeficiente: 119.93 },
    { de: 1944, ate: 1950, coeficiente: 101.78 },
    { de: 1951, ate: 1957, coeficiente: 93.40 },
    { de: 1958, ate: 1963, coeficiente: 87.82 },
    { de: 1964, ate: 1964, coeficiente: 83.92 },
    { de: 1965, ate: 1965, coeficiente: 80.83 },
    { de: 1966, ate: 1966, coeficiente: 77.26 },
    { de: 1967, ate: 1969, coeficiente: 72.24 },
    { de: 1970, ate: 1970, coeficiente: 66.89 },
    { de: 1971, ate: 1971, coeficiente: 63.67 },
    { de: 1972, ate: 1972, coeficiente: 59.52 },
    { de: 1973, ate: 1973, coeficiente: 54.11 },
    { de: 1974, ate: 1974, coeficiente: 41.50 },
    { de: 1975, ate: 1975, coeficiente: 35.46 },
    { de: 1976, ate: 1976, coeficiente: 29.71 },
    { de: 1977, ate: 1977, coeficiente: 22.76 },
    { de: 1978, ate: 1978, coeficiente: 17.83 },
    { de: 1979, ate: 1979, coeficiente: 14.07 },
    { de: 1980, ate: 1980, coeficiente: 12.68 },
    { de: 1981, ate: 1981, coeficiente: 10.37 },
    { de: 1982, ate: 1982, coeficiente: 8.61 },
    { de: 1983, ate: 1983, coeficiente: 6.89 },
    { de: 1984, ate: 1984, coeficiente: 5.35 },
    { de: 1985, ate: 1985, coeficiente: 4.48 },
    { de: 1986, ate: 1986, coeficiente: 4.04 },
    { de: 1987, ate: 1987, coeficiente: 3.71 },
    { de: 1988, ate: 1988, coeficiente: 3.33 },
    { de: 1989, ate: 1989, coeficiente: 3.00 },
    { de: 1990, ate: 1990, coeficiente: 2.69 },
    { de: 1991, ate: 1991, coeficiente: 2.38 },
    { de: 1992, ate: 1992, coeficiente: 2.18 },
    { de: 1993, ate: 1993, coeficiente: 2.01 },
    { de: 1994, ate: 1994, coeficiente: 1.92 },
    { de: 1995, ate: 1995, coeficiente: 1.84 },
    { de: 1996, ate: 1996, coeficiente: 1.80 },
    { de: 1997, ate: 1997, coeficiente: 1.77 },
    { de: 1998, ate: 1998, coeficiente: 1.72 },
    { de: 1999, ate: 1999, coeficiente: 1.70 },
    { de: 2000, ate: 2000, coeficiente: 1.67 },
    { de: 2001, ate: 2001, coeficiente: 1.55 },
    { de: 2002, ate: 2002, coeficiente: 1.49 },
    { de: 2003, ate: 2003, coeficiente: 1.45 },
    { de: 2004, ate: 2004, coeficiente: 1.43 },
    { de: 2005, ate: 2005, coeficiente: 1.40 },
    { de: 2006, ate: 2006, coeficiente: 1.34 },
    { de: 2007, ate: 2007, coeficiente: 1.32 },
    { de: 2008, ate: 2008, coeficiente: 1.28 },
    { de: 2009, ate: 2009, coeficiente: 1.30 },
    { de: 2010, ate: 2010, coeficiente: 1.28 },
    { de: 2011, ate: 2011, coeficiente: 1.24 },
    { de: 2012, ate: 2015, coeficiente: 1.20 },
    { de: 2016, ate: 2016, coeficiente: 1.19 },
    { de: 2017, ate: 2017, coeficiente: 1.18 },
    { de: 2018, ate: 2020, coeficiente: 1.17 },
    { de: 2021, ate: 2021, coeficiente: 1.16 },
    { de: 2022, ate: 2022, coeficiente: 1.06 },
    { de: 2023, ate: 2023, coeficiente: 1.02 },
    { de: 2024, ate: 2024, coeficiente: 1.00 }
  ],
  // Lista de países, territórios e regiões com regime de tributação privilegiada, claramente
  // mais favorável (Portaria n.º 150/2004, de 13 de fevereiro, redação em vigor desde
  // 2025-09-06), usada só para informação na carta ao cliente (discriminação de rendimentos
  // do estrangeiro com origem nestas jurisdições — não tem qualquer efeito de cálculo, que já
  // é tratado à parte pela flag "paraisoFiscal" de cada linha, onde exista, e pelas taxas
  // agravadas do art.º 72.º, n.º 18, CIRS). Códigos e nomes conforme a lista de países desta
  // aplicação (ISO 3166-1 numérico); "Antilhas Holandesas" e "Ilhas do Pacífico não
  // compreendidas nos restantes números" (itens 4 e 54 da portaria) não têm código próprio
  // nesta lista e ficam de fora. Ascensão, Santa Helena e Tristão da Cunha (itens 6, 64 e 76
  // da portaria) partilham o mesmo código (654).
  // "nome" traduzido (pt/en/fr) para a carta ao cliente poder sair em inglês ou francês.
  paraisosFiscaisPortaria150_2004: [
    { codigo: "660", nome: { pt: "Anguilla", en: "Anguilla", fr: "Anguilla" } },
    { codigo: "28", nome: { pt: "Antígua e Barbuda", en: "Antigua and Barbuda", fr: "Antigua-et-Barbuda" } },
    { codigo: "533", nome: { pt: "Aruba", en: "Aruba", fr: "Aruba" } },
    { codigo: "654", nome: { pt: "Santa Helena, Ascensão e Tristão da Cunha", en: "Saint Helena, Ascension and Tristan da Cunha", fr: "Sainte-Hélène, Ascension et Tristan da Cunha" } },
    { codigo: "44", nome: { pt: "Baamas", en: "Bahamas", fr: "Bahamas" } },
    { codigo: "48", nome: { pt: "Barém", en: "Bahrain", fr: "Bahreïn" } },
    { codigo: "52", nome: { pt: "Barbados", en: "Barbados", fr: "Barbade" } },
    { codigo: "84", nome: { pt: "Belize", en: "Belize", fr: "Belize" } },
    { codigo: "60", nome: { pt: "Bermudas", en: "Bermuda", fr: "Bermudes" } },
    { codigo: "68", nome: { pt: "Bolívia", en: "Bolivia", fr: "Bolivie" } },
    { codigo: "96", nome: { pt: "Brunei", en: "Brunei", fr: "Brunei" } },
    { codigo: "831", nome: { pt: "Guernesey", en: "Guernsey", fr: "Guernesey" } },
    { codigo: "832", nome: { pt: "Jersey", en: "Jersey", fr: "Jersey" } },
    { codigo: "136", nome: { pt: "Ilhas Caimão", en: "Cayman Islands", fr: "Îles Caïmans" } },
    { codigo: "166", nome: { pt: "Ilhas dos Cocos", en: "Cocos (Keeling) Islands", fr: "Îles Cocos" } },
    { codigo: "184", nome: { pt: "Ilhas Cook", en: "Cook Islands", fr: "Îles Cook" } },
    { codigo: "188", nome: { pt: "Costa Rica", en: "Costa Rica", fr: "Costa Rica" } },
    { codigo: "262", nome: { pt: "Jibuti", en: "Djibouti", fr: "Djibouti" } },
    { codigo: "212", nome: { pt: "Dominica", en: "Dominica", fr: "Dominique" } },
    { codigo: "784", nome: { pt: "Emirados Árabes Unidos", en: "United Arab Emirates", fr: "Émirats arabes unis" } },
    { codigo: "238", nome: { pt: "Ilhas Falkland (Malvinas)", en: "Falkland Islands", fr: "Îles Falkland" } },
    { codigo: "242", nome: { pt: "Fiji", en: "Fiji", fr: "Fidji" } },
    { codigo: "270", nome: { pt: "Gâmbia", en: "Gambia", fr: "Gambie" } },
    { codigo: "308", nome: { pt: "Granada", en: "Grenada", fr: "Grenade" } },
    { codigo: "292", nome: { pt: "Gibraltar", en: "Gibraltar", fr: "Gibraltar" } },
    { codigo: "316", nome: { pt: "Guame", en: "Guam", fr: "Guam" } },
    { codigo: "328", nome: { pt: "Guiana", en: "Guyana", fr: "Guyana" } },
    { codigo: "340", nome: { pt: "Honduras", en: "Honduras", fr: "Honduras" } },
    { codigo: "388", nome: { pt: "Jamaica", en: "Jamaica", fr: "Jamaïque" } },
    { codigo: "400", nome: { pt: "Jordânia", en: "Jordan", fr: "Jordanie" } },
    { codigo: "980", nome: { pt: "Ilha de Queshm (Irão)", en: "Qeshm Island (Iran)", fr: "Île de Qeshm (Iran)" } },
    { codigo: "296", nome: { pt: "Quiribáti", en: "Kiribati", fr: "Kiribati" } },
    { codigo: "414", nome: { pt: "Koweit", en: "Kuwait", fr: "Koweït" } },
    { codigo: "981", nome: { pt: "Labuán (Malásia)", en: "Labuan (Malaysia)", fr: "Labuan (Malaisie)" } },
    { codigo: "422", nome: { pt: "Líbano", en: "Lebanon", fr: "Liban" } },
    { codigo: "430", nome: { pt: "Libéria", en: "Liberia", fr: "Libéria" } },
    { codigo: "462", nome: { pt: "Maldivas", en: "Maldives", fr: "Maldives" } },
    { codigo: "833", nome: { pt: "Ilha de Man", en: "Isle of Man", fr: "Île de Man" } },
    { codigo: "580", nome: { pt: "Ilhas Marianas do Norte", en: "Northern Mariana Islands", fr: "Îles Mariannes du Nord" } },
    { codigo: "584", nome: { pt: "Ilhas Marshall", en: "Marshall Islands", fr: "Îles Marshall" } },
    { codigo: "480", nome: { pt: "Maurícia", en: "Mauritius", fr: "Maurice" } },
    { codigo: "492", nome: { pt: "Mónaco", en: "Monaco", fr: "Monaco" } },
    { codigo: "500", nome: { pt: "Monserrate", en: "Montserrat", fr: "Montserrat" } },
    { codigo: "520", nome: { pt: "Nauru", en: "Nauru", fr: "Nauru" } },
    { codigo: "162", nome: { pt: "Ilha do Natal", en: "Christmas Island", fr: "Île Christmas" } },
    { codigo: "570", nome: { pt: "Niuê", en: "Niue", fr: "Niue" } },
    { codigo: "574", nome: { pt: "Ilha Norfolk", en: "Norfolk Island", fr: "Île Norfolk" } },
    { codigo: "512", nome: { pt: "Omã", en: "Oman", fr: "Oman" } },
    { codigo: "585", nome: { pt: "Palau", en: "Palau", fr: "Palaos" } },
    { codigo: "591", nome: { pt: "Panamá", en: "Panama", fr: "Panama" } },
    { codigo: "612", nome: { pt: "Ilhas Pitcairn", en: "Pitcairn Islands", fr: "Îles Pitcairn" } },
    { codigo: "258", nome: { pt: "Polinésia Francesa", en: "French Polynesia", fr: "Polynésie française" } },
    { codigo: "630", nome: { pt: "Porto Rico", en: "Puerto Rico", fr: "Porto Rico" } },
    { codigo: "634", nome: { pt: "Catar", en: "Qatar", fr: "Qatar" } },
    { codigo: "90", nome: { pt: "Ilhas Salomão", en: "Solomon Islands", fr: "Îles Salomon" } },
    { codigo: "16", nome: { pt: "Samoa Americana", en: "American Samoa", fr: "Samoa américaines" } },
    { codigo: "882", nome: { pt: "Samoa", en: "Samoa", fr: "Samoa" } },
    { codigo: "662", nome: { pt: "Santa Lúcia", en: "Saint Lucia", fr: "Sainte-Lucie" } },
    { codigo: "659", nome: { pt: "São Cristóvão e Neves", en: "Saint Kitts and Nevis", fr: "Saint-Christophe-et-Niévès" } },
    { codigo: "674", nome: { pt: "São Marinho", en: "San Marino", fr: "Saint-Marin" } },
    { codigo: "666", nome: { pt: "São Pedro e Miquelão", en: "Saint Pierre and Miquelon", fr: "Saint-Pierre-et-Miquelon" } },
    { codigo: "670", nome: { pt: "São Vicente e Granadinas", en: "Saint Vincent and the Grenadines", fr: "Saint-Vincent-et-les-Grenadines" } },
    { codigo: "690", nome: { pt: "Seicheles", en: "Seychelles", fr: "Seychelles" } },
    { codigo: "748", nome: { pt: "Suazilândia", en: "Eswatini (Swaziland)", fr: "Eswatini (Swaziland)" } },
    { codigo: "744", nome: { pt: "Svalbard e Jan Mayen", en: "Svalbard and Jan Mayen", fr: "Svalbard et Jan Mayen" } },
    { codigo: "772", nome: { pt: "Toquelau", en: "Tokelau", fr: "Tokelaou" } },
    { codigo: "776", nome: { pt: "Tonga", en: "Tonga", fr: "Tonga" } },
    { codigo: "780", nome: { pt: "Trindade e Tobago", en: "Trinidad and Tobago", fr: "Trinité-et-Tobago" } },
    { codigo: "796", nome: { pt: "Ilhas Turcas e Caicos", en: "Turks and Caicos Islands", fr: "Îles Turques-et-Caïques" } },
    { codigo: "798", nome: { pt: "Tuvalu", en: "Tuvalu", fr: "Tuvalu" } },
    { codigo: "548", nome: { pt: "Vanuatu", en: "Vanuatu", fr: "Vanuatu" } },
    { codigo: "92", nome: { pt: "Ilhas Virgens Britânicas", en: "British Virgin Islands", fr: "Îles Vierges britanniques" } },
    { codigo: "850", nome: { pt: "Ilhas Virgens dos Estados Unidos", en: "United States Virgin Islands", fr: "Îles Vierges des États-Unis" } },
    { codigo: "887", nome: { pt: "Iémen", en: "Yemen", fr: "Yémen" } }
  ],
  // Traduções (inglês/francês) dos rótulos das despesas do art.º 78.º (carta ao cliente —
  // o painel interno continua a usar "label", em português, sem alteração).
  deducoesArt78Traducao: {
    geraisFamiliares: { en: "General and family expenses", fr: "Dépenses générales et familiales" },
    saude: { en: "Health expenses and health insurance", fr: "Dépenses de santé et assurances santé" },
    educacao: { en: "Education and training expenses", fr: "Dépenses d'éducation et de formation" },
    imoveis: { en: "Housing costs (interest/rent)", fr: "Charges immobilières (intérêts/loyers)" },
    exigenciaFatura: { en: "Deduction for requesting invoices (VAT)", fr: "Déduction pour exigence de facture (TVA)" }
  },
  // Idem para os códigos mais comuns do Quadro 6B do Anexo H.
  deducoesAnexoHQuadro6BTraducao: {
    601: { en: "Individual retirement savings plan (PPR)", fr: "Plan d'épargne retraite individuel (PPR)" },
    602: { en: "Complementary social security schemes", fr: "Régimes complémentaires de sécurité sociale" },
    603: { en: "Public Capitalisation Scheme", fr: "Régime public de capitalisation" },
    604: { en: "Old-age retirement contributions (disabled taxpayer)", fr: "Cotisations retraite vieillesse (contribuable en situation de handicap)" },
    605: { en: "Life insurance/contributions (persons with disabilities)", fr: "Assurances-vie/cotisations (personnes en situation de handicap)" },
    606: { en: "Education and rehabilitation expenses (persons with disabilities)", fr: "Dépenses d'éducation et de réadaptation (personnes en situation de handicap)" },
    607: { en: "Urban rehabilitation costs", fr: "Charges de réhabilitation urbaine" }
  }
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = PARAMETROS_2025;
} else {
  root.PARAMETROS_2025 = PARAMETROS_2025;
}

})(typeof window !== "undefined" ? window : globalThis);
