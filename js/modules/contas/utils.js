/**
 * utils.js (Utilitários do Módulo de Investimentos)
 * Centraliza funções de cálculo partilhadas entre as abas de investimento.
 */

/**
 * Calcula a meta da reserva de emergência.
 * @param {Array} despesas - A lista de despesas do utilizador.
 * @param {number} meses - O número de meses para a reserva (ex: 6).
 * @returns {{metaReserva: number, mediaCustosMensais: number}}
 */
export function calcularMetaReserva(despesas, meses = 6) {
    const tresMesesAtras = new Date();
    tresMesesAtras.setMonth(tresMesesAtras.getMonth() - 3);
    const despesasRecentes = (despesas || []).filter(d => new Date(d.data) >= tresMesesAtras);
    const totalGasto = despesasRecentes.reduce((sum, d) => sum + d.valor, 0);
    const mediaCustosMensais = totalGasto > 0 ? totalGasto / 3 : 0;
    const metaReserva = mediaCustosMensais * meses;
    return { metaReserva: metaReserva > 0 ? metaReserva : 3000, mediaCustosMensais }; // Retorna 3000 como mínimo
}

/**
 * Verifica se a reserva de emergência do utilizador está completa.
 * @param {object} appInstance - A instância principal do MonetaApp.
 * @returns {boolean}
 */
export function isReservaCompleta(appInstance) {
    const { data } = appInstance.state;
    const mesesParaReserva = data.settings?.mesesReserva || 6;
    const { metaReserva } = calcularMetaReserva(data.despesas, mesesParaReserva);
    const valorReservaAtual = (data.investimentos || [])
        .filter(inv => inv.categoria === 'Reserva de Emergência')
        .reduce((sum, inv) => sum + inv.valor, 0);
    return valorReservaAtual >= metaReserva;
}