/**
 * prolabore.js
 * Módulo para gerenciar a retirada do pró-labore com metas e aportes parciais.
 */
import { formatCurrency, formatDate } from '../utils/formatters.js';
import { openModal, closeModal, openPrompt } from '../utils/modal.js';

let appInstance = null;

/**
 * Renderiza a visualização principal do Pró-labore.
 * @param {object} instance - A instância principal do MonetaApp.
 */
export function renderProLabore(instance) {
    appInstance = instance;
    renderProLaboreUI();
}

/**
 * Constrói a UI do módulo Pró-labore.
 */
function renderProLaboreUI() {
    const { mainContent } = appInstance.ui;
    const settings = appInstance.state.data.settings || {};
    const proLaboreValue = settings.proLaboreValue || 3500;
    const proLaboreDay = settings.proLaboreDay || 10;
    
    const { totalAportadoEsteMes, historicoMes } = getAportesDoMesAtual();
    const progresso = proLaboreValue > 0 ? (totalAportadoEsteMes / proLaboreValue) * 100 : 0;

    mainContent.innerHTML = `
        <div class="p-4 sm:p-6 lg:p-8 h-full flex flex-col">
            <header class="mb-8">
                <h1 class="text-3xl font-bold text-white">Retirada Pró-labore</h1>
                <p class="text-gray-400 max-w-2xl">Defina sua meta de "salário", faça aportes ao longo do mês e organize suas finanças PF e PJ.</p>
            </header>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <!-- Coluna Principal -->
                <div class="md:col-span-2 space-y-6">
                    <!-- Card de Progresso -->
                    <div class="metric-card">
                        <div class="flex justify-between items-center mb-4">
                            <h3 class="card-header mb-0">Progresso do Mês</h3>
                            <span class="text-sm font-semibold text-brand-gold">${progresso.toFixed(0)}%</span>
                        </div>
                        <div class="w-full bg-gray-700 rounded-full h-6 mb-2">
                            <div class="bg-brand-gold h-6 rounded-full flex items-center justify-center text-xs font-bold text-black" style="width: ${progresso > 100 ? 100 : progresso}%">${progresso.toFixed(0)}%</div>
                        </div>
                        <div class="flex justify-between text-sm">
                            <span class="font-bold text-white">${formatCurrency(totalAportadoEsteMes)}</span>
                            <span class="text-gray-400">Meta: ${formatCurrency(proLaboreValue)}</span>
                        </div>
                    </div>

                    <!-- Card de Histórico -->
                    <div class="chart-card">
                        <h3 class="card-header">Aportes Realizados este Mês</h3>
                        <div class="max-h-96 overflow-y-auto">
                            ${historicoMes.length > 0 ? `
                                <ul class="space-y-3">
                                    ${[...historicoMes].sort((a,b) => new Date(b.date) - new Date(a.date)).map(item => `
                                        <li class="flex justify-between items-center p-3 bg-gray-800/50 rounded-lg">
                                            <div>
                                                <p class="font-semibold text-white">Aporte Pró-labore</p>
                                                <p class="text-sm text-gray-400">Realizado em ${formatDate(item.date)}</p>
                                            </div>
                                            <p class="font-bold text-lg text-brand-green">${formatCurrency(item.value)}</p>
                                        </li>
                                    `).join('')}
                                </ul>
                            ` : `
                                <div class="text-center py-10">
                                    <p class="text-gray-500">Nenhum aporte realizado este mês.</p>
                                </div>
                            `}
                        </div>
                    </div>
                </div>

                <!-- Coluna Lateral -->
                <div class="space-y-6">
                     <div class="metric-card">
                         <button id="add-aporte-btn" class="btn-primary w-full">💰 Fazer Aporte</button>
                    </div>
                    <div class="metric-card text-center">
                        <span class="card-title">Sua Meta Mensal</span>
                        <span class="card-value text-brand-gold">${formatCurrency(proLaboreValue)}</span>
                        <button id="set-prolabore-btn" class="btn-secondary w-full mt-4 text-sm">Editar Meta</button>
                    </div>
                     <div class="metric-card text-center">
                        <span class="card-title">Dia Sugerido para Quitação</span>
                        <span class="card-value text-white">Dia ${proLaboreDay}</span>
                        <button id="set-day-btn" class="btn-secondary w-full mt-4 text-sm">Editar Dia</button>
                    </div>
                </div>
            </div>
        </div>
    `;

    addProLaboreListeners();
}

/**
 * Adiciona os listeners de eventos para os botões da UI.
 */
function addProLaboreListeners() {
    document.getElementById('add-aporte-btn').addEventListener('click', openAporteModal);
    document.getElementById('set-prolabore-btn').addEventListener('click', openSetProLaboreModal);
    document.getElementById('set-day-btn').addEventListener('click', openSetProLaboreDayModal);
}

/**
 * Abre o modal para o usuário definir ou alterar o valor da meta do pró-labore.
 */
function openSetProLaboreModal() {
    const currentValue = appInstance.state.data.settings.proLaboreValue || '3500';
    openPrompt({
        title: "Definir Meta do Pró-labore",
        message: "Qual o valor mensal que você pretende retirar como seu salário?",
        defaultValue: currentValue.toString(),
        onConfirm: (newValue) => {
            const value = parseFloat(newValue.replace(/\./g, '').replace(',', '.')) || 0;
            appInstance.state.data.settings.proLaboreValue = value;
            appInstance.saveData();
            renderProLaboreUI();
        }
    });
}

/**
 * Abre o modal para o usuário definir ou alterar o dia de pagamento.
 */
function openSetProLaboreDayModal() {
    const currentDay = appInstance.state.data.settings.proLaboreDay || '10';
    openPrompt({
        title: "Definir Dia Sugerido",
        message: "Qual o dia do mês que você usa como referência para quitar seu pró-labore?",
        defaultValue: currentDay.toString(),
        onConfirm: (newDay) => {
            const day = parseInt(newDay, 10) || 10;
            appInstance.state.data.settings.proLaboreDay = Math.max(1, Math.min(31, day));
            appInstance.saveData();
            renderProLaboreUI();
        }
    });
}

/**
 * Abre o modal para o usuário registrar um novo aporte.
 */
function openAporteModal() {
    openPrompt({
        title: "Fazer Aporte para Pró-labore",
        message: "Qual o valor que deseja transferir agora da sua conta PJ para a PF?",
        defaultValue: "",
        onConfirm: (aporteValue) => {
            const value = parseFloat(aporteValue.replace(/\./g, '').replace(',', '.')) || 0;
            if (value > 0) {
                createAporteTransactions(value);
            }
        }
    });
}

/**
 * Cria as transações de despesa (PJ) e receita (PF) para um aporte.
 * @param {number} aporteValue - O valor do aporte a ser registrado.
 */
function createAporteTransactions(aporteValue) {
    const today = new Date().toISOString().split('T')[0];
    appInstance.state.data.despesas.push({
        id: `desp_pro_${Date.now()}`,
        descricao: 'Aporte Pró-labore',
        valor: aporteValue,
        data: today,
        tipo: 'PJ',
        subcategoria: 'Pró-labore',
        pagamento: 'Transferência'
    });
    appInstance.state.data.receitas.push({
        id: `rec_pro_${Date.now()}`,
        cliente: 'Aporte Salário de Sócio',
        valor: aporteValue,
        data: today,
        tipo: 'PF',
        subcategoria: 'Salário de Sócio',
        pagamento: 'Transferência'
    });
    if (!appInstance.state.data.proLaboreAportes) {
        appInstance.state.data.proLaboreAportes = [];
    }
    appInstance.state.data.proLaboreAportes.push({
        date: today,
        value: aporteValue
    });
    appInstance.saveData();
    appInstance.refreshSidebar();
    renderProLaboreUI();
}

/**
 * Calcula o total de aportes e retorna o histórico do mês atual.
 * @returns {{totalAportadoEsteMes: number, historicoMes: Array}}
 */
function getAportesDoMesAtual() {
    const history = appInstance.state.data.proLaboreAportes || [];
    const today = new Date();
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();
    const historicoMes = history.filter(item => {
        const itemDate = new Date(item.date);
        return itemDate.getMonth() === currentMonth && itemDate.getFullYear() === currentYear;
    });
    const totalAportadoEsteMes = historicoMes.reduce((sum, item) => sum + item.value, 0);
    return { totalAportadoEsteMes, historicoMes };
}

