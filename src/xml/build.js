// Gerador do XML Modelo3IRSv2026, a partir do modelo de dados da aplicação.
// A estrutura foi obtida por engenharia inversa de 3 exemplos reais fornecidos pelo utilizador
// (um esqueleto vazio, um sujeito passivo único com Anexo A preenchido, e um casal com
// tributação conjunta + dependente com deficiência em guarda conjunta).
//
// Partes ainda não mapeadas (ficam com a estrutura "esqueleto" tal como observada nos exemplos,
// até serem fornecidos exemplos preenchidos): Rosto Quadro07/08B/11/13, Anexo B Quadros
// 11-16/18, e os conteúdos dos Anexos G/G1/J/L/SS (apenas o cabeçalho ano+NIF é preenchido).
//
// Ficheiro carregado como <script> normal (não módulo) para poder ser aberto diretamente
// com duplo-clique, sem servidor. Expõe-se em window.IRSXml.

(function (root) {

function esc(valor) {
  return String(valor)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function el(nome, conteudo) {
  if (conteudo === undefined || conteudo === null || conteudo === "") {
    return `<${nome}/>`;
  }
  return `<${nome}>${conteudo}</${nome}>`;
}

const CAMPOS_MONETARIOS = new Set([
  "Valor", "MontanteGanho", "ValorUnitario", "ValorTotal",
  "Rendimentos", "Retencoes", "Contribuicoes", "RetSobretaxa", "Quotizacoes",
  "RetencaoIRS", "MontanteRendimento", "ValorPensao", "ImportanciaAplicada"
]);

function formatarValor(tag, v) {
  if (CAMPOS_MONETARIOS.has(tag) && v !== "" && !isNaN(Number(v))) {
    return Number(v).toFixed(2);
  }
  return v;
}

function linha(container, numero, campos) {
  const corpo = Object.entries(campos)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([tag, v]) => el(tag, esc(formatarValor(tag, v))))
    .join("");
  return `<${container}-Linha numero="${numero}">${corpo}</${container}-Linha>`;
}

function listaComLinhas(container, linhasDados) {
  if (!linhasDados || linhasDados.length === 0) {
    return el(container);
  }
  const corpo = linhasDados.map((campos, i) => linha(container, i + 1, campos)).join("");
  return `<${container}>${corpo}</${container}>`;
}

const COD_RESIDENCIA_FISCAL = { continente: 1, acores: 2, madeira: 3 };
const COD_NATUREZA_DECLARACAO = { primeira: 1, substituicao: 2 };

function buildRosto(model) {
  const { ano, nifA, nifB, tributacaoConjunta, iban, residenciaFiscal, naturezaDeclaracao, associarIbanNif, dependentes = [],
    grauIncapacidadeA, quadro11: quadro11Model, quadro13: quadro13Model } = model.agregado;
  const passthrough = model.rostoPassthrough || {};

  const quadro04 = tributacaoConjunta ? `<Quadro04>${el("Q04B01", 1)}</Quadro04>` : `<Quadro04/>`;
  const quadro05 = tributacaoConjunta
    ? `<Quadro05>${el("Q05B01", "S")}${el("Q05C03", nifB)}${passthrough.Quadro05Extra || ""}</Quadro05>`
    : `<Quadro05/>`;

  const deficientes = dependentes.filter(d => d.deficienteGrau && !d.guardaConjunta).map(d => ({
    NIF: d.nif,
    DeficienteGrau: d.deficienteGrau
  }));
  const guardaConjunta = dependentes.filter(d => d.guardaConjunta).map(d => ({
    NIF: d.nif,
    DeficienteGrau: d.deficienteGrau,
    RespParentais: d.respParentais,
    NifProgenitor: d.nifProgenitor,
    IntegraAgregadoSP: d.integraAgregadoSP,
    PartilhaDespesas: d.partilhaDespesas,
    ResidenciaAlternada: d.residenciaAlternada ? "S" : "N"
  }));

  const quadro06 = `<Quadro06>` +
    listaComLinhas("Rostoq06BT01", deficientes) +
    el("Rostoq06BT02") +
    listaComLinhas("Rostoq06BT03", guardaConjunta) +
    el("Rostoq06CT01") +
    `</Quadro06>`;

  // Quadro08 (residência fiscal) e Quadro10 (natureza da declaração): nomes de campo
  // (Q08B01/Q10B01, um único campo cujo valor é o número do campo do papel assinalado)
  // confirmados contra um exemplo real (Q08B01=1 para Continente, Q10B01=1 para 1.ª
  // declaração). Só cobrem os casos mais comuns (residente, Continente/Açores/Madeira;
  // 1.ª declaração/substituição). O passthrough tem sempre prioridade sobre o valor
  // calculado quando existe (quadro importado com conteúdo) — para não perder campos que
  // a app ainda não modela (ex: Quadro08B de não residentes) só porque reconhecemos um dos
  // campos. Isto significa que alterar o dropdown depois de importar uma declaração que já
  // tinha estes quadros preenchidos não se reflete na exportação — só se aplica a partir
  // de um quadro em branco.
  const codResidencia = COD_RESIDENCIA_FISCAL[residenciaFiscal];
  const quadro08 = passthrough.Quadro08 || (codResidencia
    ? `<Quadro08>${el("Q08B01", codResidencia)}</Quadro08>`
    : `<Quadro08/>`);

  const codNatureza = COD_NATUREZA_DECLARACAO[naturezaDeclaracao];
  const quadro10 = passthrough.Quadro10 || (codNatureza
    ? `<Quadro10>${el("Q10B01", codNatureza)}</Quadro10>`
    : `<Quadro10/>`);

  // Quadro09 — "Pretende que a AT associe este IBAN aos seus dados de identificação do
  // NIF...?" Confirmado num exemplo real (ordem das tags incluída): Sim ->
  // Q09B01b="true" seguido de Q09B01="S" (o significado exato do sufixo "b" não está
  // documentado nas instruções; assume-se que só aparece quando a resposta é "Sim", por
  // ser o único caso observado).
  const quadro09Extra = associarIbanNif === "sim" ? `${el("Q09B01b", "true")}${el("Q09B01", "S")}`
    : associarIbanNif === "nao" ? el("Q09B01", "N")
    : "";

  // Quadro11 (consignação do IRS/IVA) e Quadro13 (prazos especiais): ver nota em parse.js
  // sobre a confirmação contra as instruções de preenchimento oficiais do Rosto — campos
  // 1101-1104 e 01/02/03/05/07 partilham, cada grupo, uma única tag fixa com o valor do
  // campo assinalado (mesmo padrão do Anexo L Quadro 6/7 e do Anexo B Quadro 13). NIF/IRS/
  // IVA do Quadro11 e os nomes de campo da lista do Quadro13 (Q06) são extrapolados, por
  // isso o passthrough continua a ter prioridade quando existe (quadro importado com
  // conteúdo que a interface ainda não editou).
  const quadro11 = passthrough.Quadro11 || (quadro11Model && quadro11Model.entidade
    ? `<Quadro11>` +
      el("Q11B01", quadro11Model.entidade) +
      (quadro11Model.nif ? el("Q11C02", quadro11Model.nif) : "") +
      (quadro11Model.consignaIRS !== undefined ? el("Q11B01a", quadro11Model.consignaIRS ? "S" : "N") : "") +
      (quadro11Model.consignaIVA !== undefined ? el("Q11B01b", quadro11Model.consignaIVA ? "S" : "N") : "") +
      `</Quadro11>`
    : `<Quadro11/>`);

  const temQuadro13 = quadro13Model && (quadro13Model.motivo || (quadro13Model.rendimentosAnosAnteriores && quadro13Model.rendimentosAnosAnteriores.length));
  const quadro13Xml = passthrough.Quadro13 || (temQuadro13
    ? `<Quadro13>` +
      (quadro13Model.motivo ? el("Q13B01", quadro13Model.motivo) : "") +
      (quadro13Model.dataFacto ? el("Q13C04", quadro13Model.dataFacto) : "") +
      listaComLinhas("Rostoq13T01", (quadro13Model.rendimentosAnosAnteriores || []).map(l => ({
        AnoRecebimento: l.anoRecebimento, CategoriaRendimentos: l.categoriaRendimentos
      }))) +
      `</Quadro13>`
    : `<Quadro13>${el("Rostoq13T01")}</Quadro13>`);

  return `<Rosto>` +
    `<QuadroInicio/>` +
    `<Quadro01>${el("Q01C01", 3697)}</Quadro01>` +
    `<Quadro02>${el("Q02C01", ano)}</Quadro02>` +
    `<Quadro03>${el("Q03C01", nifA)}${grauIncapacidadeA !== undefined ? el("Q03C01a", grauIncapacidadeA) : ""}${passthrough.Quadro03Extra || ""}</Quadro03>` +
    quadro04 +
    quadro05 +
    quadro06 +
    (passthrough.Quadro07 || `<Quadro07>${el("Rostoq07AT01")}${el("Rostoq07BT01")}${el("Rostoq07CT01")}</Quadro07>`) +
    quadro08 +
    `<Quadro09>${el("Q09C01", iban)}${quadro09Extra}</Quadro09>` +
    quadro10 +
    quadro11 +
    quadro13Xml +
    `</Rosto>`;
}

function buildAnexoA(model) {
  const { ano, nifA, nifB, tributacaoConjunta } = model.agregado;
  const a = model.anexoA || {};

  const somaCampo = (campo) =>
    (a.linhas || []).reduce((acc, l) => acc + (Number(l[campo]) || 0), 0).toFixed(2);

  const quadro03 = tributacaoConjunta
    ? `<Quadro03>${el("AnexoAq03C01", nifA)}${el("AnexoAq03C02", nifB)}</Quadro03>`
    : `<Quadro03>${el("AnexoAq03C01", nifA)}</Quadro03>`;

  const linhasAT01 = (a.linhas || []).map(l => ({
    NIF: l.nifEntidade,
    CodRendimentos: l.codRendimento,
    Titular: l.titular,
    Rendimentos: Number(l.rendimentos || 0).toFixed(2),
    Retencoes: Number(l.retencoes || 0).toFixed(2),
    Contribuicoes: Number(l.contribuicoes || 0).toFixed(2),
    RetSobretaxa: Number(l.retSobretaxa || 0).toFixed(2),
    Quotizacoes: Number(l.quotizacoes || 0).toFixed(2)
  }));

  const quadro04 =
    `<Quadro04>` +
    listaComLinhas("AnexoAq04AT01", linhasAT01) +
    el("AnexoAq04AT01SomaC01", somaCampo("rendimentos")) +
    el("AnexoAq04AT01SomaC02", somaCampo("retencoes")) +
    el("AnexoAq04AT01SomaC03", somaCampo("contribuicoes")) +
    el("AnexoAq04AT01SomaC04", somaCampo("retSobretaxa")) +
    el("AnexoAq04AT01SomaC05", somaCampo("quotizacoes")) +
    listaComLinhas("AnexoAq04BT01", a.pagamentosPorConta) +
    listaComLinhas("AnexoAq04CT01", a.outrasDeducoes) +
    listaComLinhas("AnexoAq04CT02", a.segurosDesgasteRapido) +
    listaComLinhas("AnexoAq04DT01", a.incentivoParticipacoesSociais) +
    listaComLinhas("AnexoAq04DT02", a.incentivoStartups) +
    listaComLinhas("AnexoAq04ET01", a.exResidentes) +
    listaComLinhas("AnexoAq04FT01", a.irsJovemAntigo) +
    listaComLinhas("AnexoAq04FT02", a.irsJovem) +
    listaComLinhas("AnexoAq04GT01", a.estudantesDependentes) +
    `</Quadro04>`;

  return `<AnexoA>` +
    `<Quadro02>${el("AnexoAq02C01", ano)}</Quadro02>` +
    quadro03 +
    quadro04 +
    `<Quadro05>${el("AnexoAq05AT01")}${el("AnexoAq05BT01")}</Quadro05>` +
    `<Quadro06>${el("AnexoAq06T01")}</Quadro06>` +
    `</AnexoA>`;
}

// Anexo E (rendimentos de capitais — categoria E): nomes de campo confirmados contra um
// exemplo real. Quadro4A (taxas especiais, art.º 72.º CIRS), Quadro4B (taxas liberatórias,
// art.º 71.º CIRS, só relevante se optar pelo englobamento) e Quadro5A/5B (rendimentos de
// anos anteriores, art.º 74.º CIRS). Não afeta ainda o cálculo da estimativa (rendimentos
// de capitais não estão cobertos pelo motor de cálculo atual, focado nas Categorias A/B).
function buildAnexoE(model) {
  const { ano, nifA, nifB, tributacaoConjunta } = model.agregado;
  const e = model.anexoE || {};
  const quadro03 = tributacaoConjunta
    ? `<Quadro03>${el("AnexoEq03C01", nifA)}${el("AnexoEq03C02", nifB)}</Quadro03>`
    : `<Quadro03>${el("AnexoEq03C01", nifA)}</Quadro03>`;

  const taxasEspeciais = e.rendimentosTaxasEspeciais || [];
  const taxasLiberatorias = e.rendimentosTaxasLiberatorias || [];
  const somaTaxasEspeciais = taxasEspeciais.reduce((a, r) => a + (Number(r.rendimento) || 0), 0);
  const somaTaxasLiberatoriasRend = taxasLiberatorias.reduce((a, r) => a + (Number(r.rendimento) || 0), 0);
  const somaTaxasLiberatoriasRet = taxasLiberatorias.reduce((a, r) => a + (Number(r.retencao) || 0), 0);

  const temQuadro04 = taxasEspeciais.length || taxasLiberatorias.length || !!e.optaEnglobamento;
  const quadro04 = temQuadro04
    ? `<Quadro04>` +
      listaComLinhas("AnexoEq04AT01", taxasEspeciais.map((r, i) => ({
        NLinha: r.nlinha || (401 + i), NIF: r.nif, CodRendimentos: r.codigo, Titular: r.titular,
        Rendimentos: moeda(r.rendimento)
      }))) +
      (taxasEspeciais.length ? el("AnexoEq04AT01SomaC01", moeda(somaTaxasEspeciais)) : "") +
      el("AnexoEq04B01", e.optaEnglobamento ? "S" : "N") +
      listaComLinhas("AnexoEq04BT01", taxasLiberatorias.map((r, i) => ({
        NLinha: r.nlinha || (451 + i), NIF: r.nif, CodRendimentos: r.codigo, Titular: r.titular,
        Rendimentos: moeda(r.rendimento), Retencoes: moeda(r.retencao)
      }))) +
      (taxasLiberatorias.length ? el("AnexoEq04BT01SomaC01", moeda(somaTaxasLiberatoriasRend)) + el("AnexoEq04BT01SomaC02", moeda(somaTaxasLiberatoriasRet)) : "") +
      `</Quadro04>`
    : `<Quadro04/>`;

  const anosAnteriores5A = e.rendimentosAnosAnteriores5A || [];
  const anosAnteriores5B = e.rendimentosAnosAnteriores5B || [];
  const quadro05 = (anosAnteriores5A.length || anosAnteriores5B.length)
    ? `<Quadro05>` +
      listaComLinhas("AnexoEq05AT01", anosAnteriores5A.map(r => ({
        Quadro: r.quadro, NLinha: r.nlinha, AnoRendimentos: r.anoRendimentos, Rendimento: moeda(r.rendimento), Nanos: r.nanos
      }))) +
      listaComLinhas("AnexoEq05BT01", anosAnteriores5B.map(r => ({
        Quadro: r.quadro, NLinha: r.nlinha, AnoRendimentos: r.anoRendimentos, Rendimento: moeda(r.rendimento), RetencoesFonte: moeda(r.retencoesFonte)
      }))) +
      `</Quadro05>`
    : `<Quadro05/>`;

  return `<AnexoE>` +
    `<Quadro02>${el("AnexoEq02C01", ano)}</Quadro02>` +
    quadro03 +
    quadro04 +
    quadro05 +
    `</AnexoE>`;
}

// Anexo G, Quadro 4 (alienação onerosa de imóveis e afetações relacionadas): nomes de
// campo confirmados contra um exemplo real. Não afeta ainda o cálculo da estimativa —
// mais-valias imobiliárias têm regras próprias e complexas (correção monetária, exclusão
// de 50% do saldo, reinvestimento em habitação própria no Quadro 5, etc.) ainda por
// implementar; os dados ficam capturados e exportados corretamente.
function buildQuadro04AnexoG(q04) {
  if (!q04) return `<Quadro04/>`;

  const imoveis = q04.imoveis || [];
  const somaC01 = imoveis.reduce((a, i) => a + (Number(i.valorRealizacao) || 0), 0);
  const somaC02 = imoveis.reduce((a, i) => a + (Number(i.valorAquisicao) || 0), 0);
  const somaC03 = imoveis.reduce((a, i) => a + (Number(i.despesasEncargos) || 0), 0);

  const t01 = listaComLinhas("AnexoGq04T01", imoveis.map((i, idx) => ({
    NLinha: i.nlinha || (4001 + idx), Titular: i.titular,
    AnoRealizacao: i.anoRealizacao, MesRealizacao: i.mesRealizacao, DiaRealizacao: i.diaRealizacao,
    ValorRealizacao: moeda(i.valorRealizacao),
    AnoAquisicao: i.anoAquisicao, MesAquisicao: i.mesAquisicao, DiaAquisicao: i.diaAquisicao,
    ValorAquisicao: moeda(i.valorAquisicao), DespesasEncargos: moeda(i.despesasEncargos),
    Freguesia: i.freguesia, TipoPredio: i.tipoPredio, Artigo: i.artigo, Fraccao: i.fraccao, QuotaParte: i.quotaParte
  })));

  const at01 = listaComLinhas("AnexoGq04AT01", (q04.reabilitacao || []).map(r => ({
    CamposQuadro4: r.campoQ4, AnoConclusao: r.anoConclusao, MesConclusao: r.mesConclusao, DiaConclusao: r.diaConclusao
  })));

  const bt01 = listaComLinhas("AnexoGq04BT01", (q04.afetacaoB1 || []).map(b => ({
    Titular: b.titular, NaturezaBens: b.naturezaBens, AnoAfectacao: b.anoAfetacao, MesAfectacao: b.mesAfetacao,
    ValorAfetacao: moeda(b.valorAfetacao), AnoAquisicao: b.anoAquisicao, MesAquisicao: b.mesAquisicao,
    ValorAquisicao: moeda(b.valorAquisicao), DespesasEncargos: moeda(b.despesasEncargos),
    Freguesia: b.freguesia, TipoPredio: b.tipoPredio
  })));

  const bt02 = listaComLinhas("AnexoGq04BT02", (q04.afetacaoB2 || []).map(b => ({
    Titular: b.titular, AnoAfetacao: b.anoAfetacao, MesAfetacao: b.mesAfetacao, ValorAfetacao: moeda(b.valorAfetacao),
    AnoAquisicao: b.anoAquisicao, MesAquisicao: b.mesAquisicao, ValorAquisicao: moeda(b.valorAquisicao)
  })));

  const bt03 = listaComLinhas("AnexoGq04BT03", (q04.afetacaoB3 || []).map(b => ({
    Titular: b.titular, AnoAfetacao: b.anoAfetacao, MesAfetacao: b.mesAfetacao, ValorAfetacao: moeda(b.valorAfetacao),
    AnoAquisicao: b.anoAquisicao, MesAquisicao: b.mesAquisicao, ValorAquisicao: moeda(b.valorAquisicao),
    DespesasEncargos: moeda(b.despesasEncargos), Freguesia: b.freguesia, TipoPredio: b.tipoPredio,
    Artigo: b.artigo, Fracao: b.fracao, QuotaParte: b.quotaParte
  })));

  const ct01 = listaComLinhas("AnexoGq04CT01", (q04.alienacaoEGF || []).map(c => ({
    CamposQuadro4: c.campoQ4, NIF: c.nif
  })));

  const dt01 = listaComLinhas("AnexoGq04DT01", (q04.apoioNaoReembolsavel || []).map(d => ({
    CamposQuadro4: d.campoQ4, Finalidade: d.finalidade, AnoApoio: d.anoApoio, MesApoio: d.mesApoio,
    ValorApoio: moeda(d.valorApoio), ValorPatrimonialTributario: moeda(d.valorPatrimonialTributario)
  })));

  const et01 = listaComLinhas("AnexoGq04ET01", (q04.afetosAtividade3anos || []).map(e => ({
    Titular: e.titular, AnoTransferencia: e.anoTransferencia, MesTransferencia: e.mesTransferencia, DiaTransferencia: e.diaTransferencia,
    AnoRealizacao: e.anoRealizacao, MesRealizacao: e.mesRealizacao, DiaRealizacao: e.diaRealizacao, ValorRealizacao: moeda(e.valorRealizacao),
    AnoAquisicao: e.anoAquisicao, MesAquisicao: e.mesAquisicao, DiaAquisicao: e.diaAquisicao, ValorAquisicao: moeda(e.valorAquisicao),
    Freguesia: e.freguesia, TipoPredio: e.tipoPredio, Artigo: e.artigo, Fracao: e.fracao, QuotaParte: e.quotaParte
  })));

  const ft01 = listaComLinhas("AnexoGq04FT01", (q04.alienacaoEstado || []).map(f => ({
    CamposQuadro4: f.campoQ4, NIFAdquirente: f.nifAdquirente
  })));

  return `<Quadro04>` +
    t01 +
    (imoveis.length ? el("AnexoGq04T01SomaC01", moeda(somaC01)) + el("AnexoGq04T01SomaC02", moeda(somaC02)) + el("AnexoGq04T01SomaC03", moeda(somaC03)) : "") +
    at01 + bt01 + bt02 + bt03 + ct01 + dt01 + et01 + ft01 +
    `</Quadro04>`;
}

function temDadosQuadro04AnexoG(q04) {
  if (!q04) return false;
  return (q04.imoveis && q04.imoveis.length > 0) ||
    (q04.reabilitacao && q04.reabilitacao.length > 0) ||
    (q04.afetacaoB1 && q04.afetacaoB1.length > 0) ||
    (q04.afetacaoB2 && q04.afetacaoB2.length > 0) ||
    (q04.afetacaoB3 && q04.afetacaoB3.length > 0) ||
    (q04.alienacaoEGF && q04.alienacaoEGF.length > 0) ||
    (q04.apoioNaoReembolsavel && q04.apoioNaoReembolsavel.length > 0) ||
    (q04.afetosAtividade3anos && q04.afetosAtividade3anos.length > 0) ||
    (q04.alienacaoEstado && q04.alienacaoEstado.length > 0);
}

// Anexo G, Quadro 5 (reinvestimento do valor de realização de imóvel destinado a
// habitação própria e permanente, art.º 10.º CIRS): nomes de campo confirmados contra um
// exemplo real. Cobre até duas alienações reinvestidas no mesmo ano (5001-5016 e a réplica
// 5021-5040), a identificação matricial do imóvel de reinvestimento (5A1), os contratos de
// seguro/fundo de pensões/regime público de capitalização (5A2) e a amortização de
// empréstimo (5B). Não afeta ainda o cálculo — a isenção de mais-valias por reinvestimento
// tem regras próprias que ainda não estão implementadas.
function buildReinvestimentoAnexoG(r, camposNumeros) {
  const [cAno, cCamposQ4, cEmprestimo, cSemCredito, cSeguro, c24MesesAntes, cMais24Suspensao,
    cAnoAlienacao, cAnoSeguinte, cSegundoAno, cTerceiroAno, cApos36Suspensao, cSeguroAno, cSeguroAnoSeguinte] = camposNumeros;
  if (!r) return "";
  const camposQ4 = listaComLinhas(`AnexoGq05AT0${cCamposQ4}`, (r.camposQ4 || []).map(c => ({ CamposQuadro4: c })));
  return el(`AnexoGq05C${cAno}`, r.ano) +
    camposQ4 +
    el(`AnexoGq05C${cEmprestimo}`, r.valorEmprestimoDivida !== undefined ? moeda(r.valorEmprestimoDivida) : undefined) +
    el(`AnexoGq05C${cSemCredito}`, r.valorReinvestirSemCredito !== undefined ? moeda(r.valorReinvestirSemCredito) : undefined) +
    el(`AnexoGq05C${cSeguro}`, r.valorReinvestirSeguro !== undefined ? moeda(r.valorReinvestirSeguro) : undefined) +
    el(`AnexoGq05C${c24MesesAntes}`, r.reinvestido24MesesAntes !== undefined ? moeda(r.reinvestido24MesesAntes) : undefined) +
    el(`AnexoGq05C${cMais24Suspensao}`, r.reinvestidoMais24MesesAntesSuspensao !== undefined ? moeda(r.reinvestidoMais24MesesAntesSuspensao) : undefined) +
    el(`AnexoGq05C${cAnoAlienacao}`, r.reinvestidoAnoAlienacao !== undefined ? moeda(r.reinvestidoAnoAlienacao) : undefined) +
    el(`AnexoGq05C${cAnoSeguinte}`, r.reinvestidoAnoSeguinte !== undefined ? moeda(r.reinvestidoAnoSeguinte) : undefined) +
    el(`AnexoGq05C${cSegundoAno}`, r.reinvestidoSegundoAnoSeguinte !== undefined ? moeda(r.reinvestidoSegundoAnoSeguinte) : undefined) +
    el(`AnexoGq05C${cTerceiroAno}`, r.reinvestidoTerceiroAnoSeguinte !== undefined ? moeda(r.reinvestidoTerceiroAnoSeguinte) : undefined) +
    el(`AnexoGq05C${cApos36Suspensao}`, r.reinvestidoApos36MesesSuspensao !== undefined ? moeda(r.reinvestidoApos36MesesSuspensao) : undefined) +
    el(`AnexoGq05C${cSeguroAno}`, r.reinvestidoSeguroAnoAlienacao !== undefined ? moeda(r.reinvestidoSeguroAnoAlienacao) : undefined) +
    el(`AnexoGq05C${cSeguroAnoSeguinte}`, r.reinvestidoSeguroAnoSeguinte !== undefined ? moeda(r.reinvestidoSeguroAnoSeguinte) : undefined);
}

function temDadosReinvestimento(r) {
  if (!r) return false;
  return !!r.ano || (r.camposQ4 && r.camposQ4.length > 0) ||
    r.valorEmprestimoDivida !== undefined || r.valorReinvestirSemCredito !== undefined || r.valorReinvestirSeguro !== undefined ||
    r.reinvestido24MesesAntes !== undefined || r.reinvestidoMais24MesesAntesSuspensao !== undefined ||
    r.reinvestidoAnoAlienacao !== undefined || r.reinvestidoAnoSeguinte !== undefined ||
    r.reinvestidoSegundoAnoSeguinte !== undefined || r.reinvestidoTerceiroAnoSeguinte !== undefined ||
    r.reinvestidoApos36MesesSuspensao !== undefined || r.reinvestidoSeguroAnoAlienacao !== undefined ||
    r.reinvestidoSeguroAnoSeguinte !== undefined;
}

function buildQuadro05AnexoG(q05) {
  if (!q05) return `<Quadro05/>`;

  const bloco1 = buildReinvestimentoAnexoG(q05.reinvestimento1, [5001, 1, 5005, 5006, 5012, 5007, 5015, 5008, 5009, 5010, 5011, 5016, 5013, 5014]);
  const identif1 = q05.reinvestimento1 && q05.reinvestimento1.identificacao;
  const bloco1AC = identif1 ? el("AnexoGq05AC1", identif1.freguesia) + el("AnexoGq05AC2", identif1.tipo) +
    el("AnexoGq05AC3", identif1.artigo) + el("AnexoGq05AC4", identif1.fracao) + el("AnexoGq05AC5", identif1.quotaParte) : "";

  const bloco2 = buildReinvestimentoAnexoG(q05.reinvestimento2, [5021, 2, 5025, 5026, 5036, 5027, 5039, 5028, 5029, 5030, 5031, 5040, 5037, 5038]);
  const identif2 = q05.reinvestimento2 && q05.reinvestimento2.identificacao;
  const bloco2AC = identif2 ? el("AnexoGq05AC6", identif2.freguesia) + el("AnexoGq05AC7", identif2.tipo) +
    el("AnexoGq05AC8", identif2.artigo) + el("AnexoGq05AC9", identif2.fracao) + el("AnexoGq05AC10", identif2.quotaParte) : "";

  const a2t01 = listaComLinhas("AnexoGq05A2T01", (q05.contratosSeguroFundo || []).map(c => ({
    CamposQuadro5A: c.campoQ5A, Titular: c.titular, Codigo: c.codigo, Ano: c.ano, Mes: c.mes, Valor: moeda(c.valor),
    NifPortugues: c.nifPortugues, Pais: c.pais, NumeroFiscalUE: c.numeroFiscalUE, Beneficiario: c.beneficiario
  })));

  const b = q05.amortizacaoEmprestimo || {};
  const temB = b.campoQ4 || b.anoEmprestimo || b.valorCapitalDivida !== undefined || b.valorAmortizacao !== undefined;
  const blocoB = temB
    ? el("AnexoGq05C5032", b.campoQ4) + el("AnexoGq05C5033", b.anoEmprestimo) +
      el("AnexoGq05C5034", b.valorCapitalDivida !== undefined ? moeda(b.valorCapitalDivida) : undefined) +
      el("AnexoGq05C5035", b.valorAmortizacao !== undefined ? moeda(b.valorAmortizacao) : undefined)
    : "";

  return `<Quadro05>` +
    bloco1 + bloco2 + bloco1AC + bloco2AC + a2t01 + blocoB +
    `</Quadro05>`;
}

function temDadosQuadro05AnexoG(q05) {
  if (!q05) return false;
  return temDadosReinvestimento(q05.reinvestimento1) || temDadosReinvestimento(q05.reinvestimento2) ||
    (q05.contratosSeguroFundo && q05.contratosSeguroFundo.length > 0) ||
    !!(q05.amortizacaoEmprestimo && (q05.amortizacaoEmprestimo.campoQ4 || q05.amortizacaoEmprestimo.anoEmprestimo ||
      q05.amortizacaoEmprestimo.valorCapitalDivida !== undefined || q05.amortizacaoEmprestimo.valorAmortizacao !== undefined));
}

// Anexo G, Quadro 9 (alienação onerosa de partes sociais e outros valores mobiliários,
// art.º 10.º, n.º 1, al. b), do CIRS). Códigos G01-G26. Nota: o campo do código da operação
// tem o nome "CodEncargos" no XML, apesar do rótulo no papel ser "Código da operação" —
// confirmado contra um exemplo real, tal como os restantes campos.
function buildQuadro09AnexoG(q09) {
  if (!q09) return `<Quadro09/>`;
  const linhas = q09.linhas || [];
  const microPequenas = q09.microPequenas || [];
  const neutralidadeFiscal = q09.neutralidadeFiscal || [];
  const permutaFusaoCisao = q09.permutaFusaoCisao || [];
  const recapitalizacao = q09.recapitalizacao || [];
  const egfUgf = q09.egfUgf || [];
  if (!linhas.length && !microPequenas.length && !neutralidadeFiscal.length &&
    !permutaFusaoCisao.length && !recapitalizacao.length && !egfUgf.length) {
    return `<Quadro09/>`;
  }

  const somaC01 = linhas.reduce((a, l) => a + (Number(l.valorRealizacao) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.valorAquisicao) || 0), 0);
  const somaC03 = linhas.reduce((a, l) => a + (Number(l.despesasEncargos) || 0), 0);

  const listaCampoNif = (container, itens) => listaComLinhas(container, itens.map(i => ({ CampoQ9: i.campoQ9, NIF: i.nif })));

  return `<Quadro09>` +
    listaComLinhas("AnexoGq09T01", linhas.map((l, idx) => ({
      NLinha: l.nlinha || (9001 + idx), Titular: l.titular, NIF: l.nif, CodEncargos: l.codigo,
      AnoRealizacao: l.anoRealizacao, MesRealizacao: l.mesRealizacao, DiaRealizacao: l.diaRealizacao, ValorRealizacao: moeda(l.valorRealizacao),
      AnoAquisicao: l.anoAquisicao, MesAquisicao: l.mesAquisicao, DiaAquisicao: l.diaAquisicao, ValorAquisicao: moeda(l.valorAquisicao),
      DespesasEncargos: moeda(l.despesasEncargos), PaisContraparte: l.paisContraparte,
      RespeitaValoresMobiliarios: l.respeitaValoresMobiliarios === undefined ? undefined : (l.respeitaValoresMobiliarios ? "S" : "N")
    }))) +
    (linhas.length ? el("AnexoGq09T01SomaC01", moeda(somaC01)) + el("AnexoGq09T01SomaC02", moeda(somaC02)) + el("AnexoGq09T01SomaC03", moeda(somaC03)) : "") +
    listaCampoNif("AnexoGq09AT01", microPequenas) +
    listaCampoNif("AnexoGq09BT01", neutralidadeFiscal) +
    listaComLinhas("AnexoGq09CT01", permutaFusaoCisao.map(c => ({
      Titular: c.titular, NIFEntidade: c.nifEntidade, Ano: c.ano, Mes: c.mes, Valor: moeda(c.valor)
    }))) +
    listaComLinhas("AnexoGq09DT01", recapitalizacao.map(d => ({
      CampoQ9: d.campoQ9, NIF: d.nif, Participacao: d.participacao
    }))) +
    listaCampoNif("AnexoGq09ET01", egfUgf) +
    `</Quadro09>`;
}

function temDadosQuadro09AnexoG(q09) {
  if (!q09) return false;
  return (q09.linhas && q09.linhas.length > 0) || (q09.microPequenas && q09.microPequenas.length > 0) ||
    (q09.neutralidadeFiscal && q09.neutralidadeFiscal.length > 0) || (q09.permutaFusaoCisao && q09.permutaFusaoCisao.length > 0) ||
    (q09.recapitalizacao && q09.recapitalizacao.length > 0) || (q09.egfUgf && q09.egfUgf.length > 0);
}

// Anexo G, Quadro 11 (organismos de investimento alternativo imobiliário — alienação e
// resgate/liquidação de UP's e de participações sociais, regime aplicável a partir de 1 de
// julho de 2015). Códigos G40-G45. Nenhum dos dois grupos tem linha de soma (confirmado
// contra um exemplo real).
function buildQuadro11AnexoG(q11) {
  if (!q11) return `<Quadro11/>`;
  const grupoA = q11.grupoA || [];
  const grupoB = q11.grupoB || [];
  if (!grupoA.length && !grupoB.length) return `<Quadro11/>`;
  return `<Quadro11>` +
    listaComLinhas("AnexoGq11AT01", grupoA.map(l => ({
      Titular: l.titular, NIFEntidadeEmitente: l.nifEntidadeEmitente, Codigo: l.codigo,
      AnoRealizacao: l.anoRealizacao, MesRealizacao: l.mesRealizacao, DiaRealizacao: l.diaRealizacao, ValorRealizacao: moeda(l.valorRealizacao),
      AnoAquisicao: l.anoAquisicao, MesAquisicao: l.mesAquisicao, DiaAquisicao: l.diaAquisicao, ValorAquisicao: moeda(l.valorAquisicao),
      DespesasEncargos: moeda(l.despesasEncargos)
    }))) +
    listaComLinhas("AnexoGq11BT01", grupoB.map(l => ({
      Titular: l.titular, NIFEntidadeEmitente: l.nifEntidadeEmitente, Codigo: l.codigo,
      Rendimento: moeda(l.rendimento), RetencoesFonte: moeda(l.retencoesFonte), NIFEntidadeRetentora: l.nifEntidadeRetentora
    }))) +
    `</Quadro11>`;
}

// Anexo G, Quadro 12 (perda da qualidade de residente em território português, art.º
// 10.º-A do CIRS). Indicadores A (regimes de neutralidade fiscal na aquisição das partes
// sociais), B (mais/menos-valias dessas partes sociais), C (local da transferência e
// modalidade de pagamento). Campos C09/C10 (código do país UE/EEE ou outro) confirmados;
// campo B11 (modalidade de pagamento 1=imediato/2=diferido/3=fracionado, um único campo
// para os 3 valores possíveis, por analogia com o padrão do Q11B01 do Rosto) extrapolado —
// não totalmente confirmado. Restantes campos confirmados contra um exemplo real.
function buildQuadro12AnexoG(q12) {
  if (!q12) return `<Quadro12/>`;
  const linhas = q12.partesSociais || [];
  const temIndicadores = q12.permutaPartesSociais !== undefined || q12.fusaoOuCisao !== undefined ||
    q12.entradaPatrimonio !== undefined || q12.decorridos5Anos !== undefined;
  if (!temIndicadores && !linhas.length && q12.paisTransferenciaUE === undefined &&
    q12.paisTransferenciaOutro === undefined && q12.modalidadePagamento === undefined) {
    return `<Quadro12/>`;
  }

  const somaC01 = linhas.reduce((a, l) => a + (Number(l.valorRealizacao) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.valorAquisicao) || 0), 0);
  const somaC03 = linhas.reduce((a, l) => a + (Number(l.despesasEncargos) || 0), 0);

  return `<Quadro12>` +
    el("AnexoGq12B01", q12.permutaPartesSociais === undefined ? undefined : (q12.permutaPartesSociais ? "S" : "N")) +
    el("AnexoGq12B03", q12.fusaoOuCisao === undefined ? undefined : (q12.fusaoOuCisao ? "S" : "N")) +
    el("AnexoGq12B05", q12.entradaPatrimonio === undefined ? undefined : (q12.entradaPatrimonio ? "S" : "N")) +
    el("AnexoGq12B07", q12.decorridos5Anos === undefined ? undefined : (q12.decorridos5Anos ? "S" : "N")) +
    listaComLinhas("AnexoGq12BT01", linhas.map(l => ({
      Titular: l.titular, NIFEntidadeEmitente: l.nifEntidadeEmitente, NTitulos: l.numeroTitulos, CapitalSocial: l.capitalSocial,
      AnoRealizacao: l.anoRealizacao, MesRealizacao: l.mesRealizacao, ValorRealizacao: moeda(l.valorRealizacao),
      AnoAquisicao: l.anoAquisicao, MesAquisicao: l.mesAquisicao, ValorAquisicao: moeda(l.valorAquisicao),
      DespesasEncargos: moeda(l.despesasEncargos)
    }))) +
    (linhas.length ? el("AnexoGq12BT01SomaC01", moeda(somaC01)) + el("AnexoGq12BT01SomaC02", moeda(somaC02)) + el("AnexoGq12BT01SomaC03", moeda(somaC03)) : "") +
    el("AnexoGq12C09", q12.paisTransferenciaUE) +
    el("AnexoGq12C10", q12.paisTransferenciaOutro) +
    el("AnexoGq12B11", q12.modalidadePagamento) +
    `</Quadro12>`;
}

function temDadosQuadro12AnexoG(q12) {
  if (!q12) return false;
  return q12.permutaPartesSociais !== undefined || q12.fusaoOuCisao !== undefined ||
    q12.entradaPatrimonio !== undefined || q12.decorridos5Anos !== undefined ||
    (q12.partesSociais && q12.partesSociais.length > 0) ||
    q12.paisTransferenciaUE !== undefined || q12.paisTransferenciaOutro !== undefined || q12.modalidadePagamento !== undefined;
}

// Anexo G, Quadro 14 (outros incrementos patrimoniais, art.º 9.º, n.º 1, als. b), c) e e),
// do CIRS). Códigos G61-G63. Quadros 14A.1 (incrementos de anos anteriores, regime do n.º 1
// do art.º 74.º) e 14A.2 (opção pelo regime do n.º 3 do art.º 74.º) usam os mesmos nomes de
// campo (Quadro/NLinha/AnoRendimentos/Rendimento[/Retencoes]) já confirmados no Quadro 5 do
// Anexo E. Nomes de campo confirmados contra um exemplo real.
function buildQuadro14AnexoG(q14) {
  if (!q14) return `<Quadro14/>`;
  const linhas = q14.linhas || [];
  const anosAnteriores1 = q14.anosAnteriores1 || [];
  const anosAnteriores2 = q14.anosAnteriores2 || [];
  if (!linhas.length && !anosAnteriores1.length && !anosAnteriores2.length) return `<Quadro14/>`;

  const somaC01 = linhas.reduce((a, l) => a + (Number(l.rendimento) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.retencoes) || 0), 0);

  return `<Quadro14>` +
    listaComLinhas("AnexoGq14T01", linhas.map((l, idx) => ({
      NLinha: l.nlinha || (14001 + idx), CodigoOperacao: l.codigoOperacao, Titular: l.titular,
      Rendimento: moeda(l.rendimento), Retencoes: moeda(l.retencoes), NIFEntidadeRetentora: l.nifEntidadeRetentora
    }))) +
    (linhas.length ? el("AnexoGq14T01SomaC01", moeda(somaC01)) + el("AnexoGq14T01SomaC02", moeda(somaC02)) : "") +
    listaComLinhas("AnexoGq14AT01", anosAnteriores1.map(l => ({
      Quadro: l.quadro || "Q14", NLinha: l.nlinha, AnoRendimentos: l.anoRendimentos, Rendimento: moeda(l.rendimento), Nanos: l.nanos
    }))) +
    listaComLinhas("AnexoGq14AT02", anosAnteriores2.map(l => ({
      Quadro: l.quadro || "Q14", NLinha: l.nlinha, AnoRendimentos: l.anoRendimentos, Rendimento: moeda(l.rendimento), Retencoes: moeda(l.retencoes)
    }))) +
    `</Quadro14>`;
}

function temDadosQuadro14AnexoG(q14) {
  if (!q14) return false;
  return (q14.linhas && q14.linhas.length > 0) || (q14.anosAnteriores1 && q14.anosAnteriores1.length > 0) ||
    (q14.anosAnteriores2 && q14.anosAnteriores2.length > 0);
}

// Anexo G, Quadro 6 (alienação onerosa da propriedade intelectual, art.º 10.º, n.º 1, al. c),
// do CIRS). Nomes de campo confirmados contra um exemplo real.
function buildQuadro06AnexoG(linhas) {
  if (!linhas || !linhas.length) return `<Quadro06/>`;
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.valorRealizacao) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.valorAquisicao) || 0), 0);
  const somaC03 = linhas.reduce((a, l) => a + (Number(l.despesasEncargos) || 0), 0);
  return `<Quadro06>` +
    listaComLinhas("AnexoGq06T01", linhas.map(l => ({
      Titular: l.titular, ValorRealizacao: moeda(l.valorRealizacao), ValorAquisicao: moeda(l.valorAquisicao),
      DespesasEncargos: moeda(l.despesasEncargos)
    }))) +
    el("AnexoGq06T01SomaC01", moeda(somaC01)) + el("AnexoGq06T01SomaC02", moeda(somaC02)) + el("AnexoGq06T01SomaC03", moeda(somaC03)) +
    `</Quadro06>`;
}

// Anexo G, Quadro 7 (cessão onerosa de posições contratuais ou outros direitos relativos a
// bens imóveis e cessão onerosa de direitos sobre estruturas fiduciárias, art.º 10.º, n.º 1,
// als. d) e j), do CIRS). Códigos da operação: G71 (posições contratuais), G72 (estruturas
// fiduciárias). Nomes de campo confirmados contra um exemplo real.
function buildQuadro07AnexoG(linhas) {
  if (!linhas || !linhas.length) return `<Quadro07/>`;
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.valorRealizacao) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.valorAquisicao) || 0), 0);
  return `<Quadro07>` +
    listaComLinhas("AnexoGq07T01", linhas.map(l => ({
      Titular: l.titular, CodOperacao: l.codOperacao, ValorRealizacao: moeda(l.valorRealizacao), ValorAquisicao: moeda(l.valorAquisicao)
    }))) +
    el("AnexoGq07T01SomaC01", moeda(somaC01)) + el("AnexoGq07T01SomaC02", moeda(somaC02)) +
    `</Quadro07>`;
}

// Anexo G, Quadro 8 (cessão onerosa de créditos, prestações acessórias e prestações
// suplementares, art.º 10.º, n.º 1, al. h), do CIRS). Nomes de campo confirmados contra um
// exemplo real.
function buildQuadro08AnexoG(linhas) {
  if (!linhas || !linhas.length) return `<Quadro08/>`;
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.importanciaRecebida) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.valor) || 0), 0);
  return `<Quadro08>` +
    listaComLinhas("AnexoGq08T01", linhas.map(l => ({
      Titular: l.titular, ImportanciaRecebida: moeda(l.importanciaRecebida), Valor: moeda(l.valor)
    }))) +
    el("AnexoGq08T01SomaC01", moeda(somaC01)) + el("AnexoGq08T01SomaC02", moeda(somaC02)) +
    `</Quadro08>`;
}

// Anexo G, Quadro 10 (organismos de investimento coletivo - resgate e liquidação de UP's e
// de participações sociais, opção pelo englobamento). Códigos G30-G35 conforme instruções.
// Não tem linha de soma (confirmado contra um exemplo real).
function buildQuadro10AnexoG(linhas) {
  if (!linhas || !linhas.length) return `<Quadro10/>`;
  return `<Quadro10>` +
    listaComLinhas("AnexoGq10T01", linhas.map(l => ({
      Titular: l.titular, NIFEntidadeEmitente: l.nifEntidadeEmitente, Codigo: l.codigo,
      Rendimento: moeda(l.rendimento), RetencoesFonte: moeda(l.retencoesFonte), NIFEntidadeRetentora: l.nifEntidadeRetentora
    }))) +
    `</Quadro10>`;
}

// Anexo G, Quadro 13 (instrumentos financeiros derivados, warrants autónomos e certificados,
// art.º 10.º, n.º 1, als. e) a g), do CIRS). Códigos G51-G54. Nomes de campo confirmados
// contra um exemplo real.
function buildQuadro13AnexoG(linhas) {
  if (!linhas || !linhas.length) return `<Quadro13/>`;
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.rendimentoLiquido) || 0), 0);
  return `<Quadro13>` +
    listaComLinhas("AnexoGq13T01", linhas.map(l => ({
      CodigoOperacao: l.codigoOperacao, Titular: l.titular, RendimentoLiquido: moeda(l.rendimentoLiquido), PaisContraparte: l.paisContraparte
    }))) +
    el("AnexoGq13T01SomaC01", moeda(somaC01)) +
    `</Quadro13>`;
}

// Anexo G, Quadro 16 (pagamentos por conta). Não tem linha de soma (confirmado contra um
// exemplo real).
function buildQuadro16AnexoG(linhas) {
  if (!linhas || !linhas.length) return `<Quadro16/>`;
  return `<Quadro16>` +
    listaComLinhas("AnexoGq16T01", linhas.map(l => ({ Titular: l.titular, Valor: moeda(l.valor) }))) +
    `</Quadro16>`;
}

// Anexo G, Quadro 17 (informações complementares — total dos rendimentos obtidos no
// estrangeiro por não residentes que assinalaram Q8B.C04 do rosto e preencheram o Q4 ou Q7).
function buildQuadro17AnexoG(totalEstrangeiro) {
  if (totalEstrangeiro === undefined) return `<Quadro17/>`;
  return `<Quadro17>${el("AnexoGq17C01", moeda(totalEstrangeiro))}</Quadro17>`;
}

// Anexo G, Quadro 15 (opção pelo englobamento dos rendimentos incluídos nos Quadros 6, 8,
// 9, 12, 13 e 18, e dos imóveis recuperados/reabilitação do Q4A e EGF/UGF do Q4C). Nome de
// campo confirmado contra um exemplo real.
function buildQuadro15AnexoG(optaEnglobamento) {
  if (optaEnglobamento === undefined) return `<Quadro15/>`;
  return `<Quadro15>${el("AnexoGq15B01", optaEnglobamento ? "S" : "N")}</Quadro15>`;
}

const ANEXOG_Q18_CAMPOS = [
  ["nlinha", "NLinha"], ["titular", "Titular"], ["nifPortugues", "NIFPortugues"], ["codPaisEntGestora", "CodPaisEntGestora"],
  ["anoRealizacao", "AnoRealizacao"], ["mesRealizacao", "MesRealizacao"], ["diaRealizacao", "DiaRealizacao"], ["valorRealizacao", "ValorRealizacao"],
  ["anoAquisicao", "AnoAquisicao"], ["mesAquisicao", "MesAquisicao"], ["diaAquisicao", "DiaAquisicao"], ["valorAquisicao", "ValorAquisicao"],
  ["despesasEncargos", "DespesasEncargos"], ["codPaisContraparte", "CodPaisContraparte"]
];

function buildGrupoQuadro18AnexoG(container, linhas, base) {
  return listaComLinhas(container, linhas.map((l, idx) => {
    const campos = {};
    ANEXOG_Q18_CAMPOS.forEach(([chave, tag]) => {
      if (tag === "NLinha") campos.NLinha = l.nlinha || (base + idx);
      else if (tag === "ValorRealizacao" || tag === "ValorAquisicao" || tag === "DespesasEncargos") campos[tag] = moeda(l[chave]);
      else campos[tag] = l[chave];
    });
    return campos;
  }));
}

// Anexo G, Quadro 18 (alienação onerosa de criptoativos que não constituam valores
// mobiliários): Grupo A (detidos < 365 dias ou perda de qualidade de residente), Grupo B
// (uma das partes não residente, fora da UE/EEE, sem ADT aplicável). Nomes de campo
// confirmados contra um exemplo real.
function buildQuadro18AnexoG(q18) {
  if (!q18) return `<Quadro18/>`;
  const grupoA = q18.grupoA || [];
  const grupoB = q18.grupoB || [];
  if (!grupoA.length && !grupoB.length) return `<Quadro18/>`;

  const somaA1 = grupoA.reduce((a, l) => a + (Number(l.valorRealizacao) || 0), 0);
  const somaA2 = grupoA.reduce((a, l) => a + (Number(l.valorAquisicao) || 0), 0);
  const somaA3 = grupoA.reduce((a, l) => a + (Number(l.despesasEncargos) || 0), 0);
  const somaB1 = grupoB.reduce((a, l) => a + (Number(l.valorRealizacao) || 0), 0);
  const somaB2 = grupoB.reduce((a, l) => a + (Number(l.valorAquisicao) || 0), 0);
  const somaB3 = grupoB.reduce((a, l) => a + (Number(l.despesasEncargos) || 0), 0);

  return `<Quadro18>` +
    buildGrupoQuadro18AnexoG("AnexoGq18AT01", grupoA, 18001) +
    (grupoA.length ? el("AnexoGq18AT01SomaC01", moeda(somaA1)) + el("AnexoGq18AT01SomaC02", moeda(somaA2)) + el("AnexoGq18AT01SomaC03", moeda(somaA3)) : "") +
    buildGrupoQuadro18AnexoG("AnexoGq18BT01", grupoB, 18501) +
    (grupoB.length ? el("AnexoGq18BT01SomaC01", moeda(somaB1)) + el("AnexoGq18BT01SomaC02", moeda(somaB2)) + el("AnexoGq18BT01SomaC03", moeda(somaB3)) : "") +
    `</Quadro18>`;
}

// Anexo G, Quadro 19 (transmissão onerosa de terrenos para construção ou de imóveis
// habitacionais não destinados a habitação própria e permanente — amortização de capital
// em dívida a crédito à habitação destinada a HPP do sujeito passivo, agregado ou
// descendentes, Lei n.º 56/2023). Não tem linha de soma (confirmado contra um exemplo real).
function buildQuadro19AnexoG(linhas) {
  if (!linhas || !linhas.length) return `<Quadro19/>`;
  return `<Quadro19>` +
    listaComLinhas("AnexoGq19T01", linhas.map((l, idx) => ({
      NLinha: l.nlinha || (19001 + idx), CamposQuadro4: l.campoQ4, ValorAmortEmprestimo: moeda(l.valorAmortEmprestimo),
      Titular: l.titular, NIFDescendente: l.nifDescendente, ValorAmortizacao: moeda(l.valorAmortizacao),
      AnoAmortizacao: l.anoAmortizacao, MesAmortizacao: l.mesAmortizacao, DiaAmortizacao: l.diaAmortizacao,
      Freguesia: l.freguesia, TipoPredio: l.tipoPredio, Artigo: l.artigo, Fraccao: l.fraccao, QuotaParte: l.quotaParte
    }))) +
    `</Quadro19>`;
}

function buildAnexoG(model) {
  const { ano, nifA, nifB, tributacaoConjunta } = model.agregado;
  const g = model.anexoG || {};
  const pass = model.anexoGPassthrough || {};
  const quadro03 = tributacaoConjunta
    ? `<Quadro03>${el("AnexoGq03C01", nifA)}${el("AnexoGq03C02", nifB)}</Quadro03>`
    : `<Quadro03>${el("AnexoGq03C01", nifA)}</Quadro03>`;

  const quadro04 = temDadosQuadro04AnexoG(g.quadro04)
    ? buildQuadro04AnexoG(g.quadro04)
    : (pass.Quadro04 || `<Quadro04/>`);

  const quadro05 = temDadosQuadro05AnexoG(g.quadro05)
    ? buildQuadro05AnexoG(g.quadro05)
    : (pass.Quadro05 || `<Quadro05/>`);

  const quadro06 = (g.quadro06 && g.quadro06.length > 0) ? buildQuadro06AnexoG(g.quadro06) : (pass.Quadro06 || `<Quadro06/>`);
  const quadro07 = (g.quadro07 && g.quadro07.length > 0) ? buildQuadro07AnexoG(g.quadro07) : (pass.Quadro07 || `<Quadro07/>`);
  const quadro08 = (g.quadro08 && g.quadro08.length > 0) ? buildQuadro08AnexoG(g.quadro08) : (pass.Quadro08 || `<Quadro08/>`);
  const quadro10 = (g.quadro10 && g.quadro10.length > 0) ? buildQuadro10AnexoG(g.quadro10) : (pass.Quadro10 || `<Quadro10/>`);
  const quadro13 = (g.quadro13 && g.quadro13.length > 0) ? buildQuadro13AnexoG(g.quadro13) : (pass.Quadro13 || `<Quadro13/>`);
  const quadro16 = (g.quadro16 && g.quadro16.length > 0) ? buildQuadro16AnexoG(g.quadro16) : (pass.Quadro16 || `<Quadro16/>`);
  const quadro17 = g.quadro17TotalEstrangeiro !== undefined ? buildQuadro17AnexoG(g.quadro17TotalEstrangeiro) : (pass.Quadro17 || `<Quadro17/>`);
  const quadro15 = g.quadro15OptaEnglobamento !== undefined ? buildQuadro15AnexoG(g.quadro15OptaEnglobamento) : (pass.Quadro15 || `<Quadro15/>`);
  const quadro18 = (g.quadro18 && ((g.quadro18.grupoA && g.quadro18.grupoA.length) || (g.quadro18.grupoB && g.quadro18.grupoB.length)))
    ? buildQuadro18AnexoG(g.quadro18)
    : (pass.Quadro18 || `<Quadro18/>`);
  const quadro19 = (g.quadro19 && g.quadro19.length > 0) ? buildQuadro19AnexoG(g.quadro19) : (pass.Quadro19 || `<Quadro19/>`);
  const quadro09 = temDadosQuadro09AnexoG(g.quadro09) ? buildQuadro09AnexoG(g.quadro09) : (pass.Quadro09 || `<Quadro09/>`);
  const quadro11 = (g.quadro11 && ((g.quadro11.grupoA && g.quadro11.grupoA.length) || (g.quadro11.grupoB && g.quadro11.grupoB.length)))
    ? buildQuadro11AnexoG(g.quadro11)
    : (pass.Quadro11 || `<Quadro11/>`);
  const quadro12 = temDadosQuadro12AnexoG(g.quadro12) ? buildQuadro12AnexoG(g.quadro12) : (pass.Quadro12 || `<Quadro12/>`);
  const quadro14 = temDadosQuadro14AnexoG(g.quadro14) ? buildQuadro14AnexoG(g.quadro14) : (pass.Quadro14 || `<Quadro14/>`);

  return `<AnexoG>` +
    `<Quadro02>${el("AnexoGq02C01", ano)}</Quadro02>` +
    quadro03 +
    quadro04 +
    quadro05 +
    quadro06 +
    quadro07 +
    quadro08 +
    quadro09 +
    quadro10 +
    quadro11 +
    quadro12 +
    quadro13 +
    quadro14 +
    quadro15 +
    quadro16 +
    quadro17 +
    quadro18 +
    quadro19 +
    `</AnexoG>`;
}

// Anexos ainda não mapeados em detalhe (Fase 3+): emite apenas o cabeçalho ano+NIF,
// tal como observado nos exemplos fornecidos, mantendo o esqueleto vazio nos restantes quadros.
function buildAnexoEsqueleto(nomeAnexo, prefixo, model, quadrosVazios, temC02) {
  const { ano, nifA, nifB, tributacaoConjunta } = model.agregado;
  const camposQ03 = temC02 && tributacaoConjunta
    ? `${el(`${prefixo}q03C01`, nifA)}${el(`${prefixo}q03C02`, nifB)}`
    : el(`${prefixo}q03C01`, nifA);

  return `<${nomeAnexo}>` +
    `<Quadro02>${el(`${prefixo}q02C01`, ano)}</Quadro02>` +
    `<Quadro03>${camposQ03}</Quadro03>` +
    quadrosVazios.map(q => `<Quadro${q}/>`).join("") +
    `</${nomeAnexo}>`;
}

// Códigos dos quadros 4A/4B/4C, pela ordem em que aparecem no formulário em papel
// (não é ordem numérica — ex: 459 aparece antes de 454 no quadro 4B).
const ANEXOB_CODIGOS_4A = [401, 419, 420, 421, 402, 415, 416, 417, 403, 404, 422, 405, 406, 407, 408, 409, 418, 410, 411, 412, 413, 414];
const ANEXOB_CODIGOS_4B = [451, 452, 459, 453, 454, 455, 456, 457, 460, 458];
const ANEXOB_CODIGOS_4C = [481, 482];

// Quadro 7A do Anexo B (encargos em caso de opção pela categoria A, ou ato isolado
// > €200.000): coluna esquerda = rendimentos profissionais/comerciais/industriais
// (soma em SomaC01), coluna direita = rendimentos agrícolas/silvícolas/pecuários
// (soma em SomaC02). Nomes de campo e ordem confirmados contra um exemplo real.
const ANEXOB_Q07_CAMPOS_PROF = [701, 703, 705, 707, 709, 711, 713, 715, 717, 719, 721];
const ANEXOB_Q07_CAMPOS_AGRICOLA = [702, 704, 706, 708, 710, 712, 714, 716, 718, 720, 722];
const ANEXOB_Q07_TODOS = [701, 702, 703, 704, 705, 706, 707, 708, 709, 710, 711, 712, 713, 714, 715, 716, 717, 718, 719, 720, 721, 722];

function moeda(v) {
  return Number(v || 0).toFixed(2);
}

// Nomes de campo confirmados contra um exemplo real (todos os campos 701-722, mesmo a
// 0,00, são emitidos assim que o quadro está "ativo" — não há omissão condicional como
// no quadro 4).
function buildQuadro07(q07) {
  if (!q07) return `<Quadro07/>`;
  const despesas = q07.despesas || {};
  const somaProf = ANEXOB_Q07_CAMPOS_PROF.reduce((acc, c) => acc + (Number(despesas[c]) || 0), 0);
  const somaAgricola = ANEXOB_Q07_CAMPOS_AGRICOLA.reduce((acc, c) => acc + (Number(despesas[c]) || 0), 0);

  const entidadesSS = listaComLinhas("AnexoBq07BT01", (q07.entidadesSS || []).map(e => ({
    NIFEntidades: e.nif, Valor: moeda(e.valor)
  })));
  const seguros = listaComLinhas("AnexoBq07CT01", (q07.segurosDesgasteRapido || []).map(s => ({
    ProfissaoCodigo: s.profissaoCodigo, Valor: moeda(s.valor), NIFPortugues: s.nifPortugues,
    Pais: s.pais, NumeroFiscalUE: s.numeroFiscalUE
  })));
  const predios = listaComLinhas("AnexoBq07DT01", (q07.prediosArt41 || []).map(p => ({
    Freguesia: p.freguesia, Tipo: p.tipo, Artigo: p.artigo, Fraccao: p.fraccao, QuotaParte: p.quotaParte,
    ValorRendimentoPCI: moeda(p.valorPCI), ValorRendimentoASP: moeda(p.valorASP)
  })));

  return `<Quadro07>` +
    ANEXOB_Q07_TODOS.map(c => el(`AnexoBq07C${c}`, moeda(despesas[c]))).join("") +
    el("AnexoBq07SomaC01", moeda(somaProf)) +
    el("AnexoBq07SomaC02", moeda(somaAgricola)) +
    entidadesSS + seguros + predios +
    (q07.anosSilvicolasPlurianual ? el("AnexoBq07C781", q07.anosSilvicolasPlurianual) : "") +
    `</Quadro07>`;
}

// Quadro 17 do Anexo B (despesas e encargos, art.º 31.º n.ºs 2 e 13 do CIRS): 17A/17B
// confirmados contra um exemplo real. 17C (declarar despesas com pessoal/rendas/outras em
// alternativa aos valores comunicados à AT, campos 17051-17054 e respetiva SOMA) e 17D
// (rendas de imóveis afetas à atividade) não apareciam preenchidos nesse exemplo (a opção
// 17C estava em "Não") — nomes de campo extrapolados do mesmo padrão do 17A/17B, por
// confirmar quando se tiver um exemplo com a opção "Sim".
function buildQuadro17(q17) {
  if (!q17) return `<Quadro17/>`;

  const temA = q17.contribuicoesSS !== undefined && q17.contribuicoesSS !== "";
  const temB = q17.importacoesIntracomunitarias !== undefined && q17.importacoesIntracomunitarias !== "";
  const soma17A = (temA ? Number(q17.contribuicoesSS) : 0) + (temB ? Number(q17.importacoesIntracomunitarias) : 0);

  const entidadesSS = listaComLinhas("AnexoBq17BT01", (q17.entidadesSS || []).map(e => ({
    CampoQ17A: "17001", NIF: e.nif, Valor: moeda(e.valor)
  })));

  const optaAlternativa = !!q17.optaDespesasAlternativa;
  const camposAlternativa = optaAlternativa
    ? el("AnexoBq17C17051", moeda(q17.despesasPessoal)) +
      el("AnexoBq17C17052", moeda(q17.rendasImoveis)) +
      el("AnexoBq17C17053", moeda(q17.outrasDespesasParcial)) +
      el("AnexoBq17C17054", moeda(q17.outrasDespesasTotal)) +
      el("AnexoBq17SomaC02", moeda(
        (Number(q17.despesasPessoal) || 0) + (Number(q17.rendasImoveis) || 0) +
        (Number(q17.outrasDespesasParcial) || 0) + (Number(q17.outrasDespesasTotal) || 0)
      ))
    : "";

  const rendasAfetas = listaComLinhas("AnexoBq17DT01", (q17.rendasImoveisAfetas || []).map(r => ({
    NIF: r.nif, Valor: moeda(r.valor),
    AfetacaoParcial: r.afetacaoParcial ? "true" : undefined,
    AfetacaoTotal: r.afetacaoTotal ? "true" : undefined
  })));

  return `<Quadro17>` +
    (temA ? el("AnexoBq17C17001", moeda(q17.contribuicoesSS)) : "") +
    (temB ? el("AnexoBq17C17002", moeda(q17.importacoesIntracomunitarias)) : "") +
    el("AnexoBq17SomaC01", moeda(soma17A)) +
    entidadesSS +
    el("AnexoBq17B01", optaAlternativa ? "S" : "N") +
    camposAlternativa +
    rendasAfetas +
    `</Quadro17>`;
}

function temDadosQuadro07(q07) {
  if (!q07) return false;
  const despesas = q07.despesas || {};
  return Object.values(despesas).some(v => Number(v) > 0) ||
    (q07.entidadesSS && q07.entidadesSS.length > 0) ||
    (q07.segurosDesgasteRapido && q07.segurosDesgasteRapido.length > 0) ||
    (q07.prediosArt41 && q07.prediosArt41.length > 0) ||
    !!q07.anosSilvicolasPlurianual;
}

function temDadosQuadro17(q17) {
  if (!q17) return false;
  return q17.contribuicoesSS !== undefined && q17.contribuicoesSS !== "" ||
    q17.importacoesIntracomunitarias !== undefined && q17.importacoesIntracomunitarias !== "" ||
    (q17.entidadesSS && q17.entidadesSS.length > 0) ||
    !!q17.optaDespesasAlternativa ||
    (q17.rendasImoveisAfetas && q17.rendasImoveisAfetas.length > 0);
}

// Quadro 8 do Anexo B (alienação/desafetação/afetação de direitos reais sobre bens
// imóveis): nomes de campo confirmados contra um exemplo real. Só cobre a captura/
// exportação dos dados — não afeta o cálculo de mais-valias na estimativa (regras
// próprias e complexas do art.º 44.º e seguintes do CIRS, ainda por implementar).
function buildQuadro08AnexoB(q08) {
  if (!q08) return `<Quadro08/>`;

  const at01 = listaComLinhas("AnexoBq08AT01", (q08.imoveisAlienados || []).map(p => ({
    Freguesia: p.freguesia, Tipo: p.tipo, Artigo: p.artigo, Fraccao: p.fraccao, QuotaParte: p.quotaParte,
    Codigo: p.codigo, AnoVendaDesafetacaoAfetacao: p.ano, MesVendaDesafetacaoAfetacao: p.mes,
    DiaVendaDesafetacaoAfetacao: p.dia, ValorVendaDesafetacaoAfetacao: moeda(p.valor),
    CampoQ4: p.campoQ4, ValorDefinitivo: p.valorDefinitivo !== undefined && p.valorDefinitivo !== "" ? moeda(p.valorDefinitivo) : undefined,
    Art139CIRC: p.art139circ ? "true" : undefined
  })));
  const somaAT01C01 = (q08.imoveisAlienados || []).reduce((a, p) => a + (Number(p.valor) || 0), 0);
  const somaAT01C02 = (q08.imoveisAlienados || []).reduce((a, p) => a + (Number(p.valorDefinitivo) || 0), 0);

  const bt01 = listaComLinhas("AnexoBq08BT01", (q08.imoveisRegimeTransitorio || []).map(p => ({
    Freguesia: p.freguesia, Tipo: p.tipo, Artigo: p.artigo, Fracao: p.fracao, QuotaParte: p.quotaParte,
    Codigo: p.codigo, AnoAfetacao: p.ano, MesAfetacao: p.mes, DiaAfetacao: p.dia
  })));

  const ct01 = listaComLinhas("AnexoBq08CT01", (q08.imoveisAlienados2021 || []).map(p => ({
    Freguesia: p.freguesia, Tipo: p.tipo, Artigo: p.artigo, Fracao: p.fracao, QuotaParte: p.quotaParte,
    AnoVenda: p.ano, MesVenda: p.mes, DiaVenda: p.dia, ValorVenda: moeda(p.valor),
    CampoQ4: p.campoQ4, ValorDefinitivo: p.valorDefinitivo !== undefined && p.valorDefinitivo !== "" ? moeda(p.valorDefinitivo) : undefined,
    Art139CIRC: p.art139circ ? "true" : undefined
  })));
  const somaCT01C01 = (q08.imoveisAlienados2021 || []).reduce((a, p) => a + (Number(p.valor) || 0), 0);
  const somaCT01C02 = (q08.imoveisAlienados2021 || []).reduce((a, p) => a + (Number(p.valorDefinitivo) || 0), 0);

  const ct02 = listaComLinhas("AnexoBq08CT02", (q08.imoveisDesafetadosAfetados2021 || []).map(p => ({
    Freguesia: p.freguesia, Tipo: p.tipo, Artigo: p.artigo, Fracao: p.fracao, QuotaParte: p.quotaParte,
    Codigo: p.codigo, AnoDesafetacaoAfetacao: p.ano, MesDesafetacaoAfetacao: p.mes, DiaDesafetacaoAfetacao: p.dia
  })));

  return `<Quadro08>` +
    el("AnexoBq08B01", q08.houveAlienacaoImoveis ? "S" : "N") +
    el("AnexoBq08B03", q08.houveAfetacaoImoveis ? "S" : "N") +
    at01 +
    ((q08.imoveisAlienados || []).length ? el("AnexoBq08AT01SomaC01", moeda(somaAT01C01)) + el("AnexoBq08AT01SomaC02", moeda(somaAT01C02)) : "") +
    el("AnexoBq08B05", q08.imoveisAfetos2021 ? "S" : "N") +
    el("AnexoBq08B07", q08.optaRegimeTransitorio ? "S" : "N") +
    bt01 +
    el("AnexoBq08B09", q08.houveAlienacao2021 ? "S" : "N") +
    ct01 +
    ((q08.imoveisAlienados2021 || []).length ? el("AnexoBq08CT01SomaC01", moeda(somaCT01C01)) + el("AnexoBq08CT01SomaC02", moeda(somaCT01C02)) : "") +
    el("AnexoBq08B11", q08.houveDesafetacao2021 ? "S" : "N") +
    el("AnexoBq08B13", q08.houveAfetacao2021 ? "S" : "N") +
    ct02 +
    `</Quadro08>`;
}

function temDadosQuadro08AnexoB(q08) {
  if (!q08) return false;
  return !!q08.houveAlienacaoImoveis || !!q08.houveAfetacaoImoveis || !!q08.imoveisAfetos2021 ||
    !!q08.optaRegimeTransitorio || !!q08.houveAlienacao2021 || !!q08.houveDesafetacao2021 || !!q08.houveAfetacao2021 ||
    (q08.imoveisAlienados && q08.imoveisAlienados.length > 0) ||
    (q08.imoveisRegimeTransitorio && q08.imoveisRegimeTransitorio.length > 0) ||
    (q08.imoveisAlienados2021 && q08.imoveisAlienados2021.length > 0) ||
    (q08.imoveisDesafetadosAfetados2021 && q08.imoveisDesafetadosAfetados2021.length > 0);
}

// Quadro 9 do Anexo B (mais-valias — concretização do reinvestimento do valor de
// realização): nomes de campo confirmados contra um exemplo real.
function buildQuadro09AnexoB(q09) {
  if (!q09 || !(q09.linhas || []).length) return `<Quadro09/>`;
  return `<Quadro09>` +
    listaComLinhas("AnexoBq09T01", q09.linhas.map(l => ({
      AtivosFixosTangiveis: moeda(l.ativosFixosTangiveis), AtivosIntangiveis: moeda(l.ativosIntangiveis),
      AtivosBiologicosNaoConsumiveis: moeda(l.ativosBiologicosNaoConsumiveis)
    }))) +
    `</Quadro09>`;
}

function temDadosQuadro09AnexoB(q09) {
  return !!(q09 && q09.linhas && q09.linhas.length > 0);
}

// Quadro 10 do Anexo B (partes sociais adquiridas ao abrigo do regime de neutralidade
// fiscal): nomes de campo confirmados contra um exemplo real, exceto o mapeamento
// completo de "modalidade de pagamento" (10C) — só se confirmou o valor 1 = imediato
// (campo07 do papel); 2 = diferido e 3 = fracionado são extrapolados por analogia (a
// ordem em que aparecem no formulário), não confirmados.
const ANEXOB_Q10_MODALIDADE = { imediato: 1, diferido: 2, fracionado: 3 };

function buildQuadro10AnexoB(q10) {
  if (!q10) return `<Quadro10/>`;
  const partesSociais = q10.partesSociais || [];
  const somaC01 = partesSociais.reduce((a, p) => a + (Number(p.valorRealizacao) || 0), 0);
  const somaC02 = partesSociais.reduce((a, p) => a + (Number(p.valorAquisicao) || 0), 0);
  const somaC03 = partesSociais.reduce((a, p) => a + (Number(p.despesasEncargos) || 0), 0);
  const modalidade = ANEXOB_Q10_MODALIDADE[q10.modalidadePagamento];

  return `<Quadro10>` +
    el("AnexoBq10B01", q10.alienacaoPartesSociais ? "S" : "N") +
    el("AnexoBq10B03", q10.perdaQualidadeResidente ? "S" : "N") +
    listaComLinhas("AnexoBq10BT01", partesSociais.map(p => ({
      EntidadeEmitente: p.entidadeEmitente, Codigos: p.codigos, NTitulos: p.numeroTitulos, CapitalSocial: p.capitalSocial,
      AnoRealizacao: p.anoRealizacao, MesRealizacao: p.mesRealizacao, ValorRealizacao: moeda(p.valorRealizacao),
      AnoAquisicao: p.anoAquisicao, MesAquisicao: p.mesAquisicao, ValorAquisicao: moeda(p.valorAquisicao),
      DespesasEncargos: moeda(p.despesasEncargos)
    }))) +
    (partesSociais.length ? el("AnexoBq10SomaC01", moeda(somaC01)) + el("AnexoBq10SomaC02", moeda(somaC02)) + el("AnexoBq10SomaC03", moeda(somaC03)) : "") +
    (q10.destinoUE ? el("AnexoBq10C05", q10.destinoUE) : "") +
    (q10.destinoOutro ? el("AnexoBq10C06", q10.destinoOutro) : "") +
    (modalidade ? el("AnexoBq10B07", modalidade) : "") +
    `</Quadro10>`;
}

function temDadosQuadro10AnexoB(q10) {
  if (!q10) return false;
  return !!q10.alienacaoPartesSociais || !!q10.perdaQualidadeResidente ||
    (q10.partesSociais && q10.partesSociais.length > 0) || !!q10.destinoUE || !!q10.destinoOutro || !!q10.modalidadePagamento;
}

// AnexoB/J/L/SS têm atributo id=NIF e repetem-se por sujeito passivo quando ambos têm
// atividade/rendimentos próprios nesse anexo. Nesta fase ainda não temos exemplo preenchido
// nem confirmação de como fica o segundo anexo repetido, por isso emite-se apenas o esqueleto
// para o sujeito passivo A.
//
// Quadros 1, 3, 4, 5 e 6 são construídos a partir do modelo (dados editáveis na interface).
// Quadros 7 a 18 (situações mais raras: alienação de imóveis, mais-valias de partes sociais,
// atividade agrícola plurianual, alojamento local, etc.) ainda não têm interface própria —
// são preservados tal como vieram de uma importação (model.anexoBPassthrough), ou ficam
// vazios se se começar uma declaração em branco.
// Anexo B, Quadro 13B (total das vendas/prestações de serviços e outros rendimentos dos
// últimos 3 anos) e 13G (criptoativos/perda da qualidade de residente) — confirmado contra
// as instruções de preenchimento oficiais do Anexo B. "SomaC01/02/03" (soma de vendas +
// prestações, por ano) é um campo de preenchimento automático no impresso oficial, por isso
// é sempre recalculado aqui a partir dos valores declarados, nunca lido de um valor
// guardado. Os campos 03/04 e 05/06 do 13G são pares Sim/Não que partilham uma única tag
// fixa com valor "S"/"N" (mesmo padrão corrigido no Anexo L, Quadro 6/7).
function temDadosQuadro13AnexoB(q13) {
  if (!q13) return false;
  const vendas = q13.vendas || {};
  const prestacoes = q13.prestacoes || {};
  return [vendas.n, vendas.n1, vendas.n2, prestacoes.n, prestacoes.n1, prestacoes.n2].some(v => v !== undefined && v !== "") ||
    q13.criptoativos !== undefined || q13.perdaResidencia !== undefined;
}

function buildQuadro13AnexoB(q13, passAntes, passMeio, passDepois) {
  const vendas = q13.vendas || {};
  const prestacoes = q13.prestacoes || {};
  const numOuZero = v => (v !== undefined && v !== "" ? Number(v) : 0);
  const temVendasOuPrestacoes = [vendas.n, vendas.n1, vendas.n2, prestacoes.n, prestacoes.n1, prestacoes.n2]
    .some(v => v !== undefined && v !== "");

  // Ordem do impresso oficial: 13A (passAntes), 13B (campos abaixo), 13C/13D/13E/13F
  // (passMeio), 13G (campos abaixo), 13H (passDepois).
  let corpo = passAntes || "";
  if (vendas.n !== undefined && vendas.n !== "") corpo += el("AnexoBq13C1301", moeda(vendas.n));
  if (vendas.n1 !== undefined && vendas.n1 !== "") corpo += el("AnexoBq13C1302", moeda(vendas.n1));
  if (vendas.n2 !== undefined && vendas.n2 !== "") corpo += el("AnexoBq13C1303", moeda(vendas.n2));
  if (prestacoes.n !== undefined && prestacoes.n !== "") corpo += el("AnexoBq13C1304", moeda(prestacoes.n));
  if (prestacoes.n1 !== undefined && prestacoes.n1 !== "") corpo += el("AnexoBq13C1305", moeda(prestacoes.n1));
  if (prestacoes.n2 !== undefined && prestacoes.n2 !== "") corpo += el("AnexoBq13C1306", moeda(prestacoes.n2));
  if (temVendasOuPrestacoes) {
    corpo += el("AnexoBq13SomaC01", moeda(numOuZero(vendas.n) + numOuZero(prestacoes.n)));
    corpo += el("AnexoBq13SomaC02", moeda(numOuZero(vendas.n1) + numOuZero(prestacoes.n1)));
    corpo += el("AnexoBq13SomaC03", moeda(numOuZero(vendas.n2) + numOuZero(prestacoes.n2)));
  }
  corpo += passMeio || "";
  if (q13.criptoativos !== undefined) corpo += el("AnexoBq13B03", q13.criptoativos ? "S" : "N");
  if (q13.perdaResidencia !== undefined) corpo += el("AnexoBq13B05", q13.perdaResidencia ? "S" : "N");
  corpo += passDepois || "";
  return `<Quadro13>${corpo}</Quadro13>`;
}

function buildAnexoB(model, titularNif, b, pass) {
  const { ano, nifA, nifB, tributacaoConjunta } = model.agregado;
  b = b || {};
  pass = pass || {};
  const campoC02 = tributacaoConjunta ? el("AnexoBq03C02", nifB) : "";

  const quadro01 = (b.regimeSimplificado || b.atoIsolado || b.naturezaProfComInd || b.naturezaAgricola)
    ? `<Quadro01>` +
      (b.regimeSimplificado ? el("AnexoBq01B01", 1) : "") +
      (b.atoIsolado ? el("AnexoBq01B02", 1) : "") +
      (b.naturezaProfComInd ? el("AnexoBq01B03", true) : "") +
      (b.naturezaAgricola ? el("AnexoBq01B04", true) : "") +
      `</Quadro01>`
    : `<Quadro01/>`;

  const quadro03 = `<Quadro03>` +
    el("AnexoBq03C01", nifA) +
    campoC02 +
    el("AnexoBq03B03", b.herancaIndivisa ? "S" : "N") +
    el("AnexoBq03C05", b.nifTitular || titularNif) +
    (b.nifHerancaIndivisa ? el("AnexoBq03C06", b.nifHerancaIndivisa) : "") +
    (b.codigoAtividade ? el("AnexoBq03C07", b.codigoAtividade) : "") +
    (b.codigoCAEProf ? el("AnexoBq03C08", b.codigoCAEProf) : "") +
    (b.codigoCAEAgricola ? el("AnexoBq03C09", b.codigoCAEAgricola) : "") +
    (b.estabelecimentoEstavel !== undefined ? el("AnexoBq03B10", b.estabelecimentoEstavel ? "S" : "N") : "") +
    (b.exResidentesAno ? el("AnexoBq03C12", b.exResidentesAno) : "") +
    (b.regime910Comunicacao !== undefined ? el("AnexoBq03B13", b.regime910Comunicacao ? "S" : "N") : "") +
    (b.regime910NifEstabelecimento ? el("AnexoBq03C15", b.regime910NifEstabelecimento) : "") +
    (b.regime910CodPais ? el("AnexoBq03C16", b.regime910CodPais) : "") +
    (b.irsJovemAntigoAno ? el("AnexoBq03C17a", b.irsJovemAntigoAno) : "") +
    (b.irsJovemAntigoNivel ? el("AnexoBq03C17b", b.irsJovemAntigoNivel) : "") +
    (b.irsJovemAntigoNif ? el("AnexoBq03C17c", b.irsJovemAntigoNif) : "") +
    (b.irsJovemAntigoPais ? el("AnexoBq03C17d", b.irsJovemAntigoPais) : "") +
    (b.irsJovemNovoOpcao !== undefined ? el("AnexoBq03B18", b.irsJovemNovoOpcao ? "S" : "N") : "") +
    `</Quadro03>`;

  const rendimentos = b.rendimentosBrutos || [];
  const valorPorCodigo = (codigo) => {
    const item = rendimentos.find(r => Number(r.codigo) === codigo);
    return item ? Number(item.valor || 0) : undefined;
  };
  const somaGrupo = (codigos) => codigos.reduce((acc, c) => acc + (valorPorCodigo(c) || 0), 0);
  const camposGrupo = (codigos) => codigos
    .map(c => { const v = valorPorCodigo(c); return v !== undefined ? el(`AnexoBq04C${c}`, v.toFixed(2)) : ""; })
    .join("");

  const quadro04 = rendimentos.length
    ? `<Quadro04>` +
      camposGrupo(ANEXOB_CODIGOS_4A) +
      el("AnexoBq04SomaC01", somaGrupo(ANEXOB_CODIGOS_4A).toFixed(2)) +
      camposGrupo(ANEXOB_CODIGOS_4B) +
      el("AnexoBq04SomaC02", somaGrupo(ANEXOB_CODIGOS_4B).toFixed(2)) +
      camposGrupo(ANEXOB_CODIGOS_4C) +
      el("AnexoBq04SomaC03", somaGrupo(ANEXOB_CODIGOS_4C).toFixed(2)) +
      `</Quadro04>`
    : `<Quadro04/>`;

  const quadro05 = b.categoriaA
    ? `<Quadro05>${el("AnexoBq05B01", b.categoriaA.unicaEntidade ? "S" : "N")}${el("AnexoBq05B03", b.categoriaA.optaRegrasCategoriaA ? "S" : "N")}</Quadro05>`
    : `<Quadro05/>`;

  const ret = b.retencoes;
  const quadro06 = ret && (ret.rendimentosSujeitos || ret.retencoesFonte || ret.pagamentosPorConta || (ret.entidades && ret.entidades.length))
    ? `<Quadro06>` +
      el("AnexoBq06C601", Number(ret.rendimentosSujeitos || 0).toFixed(2)) +
      el("AnexoBq06C602", Number(ret.retencoesFonte || 0).toFixed(2)) +
      el("AnexoBq06C603", Number(ret.pagamentosPorConta || 0).toFixed(2)) +
      listaComLinhas("AnexoBq06T01", (ret.entidades || []).map(e => ({ NIF: e.nif, Valor: e.valor }))) +
      `</Quadro06>`
    : `<Quadro06/>`;

  const quadro07 = temDadosQuadro07(b.quadro07)
    ? buildQuadro07(b.quadro07)
    : (pass.Quadro07 || `<Quadro07/>`);
  const quadro08 = temDadosQuadro08AnexoB(b.quadro08)
    ? buildQuadro08AnexoB(b.quadro08)
    : (pass.Quadro08 || `<Quadro08/>`);
  const quadro09 = temDadosQuadro09AnexoB(b.quadro09)
    ? buildQuadro09AnexoB(b.quadro09)
    : (pass.Quadro09 || `<Quadro09/>`);
  const quadro10 = temDadosQuadro10AnexoB(b.quadro10)
    ? buildQuadro10AnexoB(b.quadro10)
    : (pass.Quadro10 || `<Quadro10/>`);
  const temPassthroughQuadro13 = pass.Quadro13Antes || pass.Quadro13Meio || pass.Quadro13Depois;
  const quadro13 = temDadosQuadro13AnexoB(b.quadro13)
    ? buildQuadro13AnexoB(b.quadro13, pass.Quadro13Antes, pass.Quadro13Meio, pass.Quadro13Depois)
    : (temPassthroughQuadro13
      ? `<Quadro13>${(pass.Quadro13Antes || "") + (pass.Quadro13Meio || "") + (pass.Quadro13Depois || "")}</Quadro13>`
      : `<Quadro13/>`);
  const quadro17 = temDadosQuadro17(b.quadro17)
    ? buildQuadro17(b.quadro17)
    : (pass.Quadro17 || `<Quadro17/>`);

  const quadros11a16 = [11, 12, 14, 15, 16].map(i => {
    const numero = String(i).padStart(2, "0");
    return pass[`Quadro${numero}`] || `<Quadro${numero}/>`;
  });
  quadros11a16.splice(2, 0, quadro13); // ordem: 11, 12, 13, 14, 15, 16
  const quadros11a16Texto = quadros11a16.join("");
  const quadro18 = pass.Quadro18 || `<Quadro18/>`;

  return `<AnexoB id="${esc(titularNif)}">` +
    `<Quadro00/>` +
    quadro01 +
    `<Quadro02>${el("AnexoBq02C01", ano)}</Quadro02>` +
    quadro03 +
    quadro04 +
    quadro05 +
    quadro06 +
    quadro07 +
    quadro08 +
    quadro09 +
    quadro10 +
    quadros11a16Texto +
    quadro17 +
    quadro18 +
    `</AnexoB>`;
}

// Gera um <AnexoB> por titular. `model.anexoBPorTitular` ({A, B}, cada um opcional) é a
// forma multi-titular — um por sujeito passivo, como no XML real de um casal em que ambos
// têm atividade empresarial/profissional própria; quando ausente, cai para a forma singular
// antiga (`model.anexoB`/`model.anexoBPassthrough`, sempre tratada como titular A), para
// compatibilidade com código e testes existentes. O titular A sai sempre (mesmo vazio, à
// imagem do comportamento anterior e do Anexo J/L); o titular B só sai quando tiver dados
// próprios.
function buildAnexoBTodos(model) {
  const { nifA, nifB } = model.agregado;
  const porTitular = model.anexoBPorTitular || { A: model.anexoB };
  const passPorTitular = model.anexoBPassthroughPorTitular || { A: model.anexoBPassthrough };
  const partes = [buildAnexoB(model, nifA, porTitular.A, passPorTitular.A)];
  if (porTitular.B) partes.push(buildAnexoB(model, nifB, porTitular.B, passPorTitular.B));
  return partes.join("");
}

// Quadros 4 (rendimentos isentos), 5 (propriedade intelectual isenta) e 6A/6B (pensões de
// alimentos, benefícios fiscais/deficiência) são construídos a partir do modelo. O Quadro 6C
// (opção de declarar despesas de saúde/educação/imóveis/lares em alternativa aos valores
// comunicados à AT) e os Quadros 7-10 (info. de imóveis, acréscimos por incumprimento,
// incentivos à recapitalização, famílias de acolhimento) ainda não têm interface própria e
// ficam preservados tal como vierem de uma importação.
function buildAnexoH(model) {
  const { ano, nifA, nifB, tributacaoConjunta } = model.agregado;
  const h = model.anexoH || {};
  const pass = model.anexoHPassthrough || {};

  const quadro03 = tributacaoConjunta
    ? `<Quadro03>${el("AnexoHq03C01", nifA)}${el("AnexoHq03C02", nifB)}</Quadro03>`
    : `<Quadro03>${el("AnexoHq03C01", nifA)}</Quadro03>`;

  const isentos = (h.rendimentosIsentos || []).map(r => ({
    CodRendimentos: r.codigo, Titular: r.titular, Rendimentos: r.rendimento,
    RetencaoIRS: r.retencao, NifPortugues: r.nifPortugues, Pais: r.pais, NumeroFiscalUE: r.numeroFiscalUE
  }));
  const somaIsentosRend = (h.rendimentosIsentos || []).reduce((a, r) => a + (Number(r.rendimento) || 0), 0);
  const somaIsentosRet = (h.rendimentosIsentos || []).reduce((a, r) => a + (Number(r.retencao) || 0), 0);
  const quadro04 = isentos.length
    ? `<Quadro04>` + listaComLinhas("AnexoHq04T01", isentos) +
      el("AnexoHq04T01SomaC01", somaIsentosRend.toFixed(2)) +
      el("AnexoHq04T01SomaC02", somaIsentosRet.toFixed(2)) +
      `</Quadro04>`
    : `<Quadro04/>`;

  const propInt = (h.propriedadeIntelectual || []).map(p => ({ Titular: p.titular, MontanteRendimento: p.montante }));
  const somaPropInt = (h.propriedadeIntelectual || []).reduce((a, p) => a + (Number(p.montante) || 0), 0);
  const quadro05 = propInt.length
    ? `<Quadro05>` + listaComLinhas("AnexoHq05T01", propInt) + el("AnexoHq05T01SomaC01", somaPropInt.toFixed(2)) + `</Quadro05>`
    : `<Quadro05/>`;

  const pensoes = (h.pensoesAlimentos || []).map(p => ({ SujeitoPassivo: p.sujeitoPassivo, NifBeneficiario: p.nifBeneficiario, ValorPensao: p.valor }));
  const somaPensoes = (h.pensoesAlimentos || []).reduce((a, p) => a + (Number(p.valor) || 0), 0);
  const beneficios = (h.beneficiosDeficiencia || []).map(b => ({
    CodBeneficio: b.codigo, Titular: b.titular, ImportanciaAplicada: b.importancia,
    NifPortugues: b.nifPortugues, Pais: b.pais, NumeroFiscalUE: b.numeroFiscalUE
  }));
  const somaBeneficios = (h.beneficiosDeficiencia || []).reduce((a, b) => a + (Number(b.importancia) || 0), 0);

  const quadro06CDefeito = `${el("AnexoHq06B01", "N")}<AnexoHq06CT01/><AnexoHq06CT02/>${el("AnexoHq06B03", "N")}<AnexoHq06CT03/><AnexoHq06CT04/>`;
  const temQuadro06 = pensoes.length > 0 || beneficios.length > 0 || !!pass.Quadro06C;
  const quadro06 = temQuadro06
    ? `<Quadro06>` +
      listaComLinhas("AnexoHq06AT01", pensoes) +
      el("AnexoHq06AT01SomaC01", somaPensoes.toFixed(2)) +
      listaComLinhas("AnexoHq06BT01", beneficios) +
      el("AnexoHq06BT01SomaC01", somaBeneficios.toFixed(2)) +
      (pass.Quadro06C || quadro06CDefeito) +
      `</Quadro06>`
    : `<Quadro06/>`;

  const quadrosRestantes = ["Quadro07", "Quadro08", "Quadro09", "Quadro10"]
    .map(q => pass[q] || `<${q}/>`).join("");

  return `<AnexoH>` +
    `<Quadro02>${el("AnexoHq02C01", ano)}</Quadro02>` +
    quadro03 +
    quadro04 +
    quadro05 +
    quadro06 +
    quadrosRestantes +
    `</AnexoH>`;
}

// Anexo J, Quadro 4A (rendimentos de trabalho dependente obtidos no estrangeiro, Categoria
// A — códigos A01/A02/A03). Nomes de campo confirmados contra um exemplo real.
function buildQuadro04AAnexoJ(linhas) {
  if (!linhas || !linhas.length) return { xml: "", soma: null };
  const campos = linhas.map((l, idx) => ({
    NLinha: l.nlinha || (401 + idx), CodRendimento: l.codRendimento, CodPais: l.codPais,
    RendimentoBruto: moeda(l.rendimentoBruto), ContribSocial: moeda(l.contribSocial),
    ImpostoPagoEstrangeiro: moeda(l.impostoPagoEstrangeiro), NIF: l.nif,
    RetencaoFonte: moeda(l.retencaoFonte), RetencaoSobretaxa: moeda(l.retencaoSobretaxa)
  }));
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.rendimentoBruto) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.contribSocial) || 0), 0);
  const somaC03 = linhas.reduce((a, l) => a + (Number(l.impostoPagoEstrangeiro) || 0), 0);
  const somaC04 = linhas.reduce((a, l) => a + (Number(l.retencaoFonte) || 0), 0);
  const somaC05 = linhas.reduce((a, l) => a + (Number(l.retencaoSobretaxa) || 0), 0);
  const xml = listaComLinhas("AnexoJq04AT01", campos) +
    el("AnexoJq04AT01SomaC01", moeda(somaC01)) + el("AnexoJq04AT01SomaC02", moeda(somaC02)) +
    el("AnexoJq04AT01SomaC03", moeda(somaC03)) + el("AnexoJq04AT01SomaC04", moeda(somaC04)) +
    el("AnexoJq04AT01SomaC05", moeda(somaC05));
  return { xml };
}

// Anexo J, Quadro 4C (informações complementares para a categoria A — dias de permanência,
// trabalhador fronteiriço, motivo da residência para remunerações públicas). Os campos
// CodLinhaQ4A/CodPais/DiasPermanenciaMenor/DiasPermanenciaMaior estão confirmados contra um
// exemplo real (valor "true", não "S"/"N" — único caso assim na aplicação). Os campos
// TrabalhadorFronteirico/TornouResidenteFuncaoPublica/NaoTornouResidenteFuncaoPublica não
// apareciam preenchidos no exemplo — nomes extrapolados por analogia com o mesmo padrão
// "true", não confirmados.
function buildQuadro04CAnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  return listaComLinhas("AnexoJq04CT01", linhas.map(l => ({
    CodLinhaQ4A: l.codLinhaQ4A, CodPais: l.codPais,
    DiasPermanenciaMenor: l.diasPermanenciaMenor ? "true" : undefined,
    DiasPermanenciaMaior: l.diasPermanenciaMaior ? "true" : undefined,
    TrabalhadorFronteirico: l.trabalhadorFronteirico ? "true" : undefined,
    TornouResidenteFuncaoPublica: l.tornouResidenteFuncaoPublica ? "true" : undefined,
    NaoTornouResidenteFuncaoPublica: l.naoTornouResidenteFuncaoPublica ? "true" : undefined
  })));
}

function buildQuadro04AnexoJ(q04) {
  if (!q04) return `<Quadro04/>`;
  const at01 = buildQuadro04AAnexoJ(q04.linhas || []);
  const ct01 = buildQuadro04CAnexoJ(q04.complementar || []);
  const jovemAntigo = q04.irsJovemAntigo || {};
  return `<Quadro04>` +
    at01.xml +
    el("AnexoJq04C01", q04.pagamentosPorConta !== undefined ? moeda(q04.pagamentosPorConta) : undefined) +
    ct01 +
    el("AnexoJq04C491", q04.exResidenteAno) +
    el("AnexoJq04C492a", jovemAntigo.anoConclusao) +
    el("AnexoJq04C492b", jovemAntigo.nivelQNQ) +
    el("AnexoJq04C492c", jovemAntigo.nifEstabelecimento) +
    el("AnexoJq04C492d", jovemAntigo.codPais) +
    el("AnexoJq04B493", q04.irsJovemNovo === undefined ? undefined : (q04.irsJovemNovo ? "S" : "N")) +
    `</Quadro04>`;
}

function temDadosQuadro04AnexoJ(q04) {
  if (!q04) return false;
  const jovemAntigo = q04.irsJovemAntigo || {};
  return (q04.linhas && q04.linhas.length > 0) || (q04.complementar && q04.complementar.length > 0) ||
    q04.pagamentosPorConta !== undefined || !!q04.exResidenteAno ||
    !!jovemAntigo.anoConclusao || !!jovemAntigo.nivelQNQ || !!jovemAntigo.nifEstabelecimento || !!jovemAntigo.codPais ||
    q04.irsJovemNovo !== undefined;
}

// Anexo J, Quadro 5A (rendimentos de pensões obtidos no estrangeiro, Categoria H —
// códigos H01-H04). Nomes de campo confirmados contra um exemplo real.
function buildQuadro05AAnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map((l, idx) => ({
    NLinha: l.nlinha || (501 + idx), CodRendimento: l.codRendimento, CodPais: l.codPais,
    RendimentoBruto: moeda(l.rendimentoBruto), ContribSocial: moeda(l.contribSocial),
    ImpostoPagoEstrangeiro: moeda(l.impostoPagoEstrangeiro)
  }));
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.rendimentoBruto) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.contribSocial) || 0), 0);
  const somaC03 = linhas.reduce((a, l) => a + (Number(l.impostoPagoEstrangeiro) || 0), 0);
  return listaComLinhas("AnexoJq05AT01", campos) +
    el("AnexoJq05AT01SomaC01", moeda(somaC01)) + el("AnexoJq05AT01SomaC02", moeda(somaC02)) +
    el("AnexoJq05AT01SomaC03", moeda(somaC03));
}

// Anexo J, Quadro 5C (informações complementares para a categoria H). Os campos
// OrigemPensaoEmpregoAnterior/OrigemPensaoSegurancaSocial e ContribuicoesIniciais estão
// confirmados contra um exemplo real (valor "true", não "S"/"N"). O campo
// OrigemPensaoOutra ("a quarta coluna... quando não se verifique qualquer das situações
// referidas") não aparecia preenchido no exemplo — nome extrapolado por analogia, não
// confirmado.
function buildQuadro05CAnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  return listaComLinhas("AnexoJq05CT01", linhas.map(l => ({
    CodLinhaQ5A: l.codLinhaQ5A,
    OrigemPensaoEmpregoAnterior: l.origemPensaoEmpregoAnterior ? "true" : undefined,
    OrigemPensaoSegurancaSocial: l.origemPensaoSegurancaSocial ? "true" : undefined,
    OrigemPensaoOutra: l.origemPensaoOutra ? "true" : undefined,
    ContribuicoesIniciais: l.contribuicoesIniciais !== undefined ? moeda(l.contribuicoesIniciais) : undefined
  })));
}

function buildQuadro05AnexoJ(q05) {
  if (!q05) return `<Quadro05/>`;
  return `<Quadro05>` +
    buildQuadro05AAnexoJ(q05.linhas || []) +
    el("AnexoJq05C01", q05.pagamentosPorConta !== undefined ? moeda(q05.pagamentosPorConta) : undefined) +
    buildQuadro05CAnexoJ(q05.complementar || []) +
    el("AnexoJq05B02", q05.optaEnglobamentoPensoesAlimentos === undefined ? undefined : (q05.optaEnglobamentoPensoesAlimentos ? "S" : "N")) +
    `</Quadro05>`;
}

function temDadosQuadro05AnexoJ(q05) {
  if (!q05) return false;
  return (q05.linhas && q05.linhas.length > 0) || (q05.complementar && q05.complementar.length > 0) ||
    q05.pagamentosPorConta !== undefined || q05.optaEnglobamentoPensoesAlimentos !== undefined;
}

// Anexo J, Quadro 6A (rendimentos empresariais e profissionais obtidos no estrangeiro,
// Categoria B — códigos B01-B13). Nomes de campo confirmados contra um exemplo real.
function buildQuadro06AAnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map((l, idx) => ({
    NLinha: l.nlinha || (601 + idx), CodRendimento: l.codRendimento, CodPais: l.codPais,
    EstabelecimentoEstavelFixo: l.estabelecimentoEstavelFixo,
    Rendimento: moeda(l.rendimento), ContribSocial: moeda(l.contribSocial), ImpostoPagoEstrangeiro: moeda(l.impostoPagoEstrangeiro),
    NIFEntRetentora: l.nifEntRetentora, RetencaoFonte: moeda(l.retencaoFonte)
  }));
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.rendimento) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.contribSocial) || 0), 0);
  const somaC03 = linhas.reduce((a, l) => a + (Number(l.impostoPagoEstrangeiro) || 0), 0);
  const somaC04 = linhas.reduce((a, l) => a + (Number(l.retencaoFonte) || 0), 0);
  return listaComLinhas("AnexoJq06AT01", campos) +
    el("AnexoJq06AT01SomaC01", moeda(somaC01)) + el("AnexoJq06AT01SomaC02", moeda(somaC02)) +
    el("AnexoJq06AT01SomaC03", moeda(somaC03)) + el("AnexoJq06AT01SomaC04", moeda(somaC04));
}

// Anexo J, Quadro 6B (informações complementares para a categoria B — dias de permanência
// no país da prestação dos serviços, códigos B03/B04). Os campos DiasPermanenciaMenor/
// DiasPermanenciaMaior usam o valor literal "true" (não "S"/"N"), confirmados contra um
// exemplo real. O campo de referência à linha com rendimentos de herança indivisa (fora da
// tabela 6B, no final do quadro) não aparecia preenchido no exemplo — não implementado.
function buildQuadro06BAnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  return listaComLinhas("AnexoJq06BT01", linhas.map(l => ({
    CodLinhaQ6A: l.codLinhaQ6A,
    DiasPermanenciaMenor: l.diasPermanenciaMenor ? "true" : undefined,
    DiasPermanenciaMaior: l.diasPermanenciaMaior ? "true" : undefined
  })));
}

function buildQuadro06AnexoJ(q06) {
  if (!q06) return `<Quadro06/>`;
  return `<Quadro06>` +
    buildQuadro06AAnexoJ(q06.linhas || []) +
    buildQuadro06BAnexoJ(q06.complementar || []) +
    `</Quadro06>`;
}

function temDadosQuadro06AnexoJ(q06) {
  if (!q06) return false;
  return (q06.linhas && q06.linhas.length > 0) || (q06.complementar && q06.complementar.length > 0);
}

// Anexo J, Quadro 7A (rendimentos prediais obtidos no estrangeiro, Categoria F — código
// único F01). Nomes de campo confirmados contra um exemplo real.
function buildQuadro07AAnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map((l, idx) => ({
    NLinha: l.nlinha || (701 + idx), CodRendimento: l.codRendimento, CodPais: l.codPais,
    RendimentoLiquido: moeda(l.rendimentoLiquido), ImpostoPagoEstrangeiro: moeda(l.impostoPagoEstrangeiro)
  }));
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.rendimentoLiquido) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.impostoPagoEstrangeiro) || 0), 0);
  return listaComLinhas("AnexoJq07AT01", campos) +
    el("AnexoJq07AT01SomaC01", moeda(somaC01)) + el("AnexoJq07AT01SomaC02", moeda(somaC02));
}

// Anexo J, Quadro 7B (opção pelo englobamento) e 7C (pagamentos por conta). Os rendimentos
// prediais são tributados autonomamente a 28% por omissão (art.º 72.º CIRS); o campo B01
// (opção pelo englobamento) está confirmado contra um exemplo real. O campo de pagamentos
// por conta (7C, campo 03) não aparecia preenchido no exemplo — nome extrapolado por
// analogia com o padrão dos Quadros 4B/5B (AnexoJq0XC0Y), não confirmado — e, à semelhança
// dos campos de nacionalidade do Quadro 3A, é omitido por completo (nem sequer como tag
// vazia) quando não preenchido, ao contrário da convenção habitual de auto-fecho.
function buildQuadro07AnexoJ(q07) {
  if (!q07) return `<Quadro07/>`;
  return `<Quadro07>` +
    buildQuadro07AAnexoJ(q07.linhas || []) +
    el("AnexoJq07B01", q07.optaEnglobamento === undefined ? undefined : (q07.optaEnglobamento ? "S" : "N")) +
    (q07.pagamentosPorConta !== undefined ? el("AnexoJq07C03", moeda(q07.pagamentosPorConta)) : "") +
    `</Quadro07>`;
}

function temDadosQuadro07AnexoJ(q07) {
  if (!q07) return false;
  return (q07.linhas && q07.linhas.length > 0) || q07.optaEnglobamento !== undefined || q07.pagamentosPorConta !== undefined;
}

// Anexo J, Quadro 8A (rendimentos de capitais obtidos no estrangeiro, Categoria E —
// códigos E01 a E99, Tabela V). As colunas de imposto pago no estrangeiro relativas ao país
// do agente pagador e ao imposto aí retido só se aplicam aos rendimentos com código E23
// (Diretiva da Poupança 2003/48/CE). Nomes de campo confirmados contra um exemplo real.
function buildQuadro08AAnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map((l, idx) => ({
    NLinha: l.nlinha || (801 + idx), CodRendimento: l.codRendimento, CodPais: l.codPais,
    RendimentoBruto: moeda(l.rendimentoBruto),
    ImpostoPagoEstrangeiroPaisFonte: moeda(l.impostoPagoEstrangeiroPaisFonte),
    ImpostoPagoEstrangeiroCodPaisPagador: l.impostoPagoEstrangeiroCodPaisPagador,
    ImpostoPagoEstrangeiroImpostoRetido: moeda(l.impostoPagoEstrangeiroImpostoRetido),
    NIFEntRetentora: l.nifEntRetentora, RetencaoFonte: moeda(l.retencaoFonte)
  }));
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.rendimentoBruto) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.impostoPagoEstrangeiroPaisFonte) || 0), 0);
  const somaC03 = linhas.reduce((a, l) => a + (Number(l.impostoPagoEstrangeiroImpostoRetido) || 0), 0);
  const somaC04 = linhas.reduce((a, l) => a + (Number(l.retencaoFonte) || 0), 0);
  return listaComLinhas("AnexoJq08AT01", campos) +
    el("AnexoJq08AT01SomaC01", moeda(somaC01)) + el("AnexoJq08AT01SomaC02", moeda(somaC02)) +
    el("AnexoJq08AT01SomaC03", moeda(somaC03)) + el("AnexoJq08AT01SomaC04", moeda(somaC04));
}

// Anexo J, Quadro 8B (opção pelo englobamento dos rendimentos de capitais, Categoria E).
// Campo B01 confirmado contra um exemplo real.
function buildQuadro08AnexoJ(q08) {
  if (!q08) return `<Quadro08/>`;
  return `<Quadro08>` +
    buildQuadro08AAnexoJ(q08.linhas || []) +
    el("AnexoJq08B01", q08.optaEnglobamento === undefined ? undefined : (q08.optaEnglobamento ? "S" : "N")) +
    `</Quadro08>`;
}

function temDadosQuadro08AnexoJ(q08) {
  if (!q08) return false;
  return (q08.linhas && q08.linhas.length > 0) || q08.optaEnglobamento !== undefined;
}

// Anexo J, Quadro 9.1A (alienação onerosa de bens imóveis situados no estrangeiro,
// englobamento obrigatório — art.º 10.º n.º 1 al. a) CIRS). Nomes de campo confirmados
// contra um exemplo real.
function buildQuadro091AAnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map((l, idx) => ({
    NLinha: l.nlinha || (901 + idx), CodPais: l.codPais,
    AnoRealizacao: l.anoRealizacao, MesRealizacao: l.mesRealizacao, ValorRealizacao: moeda(l.valorRealizacao),
    AnoAquisicao: l.anoAquisicao, MesAquisicao: l.mesAquisicao, ValorAquisicao: moeda(l.valorAquisicao),
    DespesasEncargos: moeda(l.despesasEncargos), ImpostoPagoNoEstrangeiro: moeda(l.impostoPagoNoEstrangeiro)
  }));
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.valorRealizacao) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.valorAquisicao) || 0), 0);
  const somaC03 = linhas.reduce((a, l) => a + (Number(l.despesasEncargos) || 0), 0);
  const somaC04 = linhas.reduce((a, l) => a + (Number(l.impostoPagoNoEstrangeiro) || 0), 0);
  return listaComLinhas("AnexoJq091AT01", campos) +
    el("AnexoJq091AT01SomaC01", moeda(somaC01)) + el("AnexoJq091AT01SomaC02", moeda(somaC02)) +
    el("AnexoJq091AT01SomaC03", moeda(somaC03)) + el("AnexoJq091AT01SomaC04", moeda(somaC04));
}

// Anexo J, Quadro 9.1B (outros incrementos patrimoniais de englobamento obrigatório —
// código único G99, Tabela VI). Nomes de campo confirmados contra um exemplo real.
function buildQuadro091BAnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map((l, idx) => ({
    NLinha: l.nlinha || (921 + idx), CodRendimento: l.codRendimento, CodPais: l.codPais,
    RendimentoBruto: moeda(l.rendimentoBruto), ImpostoPagoEstrangeiro: moeda(l.impostoPagoEstrangeiro)
  }));
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.rendimentoBruto) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.impostoPagoEstrangeiro) || 0), 0);
  return listaComLinhas("AnexoJq091BT01", campos) +
    el("AnexoJq091BT01SomaC01", moeda(somaC01)) + el("AnexoJq091BT01SomaC02", moeda(somaC02));
}

// Anexo J, Quadro 9.2A (alienação onerosa de partes sociais e outros valores mobiliários,
// opção de englobamento — art.º 10.º n.º 1 al. b) CIRS, códigos G01 a G90 da Tabela VII).
// Nomes de campo confirmados contra um exemplo real.
function buildQuadro092AAnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map((l, idx) => ({
    NLinha: l.nlinha || (951 + idx), CodPais: l.codPais, Codigo: l.codigo,
    AnoRealizacao: l.anoRealizacao, MesRealizacao: l.mesRealizacao, DiaRealizacao: l.diaRealizacao,
    ValorRealizacao: moeda(l.valorRealizacao),
    AnoAquisicao: l.anoAquisicao, MesAquisicao: l.mesAquisicao, DiaAquisicao: l.diaAquisicao,
    ValorAquisicao: moeda(l.valorAquisicao),
    DespesasEncargos: moeda(l.despesasEncargos), ImpostoPagoNoEstrangeiro: moeda(l.impostoPagoNoEstrangeiro),
    CodPaisContraparte: l.codPaisContraparte,
    RespeitaValoresMobiliarios: l.respeitaValoresMobiliarios === undefined ? undefined : (l.respeitaValoresMobiliarios ? "S" : "N")
  }));
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.valorRealizacao) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.valorAquisicao) || 0), 0);
  const somaC03 = linhas.reduce((a, l) => a + (Number(l.despesasEncargos) || 0), 0);
  const somaC04 = linhas.reduce((a, l) => a + (Number(l.impostoPagoNoEstrangeiro) || 0), 0);
  return listaComLinhas("AnexoJq092AT01", campos) +
    el("AnexoJq092AT01SomaC01", moeda(somaC01)) + el("AnexoJq092AT01SomaC02", moeda(somaC02)) +
    el("AnexoJq092AT01SomaC03", moeda(somaC03)) + el("AnexoJq092AT01SomaC04", moeda(somaC04));
}

// Anexo J, Quadro 9.2A1 (identificação das linhas do Quadro 9.2A relativas a alienação de
// partes sociais de micro/pequenas empresas, art.º 43.º n.º 3 CIRS — saldo considerado em
// 50%). Nomes de campo confirmados contra um exemplo real. Sem linhas de soma.
function buildQuadro092A1AnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map((l, idx) => ({
    NLinha: l.nlinha || (980 + idx), CampoQ92A: l.campoQ92A, NifSociedade: l.nifSociedade
  }));
  return listaComLinhas("AnexoJq092A1T01", campos);
}

// Anexo J, Quadro 9.2B (outros incrementos patrimoniais de opção de englobamento — art.º
// 10.º n.º 1 als. c) e e) a h) CIRS, códigos G30 a G98 da Tabela VIII). Nomes de campo
// confirmados contra um exemplo real.
function buildQuadro092BAnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map((l, idx) => ({
    NLinha: l.nlinha || (991 + idx), CodRendimento: l.codRendimento, CodPais: l.codPais,
    RendimentoLiquido: moeda(l.rendimentoLiquido), ImpostoPagoEstrangeiro: moeda(l.impostoPagoEstrangeiro),
    CodPaisContraparte: l.codPaisContraparte
  }));
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.rendimentoLiquido) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.impostoPagoEstrangeiro) || 0), 0);
  return listaComLinhas("AnexoJq092BT01", campos) +
    el("AnexoJq092BT01SomaC01", moeda(somaC01)) + el("AnexoJq092BT01SomaC02", moeda(somaC02));
}

// Anexo J, Quadro 9.4A (alienação onerosa de criptoativos que não constituam valores
// mobiliários, detidos há menos de 365 dias ou com perda da qualidade de residente — art.º
// 10.º n.º 1 al. k), n.º 19 e n.º 22 CIRS). Note-se que este quadro usa "CodPaisFonte", ao
// contrário de "CodPais" nos quadros 9.1A/9.2A. Nomes de campo confirmados contra um
// exemplo real.
function buildQuadro094AAnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map((l, idx) => ({
    NLinha: l.nlinha || (1001 + idx), CodPaisFonte: l.codPaisFonte,
    AnoRealizacao: l.anoRealizacao, MesRealizacao: l.mesRealizacao, DiaRealizacao: l.diaRealizacao,
    ValorRealizacao: moeda(l.valorRealizacao),
    AnoAquisicao: l.anoAquisicao, MesAquisicao: l.mesAquisicao, DiaAquisicao: l.diaAquisicao,
    ValorAquisicao: moeda(l.valorAquisicao),
    DespesasEncargos: moeda(l.despesasEncargos), ImpostoPagoNoEstrangeiro: moeda(l.impostoPagoNoEstrangeiro),
    CodPaisContraparte: l.codPaisContraparte
  }));
  const somaC01 = linhas.reduce((a, l) => a + (Number(l.valorRealizacao) || 0), 0);
  const somaC02 = linhas.reduce((a, l) => a + (Number(l.valorAquisicao) || 0), 0);
  const somaC03 = linhas.reduce((a, l) => a + (Number(l.despesasEncargos) || 0), 0);
  const somaC04 = linhas.reduce((a, l) => a + (Number(l.impostoPagoNoEstrangeiro) || 0), 0);
  return listaComLinhas("AnexoJq094AT01", campos) +
    el("AnexoJq094AT01SomaC01", moeda(somaC01)) + el("AnexoJq094AT01SomaC02", moeda(somaC02)) +
    el("AnexoJq094AT01SomaC03", moeda(somaC03)) + el("AnexoJq094AT01SomaC04", moeda(somaC04));
}

// Anexo J, Quadro 9 completo (incrementos patrimoniais obtidos no estrangeiro, Categoria
// G). O campo de opção pelo englobamento dos incrementos patrimoniais de opção (Quadro
// 9.2C, que se aplica em conjunto aos Quadros 9.2A e 9.2B) é emitido com a tag
// "AnexoJq092B01" — continuação da numeração de campos do Quadro 9.2B, e não "092C01" como
// seria de esperar pelo número do quadro nas instruções — confirmado contra um exemplo
// real. O Quadro 9.3 (pagamentos por conta, campo único) e o Quadro 9.4B (opção pelo
// englobamento dos criptoativos do Quadro 9.4A) também têm nomes de campo confirmados.
function buildQuadro09AnexoJ(q09) {
  if (!q09) return `<Quadro09/>`;
  return `<Quadro09>` +
    buildQuadro091AAnexoJ(q09.q91a || []) +
    buildQuadro091BAnexoJ(q09.q91b || []) +
    buildQuadro092AAnexoJ(q09.q92a || []) +
    buildQuadro092A1AnexoJ(q09.q92a1 || []) +
    buildQuadro092BAnexoJ(q09.q92b || []) +
    el("AnexoJq092B01", q09.optaEnglobamento92 === undefined ? undefined : (q09.optaEnglobamento92 ? "S" : "N")) +
    el("AnexoJq093C01", q09.pagamentosPorConta93 !== undefined ? moeda(q09.pagamentosPorConta93) : undefined) +
    buildQuadro094AAnexoJ(q09.q94a || []) +
    el("AnexoJq094B01", q09.optaEnglobamento94 === undefined ? undefined : (q09.optaEnglobamento94 ? "S" : "N")) +
    `</Quadro09>`;
}

function temDadosQuadro09AnexoJ(q09) {
  if (!q09) return false;
  return (q09.q91a && q09.q91a.length > 0) || (q09.q91b && q09.q91b.length > 0) ||
    (q09.q92a && q09.q92a.length > 0) || (q09.q92a1 && q09.q92a1.length > 0) ||
    (q09.q92b && q09.q92b.length > 0) || q09.optaEnglobamento92 !== undefined ||
    q09.pagamentosPorConta93 !== undefined ||
    (q09.q94a && q09.q94a.length > 0) || q09.optaEnglobamento94 !== undefined;
}

// Anexo J, Quadro 10 (rendimentos de anos anteriores incluídos nos Quadros 4, 5, 6, 7, 8 ou
// 9.1B, regime do art.º 74.º CIRS). ATENÇÃO: o único exemplo real disponível tem este
// quadro vazio (<AnexoJq10AT01/><AnexoJq10BT01/>) — os nomes dos contentores AnexoJq10AT01
// (Quadro 10A, regime do n.º 1) e AnexoJq10BT01 (Quadro 10B, opção pelo regime do n.º 3)
// estão confirmados, mas os nomes dos campos de cada linha NÃO estão confirmados contra
// dados reais. Foram extrapolados por analogia com o padrão já confirmado do Quadro 14 do
// Anexo G / Quadro 5 do Anexo E para o mesmo regime do art.º 74.º (campos
// Quadro/NLinha/AnoRendimentos/Rendimento[/Nanos ou Retencoes]), adaptados com os nomes
// mais descritivos já usados no resto do Anexo J (ContribSocial, ImpostoPagoEstrangeiro,
// RetencaoFonte em vez do "Retencoes" domésticos). Corrigir assim que houver um exemplo
// preenchido. Ao contrário dos outros sub-quadros do Anexo J, os dois contentores aparecem
// sempre (mesmo auto-fechados) quando o Quadro 10 está presente — confirmado no exemplo
// vazio — por isso usa-se diretamente "listaComLinhas" em vez do padrão de omitir o
// contentor por completo quando não há linhas.
function buildQuadro10AAnexoJ(linhas) {
  const campos = (linhas || []).map(l => ({
    Quadro: l.quadro, NLinha: l.nlinha, AnoRendimentos: l.anoRendimentos,
    Rendimento: moeda(l.rendimento), Nanos: l.nanos
  }));
  return listaComLinhas("AnexoJq10AT01", campos);
}

function buildQuadro10BAnexoJ(linhas) {
  const campos = (linhas || []).map(l => ({
    Quadro: l.quadro, NLinha: l.nlinha, AnoRendimentos: l.anoRendimentos,
    Rendimento: moeda(l.rendimento), ContribSocial: moeda(l.contribSocial),
    ImpostoPagoEstrangeiro: moeda(l.impostoPagoEstrangeiro), RetencaoFonte: moeda(l.retencaoFonte)
  }));
  return listaComLinhas("AnexoJq10BT01", campos);
}

function buildQuadro10AnexoJ(q10) {
  if (!q10) return `<Quadro10/>`;
  return `<Quadro10>` +
    buildQuadro10AAnexoJ(q10.q10a) +
    buildQuadro10BAnexoJ(q10.q10b) +
    `</Quadro10>`;
}

function temDadosQuadro10AnexoJ(q10) {
  if (!q10) return false;
  return (q10.q10a && q10.q10a.length > 0) || (q10.q10b && q10.q10b.length > 0);
}

// Anexo J, Quadro 11 (contas de depósito ou de títulos abertas em instituição financeira
// não residente, ou em sucursal fora de Portugal de instituição financeira residente —
// art.º 63.º-A n.os 8/9 LGT). Tabela 1 identifica as contas por IBAN/BIC; a Tabela 2 é usada
// quando a conta não pode ser identificada por IBAN nem BIC. Nomes de campo confirmados
// contra um exemplo real.
function buildQuadro11T01AnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map(l => ({ Iban: l.iban, Bic: l.bic }));
  return listaComLinhas("AnexoJq11T01", campos);
}

function buildQuadro11T02AnexoJ(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map(l => ({ OutrosNumIdentificacao: l.outrosNumIdentificacao }));
  return listaComLinhas("AnexoJq11T02", campos);
}

function buildQuadro11AnexoJ(q11) {
  if (!q11) return `<Quadro11/>`;
  return `<Quadro11>` +
    buildQuadro11T01AnexoJ(q11.contasIbanBic || []) +
    buildQuadro11T02AnexoJ(q11.outrasContas || []) +
    `</Quadro11>`;
}

function temDadosQuadro11AnexoJ(q11) {
  if (!q11) return false;
  return (q11.contasIbanBic && q11.contasIbanBic.length > 0) || (q11.outrasContas && q11.outrasContas.length > 0);
}

// Anexo J (rendimentos obtidos no estrangeiro), 11 quadros, todos com interface própria:
// Quadro 3A (identificação do titular), Quadro 4 (categoria A), Quadro 5 (categoria H —
// pensões), Quadro 6 (categoria B — empresariais/profissionais), Quadro 7 (categoria F —
// prediais), Quadro 8 (categoria E — capitais), Quadro 9 (categoria G — mais-valias e
// outros incrementos patrimoniais), Quadro 10 (rendimentos de anos anteriores — nomes de
// campo das linhas não confirmados, ver nota acima) e Quadro 11 (contas no estrangeiro).
function buildAnexoJ(model, titularNifPorOmissao, j, pass) {
  const { ano, nifA, nifB, tributacaoConjunta } = model.agregado;
  j = j || {};
  pass = pass || {};
  const campoC02 = tributacaoConjunta ? el("AnexoJq03C02", nifB) : "";
  const nacionalidades = j.nacionalidades || [];
  // Campos 04/05/06 (nacionalidades) são omitidos por completo quando não preenchidos —
  // confirmado contra um exemplo real com só 2 nacionalidades (sem o terceiro campo, nem
  // sequer como tag vazia), ao contrário da convenção habitual de auto-fecho.
  const camposNacionalidade = nacionalidades
    .slice(0, 3)
    .map((n, idx) => n ? el(`AnexoJq03C0${4 + idx}`, n) : "")
    .join("");
  const titularNif = j.titularNif || titularNifPorOmissao;
  const quadro03 = `<Quadro03>` +
    el("AnexoJq03C01", nifA) + campoC02 + el("AnexoJq03C03", titularNif) +
    camposNacionalidade +
    `</Quadro03>`;

  const quadro04 = temDadosQuadro04AnexoJ(j.quadro04) ? buildQuadro04AnexoJ(j.quadro04) : (pass.Quadro04 || `<Quadro04/>`);
  const quadro05 = temDadosQuadro05AnexoJ(j.quadro05) ? buildQuadro05AnexoJ(j.quadro05) : (pass.Quadro05 || `<Quadro05/>`);
  const quadro06 = temDadosQuadro06AnexoJ(j.quadro06) ? buildQuadro06AnexoJ(j.quadro06) : (pass.Quadro06 || `<Quadro06/>`);
  const quadro07 = temDadosQuadro07AnexoJ(j.quadro07) ? buildQuadro07AnexoJ(j.quadro07) : (pass.Quadro07 || `<Quadro07/>`);
  const quadro08 = temDadosQuadro08AnexoJ(j.quadro08) ? buildQuadro08AnexoJ(j.quadro08) : (pass.Quadro08 || `<Quadro08/>`);
  const quadro09 = temDadosQuadro09AnexoJ(j.quadro09) ? buildQuadro09AnexoJ(j.quadro09) : (pass.Quadro09 || `<Quadro09/>`);
  const quadro10 = temDadosQuadro10AnexoJ(j.quadro10) ? buildQuadro10AnexoJ(j.quadro10) : (pass.Quadro10 || `<Quadro10/>`);
  const quadro11 = temDadosQuadro11AnexoJ(j.quadro11) ? buildQuadro11AnexoJ(j.quadro11) : (pass.Quadro11 || `<Quadro11/>`);

  return `<AnexoJ id="${esc(titularNif)}">` +
    `<Quadro02>${el("AnexoJq02C01", ano)}</Quadro02>` +
    quadro03 +
    quadro04 +
    quadro05 +
    quadro06 +
    quadro07 +
    quadro08 +
    quadro09 +
    quadro10 +
    quadro11 +
    `</AnexoJ>`;
}

// Gera um <AnexoJ> por titular. `model.anexoJPorTitular` ({A, B}, cada um opcional) é a
// forma multi-titular — um por sujeito passivo, como no XML real de um casal em que ambos
// têm rendimentos do estrangeiro; quando ausente, cai para a forma singular antiga
// (`model.anexoJ`/`model.anexoJPassthrough`, sempre tratada como titular A), para
// compatibilidade com código e testes existentes. O titular A sai sempre (mesmo vazio, à
// imagem do comportamento anterior); o titular B só sai quando tiver dados próprios.
function buildAnexoJTodos(model) {
  const { nifA, nifB } = model.agregado;
  const porTitular = model.anexoJPorTitular || { A: model.anexoJ };
  const passPorTitular = model.anexoJPassthroughPorTitular || { A: model.anexoJPassthrough };
  const partes = [buildAnexoJ(model, nifA, porTitular.A, passPorTitular.A)];
  if (porTitular.B) partes.push(buildAnexoJ(model, nifB, porTitular.B, passPorTitular.B));
  return partes.join("");
}

// Anexo L (residente não habitual / incentivo fiscal à investigação científica e inovação —
// IFICI), Quadro 4 (rendimentos obtidos em território nacional, por atividades de elevado
// valor acrescentado ou no âmbito do IFICI): 4A (categoria A, Anexo A), 4B (categoria B
// regime simplificado, Anexo B), 4C (categoria B contabilidade organizada, Anexo C) e 4D
// (categoria B rendimentos imputados, Anexo D). Nomes de campo confirmados contra um
// exemplo real.
function buildQuadro04AAnexoL(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map(l => ({
    NIFEntidade: l.nifEntidade, CodRendimento: l.codRendimento,
    CodAtividadeP2010: l.codAtividadeP2010, CodAtividadeP2019: l.codAtividadeP2019,
    CodAtividadeP2024: l.codAtividadeP2024, CodEntidade: l.codEntidade, Rendimento: moeda(l.rendimento)
  }));
  return listaComLinhas("AnexoLq04AT01", campos);
}

function buildQuadro04BAnexoL(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map(l => ({
    NIFEntidade: l.nifEntidade, CampoQ4AnexoB: l.campoQ4AnexoB,
    CodAtividadeP2010: l.codAtividadeP2010, CodAtividadeP2019: l.codAtividadeP2019,
    CodAtividadeP2024: l.codAtividadeP2024, CodEntidade: l.codEntidade, Rendimento: moeda(l.rendimento)
  }));
  return listaComLinhas("AnexoLq04BT01", campos);
}

function buildQuadro04CAnexoL(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map(l => ({
    NIFEntidade: l.nifEntidade,
    CodAtividadeP2010: l.codAtividadeP2010, CodAtividadeP2019: l.codAtividadeP2019,
    CodAtividadeP2024: l.codAtividadeP2024, CodEntidade: l.codEntidade,
    Lucro: moeda(l.lucro), Prejuizo: moeda(l.prejuizo)
  }));
  return listaComLinhas("AnexoLq04CT01", campos);
}

function buildQuadro04DAnexoL(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map(l => ({
    NIFEntidade: l.nifEntidade, CampoQ4AnexoD: l.campoQ4AnexoD,
    CodAtividadeP2010: l.codAtividadeP2010, CodAtividadeP2019: l.codAtividadeP2019,
    CodAtividadeP2024: l.codAtividadeP2024, CodEntidade: l.codEntidade, Rendimento: moeda(l.rendimento)
  }));
  return listaComLinhas("AnexoLq04DT01", campos);
}

function buildQuadro04AnexoL(q04) {
  if (!q04) return `<Quadro04/>`;
  return `<Quadro04>` +
    buildQuadro04AAnexoL(q04.linhasA) +
    buildQuadro04BAnexoL(q04.linhasB) +
    buildQuadro04CAnexoL(q04.linhasC) +
    buildQuadro04DAnexoL(q04.linhasD) +
    `</Quadro04>`;
}

function temDadosQuadro04AnexoL(q04) {
  if (!q04) return false;
  return (q04.linhasA && q04.linhasA.length > 0) || (q04.linhasB && q04.linhasB.length > 0) ||
    (q04.linhasC && q04.linhasC.length > 0) || (q04.linhasD && q04.linhasD.length > 0);
}

// Anexo L, Quadro 5 (rendimentos obtidos no estrangeiro — Anexo J — por residentes não
// habituais): 5A (categorias A e B de elevado valor acrescentado) e 5B (categoria H e
// outros rendimentos previstos no n.º 12 do art.º 72.º CIRS, anos 2020+). O campo
// "SemImpostoPagoNoEstrangeiro" usa o valor literal "true" quando assinalado, à semelhança
// da convenção já confirmada em vários campos complementares do Anexo J. Nomes de campo
// confirmados contra um exemplo real.
function buildQuadro05AAnexoL(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map(l => ({
    Quadro: l.quadro, NLinha: l.nlinha,
    CodAtividadeP2010: l.codAtividadeP2010, CodAtividadeP2019: l.codAtividadeP2019,
    CatAouB: l.catAouB, CodPais: l.codPais, Rendimento: moeda(l.rendimento),
    ComImpostoPagoNoEstrangeiro: moeda(l.comImpostoPagoEstrangeiro),
    SemImpostoPagoNoEstrangeiro: l.semImpostoPagoEstrangeiro ? "true" : undefined
  }));
  return listaComLinhas("AnexoLq05AT01", campos);
}

function buildQuadro05BAnexoL(linhas) {
  if (!linhas || !linhas.length) return "";
  const campos = linhas.map(l => ({
    Quadro: l.quadro, NLinha: l.nlinha, CodRendimento: l.codRendimento,
    CatAouH: l.catAouH, CodPais: l.codPais, Rendimento: moeda(l.rendimento),
    ComImpostoPagoNoEstrangeiro: moeda(l.comImpostoPagoEstrangeiro),
    SemImpostoPagoNoEstrangeiro: l.semImpostoPagoEstrangeiro ? "true" : undefined
  }));
  return listaComLinhas("AnexoLq05BT01", campos);
}

function buildQuadro05AnexoL(q05) {
  if (!q05) return `<Quadro05/>`;
  return `<Quadro05>` + buildQuadro05AAnexoL(q05.linhasA) + buildQuadro05BAnexoL(q05.linhasB) + `</Quadro05>`;
}

function temDadosQuadro05AnexoL(q05) {
  if (!q05) return false;
  return (q05.linhasA && q05.linhasA.length > 0) || (q05.linhasB && q05.linhasB.length > 0);
}

// Anexo L, Quadros 6 e 7 (opções por regimes de tributação). Cada par de escolhas exclusivas
// (tributação autónoma vs. englobamento, método de isenção vs. crédito de imposto) partilha
// uma ÚNICA tag fixa — a do campo de número mais baixo do par — cujo conteúdo é o número do
// campo efetivamente escolhido (ex.: Categoria B, campos 03/04: a tag é sempre "AnexoLq06B03",
// com valor "3" se autónoma ou "4" se englobamento). Confirmado contra um exemplo real de
// declaração conjunta em que os dois titulares escolheram opções diferentes do mesmo par
// (um "AnexoLq06B03" com valor "3", o outro também "AnexoLq06B03" mas com valor "4" — prova
// de que a tag não varia com a escolha). O Quadro 6B pergunta 1 (campo 07, "tornou-se
// residente até 31/03/2020?") e pergunta 2 (campo 09, "opta pelo novo regime?") são campos
// SIM/NÃO isolados (sem par), com tag fixa própria e valor "S"/"N".
function buildQuadro06AnexoL(q06) {
  if (!q06) return `<Quadro06/>`;
  let corpo = "";
  if (q06.opcaoCatA) corpo += el("AnexoLq06B01", q06.opcaoCatA);
  if (q06.opcaoCatB) corpo += el("AnexoLq06B03", q06.opcaoCatB);
  if (q06.tornouResidenteAte202003 !== undefined) corpo += el("AnexoLq06B07", q06.tornouResidenteAte202003 ? "S" : "N");
  if (q06.optaNovoRegime !== undefined) corpo += el("AnexoLq06B09", q06.optaNovoRegime ? "S" : "N");
  if (q06.opcaoRendimentosQ5B) corpo += el("AnexoLq06B11", q06.opcaoRendimentosQ5B);
  if (q06.metodoQ6C1) corpo += el("AnexoLq06B05", q06.metodoQ6C1);
  if (q06.metodoQ6C2) corpo += el("AnexoLq06B13", q06.metodoQ6C2);
  return `<Quadro06>${corpo}</Quadro06>`;
}

function temDadosQuadro06AnexoL(q06) {
  if (!q06) return false;
  return q06.opcaoCatA !== undefined || q06.opcaoCatB !== undefined ||
    q06.tornouResidenteAte202003 !== undefined || q06.optaNovoRegime !== undefined ||
    q06.opcaoRendimentosQ5B !== undefined || q06.metodoQ6C1 !== undefined || q06.metodoQ6C2 !== undefined;
}

function buildQuadro07AnexoL(q07) {
  if (!q07) return `<Quadro07/>`;
  let corpo = "";
  if (q07.opcaoCatA) corpo += el("AnexoLq07B01", q07.opcaoCatA);
  if (q07.opcaoCatB) corpo += el("AnexoLq07B03", q07.opcaoCatB);
  return `<Quadro07>${corpo}</Quadro07>`;
}

function temDadosQuadro07AnexoL(q07) {
  if (!q07) return false;
  return q07.opcaoCatA !== undefined || q07.opcaoCatB !== undefined;
}

// Anexo L (residente não habitual / incentivo fiscal à investigação científica e inovação),
// 7 quadros, todos com interface própria. Nomes de campo confirmados contra um exemplo
// real, exceto onde assinalado nas notas acima.
function buildAnexoL(model, titularNifPorOmissao, l, pass) {
  const { ano, nifA, nifB, tributacaoConjunta } = model.agregado;
  l = l || {};
  pass = pass || {};

  const quadro01 = `<Quadro01>` +
    (l.regime === "RNH" ? el("AnexoLq01B01", 1) : l.regime === "IFICI" ? el("AnexoLq01B02", 2) : "") +
    `</Quadro01>`;
  const campoC02 = tributacaoConjunta ? el("AnexoLq03C02", nifB) : "";
  const titularNif = l.titularNif || titularNifPorOmissao;
  const quadro03 = `<Quadro03>` +
    el("AnexoLq03C01", nifA) + campoC02 + el("AnexoLq03C03", titularNif) +
    (l.obteveEstatutoRNHAte2019 !== undefined ? el("AnexoLq03B04", l.obteveEstatutoRNHAte2019 ? "S" : "N") : "") +
    `</Quadro03>`;

  const quadro04 = temDadosQuadro04AnexoL(l.quadro04) ? buildQuadro04AnexoL(l.quadro04) : (pass.Quadro04 || `<Quadro04/>`);
  const quadro05 = temDadosQuadro05AnexoL(l.quadro05) ? buildQuadro05AnexoL(l.quadro05) : (pass.Quadro05 || `<Quadro05/>`);
  const quadro06 = temDadosQuadro06AnexoL(l.quadro06) ? buildQuadro06AnexoL(l.quadro06) : (pass.Quadro06 || `<Quadro06/>`);
  const quadro07 = temDadosQuadro07AnexoL(l.quadro07) ? buildQuadro07AnexoL(l.quadro07) : (pass.Quadro07 || `<Quadro07/>`);

  return `<AnexoL id="${esc(titularNif)}">` +
    quadro01 +
    `<Quadro02>${el("AnexoLq02C01", ano)}</Quadro02>` +
    quadro03 +
    quadro04 +
    quadro05 +
    quadro06 +
    quadro07 +
    `</AnexoL>`;
}

// Gera um <AnexoL> por titular, à imagem de `buildAnexoJTodos` — titular A sai sempre
// (mesmo vazio), titular B só quando tiver dados próprios (`model.anexoLPorTitular`); cai
// para a forma singular antiga (`model.anexoL`/`model.anexoLPassthrough`) quando ausente.
function buildAnexoLTodos(model) {
  const { nifA, nifB } = model.agregado;
  const porTitular = model.anexoLPorTitular || { A: model.anexoL };
  const passPorTitular = model.anexoLPassthroughPorTitular || { A: model.anexoLPassthrough };
  const partes = [buildAnexoL(model, nifA, porTitular.A, passPorTitular.A)];
  if (porTitular.B) partes.push(buildAnexoL(model, nifB, porTitular.B, passPorTitular.B));
  return partes.join("");
}

function buildAnexoSS(model) {
  const { ano, nifA } = model.agregado;
  return `<AnexoSS id="${esc(nifA)}">` +
    `<Quadro01/>` +
    `<Quadro02>${el("AnexoSSq02C04", ano)}</Quadro02>` +
    `<Quadro03>${el("AnexoSSq03C06", nifA)}</Quadro03>` +
    `<Quadro04/><Quadro05/><Quadro06/>` +
    `</AnexoSS>`;
}

function buildModelo3XML(model) {
  const partes = [];
  partes.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  partes.push(
    `<Modelo3IRSv2026 xmlns="http://www.dgci.gov.pt/2009/Modelo3IRSv2026" ` +
    `xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" versao="1" ` +
    `xsi:schemaLocation="http://www.dgci.gov.pt/2009/Modelo3IRSv2026 Modelo3IRSv2026.xsd">`
  );
  partes.push(buildRosto(model));
  partes.push(buildAnexoA(model));

  if (model.incluirAnexosVazios !== false) {
    const pass = model.anexosPassthrough || {};
    partes.push(buildAnexoBTodos(model));
    partes.push(buildAnexoE(model));
    partes.push(buildAnexoG(model));
    partes.push(pass.AnexoG1 || buildAnexoEsqueleto("AnexoG1", "AnexoG1", model, ["04", "05", "06", "07", "08"], true));
    partes.push(buildAnexoH(model));
    partes.push(buildAnexoJTodos(model));
    partes.push(buildAnexoLTodos(model));
    partes.push(pass.AnexoSS || buildAnexoSS(model));
  }

  partes.push(`</Modelo3IRSv2026>`);
  return partes.join("\n");
}

const api = { buildModelo3XML };

if (typeof module !== "undefined" && module.exports) {
  module.exports = api;
} else {
  root.IRSXml = api;
}

})(typeof window !== "undefined" ? window : globalThis);
