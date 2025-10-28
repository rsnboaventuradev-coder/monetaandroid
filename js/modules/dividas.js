/**
 * dividas.js
 * Módulo para gerenciar dívidas, como financiamentos e empréstimos.
 */
import { formatCurrency, formatDate } from '../utils/formatters.js';
import { openModal, closeModal, openConfirmation } from '../utils/modal.js';

let appInstance = null;

export function renderDividas(instance) {
    appInstance = instance;
    const { mainContent } = appInstance.ui;

    mainContent.innerHTML = `
        <div class="p-4 sm:p-6 lg:p-8 h-full flex flex-col">
            <header class="mb-8">
                <h1 class="text-3xl font-bold text-white mb-2">💸 Gestão de Dívidas</h1>
                <p class="text-gray-400 max-w-2xl">Controle seus financiamentos e empréstimos, e planeje sua quitação.</p>
            </header>
            <div class="flex justify-end mb-6">
                <button id="add-divida-btn" class="btn-primary">Nova Dívida</button>
            </div>
            <div id="dividas-list-container" class="flex-1 overflow-y-auto space-y-6"></div>
        </div>
    `;

    renderDividasList();
    document.getElementById('add-divida-btn').addEventListener('click', () => openDividaModal());
}

function renderDividasList() {
    const container = document.getElementById('dividas-list-container');
    const { dividas = [] } = appInstance.state.data;

    if (dividas.length === 0) {
        container.innerHTML = `<div class="text-center py-16 px-6 bg-gray-800/50 rounded-lg">
            <h3 class="text-xl font-semibold text-white mb-2">Nenhuma dívida registrada.</h3>
            <p class="text-gray-400">Adicione suas dívidas para começar a acompanhar seu progresso de quitação.</p>
        </div>`;
        return;
    }

    container.innerHTML = dividas.map(divida => {
        const valorRestante = divida.valorTotal - divida.valorPago;
        const progresso = (divida.valorPago / divida.valorTotal) * 100;

        return `
            <div class="metric-card">
                <div class="flex justify-between items-start">
                    <div>
                        <h3 class="card-header mb-1">${divida.nome}</h3>
                        <span class="text-xs text-gray-400">Credor: ${divida.credor}</span>
                    </div>
                    <div class="flex gap-2">
                        <button class="pagar-divida-btn btn-secondary text-sm" data-id="${divida.id}">Pagar</button>
                    </div>
                </div>
                <div class="mt-4">
                    <div class="w-full bg-gray-700 rounded-full h-4">
                        <div class="bg-brand-green h-4 rounded-full text-black text-xs font-bold flex items-center justify-center" style="width: ${progresso}%">
                            ${progresso.toFixed(0)}%
                        </div>
                    </div>
                    <div class="flex justify-between text-sm mt-2">
                        <span class="font-semibold text-white">${formatCurrency(divida.valorPago)}</span>
                        <span class="text-gray-400">de ${formatCurrency(divida.valorTotal)}</span>
                    </div>
                </div>
                <div class="mt-4 pt-3 border-t border-gray-700 text-sm text-gray-300">
                    <p>Valor restante: <strong class="text-white">${formatCurrency(valorRestante)}</strong></p>
                </div>
            </div>
        `;
    }).join('');
    
    addDividasActionListeners();
}

function addDividasActionListeners() {
    document.querySelectorAll('.pagar-divida-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const dividaId = e.currentTarget.dataset.id;
            openPagamentoModal(dividaId);
        });
    });
}

function openDividaModal(dividaId = null) {
    const isEditing = dividaId !== null;
    const divida = isEditing ? appInstance.state.data.dividas.find(d => d.id === dividaId) : {};
    const title = isEditing ? 'Editar Dívida' : 'Adicionar Nova Dívida';

    const modalContent = `
        <form id="divida-form" class="space-y-4">
            <div>
                <label class="label-form">Nome da Dívida</label>
                <input type="text" id="divida-nome" class="input-form" value="${divida.nome || ''}" placeholder="Ex: Financiamento do Carro" required>
            </div>
            <div>
                <label class="label-form">Nome do Credor</label>
                <input type="text" id="divida-credor" class="input-form" value="${divida.credor || ''}" placeholder="Ex: Banco XYZ" required>
            </div>
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="label-form">Valor Total da Dívida</label>
                    <input type="text" id="divida-valor-total" class="input-form" value="${(divida.valorTotal || '').toString().replace('.', ',')}" required>
                </div>
                <div>
                    <label class="label-form">Valor já Pago (Opcional)</label>
                    <input type="text" id="divida-valor-pago" class="input-form" value="${(divida.valorPago || '0').toString().replace('.', ',')}" >
                </div>
            </div>
            <div class="flex justify-end gap-3 mt-6">
                 <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                 <button type="submit" class="btn-primary">Salvar Dívida</button>
            </div>
        </form>
    `;
    openModal({ title, content: modalContent, showFooter: false });

    document.getElementById('divida-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const form = e.target;
        const dividaData = {
            id: dividaId || `divida_${Date.now()}`,
            nome: form.querySelector('#divida-nome').value,
            credor: form.querySelector('#divida-credor').value,
            valorTotal: parseFloat(form.querySelector('#divida-valor-total').value.replace(',', '.')) || 0,
            valorPago: parseFloat(form.querySelector('#divida-valor-pago').value.replace(',', '.')) || 0,
        };

        if (isEditing) {
            const index = appInstance.state.data.dividas.findIndex(d => d.id === dividaId);
            appInstance.state.data.dividas[index] = dividaData;
        } else {
            appInstance.state.data.dividas.push(dividaData);
        }
        appInstance.saveData();
        closeModal();
        renderDividasList();
    });
}

function openPagamentoModal(dividaId) {
    const divida = appInstance.state.data.dividas.find(d => d.id === dividaId);
    if (!divida) return;

    const modalContent = `
        <form id="pagamento-divida-form" class="space-y-4">
            <p class="text-sm text-gray-400">A registrar um pagamento para <strong class="text-white">${divida.nome}</strong>. Esta ação também irá criar um registo na sua lista de despesas.</p>
            <div>
                <label class="label-form">Valor do Pagamento</label>
                <input type="text" id="pagamento-valor" class="input-form" required>
            </div>
             <div>
                <label class="label-form">Data do Pagamento</label>
                <input type="date" id="pagamento-data" class="input-form" value="${new Date().toISOString().split('T')[0]}" required>
            </div>
            <div class="flex justify-end gap-3 mt-6">
                 <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                 <button type="submit" class="btn-primary">Confirmar Pagamento</button>
            </div>
        </form>
    `;
    openModal({ title: `Pagar ${divida.nome}`, content: modalContent, showFooter: false });

    document.getElementById('pagamento-divida-form').addEventListener('submit', e => {
        e.preventDefault();
        const valor = parseFloat(document.getElementById('pagamento-valor').value.replace(',', '.')) || 0;
        if (valor <= 0) return;

        // Atualiza o valor pago na dívida
        divida.valorPago += valor;

        // Cria uma despesa correspondente
        appInstance.state.data.despesas.push({
            id: `desp_divida_${Date.now()}`,
            descricao: `Pagamento: ${divida.nome}`,
            valor,
            data: document.getElementById('pagamento-data').value,
            subcategoria: 'Pagamento de Dívidas',
            tipo: 'PF',
            pagamento: 'Transferência'
        });

        appInstance.saveData();
        closeModal();
        renderDividasList();
        appInstance.refreshSidebar();
    });
}
