/**
 * contas.js (Controlador Principal)
 * Módulo que gere a navegação das abas da Central de Contas.
 */
import { openModal, closeModal } from '../../utils/modal.js';
import { renderContasDashboardTab } from './contas-dashboard.js';
import { renderRendaFixaTab } from './renda-fixa.js';
import { renderRendaVariavelTab } from './renda-variavel.js';
import { renderCriptoTab } from './cripto.js';
import { renderCaixaBancosTab } from './caixa-bancos.js'; // Importa o novo módulo

let appInstance = null;
let activeTab = 'dashboard';

export function renderContas(instance) {
    appInstance = instance;
    const { mainContent } = appInstance.ui;

    mainContent.innerHTML = `
        <div class="p-4 sm:p-6 lg:p-8 h-full flex flex-col overflow-y-auto">
            <header class="flex justify-between items-center mb-6">
                 <div>
                    <h1 class="text-3xl font-bold text-white">Minhas Contas</h1>
                    <p class="text-gray-400">Gerencie e acompanhe todo o seu património em um só lugar.</p>
                </div>
                <button id="add-conta-btn" class="btn-primary">Adicionar Nova Conta</button>
            </header>

            <div class="invest-tabs mb-6">
                <button class="tab-item active" data-tab="dashboard">📊 Dashboard</button>
                <button class="tab-item" data-tab="caixa-bancos">🏦 Caixa e Bancos</button>
                <button class="tab-item" data-tab="renda-fixa">🔵 Renda Fixa</button>
                <button class="tab-item" data-tab="renda-variavel">🟠 Renda Variável</button>
                <button class="tab-item" data-tab="cripto">🟣 Criptos</button>
            </div>

            <div id="contas-tab-content" class="flex-1"></div>
        </div>
    `;

    addTabListeners();
    renderActiveTabContent();
}

function openAddAccountTypeModal() {
    const modalContent = `
        <p class="text-gray-300 text-center mb-6">O que você deseja adicionar?</p>
        <div class="space-y-4">
            <button id="add-investimento-btn" class="option-button w-full text-left">
                <strong class="block">Conta de Investimento</strong>
                <span class="text-sm text-gray-400">Para Renda Fixa, Ações, Cripto, etc.</span>
            </button>
            <button id="add-caixa-btn" class="option-button w-full text-left">
                 <strong class="block">Conta de Caixa e Banco</strong>
                <span class="text-sm text-gray-400">Para contas correntes, poupança, dinheiro físico.</span>
            </button>
        </div>
    `;
    openModal({
        title: "Selecione o Tipo de Conta",
        content: modalContent,
        showFooter: false,
        onReady: () => {
            document.getElementById('add-investimento-btn').addEventListener('click', () => {
                closeModal();
                // Por padrão, leva para a aba de Renda Fixa para adicionar um novo investimento
                changeTab('renda-fixa');
                // Simula um clique no botão de adicionar daquela aba
                setTimeout(() => document.getElementById('add-rf-btn')?.click(), 100);
            });
            document.getElementById('add-caixa-btn').addEventListener('click', () => {
                closeModal();
                changeTab('caixa-bancos');
                setTimeout(() => document.getElementById('add-caixa-btn')?.click(), 100);
            });
        }
    });
}


function changeTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
    document.querySelector(`.tab-item[data-tab="${tabName}"]`).classList.add('active');
    renderActiveTabContent();
}

function addTabListeners() {
    document.getElementById('add-conta-btn').addEventListener('click', openAddAccountTypeModal);

    document.querySelectorAll('.tab-item').forEach(tab => {
        tab.addEventListener('click', (e) => changeTab(e.currentTarget.dataset.tab));
    });
}

function renderActiveTabContent() {
    const contentContainer = document.getElementById('contas-tab-content');
    if (!contentContainer) return;

    switch (activeTab) {
        case 'dashboard':
            renderContasDashboardTab(appInstance, contentContainer);
            break;
        case 'caixa-bancos':
            renderCaixaBancosTab(appInstance, contentContainer);
            break;
        case 'renda-fixa':
            renderRendaFixaTab(appInstance, contentContainer);
            break;
        case 'renda-variavel':
            renderRendaVariavelTab(appInstance, contentContainer);
            break;
        case 'cripto':
            renderCriptoTab(appInstance, contentContainer);
            break;
        default:
            contentContainer.innerHTML = `<div class="text-center p-10 bg-gray-800/50 rounded-lg">
                <h3 class="text-xl font-semibold text-white">Em Construção</h3>
                <p class="text-gray-400">Esta seção estará disponível em breve.</p>
            </div>`;
    }
}

