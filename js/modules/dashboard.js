/**
 * dashboard.js
 * Painel principal da aplicação.
 */
import { formatCurrency } from '../utils/formatters.js';
import { startImportFlow } from './importacao.js';

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

let appInstance;
let selectedYear;
let selectedMonth;

function getAvailableYears() {
    const { receitas, despesas } = appInstance.state.data;
    const years = new Set();
    const currentYear = new Date().getFullYear();
    years.add(currentYear);

    // Usa UTC para evitar problemas de fuso horário
    (receitas || []).forEach(r => years.add(new Date(r.data).getUTCFullYear()));
    (despesas || []).forEach(d => years.add(new Date(d.data).getUTCFullYear()));

    return Array.from(years).sort((a, b) => b - a);
}

export function renderDashboard(instance, container) {
    appInstance = instance;
    const hoje = new Date();
    selectedYear = hoje.getFullYear(); // Usar getFullYear padrão para a seleção inicial
    selectedMonth = hoje.getMonth();   // Usar getMonth padrão para a seleção inicial

    const availableYears = getAvailableYears();
    const yearOptions = availableYears.map(y => `<option value="${y}" ${y === selectedYear ? 'selected' : ''}>${y}</option>`).join('');
    const monthOptions = MONTHS.map((m, i) => `<option value="${i}" ${i === selectedMonth ? 'selected' : ''}>${m}</option>`).join('');

    container.innerHTML = `
        <div class="p-4 sm:p-6 lg:p-8">
            <header class="mb-8">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 class="text-3xl font-bold text-white">Dashboard</h1>
                        <p class="text-gray-400">Sua visão geral financeira.</p>
                    </div>
                    <div class="flex items-center gap-2 mt-4 sm:mt-0">
                        <select id="dashboard-month-selector" class="input-form text-sm py-1 bg-gray-700">${monthOptions}</select>
                        <select id="dashboard-year-selector" class="input-form text-sm py-1 bg-gray-700 w-24">${yearOptions}</select>
                    </div>
                </div>
            </header>

            <!-- Ações Rápidas -->
            <div class="mb-8 p-6 bg-gray-800/50 rounded-lg flex flex-col sm:flex-row items-center gap-4">
                <div class="flex-1">
                    <h3 class="text-xl font-semibold text-white">Ações Rápidas</h3>
                    <p class="text-gray-400 text-sm">Adicione transações ou importe seus extratos.</p>
                </div>
                <div class="flex gap-3">
                    <button id="quick-add-receita" class="btn-secondary">Nova Receita</button>
                    <button id="quick-add-despesa" class="btn-secondary">Nova Despesa</button>
                    <button id="quick-import-extrato" class="btn-primary">Importar Extrato</button>
                </div>
            </div>

            <div id="dashboard-content"></div>
        </div>
    `;

    addDashboardListeners();
    renderDashboardContent();

    // Adiciona listeners para os botões de ação rápida
    document.getElementById('quick-add-receita').addEventListener('click', () => appInstance.navigateTo('receitas'));
    document.getElementById('quick-add-despesa').addEventListener('click', () => appInstance.navigateTo('despesas'));
    document.getElementById('quick-import-extrato').addEventListener('click', () => startImportFlow(appInstance));
}

function addDashboardListeners() {
    document.getElementById('dashboard-month-selector').addEventListener('change', (e) => {
        selectedMonth = parseInt(e.target.value, 10);
        renderDashboardContent();
    });
    document.getElementById('dashboard-year-selector').addEventListener('change', (e) => {
        selectedYear = parseInt(e.target.value, 10);
        renderDashboardContent();
    });
}

function renderDashboardContent() {
    const contentContainer = document.getElementById('dashboard-content');
    if (!contentContainer) return;

    contentContainer.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- Coluna da Esquerda -->
            <div class="space-y-6">
                <!-- Balanço do Mês -->
                <div class="chart-card">
                     <h3 class="card-header">Balanço do Mês</h3>
                     <div class="h-60"><canvas id="balancoMensalChart"></canvas></div>
                </div>
                <!-- Resumos PF e PJ -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div id="resumo-pf" class="metric-card p-4"></div>
                    <div id="resumo-pj" class="metric-card p-4"></div>
                </div>
                 <!-- Próximas Contas -->
                <div class="chart-card">
                     <h3 class="card-header">Contas a Pagar no Mês</h3>
                     <div id="proximas-contas-list"></div>
                </div>
            </div>
            <!-- Coluna da Direita -->
            <div class="space-y-6">
                <!-- Análise de Carteira (ARCA) -->
                <div id="arca-analysis-card" class="chart-card"></div>
            </div>
        </div>
    `;

    const { data } = appInstance.state;
    renderBalancomMensalChart(data);
    renderResumos(data);
    renderProximasContas(data);
    renderArcaAnalysis(data);
}

function renderBalancomMensalChart(data) {
    const ctx = document.getElementById('balancoMensalChart')?.getContext('2d');
    if (!ctx) return;

    // **FASE 1: Correção UTC**
    const totalReceitas = (data.receitas || [])
        .filter(r => new Date(r.data).getUTCMonth() === selectedMonth && new Date(r.data).getUTCFullYear() === selectedYear)
        .reduce((sum, r) => sum + r.valor, 0);

    // **FASE 1: Correção UTC**
    const totalDespesas = (data.despesas || [])
        .filter(d => new Date(d.data).getUTCMonth() === selectedMonth && new Date(d.data).getUTCFullYear() === selectedYear)
        .reduce((sum, d) => sum + d.valor, 0);

    // Destroi gráfico anterior se existir para evitar sobreposição
    const existingChart = Chart.getChart(ctx);
    if (existingChart) {
        existingChart.destroy();
    }

    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: [MONTHS[selectedMonth]],
            datasets: [
                { label: 'Receitas', data: [totalReceitas], backgroundColor: '#4CAF50', borderRadius: 4 },
                { label: 'Despesas', data: [totalDespesas], backgroundColor: '#FF5252', borderRadius: 4 }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom', labels: { color: '#9ca3af' } } },
            scales: {
                y: { ticks: { color: '#9ca3af' }, grid: { color: 'rgba(255, 255, 255, 0.1)' } },
                x: { ticks: { color: '#9ca3af' }, grid: { display: false } }
            }
        }
    });
}

function renderResumos(data) {
    // **FASE 1: Correção UTC**
    const filterByMonthAndType = (transacoes, tipo) => (transacoes || [])
        .filter(t => new Date(t.data).getUTCMonth() === selectedMonth && new Date(t.data).getUTCFullYear() === selectedYear && t.tipo === tipo)
        .reduce((sum, t) => sum + t.valor, 0);

    const totalReceitasPF = filterByMonthAndType(data.receitas, 'PF');
    const totalDespesasPF = filterByMonthAndType(data.despesas, 'PF');

    const totalReceitasPJ = filterByMonthAndType(data.receitas, 'PJ');
    const totalDespesasPJ = filterByMonthAndType(data.despesas, 'PJ');

    const resumoPFElement = document.getElementById('resumo-pf');
    const resumoPJElement = document.getElementById('resumo-pj');

    if (resumoPFElement) {
        resumoPFElement.innerHTML = `
            <h4 class="card-title text-blue-300">Resumo Pessoal (PF)</h4>
            <div class="mt-2">
                <p class="text-sm text-gray-400">Receitas: <span class="font-semibold text-brand-green">${formatCurrency(totalReceitasPF)}</span></p>
                <p class="text-sm text-gray-400">Despesas: <span class="font-semibold text-brand-red">${formatCurrency(totalDespesasPF)}</span></p>
            </div>
        `;
    }
    if (resumoPJElement) {
        resumoPJElement.innerHTML = `
             <h4 class="card-title text-purple-300">Resumo Profissional (PJ)</h4>
            <div class="mt-2">
                <p class="text-sm text-gray-400">Receitas: <span class="font-semibold text-brand-green">${formatCurrency(totalReceitasPJ)}</span></p>
                <p class="text-sm text-gray-400">Despesas: <span class="font-semibold text-brand-red">${formatCurrency(totalDespesasPJ)}</span></p>
            </div>
        `;
    }
}

function renderProximasContas(data) {
    const container = document.getElementById('proximas-contas-list');
    if (!container) return;

    const hoje = new Date();
    // Usa UTC para comparação consistente com diaVencimento
    const diaHojeUTC = hoje.getUTCDate();
    const mesHojeUTC = hoje.getUTCMonth();
    const anoHojeUTC = hoje.getUTCFullYear();

    const isMesCorrente = mesHojeUTC === selectedMonth && anoHojeUTC === selectedYear;

    const contasDoMes = (data.recorrentes || [])
        .filter(r => r.tipo === 'despesa')
        .sort((a, b) => a.diaVencimento - b.diaVencimento);

    if (contasDoMes.length === 0) {
        container.innerHTML = `<p class="text-center text-sm text-gray-500 py-4">Nenhuma conta recorrente cadastrada.</p>`;
        return;
    }

    container.innerHTML = `
        <ul class="space-y-3">
            ${contasDoMes.map(conta => {
                const isVencida = isMesCorrente && conta.diaVencimento < diaHojeUTC;
                return `
                <li class="flex justify-between items-center text-sm ${isVencida ? 'opacity-50' : ''}">
                    <div>
                        <p class="font-semibold text-white">${conta.descricao}</p>
                        <p class="text-xs text-gray-400">Vence dia ${conta.diaVencimento}</p>
                    </div>
                    <p class="font-medium text-red-400">${formatCurrency(conta.valor)}</p>
                </li>
            `}).join('')}
        </ul>
    `;
}

function renderArcaAnalysis(data) {
    const container = document.getElementById('arca-analysis-card');
    if (!container) return;

    const investedPatrimony = (data.contas || [])
        .filter(c => c.classeAtivo && c.classeAtivo !== 'Caixa')
        .reduce((sum, c) => sum + (c.valorAtual || c.custoTotal || 0), 0);

    if (investedPatrimony === 0) {
        container.innerHTML = `
            <h3 class="card-header">Análise de Carteira (ARCA)</h3>
            <p class="text-center text-sm text-gray-500 py-8">Adicione suas contas de investimento para receber dicas de alocação.</p>
        `;
        return;
    }

    const allocation = (data.contas || []).reduce((acc, c) => {
        if (c.classeAtivo && c.classeAtivo !== 'Caixa') {
            let key = c.classeAtivo;
            // Simplifica agrupamento para ARCA
            if (c.classeAtivo === 'Renda Variável') key = 'Ações';
            if (c.classeAtivo === 'Criptoativos') key = 'Cripto';
            // Assume que Renda Fixa já está correto
            // Ignora outros tipos ou adiciona lógica se necessário (ex: 'Dólar/Ouro')
            if (['Renda Fixa', 'Ações', 'Cripto'].includes(key)) {
                 acc[key] = (acc[key] || 0) + (c.valorAtual || c.custoTotal || 0);
            } else {
                 acc['Outros'] = (acc['Outros'] || 0) + (c.valorAtual || c.custoTotal || 0);
            }
        }
        return acc;
    }, {});

     // Define a meta ARCA (considerando 'Outros' como neutro ou a ser redistribuído)
    const arcaIdeal = { 'Renda Fixa': 0.25, 'Ações': 0.25, 'Cripto': 0.25 /* , 'Dólar/Ouro': 0.25 */ };
    let insight = '';
    const currentAllocationText = [];
    let belowTargetFound = false;

    // Calcula percentuais e gera texto
    for (const key in arcaIdeal) {
        const currentPercent = (allocation[key] || 0) / investedPatrimony;
        currentAllocationText.push(`<strong>${key}:</strong> ${(currentPercent * 100).toFixed(1)}%`);
    }
     if(allocation['Outros'] > 0){
        currentAllocationText.push(`<strong>Outros:</strong> ${((allocation['Outros'] || 0) / investedPatrimony * 100).toFixed(1)}%`);
    }

    // Gera insight
    for (const key in arcaIdeal) {
        const currentPercent = (allocation[key] || 0) / investedPatrimony;
        if (currentPercent < (arcaIdeal[key] * 0.8)) { // Se estiver significativamente abaixo do ideal
            insight = `Sua carteira parece subalocada em <strong>${key}</strong>. Considere aumentar sua posição para melhorar a diversificação.`;
            belowTargetFound = true;
            break;
        }
    }

    if (!belowTargetFound) {
        insight = "Parabéns! Sua carteira de investimentos parece bem diversificada e alinhada com os princípios de proteção patrimonial (considerando as classes ARCA principais).";
    }


    container.innerHTML = `
        <h3 class="card-header">Análise de Carteira (ARCA)</h3>
        <p class="card-subtitle mb-4">Sua alocação de investimentos atual:</p>
        <p class="text-sm text-white mb-4">${currentAllocationText.join(' / ')}</p>
        <div class="info-card">
             <h4 class="font-semibold text-brand-green mb-1">💡 Dica de Otimização</h4>
             <p class="text-sm text-gray-300">${insight}</p>
        </div>
    `;
}
