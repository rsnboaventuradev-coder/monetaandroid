/**
 * renda-fixa.js (Aba de Renda Fixa)
 * REVISADO: Unifica a gestão da Reserva de Emergência e permite edição/exclusão de ativos.
 */
import { formatCurrency, formatDate, parseCurrency } from '../../utils/formatters.js';
import { openModal, closeModal, openConfirmation } from '../../utils/modal.js';
import { calcularMetaReserva } from './utils-contas.js';

let appInstance;

export function renderRendaFixaTab(instance, container) {
    appInstance = instance;
    const { data } = appInstance.state;
    
    // --- Lógica da Reserva de Emergência ---
    const mesesParaReserva = data.settings?.mesesReserva || 6;
    const { metaReserva } = calcularMetaReserva(data.despesas, mesesParaReserva);
    const aportesReserva = (data.contas || []).filter(inv => inv.classeAtivo === 'Renda Fixa' && inv.isReservaEmergencia);
    const valorReservaAtual = aportesReserva.reduce((sum, inv) => sum + (inv.valorAtual || inv.valor), 0);
    const progresso = metaReserva > 0 ? (valorReservaAtual / metaReserva) * 100 : 0;
    let progressoCor = 'bg-brand-red';
    if (progresso >= 100) progressoCor = 'bg-brand-green';
    else if (progresso > 50) progressoCor = 'bg-brand-gold';

    // --- Lógica Geral de Renda Fixa ---
    const ativosRF = (data.contas || []).filter(inv => inv.classeAtivo === 'Renda Fixa');

    container.innerHTML = `
        <!-- Seção da Reserva de Emergência -->
        <div class="metric-card mb-8">
            <div class="flex justify-between items-center mb-4">
                <h3 class="card-header mb-0">🛡️ Minha Reserva de Emergência</h3>
                <span class="text-sm font-semibold ${progresso >= 100 ? 'text-brand-green' : 'text-gray-400'}">${progresso.toFixed(0)}% Completa</span>
            </div>
            <div class="w-full bg-gray-700 rounded-full h-6 mb-2">
                <div class="${progressoCor} h-6 rounded-full flex items-center justify-center text-xs font-bold text-black" style="width: ${progresso > 100 ? 100 : progresso}%">${progresso.toFixed(0)}%</div>
            </div>
            <div class="flex justify-between text-sm">
                <span class="font-bold text-white">${formatCurrency(valorReservaAtual)}</span>
                <span class="text-gray-400">Meta: ${formatCurrency(metaReserva)}</span>
            </div>
        </div>

        <!-- Seção de Ativos de Renda Fixa -->
        <div class="chart-card">
            <div class="flex justify-between items-center mb-4">
                <h3 class="card-header mb-0">Meus Ativos de Renda Fixa</h3>
                <button id="add-rf-btn" class="btn-primary text-sm">➕ Adicionar Ativo</button>
            </div>
            <ul id="rf-list" class="space-y-3">
                ${ativosRF.length > 0 ? ativosRF.map(renderAtivoRFItem).join('') : '<p class="text-center text-gray-500 py-4">Nenhum ativo de Renda Fixa registado.</p>'}
            </ul>
        </div>
    `;
    
    addRendaFixaActionListeners();
}

function addRendaFixaActionListeners() {
    document.getElementById('add-rf-btn').addEventListener('click', () => openRendaFixaModal());
    
    document.querySelectorAll('.edit-rf-btn').forEach(btn => {
        btn.addEventListener('click', (e) => openRendaFixaModal(e.currentTarget.dataset.id));
    });
    
    document.querySelectorAll('.delete-rf-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.currentTarget.dataset.id;
            openConfirmation({
                title: "Confirmar Resgate",
                message: "Tem a certeza que deseja apagar (resgatar) este ativo? Esta ação é irreversível.",
                onConfirm: () => deleteAtivoRF(id)
            });
        });
    });
}

function deleteAtivoRF(id) {
    appInstance.state.data.contas = appInstance.state.data.contas.filter(c => c.id !== id);
    appInstance.saveData();
    renderRendaFixaTab(appInstance, document.getElementById('contas-tab-content'));
    appInstance.refreshSidebar();
}

function renderAtivoRFItem(ativo) {
    const rentabilidade = ativo.valorAportado > 0 ? (((ativo.valorAtual || ativo.valor) - ativo.valorAportado) / ativo.valorAportado) * 100 : 0;
    const lucro = (ativo.valorAtual || ativo.valor) - ativo.valorAportado;
    return `
        <li class="bg-gray-800/60 p-3 rounded-lg flex items-center justify-between">
            <div class="flex items-center gap-3">
                 ${ativo.isReservaEmergencia ? '<span title="Parte da Reserva de Emergência">🛡️</span>' : ''}
                <div>
                    <span class="font-bold text-white">${ativo.nome} <span class="text-xs font-normal text-gray-400">(${ativo.tipoAtivo})</span></span>
                    <span class="block text-xs text-gray-500">${ativo.instituicao} - Aportado em ${formatDate(ativo.data)}</span>
                </div>
            </div>
            <div class="flex items-center gap-4">
                <div class="text-right">
                    <span class="font-bold ${lucro >= 0 ? 'text-brand-green' : 'text-brand-red'}">${rentabilidade.toFixed(2)}%</span>
                    <span class="block text-xs text-gray-400">${formatCurrency(lucro)}</span>
                </div>
                <div class="flex gap-1">
                     <button class="edit-rf-btn p-2 rounded-md hover:bg-gray-700" data-id="${ativo.id}">
                       <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 text-gray-400"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                    </button>
                    <button class="delete-rf-btn p-2 rounded-md hover:bg-gray-700" data-id="${ativo.id}">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 text-gray-400"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </div>
            </div>
        </li>
    `;
}

function openRendaFixaModal(contaId = null) {
    const isEditing = contaId !== null;
    const conta = isEditing ? appInstance.state.data.contas.find(c => c.id === contaId) : {};
    const title = isEditing ? 'Editar Ativo de Renda Fixa' : 'Adicionar Ativo de Renda Fixa';

    const modalContent = `
        <form id="rf-form" class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="label-form">Tipo de Ativo</label>
                    <select id="rf-tipo" class="input-form" required>
                        <option value="Tesouro Selic" ${conta.tipoAtivo === 'Tesouro Selic' ? 'selected' : ''}>Tesouro Selic</option>
                        <option value="CDB" ${conta.tipoAtivo === 'CDB' ? 'selected' : ''}>CDB</option>
                        <option value="LCI" ${conta.tipoAtivo === 'LCI' ? 'selected' : ''}>LCI</option>
                        <option value="LCA" ${conta.tipoAtivo === 'LCA' ? 'selected' : ''}>LCA</option>
                        <option value="Poupança" ${conta.tipoAtivo === 'Poupança' ? 'selected' : ''}>Poupança</option>
                        <option value="Fundo RF" ${conta.tipoAtivo === 'Fundo RF' ? 'selected' : ''}>Fundo de Renda Fixa</option>
                    </select>
                </div>
                 <div>
                    <label class="label-form">Nome (Apelido)</label>
                    <input type="text" id="rf-nome" class="input-form" value="${conta.nome || ''}" placeholder="Ex: CDB 110% Inter" required>
                </div>
            </div>
             <div>
                <label class="label-form">Instituição</label>
                <input type="text" id="rf-instituicao" class="input-form" value="${conta.instituicao || ''}" placeholder="Ex: BTG Pactual" required>
            </div>
            <div class="grid grid-cols-2 gap-4">
                 <div>
                    <label class="label-form">Valor Aportado</label>
                    <input type="text" id="rf-valor-aportado" class="input-form" value="${(conta.valorAportado || '').toString().replace('.', ',')}" placeholder="R$ 0,00" required>
                </div>
                 <div>
                    <label class="label-form">Valor Atual</label>
                    <input type="text" id="rf-valor-atual" class="input-form" value="${(conta.valorAtual || conta.valor || '').toString().replace('.', ',')}" placeholder="R$ 0,00" required>
                </div>
            </div>
            <div>
                <label class="label-form">Data do Aporte</label>
                <input type="date" id="rf-data" class="input-form" value="${conta.data || new Date().toISOString().split('T')[0]}" required>
            </div>
            <div class="bg-gray-800/50 p-3 rounded-md">
                <label class="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" id="rf-is-reserva" class="h-5 w-5 rounded bg-gray-700 border-gray-600 text-brand-gold focus:ring-brand-gold" ${conta.isReservaEmergencia ? 'checked' : ''}>
                    <span class="text-sm font-medium text-white">Este ativo faz parte da sua Reserva de Emergência</span>
                </label>
            </div>
            <div class="flex justify-end gap-3 mt-6">
                 <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                 <button type="submit" class="btn-primary">Salvar Ativo</button>
            </div>
        </form>
    `;
    openModal({ title, content: modalContent, showFooter: false, onReady: () => {
        document.getElementById('rf-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const form = e.target;
            const novoAtivo = {
                id: contaId || `conta_rf_${Date.now()}`,
                classeAtivo: 'Renda Fixa',
                tipoAtivo: form.querySelector('#rf-tipo').value,
                nome: form.querySelector('#rf-nome').value,
                instituicao: form.querySelector('#rf-instituicao').value,
                valorAportado: parseCurrency(form.querySelector('#rf-valor-aportado').value),
                valorAtual: parseCurrency(form.querySelector('#rf-valor-atual').value),
                data: form.querySelector('#rf-data').value,
                isReservaEmergencia: form.querySelector('#rf-is-reserva').checked,
            };

            if (isEditing) {
                const index = appInstance.state.data.contas.findIndex(c => c.id === contaId);
                if (index > -1) appInstance.state.data.contas[index] = novoAtivo;
            } else {
                 appInstance.state.data.contas.push(novoAtivo);
            }

            appInstance.saveData();
            closeModal();
            renderRendaFixaTab(appInstance, document.getElementById('contas-tab-content'));
            appInstance.refreshSidebar();
        });
    } });
}
