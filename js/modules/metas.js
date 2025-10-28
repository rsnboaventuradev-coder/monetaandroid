/**
 * metas.js
 * Módulo para gerenciar metas financeiras.
 */
import { formatCurrency, formatDate } from '../utils/formatters.js';
import { openModal, closeModal, openPrompt } from '../utils/modal.js';

let appInstance;

export function renderMetas(instance) {
    appInstance = instance;
    const { mainContent } = appInstance.ui;
    
    mainContent.innerHTML = `
        <div class="p-4 sm:p-6 lg:p-8 h-full flex flex-col">
            <header class="flex justify-between items-center mb-8">
                <div>
                    <h1 class="text-3xl font-bold text-white">🎯 Minhas Metas</h1>
                    <p class="text-gray-400 max-w-2xl">Defina seus objetivos e acompanhe o progresso para alcançá-los.</p>
                </div>
                <button id="add-meta-btn" class="btn-primary">Nova Meta</button>
            </header>
            <div id="metas-list-container" class="flex-1 overflow-y-auto space-y-6"></div>
        </div>
    `;

    renderMetasList();
    document.getElementById('add-meta-btn').addEventListener('click', () => openMetaModal());
}

function renderMetasList() {
    const container = document.getElementById('metas-list-container');
    const { metas = [] } = appInstance.state.data;

    if (metas.length === 0) {
        container.innerHTML = `<div class="text-center py-16 px-6 bg-gray-800/50 rounded-lg">
            <h3 class="text-xl font-semibold text-white mb-2">Nenhuma meta criada.</h3>
            <p class="text-gray-400">Defina sua primeira meta e comece a construir seus sonhos.</p>
        </div>`;
        return;
    }

    container.innerHTML = metas.map(meta => {
        const totalDepositado = (meta.depositos || []).reduce((sum, d) => sum + d.valor, 0);
        const progresso = meta.valorAlvo > 0 ? (totalDepositado / meta.valorAlvo) * 100 : 0;
        const restante = meta.valorAlvo - totalDepositado;

        return `
            <div class="metric-card">
                <div class="flex justify-between items-start">
                    <div>
                        <h3 class="card-header mb-1">${meta.nome}</h3>
                        <span class="text-xs text-gray-400">Objetivo: ${formatCurrency(meta.valorAlvo)} até ${formatDate(meta.dataAlvo)}</span>
                    </div>
                    <div class="flex gap-2">
                        <button class="add-deposito-btn btn-secondary text-sm" data-id="${meta.id}">Depositar</button>
                    </div>
                </div>
                <div class="mt-4">
                    <div class="w-full bg-gray-700 rounded-full h-4">
                        <div class="bg-brand-green h-4 rounded-full text-black text-xs font-bold flex items-center justify-center" style="width: ${progresso}%">
                            ${progresso.toFixed(0)}%
                        </div>
                    </div>
                    <div class="flex justify-between text-sm mt-2">
                        <span class="font-semibold text-white">${formatCurrency(totalDepositado)}</span>
                        <span class="text-gray-400">de ${formatCurrency(meta.valorAlvo)}</span>
                    </div>
                </div>
                <div class="mt-4 pt-3 border-t border-gray-700 text-sm text-gray-300">
                    <p>Falta: <strong class="text-white">${formatCurrency(restante)}</strong></p>
                </div>
            </div>
        `;
    }).join('');
    
    addMetasActionListeners();
}

function addMetasActionListeners() {
    document.querySelectorAll('.add-deposito-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const metaId = e.currentTarget.dataset.id;
            openDepositoModal(metaId);
        });
    });
}

function openMetaModal(metaId = null) {
    const isEditing = metaId !== null;
    const meta = isEditing ? appInstance.state.data.metas.find(m => m.id === metaId) : {};
    const title = isEditing ? 'Editar Meta' : 'Criar Nova Meta';

    const modalContent = `
        <form id="meta-form" class="space-y-4">
            <div>
                <label class="label-form">Nome da Meta</label>
                <input type="text" id="meta-nome" class="input-form" value="${meta.nome || ''}" placeholder="Ex: Viagem de Férias, Carro Novo" required>
            </div>
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="label-form">Valor Alvo</label>
                    <input type="text" id="meta-valor-alvo" class="input-form" value="${(meta.valorAlvo || '').toString().replace('.', ',')}" placeholder="R$ 0,00" required>
                </div>
                <div>
                    <label class="label-form">Data Alvo</label>
                    <input type="date" id="meta-data-alvo" class="input-form" value="${meta.dataAlvo || ''}" required>
                </div>
            </div>
            <div class="flex justify-end gap-3 mt-6">
                 <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                 <button type="submit" class="btn-primary">Salvar Meta</button>
            </div>
        </form>
    `;
    openModal({ title, content: modalContent, showFooter: false });

    document.getElementById('meta-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const form = e.target;
        const metaData = {
            id: metaId || `meta_${Date.now()}`,
            nome: form.querySelector('#meta-nome').value,
            valorAlvo: parseFloat(form.querySelector('#meta-valor-alvo').value.replace(',', '.')) || 0,
            dataAlvo: form.querySelector('#meta-data-alvo').value,
            depositos: meta.depositos || [],
        };

        if (isEditing) {
            const index = appInstance.state.data.metas.findIndex(m => m.id === metaId);
            appInstance.state.data.metas[index] = metaData;
        } else {
            appInstance.state.data.metas.push(metaData);
        }
        appInstance.saveData();
        closeModal();
        renderMetasList();
    });
}

function openDepositoModal(metaId) {
    const meta = appInstance.state.data.metas.find(m => m.id === metaId);
    if (!meta) return;

    openPrompt({
        title: `Depositar para ${meta.nome}`,
        message: `Qual valor você deseja depositar? Esta ação criará uma despesa do tipo 'Pessoal' para representar a saída do dinheiro do seu caixa para a meta.`,
        defaultValue: "",
        onConfirm: (valorInput) => {
            const valor = parseFloat(valorInput.replace(',', '.')) || 0;
            if (valor <= 0) return;

            const hoje = new Date().toISOString().split('T')[0];

            // Adiciona o depósito na meta
            meta.depositos.push({
                data: hoje,
                valor: valor
            });

            // Cria uma despesa correspondente para manter o balanço
            appInstance.state.data.despesas.push({
                id: `desp_meta_${Date.now()}`,
                descricao: `Depósito para a meta: ${meta.nome}`,
                valor,
                data: hoje,
                subcategoria: 'Metas e Objetivos',
                tipo: 'PF',
                pagamento: 'Transferência'
            });

            appInstance.saveData();
            renderMetasList();
            appInstance.refreshSidebar();
        }
    });
}