/**
 * utils-contas.js (Utilitários do Módulo de Contas)
 * Centraliza funções de cálculo partilhadas entre as abas.
 */

/**
 * Calcula a meta da reserva de emergência com base na média de despesas dos últimos 3 meses.
 * @param {Array} despesas - A lista completa de despesas do utilizador.
 * @param {number} meses - O número de meses desejado para a reserva (padrão: 6).
 * @returns {{metaReserva: number, mediaCustosMensais: number}}
 */
export function calcularMetaReserva(despesas = [], meses = 6) {
    const hoje = new Date();
    const tresMesesAtras = new Date(hoje);
    tresMesesAtras.setUTCMonth(hoje.getUTCMonth() - 3); // Usa UTC para consistência
    tresMesesAtras.setUTCDate(1); // Garante que começa no início do mês
    tresMesesAtras.setUTCHours(0, 0, 0, 0);

    const dataLimiteISO = tresMesesAtras.toISOString().split('T')[0];

    // Filtra despesas dos últimos 3 meses COMPLETOS (ou menos, se houver poucos dados)
    // Considera apenas despesas 'PF' (Pessoais) para a reserva pessoal. Ajuste se necessário.
    const despesasRecentes = despesas.filter(d => {
        try {
            // Filtro inicial por data string (mais rápido)
             if (d.data < dataLimiteISO) return false;
            // Filtro preciso por objeto Date (UTC) e tipo
            const dataDespesa = new Date(d.data);
            return !isNaN(dataDespesa.getTime()) && dataDespesa >= tresMesesAtras && d.tipo === 'PF';
        } catch(e) { return false; } // Ignora datas inválidas
    });

    let totalGasto = 0;
    let mesesConsiderados = 0;
    const mesesComGastos = new Set();

    // Calcula total gasto e conta meses distintos nos últimos 3 meses
    despesasRecentes.forEach(d => {
        totalGasto += d.valor;
        try {
            const dataDespesa = new Date(d.data);
            const mesAno = `${dataDespesa.getUTCFullYear()}-${dataDespesa.getUTCMonth()}`;
            mesesComGastos.add(mesAno);
        } catch(e) {}
    });

    mesesConsiderados = mesesComGastos.size;

    // Calcula a média mensal
    let mediaCustosMensais = 0;
    if (mesesConsiderados > 0) {
        mediaCustosMensais = totalGasto / mesesConsiderados;
    } else {
        // Se não houver despesas nos últimos 3 meses, usa uma estimativa ou valor padrão
        // Tenta buscar a média de meses anteriores ou usa um valor fixo seguro
        const despesasPF = despesas.filter(d => d.tipo === 'PF');
        if (despesasPF.length > 0) {
             const totalGeralPF = despesasPF.reduce((sum, d) => sum + d.valor, 0);
             const mesesGerais = new Set(despesasPF.map(d => {
                 try {
                     const dt = new Date(d.data); return `${dt.getUTCFullYear()}-${dt.getUTCMonth()}`;
                 } catch(e){ return null; }
             }).filter(Boolean)).size;
             mediaCustosMensais = mesesGerais > 0 ? totalGeralPF / mesesGerais : 2000; // Usa média geral ou 2000
        } else {
            mediaCustosMensais = 2000; // Valor padrão mínimo se não houver NENHUMA despesa PF
        }
        console.warn("Calculando média da reserva com base em dados limitados ou padrão.");
    }


    const metaReservaCalculada = mediaCustosMensais * meses;

    // Define um valor mínimo absoluto para a meta (ex: R$ 6000)
    const metaMinimaAbsoluta = 6000;
    const metaReservaFinal = Math.max(metaReservaCalculada, metaMinimaAbsoluta);

    console.log(`Cálculo Reserva: Média Mensal=${mediaCustosMensais.toFixed(2)}, Meses=${meses}, Meta Calculada=${metaReservaCalculada.toFixed(2)}, Meta Final=${metaReservaFinal.toFixed(2)}`);

    return { metaReserva: metaReservaFinal, mediaCustosMensais };
}


/**
 * Verifica se a reserva de emergência do utilizador está completa.
 * @param {object} appInstance - A instância principal do MonetaApp.
 * @returns {boolean} - True se a reserva estiver completa ou acima da meta.
 */
export function isReservaCompleta(appInstance) {
    const { data } = appInstance.state;
    const mesesParaReserva = data.settings?.mesesReserva || 6;

    // Passa o array de despesas para a função calcularMetaReserva
    const { metaReserva } = calcularMetaReserva(data.despesas, mesesParaReserva);

    // Considera como reserva ativos de Renda Fixa marcados como tal E contas Caixa/Banco do tipo PF
    const valorReservaAtual = (data.contas || [])
        .filter(conta =>
            (conta.classeAtivo === 'Renda Fixa' && conta.isReservaEmergencia) ||
            (conta.classeAtivo === 'Caixa' && conta.tipo === 'PF') // Inclui saldo PF
        )
        .reduce((sum, conta) => sum + (conta.valorAtual || conta.valor || 0), 0);

    console.log(`Verificação Reserva: Valor Atual=${valorReservaAtual.toFixed(2)}, Meta=${metaReserva.toFixed(2)}`);

    return valorReservaAtual >= metaReserva;
}
