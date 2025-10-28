/**
 * parcerias.js
 * Módulo para gerenciar parceiros, laboratórios e trabalhos terceirizados.
 */
import { formatCurrency, formatDate } from '../utils/formatters.js';
import { openModal, closeModal, openConfirmation } from '../utils/modal.js';

let appInstance = null;

// --- Ícones SVG ---
const ICONS = {
    ativo: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4CAF50" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
    inativo: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#D4AF37" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`,
    pendente: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5 text-gray-400"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`
};

/**
 * Renderiza a visualização principal de Parcerias & Laboratórios.
 */
export function renderParcerias(instance) {
    appInstance = instance;
    const { mainContent } = appInstance.ui;

    mainContent.innerHTML = `
        <div class="p-4 sm:p-6 lg:p-8 h-full flex flex-col">
            <header class="mb-8">
                <h1 class="text-3xl font-bold text-white mb-2">🤝 Parcerias & Laboratórios</h1>
                <p class="text-gray-400 max-w-2xl">Você não trabalha sozinho. Aqui você controla quem te ajuda — e quanto realmente fica no seu bolso.</p>
            </header>

            <div class="flex flex-col sm:flex-row items-center justify-between mb-6 gap-4">
                 <div class="flex gap-2">
                    <button class="btn-secondary text-sm">Filtros ▾</button>
                </div>
                <div class="flex gap-4">
                    <button id="add-trabalho-btn" class="btn-secondary">🔗 Novo Trabalho</button>
                    <button id="add-parceiro-btn" class="btn-primary">👥 Novo Parceiro</button>
                </div>
            </div>

            <div id="parcerias-list-container" class="flex-1 overflow-y-auto">
            </div>
        </div>
    `;

    renderTrabalhosList();
    document.getElementById('add-parceiro-btn').addEventListener('click', () => openParceiroModal());
    document.getElementById('add-trabalho-btn').addEventListener('click', () => openTrabalhoModal());
}

/**
 * Renderiza a lista de trabalhos na tabela principal.
 */
function renderTrabalhosList() {
    const container = document.getElementById('parcerias-list-container');
    const { trabalhos = [], parceiros = [] } = appInstance.state.data;

    if (trabalhos.length === 0) {
        container.innerHTML = `<div class="text-center py-16 px-6 bg-gray-800/50 rounded-lg">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-12 w-12 mx-auto text-gray-500 mb-4"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <h3 class="text-xl font-semibold text-white mb-2">Nenhum trabalho registrado.</h3>
            <p class="text-gray-400">Clique em "+ Novo Trabalho" para começar a controlar seus serviços terceirizados.</p>
        </div>`;
        return;
    }

    const trabalhosOrdenados = trabalhos.sort((a, b) => new Date(b.dataRetorno) - new Date(a.dataRetorno));

    const listItemsHTML = trabalhosOrdenados.map(trabalho => {
        const parceiro = parceiros.find(p => p.id === trabalho.parceiroId);
        if (!parceiro) return '';

        const { valorPagar, lucroLiquido } = calcularValores(trabalho, parceiro);
        
        return `
            <div class="bg-gray-800/60 rounded-lg">
                <!-- Mobile Card View -->
                <div class="p-4 space-y-3 md:hidden">
                    <div class="flex justify-between items-start">
                        <div>
                            <p class="font-bold text-white">${parceiro.nome}</p>
                            <p class="text-xs text-gray-400">${parceiro.tipo}</p>
                        </div>
                        <span class="status-badge ${trabalho.status.toLowerCase()}">${trabalho.status}</span>
                    </div>
                    <div class="flex justify-between items-center text-sm border-t border-gray-700 pt-2">
                        <span class="text-gray-400">Seu Lucro:</span>
                        <span class="font-bold text-lg text-brand-gold">${formatCurrency(lucroLiquido)}</span>
                    </div>
                     <div class="flex justify-between items-center text-sm">
                        <span class="text-gray-400">Valor Cliente:</span>
                        <span class="text-white">${formatCurrency(trabalho.valorCliente)}</span>
                    </div>
                    <div class="flex justify-between items-center text-sm">
                        <span class="text-gray-400">A Pagar:</span>
                        <span class="text-red-400">${formatCurrency(valorPagar)}</span>
                    </div>
                </div>

                <!-- Desktop Table Row -->
                <div class="hidden md:grid md:grid-cols-8 md:gap-4 md:items-center p-4 text-sm">
                    <div class="font-semibold text-white col-span-2 truncate">${parceiro.nome}</div>
                    <div class="text-gray-300 truncate">${parceiro.tipo}</div>
                    <div class="text-gray-300">${formatDate(trabalho.dataRetorno)}</div>
                    <div class="text-gray-300">${formatCurrency(trabalho.valorCliente)}</div>
                    <div class="text-red-400">${formatCurrency(valorPagar)}</div>
                    <div class="font-bold text-brand-gold">${formatCurrency(lucroLiquido)}</div>
                    <div class="flex justify-end">
                        <span class="status-badge ${trabalho.status.toLowerCase()}">${trabalho.status}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    container.innerHTML = `
        <div class="hidden md:grid grid-cols-8 gap-4 text-xs text-gray-400 uppercase p-4 border-b border-gray-700">
            <div class="col-span-2">Parceiro</div>
            <div>Tipo</div>
            <div>Retorno</div>
            <div>Valor Cliente</div>
            <div>A Pagar</div>
            <div class="text-brand-gold">Seu Lucro</div>
            <div class="text-right">Status</div>
        </div>
        <div class="space-y-4 md:space-y-0">
            ${listItemsHTML}
        </div>
    `;
}


/**
 * Abre o modal para adicionar ou editar um parceiro.
 */
function openParceiroModal(parceiroId = null) {
    const isEditing = parceiroId !== null;
    const parceiro = isEditing ? appInstance.state.data.parceiros.find(p => p.id === parceiroId) : {};
    const title = isEditing ? 'Editar Parceiro' : 'Adicionar Novo Parceiro';

    const modalContent = `
        <form id="parceiro-form" class="space-y-4">
            <div>
                <label class="label-form">Tipo</label>
                <select id="parceiro-tipo" class="input-form" required>
                    <option value="">Selecione o tipo...</option>
                    <option value="Laboratório" ${parceiro.tipo === 'Laboratório' ? 'selected' : ''}>Laboratório</option>
                    <option value="Parceiro" ${parceiro.tipo === 'Parceiro' ? 'selected' : ''}>Parceiro (Designer, Fotógrafo, etc.)</option>
                </select>
            </div>
            <div>
                <label class="label-form">Nome do Parceiro</label>
                <input type="text" id="parceiro-nome" class="input-form" value="${parceiro.nome || ''}" required>
            </div>
            
            <div id="modelo-pagamento-container" class="space-y-4 hidden pt-4 border-t border-gray-700 mt-4">
                 <div>
                    <label class="label-form">Modelo de Pagamento</label>
                    <select id="parceiro-modelo" class="input-form" required>
                        <option value="">Selecione o modelo...</option>
                        <option value="Fixo" ${parceiro.modelo === 'Fixo' ? 'selected' : ''}>Valor Fixo</option>
                        <option value="Comissao" ${parceiro.modelo === 'Comissao' ? 'selected' : ''}>Comissionado (%)</option>
                    </select>
                </div>
                <div id="parceiro-campos-condicionais" class="space-y-4"></div>
            </div>

             <div class="flex justify-end gap-3 mt-6">
                 <button type="button" id="parceiro-cancel-btn" class="btn-secondary">Cancelar</button>
                 <button type="submit" class="btn-primary">Salvar Parceiro</button>
            </div>
        </form>
    `;
    openModal({title, content: modalContent, showFooter: false});

    const tipoSelect = document.getElementById('parceiro-tipo');
    const modeloContainer = document.getElementById('modelo-pagamento-container');
    const modeloSelect = document.getElementById('parceiro-modelo');
    const camposCondicionais = document.getElementById('parceiro-campos-condicionais');

    tipoSelect.addEventListener('change', () => {
        if (tipoSelect.value) {
            modeloContainer.classList.remove('hidden');
        } else {
            modeloContainer.classList.add('hidden');
        }
    });

    modeloSelect.addEventListener('change', () => {
        const modelo = modeloSelect.value;
        camposCondicionais.innerHTML = '';
        if (modelo === 'Fixo') {
            camposCondicionais.innerHTML = `
                <div>
                    <label class="label-form">Valor Cobrado pelo Parceiro</label>
                    <input type="text" id="parceiro-valor-fixo" class="input-form" placeholder="R$ 0,00" value="${parceiro.valorFixo || ''}" required>
                </div>`;
        } else if (modelo === 'Comissao') {
            camposCondicionais.innerHTML = `
                 <div>
                    <label class="label-form">Comissão (%)</label>
                    <input type="number" id="parceiro-comissao" class="input-form" placeholder="Ex: 30" value="${parceiro.comissao || ''}" required>
                </div>`;
        }
         camposCondicionais.innerHTML += `
            <div>
                <label class="label-form">Custo Operacional Fixo (Opcional)</label>
                <input type="text" id="parceiro-custo-op" class="input-form" placeholder="R$ 0,00" value="${parceiro.custoOperacional || ''}">
            </div>
            <div>
                <label class="label-form">Observação (Opcional)</label>
                <textarea id="parceiro-obs" class="input-form" rows="2">${parceiro.observacao || ''}</textarea>
            </div>`;
    });
    
    // Trigger change events if editing to show the correct fields
    if (isEditing) {
        tipoSelect.dispatchEvent(new Event('change'));
        modeloSelect.dispatchEvent(new Event('change'));
    }
    
    document.getElementById('parceiro-form').addEventListener('submit', (e) => {
        e.preventDefault();
        handleParceiroFormSubmit(parceiroId);
    });
    document.getElementById('parceiro-cancel-btn').addEventListener('click', closeModal);
}

/**
 * Salva os dados do formulário de parceiro.
 */
function handleParceiroFormSubmit(parceiroId) {
    const form = document.getElementById('parceiro-form');
    const parceiroData = {
        id: parceiroId || `parc_${Date.now()}`,
        tipo: form.querySelector('#parceiro-tipo').value,
        nome: form.querySelector('#parceiro-nome').value,
        modelo: form.querySelector('#parceiro-modelo').value,
        valorFixo: parseFloat(form.querySelector('#parceiro-valor-fixo')?.value.replace(',', '.') || 0),
        comissao: parseFloat(form.querySelector('#parceiro-comissao')?.value || 0),
        custoOperacional: parseFloat(form.querySelector('#parceiro-custo-op')?.value.replace(',', '.') || 0),
        observacao: form.querySelector('#parceiro-obs')?.value || ''
    };
    
    if (parceiroId) {
        const index = appInstance.state.data.parceiros.findIndex(p => p.id === parceiroId);
        appInstance.state.data.parceiros[index] = parceiroData;
    } else {
        appInstance.state.data.parceiros.push(parceiroData);
    }
    appInstance.saveData();
    closeModal();
    // Poderia-se renderizar uma lista de parceiros aqui se a view principal fosse diferente
}

/**
 * Abre o modal para adicionar ou editar um trabalho terceirizado.
 */
function openTrabalhoModal(trabalhoId = null) {
    const isEditing = trabalhoId !== null;
    const trabalho = isEditing ? appInstance.state.data.trabalhos.find(t => t.id === trabalhoId) : {};
    const title = isEditing ? 'Editar Trabalho' : 'Registrar Novo Trabalho';
    const parceirosOptions = appInstance.state.data.parceiros.map(p => `<option value="${p.id}" ${trabalho.parceiroId === p.id ? 'selected' : ''}>${p.nome} (${p.tipo})</option>`).join('');

    const modalContent = `
        <form id="trabalho-form" class="space-y-4">
            <div>
                <label class="label-form">Parceiro</label>
                <select id="trabalho-parceiro" class="input-form" required>${parceirosOptions}</select>
            </div>
            <div>
                <label class="label-form">Valor Cobrado ao Cliente</label>
                <input type="text" id="trabalho-valor-cliente" class="input-form" placeholder="R$ 0,00" value="${trabalho.valorCliente || ''}" required>
            </div>
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="label-form">Data de Envio</label>
                    <input type="date" id="trabalho-data-envio" class="input-form" value="${trabalho.dataEnvio || new Date().toISOString().split('T')[0]}" required>
                </div>
                <div>
                    <label class="label-form">Data Prevista de Retorno</label>
                    <input type="date" id="trabalho-data-retorno" class="input-form" value="${trabalho.dataRetorno || ''}" required>
                </div>
            </div>
            <div>
                <label class="label-form">Status</label>
                <select id="trabalho-status" class="input-form" required>
                    <option value="Pendente" ${trabalho.status === 'Pendente' ? 'selected' : ''}>Pendente</option>
                    <option value="Enviado" ${trabalho.status === 'Enviado' ? 'selected' : ''}>Enviado</option>
                    <option value="Recebido" ${trabalho.status === 'Recebido' ? 'selected' : ''}>Recebido</option>
                    <option value="Pago" ${trabalho.status === 'Pago' ? 'selected' : ''}>Pago</option>
                </select>
            </div>
            <div>
                <label class="label-form">Nota (Opcional)</label>
                <textarea id="trabalho-nota" class="input-form" rows="2" placeholder="Ex: Coroa Zirconia - Paciente Ana Silva">${trabalho.nota || ''}</textarea>
            </div>
             <div class="flex justify-end gap-3 mt-6">
                 <button type="button" id="trabalho-cancel-btn" class="btn-secondary">Cancelar</button>
                 <button type="submit" class="btn-primary">Salvar Trabalho</button>
            </div>
        </form>
    `;
    openModal({title, content: modalContent, showFooter: false});

     document.getElementById('trabalho-form').addEventListener('submit', (e) => {
        e.preventDefault();
        handleTrabalhoFormSubmit(trabalhoId);
    });
    document.getElementById('trabalho-cancel-btn').addEventListener('click', closeModal);
}

/**
 * Salva os dados do formulário de trabalho.
 */
function handleTrabalhoFormSubmit(trabalhoId) {
    const form = document.getElementById('trabalho-form');
    const trabalhoData = {
        id: trabalhoId || `trab_${Date.now()}`,
        parceiroId: form.querySelector('#trabalho-parceiro').value,
        valorCliente: parseFloat(form.querySelector('#trabalho-valor-cliente').value.replace(',', '.') || 0),
        dataEnvio: form.querySelector('#trabalho-data-envio').value,
        dataRetorno: form.querySelector('#trabalho-data-retorno').value,
        status: form.querySelector('#trabalho-status').value,
        nota: form.querySelector('#trabalho-nota').value,
    };

    if (trabalhoId) {
        const index = appInstance.state.data.trabalhos.findIndex(t => t.id === trabalhoId);
        appInstance.state.data.trabalhos[index] = trabalhoData;
    } else {
        appInstance.state.data.trabalhos.push(trabalhoData);
    }
    
    // Lógica de Pagamento Automático
    if (trabalhoData.status === 'Recebido' || trabalhoData.status === 'Pago') {
        const parceiro = appInstance.state.data.parceiros.find(p => p.id === trabalhoData.parceiroId);
        const { valorPagar } = calcularValores(trabalhoData, parceiro);

        openConfirmation({
            title: "Registrar Pagamento ao Parceiro?",
            message: `O trabalho foi marcado como '${trabalhoData.status}'. Deseja registrar a despesa de ${formatCurrency(valorPagar)} para ${parceiro.nome} agora?`,
            onConfirm: () => {
                const despesaExistente = appInstance.state.data.despesas.find(d => d.trabalhoId === trabalhoData.id);
                if (!despesaExistente) {
                    appInstance.state.data.despesas.push({
                        id: `desp_${Date.now()}`,
                        trabalhoId: trabalhoData.id,
                        descricao: `Pagamento: ${parceiro.nome} - ${trabalhoData.nota}`,
                        valor: valorPagar,
                        data: new Date().toISOString().split('T')[0],
                        tipo: 'PJ',
                        subcategoria: parceiro.tipo,
                        pagamento: 'Transferência'
                    });
                     trabalhoData.status = 'Pago'; // Atualiza o status
                }
                appInstance.saveData();
                renderTrabalhosList();
                appInstance.refreshSidebar();
            }
        });
    }

    appInstance.saveData();
    renderTrabalhosList();
    closeModal();
}

/**
 * Calcula o valor a pagar e o lucro líquido com base no modelo do parceiro.
 * @param {object} trabalho - O objeto do trabalho.
 * @param {object} parceiro - O objeto do parceiro.
 * @returns {{valorPagar: number, lucroLiquido: number}}
 */
function calcularValores(trabalho, parceiro) {
    let valorPagar = 0;
    if (parceiro.modelo === 'Fixo') {
        valorPagar = parceiro.valorFixo;
    } else if (parceiro.modelo === 'Comissao') {
        const baseCalculo = trabalho.valorCliente - (parceiro.custoOperacional || 0);
        valorPagar = baseCalculo * (parceiro.comissao / 100);
    }
    const lucroLiquido = trabalho.valorCliente - valorPagar - (parceiro.custoOperacional || 0);
    return { valorPagar, lucroLiquido };
}
