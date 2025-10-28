/**
 * categories.js
 * Centraliza a lógica para obter categorias, agora incluindo as customizadas pelo usuário.
 */

const defaultCategories = {
    receita: {
        'PF': ["Salário de Sócio", "Devolução", "Rendimento", "Outros"],
        'PJ': ["Consulta", "Serviço", "Venda", "Honorários", "Outros"]
    },
    despesa: {
        'PF': [
            "Alimentação (Extras)", "Lazer", "Transporte", 
            "Plano de Saúde", "Cartão de Crédito", "Hobbies", "Outros"
        ],
        'PJ': [
            "Laboratório", "Material Clínico", "Aluguel", "Marketing",
            "Manutenção Equip.", "Software", "Impostos", "Outros"
        ]
    }
};

const professionSpecificCategories = {
    receita: {
        'Dentista': ["Consulta", "Prótese", "Clareamento"],
        'Professor': ["Aula Particular", "Curso Online", "Consultoria"],
        'Advogado': ["Honorários", "Consultoria Jurídica", "Parecer"],
    }
};

/**
 * Retorna as categorias de receita, unindo as padrões com as customizadas pelo usuário.
 * @param {string} profession - A profissão do usuário.
 * @param {string} type - 'PF' ou 'PJ'.
 * @param {Array} userCategories - Lista de categorias customizadas de receita do usuário.
 * @returns {string[]} Uma lista de categorias.
 */
export function getRevenueCategories(profession, type, userCategories = []) {
    const base = defaultCategories.receita[type] || [];
    const specific = professionSpecificCategories.receita[profession] || [];
    // Evita duplicatas e une todas as fontes
    return [...new Set([...specific, ...base, ...userCategories])];
}

/**
 * Retorna as categorias de despesa, unindo as padrões com as customizadas pelo usuário.
 * @param {string} type - 'PF' ou 'PJ'.
 * @param {Array} userCategories - Lista de categorias customizadas de despesa do usuário.
 * @returns {string[]} Uma lista de categorias.
 */
export function getExpenseCategories(type, userCategories = []) {
    const base = defaultCategories.despesa[type] || [];
    // Evita duplicatas e une todas as fontes
    return [...new Set([...base, ...userCategories])];
}
