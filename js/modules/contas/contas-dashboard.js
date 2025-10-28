/**
 * contas-dashboard.js (Aba de Dashboard de Contas)
 */
import { formatCurrency } from '../../utils/formatters.js';

export function renderContasDashboardTab(appInstance, container) {
    const { data } = appInstance.state;
    const contas = data.contas || [];
    
    const patrimonioTotal = contas.reduce((sum, conta) => sum + (conta.valorAtual || conta.custoTotal || conta.valor || 0), 0);
    const totalAportado = contas.filter(c => c.classeAtivo !== 'Caixa').reduce((sum, conta) => sum + (conta.custoTotal || (conta.valor > 0 ? conta.valor : 0) || 0), 0);
    
    const crescimento = patrimonioTotal - totalAportado;
    const crescimentoPercent = totalAportado > 0 ? (crescimento / totalAportado) * 100 : 0;
    
    const rebalanceHTML = renderRebalanceamentoARCA(contas);

    container.innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div class="metric-card">
                <span class="card-title">Património Total</span>
                <span class="card-value">${formatCurrency(patrimonioTotal)}</span>
                <span class="card-subtitle ${crescimento >= 0 ? 'text-brand-green' : 'text-brand-red'}">${crescimentoPercent.toFixed(2)}% (${formatCurrency(crescimento)})</span>
            </div>
            <div class="metric-card">
                <span class="card-title">Total Aportado em Investimentos</span>
                <span class="card-value">${formatCurrency(totalAportado)}</span>
                <span class="card-subtitle">Soma de todos os aportes</span>
            </div>
            <div class="metric-card">
                <span class="card-title">vs. CDI (Exemplo)</span>
                <span class="card-value text-brand-green">+2.3%</span>
                <span class="card-subtitle">Acima do benchmark</span>
            </div>
        </div>
        
        ${rebalanceHTML}

        <div class="grid grid-cols-1 lg:grid-cols-5 gap-6 mt-6">
            <div class="chart-card lg:col-span-2">
                <h3 class="card-header">Alocação da Carteira</h3>
                <div class="h-80"><canvas id="alocacaoChart"></canvas></div>
            </div>
            <div class="chart-card lg:col-span-3">
                <h3 class="card-header">Evolução Patrimonial</h3>
                <div class="h-80"><canvas id="evolucaoChart"></canvas></div>
            </div>
        </div>
    `;
    
    renderAlocacaoChart(appInstance);
    renderEvolucaoChart(appInstance);
}

function renderRebalanceamentoARCA(contas) {
    const investedPatrimony = (contas || [])
        .filter(c => c.classeAtivo && c.classeAtivo !== 'Caixa')
        .reduce((sum, c) => sum + (c.valorAtual || c.custoTotal || 0), 0);

    if (investedPatrimony === 0) {
        return `
            <div class="chart-card">
                <h3 class="card-header">Rebalanceamento de Carteira (ARCA)</h3>
                <p class="text-center text-sm text-gray-500 py-8">Adicione seus investimentos para receber sugestões de rebalanceamento.</p>
            </div>
        `;
    }

    const arcaClasses = {
        'Renda Fixa': { target: 0.25, current: 0, color: 'bg-blue-500' },
        'Ações': { target: 0.25, current: 0, color: 'bg-orange-500' },
        'Cripto': { target: 0.25, current: 0, color: 'bg-purple-500' },
        'Dólar/Ouro': { target: 0.25, current: 0, color: 'bg-yellow-500' }
    };
    
    contas.forEach(conta => {
        const value = conta.valorAtual || conta.custoTotal || 0;
        switch (conta.classeAtivo) {
            case 'Renda Fixa':
                arcaClasses['Renda Fixa'].current += value;
                break;
            case 'Renda Variável':
                arcaClasses['Ações'].current += value;
                break;
            case 'Criptoativos':
                arcaClasses['Cripto'].current += value;
                break;
        }
    });

    let suggestionsHTML = '';
    for (const key in arcaClasses) {
        const idealValue = investedPatrimony * arcaClasses[key].target;
        const difference = idealValue - arcaClasses[key].current;
        const currentPercent = investedPatrimony > 0 ? (arcaClasses[key].current / investedPatrimony) * 100 : 0;
        
        let suggestionText = '';
        if (difference > 5) {
            suggestionText = `<span class="text-brand-green">Aportar ${formatCurrency(difference)}</span>`;
        } else if (difference < -5) {
            suggestionText = `<span class="text-brand-red">Excesso de ${formatCurrency(Math.abs(difference))}</span>`;
        } else {
            suggestionText = `<span class="text-gray-400">Balanceado</span>`;
        }

        suggestionsHTML += `
            <div>
                <div class="flex justify-between items-center mb-1">
                    <span class="font-semibold text-white">${key}</span>
                    <span class="text-sm text-gray-400">${currentPercent.toFixed(1)}% / <span class="font-semibold text-white">${arcaClasses[key].target * 100}%</span></span>
                </div>
                <div class="rebalance-bar-container">
                    <div class="rebalance-bar ${arcaClasses[key].color}" style="width: ${Math.min(currentPercent, 100)}%;"></div>
                    <div class="rebalance-target-line" style="left: ${arcaClasses[key].target * 100}%;"></div>
                </div>
                <div class="text-xs text-right mt-1">${suggestionText}</div>
            </div>
        `;
    }

    return `
        <div class="chart-card">
            <h3 class="card-header">Rebalanceamento de Carteira (ARCA)</h3>
            <p class="card-subtitle mb-4">Compare sua alocação atual com o ideal de 25% para cada classe de ativo.</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                ${suggestionsHTML}
            </div>
        </div>
    `;
}

function renderAlocacaoChart(appInstance) {
    const ctx = document.getElementById('alocacaoChart')?.getContext('2d');
    if (!ctx) return;

    const { data } = appInstance.state;
    const alocacao = (data.contas || []).reduce((acc, conta) => {
        const categoria = conta.classeAtivo || 'Caixa';
        acc[categoria] = (acc[categoria] || 0) + (conta.valorAtual || conta.custoTotal || conta.valor || 0);
        return acc;
    }, {});

    const labels = Object.keys(alocacao).length > 0 ? Object.keys(alocacao) : ['Sem Dados'];
    const valores = Object.keys(alocacao).length > 0 ? Object.values(alocacao) : [1];

    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: valores,
                backgroundColor: ['#4CAF50', '#3b82f6', '#f97316', '#a855f7', '#ec4899', '#64748b'],
                borderColor: '#0F0F12',
                borderWidth: 4,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: '#9ca3af', boxWidth: 12, padding: 20 } }
            }
        }
    });
}

function renderEvolucaoChart(appInstance) {
    const ctx = document.getElementById('evolucaoChart')?.getContext('2d');
    if (!ctx) return;

    const { data } = appInstance.state;
    const aportes = (data.contas || []).filter(c => c.data).sort((a, b) => new Date(a.data) - new Date(b.data));
    const historico = {};
    
    aportes.forEach(aporte => {
        const dataAporte = new Date(aporte.data);
        const mesAno = new Date(dataAporte.getUTCFullYear(), dataAporte.getUTCMonth(), dataAporte.getUTCDate())
            .toLocaleDateString('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' }).replace('. de','');
        historico[mesAno] = (historico[mesAno] || 0) + (aporte.custoTotal || aporte.valor || 0);
    });

    const labels = [];
    const valores = [];
    let acumulado = 0;
    for(const mes in historico) {
        acumulado += historico[mes];
        labels.push(mes.charAt(0).toUpperCase() + mes.slice(1));
        valores.push(acumulado);
    }
    
    if (labels.length === 0) {
        labels.push('Início');
        valores.push(0);
    }
    
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Património',
                data: valores,
                borderColor: '#4CAF50',
                backgroundColor: 'rgba(76, 175, 80, 0.2)',
                fill: true,
                tension: 0.3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { ticks: { color: '#9ca3af' }, grid: { color: 'rgba(255, 255, 255, 0.1)' } },
                x: { ticks: { color: '#9ca3af' }, grid: { display: false } }
            }
        }
    });
}
