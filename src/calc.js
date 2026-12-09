// Motor de cálculo de IRS - Categoria A (trabalho dependente / pensões)
// Cobre apenas a Fase 1: rendimentos de categoria A, sujeito passivo único ou tributação conjunta,
// dedução específica e deduções à coleta por dependente. Restantes categorias ainda não incluídas.
//
// Ficheiro carregado como <script> normal (não módulo) para poder ser aberto diretamente
// com duplo-clique, sem servidor. Expõe-se em window.IRSCalc.

(function (root) {

  // Soma simples e "em bruto" de todas as linhas do Anexo A, tal como preenchidas — sem
  // nenhuma das exclusões por código abaixo. Serve só para apresentação (ex: carta ao
  // cliente, "rendimento bruto" por categoria); o valor realmente tributável é apurado
  // por `processarCategoriaA`.
  function somaRendimentosCategoriaA(linhasAnexoA) {
    return (linhasAnexoA || []).reduce((acc, linha) => {
      acc.rendimentos += Number(linha.rendimentos) || 0;
      acc.retencoes += Number(linha.retencoes) || 0;
      acc.contribuicoes += Number(linha.contribuicoes) || 0;
      return acc;
    }, { rendimentos: 0, retencoes: 0, contribuicoes: 0 });
  }

  // Agrupa as linhas do Anexo A por titular (A/B — dependentes com rendimentos próprios,
  // titular "D1", ficam num grupo à parte) e separa, código a código, o que tem um
  // tratamento fiscal diferente do rendimento de trabalho/pensão normal:
  //  - 405 (pensões de alimentos): tributação autónoma a 20% (art.º 72.º, n.º 9), fora do
  //    englobamento — salvo opção pelo englobamento (n.º 13 do mesmo artigo), em que entra
  //    como rendimento normal;
  //  - 406 (rendas temporárias/vitalícias): só 35% é tributável quando não há discriminação
  //    da parte de capital (art.º 54.º, n.º 2 — a exclusão de 65% mais simples e comum);
  //  - 410/411 (ex-residentes): exclusão de 50%, art.º 12.º-A, com o limite do 1.º escalão
  //    da taxa adicional de solidariedade (art.º 68.º-A, n.º 1 — não o 1.º escalão geral).
  // Retenções/contribuições/quotizações somam-se sempre, independentemente do código.
  function agruparLinhasCategoriaAPorTitular(linhasAnexoA, optaEnglobamentoPensoesAlimentos) {
    const vazio = () => ({ normal: 0, renda406: 0, exResidente410411: 0, retencoes: 0, contribuicoes: 0, quotizacoes: 0 });
    const porTitular = { A: vazio(), B: vazio(), D1: vazio() };
    let pensaoAlimentos405 = 0;

    (linhasAnexoA || []).forEach(linha => {
      const titular = porTitular[linha.titular] ? linha.titular : "D1";
      const bucket = porTitular[titular];
      const codigo = Number(linha.codRendimento);
      const bruto = Number(linha.rendimentos) || 0;

      if (codigo === 405 && !optaEnglobamentoPensoesAlimentos) {
        pensaoAlimentos405 += bruto;
      } else if (codigo === 410 || codigo === 411) {
        bucket.exResidente410411 += bruto;
      } else if (codigo === 406) {
        bucket.renda406 += bruto;
      } else {
        bucket.normal += bruto;
      }

      bucket.retencoes += Number(linha.retencoes) || 0;
      bucket.contribuicoes += Number(linha.contribuicoes) || 0;
      bucket.quotizacoes += Number(linha.quotizacoes) || 0;
    });

    return { porTitular, pensaoAlimentos405 };
  }

  function percentagemIsencaoIrsJovem(anoRegime, parametros) {
    return parametros.irsJovem2025.percentagemPorAno[Number(anoRegime)] || 0;
  }

  // Apura o rendimento tributável e a dedução específica de um titular (A, B, ou os
  // dependentes com rendimentos próprios — "D1", que não têm direito a deficiência/IRS
  // Jovem, regimes pessoais do sujeito passivo). `regime` traz as opções desse titular:
  // { deficiencia, irsJovemOpta, irsJovemAno }. `baseIrsJovemExterna` é o rendimento
  // tributável de Categoria B do mesmo titular (antes da isenção IRS Jovem) — o limite de
  // 55×IAS do art.º 12.º-B é um único limite combinado para as categorias A e B desse
  // titular (não um limite por categoria), por isso a isenção é calculada sobre a soma das
  // duas bases e depois repartida proporcionalmente; `isencaoIrsJovemExterna`, no resultado,
  // é a parte que cabe à Categoria B e deve ser subtraída lá pelo chamador.
  function processarCategoriaATitular(dados, regime, parametros, baseIrsJovemExterna) {
    const r = regime || {};
    const baseExterna = baseIrsJovemExterna || 0;

    const exclusaoExResidente = Math.min(
      dados.exResidente410411 * parametros.exResidentesCategoriaA.percentagemExcluida,
      parametros.exResidentesCategoriaA.limiteExclusao
    );
    const brutoTotal = dados.normal + dados.renda406 + dados.exResidente410411;
    let tributavel = dados.normal + dados.renda406 * 0.35 + (dados.exResidente410411 - exclusaoExResidente);

    let exclusaoDeficiencia = 0;
    if (r.deficiencia) {
      exclusaoDeficiencia = Math.min(
        tributavel * (1 - parametros.art56ADeficiencia.percentagemConsiderada),
        parametros.art56ADeficiencia.exclusaoMaxima
      );
      tributavel -= exclusaoDeficiencia;
    }

    let isencaoIrsJovem = 0;
    let isencaoIrsJovemExterna = 0;
    if (r.irsJovemOpta && r.irsJovemAno) {
      const percentagem = percentagemIsencaoIrsJovem(r.irsJovemAno, parametros);
      if (percentagem > 0) {
        const limite = parametros.irsJovem2025.limiteIAS * parametros.IAS;
        const baseCombinada = tributavel + baseExterna;
        const isencaoCombinada = Math.min(baseCombinada * percentagem, limite);
        if (baseCombinada > 0) {
          isencaoIrsJovem = isencaoCombinada * (tributavel / baseCombinada);
          isencaoIrsJovemExterna = isencaoCombinada - isencaoIrsJovem;
        }
        tributavel -= isencaoIrsJovem;
      }
    }

    const baseMinima = parametros.deducaoEspecificaCategoriaA.coeficienteIAS * parametros.IAS;
    const dedContribuicoes = brutoTotal > 0 ? Math.max(dados.contribuicoes, baseMinima) : 0;
    const limiteQuotizacoes = brutoTotal * parametros.quotizacoesSindicaisCategoriaA.limitePercentualBruto;
    const dedQuotizacoes = Math.min(dados.quotizacoes, limiteQuotizacoes) * (1 + parametros.quotizacoesSindicaisCategoriaA.majoracao);
    const deducaoEspecifica = dedContribuicoes + dedQuotizacoes;

    const liquido = Math.max(0, tributavel - deducaoEspecifica);

    return { bruto: brutoTotal, tributavel, exclusaoExResidente, exclusaoDeficiencia, isencaoIrsJovem, isencaoIrsJovemExterna, deducaoEspecifica, liquido, retencoes: dados.retencoes };
  }

  // Apura a Categoria A do agregado: para cada titular (A, B, D1) aplica as exclusões por
  // código e os regimes pessoais (deficiência, IRS Jovem — `regimesEspeciais.A`/`.B`), soma
  // a dedução específica própria de cada um (art.º 25.º, "por cada titular"), e trata a
  // pensão de alimentos (código 405) à parte, com a sua taxa autónoma de 20%, quando não
  // houver opção pelo englobamento. `irsJovemAnexoBPorTitular` (opcional, mapa {A, B}) traz
  // o rendimento tributável de Categoria B de cada titular, pré-isenção, para combinar com o
  // limite de 55×IAS do IRS Jovem — ver `processarCategoriaATitular` (agora que o Anexo B
  // pode ter uma instância própria por titular, há potencialmente uma base por cada um, não
  // só para o titular "dono" de um único Anexo B). `estrangeiroAnexoJList` (opcional, um
  // item por titular com Anexo J próprio) soma a cada titular o trabalho dependente e as
  // pensões obtidos no estrangeiro (Anexo J, Quadros 4 e 5) — mesma dedução
  // específica/exclusões do titular, já que a Categoria A e H nacionais partilham a mesma
  // dedução por natureza do rendimento.
  function processarCategoriaA(linhasAnexoA, regimesEspeciais, parametros, irsJovemAnexoBPorTitular, estrangeiroAnexoJList) {
    const re = regimesEspeciais || {};
    const { porTitular, pensaoAlimentos405 } = agruparLinhasCategoriaAPorTitular(linhasAnexoA, re.optaEnglobamentoPensoesAlimentos);
    const extB = irsJovemAnexoBPorTitular || {};

    (estrangeiroAnexoJList || []).forEach(extJ => {
      if (extJ && extJ.titular && porTitular[extJ.titular]) {
        porTitular[extJ.titular].normal += extJ.bruto || 0;
        porTitular[extJ.titular].contribuicoes += extJ.contribuicoes || 0;
      }
    });

    const A = processarCategoriaATitular(porTitular.A, re.A, parametros, extB.A || 0);
    const B = processarCategoriaATitular(porTitular.B, re.B, parametros, extB.B || 0);
    const D1 = processarCategoriaATitular(porTitular.D1, null, parametros);

    const rendimentoLiquido = A.liquido + B.liquido + D1.liquido;
    const deducaoEspecifica = A.deducaoEspecifica + B.deducaoEspecifica + D1.deducaoEspecifica;
    const retencoes = A.retencoes + B.retencoes + D1.retencoes;
    const coletaEspecialPensaoAlimentos = pensaoAlimentos405 * parametros.taxaEspecialPensoesAlimentos;

    return {
      porTitular: { A, B, D1 },
      rendimentoLiquido,
      deducaoEspecifica,
      retencoes,
      pensaoAlimentos405,
      coletaEspecialPensaoAlimentos
    };
  }

  function aplicarEscaloes(rendimentoColetavel, escaloes) {
    let imposto = 0;
    let limiteAnterior = 0;
    for (const escalao of escaloes) {
      const limite = escalao.ate === null ? Infinity : escalao.ate;
      if (rendimentoColetavel > limiteAnterior) {
        const fatia = Math.min(rendimentoColetavel, limite) - limiteAnterior;
        imposto += fatia * escalao.taxa;
        limiteAnterior = limite;
      } else {
        break;
      }
    }
    return imposto;
  }

  // Regime simplificado (art.º 31.º do CIRS): aplica o coeficiente de cada código de
  // rendimento ao respetivo valor bruto para obter o rendimento tributável da Categoria B.
  // `regimesEspeciais` são os mesmos `anexoA.regimesEspeciais.A`/`.B` do titular (a
  // deficiência e o IRS Jovem são atributos da pessoa, não da categoria — reutilizam-se os
  // dados já capturados no separador do Anexo A). `anexoB.regimesEspeciais` traz as opções
  // próprias deste anexo: `titular` ("A"/"B", a quem pertence esta atividade),
  // `inicioAtividadeAno` (1/2) e `exResidente`.
  //
  // Reduz os coeficientes das al. b)/c)/f) do n.º 1 em 50%/25% nos dois primeiros anos de
  // início de atividade (n.º 10). Aplica a dedução das contribuições para a Segurança
  // Social que excedam 10% do bruto dos códigos com coeficiente 0,75/0,35, até à
  // concorrência do rendimento líquido desses códigos (n.º 2). Inclui a regra do
  // "acréscimo ao rendimento" (mínimo de despesas, n.º 13): para esses mesmos códigos, a
  // soma de "8,54×IAS ou, se superior, as contribuições SS não deduzidas pelo n.º 2" com as
  // despesas de pessoal/rendas/outras/importações tem de atingir 15% do bruto; o que faltar
  // acresce ao rendimento tributável — replica a secção "Verificação das despesas da
  // categoria B" da Demonstração de Liquidação da AT.
  //
  // As despesas comprovadas somam: contribuições para a Segurança Social conexas com a
  // atividade (campo 17001) + importações/aquisições intracomunitárias relacionadas (Anexo
  // B, Quadro 17A, campo 17002) e, por regra, as despesas gerais e familiares comunicadas à
  // AT via e-fatura — a não ser que o titular tenha optado (Quadro 17C) por declarar em
  // alternativa as despesas com pessoal/rendas de imóveis/outras despesas relacionadas
  // com a atividade, caso em que só essas contam (não se somam ao e-fatura).
  //
  // Devolve `tributavelPreJovem` (depois do ex-residente/deficiência, antes do IRS Jovem) —
  // a isenção do art.º 12.º-B é aplicada depois, em `calcularEstimativa`, porque o limite de
  // 55×IAS é combinado com a Categoria A do mesmo titular (ver `processarCategoriaATitular`).
  //
  // Não cobre ainda a opção pelas regras da categoria A (Quadro 7A) nem as mais-valias dos
  // Quadros 8/9/10.
  function calcularRendimentoCategoriaB(anexoB, despesasEFaturaTotal, regimesEspeciais, parametros, titularForcado) {
    const rendimentos = (anexoB && anexoB.rendimentosBrutos) || [];
    const coeficientes = parametros.coeficientesCategoriaB || {};
    const coeficienteOmissao = parametros.coeficienteOmissao ?? 1;
    const coeficientesComMinimoDespesas = parametros.coeficientesComMinimoDespesas || [];
    const coeficientesReduziveis = parametros.coeficientesReduziveisInicioAtividade || [];

    // `rb.titular` só existe quando o Anexo B vem do formulário único da interface (seletor
    // manual "a quem pertence esta atividade" — `anexoB.regimesEspeciais` nunca é preenchido
    // ao importar um XML). Quando falta (importação, um `<AnexoB>` próprio por titular — ver
    // `anexoBPorTitular` em `calcularEstimativa`), usa-se `titularForcado` (a chave A/B já
    // atribuída pelo atributo "id" do XML), com "A" como última reserva.
    const rb = (anexoB && anexoB.regimesEspeciais) || {};
    const titular = (rb.titular === "A" || rb.titular === "B") ? rb.titular : (titularForcado || "A");
    const regimeTitular = (regimesEspeciais && regimesEspeciais[titular]) || {};
    const anoInicio = Number(rb.inicioAtividadeAno) || 0;
    const reducaoInicio = anoInicio === 1 ? 0.50 : anoInicio === 2 ? 0.25 : 0;

    const rendimentoBruto = rendimentos.reduce((acc, r) => acc + (Number(r.valor) || 0), 0);

    let rendimentoTributavelBase = 0;
    let brutoMinimoDespesas = 0;
    let liquidoMinimoDespesas = 0;
    rendimentos.forEach(r => {
      const coefBase = coeficientes[Number(r.codigo)] ?? coeficienteOmissao;
      const coef = reducaoInicio > 0 && coeficientesReduziveis.includes(coefBase) ? coefBase * (1 - reducaoInicio) : coefBase;
      const valor = Number(r.valor) || 0;
      rendimentoTributavelBase += valor * coef;
      if (coeficientesComMinimoDespesas.includes(coefBase)) {
        brutoMinimoDespesas += valor;
        liquidoMinimoDespesas += valor * coef;
      }
    });

    const q17 = (anexoB && anexoB.quadro17) || {};
    const contribuicoesSS = Number(q17.contribuicoesSS) || 0;
    const importacoes = Number(q17.importacoesIntracomunitarias) || 0;
    const despesasBase = q17.optaDespesasAlternativa
      ? (Number(q17.despesasPessoal) || 0) + (Number(q17.rendasImoveis) || 0) +
        (Number(q17.outrasDespesasParcial) || 0) + (Number(q17.outrasDespesasTotal) || 0)
      : Number(despesasEFaturaTotal || 0);

    // Art.º 31.º, n.º 2: contribuições SS que excedam 10% do bruto dos códigos 0,75/0,35,
    // dedutíveis até à concorrência do rendimento líquido desses códigos.
    const limiteN2 = brutoMinimoDespesas * (parametros.deducaoContribuicoesCategoriaB?.limitePercentualBruto ?? 0.10);
    const deducaoContribuicoes = Math.min(Math.max(0, contribuicoesSS - limiteN2), Math.max(0, liquidoMinimoDespesas));
    const contribuicoesRestantes = contribuicoesSS - deducaoContribuicoes;

    const baseMinima = parametros.deducaoEspecificaCategoriaA.coeficienteIAS * parametros.IAS;
    const despesasCalculadas = Math.max(baseMinima, contribuicoesRestantes) + importacoes + despesasBase;
    const valorMinimoDespesas = brutoMinimoDespesas * 0.15;
    const acrescimoAoRendimento = Math.max(0, valorMinimoDespesas - despesasCalculadas);

    let tributavel = rendimentoTributavelBase - deducaoContribuicoes + acrescimoAoRendimento;

    let exclusaoExResidente = 0;
    if (rb.exResidente) {
      exclusaoExResidente = Math.min(
        tributavel * parametros.exResidentesCategoriaA.percentagemExcluida,
        parametros.exResidentesCategoriaA.limiteExclusao
      );
      tributavel -= exclusaoExResidente;
    }

    let exclusaoDeficiencia = 0;
    if (regimeTitular.deficiencia) {
      exclusaoDeficiencia = Math.min(
        tributavel * (1 - parametros.art56ADeficiencia.percentagemConsiderada),
        parametros.art56ADeficiencia.exclusaoMaxima
      );
      tributavel -= exclusaoDeficiencia;
    }

    const tributavelPreJovem = Math.max(0, tributavel);

    const ret = (anexoB && anexoB.retencoes) || {};
    return {
      titular,
      regimeTitular,
      rendimentoBruto,
      rendimentoTributavelBase,
      deducaoContribuicoes,
      despesasCalculadas,
      valorMinimoDespesas,
      acrescimoAoRendimento,
      exclusaoExResidente,
      exclusaoDeficiencia,
      tributavelPreJovem,
      retencoes: Number(ret.retencoesFonte) || 0,
      pagamentosPorConta: Number(ret.pagamentosPorConta) || 0
    };
  }

  // Deduções à coleta por despesas gerais (art.º 78.º e seguintes do CIRS), a partir dos
  // totais anuais por categoria e por sujeito passivo (tipicamente consultados no e-fatura,
  // onde cada fatura fica associada ao NIF de quem a pediu). Cada categoria tem uma taxa e
  // um limite: as de limite "por agregado" (despesas gerais e familiares, exigência de
  // fatura — art.º 78.º-B, n.º 1, "para cada sujeito passivo") aplicam o limite A CADA
  // titular separadamente antes de somar, em vez de somar as despesas dos dois titulares e
  // só depois aplicar um limite duplicado — mais correto quando as despesas de cada titular
  // são desiguais (um limite duplicado e só depois aplicado deixaria passar, por exemplo,
  // uma despesa de 500€ só do titular A, quando o limite individual dele são 250€). As
  // restantes (saúde, educação, imóveis) continuam com um único limite por agregado,
  // somando primeiro as despesas dos dois titulares. O limite geral e decrescente por
  // escalão de rendimento (art.º 78.º, n.º 7/8) é aplicado à parte, em
  // `calcularLimiteGlobalDeducoesColeta`, sobre a soma desta função com outras deduções à
  // coleta que não são despesas gerais familiares (pensões de alimentos, benefícios
  // fiscais) — por isso esta função devolve os valores desta categoria sem ainda aplicar
  // esse limite global.
  function calcularDeducoesArt78(despesasEFatura, agregado, parametros) {
    const config = parametros.deducoesArt78 || {};
    const titulares = agregado.tributacaoConjunta ? ["A", "B"] : ["A"];

    const porCategoria = Object.keys(config).map(chave => {
      const cfg = config[chave];
      const valores = (despesasEFatura && despesasEFatura[chave]) || {};
      if (cfg.porAgregado) {
        let despesaTotal = 0, deducao = 0;
        titulares.forEach(t => {
          const despesa = Number(valores[t]) || 0;
          despesaTotal += despesa;
          deducao += Math.min(despesa * cfg.taxa, cfg.limite);
        });
        return { chave, label: cfg.label, despesa: despesaTotal, taxa: cfg.taxa, limite: cfg.limite * titulares.length, deducao };
      }
      const despesa = titulares.reduce((acc, t) => acc + (Number(valores[t]) || 0), 0);
      const deducao = Math.min(despesa * cfg.taxa, cfg.limite);
      return { chave, label: cfg.label, despesa, taxa: cfg.taxa, limite: cfg.limite, deducao };
    });

    const totalDespesas = porCategoria.reduce((acc, c) => acc + c.despesa, 0);
    const totalDeducao = porCategoria.reduce((acc, c) => acc + c.deducao, 0);

    return { porCategoria, totalDespesas, totalDeducao };
  }

  // Art.º 78.º, n.ºs 7/8 do CIRS: limite global e decrescente, por escalão de rendimento
  // coletável (já dividido pelo quociente familiar, art.º 69.º), à soma das deduções à
  // coleta das alíneas c) a h), k) e m) do n.º 1 — despesas de saúde, educação, imóveis,
  // pensões de alimentos, exigência de fatura, encargos com lares e benefícios fiscais
  // (`somaSujeitaALimite`, calculada pelo chamador a partir de `calcularDeducoesArt78`,
  // excluindo a al. b) despesas gerais familiares, mais `calcularDeducaoPensoesAlimentos` e
  // `calcularDeducaoBeneficiosDeficiencia` — "lares" e a al. m), trabalho doméstico, não
  // estão modeladas nesta aplicação, logo nunca entram nessa soma). Sem limite até ao 1.º
  // escalão do art.º 68.º; decresce linearmente de €2.500 para €1.000 entre esse valor e o
  // limiar do art.º 68.º-A (€80.000); fixo em €1.000 acima desse limiar — fórmula confirmada
  // contra a página de deduções do Portal das Finanças para 2025 (1.º escalão €8.059). A
  // majoração de 5% "por cada dependente", quando o agregado tiver 3 ou mais dependentes a
  // cargo (n.º 8), é lida como 5% × número total de dependentes (não só os que excedem 2) —
  // ver nota em `parametros_2025.js`, não confirmada com um exemplo numérico oficial.
  function calcularLimiteGlobalDeducoesColeta(somaSujeitaALimite, rendimentoColetavelAposDivisor, numDependentes, parametros) {
    const cfg = parametros.limiteGlobalDeducoesColeta;
    const primeiroEscalao = parametros.escaloesIRS[0].ate;
    const limiarSolidariedade = parametros.taxaAdicionalSolidariedade.limiar;

    let limite = Infinity;
    if (rendimentoColetavelAposDivisor > primeiroEscalao) {
      limite = rendimentoColetavelAposDivisor <= limiarSolidariedade
        ? cfg.valorMinimo + (cfg.valorMaximo - cfg.valorMinimo) *
          ((limiarSolidariedade - rendimentoColetavelAposDivisor) / (limiarSolidariedade - primeiroEscalao))
        : cfg.valorMinimo;
      if (numDependentes >= cfg.limiarDependentes) limite *= 1 + cfg.majoracaoPorDependente * numDependentes;
    }

    const deducaoAplicada = Math.min(somaSujeitaALimite, limite);
    const excesso = Math.max(0, somaSujeitaALimite - deducaoAplicada);
    return { limite, somaSujeitaALimite, deducaoAplicada, excesso };
  }

  // Dedução à coleta por pensões de alimentos pagas (art.º 83.º-A do CIRS, Anexo H Quadro 6A):
  // dedução de 100% do valor pago, sem limite (excluindo beneficiários do agregado familiar,
  // que já teriam dedução pelo art.º 78.º).
  function calcularDeducaoPensoesAlimentos(anexoH) {
    return ((anexoH && anexoH.pensoesAlimentos) || []).reduce((acc, p) => acc + (Number(p.valor) || 0), 0);
  }

  function limitePorIdade(cfg, idade) {
    if (idade === undefined || idade === null || idade === "") {
      // Sem idade indicada: usa o escalão mais baixo, para não sobrestimar a dedução.
      return cfg.limitePorIdade[cfg.limitePorIdade.length - 1].limite;
    }
    const escalao = cfg.limitePorIdade.find(e => e.ateIdade === null || Number(idade) < e.ateIdade);
    return escalao.limite;
  }

  // Dedução à coleta do Anexo H, Quadro 6B — só os códigos mais comuns (ver
  // parametros.deducoesAnexoHQuadro6B); mecenato e restantes códigos ficam de fora.
  function calcularDeducaoBeneficiosDeficiencia(anexoH, parametros) {
    const config = parametros.deducoesAnexoHQuadro6B || {};
    const linhas = (anexoH && anexoH.beneficiosDeficiencia) || [];

    const porLinha = linhas.map(b => {
      const cfg = config[Number(b.codigo)];
      if (!cfg) return { codigo: b.codigo, calculado: false, importancia: Number(b.importancia) || 0, deducao: 0 };

      const importancia = Number(b.importancia) || 0;
      const limite = cfg.limitePorIdade ? limitePorIdade(cfg, b.idade) : cfg.limite;
      const deducao = limite === null ? importancia * cfg.taxa : Math.min(importancia * cfg.taxa, limite);
      return { codigo: b.codigo, label: cfg.label, calculado: true, importancia, taxa: cfg.taxa, limite, deducao };
    });

    const totalDeducao = porLinha.reduce((acc, l) => acc + l.deducao, 0);
    const naoCalculados = porLinha.filter(l => !l.calculado).length;

    return { porLinha, totalDeducao, naoCalculados };
  }

  // Anexo H, Quadro 5 (propriedade intelectual isenta parcialmente, art.º 58.º do EBF):
  // rendimentos de propriedade literária, artística e científica auferidos pelo titular
  // originário residente só contam por 50% do valor no englobamento — a exclusão (a outra
  // metade) tem um teto de €10.000. Reduz diretamente o rendimento global (o valor bruto
  // já está incluído noutro lado da declaração — por exemplo, Anexo B, código 406).
  function calcularExclusaoPropriedadeIntelectualAnexoH(anexoH, parametros) {
    const cfg = parametros.propriedadeIntelectualEBF || {};
    const linhas = (anexoH && anexoH.propriedadeIntelectual) || [];
    const somaMontante = linhas.reduce((acc, l) => acc + (Number(l.montante) || 0), 0);
    const exclusao = Math.min(somaMontante * (cfg.percentagemExcluida ?? 0.50), cfg.limiteExclusao ?? Infinity);
    return { somaMontante, exclusao };
  }

  // Categoria E (rendimentos de capitais, Anexo E): sem opção pelo englobamento, os
  // rendimentos do Quadro 4A (taxas especiais, art.º 72.º, n.º 1, al. d), CIRS) são
  // tributados à taxa especial de 28% — ou, nas linhas assinaladas como de um território com
  // regime fiscal claramente mais favorável, à taxa agravada de 35% (art.º 72.º, n.º 18, al.
  // a) — e essa coleta soma-se diretamente à coleta líquida, sem entrar no rendimento
  // coletável nem nas deduções à coleta gerais (mesma lógica das taxas liberatórias/
  // autónomas). Os rendimentos do Quadro 4B (taxas liberatórias, art.º 71.º CIRS) já estão
  // definitivamente tributados por retenção na fonte e não entram na estimativa nesse caso.
  // Com opção pelo englobamento, os rendimentos de ambos os quadros somam-se ao rendimento
  // global e são tributados nos escalões gerais como os das restantes categorias, com
  // crédito das retenções já efetuadas (Quadro 4B) — exceto os dividendos (códigos E10/E33),
  // que pelo art.º 40.º-A só contam a 50% do seu valor quando há englobamento (evita a dupla
  // tributação económica; sem englobamento tributam-se pela taxa especial sobre o total).
  function calcularRendimentoCategoriaE(anexoE, parametros) {
    const e = anexoE || {};
    const taxasEspeciais = e.rendimentosTaxasEspeciais || [];
    const taxasLiberatorias = e.rendimentosTaxasLiberatorias || [];
    const codigosDividendos = parametros.codigosDividendosCategoriaE || [];
    const ehDividendo = r => codigosDividendos.includes(String(r.codigo || "").toUpperCase());

    const somaTaxasEspeciais = taxasEspeciais.reduce((acc, r) => acc + (Number(r.rendimento) || 0), 0);
    const somaTaxasLiberatoriasRend = taxasLiberatorias.reduce((acc, r) => acc + (Number(r.rendimento) || 0), 0);
    const somaTaxasLiberatoriasRet = taxasLiberatorias.reduce((acc, r) => acc + (Number(r.retencao) || 0), 0);

    if (e.optaEnglobamento) {
      const valorEnglobavel = r => (Number(r.rendimento) || 0) * (ehDividendo(r) ? 0.5 : 1);
      const exclusaoDividendos =
        taxasEspeciais.reduce((acc, r) => acc + (ehDividendo(r) ? (Number(r.rendimento) || 0) * 0.5 : 0), 0) +
        taxasLiberatorias.reduce((acc, r) => acc + (ehDividendo(r) ? (Number(r.rendimento) || 0) * 0.5 : 0), 0);
      const rendimentoEnglobado =
        taxasEspeciais.reduce((acc, r) => acc + valorEnglobavel(r), 0) +
        taxasLiberatorias.reduce((acc, r) => acc + valorEnglobavel(r), 0);
      return {
        optaEnglobamento: true,
        rendimentoBrutoTaxasEspeciais: somaTaxasEspeciais,
        rendimentoBrutoTaxasLiberatorias: somaTaxasLiberatoriasRend,
        exclusaoDividendos,
        rendimentoEnglobado,
        coletaEspecial: 0,
        retencoes: somaTaxasLiberatoriasRet
      };
    }

    const taxa = parametros.taxaEspecialCategoriaE ?? 0.28;
    const taxaParaiso = parametros.taxaParaisoFiscalCategoriaE ?? 0.35;
    const somaParaisoFiscal = taxasEspeciais.reduce((acc, r) => acc + (r.paraisoFiscal ? (Number(r.rendimento) || 0) : 0), 0);
    const somaNormal = somaTaxasEspeciais - somaParaisoFiscal;
    const coletaEspecial = somaNormal * taxa + somaParaisoFiscal * taxaParaiso;
    return {
      optaEnglobamento: false,
      rendimentoBrutoTaxasEspeciais: somaTaxasEspeciais,
      rendimentoBrutoTaxasLiberatorias: somaTaxasLiberatoriasRend,
      rendimentoBrutoParaisoFiscal: somaParaisoFiscal,
      rendimentoEnglobado: 0,
      coletaEspecial,
      taxaEspecial: taxa,
      taxaParaisoFiscal: taxaParaiso,
      retencoes: 0
    };
  }

  // Devolve o coeficiente de desvalorização da moeda (Portaria em vigor, art.º 50.º do
  // CIRS) para o ano de aquisição indicado. Anos fora da tabela (ex: o próprio ano da
  // alienação) devolvem 1 — sem correção, que é o resultado correto quando não há 24 meses
  // de diferença entre aquisição e realização.
  function coeficienteDesvalorizacaoMoeda(anoAquisicao, parametros) {
    const ano = Number(anoAquisicao);
    if (!ano) return 1;
    const tabela = parametros.coeficientesDesvalorizacaoMoeda || [];
    for (const linha of tabela) {
      const de = linha.de === undefined ? -Infinity : linha.de;
      if (ano >= de && ano <= linha.ate) return linha.coeficiente;
    }
    return 1;
  }

  // A correção monetária só se aplica quando tiverem decorrido mais de 24 meses entre a
  // data de aquisição e a data de realização (art.º 50.º, n.º 1, do CIRS). Mês/dia em falta
  // assumem-se como o início do período (dia/mês 1), o que é conservador (não sobrestima os
  // meses decorridos).
  function decorreramMaisDe24Meses(anoA, mesA, diaA, anoR, mesR, diaR) {
    if (!anoA || !anoR) return false;
    const dataA = new Date(Number(anoA), (Number(mesA) || 1) - 1, Number(diaA) || 1);
    const dataR = new Date(Number(anoR), (Number(mesR) || 1) - 1, Number(diaR) || 1);
    let meses = (dataR.getFullYear() - dataA.getFullYear()) * 12 + (dataR.getMonth() - dataA.getMonth());
    if (dataR.getDate() < dataA.getDate()) meses -= 1;
    return meses > 24;
  }

  // Número de anos (fracionário) entre duas datas — usado nos prazos de detenção do art.º
  // 43.º do CIRS (partes sociais, n.º 5) e no prazo de isenção dos criptoativos (n.º 22, em
  // dias, ver `diasEntreDatas`). Mês/dia em falta assumem-se como o início do período.
  function anosEntreDatas(anoA, mesA, diaA, anoR, mesR, diaR) {
    if (!anoA || !anoR) return 0;
    const dataA = new Date(Number(anoA), (Number(mesA) || 1) - 1, Number(diaA) || 1);
    const dataR = new Date(Number(anoR), (Number(mesR) || 1) - 1, Number(diaR) || 1);
    return (dataR - dataA) / (1000 * 60 * 60 * 24 * 365.25);
  }

  function diasEntreDatas(anoA, mesA, diaA, anoR, mesR, diaR) {
    if (!anoA || !anoR) return 0;
    const dataA = new Date(Number(anoA), (Number(mesA) || 1) - 1, Number(diaA) || 1);
    const dataR = new Date(Number(anoR), (Number(mesR) || 1) - 1, Number(diaR) || 1);
    return Math.round((dataR - dataA) / (1000 * 60 * 60 * 24));
  }

  // Campos "efetivamente reinvestidos" do Quadro 5 do Anexo G (excluem os campos 5006/5012
  // e 5026/5036, que são só a "intenção de reinvestimento" declarada, não o valor já
  // concretizado — só este último conta para a isenção, art.º 10.º, n.º 5, do CIRS).
  const CAMPOS_REINVESTIDO_EFETIVO = [
    "reinvestido24MesesAntes", "reinvestidoMais24MesesAntesSuspensao",
    "reinvestidoAnoAlienacao", "reinvestidoAnoSeguinte", "reinvestidoSegundoAnoSeguinte",
    "reinvestidoTerceiroAnoSeguinte", "reinvestidoApos36MesesSuspensao",
    "reinvestidoSeguroAnoAlienacao", "reinvestidoSeguroAnoSeguinte"
  ];

  // Isenção por reinvestimento em habitação própria e permanente (art.º 10.º, n.º 5, do
  // CIRS): a fração do ganho que fica excluída de tributação é proporcional ao valor de
  // realização efetivamente reinvestido, sobre o valor de realização líquido do empréstimo
  // amortizado com o produto da venda —
  //   ganho excluído = ganho da(s) linha(s) alienada(s) × [valor reinvestido / (valor de
  //   realização - valor em dívida do empréstimo amortizado)]
  // limitado a 100% (reinvestimento total ou superior exclui a totalidade do ganho). Só se
  // aplica ao ganho (uma menos-valia não é "excluída" — não há nada a excluir).
  function calcularExclusaoReinvestimento(r, linhasPorCampo) {
    const semDados = { valorRealizacaoTotal: 0, valorReinvestido: 0, valorEmprestimoDivida: 0, ganhoDasLinhas: 0, racio: 0, ganhoExcluido: 0 };
    if (!r || !(r.camposQ4 || []).length) return semDados;

    const linhas = r.camposQ4.map(c => linhasPorCampo.get(String(c))).filter(Boolean);
    if (!linhas.length) return semDados;

    const valorRealizacaoTotal = linhas.reduce((acc, l) => acc + l.valorRealizacao, 0);
    const ganhoDasLinhas = Math.max(0, linhas.reduce((acc, l) => acc + l.resultado, 0));
    const valorReinvestido = CAMPOS_REINVESTIDO_EFETIVO.reduce((acc, campo) => acc + (Number(r[campo]) || 0), 0);
    const valorEmprestimoDivida = Number(r.valorEmprestimoDivida) || 0;
    const denominador = valorRealizacaoTotal - valorEmprestimoDivida;
    const racio = denominador > 0 ? Math.min(1, valorReinvestido / denominador) : 0;
    const ganhoExcluido = ganhoDasLinhas * racio;

    return { valorRealizacaoTotal, valorReinvestido, valorEmprestimoDivida, ganhoDasLinhas, racio, ganhoExcluido };
  }

  // Anexo G, Quadro 4 (alienação onerosa de imóveis, art.º 10.º do CIRS): mais-valia/
  // menos-valia de cada linha = valor de realização - (valor de aquisição × coeficiente de
  // desvalorização da moeda, quando aplicável) - despesas e encargos. Ao saldo global das
  // linhas "normais" é ainda subtraído o ganho excluído por reinvestimento em habitação
  // própria (Quadro 5, quando aplicável); o que restar só é tributado em 50% quando
  // positivo (art.º 43.º, n.º 2, do CIRS) e entra no rendimento global por englobamento (as
  // mais-valias imobiliárias não têm opção de tributação autónoma, ao contrário das do
  // Quadro 4A/4C).
  //
  // Ficam de fora deste cálculo (tratamento próprio, ainda não implementado — não somam ao
  // saldo nem entram no rendimento tributável):
  //  - linhas referenciadas no Quadro 4A (imóveis recuperados/reabilitação) — sujeitas a
  //    tributação autónoma, salvo opção pelo englobamento no Quadro 15;
  //  - linhas referenciadas no Quadro 4C (alienação a EGF/UGF) — também tributação autónoma;
  //  - linhas referenciadas no Quadro 4F (alienação ao Estado/RA/entidades públicas) —
  //    isentas de tributação (art.º 71.º-A, n.º 7, do EBF).
  function calcularSaldoQuadro4AnexoG(quadro04, quadro05, parametros) {
    const q4 = quadro04 || {};
    const imoveis = q4.imoveis || [];
    const camposExcluidos = new Set(
      [
        ...(q4.reabilitacao || []).map(r => r.campoQ4),
        ...(q4.alienacaoEGF || []).map(c => c.campoQ4),
        ...(q4.alienacaoEstado || []).map(f => f.campoQ4)
      ]
        .filter(v => v !== undefined && v !== "")
        .map(String)
    );

    const comCampo = imoveis.map((i, idx) => ({ ...i, campo: String(i.nlinha || (4001 + idx)) }));
    const linhasTributaveis = comCampo.filter(i => !camposExcluidos.has(i.campo));

    // Art.º 43.º, n.º 2, al. a): perde a exclusão de 50% (conta a 100%) quando o imóvel
    // beneficiou de apoio não reembolsável acima do limite do VPT e foi vendido antes do
    // prazo (Quadro 4D) — ver parâmetros `apoioNaoReembolsavelLimitePercentual`/`...PrazoAnos`.
    const limitePercentual = parametros.apoioNaoReembolsavelLimitePercentual ?? 0.30;
    const prazoAnos = parametros.apoioNaoReembolsavelPrazoAnos ?? 10;
    const comCampoPorCampo = new Map(comCampo.map(i => [i.campo, i]));
    const camposSemExclusao = new Set();
    (q4.apoioNaoReembolsavel || []).forEach(a => {
      const campo = String(a.campoQ4);
      const linha = comCampoPorCampo.get(campo);
      if (!linha) return;
      const valorApoio = Number(a.valorApoio) || 0;
      const vpt = Number(a.valorPatrimonialTributario) || 0;
      if (vpt <= 0 || valorApoio <= vpt * limitePercentual) return;
      const anos = anosEntreDatas(a.anoApoio, a.mesApoio, 1, linha.anoRealizacao, linha.mesRealizacao, linha.diaRealizacao);
      if (anos < prazoAnos) camposSemExclusao.add(campo);
    });

    const detalhe = linhasTributaveis.map(i => {
      const temCorrecao = decorreramMaisDe24Meses(i.anoAquisicao, i.mesAquisicao, i.diaAquisicao, i.anoRealizacao, i.mesRealizacao, i.diaRealizacao);
      const coeficiente = temCorrecao ? coeficienteDesvalorizacaoMoeda(i.anoAquisicao, parametros) : 1;
      const valorRealizacao = Number(i.valorRealizacao) || 0;
      const valorAquisicao = Number(i.valorAquisicao) || 0;
      const despesasEncargos = Number(i.despesasEncargos) || 0;
      const valorAquisicaoCorrigido = valorAquisicao * coeficiente;
      const resultado = valorRealizacao - valorAquisicaoCorrigido - despesasEncargos;
      return { campo: i.campo, valorRealizacao, valorAquisicao, coeficiente, valorAquisicaoCorrigido, despesasEncargos, resultado, semExclusao: camposSemExclusao.has(i.campo) };
    });

    const saldo = detalhe.reduce((acc, l) => acc + l.resultado, 0);

    const linhasPorCampo = new Map(detalhe.map(l => [l.campo, l]));
    const q5 = quadro05 || {};
    const exclusao1 = calcularExclusaoReinvestimento(q5.reinvestimento1, linhasPorCampo);
    const exclusao2 = calcularExclusaoReinvestimento(q5.reinvestimento2, linhasPorCampo);
    const ganhoExcluidoReinvestimento = exclusao1.ganhoExcluido + exclusao2.ganhoExcluido;

    const saldoComExclusao = detalhe.filter(l => !l.semExclusao).reduce((acc, l) => acc + l.resultado, 0) - ganhoExcluidoReinvestimento;
    const saldoSemExclusao = detalhe.filter(l => l.semExclusao).reduce((acc, l) => acc + l.resultado, 0);
    const saldoAposReinvestimento = saldoComExclusao + saldoSemExclusao;
    const rendimentoTributavel = Math.max(0, saldoComExclusao) * 0.5 + Math.max(0, saldoSemExclusao);

    return {
      detalhe,
      saldo,
      reinvestimento: { exclusao1, exclusao2, ganhoExcluidoReinvestimento },
      saldoAposReinvestimento,
      rendimentoTributavel,
      linhasExcluidas: imoveis.length - linhasTributaveis.length
    };
  }

  // Anexo G, Quadro 7 (cessão onerosa de posições contratuais ou outros direitos relativos
  // a bens imóveis, e cessão onerosa de direitos sobre estruturas fiduciárias — códigos G71/
  // G72, art.º 10.º, n.º 1, als. d) e j), do CIRS): ganho de cada linha = valor de
  // realização do direito - valor de aquisição do direito (sem despesas/encargos nem
  // correção monetária — não previstos para este quadro, confirmado contra um exemplo
  // real). O saldo global só é tributado em 50% quando positivo (art.º 43.º, n.º 2, do
  // CIRS) e entra sempre no rendimento global por englobamento — ao contrário dos Quadros
  // 6/8/9/12/13/18, este quadro não tem opção de tributação autónoma alternativa (não está
  // na lista do Quadro 15).
  function calcularSaldoQuadro07AnexoG(linhas) {
    const detalhe = (linhas || []).map(l => {
      const valorRealizacao = Number(l.valorRealizacao) || 0;
      const valorAquisicao = Number(l.valorAquisicao) || 0;
      const resultado = valorRealizacao - valorAquisicao;
      return { codOperacao: l.codOperacao, valorRealizacao, valorAquisicao, resultado };
    });
    const saldo = detalhe.reduce((acc, l) => acc + l.resultado, 0);
    const rendimentoTributavel = saldo > 0 ? saldo * 0.5 : 0;
    return { detalhe, saldo, rendimentoTributavel };
  }

  // Anexo G, saldo das partes sociais e outros valores mobiliários (Quadro 9, art.º 10.º,
  // n.º 1, al. b), CIRS): ganho de cada linha = valor de realização - valor de aquisição -
  // despesas/encargos. Excluem-se as linhas referenciadas no Quadro 9B (regime de
  // neutralidade fiscal — sem tributação nesta transmissão) e no Quadro 9E (alienação a
  // EGF/UGF — tributação autónoma própria, ainda não implementada). Às restantes, quando o
  // ganho da linha é positivo, aplica-se uma única redução (nunca as duas):
  //  - 50% se a linha estiver referenciada no Quadro 9A (micro/pequena empresa não cotada,
  //    art.º 43.º, n.º 3);
  //  - senão, consoante o prazo de detenção, se a linha respeitar a valores mobiliários
  //    admitidos à negociação ou OIC abertos (art.º 43.º, n.º 5).
  // As linhas assinaladas como "paraíso fiscal" (sem código que o distinga — ver art.º 72.º,
  // n.º 18 — sinalizador de apoio ao cálculo) entram num saldo à parte, tributado à taxa
  // agravada em vez da taxa especial geral quando não há englobamento.
  function calcularSaldoPartesSociaisAnexoG(quadro09, parametros) {
    const q9 = quadro09 || {};
    const linhas = q9.linhas || [];
    const comCampo = linhas.map((l, idx) => ({ ...l, campo: String(l.nlinha || (9001 + idx)) }));

    const camposNeutralidade = new Set((q9.neutralidadeFiscal || []).map(i => String(i.campoQ9)).filter(Boolean));
    const camposEgfUgf = new Set((q9.egfUgf || []).map(i => String(i.campoQ9)).filter(Boolean));
    const camposMicroPequenas = new Set((q9.microPequenas || []).map(i => String(i.campoQ9)).filter(Boolean));

    const cfg = parametros.exclusaoPartesSociaisCategoriaG || {};
    const prazoDetencao = cfg.prazoDetencao || [];
    const percentagemPorPrazo = anos => {
      const faixa = prazoDetencao.find(f => anos >= f.anos);
      return faixa ? faixa.percentagem : 0;
    };

    const linhasTributaveis = comCampo.filter(l => !camposNeutralidade.has(l.campo) && !camposEgfUgf.has(l.campo));

    const detalhe = linhasTributaveis.map(l => {
      const valorRealizacao = Number(l.valorRealizacao) || 0;
      const valorAquisicao = Number(l.valorAquisicao) || 0;
      const despesasEncargos = Number(l.despesasEncargos) || 0;
      const ganho = valorRealizacao - valorAquisicao - despesasEncargos;

      const microPequena = camposMicroPequenas.has(l.campo);
      let percentagemExclusao = 0;
      if (ganho > 0) {
        if (microPequena) {
          percentagemExclusao = cfg.microPequenasEmpresas ?? 0;
        } else if (l.respeitaValoresMobiliarios) {
          const anos = anosEntreDatas(l.anoAquisicao, l.mesAquisicao, l.diaAquisicao, l.anoRealizacao, l.mesRealizacao, l.diaRealizacao);
          percentagemExclusao = percentagemPorPrazo(anos);
        }
      }
      const resultado = ganho > 0 ? ganho * (1 - percentagemExclusao) : ganho;
      return { campo: l.campo, valorRealizacao, valorAquisicao, despesasEncargos, ganho, microPequena, percentagemExclusao, resultado, paraisoFiscal: !!l.paraisoFiscal };
    });

    const saldoNormal = detalhe.filter(l => !l.paraisoFiscal).reduce((acc, l) => acc + l.resultado, 0);
    const saldoParaisoFiscal = detalhe.filter(l => l.paraisoFiscal).reduce((acc, l) => acc + l.resultado, 0);

    return {
      detalhe,
      rendimentoTributavelNormal: Math.max(0, saldoNormal),
      rendimentoTributavelParaisoFiscal: Math.max(0, saldoParaisoFiscal)
    };
  }

  // Anexo G, Quadro 18 (alienação onerosa de criptoativos que não constituam valores
  // mobiliários — art.º 10.º, n.º 1, al. k), CIRS): ganho de cada linha = valor de
  // realização - valor de aquisição - despesas/encargos. Sem redução de 50% nem escalonada
  // (essas só se aplicam às alíneas a/c/d e b) — mas com isenção TOTAL do ganho (e da perda,
  // que fica fora do saldo) quando detidos há 365 dias ou mais (art.º 43.º, n.º 22). Essa
  // isenção não se aplica às linhas do Quadro 18B (contraparte não residente na UE/EEE nem
  // em Estado com convenção aplicável — art.º 43.º, n.º 24), mesmo que detidos há mais tempo.
  function calcularSaldoCriptoativosAnexoG(quadro18, parametros) {
    const q18 = quadro18 || {};
    const prazoDias = parametros.prazoIsencaoCriptoativosDias ?? 365;

    const calcularGrupo = (linhas, isentoPorPrazo) => (linhas || []).map(l => {
      const valorRealizacao = Number(l.valorRealizacao) || 0;
      const valorAquisicao = Number(l.valorAquisicao) || 0;
      const despesasEncargos = Number(l.despesasEncargos) || 0;
      const dias = diasEntreDatas(l.anoAquisicao, l.mesAquisicao, l.diaAquisicao, l.anoRealizacao, l.mesRealizacao, l.diaRealizacao);
      const isento = isentoPorPrazo && dias >= prazoDias;
      const resultado = isento ? 0 : valorRealizacao - valorAquisicao - despesasEncargos;
      return { valorRealizacao, valorAquisicao, despesasEncargos, dias, isento, resultado };
    });

    const detalheA = calcularGrupo(q18.grupoA, true);
    const detalheB = calcularGrupo(q18.grupoB, false);
    const saldo = [...detalheA, ...detalheB].reduce((acc, l) => acc + l.resultado, 0);

    return { detalheA, detalheB, rendimentoTributavel: Math.max(0, saldo) };
  }

  // Anexo G, saldo combinado dos restantes quadros sem exclusão de 50%/prazo (sempre a
  // 100% do ganho, quando positivo): Quadro 6 (propriedade intelectual — este, sim, com
  // exclusão de 50%, art.º 43.º, n.º 2, al. c)), Quadro 8 (cessão de créditos/prestações),
  // Quadro 10 (resgate/liquidação de OIC) e Quadro 11B (resgate de OIC imobiliário
  // alternativo) — com as exclusões já embutidas no próprio código de rendimento — e Quadro
  // 14 (outros incrementos patrimoniais). Juntam-se num único saldo porque nenhum destes
  // tem qualquer exclusão dependente de prazo de detenção ou de tipo de empresa.
  function calcularSaldoOutrosQuadrosAnexoG(anexoG, parametros) {
    const g = anexoG || {};

    const q06 = g.quadro06 || [];
    const saldoQ06 = q06.reduce((acc, l) => {
      const ganho = (Number(l.valorRealizacao) || 0) - (Number(l.valorAquisicao) || 0) - (Number(l.despesasEncargos) || 0);
      return acc + (ganho > 0 ? ganho * 0.5 : ganho);
    }, 0);

    const q08 = g.quadro08 || [];
    const saldoQ08 = q08.reduce((acc, l) => acc + ((Number(l.importanciaRecebida) || 0) - (Number(l.valor) || 0)), 0);

    const exclusoesCodigo = parametros.exclusoesCodigoCategoriaG || {};
    const q10 = g.quadro10 || [];
    const saldoQ10 = q10.reduce((acc, l) => {
      const percentagem = exclusoesCodigo[String(l.codigo || "").toUpperCase()] || 0;
      return acc + (Number(l.rendimento) || 0) * (1 - percentagem);
    }, 0);

    const q11B = (g.quadro11 && g.quadro11.grupoB) || [];
    const saldoQ11B = q11B.reduce((acc, l) => {
      const percentagem = exclusoesCodigo[String(l.codigo || "").toUpperCase()] || 0;
      return acc + (Number(l.rendimento) || 0) * (1 - percentagem);
    }, 0);

    const q14 = (g.quadro14 && g.quadro14.linhas) || [];
    const saldoQ14 = q14.reduce((acc, l) => acc + (Number(l.rendimento) || 0), 0);

    const saldo = saldoQ06 + saldoQ08 + saldoQ10 + saldoQ11B + saldoQ14;
    return { saldoQ06, saldoQ08, saldoQ10, saldoQ11B, saldoQ14, rendimentoTributavel: Math.max(0, saldo) };
  }

  // Junta os saldos do Quadro 9 (partes sociais), do Quadro 18 (criptoativos) e dos
  // restantes quadros "autónomos" do Anexo G (6, 8, 10, 11B, 14 — ver funções acima) num
  // único motor: por omissão, tributados à taxa especial de 28% (e 35% nas linhas
  // assinaladas como de paraíso fiscal — Quadros 9/13); por opção pelo englobamento (Quadro
  // 15, um único interruptor para todos), somam-se ao rendimento global. As exclusões por
  // tipo de empresa/prazo de detenção (Quadro 9) e a isenção dos criptoativos a 365 dias
  // (Quadro 18) aplicam-se sempre, independentemente da opção pelo englobamento (art.º 43.º,
  // n.º 6, do CIRS). O Quadro 13 (derivados/warrants/certificados) soma-se diretamente pelo
  // "rendimento líquido" de cada linha (já líquido, sem mais nenhuma dedução) — exceto as
  // linhas de paraíso fiscal, que vão para o saldo à parte.
  function calcularMaisValiasMobiliariasAnexoG(anexoG, parametros) {
    const g = anexoG || {};
    const partesSociais = calcularSaldoPartesSociaisAnexoG(g.quadro09, parametros);
    const criptoativos = calcularSaldoCriptoativosAnexoG(g.quadro18, parametros);
    const outros = calcularSaldoOutrosQuadrosAnexoG(g, parametros);

    const q13 = g.quadro13 || [];
    const rendimentoQ13Normal = q13.filter(l => !l.paraisoFiscal).reduce((acc, l) => acc + (Number(l.rendimentoLiquido) || 0), 0);
    const rendimentoQ13ParaisoFiscal = q13.filter(l => l.paraisoFiscal).reduce((acc, l) => acc + (Number(l.rendimentoLiquido) || 0), 0);

    const rendimentoNormal = partesSociais.rendimentoTributavelNormal + criptoativos.rendimentoTributavel +
      outros.rendimentoTributavel + rendimentoQ13Normal;
    const rendimentoParaisoFiscal = partesSociais.rendimentoTributavelParaisoFiscal + rendimentoQ13ParaisoFiscal;

    const optaEnglobamento = !!g.quadro15OptaEnglobamento;
    if (optaEnglobamento) {
      return {
        optaEnglobamento: true,
        partesSociais, criptoativos, outros,
        rendimentoNormal, rendimentoParaisoFiscal,
        rendimentoEnglobado: rendimentoNormal + rendimentoParaisoFiscal,
        coletaEspecial: 0
      };
    }

    const taxa = parametros.taxaEspecialCategoriaE ?? 0.28;
    const taxaParaiso = parametros.taxaParaisoFiscalCategoriaE ?? 0.35;
    return {
      optaEnglobamento: false,
      partesSociais, criptoativos, outros,
      rendimentoNormal, rendimentoParaisoFiscal,
      rendimentoEnglobado: 0,
      coletaEspecial: rendimentoNormal * taxa + rendimentoParaisoFiscal * taxaParaiso,
      taxaEspecial: taxa,
      taxaParaisoFiscal: taxaParaiso
    };
  }

  // Anexo J (rendimentos obtidos no estrangeiro por residentes): cada quadro espelha uma
  // categoria nacional, com direito a crédito de imposto por dupla tributação jurídica
  // internacional (art.º 81.º do CIRS — ver `calcularCreditoImpostoEstrangeiro`). Todo o
  // anexo pertence a um único titular (`anexoJ.titularCalc`, "A" ou "B" — calc-only, não
  // exportado; o NIF oficial do Quadro 3A identifica o titular real, mas não diz a qual dos
  // dois sujeitos passivos do agregado corresponde).
  //
  // Quadro 4 (trabalho dependente) + Quadro 5 (pensões): somam-se ao mesmo titular da
  // Categoria A nacional (`processarCategoriaA`), por partilharem a mesma dedução específica.
  function processarAnexoJCategoriaAH(anexoJ, titular) {
    const j = anexoJ || {};
    const linhas4 = (j.quadro04 && j.quadro04.linhas) || [];
    const linhas5 = (j.quadro05 && j.quadro05.linhas) || [];
    const somar = (linhas, campo) => linhas.reduce((acc, l) => acc + (Number(l[campo]) || 0), 0);

    const bruto = somar(linhas4, "rendimentoBruto") + somar(linhas5, "rendimentoBruto");
    const contribuicoes = somar(linhas4, "contribSocial") + somar(linhas5, "contribSocial");
    const impostoEstrangeiro = somar(linhas4, "impostoPagoEstrangeiro") + somar(linhas5, "impostoPagoEstrangeiro");
    const retencoes = somar(linhas4, "retencaoFonte") + somar(linhas4, "retencaoSobretaxa");

    return { titular, bruto, contribuicoes, impostoEstrangeiro, retencoes };
  }

  // Quadro 6 (empresariais/profissionais): soma-se ao rendimento tributável da Categoria B
  // nacional pertencente ao mesmo titular, aplicando os coeficientes do regime simplificado
  // por analogia de código (`coeficientesCategoriaBAnexoJ`) — sem a regra do "mínimo de
  // despesas" (não há Quadro 17 equivalente no Anexo J com despesas comprovadas a comparar).
  function processarAnexoJCategoriaB(anexoJ, parametros, titular) {
    const j = anexoJ || {};
    const linhas = (j.quadro06 && j.quadro06.linhas) || [];
    const coeficientes = parametros.coeficientesCategoriaBAnexoJ || {};
    const coeficienteOmissao = parametros.coeficienteOmissao ?? 1;

    const bruto = linhas.reduce((acc, l) => acc + (Number(l.rendimento) || 0), 0);
    const rendimentoTributavel = linhas.reduce((acc, l) => {
      const coef = coeficientes[String(l.codRendimento || "").toUpperCase()] ?? coeficienteOmissao;
      return acc + (Number(l.rendimento) || 0) * coef;
    }, 0);
    const impostoEstrangeiro = linhas.reduce((acc, l) => acc + (Number(l.impostoPagoEstrangeiro) || 0), 0);
    const retencoes = linhas.reduce((acc, l) => acc + (Number(l.retencaoFonte) || 0), 0);

    return { titular, bruto, rendimentoTributavel, impostoEstrangeiro, retencoes };
  }

  // Quadro 7 (prediais, Categoria F): categoria sem equivalente nacional nesta aplicação —
  // motor mínimo próprio, à imagem da Categoria E: por omissão, taxa especial de 28% (art.º
  // 72.º, n.º 1, al. e)); por opção pelo englobamento (Quadro 7B), soma-se ao rendimento
  // global. O valor de cada linha já vem líquido ("rendimentoLiquido"), sem mais deduções.
  function processarAnexoJCategoriaF(anexoJ, parametros) {
    const j = anexoJ || {};
    const q7 = j.quadro07 || {};
    const linhas = q7.linhas || [];
    const rendimentoLiquido = linhas.reduce((acc, l) => acc + (Number(l.rendimentoLiquido) || 0), 0);
    const impostoEstrangeiro = linhas.reduce((acc, l) => acc + (Number(l.impostoPagoEstrangeiro) || 0), 0);
    const optaEnglobamento = !!q7.optaEnglobamento;
    const taxa = parametros.taxaEspecialCategoriaFAnexoJ ?? 0.28;

    return {
      rendimentoLiquido,
      impostoEstrangeiro,
      optaEnglobamento,
      rendimentoEnglobado: optaEnglobamento ? rendimentoLiquido : 0,
      coletaEspecial: optaEnglobamento ? 0 : rendimentoLiquido * taxa,
      taxaEspecial: taxa
    };
  }

  // Quadro 8 (capitais, Categoria E): por omissão, taxa especial de 28% (como a Categoria E
  // nacional); por opção pelo englobamento (Quadro 8B), soma-se ao rendimento global. O
  // imposto pago no estrangeiro soma as duas parcelas do Quadro 8A (país da fonte e, quando
  // aplicável, país do agente pagador — Diretiva da Poupança).
  function processarAnexoJCategoriaE(anexoJ, parametros) {
    const j = anexoJ || {};
    const q8 = j.quadro08 || {};
    const linhas = q8.linhas || [];

    // Art.º 81.º, n.º 5, al. b), do RNH (regime transitório): a isenção do método exige que o
    // rendimento PUDESSE ser tributado no Estado da fonte, segundo a convenção para eliminar a
    // dupla tributação (ou, na sua falta, o critério do Modelo de Convenção da OCDE). O código
    // E22 ("outros rendimentos de capitais sem retenção") corresponde ao artigo "Outros
    // rendimentos" desse modelo, que a generalidade das convenções segue à letra — atribuindo a
    // tributação em exclusivo ao Estado de residência (Portugal). Por isso essa condição falha
    // e a isenção RNH não se aplica a este código, EXCETO quando a fonte são os EUA (código de
    // país 840): a convenção Portugal-EUA tem, no artigo equivalente, uma redação diferente que
    // permite também a tributação no Estado da fonte. Este rendimento (e o respetivo imposto
    // pago no estrangeiro) separa-se do resto da categoria para, mais abaixo, nunca entrar na
    // isenção — mesmo quando o resto da Categoria E de um titular RNH estiver isento.
    const naoIsentavelRNH = l => l.codRendimento === "E22" && l.codPais !== "840";
    const somaLinhas = filtro => linhas.filter(filtro).reduce((acc, l) => ({
      rendimentoBruto: acc.rendimentoBruto + (Number(l.rendimentoBruto) || 0),
      impostoEstrangeiro: acc.impostoEstrangeiro + (Number(l.impostoPagoEstrangeiroPaisFonte) || 0) + (Number(l.impostoPagoEstrangeiroImpostoRetido) || 0)
    }), { rendimentoBruto: 0, impostoEstrangeiro: 0 });

    const total = somaLinhas(() => true);
    const naoIsentavel = somaLinhas(naoIsentavelRNH);
    const retencoes = linhas.reduce((acc, l) => acc + (Number(l.retencaoFonte) || 0), 0);
    const optaEnglobamento = !!q8.optaEnglobamento;
    const taxa = parametros.taxaEspecialCategoriaE ?? 0.28;

    return {
      rendimentoBruto: total.rendimentoBruto,
      impostoEstrangeiro: total.impostoEstrangeiro,
      rendimentoBrutoNaoIsentavelRNH: naoIsentavel.rendimentoBruto,
      impostoEstrangeiroNaoIsentavelRNH: naoIsentavel.impostoEstrangeiro,
      retencoes,
      optaEnglobamento,
      rendimentoEnglobado: optaEnglobamento ? total.rendimentoBruto : 0,
      coletaEspecial: optaEnglobamento ? 0 : total.rendimentoBruto * taxa,
      taxaEspecial: taxa
    };
  }

  // Quadro 9 (mais-valias e outros incrementos, Categoria G): imóveis (9.1A) e outros
  // incrementos de englobamento obrigatório (9.1B) somam-se sempre ao rendimento global, sem
  // redução (sem equivalente à correção monetária/reinvestimento do Quadro 4 nacional — não
  // há dados de reinvestimento no Anexo J). Partes sociais (9.2A, com as mesmas exclusões do
  // Anexo G — micro/pequenas empresas via 9.2A1, prazo de detenção) e outros incrementos
  // (9.2B) têm opção de englobamento (Quadro 9.2C) — por omissão, taxa especial de 28%.
  // Criptoativos (9.4A) têm a mesma isenção total a 365 dias do Anexo G (sem o equivalente ao
  // Quadro 18B — não há tabela separada para contraparte fora da UE/EEE) e opção de
  // englobamento própria (Quadro 9.4B).
  function processarAnexoJCategoriaG(anexoJ, parametros) {
    const j = anexoJ || {};
    const q9 = j.quadro09 || {};

    const q91a = q9.q91a || [];
    const saldoImoveis = q91a.reduce((acc, l) => {
      const ganho = (Number(l.valorRealizacao) || 0) - (Number(l.valorAquisicao) || 0) - (Number(l.despesasEncargos) || 0);
      return acc + (ganho > 0 ? ganho * 0.5 : ganho);
    }, 0);
    const impostoImoveis = q91a.reduce((acc, l) => acc + (Number(l.impostoPagoNoEstrangeiro) || 0), 0);

    const q91b = q9.q91b || [];
    const saldoOutrosObrigatorio = q91b.reduce((acc, l) => acc + (Number(l.rendimentoBruto) || 0), 0);
    const impostoOutrosObrigatorio = q91b.reduce((acc, l) => acc + (Number(l.impostoPagoEstrangeiro) || 0), 0);

    const rendimentoEnglobadoObrigatorio = Math.max(0, saldoImoveis) + saldoOutrosObrigatorio;
    const impostoEstrangeiroObrigatorio = impostoImoveis + impostoOutrosObrigatorio;

    const cfg = parametros.exclusaoPartesSociaisCategoriaG || {};
    const prazoDetencao = cfg.prazoDetencao || [];
    const percentagemPorPrazo = anos => {
      const faixa = prazoDetencao.find(f => anos >= f.anos);
      return faixa ? faixa.percentagem : 0;
    };
    const camposMicroPequenas = new Set((q9.q92a1 || []).map(i => String(i.campoQ92A)).filter(Boolean));

    const q92a = q9.q92a || [];
    const comCampo92a = q92a.map((l, idx) => ({ ...l, campo: String(9201 + idx) }));
    const saldoPartesSociais = comCampo92a.reduce((acc, l) => {
      const valorRealizacao = Number(l.valorRealizacao) || 0;
      const valorAquisicao = Number(l.valorAquisicao) || 0;
      const despesasEncargos = Number(l.despesasEncargos) || 0;
      const ganho = valorRealizacao - valorAquisicao - despesasEncargos;
      let percentagemExclusao = 0;
      if (ganho > 0) {
        if (camposMicroPequenas.has(l.campo)) {
          percentagemExclusao = cfg.microPequenasEmpresas ?? 0;
        } else if (l.respeitaValoresMobiliarios) {
          const anos = anosEntreDatas(l.anoAquisicao, l.mesAquisicao, l.diaAquisicao, l.anoRealizacao, l.mesRealizacao, l.diaRealizacao);
          percentagemExclusao = percentagemPorPrazo(anos);
        }
      }
      return acc + (ganho > 0 ? ganho * (1 - percentagemExclusao) : ganho);
    }, 0);
    const impostoPartesSociais = q92a.reduce((acc, l) => acc + (Number(l.impostoPagoNoEstrangeiro) || 0), 0);

    const q92b = q9.q92b || [];
    const saldoOutrosOpcao = q92b.reduce((acc, l) => acc + (Number(l.rendimentoLiquido) || 0), 0);
    const impostoOutrosOpcao = q92b.reduce((acc, l) => acc + (Number(l.impostoPagoEstrangeiro) || 0), 0);

    const optaEnglobamentoMobiliaria = !!q9.optaEnglobamento92;
    const rendimentoMobiliariaPositivo = Math.max(0, saldoPartesSociais) + Math.max(0, saldoOutrosOpcao);
    const impostoMobiliaria = impostoPartesSociais + impostoOutrosOpcao;

    const prazoDias = parametros.prazoIsencaoCriptoativosDias ?? 365;
    const q94a = q9.q94a || [];
    const saldoCripto = q94a.reduce((acc, l) => {
      const dias = diasEntreDatas(l.anoAquisicao, l.mesAquisicao, l.diaAquisicao, l.anoRealizacao, l.mesRealizacao, l.diaRealizacao);
      if (dias >= prazoDias) return acc;
      const ganho = (Number(l.valorRealizacao) || 0) - (Number(l.valorAquisicao) || 0) - (Number(l.despesasEncargos) || 0);
      return acc + ganho;
    }, 0);
    const impostoCripto = q94a.reduce((acc, l) => acc + (Number(l.impostoPagoNoEstrangeiro) || 0), 0);
    const optaEnglobamentoCripto = !!q9.optaEnglobamento94;

    const taxa = parametros.taxaEspecialCategoriaE ?? 0.28;
    const rendimentoEnglobadoOpcional =
      (optaEnglobamentoMobiliaria ? rendimentoMobiliariaPositivo : 0) +
      (optaEnglobamentoCripto ? Math.max(0, saldoCripto) : 0);
    const coletaEspecialOpcional =
      (optaEnglobamentoMobiliaria ? 0 : rendimentoMobiliariaPositivo * taxa) +
      (optaEnglobamentoCripto ? 0 : Math.max(0, saldoCripto) * taxa);

    return {
      rendimentoEnglobado: rendimentoEnglobadoObrigatorio + rendimentoEnglobadoOpcional,
      coletaEspecial: coletaEspecialOpcional,
      taxaEspecial: taxa,
      // Para o crédito de imposto por dupla tributação: a parte sempre englobada (imóveis +
      // outros obrigatórios) e a parte mobiliária/cripto, separadas por estarem sujeitas a
      // tratamentos diferentes (uma sempre englobada, a outra por opção).
      obrigatorio: { rendimentoLiquido: rendimentoEnglobadoObrigatorio, impostoEstrangeiro: impostoEstrangeiroObrigatorio, englobado: true },
      opcional: {
        rendimentoLiquido: rendimentoMobiliariaPositivo,
        impostoEstrangeiro: impostoMobiliaria,
        englobado: optaEnglobamentoMobiliaria,
        taxaEspecial: taxa
      },
      cripto: {
        rendimentoLiquido: Math.max(0, saldoCripto),
        impostoEstrangeiro: impostoCripto,
        englobado: optaEnglobamentoCripto,
        taxaEspecial: taxa
      }
    };
  }

  // Art.º 81.º do CIRS: crédito de imposto por dupla tributação jurídica internacional — o
  // menor entre o imposto pago no estrangeiro e a fração da coleta portuguesa correspondente
  // a esse rendimento (coleta especial à taxa própria, se tributado autonomamente; fração
  // proporcional da coleta geral, se englobado). `entradas`: [{ label, rendimentoLiquido,
  // impostoEstrangeiro, englobado, taxaEspecial }]. Simplificação: agregado por categoria,
  // sem o limite adicional por convenção (art.º 81.º, n.º 2) nem a distinção isenção/crédito
  // por convenção aplicável (n.ºs 9/10) — ver nota nos parâmetros.
  function calcularCreditoImpostoEstrangeiro(entradas, coletaBruta, rendimentoColetavel) {
    const detalhe = (entradas || [])
      .filter(e => e.rendimentoLiquido > 0.005 && e.impostoEstrangeiro > 0.005)
      .map(e => {
        const impostoPT = e.englobado
          ? (rendimentoColetavel > 0 ? coletaBruta * (e.rendimentoLiquido / rendimentoColetavel) : 0)
          : e.rendimentoLiquido * (e.taxaEspecial || 0);
        const credito = Math.min(e.impostoEstrangeiro, impostoPT);
        return { label: e.label, rendimentoLiquido: e.rendimentoLiquido, impostoEstrangeiro: e.impostoEstrangeiro, impostoPT, credito };
      });
    const totalCredito = detalhe.reduce((acc, d) => acc + d.credito, 0);
    return { detalhe, totalCredito };
  }

  // Isenção com progressividade (arts. 22.º, n.ºs 4/7, 81.º, n.ºs 4/7/9, e 12.º-B, n.º 4, do
  // CIRS): o rendimento isento não é tributado, mas conta para determinar a taxa aplicada ao
  // restante rendimento coletável. Aproximação simplificada pela taxa média, técnica habitual
  // da OCDE ("exemption with progression") — não a fórmula mais intrincada do art.º 22.º,
  // n.º 7 (quociente da divisão por 2, taxa média e taxa normal), por risco de má
  // implementação face à sua complexidade. Quando `rendimentoIsento` é 0, reduz-se
  // exatamente ao cálculo normal (taxa média = taxa dos escalões sobre o quociente).
  function calcularIsencaoComProgressividade(rendimentoColetavel, rendimentoIsento, divisor, escaloes) {
    const total = rendimentoColetavel + rendimentoIsento;
    if (total <= 0) return { taxaMedia: 0, coletaBruta: 0 };
    const quociente = total / divisor;
    const coletaPorQuociente = aplicarEscaloes(quociente, escaloes);
    const coletaTotalQuociente = coletaPorQuociente * divisor;
    const taxaMedia = coletaTotalQuociente / total;
    return { taxaMedia, coletaBruta: taxaMedia * rendimentoColetavel };
  }

  // Quociente familiar (art.º 69.º e art.º 68.º, n.º 4, do CIRS): o divisor usado nos
  // escalões não é só 1 ou 2 — soma-se um fator por cada dependente/ascendente do agregado
  // (0,3 em tributação conjunta ou sujeito passivo não casado/unido de facto; 0,15 quando
  // casados/unidos de facto optam pela tributação separada), com um limite à redução de
  // coleta daí resultante (art.º 69.º, n.º 5 — ver nota em `quocienteFamiliar` nos
  // parâmetros). Calcula-se a coleta com e sem essa parcela do divisor (mantendo a eventual
  // isenção com progressividade do Anexo L em ambas, pela mesma `rendimentoIsento`), e
  // capa-se a diferença entre as duas ao limite aplicável.
  function calcularQuocienteFamiliar(rendimentoColetavel, rendimentoIsento, agregado, numDependentes, parametros) {
    const cfg = parametros.quocienteFamiliar;
    const divisorBase = agregado.tributacaoConjunta
      ? parametros.quocienteConjugal.divisorCasadosConjunta
      : parametros.quocienteConjugal.divisorOutros;
    const fator = agregado.tributacaoConjunta
      ? cfg.fatorConjunta
      : (agregado.nifB ? cfg.fatorSeparadaCasado : cfg.fatorSeparadaSemConjuge);
    const divisorTotal = divisorBase + fator * numDependentes;

    const semDependentes = calcularIsencaoComProgressividade(rendimentoColetavel, rendimentoIsento, divisorBase, parametros.escaloesIRS);
    if (numDependentes <= 0) {
      return { divisorBase, divisorTotal: divisorBase, reducaoBruta: 0, limite: 0, reducaoLimitada: 0,
        coletaBrutaSemLimite: semDependentes.coletaBruta, coletaBruta: semDependentes.coletaBruta, taxaMedia: semDependentes.taxaMedia };
    }
    const comDependentes = calcularIsencaoComProgressividade(rendimentoColetavel, rendimentoIsento, divisorTotal, parametros.escaloesIRS);

    const reducaoBruta = Math.max(0, semDependentes.coletaBruta - comDependentes.coletaBruta);
    const limites = agregado.tributacaoConjunta ? cfg.limiteReducaoConjunta : cfg.limiteReducaoSeparada;
    const limite = limites[Math.min(numDependentes, limites.length) - 1];
    const reducaoLimitada = Math.min(reducaoBruta, limite);

    return { divisorBase, divisorTotal, reducaoBruta, limite, reducaoLimitada,
      coletaBrutaSemLimite: comDependentes.coletaBruta,
      coletaBruta: semDependentes.coletaBruta - reducaoLimitada, taxaMedia: comDependentes.taxaMedia };
  }

  // Art.º 70.º do CIRS — Mínimo de existência: abate ao rendimento coletável, por titular,
  // quando os rendimentos brutos desse titular forem predominantemente de trabalho
  // dependente, de atividades da tabela do art.º 151.º (exceto código 15) ou de pensões.
  // **Simplificação importante**: só se calcula quando o agregado não tiver nenhum
  // rendimento de Categoria E/F/G/H (nacional) — estas categorias não têm titular próprio
  // nesta aplicação (`categoriaE`/`categoriaG*`/`categoriaH` são calculadas ao nível do
  // agregado, não por sujeito passivo), pelo que não é possível apurar com confiança a
  // "predominância" exigida pela norma quando existem; nesses casos o abatimento fica a
  // zero (nunca concede um abatimento indevido, só pode deixar de conceder um devido). Caso
  // contrário, usa-se a soma bruta de Categoria A/H (nacional + Anexo J) e B (regime
  // simplificado, nacional + Anexo J) de cada titular como "rendimentos brutos" do n.º 5,
  // al. a). **A fórmula do n.º 2/3 tem parênteses que se perderam na consolidação em texto
  // simples do artigo** (originalmente uma fração/tabela) — a leitura adotada abaixo (em
  // particular o cálculo de "L") é a que faz "L" ficar acima do valor de referência, como a
  // estrutura da norma exige, mas não está confirmada contra a fórmula simplificada que a
  // própria AT publica todos os anos (n.º 6) — a confirmar antes de uso real sempre que este
  // abatimento for diferente de zero.
  function calcularAbatimentoMinimoExistencia(agregado, temOutrasCategorias, brutosPorTitular, deducoesEspecificasPorTitular, parametros) {
    if (temOutrasCategorias) return { aplicavel: false, porTitular: {}, total: 0 };

    const IAS = parametros.IAS;
    const cfgGeraisFamiliares = parametros.deducoesArt78.geraisFamiliares;
    const taxa1Escalao = parametros.escaloesIRS[0].taxa;
    const limite1Escalao = parametros.escaloesIRS[0].ate;
    const valorReferencia = Math.max(12180, 1.5 * 14 * IAS);
    const limiteDespesasGerais = cfgGeraisFamiliares.limite;
    const L = valorReferencia - (limiteDespesasGerais / (taxa1Escalao * 3.60)) + (limite1Escalao / 3.60);

    const titulares = Object.keys(brutosPorTitular).filter(t => brutosPorTitular[t] > 0);
    const somaRendimentosBrutos = titulares.reduce((acc, t) => acc + brutosPorTitular[t], 0);
    const numSP = (agregado.tributacaoConjunta ? 2 : 1);

    // N.º 4: não se aplica a nenhum titular se a soma ultrapassar 2,2×14×IAS por sujeito
    // passivo (não modela a al. b), sobre rendimentos a taxas liberatórias, sem dado próprio).
    if (somaRendimentosBrutos > 2.2 * 14 * IAS * numSP) return { aplicavel: false, porTitular: {}, total: 0 };

    const porTitular = {};
    let total = 0;
    titulares.forEach(t => {
      const rendimentosBrutos = brutosPorTitular[t];
      const deducaoEspecifica = deducoesEspecificasPorTitular[t] || 0;
      let abatimento;
      if (rendimentosBrutos <= valorReferencia) {
        abatimento = valorReferencia - (deducaoEspecifica + limiteDespesasGerais / taxa1Escalao);
      } else if (rendimentosBrutos <= L) {
        abatimento = (valorReferencia - 2.60 * (rendimentosBrutos - valorReferencia)) - (deducaoEspecifica + limiteDespesasGerais / taxa1Escalao);
      } else {
        abatimento = (L - limite1Escalao - 1.35 * (rendimentosBrutos - L)) - deducaoEspecifica;
      }
      abatimento = Math.min(Math.max(0, abatimento), Math.max(0, rendimentosBrutos - deducaoEspecifica));
      porTitular[t] = abatimento;
      total += abatimento;
    });
    return { aplicavel: true, porTitular, total };
  }

  // Art.º 68.º-A do CIRS — taxa adicional de solidariedade: incide sobre o rendimento
  // coletável que exceda €80.000 (2,5%) e, acima de €250.000, mais 5% sobre esse excedente.
  // Em tributação conjunta (n.º 3), aplica-se a metade do rendimento coletável e duplica-se
  // o resultado — não ao quociente familiar completo (por dependentes), só à divisão por 2.
  function calcularTaxaAdicionalSolidariedade(rendimentoColetavel, tributacaoConjunta, parametros) {
    const cfg = parametros.taxaAdicionalSolidariedade;
    const divisor = tributacaoConjunta ? 2 : 1;
    const base = rendimentoColetavel / divisor;
    const fatiaIntermedia = Math.min(Math.max(0, base - cfg.limiar), cfg.limiarSuperior - cfg.limiar);
    const fatiaSuperior = Math.max(0, base - cfg.limiarSuperior);
    const taxa = (fatiaIntermedia * cfg.taxaIntermedia + fatiaSuperior * cfg.taxaSuperior) * divisor;
    return { fatiaIntermedia: fatiaIntermedia * divisor, fatiaSuperior: fatiaSuperior * divisor, taxa };
  }

  // Anexo L — IFICI (art.º 58.º-A do EBF): taxa especial de 20% sobre o rendimento líquido das
  // Categorias A e B auferido no âmbito da atividade qualificada, com opção pelo englobamento
  // (Quadro 7). Os Quadros 4A/4B do Anexo L são um cruzamento informativo — os montantes já
  // estão incluídos, em bruto, nos Anexos A/B; aproxima-se o rendimento líquido qualificado
  // pela mesma proporção líquido/bruto do titular (Categoria A) ou da atividade do MESMO
  // titular (Categoria B — `categoriaBDoTitular` é já o resultado de `calcularRendimentoCategoriaB`
  // para o Anexo B deste titular especificamente, não um valor combinado de ambos) a que
  // pertencem, já que a dedução específica/coeficiente do regime simplificado não são
  // discrimináveis por atividade dentro da mesma categoria. Sem efeito quando o regime não é
  // "IFICI".
  function processarAnexoLIFICINacional(anexoL, categoriaA, categoriaBDoTitular, parametros, titular) {
    const taxa = parametros.taxaIFICICategoriaAB ?? 0.20;
    const vazio = { brutoA: 0, liquidoA: 0, brutoB: 0, liquidoB: 0, optaEnglobamentoA: false, optaEnglobamentoB: false,
      rendimentoExcluidoDoEnglobamento: 0, coletaEspecial: 0, taxaEspecial: taxa };
    const l = anexoL || {};
    if (l.regime !== "IFICI" || !l.quadro04) return vazio;

    const brutoA = (l.quadro04.linhasA || []).reduce((acc, x) => acc + (Number(x.rendimento) || 0), 0);
    const brutoB = (l.quadro04.linhasB || []).reduce((acc, x) => acc + (Number(x.rendimento) || 0), 0);

    const titularA = categoriaA.porTitular[titular] || { bruto: 0, liquido: 0 };
    const fatorA = titularA.bruto > 0 ? titularA.liquido / titularA.bruto : 0;
    const liquidoA = brutoA * fatorA;

    const catB = categoriaBDoTitular || { rendimentoBruto: 0, rendimentoTributavel: 0 };
    const fatorB = catB.rendimentoBruto > 0 ? catB.rendimentoTributavel / catB.rendimentoBruto : 0;
    const liquidoB = brutoB * fatorB;

    const q7 = l.quadro07 || {};
    const optaEnglobamentoA = q7.opcaoCatA === 2;
    const optaEnglobamentoB = q7.opcaoCatB === 4;

    return {
      brutoA, liquidoA, brutoB, liquidoB, optaEnglobamentoA, optaEnglobamentoB,
      rendimentoExcluidoDoEnglobamento: (optaEnglobamentoA ? 0 : liquidoA) + (optaEnglobamentoB ? 0 : liquidoB),
      coletaEspecial: (optaEnglobamentoA ? 0 : liquidoA * taxa) + (optaEnglobamentoB ? 0 : liquidoB * taxa),
      taxaEspecial: taxa
    };
  }

  // Anexo L — RNH, regime transitório (art.º 72.º, n.º 10, CIRS, na redação em vigor até
  // 2019-10-01): taxa especial de 20% sobre o rendimento líquido das Categorias A e B
  // auferido em atividades de elevado valor acrescentado, com opção pelo englobamento
  // (Quadro 6A, campos 01-04). Preservado pelo art.º 329.º, n.º 2, da Lei n.º 2/2020 apenas
  // para sujeitos passivos já inscritos como RNH à data da sua entrada em vigor (2020-03-31)
  // e que não tenham optado pelo novo regime (Quadro 6B, campo 09) — formalmente também
  // dependente de o sujeito passivo se ter tornado residente até essa data (campo 07), mas
  // num exemplo real a opção pela tributação autónoma do Quadro 6A estava preenchida (e a
  // taxa efetivamente aplicada pela AT) mesmo sem os campos 07/09 presentes no XML
  // exportado; à semelhança da isenção do estrangeiro em `calcularIsencaoAnexoLEstrangeiro`,
  // trata-se a escolha do Quadro 6A como prova suficiente de elegibilidade (o Portal das
  // Finanças não a disponibiliza a quem já esteja sujeito ao regime novo), só desconsiderando
  // quando o campo 09 estiver explicitamente assinalado. Mesma estrutura de cálculo que
  // `processarAnexoLIFICINacional` (Quadro 4, em vez do Quadro 7 do IFICI, para a opção
  // autónoma/englobamento).
  function processarAnexoLRNHNacional(anexoL, categoriaA, categoriaBDoTitular, parametros, titular) {
    const taxa = parametros.taxaRNHCategoriaAB ?? 0.20;
    const vazio = { brutoA: 0, liquidoA: 0, brutoB: 0, liquidoB: 0, optaEnglobamentoA: false, optaEnglobamentoB: false,
      rendimentoExcluidoDoEnglobamento: 0, coletaEspecial: 0, taxaEspecial: taxa };
    const l = anexoL || {};
    const q06 = l.quadro06 || {};
    if (l.regime !== "RNH" || q06.optaNovoRegime === true || !l.quadro04) return vazio;

    const brutoA = (l.quadro04.linhasA || []).reduce((acc, x) => acc + (Number(x.rendimento) || 0), 0);
    const brutoB = (l.quadro04.linhasB || []).reduce((acc, x) => acc + (Number(x.rendimento) || 0), 0);

    const titularA = categoriaA.porTitular[titular] || { bruto: 0, liquido: 0 };
    const fatorA = titularA.bruto > 0 ? titularA.liquido / titularA.bruto : 0;
    const liquidoA = brutoA * fatorA;

    const catB = categoriaBDoTitular || { rendimentoBruto: 0, rendimentoTributavel: 0 };
    const fatorB = catB.rendimentoBruto > 0 ? catB.rendimentoTributavel / catB.rendimentoBruto : 0;
    const liquidoB = brutoB * fatorB;

    const optaEnglobamentoA = q06.opcaoCatA === 2;
    const optaEnglobamentoB = q06.opcaoCatB === 4;

    return {
      brutoA, liquidoA, brutoB, liquidoB, optaEnglobamentoA, optaEnglobamentoB,
      rendimentoExcluidoDoEnglobamento: (optaEnglobamentoA ? 0 : liquidoA) + (optaEnglobamentoB ? 0 : liquidoB),
      coletaEspecial: (optaEnglobamentoA ? 0 : liquidoA * taxa) + (optaEnglobamentoB ? 0 : liquidoB * taxa),
      taxaEspecial: taxa
    };
  }

  // Anexo L — isenção dos rendimentos do estrangeiro (Anexo J) por titular: RNH, regime
  // transitório (art.º 81.º, n.ºs 4/5/6, na redação em vigor até 2019-10-01, preservada pelo
  // art.º 329.º, n.º 2, da Lei n.º 2/2020 para quem já estivesse inscrito como RNH à data —
  // aplicado de forma simplificada e incondicional, confiando na elegibilidade declarada pelo
  // utilizador, sem verificar as condições de tributação no outro Estado por convenção, à
  // semelhança do que já se fazia para a Categoria A/H e B). **Correção**: esta isenção
  // cobre TAMBÉM as Categorias E, F e G do estrangeiro (n.º 5 do art.º 81.º, redação então em
  // vigor — "...bem como das categorias E, F e G, aplica-se o método da isenção..."), não só
  // a A/B/H como se assumia antes (erradamente, por o Anexo L não ter um quadro de
  // cruzamento próprio para E/F/G equivalente ao Quadro 5A/5B — a ausência desse quadro não
  // significa que a lei não preveja a isenção, só que a AT não disponibiliza campo para a
  // "declarar" there; trata-se, tal como a A/B, a simples existência do regime "RNH" como
  // prova suficiente). Confirmado com um exemplo real: sem esta correção, um rendimento de
  // Categoria E do estrangeiro de um titular RNH era tributado à taxa autónoma de 28% em vez
  // de isento com progressividade, inflacionando artificialmente o imposto apurado.
  // IFICI (art.º 81.º, n.º 4, redação atual) cobre todas as Categorias A/B/E/F/G do
  // estrangeiro, sem exigir ligação à atividade qualificada no texto da norma — como o Anexo
  // L também não tem tabela de cruzamento própria para o rendimento do estrangeiro do IFICI,
  // trata-se todo o Anexo J do titular correspondente como isento. Cada titular tem o seu
  // próprio Anexo L (quando aplicável), pelo que o emparelhamento com o respetivo Anexo J é
  // feito pelo chamador (um par por titular) — já não é preciso verificar a correspondência
  // de titulares aqui.
  function calcularIsencaoAnexoLEstrangeiro(anexoL, anexoJCategoriaE, anexoJCategoriaF, anexoJCategoriaG) {
    const l = anexoL || {};
    const isentoRegime = l.regime === "RNH" || l.regime === "IFICI";
    // **Correção**: a isenção da Categoria E/F/G (ver nota acima) não é obrigatória — o
    // art.º 81.º, n.º 8 (redação então em vigor), deixa o titular optar pelo método do
    // crédito de imposto em vez da isenção, desde que, nesse caso, englobe o rendimento
    // (Quadro 7B do Anexo J para a Categoria F, Quadro 8B para a Categoria E, Quadro 9.2C/
    // 9.4B para a Categoria G — já lidos em `processarAnexoJCategoriaE/F/G`, que já tributam
    // corretamente cada categoria consoante essa opção quando o regime não é RNH/IFICI). A
    // isenção automática só se aplica, portanto, quando o titular NÃO tiver optado pelo
    // englobamento dessa categoria — confirmado com um exemplo real em que um titular RNH
    // optou explicitamente pelo englobamento de um ganho com criptoativos (Quadro 9.4B) em
    // vez de usufruir da isenção: tratá-lo como isento só por o regime ser RNH (o que esta
    // aplicação fazia antes desta correção) inflacionava o Rendimento Global ao incluir um
    // ganho que, na realidade, já tinha sido corretamente excluído da isenção pelo próprio
    // titular. A Categoria G tem vários sub-grupos, cada um com a sua própria opção (os de
    // englobamento obrigatório — imóveis/outros incrementos obrigatórios, Quadro 9.1 — nunca
    // têm opção, estão sempre englobados); considera-se que há opção pelo englobamento desta
    // categoria, para efeitos de desligar a isenção automática, sempre que haja rendimento de
    // qualquer sub-grupo que esteja, de facto, englobado.
    const optouEnglobamentoE = !!(anexoJCategoriaE && anexoJCategoriaE.optaEnglobamento);
    const optouEnglobamentoF = !!(anexoJCategoriaF && anexoJCategoriaF.optaEnglobamento);
    const g = anexoJCategoriaG || {};
    const optouEnglobamentoG = (g.obrigatorio && g.obrigatorio.rendimentoLiquido > 0.005) ||
      !!(g.opcional && g.opcional.englobado && g.opcional.rendimentoLiquido > 0.005) ||
      !!(g.cripto && g.cripto.englobado && g.cripto.rendimentoLiquido > 0.005);

    const isentoAH = isentoRegime;
    const isentoB = isentoRegime;
    const isentoE = isentoRegime && !optouEnglobamentoE;
    const isentoF = isentoRegime && !optouEnglobamentoF;
    const isentoG = isentoRegime && !optouEnglobamentoG;
    // No RNH (regime transitório), a isenção das Categorias E/F/G está excluída do
    // englobamento obrigatório para determinação da taxa pelo próprio art.º 81.º, n.º 7, na
    // redação então em vigor ("...com exceção dos previstos nas alíneas c) a e) do n.º 1 e no
    // n.º 6 do artigo 72.º" — rendimentos de capitais, mais-valias e prediais, exatamente as
    // Categorias E/F/G): isenção limpa, sem qualquer efeito na taxa aplicada ao resto do
    // rendimento (ao contrário da A/B/H, que não têm essa exceção e continuam isentas COM
    // progressividade). O IFICI (art.º 81.º, n.º 4, redação atual) não tem esta exceção — a
    // isenção da Cat. E/F/G do IFICI entra sempre na taxa (isenção com progressividade), tal
    // como a A/B/H nos dois regimes.
    const semProgressividadeEFG = l.regime === "RNH";
    return { isentoAH, isentoB, isentoF, isentoE, isentoG, semProgressividadeEFG };
  }

  // Art.º 78.º-A do CIRS — ver nota em `deducaoDependentes` nos parâmetros. Ordena-se por
  // idade (do mais velho para o mais novo, desconhecida tratada como "mais velho" para não
  // sobrestimar a majoração): o primeiro dependente nessa ordem só pode ter a majoração por
  // idade até 3 anos (n.º 2); a partir do segundo, usa-se a maior entre essa e a majoração
  // por idade até 6 anos (n.º 3) — nunca as duas somadas (n.º 4).
  function deducaoPorDependentes(dependentes, parametros) {
    const cfg = parametros.deducaoDependentes;
    const ordenados = [...dependentes].sort((a, b) => {
      const idadeA = Number.isFinite(a.idadeEm31Dezembro) ? a.idadeEm31Dezembro : Infinity;
      const idadeB = Number.isFinite(b.idadeEm31Dezembro) ? b.idadeEm31Dezembro : Infinity;
      return idadeB - idadeA;
    });
    return ordenados.reduce((total, dep, idx) => {
      const residenciaAlternada = !!(dep.guardaConjunta && dep.residenciaAlternada);
      const idade = Number.isFinite(dep.idadeEm31Dezembro) ? dep.idadeEm31Dezembro : undefined;
      const base = residenciaAlternada ? cfg.baseResidenciaAlternada : cfg.base;

      let majoracao = 0;
      if (idx > 0 && idade !== undefined && idade <= 6) {
        majoracao = residenciaAlternada ? cfg.majoracaoSegundoEmDianteAte6AnosResidenciaAlternada : cfg.majoracaoSegundoEmDianteAte6Anos;
      } else if (idade !== undefined && idade <= 3) {
        majoracao = residenciaAlternada ? cfg.majoracaoAte3AnosResidenciaAlternada : cfg.majoracaoAte3Anos;
      }

      return total + base + majoracao;
    }, 0);
  }

  // Processa o Anexo J e o Anexo L de UM titular (A ou B — cada um tem, no máximo, um de
  // cada, à imagem do XML real da AT, que exporta um <AnexoJ>/<AnexoL> por sujeito passivo
  // quando ambos têm rendimentos do estrangeiro ou um regime especial próprio).
  function processarEstrangeiroTitular(anexoJ, anexoL, parametros, titular) {
    const anexoJCategoriaAH = processarAnexoJCategoriaAH(anexoJ, titular);
    const anexoJCategoriaB = processarAnexoJCategoriaB(anexoJ, parametros, titular);
    const anexoJCategoriaF = processarAnexoJCategoriaF(anexoJ, parametros);
    const anexoJCategoriaE = processarAnexoJCategoriaE(anexoJ, parametros);
    const anexoJCategoriaG = processarAnexoJCategoriaG(anexoJ, parametros);
    const isencaoAnexoL = calcularIsencaoAnexoLEstrangeiro(anexoL, anexoJCategoriaE, anexoJCategoriaF, anexoJCategoriaG);
    return { titular, anexoL, anexoJCategoriaAH, anexoJCategoriaB, anexoJCategoriaF, anexoJCategoriaE, anexoJCategoriaG, isencaoAnexoL };
  }

  // Combina os resultados do IFICI/RNH nacional de cada titular (ver
  // `processarAnexoLIFICINacional`/`processarAnexoLRNHNacional`) num único objeto com a
  // mesma forma, somando os valores aditivos — usado por `renderizarDemonstracaoLiquidacao`
  // e por `letter.js`, que ainda não distinguem titulares nesta secção.
  function combinarRegimeNacionalPorTitular(lista) {
    return (lista || []).reduce((acc, r) => ({
      brutoA: acc.brutoA + r.brutoA, liquidoA: acc.liquidoA + r.liquidoA,
      brutoB: acc.brutoB + r.brutoB, liquidoB: acc.liquidoB + r.liquidoB,
      optaEnglobamentoA: acc.optaEnglobamentoA || r.optaEnglobamentoA,
      optaEnglobamentoB: acc.optaEnglobamentoB || r.optaEnglobamentoB,
      rendimentoExcluidoDoEnglobamento: acc.rendimentoExcluidoDoEnglobamento + r.rendimentoExcluidoDoEnglobamento,
      coletaEspecial: acc.coletaEspecial + r.coletaEspecial,
      taxaEspecial: r.taxaEspecial
    }), { brutoA: 0, liquidoA: 0, brutoB: 0, liquidoB: 0, optaEnglobamentoA: false, optaEnglobamentoB: false,
      rendimentoExcluidoDoEnglobamento: 0, coletaEspecial: 0, taxaEspecial: 0.20 });
  }

  function calcularEstimativa({ agregado, anexoA, anexoB, anexoBPorTitular, anexoE, anexoG, anexoH, anexoJPorTitular, anexoLPorTitular, despesasEFatura, despesasAtividadeCategoriaB, parametros }) {
    const somaA = somaRendimentosCategoriaA(anexoA.linhas);

    const deducoesArt78 = calcularDeducoesArt78(despesasEFatura, agregado, parametros);

    // Cada titular pode ter o seu próprio Anexo B (um casal em que ambos têm atividade
    // empresarial/profissional própria — confirmado com um exemplo real em que ambos tinham
    // o seu próprio <AnexoB>). `anexoBPorTitular` é a forma multi-titular (um por sujeito
    // passivo); quando ausente, cai-se para a forma singular antiga (`anexoB`, sempre
    // tratada como titular A), para compatibilidade com código e testes existentes.
    // `despesasAtividadeCategoriaB` ({A, B}, opcional) são as despesas afetas à própria
    // atividade de cada titular (coluna "Outras despesas" da "Verificação das despesas da
    // categoria B" da AT) — separadas das despesas gerais e familiares (`despesasEFatura`,
    // só para a dedução do art.º 78.º): servem apenas para o mínimo de despesas/acréscimo ao
    // rendimento da Categoria B (art.º 31.º, n.º 13) de cada titular. Sem este valor para um
    // titular, assume-se 0, o que pode sobrestimar ligeiramente o seu acréscimo ao
    // rendimento por falta de despesas comprovadas; nunca subestima o imposto apurado.
    const anexosB = anexoBPorTitular || { A: anexoB };
    const despesasAtividadePorTitular = despesasAtividadeCategoriaB || {};
    const categoriaBPreJovemPorTitular = {};
    ["A", "B"].forEach(t => {
      if (!anexosB[t]) return;
      const despesasDoTitular = Number(despesasAtividadePorTitular[t]) || 0;
      categoriaBPreJovemPorTitular[t] = calcularRendimentoCategoriaB(anexosB[t], despesasDoTitular, anexoA.regimesEspeciais, parametros, t);
    });

    const anexosJ = anexoJPorTitular || {};
    const anexosL = anexoLPorTitular || {};
    const titulares = ["A", "B"].filter(t => anexosJ[t] || anexosL[t]);
    const multiTitular = titulares.length > 1;
    // Processa cada titular com Anexo J/L próprio; quando nenhum tiver dados, mantém o
    // comportamento anterior através de um único titular "A" vazio.
    const porTitularEstrangeiro = (titulares.length ? titulares : ["A"])
      .map(t => processarEstrangeiroTitular(anexosJ[t], anexosL[t], parametros, t));
    const somarTitulares = fn => porTitularEstrangeiro.reduce((acc, info) => acc + (fn(info) || 0), 0);

    // Anexo L — isenção dos rendimentos do estrangeiro (RNH/IFICI, ver
    // `calcularIsencaoAnexoLEstrangeiro`): quando aplicável à Categoria A/H, o rendimento do
    // Anexo J não entra na Categoria A nacional desse titular (não é passado a
    // `processarCategoriaA`).
    const irsJovemAnexoBPorTitular = {
      A: categoriaBPreJovemPorTitular.A ? categoriaBPreJovemPorTitular.A.tributavelPreJovem : 0,
      B: categoriaBPreJovemPorTitular.B ? categoriaBPreJovemPorTitular.B.tributavelPreJovem : 0
    };
    const categoriaA = processarCategoriaA(anexoA.linhas, anexoA.regimesEspeciais, parametros,
      irsJovemAnexoBPorTitular,
      porTitularEstrangeiro.filter(info => !info.isencaoAnexoL.isentoAH).map(info => info.anexoJCategoriaAH));

    // Resultado da Categoria B, já com a isenção do IRS Jovem (dependente do limite
    // combinado com a Categoria A do MESMO titular, por isso só se aplica depois de
    // `processarCategoriaA`), por titular — e combinado (somado) num único objeto para quem
    // ainda lê um só "categoriaB" sem distinguir titulares (painel interno, carta ao
    // cliente, Rendimento Global). O imposto apurado já está sempre correto, por ser
    // calculado por titular antes desta combinação.
    const categoriaBPorTitular = {};
    ["A", "B"].forEach(t => {
      const pre = categoriaBPreJovemPorTitular[t];
      if (!pre) return;
      const isencaoIrsJovem = (categoriaA.porTitular[t] || {}).isencaoIrsJovemExterna || 0;
      categoriaBPorTitular[t] = {
        ...pre,
        isencaoIrsJovem,
        rendimentoTributavel: Math.max(0, pre.tributavelPreJovem - isencaoIrsJovem)
      };
    });
    const titularesCategoriaB = ["A", "B"].filter(t => categoriaBPorTitular[t]);
    const somarCategoriaB = campo => titularesCategoriaB.reduce((acc, t) => acc + (categoriaBPorTitular[t][campo] || 0), 0);
    const categoriaB = {
      rendimentoBruto: somarCategoriaB("rendimentoBruto"),
      rendimentoTributavelBase: somarCategoriaB("rendimentoTributavelBase"),
      acrescimoAoRendimento: somarCategoriaB("acrescimoAoRendimento"),
      despesasCalculadas: somarCategoriaB("despesasCalculadas"),
      valorMinimoDespesas: somarCategoriaB("valorMinimoDespesas"),
      deducaoContribuicoes: somarCategoriaB("deducaoContribuicoes"),
      exclusaoExResidente: somarCategoriaB("exclusaoExResidente"),
      exclusaoDeficiencia: somarCategoriaB("exclusaoDeficiencia"),
      isencaoIrsJovem: somarCategoriaB("isencaoIrsJovem"),
      rendimentoTributavel: somarCategoriaB("rendimentoTributavel"),
      retencoes: somarCategoriaB("retencoes"),
      pagamentosPorConta: somarCategoriaB("pagamentosPorConta")
    };
    const categoriaE = calcularRendimentoCategoriaE(anexoE, parametros);
    const categoriaG = calcularSaldoQuadro4AnexoG(anexoG && anexoG.quadro04, anexoG && anexoG.quadro05, parametros);
    const categoriaGQuadro07 = calcularSaldoQuadro07AnexoG(anexoG && anexoG.quadro07);
    const categoriaGMobiliaria = calcularMaisValiasMobiliariasAnexoG(anexoG, parametros);
    const exclusaoPropIntelectualH = calcularExclusaoPropriedadeIntelectualAnexoH(anexoH, parametros);
    porTitularEstrangeiro.forEach(info => {
      const categoriaBDesteTitular = categoriaBPorTitular[info.titular];
      info.ificiNacional = processarAnexoLIFICINacional(info.anexoL, categoriaA, categoriaBDesteTitular, parametros, info.titular);
      info.rnhNacional = processarAnexoLRNHNacional(info.anexoL, categoriaA, categoriaBDesteTitular, parametros, info.titular);
    });
    const ificiNacional = combinarRegimeNacionalPorTitular(porTitularEstrangeiro.map(i => i.ificiNacional));
    const rnhNacional = combinarRegimeNacionalPorTitular(porTitularEstrangeiro.map(i => i.rnhNacional));

    // Parcelas do Anexo J que entram no englobamento/coleta especial — 0 quando isentas
    // (RNH/IFICI, Anexo L) em vez de seguirem o percurso normal (crédito de imposto). Somadas
    // em todos os titulares (Categoria B/E/F/G não são discriminadas por titular na coleta,
    // ao contrário da Categoria A/H).
    const anexoJBEnglobavel = somarTitulares(info => info.isencaoAnexoL.isentoB ? 0 : info.anexoJCategoriaB.rendimentoTributavel);
    const anexoJFEnglobavel = somarTitulares(info => info.isencaoAnexoL.isentoF ? 0 : info.anexoJCategoriaF.rendimentoEnglobado);
    const anexoJEEnglobavel = somarTitulares(info => info.isencaoAnexoL.isentoE ? 0 : info.anexoJCategoriaE.rendimentoEnglobado);
    const anexoJGEnglobavel = somarTitulares(info => info.isencaoAnexoL.isentoG ? 0 : info.anexoJCategoriaG.rendimentoEnglobado);
    const anexoJFColetaEspecial = somarTitulares(info => info.isencaoAnexoL.isentoF ? 0 : info.anexoJCategoriaF.coletaEspecial);
    // Mesmo isenta pelo RNH, a parcela não isentável do código E22 (ver nota em
    // `processarAnexoJCategoriaE`) nunca sai do percurso normal — fica sempre sujeita à
    // tributação autónoma (ou, se o titular optou pelo englobamento, já segue esse caminho
    // acima, por `isentoE` ficar falso nesse caso).
    const anexoJEColetaEspecial = somarTitulares(info => info.isencaoAnexoL.isentoE
      ? info.anexoJCategoriaE.rendimentoBrutoNaoIsentavelRNH * info.anexoJCategoriaE.taxaEspecial
      : info.anexoJCategoriaE.coletaEspecial);
    const anexoJGColetaEspecial = somarTitulares(info => info.isencaoAnexoL.isentoG ? 0 : info.anexoJCategoriaG.coletaEspecial);

    // Rendimento Global (englobamento): soma dos rendimentos líquidos de cada categoria —
    // a de Categoria A já vem líquida das exclusões por código (ex-residentes, rendas
    // vitalícias, deficiência, IRS Jovem) e da dedução específica, apuradas por titular
    // (`processarCategoriaA`, já incluindo o trabalho dependente/pensões do Anexo J); a de
    // categoria B já vem líquida do coeficiente/acréscimo (mais o rendimento empresarial do
    // Anexo J, já com o seu próprio coeficiente aplicado). A Categoria E só entra aqui quando
    // se opta pelo englobamento (senão é tributada à parte, na coleta especial abaixo, tal
    // como a pensão de alimentos do código 405 do Anexo A) — o mesmo para a parcela de
    // capitais do estrangeiro (Anexo J, Quadro 8). A Categoria G (mais-valias dos Quadros 4 e
    // 7 do Anexo G) entra sempre por englobamento, já com a exclusão de 50% aplicada; a parte
    // "mobiliária" (Quadros 6/8/9/10/11B/13/14/18) só entra aqui quando se opta pelo
    // englobamento do Quadro 15 (senão é tributada à parte, na coleta especial abaixo, tal
    // como a Categoria E) — o Anexo J, Quadro 9, segue a mesma lógica por sub-quadro (imóveis
    // e outros obrigatórios sempre englobados; partes sociais/outros e criptoativos, por
    // opção). A Categoria F do estrangeiro (Anexo J, Quadro 7 — sem equivalente nacional
    // nesta aplicação) segue o mesmo padrão da Categoria E. A exclusão de propriedade
    // intelectual (Anexo H, Quadro 5, art.º 58.º EBF) reduz diretamente este total, por já
    // estar incluída, em bruto, noutra categoria da declaração.
    const rendimentoGlobal = Math.max(0, categoriaA.rendimentoLiquido + categoriaB.rendimentoTributavel + categoriaE.rendimentoEnglobado +
      categoriaG.rendimentoTributavel + categoriaGQuadro07.rendimentoTributavel + categoriaGMobiliaria.rendimentoEnglobado -
      exclusaoPropIntelectualH.exclusao - ificiNacional.rendimentoExcluidoDoEnglobamento - rnhNacional.rendimentoExcluidoDoEnglobamento +
      anexoJBEnglobavel + anexoJFEnglobavel + anexoJEEnglobavel + anexoJGEnglobavel);
    const rendimentoLiquido = rendimentoGlobal; // = Rendimento Coletável (dedução específica já aplicada por titular)

    const rendimentoColetavel = rendimentoLiquido;
    // Rendimentos isentos do estrangeiro (RNH/IFICI, Anexo L) que, não entrando na coleta,
    // ainda contam para a taxa aplicada ao resto do rendimento coletável (isenção com
    // progressividade — ver `calcularIsencaoComProgressividade`). Aproxima-se o rendimento
    // líquido da Categoria A/H isenta pela mesma proporção líquido/bruto do respetivo titular
    // (já sem essa parcela, por não ter sido passada a `processarCategoriaA`) — a mesma
    // proporção usada mais abaixo para o crédito de imposto quando não há isenção. A Categoria
    // E/F/G isenta do RNH (`semProgressividadeEFG`, ver `calcularIsencaoAnexoLEstrangeiro`)
    // fica de fora desta soma — isenção limpa, sem efeito na taxa.
    porTitularEstrangeiro.forEach(info => {
      const titularAH = categoriaA.porTitular[info.titular] || { bruto: 0, liquido: 0 };
      info.fatorLiquidoAH = titularAH.bruto > 0 ? titularAH.liquido / titularAH.bruto : 0;
    });
    const rendimentoIsentoAH = somarTitulares(info => info.isencaoAnexoL.isentoAH ? info.anexoJCategoriaAH.bruto * info.fatorLiquidoAH : 0);
    const rendimentoIsentoB = somarTitulares(info => info.isencaoAnexoL.isentoB ? info.anexoJCategoriaB.rendimentoTributavel : 0);
    const rendimentoIsentoF = somarTitulares(info => (info.isencaoAnexoL.isentoF && !info.isencaoAnexoL.semProgressividadeEFG) ? info.anexoJCategoriaF.rendimentoLiquido : 0);
    const rendimentoIsentoE = somarTitulares(info => (info.isencaoAnexoL.isentoE && !info.isencaoAnexoL.semProgressividadeEFG)
      ? info.anexoJCategoriaE.rendimentoBruto - info.anexoJCategoriaE.rendimentoBrutoNaoIsentavelRNH : 0);
    const rendimentoIsentoG = somarTitulares(info => (info.isencaoAnexoL.isentoG && !info.isencaoAnexoL.semProgressividadeEFG)
      ? info.anexoJCategoriaG.obrigatorio.rendimentoLiquido + info.anexoJCategoriaG.opcional.rendimentoLiquido + info.anexoJCategoriaG.cripto.rendimentoLiquido
      : 0);
    const rendimentoIsentoTotal = rendimentoIsentoAH + rendimentoIsentoB + rendimentoIsentoF + rendimentoIsentoE + rendimentoIsentoG;

    // Perdas a recuperar (prejuízos fiscais de anos anteriores, Categoria B/F/G — sem
    // histórico de anos anteriores nesta aplicação, por isso um valor manual, inserido pelo
    // utilizador) e abatimento por mínimo de existência (art.º 70.º, ver
    // `calcularAbatimentoMinimoExistencia` para as simplificações assumidas) reduzem
    // diretamente o rendimento coletável, antes do quociente familiar e dos escalões —
    // replica as linhas 3 e 4 da Demonstração de Liquidação da AT.
    const perdasARecuperar = Math.max(0, Number(agregado.perdasARecuperar) || 0);
    const temOutrasCategoriasParaMinimoExistencia = categoriaE.rendimentoBrutoTaxasEspeciais > 0.005 ||
      categoriaE.rendimentoBrutoTaxasLiberatorias > 0.005 ||
      (categoriaG.detalhe || []).length > 0 || (categoriaGQuadro07.detalhe || []).length > 0 ||
      (categoriaGMobiliaria.partesSociais.detalhe || []).length > 0 ||
      (categoriaGMobiliaria.criptoativos.detalheA || []).length > 0 || (categoriaGMobiliaria.criptoativos.detalheB || []).length > 0 ||
      Math.abs(categoriaGMobiliaria.outros.saldoQ06 || 0) > 0.005 || Math.abs(categoriaGMobiliaria.outros.saldoQ08 || 0) > 0.005 ||
      Math.abs(categoriaGMobiliaria.outros.saldoQ10 || 0) > 0.005 || Math.abs(categoriaGMobiliaria.outros.saldoQ11B || 0) > 0.005 ||
      Math.abs(categoriaGMobiliaria.outros.saldoQ14 || 0) > 0.005 || exclusaoPropIntelectualH.somaMontante > 0.005;
    const brutosPorTitularMinimoExistencia = {};
    const deducoesEspecificasPorTitularMinimoExistencia = {};
    ["A", "B"].forEach(t => {
      const catA = categoriaA.porTitular[t] || { bruto: 0, deducaoEspecifica: 0 };
      const catBT = categoriaBPorTitular[t];
      const brutoB = catBT ? catBT.rendimentoBruto : 0;
      const deducaoEspecificaB = catBT ? (catBT.rendimentoBruto - catBT.rendimentoTributavelBase + catBT.deducaoContribuicoes) : 0;
      brutosPorTitularMinimoExistencia[t] = catA.bruto + brutoB;
      deducoesEspecificasPorTitularMinimoExistencia[t] = catA.deducaoEspecifica + deducaoEspecificaB;
    });
    const abatimentoMinimoExistencia = calcularAbatimentoMinimoExistencia(
      agregado, temOutrasCategoriasParaMinimoExistencia, brutosPorTitularMinimoExistencia, deducoesEspecificasPorTitularMinimoExistencia, parametros);
    const rendimentoColetavelAjustado = Math.max(0, rendimentoColetavel - perdasARecuperar - abatimentoMinimoExistencia.total);

    const numDependentes = (agregado.dependentes || []).length;
    const quocienteFamiliar = calcularQuocienteFamiliar(rendimentoColetavelAjustado, rendimentoIsentoTotal, agregado, numDependentes, parametros);
    const divisor = quocienteFamiliar.divisorTotal;
    const coletaBruta = quocienteFamiliar.coletaBruta;

    const dedColetaDependentes = deducaoPorDependentes(agregado.dependentes || [], parametros);
    const dedPensoesAlimentos = calcularDeducaoPensoesAlimentos(anexoH);
    const deducaoBeneficios = calcularDeducaoBeneficiosDeficiencia(anexoH, parametros);
    const categoriaGeraisFamiliares = deducoesArt78.porCategoria.find(c => c.chave === "geraisFamiliares");
    const deducaoGeraisFamiliares = categoriaGeraisFamiliares ? categoriaGeraisFamiliares.deducao : 0;
    const somaSujeitaALimiteGlobal = (deducoesArt78.totalDeducao - deducaoGeraisFamiliares) + dedPensoesAlimentos + deducaoBeneficios.totalDeducao;
    const rendimentoColetavelAposDivisor = divisor > 0 ? rendimentoColetavelAjustado / divisor : rendimentoColetavelAjustado;
    const limiteGlobalDeducoesColeta = calcularLimiteGlobalDeducoesColeta(somaSujeitaALimiteGlobal, rendimentoColetavelAposDivisor, numDependentes, parametros);
    const dedColetaTotal = dedColetaDependentes + deducaoGeraisFamiliares + limiteGlobalDeducoesColeta.deducaoAplicada;
    const taxaAdicionalSolidariedade = calcularTaxaAdicionalSolidariedade(rendimentoColetavelAjustado, agregado.tributacaoConjunta, parametros);
    // Nota sobre a linha 16 da Demonstração de Liquidação da AT ("Excesso em relação ao
    // limite do quociente familiar", art.º 69.º, n.º 5): a AT mostra-a como uma linha à
    // parte que soma de volta a diferença entre a redução teórica (sem limite) e a redução
    // efetivamente aplicada (com limite). Esta aplicação já calcula `coletaBruta` com essa
    // mesma redução limitada (`reducaoLimitada`, em vez de `reducaoBruta`, em
    // `calcularQuocienteFamiliar`), pelo que o resultado líquido já está correto sem somar
    // nada aqui — `quocienteFamiliar.reducaoBruta - quocienteFamiliar.reducaoLimitada` seria
    // a mesma informação, só para exibição, não para somar de novo (evita contar a diferença
    // duas vezes).
    // A coleta especial da Categoria E (taxas do art.º 72.º) e a da pensão de alimentos do
    // código 405 do Anexo A (art.º 72.º, n.º 9, quando não há opção pelo englobamento)
    // somam-se depois das deduções à coleta gerais — tal como as taxas liberatórias/
    // autónomas, não são reduzidas por elas.
    const coletaLiquidaAntesCredito = Math.max(0, coletaBruta - dedColetaTotal) + categoriaE.coletaEspecial + categoriaA.coletaEspecialPensaoAlimentos +
      ificiNacional.coletaEspecial + rnhNacional.coletaEspecial +
      categoriaGMobiliaria.coletaEspecial + anexoJFColetaEspecial + anexoJEColetaEspecial + anexoJGColetaEspecial +
      taxaAdicionalSolidariedade.taxa;

    // Art.º 81.º do CIRS: crédito de imposto por dupla tributação jurídica internacional —
    // ver `calcularCreditoImpostoEstrangeiro`. O rendimento líquido da Categoria A/H do
    // estrangeiro é aproximado pela mesma proporção líquido/bruto apurada para o titular
    // dono do Anexo J (a dedução específica é comum a todo o rendimento desse titular, não
    // discriminável por origem geográfica). Categorias isentas (RNH/IFICI, Anexo L) ficam de
    // fora — não há coleta portuguesa a abater com o imposto pago no estrangeiro. O sufixo
    // "— sujeito passivo X" só se acrescenta à descrição quando há mais do que um titular
    // com Anexo J/L (para não alterar o texto das declarações de titular único).
    const entradasCredito = [];
    porTitularEstrangeiro.forEach(info => {
      const sufixo = multiTitular ? ` — sujeito passivo ${info.titular}` : "";
      if (!info.isencaoAnexoL.isentoAH) entradasCredito.push(
        { label: `Categoria A/H (trabalho dependente e pensões)${sufixo}`, rendimentoLiquido: info.anexoJCategoriaAH.bruto * info.fatorLiquidoAH, impostoEstrangeiro: info.anexoJCategoriaAH.impostoEstrangeiro, englobado: true });
      if (!info.isencaoAnexoL.isentoB) entradasCredito.push(
        { label: `Categoria B (empresarial/profissional)${sufixo}`, rendimentoLiquido: info.anexoJCategoriaB.rendimentoTributavel, impostoEstrangeiro: info.anexoJCategoriaB.impostoEstrangeiro, englobado: true });
      if (!info.isencaoAnexoL.isentoF) entradasCredito.push(
        { label: `Categoria F (predial)${sufixo}`, rendimentoLiquido: info.anexoJCategoriaF.rendimentoLiquido, impostoEstrangeiro: info.anexoJCategoriaF.impostoEstrangeiro, englobado: info.anexoJCategoriaF.optaEnglobamento, taxaEspecial: info.anexoJCategoriaF.taxaEspecial });
      if (!info.isencaoAnexoL.isentoE) entradasCredito.push(
        { label: `Categoria E (capitais)${sufixo}`, rendimentoLiquido: info.anexoJCategoriaE.rendimentoBruto, impostoEstrangeiro: info.anexoJCategoriaE.impostoEstrangeiro, englobado: info.anexoJCategoriaE.optaEnglobamento, taxaEspecial: info.anexoJCategoriaE.taxaEspecial });
      else if (info.anexoJCategoriaE.rendimentoBrutoNaoIsentavelRNH > 0.005) entradasCredito.push(
        { label: `Categoria E (capitais) — código E22, fonte fora dos EUA, sem isenção RNH${sufixo}`,
          rendimentoLiquido: info.anexoJCategoriaE.rendimentoBrutoNaoIsentavelRNH, impostoEstrangeiro: info.anexoJCategoriaE.impostoEstrangeiroNaoIsentavelRNH,
          englobado: false, taxaEspecial: info.anexoJCategoriaE.taxaEspecial });
      if (!info.isencaoAnexoL.isentoG) entradasCredito.push(
        { label: `Categoria G — imóveis e outros incrementos obrigatórios${sufixo}`, rendimentoLiquido: info.anexoJCategoriaG.obrigatorio.rendimentoLiquido, impostoEstrangeiro: info.anexoJCategoriaG.obrigatorio.impostoEstrangeiro, englobado: true },
        { label: `Categoria G — partes sociais e outros incrementos${sufixo}`, rendimentoLiquido: info.anexoJCategoriaG.opcional.rendimentoLiquido, impostoEstrangeiro: info.anexoJCategoriaG.opcional.impostoEstrangeiro, englobado: info.anexoJCategoriaG.opcional.englobado, taxaEspecial: info.anexoJCategoriaG.opcional.taxaEspecial },
        { label: `Categoria G — criptoativos${sufixo}`, rendimentoLiquido: info.anexoJCategoriaG.cripto.rendimentoLiquido, impostoEstrangeiro: info.anexoJCategoriaG.cripto.impostoEstrangeiro, englobado: info.anexoJCategoriaG.cripto.englobado, taxaEspecial: info.anexoJCategoriaG.cripto.taxaEspecial });
    });
    const creditoImposto = calcularCreditoImpostoEstrangeiro(entradasCredito, coletaBruta, rendimentoColetavelAjustado);

    // Benefício municipal (desconto de até 5% da coleta, tipicamente 3%, que cada município
    // pode conceder aos seus residentes — Lei das Finanças Locais) e acréscimos à coleta
    // (juros compensatórios/indemnizatórios de anos anteriores, entre outros) não têm forma
    // de ser derivados nesta aplicação (dependem do município/ano ou de dados fora da
    // declaração) — campos manuais, inseridos pelo utilizador (`agregado.beneficioMunicipalPercentagem`,
    // `agregado.acrescimosColeta`), replicando as linhas 20 e 21 da Demonstração de
    // Liquidação da AT.
    const beneficioMunicipalPercentagem = Math.max(0, Math.min(1, Number(agregado.beneficioMunicipalPercentagem) || 0));
    const beneficioMunicipal = coletaLiquidaAntesCredito * beneficioMunicipalPercentagem;
    const acrescimosColeta = Math.max(0, Number(agregado.acrescimosColeta) || 0);

    const coletaLiquida = Math.max(0, coletaLiquidaAntesCredito - creditoImposto.totalCredito - beneficioMunicipal) + acrescimosColeta;

    const retencoesFonte = categoriaA.retencoes + categoriaB.retencoes + categoriaE.retencoes +
      somarTitulares(info => info.anexoJCategoriaAH.retencoes) + somarTitulares(info => info.anexoJCategoriaB.retencoes) + somarTitulares(info => info.anexoJCategoriaE.retencoes);
    const pagamentosPorConta = categoriaB.pagamentosPorConta;
    const retencoesTotais = retencoesFonte + pagamentosPorConta;
    const resultado = retencoesTotais - coletaLiquida; // positivo = reembolso, negativo = a pagar
    // Taxa efetiva de tributação = imposto apurado (convenção da AT: coleta líquida menos
    // retenções/pagamentos por conta — o valor absoluto de `resultado`, que nesta aplicação
    // tem a convenção oposta) a dividir pelo Rendimento Global, e não a coleta líquida a
    // dividir pelo rendimento coletável (resultado semelhante quando não há retenções, mas
    // difere sempre que houver, tal como na Demonstração de Liquidação da AT).
    const impostoApurado = Math.abs(resultado);
    const taxaEfetiva = rendimentoGlobal > 0 ? impostoApurado / rendimentoGlobal : 0;

    // Combinações dos resultados por titular num único objeto por categoria, para quem ainda
    // lê estes campos sem distinguir titulares (painel interno, carta ao cliente). `isentoX`
    // só fica marcado como isento quando TODOS os titulares com rendimento nessa categoria o
    // estão — num agregado com regimes diferentes por titular (ex.: só um dos dois é RNH), a
    // secção correspondente da carta mostra o total dos dois titulares em vez de o esconder;
    // o imposto apurado (`coletaLiquida`) já está sempre correto, por ser calculado por
    // titular antes desta combinação.
    const anexoJCategoriaAH = {
      bruto: somarTitulares(i => i.anexoJCategoriaAH.bruto),
      contribuicoes: somarTitulares(i => i.anexoJCategoriaAH.contribuicoes),
      impostoEstrangeiro: somarTitulares(i => i.anexoJCategoriaAH.impostoEstrangeiro),
      retencoes: somarTitulares(i => i.anexoJCategoriaAH.retencoes)
    };
    const anexoJCategoriaB = {
      bruto: somarTitulares(i => i.anexoJCategoriaB.bruto),
      rendimentoTributavel: somarTitulares(i => i.anexoJCategoriaB.rendimentoTributavel),
      impostoEstrangeiro: somarTitulares(i => i.anexoJCategoriaB.impostoEstrangeiro),
      retencoes: somarTitulares(i => i.anexoJCategoriaB.retencoes)
    };
    const anexoJCategoriaF = {
      rendimentoLiquido: somarTitulares(i => i.anexoJCategoriaF.rendimentoLiquido),
      impostoEstrangeiro: somarTitulares(i => i.anexoJCategoriaF.impostoEstrangeiro),
      optaEnglobamento: anexoJFColetaEspecial <= 0.005 && anexoJFEnglobavel > 0.005,
      rendimentoEnglobado: anexoJFEnglobavel,
      coletaEspecial: anexoJFColetaEspecial,
      taxaEspecial: parametros.taxaEspecialCategoriaFAnexoJ ?? 0.28
    };
    const anexoJCategoriaE = {
      rendimentoBruto: somarTitulares(i => i.anexoJCategoriaE.rendimentoBruto),
      impostoEstrangeiro: somarTitulares(i => i.anexoJCategoriaE.impostoEstrangeiro),
      retencoes: somarTitulares(i => i.anexoJCategoriaE.retencoes),
      optaEnglobamento: anexoJEColetaEspecial <= 0.005 && anexoJEEnglobavel > 0.005,
      rendimentoEnglobado: anexoJEEnglobavel,
      coletaEspecial: anexoJEColetaEspecial,
      taxaEspecial: parametros.taxaEspecialCategoriaE ?? 0.28
    };
    const anexoJCategoriaG = {
      rendimentoEnglobado: anexoJGEnglobavel,
      coletaEspecial: anexoJGColetaEspecial,
      taxaEspecial: parametros.taxaEspecialCategoriaE ?? 0.28,
      obrigatorio: {
        rendimentoLiquido: somarTitulares(i => i.anexoJCategoriaG.obrigatorio.rendimentoLiquido),
        impostoEstrangeiro: somarTitulares(i => i.anexoJCategoriaG.obrigatorio.impostoEstrangeiro), englobado: true
      },
      opcional: {
        rendimentoLiquido: somarTitulares(i => i.anexoJCategoriaG.opcional.rendimentoLiquido),
        impostoEstrangeiro: somarTitulares(i => i.anexoJCategoriaG.opcional.impostoEstrangeiro),
        englobado: porTitularEstrangeiro.some(i => i.anexoJCategoriaG.opcional.englobado)
      },
      cripto: {
        rendimentoLiquido: somarTitulares(i => i.anexoJCategoriaG.cripto.rendimentoLiquido),
        impostoEstrangeiro: somarTitulares(i => i.anexoJCategoriaG.cripto.impostoEstrangeiro),
        englobado: porTitularEstrangeiro.some(i => i.anexoJCategoriaG.cripto.englobado)
      }
    };
    const isencaoAnexoL = {
      isentoAH: porTitularEstrangeiro.every(i => i.isencaoAnexoL.isentoAH || i.anexoJCategoriaAH.bruto <= 0.005),
      isentoB: porTitularEstrangeiro.every(i => i.isencaoAnexoL.isentoB || i.anexoJCategoriaB.rendimentoTributavel <= 0.005),
      isentoF: porTitularEstrangeiro.every(i => i.isencaoAnexoL.isentoF || i.anexoJCategoriaF.rendimentoLiquido <= 0.005),
      isentoE: porTitularEstrangeiro.every(i =>
        (i.isencaoAnexoL.isentoE && i.anexoJCategoriaE.rendimentoBrutoNaoIsentavelRNH <= 0.005) || i.anexoJCategoriaE.rendimentoBruto <= 0.005),
      isentoG: porTitularEstrangeiro.every(i => i.isencaoAnexoL.isentoG ||
        (i.anexoJCategoriaG.obrigatorio.rendimentoLiquido + i.anexoJCategoriaG.opcional.rendimentoLiquido + i.anexoJCategoriaG.cripto.rendimentoLiquido) <= 0.005)
    };

    return {
      rendimentoBrutoA: somaA.rendimentos,
      deducaoEspecifica: categoriaA.deducaoEspecifica,
      rendimentoLiquidoA: categoriaA.rendimentoLiquido,
      categoriaA,
      rendimentoBrutoB: categoriaB.rendimentoBruto,
      rendimentoTributavelBaseB: categoriaB.rendimentoTributavelBase,
      acrescimoAoRendimentoB: categoriaB.acrescimoAoRendimento,
      despesasCalculadasB: categoriaB.despesasCalculadas,
      valorMinimoDespesasB: categoriaB.valorMinimoDespesas,
      rendimentoTributavelB: categoriaB.rendimentoTributavel,
      categoriaB,
      categoriaE,
      categoriaG,
      categoriaGQuadro07,
      categoriaGMobiliaria,
      exclusaoPropIntelectualH,
      anexoJCategoriaAH,
      anexoJCategoriaB,
      anexoJCategoriaF,
      anexoJCategoriaE,
      anexoJCategoriaG,
      creditoImposto,
      ificiNacional,
      rnhNacional,
      isencaoAnexoL,
      porTitularEstrangeiro,
      multiTitular,
      rendimentoIsentoEstrangeiro: {
        AH: rendimentoIsentoAH, B: rendimentoIsentoB, F: rendimentoIsentoF, E: rendimentoIsentoE, G: rendimentoIsentoG,
        total: rendimentoIsentoTotal
      },
      taxaMediaProgressividade: quocienteFamiliar.taxaMedia,
      quocienteFamiliar,
      rendimentoBruto: somaA.rendimentos + categoriaB.rendimentoBruto,
      rendimentoGlobal,
      rendimentoLiquido,
      perdasARecuperar,
      abatimentoMinimoExistencia,
      rendimentoColetavel: rendimentoColetavelAjustado,
      divisorQuociente: divisor,
      coletaBruta,
      deducaoColetaDependentes: dedColetaDependentes,
      deducoesArt78,
      deducaoPensoesAlimentos: dedPensoesAlimentos,
      deducaoBeneficiosDeficiencia: deducaoBeneficios,
      limiteGlobalDeducoesColeta,
      deducaoColetaTotal: dedColetaTotal,
      taxaAdicionalSolidariedade,
      beneficioMunicipalPercentagem,
      beneficioMunicipal,
      acrescimosColeta,
      coletaLiquida,
      retencoesFonte,
      pagamentosPorConta,
      retencoesTotais,
      taxaEfetiva,
      resultado,
      tipoResultado: resultado >= 0 ? "reembolso" : "a pagar"
    };
  }

  const api = {
    somaRendimentosCategoriaA,
    processarCategoriaA,
    calcularRendimentoCategoriaB,
    calcularRendimentoCategoriaE,
    calcularSaldoQuadro4AnexoG,
    calcularSaldoQuadro07AnexoG,
    calcularMaisValiasMobiliariasAnexoG,
    coeficienteDesvalorizacaoMoeda,
    calcularDeducoesArt78,
    calcularLimiteGlobalDeducoesColeta,
    calcularDeducaoPensoesAlimentos,
    calcularDeducaoBeneficiosDeficiencia,
    calcularExclusaoPropriedadeIntelectualAnexoH,
    processarAnexoJCategoriaAH,
    processarAnexoJCategoriaB,
    processarAnexoJCategoriaF,
    processarAnexoJCategoriaE,
    processarAnexoJCategoriaG,
    calcularCreditoImpostoEstrangeiro,
    calcularIsencaoComProgressividade,
    calcularQuocienteFamiliar,
    calcularAbatimentoMinimoExistencia,
    calcularTaxaAdicionalSolidariedade,
    processarAnexoLIFICINacional,
    processarAnexoLRNHNacional,
    calcularIsencaoAnexoLEstrangeiro,
    aplicarEscaloes,
    deducaoPorDependentes,
    calcularEstimativa
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.IRSCalc = api;
  }

})(typeof window !== "undefined" ? window : globalThis);
