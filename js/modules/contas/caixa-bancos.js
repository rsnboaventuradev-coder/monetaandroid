/**
 * caixa-bancos.js
 * Módulo para gerenciar contas não-investimento (contas correntes, poupança, dinheiro físico).
 */
import { formatCurrency } from '../../utils/formatters.js';
import { openModal, closeModal, openConfirmation, openPrompt } from '../../utils/modal.js';
import { parseCurrency } from '../../utils/formatters.js';

let appInstance;

export function renderCaixaBancosTab(instance, container) {
    appInstance = instance;
    const { data } = appInstance.state;
    const contasCaixa = (data.contas || []).filter(c => c.classeAtivo === 'Caixa');

    container.innerHTML = `
        <div class="flex justify-between items-center mb-6">
            <h3 class="text-xl font-semibold text-white">Contas de Caixa e Bancos</h3>
            <button id="add-caixa-btn" class="btn-primary">Adicionar Conta</button>
        </div>
        <div class="space-y-4" id="caixa-list-container">
            ${contasCaixa.length > 0 ? contasCaixa.map(renderContaCaixaItem).join('') : '<p class="text-center text-gray-500 py-8">Nenhuma conta de caixa ou banco registrada.</p>'}
        </div>
    `;

    addCaixaBancosListeners();
}

function renderContaCaixaItem(conta) {
    const tipoClass = conta.tipo === 'PF' ? 'bg-blue-500/20 text-blue-300' : 'bg-purple-500/20 text-purple-300';
    return `
        <div class="bg-gray-800/60 p-4 rounded-lg flex items-center justify-between">
            <div>
                <p class="font-semibold text-white">${conta.nome}</p>
                <span class="px-2 py-1 text-xs font-semibold rounded-full ${tipoClass}">${conta.tipo}</span>
            </div>
            <div class="flex items-center gap-4">
                <p class="font-bold text-lg text-white">${formatCurrency(conta.valor || 0)}</p>
                <div class="flex items-center gap-1">
                    <button class="edit-caixa-btn p-2 rounded-md hover:bg-gray-700" data-id="${conta.id}">
                       <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 text-gray-400"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                    </button>
                    <button class="delete-caixa-btn p-2 rounded-md hover:bg-gray-700" data-id="${conta.id}">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 text-gray-400"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </div>
            </div>
        </div>
    `;
}

function addCaixaBancosListeners() {
    document.getElementById('add-caixa-btn').addEventListener('click', () => openCaixaModal());
    
    document.querySelectorAll('.edit-caixa-btn').forEach(btn => {
        btn.addEventListener('click', e => openCaixaModal(e.currentTarget.dataset.id));
    });

    document.querySelectorAll('.delete-caixa-btn').forEach(btn => {
        btn.addEventListener('click', e => {
            const contaId = e.currentTarget.dataset.id;
            openConfirmation({
                title: "Confirmar Exclusão",
                message: "Tem certeza que deseja apagar esta conta? Esta ação é irreversível.",
                onConfirm: () => {
                    appInstance.state.data.contas = appInstance.state.data.contas.filter(c => c.id !== contaId);
                    appInstance.saveData();
                    renderCaixaBancosTab(appInstance, document.getElementById('contas-tab-content'));
                    appInstance.refreshSidebar();
                }
            });
        });
    });
}

function openCaixaModal(contaId = null) {
    const isEditing = contaId !== null;
    const conta = isEditing ? appInstance.state.data.contas.find(c => c.id === contaId) : {};
    const title = isEditing ? 'Editar Conta' : 'Adicionar Conta de Caixa/Banco';

    const modalContent = `
        <form id="caixa-form" class="space-y-4">
            <div>
                <label for="caixa-nome" class="label-form">Nome da Conta</label>
                <input type="text" id="caixa-nome" class="input-form" value="${conta.nome || ''}" placeholder="Ex: Conta Corrente Bradesco, Carteira" required>
            </div>
            <div>
                <label for="caixa-valor" class="label-form">Saldo Atual</label>
                <input type="text" id="caixa-valor" class="input-form" value="${(conta.valor || '').toString().replace('.', ',')}" placeholder="R$ 0,00" required>
            </div>
            <div>
                <label class="label-form">Tipo</label>
                <select id="caixa-tipo" class="input-form" required>
                    <option value="PF" ${conta.tipo === 'PF' ? 'selected' : ''}>Pessoal (PF)</option>
                    <option value="PJ" ${conta.tipo === 'PJ' ? 'selected' : ''}>Profissional (PJ)</option>
                </select>
            </div>
            <div class="flex justify-end gap-3 mt-6">
                 <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                 <button type="submit" class="btn-primary">Salvar Conta</button>
            </div>
        </form>
    `;

    openModal({ title, content: modalContent, showFooter: false, onReady: () => {
        document.getElementById('caixa-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const form = e.target;
            
            const contaData = {
                id: contaId || `conta_caixa_${Date.now()}`,
                classeAtivo: 'Caixa',
                nome: form.querySelector('#caixa-nome').value,
                valor: parseCurrency(form.querySelector('#caixa-valor').value),
                tipo: form.querySelector('#caixa-tipo').value
            };

            if (isEditing) {
                const index = appInstance.state.data.contas.findIndex(c => c.id === contaId);
                if (index > -1) appInstance.state.data.contas[index] = contaData;
            } else {
                appInstance.state.data.contas.push(contaData);
            }

            appInstance.saveData();
            closeModal();
            renderCaixaBancosTab(appInstance, document.getElementById('contas-tab-content'));
            appInstance.refreshSidebar();
        });
    }});
}
