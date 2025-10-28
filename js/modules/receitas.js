/**
 * receitas.js
 * Módulo para gerenciar o registro e a visualização de receitas.
 * Utiliza o módulo central de transações para renderizar a UI.
 */
import { renderTransactionView } from './transacoes-core.js';
import { formatCurrency, formatDate, parseCurrency, formatCurrencyForInput } from '../utils/formatters.js';
import { openModal, closeModal, openPrompt, openConfirmation, openAlert } from '../utils/modal.js';
import { getRevenueCategories } from '../utils/categories.js';
// **FASE 3: Importa helpers**
import { createItemActionsHTML, renderList, setButtonLoadingState } from '../utils/ui-helpers.js';

let appInstance = null;
let config = {};

export function renderReceitas(instance) {
    appInstance = instance;
    config = {
        type: 'receita',
        title: 'Minhas Receitas',
        dataKey: 'receitas',
        addBtnText: 'Nova Receita',
        mainColor: 'var(--brand-green)',
        summaryGroupKey: 'cliente',
        summaryTitles: {
            total: 'Total Recebido no Mês',
            topSource: 'Principal Fonte de Renda',
            comparison: (comp) => comp >= 0 ? 'Aumento nas receitas' : 'Redução nas receitas',
        },
        itemTemplate: createReceitaItemHTML,
        emptyState: {
            icon: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-12 w-12 mx-auto text-gray-500 mb-4"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4h-4z"/></svg>`,
            title: 'Nenhuma receita encontrada.',
            message: 'Tente ajustar os filtros ou adicione uma nova receita.',
        },
        openModal: openReceitaModal,
        openRecorrenteModal: openRecorrenteModal,
        addActionListeners: addReceitaActionListeners, // Mantém listeners específicos aqui
        renderRecorrentesList: renderRecorrentesList, // Mantém função específica
        activeTab: 'lancamentos'
    };
    renderTransactionView(instance, config); // Chama o core
}


function createReceitaItemHTML(receita) {
    const tipoClass = receita.tipo === 'PF' ? 'bg-blue-500/20 text-blue-300' : 'bg-purple-500/20 text-purple-300';
    // **FASE 3: Usa createItemActionsHTML**
    const actionsHTML = createItemActionsHTML(receita.id, 'edit-receita-btn', 'delete-receita-btn');

    return `
        <div class="bg-gray-800/60 p-4 rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between hover:bg-gray-800 transition-colors">
            <div class="flex items-center gap-4 mb-2 sm:mb-0">
                 <div class="p-3 rounded-full bg-gray-700/50 flex-shrink-0">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-6 w-6 text-brand-gold"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                </div>
                <div class="flex-grow min-w-0"> {/* Garante que o texto quebre */}
                    <p class="font-semibold text-white truncate" title="${receita.cliente || 'Receita Diversa'}">${receita.cliente || 'Receita Diversa'}</p>
                    <p class="text-sm text-gray-400">${receita.subcategoria || 'Sem Categoria'} • ${formatDate(receita.data)}</p>
                </div>
            </div>
            <div class="flex items-center gap-2 sm:gap-4 w-full sm:w-auto justify-end mt-2 sm:mt-0">
                 <div class="text-right flex-shrink-0">
                    <p class="font-bold text-lg text-brand-green">${formatCurrency(receita.valor)}</p>
                    <span class="px-2 py-1 text-xs font-semibold rounded-full ${tipoClass}">${receita.tipo}</span>
                 </div>
                 ${actionsHTML} {/* Insere os botões gerados */}
            </div>
        </div>
    `;
}

function openReceitaModal(receitaId = null) {
    const isEditing = receitaId !== null;
    const receita = isEditing ? appInstance.state.data.receitas.find(r => r.id === receitaId) : {};
    const title = isEditing ? 'Editar Receita' : 'Registrar Nova Receita';

    const valorFormatado = receita.valor ? formatCurrencyForInput(receita.valor) : '';

    const modalContent = `
        <form id="receita-form" class="space-y-4">
             <div>
                <label for="receita-cliente" class="label-form">Cliente / Fonte da Receita</label>
                <input type="text" id="receita-cliente" class="input-form" value="${receita.cliente || ''}" required list="client-list">
                <datalist id="client-list">
                    ${[...new Set(appInstance.state.data.receitas.map(r => r.cliente).filter(Boolean))].map(c => `<option value="${c}"></option>`).join('')}
                </datalist>
            </div>
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label for="receita-valor" class="label-form">Valor</label>
                    <input type="text" id="receita-valor" class="input-form" inputmode="decimal" value="${valorFormatado}" placeholder="0,00" required>
                </div>
                <div>
                    <label for="receita-data" class="label-form">Data</label>
                    <input type="date" id="receita-data" class="input-form" value="${receita.data || new Date().toISOString().split('T')[0]}" required>
                </div>
            </div>
            <div>
                <label class="label-form">Tipo</label>
                <div class="flex gap-2" id="tipo-container">
                    <button type="button" class="btn-type flex-1" data-type="PF">Pessoal (PF)</button>
                    <button type="button" class="btn-type flex-1" data-type="PJ">Profissional (PJ)</button>
                </div>
                <input type="hidden" id="receita-tipo" value="${receita.tipo || ''}" required>
            </div>
            <div>
                <label for="receita-subcategoria" class="label-form">Categoria</label>
                <select id="receita-subcategoria" class="input-form" required disabled>
                    <option value="">Selecione um tipo primeiro</option>
                </select>
            </div>
             <div>
                <label for="receita-pagamento" class="label-form">Forma de Pagamento</label>
                <select id="receita-pagamento" class="input-form" required>
                    <option value="PIX" ${receita.pagamento === 'PIX' ? 'selected' : ''}>PIX</option>
                    <option value="Dinheiro" ${receita.pagamento === 'Dinheiro' ? 'selected' : ''}>Dinheiro</option>
                    <option value="Cartão" ${receita.pagamento === 'Cartão' ? 'selected' : ''}>Cartão</option>
                    <option value="Boleto" ${receita.pagamento === 'Boleto' ? 'selected' : ''}>Boleto</option>
                    <option value="Transferência" ${receita.pagamento === 'Transferência' ? 'selected' : ''}>Transferência</option>
                    <option value="Outro" ${!['PIX', 'Dinheiro', 'Cartão', 'Boleto', 'Transferência'].includes(receita.pagamento) ? 'selected' : ''}>Outro</option>
                </select>
            </div>
            <div class="flex justify-end gap-3 mt-6">
                 <button type="button" id="receita-cancel-btn" class="btn-secondary">Cancelar</button>
                 <button type="submit" id="receita-submit-btn" class="btn-primary">Salvar Receita</button>
            </div>
        </form>
    `;

    openModal({
        title,
        content: modalContent,
        showFooter: false,
        onReady: () => {
            setupReceitaModalListeners(receita);
        }
    });
}

function setupReceitaModalListeners(receita) {
    const isEditing = !!receita.id;
    const form = document.getElementById('receita-form');
    const submitButton = document.getElementById('receita-submit-btn');

    document.getElementById('receita-cancel-btn').addEventListener('click', closeModal);

    form.addEventListener('submit', async (e) => { // Marca como async
        e.preventDefault();
        setButtonLoadingState(submitButton, true); // **FASE 3: Ativa loading**
        try {
            await handleFormSubmit(form, receita.id); // Espera a submissão (mesmo que síncrona agora)
             closeModal(); // Fecha apenas se handleFormSubmit for bem-sucedido
        } catch (error) {
             console.error("Erro ao salvar receita:", error);
             // openAlert com erro já é feito em handleFormSubmit se necessário
        } finally {
            setButtonLoadingState(submitButton, false); // **FASE 3: Desativa loading**
        }
    });

    document.getElementById('tipo-container').addEventListener('click', e => {
        if (e.target.matches('.btn-type[data-type]')) {
            document.querySelectorAll('#tipo-container .btn-type').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            const tipo = e.target.dataset.type;
            document.getElementById('receita-tipo').value = tipo;
            updateCategoryOptions(tipo, isEditing ? receita.subcategoria : null); // Passa null se for novo
        }
    });

    const valorInput = document.getElementById('receita-valor');
     valorInput.addEventListener('blur', () => {
        const value = parseCurrency(valorInput.value);
        valorInput.value = formatCurrencyForInput(value);
    });


    document.getElementById('receita-subcategoria').addEventListener('change', e => {
        if (e.target.value === 'new') {
            const tipo = document.getElementById('receita-tipo').value;
             if (!tipo) {
                 openAlert({title: "Atenção", message: "Selecione primeiro o Tipo (PF ou PJ)."});
                 e.target.value = ""; // Reseta o select
                 return;
             }
            openPrompt({
                title: "Nova Categoria de Receita",
                message: "Qual o nome da nova categoria?",
                onConfirm: (newCategoryName) => {
                    if (newCategoryName) {
                        if (!appInstance.state.data.userCategories.receitas) {
                            appInstance.state.data.userCategories.receitas = [];
                        }
                        if (!appInstance.state.data.userCategories.receitas.includes(newCategoryName)) {
                            appInstance.state.data.userCategories.receitas.push(newCategoryName);
                            appInstance.saveData();
                            updateCategoryOptions(tipo, newCategoryName);
                        } else {
                             openAlert({title: "Aviso", message: "Categoria já existe."});
                             e.target.value = newCategoryName;
                        }
                    } else {
                        e.target.value = '';
                    }
                }
            });
        }
    });

    if (isEditing && receita.tipo) {
        const typeButton = document.querySelector(`#tipo-container .btn-type[data-type="${receita.tipo}"]`);
        if (typeButton) {
            typeButton.click();
             setTimeout(() => {
                const categorySelect = document.getElementById('receita-subcategoria');
                if (categorySelect) categorySelect.value = receita.subcategoria || "";
            }, 0);
        }
    } else if (!isEditing) {
        // Pré-seleciona PJ para novas receitas, por exemplo
         const defaultTypeButton = document.querySelector('#tipo-container .btn-type[data-type="PJ"]');
         if (defaultTypeButton) defaultTypeButton.click();
    }
}


function addReceitaActionListeners() {
    // Usa delegação de eventos no container da lista
    const container = document.getElementById('transaction-content-container');
    if (!container) return;

    container.addEventListener('click', (e) => {
        const editBtn = e.target.closest('.edit-receita-btn');
        const deleteBtn = e.target.closest('.delete-receita-btn');
        const editRecorrenteBtn = e.target.closest('.edit-recorrente-btn'); // Botão editar recorrente
        const deleteRecorrenteBtn = e.target.closest('.delete-recorrente-btn'); // Botão deletar recorrente
        const lancarRecorrenteBtn = e.target.closest('.lancar-recorrente-btn'); // Botão lançar recorrente

        if (editBtn) {
            const id = editBtn.dataset.id;
            if (id) openReceitaModal(id);
            else console.error("ID não encontrado no botão editar receita.");
        } else if (deleteBtn) {
            const id = deleteBtn.dataset.id;
            if (id) {
                openConfirmation({
                    title: "Confirmar Exclusão",
                    message: "Tem certeza que deseja excluir esta receita?",
                    onConfirm: () => deleteReceita(id)
                });
            } else {
                console.error("ID não encontrado no botão excluir receita.");
            }
        } else if (editRecorrenteBtn) {
            const id = editRecorrenteBtn.dataset.id;
            if (id) openRecorrenteModal(id);
             else console.error("ID não encontrado no botão editar recorrente.");
        } else if (deleteRecorrenteBtn) {
            const id = deleteRecorrenteBtn.dataset.id;
            if (id) {
                 openConfirmation({
                    title: "Excluir Recorrência",
                    message: "Excluir esta recorrência? Lançamentos passados não serão afetados.",
                    onConfirm: () => deleteRecorrente(id)
                });
            } else {
                 console.error("ID não encontrado no botão excluir recorrente.");
            }
        } else if (lancarRecorrenteBtn) {
            const id = lancarRecorrenteBtn.dataset.id;
             if (id) handleLancarRecorrente(id);
              else console.error("ID não encontrado no botão lançar recorrente.");
        }
    });
}


// Promessa para simular async (útil se salvar dados se tornar async no futuro)
async function handleFormSubmit(form, receitaId) {
    return new Promise((resolve, reject) => {
        const valor = parseCurrency(form.querySelector('#receita-valor').value);
        const tipo = form.querySelector('#receita-tipo').value;
        const subcategoria = form.querySelector('#receita-subcategoria').value;

        if (!tipo) {
            openAlert({ title: 'Erro de Validação', message: 'Por favor, selecione o Tipo (PF ou PJ).' });
            return reject(new Error('Tipo não selecionado'));
        }
        if (!subcategoria || subcategoria === 'new') {
            openAlert({ title: 'Erro de Validação', message: 'Por favor, selecione ou crie uma Categoria.' });
            return reject(new Error('Categoria não selecionada'));
        }
        if (valor <= 0) {
            openAlert({ title: 'Erro de Validação', message: 'Por favor, insira um valor válido.' });
            return reject(new Error('Valor inválido'));
        }

        const receitaData = {
            id: receitaId || `rec_${Date.now()}_${Math.random().toString(16).slice(2)}`,
            cliente: form.querySelector('#receita-cliente').value || 'Receita Diversa',
            valor: valor,
            data: form.querySelector('#receita-data').value,
            tipo: tipo,
            subcategoria: subcategoria,
            pagamento: form.querySelector('#receita-pagamento').value,
        };

        try {
            if (receitaId) {
                const index = appInstance.state.data.receitas.findIndex(r => r.id === receitaId);
                if (index > -1) {
                    appInstance.state.data.receitas[index] = receitaData;
                } else {
                    console.error("Receita para editar não encontrada:", receitaId);
                    openAlert({ title: "Erro", message: "Não foi possível encontrar a receita para editar." });
                     return reject(new Error('Receita não encontrada para edição'));
                }
            } else {
                appInstance.state.data.receitas.push(receitaData);
            }

            appInstance.saveData(); // Assume que saveData é síncrono por enquanto
            renderActiveTabContent(); // Re-renderiza a lista da aba ativa
            appInstance.refreshSidebar();
            resolve(); // Resolve a promessa com sucesso
        } catch (error) {
            console.error("Erro ao processar formulário:", error);
            openAlert({ title: "Erro", message: `Ocorreu um erro ao salvar: ${error.message}` });
            reject(error); // Rejeita a promessa com o erro
        }
    });
}


function deleteReceita(receitaId) {
    appInstance.state.data.receitas = appInstance.state.data.receitas.filter(r => r.id !== receitaId);
    appInstance.saveData();
    renderActiveTabContent();
    appInstance.refreshSidebar();
}

function updateCategoryOptions(tipo, selectedCategory = null) {
    const select = document.getElementById('receita-subcategoria');
    if (!select) return;

    const profession = appInstance.state.data.profile?.profession;
    const userCategories = appInstance.state.data.userCategories?.receitas || [];
    const categories = getRevenueCategories(profession, tipo, userCategories);

    select.innerHTML = '<option value="">Selecione uma categoria</option>';

    const allCategories = [...new Set([...categories])].sort();

    allCategories.forEach(cat => {
        // Verifica se a opção já existe antes de adicionar
        if (!select.querySelector(`option[value="${cat}"]`)) {
            const option = new Option(cat, cat, false, selectedCategory === cat);
            select.add(option);
        }
    });

     // Garante que a opção de criar nova exista
     if (!select.querySelector('option[value="new"]')) {
         select.add(new Option('+ Criar nova categoria', 'new'));
     }

    // Define o valor selecionado (importante fazer DEPOIS de adicionar as opções)
    select.value = selectedCategory && allCategories.includes(selectedCategory) ? selectedCategory : "";
    select.disabled = !tipo;
}


// --- LÓGICA PARA RECEITAS RECORRENTES ---

// **FASE 3: Refatora renderRecorrentesList usando ui-helpers**
function renderRecorrentesList() {
    const { recorrentes = [] } = appInstance.state.data;
    const receitasRecorrentes = recorrentes.filter(r => r.tipo === 'receita');
    const containerId = 'transaction-content-container'; // ID do container definido em transacoes-core

    const emptyStateHTML = `<div class="text-center py-16 px-6 bg-gray-800/50 rounded-lg">
            <h3 class="text-xl font-semibold text-white mb-2">Nenhuma receita recorrente.</h3>
            <p class="text-gray-400">Adicione fontes de renda fixas como salários ou serviços mensais para prever seus ganhos.</p>
        </div>`;

    renderList(containerId, receitasRecorrentes, createRecorrenteItemHTML, emptyStateHTML);
    // Listeners agora são delegados em addReceitaActionListeners
}

// **FASE 3: Simplifica createRecorrenteItemHTML usando ui-helpers**
function createRecorrenteItemHTML(item) {
     const additionalButtons = [
         {
             class: 'lancar-recorrente-btn btn-secondary text-sm py-1 px-2',
             label: 'Lançar Agora',
             icon: 'Lançar Agora', // Usa texto como fallback se não houver ícone
             dataAttributes: { 'data-id': item.id }
         }
     ];
    const actionsHTML = createItemActionsHTML(item.id, 'edit-recorrente-btn', 'delete-recorrente-btn', additionalButtons);

     return `
        <div class="bg-gray-800/60 p-4 rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between">
             <div class="flex-grow min-w-0 mb-2 sm:mb-0">
                <p class="font-semibold text-white truncate" title="${item.descricao}">${item.descricao}</p>
                <p class="text-sm text-green-400">Estimado: ${formatCurrency(item.valor)}</p>
                <p class="text-xs text-gray-400">${item.frequencia} - Recebe dia ${item.diaVencimento || 'N/D'}</p>
            </div>
             <div class="flex-shrink-0">
                 ${actionsHTML}
            </div>
        </div>
    `;
}

// Remove listeners duplicados daqui, pois addReceitaActionListeners já usa delegação
// function addRecorrentesActionListeners() { ... }

// **FASE 3: Adiciona feedback visual no modal recorrente**
function openRecorrenteModal(recorrenteId = null) {
    const isEditing = recorrenteId !== null;
    const item = isEditing ? appInstance.state.data.recorrentes.find(r => r.id === recorrenteId) : {};
    const title = isEditing ? 'Editar Receita Recorrente' : 'Adicionar Receita Recorrente';

    const valorFormatado = item.valor ? formatCurrencyForInput(item.valor) : '';

    const modalContent = `
        <form id="recorrente-form" class="space-y-4">
            <div>
                <label class="label-form">Descrição</label>
                <input type="text" id="recorrente-descricao" class="input-form" value="${item.descricao || ''}" placeholder="Ex: Salário, Serviço Mensal" required>
            </div>
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="label-form">Valor Estimado</label>
                     <input type="text" id="recorrente-valor" class="input-form" inputmode="decimal" value="${valorFormatado}" placeholder="0,00" required>
                </div>
                <div>
                    <label class="label-form">Frequência</label>
                    <select id="recorrente-frequencia" class="input-form" required>
                        <option value="Mensal" ${item.frequencia === 'Mensal' ? 'selected' : ''}>Mensal</option>
                        <option value="Anual" ${item.frequencia === 'Anual' ? 'selected' : ''}>Anual</option>
                    </select>
                </div>
            </div>
            <div>
                <label class="label-form">Dia do Recebimento</label>
                <input type="number" id="recorrente-dia" class="input-form" min="1" max="31" value="${item.diaVencimento || ''}" placeholder="Ex: 5" required>
            </div>
            <div>
                <label class="label-form">Tipo (Conta)</label>
                 <select id="recorrente-tipo-conta" class="input-form" required>
                    <option value="PF" ${item.contaTipo === 'PF' ? 'selected' : ''}>Pessoal (PF)</option>
                    <option value="PJ" ${item.contaTipo === 'PJ' ? 'selected' : ''}>Profissional (PJ)</option>
                </select>
            </div>
             <div>
                <label class="label-form">Categoria Padrão</label>
                <select id="recorrente-subcategoria" class="input-form" required>
                    <option value="">Selecione...</option>
                </select>
            </div>
            <div class="flex justify-end gap-3 mt-6">
                 <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                 <button type="submit" id="recorrente-submit-btn" class="btn-primary">${isEditing ? 'Salvar Alterações' : 'Salvar Recorrência'}</button>
            </div>
        </form>
    `;

    openModal({ title, content: modalContent, showFooter: false, onReady: () => {
        const form = document.getElementById('recorrente-form');
        const submitButton = document.getElementById('recorrente-submit-btn');

        const valorRecorrenteInput = document.getElementById('recorrente-valor');
        valorRecorrenteInput.addEventListener('blur', () => {
            const value = parseCurrency(valorRecorrenteInput.value);
            valorRecorrenteInput.value = formatCurrencyForInput(value);
        });

        const tipoContaSelect = document.getElementById('recorrente-tipo-conta');
        const subcategoriaSelect = document.getElementById('recorrente-subcategoria');

        const loadRecorrenteCategories = (tipo) => {
             const profession = appInstance.state.data.profile?.profession;
             const userCats = appInstance.state.data.userCategories?.receitas || [];
             const categories = getRevenueCategories(profession, tipo, userCats);
             subcategoriaSelect.innerHTML = '<option value="">Selecione...</option>';
             [...new Set(categories)].sort().forEach(cat => {
                 const option = new Option(cat, cat, false, item.subcategoria === cat);
                 subcategoriaSelect.add(option);
             });
             // Garante que a categoria atual (se existir e for válida) seja selecionada
            if (item.subcategoria && categories.includes(item.subcategoria)) {
                 subcategoriaSelect.value = item.subcategoria;
             }
        };

        tipoContaSelect.addEventListener('change', (e) => loadRecorrenteCategories(e.target.value));
        // Carrega categorias iniciais com base no tipo existente ou o padrão do select
        loadRecorrenteCategories(tipoContaSelect.value);


        form.addEventListener('submit', async (e) => { // Marca como async
            e.preventDefault();
            setButtonLoadingState(submitButton, true); // **FASE 3: Ativa loading**
            try {
                await handleRecorrenteFormSubmit(form, recorrenteId); // Espera a submissão
                closeModal(); // Fecha apenas se bem-sucedido
            } catch (error) {
                 console.error("Erro ao salvar recorrente:", error);
                 // Alert já é tratado dentro de handleRecorrenteFormSubmit
            } finally {
                setButtonLoadingState(submitButton, false); // **FASE 3: Desativa loading**
            }
        });
    }});
}

// **FASE 3: Separa lógica do submit recorrente em função async**
async function handleRecorrenteFormSubmit(form, recorrenteId) {
     return new Promise((resolve, reject) => {
        const valor = parseCurrency(form.querySelector('#recorrente-valor').value);
        const subcategoria = form.querySelector('#recorrente-subcategoria').value;
        const dia = parseInt(form.querySelector('#recorrente-dia').value);

        if (valor <= 0) {
            openAlert({ title: "Erro", message: "O valor estimado deve ser maior que zero." });
            return reject(new Error('Valor inválido'));
        }
        if (!subcategoria) {
            openAlert({ title: "Erro", message: "Selecione uma categoria padrão." });
            return reject(new Error('Categoria não selecionada'));
        }
         if (isNaN(dia) || dia < 1 || dia > 31) {
             openAlert({ title: "Erro", message: "Insira um dia de recebimento válido (1-31)." });
             return reject(new Error('Dia inválido'));
         }


        const recorrenteData = {
            id: recorrenteId || `recor_${Date.now()}_${Math.random().toString(16).slice(2)}`,
            tipo: 'receita',
            descricao: form.querySelector('#recorrente-descricao').value,
            valor: valor,
            frequencia: form.querySelector('#recorrente-frequencia').value,
            diaVencimento: dia,
            contaTipo: form.querySelector('#recorrente-tipo-conta').value,
            subcategoria: subcategoria,
        };

        try {
            if (!appInstance.state.data.recorrentes) {
                appInstance.state.data.recorrentes = [];
            }

            if (recorrenteId) {
                const index = appInstance.state.data.recorrentes.findIndex(r => r.id === recorrenteId);
                if (index > -1) {
                    appInstance.state.data.recorrentes[index] = recorrenteData;
                } else {
                     appInstance.state.data.recorrentes.push(recorrenteData); // Adiciona se não achar
                }
            } else {
                appInstance.state.data.recorrentes.push(recorrenteData);
            }

            appInstance.saveData(); // Assume síncrono
            renderRecorrentesList(); // Atualiza a lista na UI
            resolve();
        } catch(error) {
             console.error("Erro no submit do recorrente:", error);
             openAlert({ title: "Erro", message: "Não foi possível salvar a recorrência." });
             reject(error);
        }
    });
}

// **FASE 3: Separa lógica de exclusão recorrente**
function deleteRecorrente(id) {
    if (!appInstance.state.data.recorrentes) return;
    appInstance.state.data.recorrentes = appInstance.state.data.recorrentes.filter(r => r.id !== id);
    appInstance.saveData();
    renderRecorrentesList(); // Re-renderiza a lista de recorrentes
}

// **FASE 3: Separa lógica de lançar recorrente**
function handleLancarRecorrente(id) {
    const item = appInstance.state.data.recorrentes?.find(r => r.id === id);
    if (!item) {
         console.error("Item recorrente não encontrado para lançamento:", id);
         openAlert({ title: "Erro", message: "Item recorrente não encontrado." });
         return;
    }

    openPrompt({
        title: `Lançar ${item.descricao}`,
        message: "Qual o valor exato a ser lançado este mês?",
        defaultValue: formatCurrencyForInput(item.valor),
        onConfirm: (valorFinalInput) => {
            const valorFinal = parseCurrency(valorFinalInput);
            if (valorFinal <= 0) {
                openAlert({title: "Erro", message: "Por favor, insira um valor válido."});
                return;
            }

            const hoje = new Date();
            const dataLancamento = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), item.diaVencimento)).toISOString().split('T')[0];

            appInstance.state.data.receitas.push({
                id: `rec_rec_${Date.now()}_${Math.random().toString(16).slice(2)}`,
                cliente: item.descricao,
                valor: valorFinal,
                data: dataLancamento,
                subcategoria: item.subcategoria || 'Recorrente',
                tipo: item.contaTipo || 'PF',
                pagamento: 'Automático'
            });

            appInstance.saveData();
            appInstance.refreshSidebar();
            openAlert({title: 'Sucesso', message: 'Lançamento registrado com sucesso!'});
            // Opcional: Atualizar a lista de lançamentos se estiver visível?
            if (config.activeTab === 'lancamentos') {
                renderActiveTabContent();
            }
        }
    });
}


// Função auxiliar para garantir que renderActiveTabContent exista no escopo
function renderActiveTabContent() {
    // A implementação real está em transacoes-core.js, mas precisamos garantir que config esteja definido
    if (!config || !config.activeTab || !appInstance) return;

    // Chama a função renderActiveTabContent de transacoes-core implicitamente
    // Primeiro, renderiza o header
     if (typeof renderHeader === 'function') {
         renderHeader();
     } else {
         console.error("renderHeader não está definida. Verifique a importação/escopo.");
         return;
     }

    // Depois, renderiza o conteúdo da aba
    switch (config.activeTab) {
        case 'lancamentos':
             if (typeof renderLancamentosList === 'function') {
                renderLancamentosList();
             } else {
                 console.error("renderLancamentosList não está definida.");
             }
            break;
        case 'recorrentes':
            if (config.renderRecorrentesList) {
                config.renderRecorrentesList();
            } else {
                 console.error("Função renderRecorrentesList não foi passada na configuração.");
            }
            break;
        default:
             const container = document.getElementById('transaction-content-container');
             if(container) container.innerHTML = "<p>Aba desconhecida</p>";
    }
}

