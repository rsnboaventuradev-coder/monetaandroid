/**
 * relatorios.js
 * Módulo para gerar relatórios visuais e insights financeiros.
 */
import { formatCurrency, formatDate } from '../utils/formatters.js';

let appInstance;
let selectedYear = new Date().getFullYear();
let selectedMonth = 'all'; // 'all' ou 0-11 (representando meses UTC 0-11)
let selectedType = 'all'; // 'all', 'PF', 'PJ'
let activeTab = 'fluxo_caixa';

const MONTHS = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

export function renderRelatorios(instance) {
    appInstance = instance;
    const { mainContent } = appInstance.ui;
    const availableYears = getAvailableYears();
    const monthOptions = MONTHS.map((month, index) => `<option value="${index}">${month}</option>`).join('');

    mainContent.innerHTML = `
        <div class="p-4 sm:p-6 lg:p-8 h-full flex flex-col overflow-y-auto">
            <header class="mb-8">
                <h1 class="text-3xl font-bold text-white">Central de Relatórios</h1>
                <p class="text-gray-400">Transforme os seus dados em decisões inteligentes.</p>
            </header>

             <div class="flex flex-col sm:flex-row items-center justify-between mb-6 gap-4">
                <div class="invest-tabs w-full sm:w-auto">
                    <button class="tab-item active" data-tab="fluxo_caixa">Fluxo de Caixa</button>
                    <button class="tab-item" data-tab="analise_despesas">Análise de Despesas</button>
                    <button class="tab-item" data-tab="evolucao_anual">Evolução Anual</button>
                    <button class="tab-item" data-tab="dre">DRE Simplificado</button>
                </div>
                <div class="flex items-center gap-2 w-full sm:w-auto">
                    <select id="type-selector" class="input-form text-sm py-1 bg-gray-700 w-full">
                        <option value="all">Todos os Tipos</option>
                        <option value="PF">Pessoal (PF)</option>
                        <option value="PJ">Profissional (PJ)</option>
                    </select>
                     <select id="month-selector" class="input-form text-sm py-1 bg-gray-700 w-full">
                        <option value="all">Ano Inteiro</option>
                        ${monthOptions}
                    </select>
                    <select id="year-selector" class="input-form text-sm py-1 bg-gray-700 w-24">
                        ${availableYears.map(year => `<option value="${year}" ${year === selectedYear ? 'selected' : ''}>${year}</option>`).join('')}
                    </select>
                </div>
            </div>

            <div id="report-content" class="mb-8"></div>

            <div class="chart-card mt-auto">
                <h3 class="card-header">Exportar Dados</h3>
                <p class="card-subtitle mb-4">Exporte suas transações do ano de ${selectedYear} para usar em outras ferramentas.</p>
                <div class="flex gap-4">
                    <button id="export-csv-btn" class="btn-secondary">Exportar para CSV</button>
                    <button id="export-json-btn" class="btn-secondary">Exportar para JSON</button>
                </div>
            </div>
        </div>
    `;

    // Garante que a aba ativa inicial seja definida corretamente
    activeTab = 'fluxo_caixa';
    document.querySelector('.tab-item[data-tab="fluxo_caixa"]').classList.add('active');

    renderActiveTabContent();
    addReportListeners();
}

function renderActiveTabContent() {
    const monthSelector = document.getElementById('month-selector');
    const typeSelector = document.getElementById('type-selector');
    const contentContainer = document.getElementById('report-content');
    if (!contentContainer) return;

    // Destroi gráfico anterior se existir para evitar sobreposição
    const canvasElements = contentContainer.querySelectorAll('canvas');
    canvasElements.forEach(canvas => {
        const existingChart = Chart.getChart(canvas);
        if (existingChart) {
            existingChart.destroy();
        }
    });


    // Controla a visibilidade dos filtros por aba
    const isYearlyTab = ['dre', 'evolucao_anual'].includes(activeTab);
    if (monthSelector) monthSelector.style.display = isYearlyTab ? 'none' : 'block';
    if (typeSelector) typeSelector.style.display = activeTab === 'dre' ? 'none' : 'block';

     switch (activeTab) {
        case 'fluxo_caixa':
            renderFluxoCaixaReport();
            break;
        case 'analise_despesas':
            renderAnaliseDespesasReport();
            break;
        case 'evolucao_anual':
            renderEvolucaoAnualReport();
            break;
        case 'dre':
            renderDREReport();
            break;
    }
}

function addReportListeners() {
    document.querySelectorAll('.tab-item').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const newTab = e.currentTarget.dataset.tab;
            if (activeTab !== newTab) { // Evita re-render desnecessário
                activeTab = newTab;
                document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
                e.currentTarget.classList.add('active');
                renderActiveTabContent();
            }
        });
    });

    document.getElementById('year-selector').addEventListener('change', (e) => {
        selectedYear = parseInt(e.target.value, 10);
        renderActiveTabContent();
         // Atualiza o texto do ano no botão de exportação
        const exportHeader = document.querySelector('.chart-card.mt-auto .card-subtitle');
        if (exportHeader) {
            exportHeader.textContent = `Exporte suas transações do ano de ${selectedYear} para usar em outras ferramentas.`;
        }
    });

    document.getElementById('month-selector').addEventListener('change', (e) => {
        selectedMonth = e.target.value === 'all' ? 'all' : parseInt(e.target.value, 10);
        renderActiveTabContent();
    });

    document.getElementById('type-selector').addEventListener('change', (e) => {
        selectedType = e.target.value;
        renderActiveTabContent();
    });

    document.getElementById('export-csv-btn').addEventListener('click', exportToCSV);
    document.getElementById('export-json-btn').addEventListener('click', exportToJSON);
}

function getFilteredData() {
    const { receitas = [], despesas = [] } = appInstance.state.data;

    // **FASE 1: Correção UTC** - Usa UTC para filtrar por ano
    let filteredReceitas = receitas.filter(r => {
        try {
            return new Date(r.data).getUTCFullYear() === selectedYear;
        } catch(e) { return false; }
    });
    let filteredDespesas = despesas.filter(d => {
        try {
            return new Date(d.data).getUTCFullYear() === selectedYear;
        } catch(e) { return false; }
    });

    // Filtra por mês (se não for anual) usando UTC
    if (!['evolucao_anual', 'dre'].includes(activeTab) && selectedMonth !== 'all') {
        filteredReceitas = filteredReceitas.filter(r => {
             try {
                return new Date(r.data).getUTCMonth() === selectedMonth;
             } catch(e) { return false; }
        });
        filteredDespesas = filteredDespesas.filter(d => {
             try {
                return new Date(d.data).getUTCMonth() === selectedMonth;
             } catch(e) { return false; }
        });
    }

    // Filtra por tipo (se não for DRE)
    if (activeTab !== 'dre' && selectedType !== 'all') {
        filteredReceitas = filteredReceitas.filter(r => r.tipo === selectedType);
        filteredDespesas = filteredDespesas.filter(d => d.tipo === selectedType);
    }

    return { filteredReceitas, filteredDespesas };
}


// --- ABA: FLUXO DE CAIXA ---

function renderFluxoCaixaReport() {
    const container = document.getElementById('report-content');
    if (!container) return;
    const { filteredReceitas, filteredDespesas } = getFilteredData();

    const totalReceitas = filteredReceitas.reduce((sum, r) => sum + r.valor, 0);
    const totalDespesas = filteredDespesas.reduce((sum, d) => sum + d.valor, 0);
    const lucroLiquido = totalReceitas - totalDespesas;

    container.innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div class="metric-card">
                <span class="card-title">Total de Receitas</span>
                <span class="card-value text-brand-green">${formatCurrency(totalReceitas)}</span>
            </div>
            <div class="metric-card">
                <span class="card-title">Total de Despesas</span>
                <span class="card-value text-brand-red">${formatCurrency(totalDespesas)}</span>
            </div>
            <div class="metric-card">
                <span class="card-title">Lucro Líquido</span>
                <span class="card-value ${lucroLiquido >= 0 ? 'text-brand-green' : 'text-brand-red'}">${formatCurrency(lucroLiquido)}</span>
            </div>
        </div>
        <div class="chart-card">
            <h3 class="card-header">Evolução Mensal (Receitas vs. Despesas)</h3>
            <p class="card-subtitle -mt-4 mb-4">Visão geral do ano de ${selectedYear}.</p>
            <div class="h-80"><canvas id="fluxoCaixaChart"></canvas></div>
        </div>
    `;

    renderFluxoCaixaChart();
}


function renderFluxoCaixaChart() {
    const ctx = document.getElementById('fluxoCaixaChart')?.getContext('2d');
    if (!ctx) return;

    // Pega dados do ano inteiro, independentemente do filtro de mês, mas respeita o tipo
    const { receitas = [], despesas = [] } = appInstance.state.data;
    // **FASE 1: Correção UTC**
    const yearReceitas = receitas.filter(r => new Date(r.data).getUTCFullYear() === selectedYear && (selectedType === 'all' || r.tipo === selectedType));
    const yearDespesas = despesas.filter(d => new Date(d.data).getUTCFullYear() === selectedYear && (selectedType === 'all' || d.tipo === selectedType));


    const labels = MONTHS;
    const receitasData = Array(12).fill(0);
    const despesasData = Array(12).fill(0);

    // **FASE 1: Correção UTC**
    yearReceitas.forEach(r => {
        try {
            const month = new Date(r.data).getUTCMonth();
            receitasData[month] += r.valor;
        } catch(e) {}
    });

    // **FASE 1: Correção UTC**
    yearDespesas.forEach(d => {
       try {
            const month = new Date(d.data).getUTCMonth();
            despesasData[month] += d.valor;
       } catch(e) {}
    });

    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Receitas',
                    data: receitasData,
                    backgroundColor: 'rgba(76, 175, 80, 0.7)',
                    borderRadius: 4,
                },
                {
                    label: 'Despesas',
                    data: despesasData,
                    backgroundColor: 'rgba(255, 82, 82, 0.7)',
                    borderRadius: 4,
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'top', labels: { color: '#9ca3af' } } },
            scales: {
                y: { ticks: { color: '#9ca3af' }, grid: { color: 'rgba(255, 255, 255, 0.1)' } },
                x: { ticks: { color: '#9ca3af' }, grid: { display: false } }
            }
        }
    });
}

// --- ABA: ANÁLISE DE DESPESAS ---

function renderAnaliseDespesasReport() {
    const container = document.getElementById('report-content');
    if (!container) return;
    const { filteredDespesas } = getFilteredData();
    const totalDespesas = filteredDespesas.reduce((sum, d) => sum + d.valor, 0);

    const gastosPorCategoria = filteredDespesas.reduce((acc, d) => {
        const categoria = d.subcategoria || 'Não Categorizado';
        acc[categoria] = (acc[categoria] || 0) + d.valor;
        return acc;
    }, {});

    const categoriasOrdenadas = Object.entries(gastosPorCategoria)
        .sort(([, a], [, b]) => b - a)
        .map(([nome, valor]) => ({
            nome,
            valor,
            percentual: totalDespesas > 0 ? (valor / totalDespesas) * 100 : 0
        }));

    if (filteredDespesas.length === 0) {
        container.innerHTML = `<div class="metric-card text-center"><p class="text-gray-400">Nenhuma despesa encontrada para os filtros selecionados.</p></div>`;
        return;
    }

    container.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div class="chart-card lg:col-span-2">
                <h3 class="card-header">Distribuição por Categoria</h3>
                <div class="h-80"><canvas id="despesasCategoriaChart"></canvas></div>
            </div>
            <div class="chart-card lg:col-span-3">
                <h3 class="card-header">Detalhes dos Gastos</h3>
                <div class="max-h-80 overflow-y-auto pr-2">
                    <!-- Desktop Header -->
                    <div class="hidden md:grid grid-cols-3 gap-4 text-xs text-gray-400 uppercase p-2 border-b border-gray-700">
                        <span>Categoria</span>
                        <span class="text-right">Valor Total</span>
                        <span class="text-right">% do Total</span>
                    </div>
                    <!-- Items -->
                    <div class="space-y-3 md:space-y-0">
                        ${categoriasOrdenadas.map(cat => `
                            <!-- Mobile Card -->
                            <div class="md:hidden bg-gray-800/50 p-3 rounded-lg space-y-2">
                                <div class="flex justify-between items-center">
                                    <span class="font-semibold text-white">${cat.nome}</span>
                                    <span class="font-bold text-brand-red">${formatCurrency(cat.valor)}</span>
                                </div>
                                <div class="flex items-center justify-end gap-2 text-sm">
                                    <span>${cat.percentual.toFixed(1)}%</span>
                                    <div class="progress-bar-container w-24">
                                        <div class="progress-bar" style="width: ${cat.percentual}%;"></div>
                                    </div>
                                </div>
                            </div>
                            <!-- Desktop Row -->
                            <div class="hidden md:grid grid-cols-3 gap-4 items-center p-2 hover:bg-gray-800/50 rounded-md">
                                <span class="truncate">${cat.nome}</span>
                                <span class="text-right font-semibold">${formatCurrency(cat.valor)}</span>
                                <div class="text-right">
                                    <div class="flex items-center justify-end gap-2">
                                        <span>${cat.percentual.toFixed(1)}%</span>
                                        <div class="progress-bar-container w-24">
                                            <div class="progress-bar" style="width: ${cat.percentual}%;"></div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        </div>
        <style>
            .progress-bar-container { background-color: #374151; border-radius: 99px; height: 8px; }
            .progress-bar { background-color: #FF5252; height: 100%; border-radius: 99px; }
        </style>
    `;

    renderDespesasCategoriaChart(categoriasOrdenadas);
}

function renderDespesasCategoriaChart(categorias) {
    const ctx = document.getElementById('despesasCategoriaChart')?.getContext('2d');
    if (!ctx) return;

    const labels = categorias.map(c => c.nome);
    const data = categorias.map(c => c.valor);

    const chartColors = [
        '#FF5252', '#D4AF37', '#3b82f6', '#a855f7', '#f97316',
        '#ec4899', '#10b981', '#6366f1', '#f59e0b', '#8b5cf6'
    ];

    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: chartColors,
                borderColor: '#0F0F12',
                borderWidth: 4,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#9ca3af', boxWidth: 12, padding: 20 }
                }
            }
        }
    });
}

// --- ABA: EVOLUÇÃO ANUAL ---

function renderEvolucaoAnualReport() {
    const container = document.getElementById('report-content');
    if (!container) return;
    container.innerHTML = `
        <div class="chart-card">
            <h3 class="card-header">Evolução Anual de Receitas, Despesas e Lucro (${selectedYear})</h3>
            <div class="h-96"><canvas id="evolucaoAnualChart"></canvas></div>
        </div>
    `;
    renderEvolucaoAnualChart();
}

function renderEvolucaoAnualChart() {
    const ctx = document.getElementById('evolucaoAnualChart')?.getContext('2d');
    if (!ctx) return;

    // Usa getFilteredData que já respeita o ano selecionado e o tipo (se aplicável)
    const { filteredReceitas, filteredDespesas } = getFilteredData();

    const labels = MONTHS;
    const receitasData = Array(12).fill(0);
    const despesasData = Array(12).fill(0);
    const lucroData = Array(12).fill(0);

    // **FASE 1: Correção UTC**
    filteredReceitas.forEach(r => {
        try {
            const month = new Date(r.data).getUTCMonth();
            receitasData[month] += r.valor;
        } catch(e) {}
    });
    // **FASE 1: Correção UTC**
    filteredDespesas.forEach(d => {
        try {
            const month = new Date(d.data).getUTCMonth();
            despesasData[month] += d.valor;
        } catch(e) {}
    });

    for (let i = 0; i < 12; i++) {
        lucroData[i] = receitasData[i] - despesasData[i];
    }

    new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Receitas',
                    data: receitasData,
                    borderColor: '#4CAF50',
                    backgroundColor: 'rgba(76, 175, 80, 0.1)',
                    fill: true,
                    tension: 0.3
                },
                {
                    label: 'Despesas',
                    data: despesasData,
                    borderColor: '#FF5252',
                    backgroundColor: 'rgba(255, 82, 82, 0.1)',
                    fill: true,
                    tension: 0.3
                },
                {
                    label: 'Lucro',
                    data: lucroData,
                    borderColor: '#D4AF37',
                    tension: 0.3,
                    borderDash: [5, 5]
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'top', labels: { color: '#9ca3af' } } },
            scales: {
                y: { ticks: { color: '#9ca3af' }, grid: { color: 'rgba(255, 255, 255, 0.1)' } },
                x: { ticks: { color: '#9ca3af' }, grid: { display: false } }
            }
        }
    });
}


// --- ABA: DRE ---

function renderDREReport() {
    const container = document.getElementById('report-content');
    if (!container) return;
    const { data } = appInstance.state;

    // **FASE 1: Correção UTC** - Usa UTC para filtrar por ano
    const receitasPJ = data.receitas.filter(r => r.tipo === 'PJ' && new Date(r.data).getUTCFullYear() === selectedYear);
    const despesasPJ = data.despesas.filter(d => d.tipo === 'PJ' && new Date(d.data).getUTCFullYear() === selectedYear);

    const receitaOperacionalBruta = receitasPJ.reduce((sum, r) => sum + r.valor, 0);
    const custosOperacionais = despesasPJ.filter(d => d.subcategoria !== 'Impostos' && d.subcategoria !== 'Pró-labore').reduce((sum, d) => sum + d.valor, 0);
    const lucroBruto = receitaOperacionalBruta - custosOperacionais;
    const proLabore = despesasPJ.filter(d => d.subcategoria === 'Pró-labore').reduce((sum, d) => sum + d.valor, 0);
    const impostos = despesasPJ.filter(d => d.subcategoria === 'Impostos').reduce((sum, d) => sum + d.valor, 0);
    const lucroLiquidoAntesImpostos = lucroBruto - proLabore;
    const lucroLiquidoFinal = lucroLiquidoAntesImpostos - impostos;

    container.innerHTML = `
        <div class="metric-card p-6">
            <h3 class="card-header mb-4">DRE - Demonstração do Resultado do Exercício (${selectedYear})</h3>
            <div class="overflow-x-auto">
                <table class="w-full text-left">
                    <tbody>
                        <tr class="border-b border-gray-700"><td class="py-2">Receita Operacional Bruta</td><td class="text-right text-brand-green font-semibold">${formatCurrency(receitaOperacionalBruta)}</td></tr>
                        <tr class="border-b border-gray-700"><td class="py-2">(-) Custos Operacionais</td><td class="text-right text-brand-red font-semibold">${formatCurrency(custosOperacionais)}</td></tr>
                        <tr class="border-b-2 border-white"><td class="py-2 font-bold">(=) Lucro Bruto</td><td class="text-right font-bold">${formatCurrency(lucroBruto)}</td></tr>
                        <tr class="border-b border-gray-700"><td class="py-2 pt-4">(-) Pró-labore</td><td class="text-right text-brand-red font-semibold">${formatCurrency(proLabore)}</td></tr>
                        <tr class="border-b-2 border-white"><td class="py-2 font-bold">(=) Lucro Líquido (Antes dos Impostos)</td><td class="text-right font-bold">${formatCurrency(lucroLiquidoAntesImpostos)}</td></tr>
                        <tr class="border-b border-gray-700"><td class="py-2 pt-4">(-) Impostos</td><td class="text-right text-brand-red font-semibold">${formatCurrency(impostos)}</td></tr>
                        <tr class="bg-gray-800/50"><td class="py-3 font-extrabold text-lg">(=) Lucro Líquido Final</td><td class="text-right font-extrabold text-lg ${lucroLiquidoFinal >= 0 ? 'text-brand-green' : 'text-brand-red'}">${formatCurrency(lucroLiquidoFinal)}</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

// --- FUNÇÕES DE EXPORTAÇÃO E UTILITÁRIOS ---

function exportToCSV() {
    const { receitas = [], despesas = [] } = appInstance.state.data;
    // **FASE 1: Correção UTC**
    const yearDataReceitas = receitas.filter(r => new Date(r.data).getUTCFullYear() === selectedYear);
    const yearDataDespesas = despesas.filter(d => new Date(d.data).getUTCFullYear() === selectedYear);

    let csvContent = "data:text/csv;charset=utf-8,Tipo Transacao,Data,Descricao/Cliente,Valor,Categoria,Tipo Conta (PF/PJ),Forma Pagamento\n";

    yearDataReceitas.forEach(r => {
        const description = (r.cliente || '').replace(/"/g, '""'); // Escape double quotes
        csvContent += `Receita,${r.data},"${description}",${r.valor},${r.subcategoria || ''},${r.tipo || ''},${r.pagamento || ''}\n`;
    });
    yearDataDespesas.forEach(d => {
         const description = (d.descricao || '').replace(/"/g, '""'); // Escape double quotes
        csvContent += `Despesa,${d.data},"${description}",${d.valor},${d.subcategoria || ''},${d.tipo || ''},${d.pagamento || ''}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `moneta_relatorio_${selectedYear}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
}

function exportToJSON() {
    const { receitas = [], despesas = [] } = appInstance.state.data;
     // **FASE 1: Correção UTC**
    const yearData = {
        ano: selectedYear,
        receitas: receitas.filter(r => new Date(r.data).getUTCFullYear() === selectedYear),
        despesas: despesas.filter(d => new Date(d.data).getUTCFullYear() === selectedYear),
    };

    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(yearData, null, 2))}`;
    const link = document.createElement("a");
    link.href = jsonString;
    link.download = `moneta_relatorio_${selectedYear}.json`;
    link.click();
    link.remove();
}

function getAvailableYears() {
    const { receitas = [], despesas = [] } = appInstance.state.data;
    const years = new Set();
    const currentYear = new Date().getFullYear();
    years.add(currentYear);

    // **FASE 1: Correção UTC**
    receitas.forEach(r => { try { years.add(new Date(r.data).getUTCFullYear()) } catch(e){} });
    despesas.forEach(d => { try { years.add(new Date(d.data).getUTCFullYear()) } catch(e){} });

    return Array.from(years).sort((a, b) => b - a);
}
