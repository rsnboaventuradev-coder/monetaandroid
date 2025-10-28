/**
 * formatters.js
 * Funções utilitárias para formatação de dados, como moeda e datas.
 */

/**
 * Formata um número para o padrão de moeda brasileiro (R$).
 * @param {number} value - O valor numérico a ser formatado.
 * @returns {string} - O valor formatado como "R$ 1.234,56".
 */
export function formatCurrency(value) {
    if (typeof value !== 'number' || isNaN(value)) { // Check for NaN as well
        value = 0;
    }
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(value);
}

/**
 * Formata um objeto Date ou uma string de data para o padrão "dd/mm/aaaa".
 * @param {string|Date} dateString - A data a ser formatada.
 * @returns {string} - A data formatada.
 */
export function formatDate(dateString) {
    try {
        // As strings de data (ex: '2025-10-16') são interpretadas como UTC.
        // Para evitar que a formatação local altere o dia (ex: para 15/10 em fusos -03:00),
        // forçamos a formatação a usar o fuso horário UTC.
        // Adiciona tratamento para objetos Date
        const date = dateString instanceof Date ? dateString : new Date(dateString);
         // Verifica se a data é válida antes de formatar
        if (isNaN(date.getTime())) {
            throw new Error('Invalid date value');
        }
        return new Intl.DateTimeFormat('pt-BR', {
            timeZone: 'UTC' // Mantém UTC para consistência com o armazenamento YYYY-MM-DD
        }).format(date);
    } catch (error) {
        console.error("Erro ao formatar data:", dateString, error);
        return 'Data inválida';
    }
}


/**
 * Converte uma string de moeda no formato "R$ 1.234,56" ou "1234,56" ou "1.234" para um número float.
 * @param {string} currencyString - A string de moeda a ser convertida.
 * @returns {number} - O valor numérico. Retorna 0 se a string for inválida.
 */
export function parseCurrency(currencyString) {
    if (typeof currencyString !== 'string') {
        return 0;
    }
    // Remove R$, espaços e pontos (milhar)
    let cleanString = currencyString.replace('R$', '').trim().replace(/\./g, '');
    // Substitui a última vírgula por ponto (decimal)
    cleanString = cleanString.replace(/,([^,]*)$/, '.$1');
    // Remove quaisquer vírgulas restantes (caso o usuário tenha digitado errado)
    cleanString = cleanString.replace(/,/g, '');
    const value = parseFloat(cleanString);
    return isNaN(value) ? 0 : value;
}

/**
 * Formata um valor numérico como string de moeda brasileira (sem R$) para uso em inputs.
 * Ex: 1234.56 -> "1.234,56"
 * @param {number} value O valor numérico.
 * @returns {string} O valor formatado.
 */
export function formatCurrencyForInput(value) {
    if (typeof value !== 'number' || isNaN(value)) {
        value = 0;
    }
    // Usa toLocaleString para formatação inicial e remove o símbolo da moeda
    return value.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}
