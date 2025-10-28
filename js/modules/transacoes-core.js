/**
 * transacoes-core.js
 * Módulo central para gerenciar a lógica comum de receitas e despesas.
 */
import { formatCurrency, formatDate, parseCurrency } from '../utils/formatters.js';

let appInstance = null;
let config = {};
let currentFilters = {}; // Inicializa os filtros aqui

// Função principal chamada por receitas.js e despesas.js
export function renderTransactionView(instance, viewConfig) {
    appInstance = instance;
    config = viewConfig;
    const { mainContent } = appInstance.ui;

    mainContent.innerHTML = `
        <div class="p-4 sm:p-6 lg:p-8 h-full flex flex-col">
            <header id="transaction-header" class="hidden md:flex justify-between items-center mb-6"></header>

            <div class="invest-tabs mb-6">
                <button class="tab-item active" data-tab="lancamentos">Lançamentos</button>
                <button class="tab-item" data-tab="recorrentes">Recorrentes</button>
            </div>

            <div id="transaction-content-container" class="flex-1 overflow-y-auto"></div>
        </div>
    `;

    addTabListeners();
    // Define a aba ativa inicial antes de renderizar o conteúdo
    config.activeTab = 'lancamentos';
    document.querySelector('.tab-item[data-tab="lancamentos"]').classList.add('active'); // Garante que a aba visualmente correta esteja ativa
    renderActiveTabContent();
}

function addTabListeners() {
    document.querySelectorAll('.tab-item').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const newTab = e.currentTarget.dataset.tab;
            // Só re-renderiza se a aba realmente mudou
            if (config.activeTab !== newTab) {
                config.activeTab = newTab;
                document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
                e.currentTarget.classList.add('active');
                renderActiveTabContent();
            }
        });
    });
}

function renderActiveTabContent() {
    // Reseta filtros apenas se estiver mudando para a aba de lançamentos
    if (config.activeTab === 'lancamentos') {
        const hoje = new Date();
        currentFilters = {
            tipo: 'todos',
            categoria: 'todas',
            mes: hoje.getMonth(), // Mês local para seleção inicial
            ano: hoje.getFullYear() // Ano local para seleção inicial
        };
    }

    // Atualiza o header principal do app (mobile)
    if (appInstance.ui.headerTitle) {
        appInstance.ui.headerTitle.textContent = config.activeTab === 'lancamentos' ? config.title : `${config.title} Recorrentes`;
    }

    renderHeader(); // Renderiza o header ANTES do conteúdo principal

    // Renderiza o conteúdo da aba ativa
    switch (config.activeTab) {
        case 'lancamentos':
            renderLancamentosList();
            break;
        case 'recorrentes':
            config.renderRecorrentesList(); // Chama a função específica passada na config
            break;
    }
}


function renderHeader() {
    const header = document.getElementById('transaction-header');
    if (!header) return;

    const allTransactions = appInstance.state.data[config.dataKey] || [];
    // **FASE 1: Correção UTC** - Usa UTC para determinar os anos disponíveis
    const availableYears = [...new Set(allTransactions.map(t => new Date(t.data).getUTCFullYear()))].sort((a, b) => b - a);
    const currentYear = new Date().getFullYear(); // Ano local ainda é útil para default
    if (!availableYears.includes(currentYear)) {
        availableYears.unshift(currentYear);
    }

    // Usa currentFilters.ano e currentFilters.mes para os valores selecionados
    const yearOptions = availableYears.map(year => `<option value="${year}" ${year === currentFilters.ano ? 'selected' : ''}>${year}</option>`).join('');
    const monthOptions = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]
        .map((month, index) => `<option value="${index}" ${index === currentFilters.mes ? 'selected' : ''}>${month}</option>`).join('');

    let filtersHTML = '';
    if (config.activeTab === 'lancamentos') {
        const allCategories = [...new Set(allTransactions.map(t => t.subcategoria))].sort();
        const categoryOptions = allCategories.map(cat => `<option value="${cat}" ${cat === currentFilters.categoria ? 'selected' : ''}>${cat}</option>`).join('');

        filtersHTML = `
            <div class="flex items-center gap-2">
                <select id="transaction-filter-month" class="input-form text-sm py-1 bg-gray-700">${monthOptions}</select>
                <select id="transaction-filter-year" class="input-form text-sm py-1 bg-gray-700">${yearOptions}</select>
                <select id="transaction-filter-tipo" class="input-form text-sm py-1 bg-gray-700">
                    <option value="todos" ${currentFilters.tipo === 'todos' ? 'selected' : ''}>Todos os Tipos</option>
                    <option value="PF" ${currentFilters.tipo === 'PF' ? 'selected' : ''}>Pessoal (PF)</option>
                    <option value="PJ" ${currentFilters.tipo === 'PJ' ? 'selected' : ''}>Profissional (PJ)</option>
                </select>
                <select id="transaction-filter-categoria" class="input-form text-sm py-1 bg-gray-700">
                    <option value="todas" ${currentFilters.categoria === 'todas' ? 'selected' : ''}>Todas as Categorias</option>
                    ${categoryOptions}
                </select>
            </div>
        `;
    }

    header.innerHTML = `
        <div>
            <h1 class="text-2xl font-bold text-white">${config.activeTab === 'lancamentos' ? config.title : `${config.title} Recorrentes`}</h1>
        </div>
        <div class="flex items-center gap-4">
            ${filtersHTML}
            <button id="add-transaction-btn" class="btn-primary">${config.activeTab === 'lancamentos' ? config.addBtnText : `Novo ${config.type === 'receita' ? 'Receb.' : 'Pag.'} Recorrente`}</button>
        </div>
    `;

    // Reanexa os listeners após recriar o header
    const addBtn = document.getElementById('add-transaction-btn');
    if (addBtn) {
        addBtn.addEventListener('click', () => {
            if (config.activeTab === 'lancamentos') config.openModal();
            else config.openRecorrenteModal();
        });
    }

    if (config.activeTab === 'lancamentos') {
        const monthFilter = document.getElementById('transaction-filter-month');
        const yearFilter = document.getElementById('transaction-filter-year');
        const typeFilter = document.getElementById('transaction-filter-tipo');
        const categoryFilter = document.getElementById('transaction-filter-categoria');

        if (monthFilter) monthFilter.addEventListener('change', (e) => { currentFilters.mes = parseInt(e.target.value, 10); renderLancamentosList(); });
        if (yearFilter) yearFilter.addEventListener('change', (e) => { currentFilters.ano = parseInt(e.target.value, 10); renderLancamentosList(); });
        if (typeFilter) typeFilter.addEventListener('change', (e) => { currentFilters.tipo = e.target.value; renderLancamentosList(); });
        if (categoryFilter) categoryFilter.addEventListener('change', (e) => { currentFilters.categoria = e.target.value; renderLancamentosList(); });
    }
}


function renderLancamentosList() {
    const container = document.getElementById('transaction-content-container');
    if (!container) {
        console.error("Container de conteúdo não encontrado!");
        return;
    }

    // Garante que currentFilters exista.
    if (!currentFilters || typeof currentFilters.mes === 'undefined' || typeof currentFilters.ano === 'undefined') {
        console.warn("Filtros não inicializados, resetando para o mês/ano atual.");
        const hoje = new Date();
        currentFilters = {
            tipo: 'todos',
            categoria: 'todas',
            mes: hoje.getMonth(),
            ano: hoje.getFullYear()
        };
        // Atualiza visualmente os selects se o header já foi renderizado
         const monthSelect = document.getElementById('transaction-filter-month');
         const yearSelect = document.getElementById('transaction-filter-year');
         if(monthSelect) monthSelect.value = currentFilters.mes;
         if(yearSelect) yearSelect.value = currentFilters.ano;
    }

    const allTransactions = appInstance.state.data[config.dataKey] || [];

    const summaryData = calcularSumarioMensal(allTransactions);
    const summaryHTML = createSummaryHTML(summaryData);

    // **FASE 1: Correção UTC** - Usa UTC para filtrar
    const transacoesFiltradas = allTransactions
        .filter(t => {
            try {
                const data = new Date(t.data);
                 // Verifica se a data é válida
                if (isNaN(data.getTime())) return false;
                return data.getUTCMonth() === currentFilters.mes && data.getUTCFullYear() === currentFilters.ano;
            } catch (e) {
                console.error("Erro ao processar data da transação:", t, e);
                return false; // Ignora transações com data inválida
            }
        })
        .filter(t => currentFilters.tipo === 'todos' || t.tipo === currentFilters.tipo)
        .filter(t => currentFilters.categoria === 'todas' || t.subcategoria === currentFilters.categoria)
        .sort((a, b) => new Date(b.data) - new Date(a.data)); // Ordenação por data ainda funciona bem

    let listHTML;
    if (transacoesFiltradas.length === 0) {
        listHTML = `
            <div class="text-center py-16 px-6 bg-gray-800/50 rounded-lg mt-6">
                ${config.emptyState.icon}
                <h3 class="text-xl font-semibold text-white mb-2">${config.emptyState.title}</h3>
                <p class="text-gray-400">${config.emptyState.message}</p>
            </div>
        `;
    } else {
        listHTML = `<div class="space-y-3 mt-6">${transacoesFiltradas.map(config.itemTemplate).join('')}</div>`;
    }

    container.innerHTML = summaryHTML + listHTML;
    config.addActionListeners(); // Reanexa listeners aos itens da lista
}

function calcularSumarioMensal(transacoes) {
    const mesAtualUTC = currentFilters.mes;
    const anoAtualUTC = currentFilters.ano;

    // Calcula mês/ano anterior em UTC
    let anoAnteriorUTC = anoAtualUTC;
    let mesAnteriorUTC = mesAtualUTC - 1;
    if (mesAnteriorUTC < 0) {
        mesAnteriorUTC = 11;
        anoAnteriorUTC -= 1;
    }

    // **FASE 1: Correção UTC** - Usa UTC para filtrar
    const transacoesMesAtual = transacoes.filter(t => {
        try {
            const data = new Date(t.data);
            return !isNaN(data.getTime()) && data.getUTCMonth() === mesAtualUTC && data.getUTCFullYear() === anoAtualUTC;
        } catch(e) { return false; }
    });

    // **FASE 1: Correção UTC** - Usa UTC para filtrar
    const transacoesMesAnterior = transacoes.filter(t => {
        try {
            const data = new Date(t.data);
            return !isNaN(data.getTime()) && data.getUTCMonth() === mesAnteriorUTC && data.getUTCFullYear() === anoAnteriorUTC;
        } catch(e) { return false; }
    });

    const totalMesAtual = transacoesMesAtual.reduce((sum, t) => sum + t.valor, 0);
    const totalMesAnterior = transacoesMesAnterior.reduce((sum, t) => sum + t.valor, 0);

    let comparativo = 0;
    if (totalMesAnterior > 0) {
        comparativo = ((totalMesAtual - totalMesAnterior) / totalMesAnterior) * 100;
    } else if (totalMesAtual > 0) {
        comparativo = 100; // Ou Infinity, mas 100% parece mais razoável para UI
    }

    const porAgrupamento = transacoesMesAtual.reduce((acc, t) => {
        const key = t[config.summaryGroupKey] || 'Outros';
        acc[key] = (acc[key] || 0) + t.valor;
        return acc;
    }, {});

    const topAgrupamento = Object.entries(porAgrupamento).sort((a, b) => b[1] - a[1])[0];

    return {
        totalMesAtual,
        comparativo,
        topFonte: topAgrupamento ? { nome: topAgrupamento[0], valor: topAgrupamento[1] } : { nome: 'N/A', valor: 0 }
    };
}


function createSummaryHTML({ totalMesAtual, comparativo, topFonte }) {
    // Garante que comparativo seja um número finito para exibição
    const comparativoValido = isFinite(comparativo) ? comparativo : 0;
    const comparativoText = comparativoValido >= 0 ? `+${comparativoValido.toFixed(0)}%` : `${comparativoValido.toFixed(0)}%`;
    const comparativoColor = (config.type === 'receita' && comparativoValido >= 0) || (config.type === 'despesa' && comparativoValido < 0) ? 'text-brand-green' : 'text-brand-red';

    return `
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="metric-card p-4">
                <span class="card-title">${config.summaryTitles.total}</span>
                <span class="card-value" style="color: ${config.mainColor};">${formatCurrency(totalMesAtual)}</span>
            </div>
            <div class="metric-card p-4">
                <span class="card-title">${config.summaryTitles.topSource}</span>
                <span class="card-value text-white text-xl truncate" title="${topFonte.nome}">${topFonte.nome}</span>
                <span class="card-subtitle">${formatCurrency(topFonte.valor)}</span>
            </div>
            <div class="metric-card p-4">
                <span class="card-title">vs. Mês Anterior</span>
                <span class="card-value ${comparativoColor}">${comparativoText}</span>
                 <span class="card-subtitle">${config.summaryTitles.comparison(comparativoValido)}</span>
            </div>
        </div>
    `;
}
