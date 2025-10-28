/**
 * despesas.js
 * Módulo para gerenciar o registro e a visualização de despesas.
 * Utiliza o módulo central de transações para renderizar a UI.
 */
import { renderTransactionView } from './transacoes-core.js';
import { formatCurrency, formatDate, parseCurrency, formatCurrencyForInput } from '../utils/formatters.js';
import { openModal, closeModal, openPrompt, openConfirmation, openAlert } from '../utils/modal.js';
import { getExpenseCategories } from '../utils/categories.js';
// **FASE 3: Importa helpers**
import { createItemActionsHTML, renderList, setButtonLoadingState } from '../utils/ui-helpers.js';

let appInstance = null;
let config = {}; // Define config no escopo do módulo

export function renderDespesas(instance) {
    appInstance = instance;
    // Atribui ao config do módulo
    config = {
        type: 'despesa',
        title: 'Minhas Despesas',
        dataKey: 'despesas',
        addBtnText: 'Nova Despesa',
        mainColor: 'var(--brand-red)',
        summaryGroupKey: 'subcategoria',
        summaryTitles: {
            total: 'Gasto Total no Mês',
            topSource: 'Principal Categoria',
            comparison: (comp) => comp > 0 ? 'Aumento nos gastos' : 'Redução nos gastos',
        },
        itemTemplate: createDespesaItemHTML,
        emptyState: {
            icon: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-12 w-12 mx-auto text-gray-500 mb-4"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>`, // Ícone de despesa/carteira
            title: 'Nenhuma despesa encontrada.',
            message: 'Tente ajustar os filtros ou adicione uma nova despesa.',
        },
        openModal: openDespesaModal,
        openRecorrenteModal: openRecorrenteModal,
        addActionListeners: addDespesaActionListeners, // Mantém listeners específicos
        renderRecorrentesList: renderRecorrentesList, // Mantém função específica
        activeTab: 'lancamentos' // Mantém o estado da aba
    };
    renderTransactionView(instance, config); // Chama o core
}

function createDespesaItemHTML(despesa) {
    const tipoClass = despesa.tipo === 'PF' ? 'bg-blue-500/20 text-blue-300' : 'bg-purple-500/20 text-purple-300';
     // **FASE 3: Usa createItemActionsHTML**
    const actionsHTML = createItemActionsHTML(despesa.id, 'edit-despesa-btn', 'delete-despesa-btn');

    // Adiciona indicador visual para parcelamento
    const parcelamentoInfo = despesa.parcelamentoId ? `<span class="text-xs text-blue-300 ml-1">(Parcela)</span>` : '';

    return `
        <div class="bg-gray-800/60 p-4 rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between hover:bg-gray-800 transition-colors">
            <div class="flex items-center gap-4 mb-2 sm:mb-0">
                 <div class="p-3 rounded-full bg-gray-700/50 flex-shrink-0">
                     <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-6 w-6 text-brand-gold"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>
                </div>
                 <div class="flex-grow min-w-0"> {/* Garante que o texto quebre */}
                    <p class="font-semibold text-white truncate" title="${despesa.descricao || 'Despesa Diversa'}">${despesa.descricao || 'Despesa Diversa'}${parcelamentoInfo}</p>
                    <p class="text-sm text-gray-400">${despesa.subcategoria || 'Sem Categoria'} • ${formatDate(despesa.data)}</p>
                </div>
            </div>
            <div class="flex items-center gap-2 sm:gap-4 w-full sm:w-auto justify-end mt-2 sm:mt-0">
                 <div class="text-right flex-shrink-0">
                    <p class="font-bold text-lg text-red-400">${formatCurrency(despesa.valor)}</p>
                    <span class="px-2 py-1 text-xs font-semibold rounded-full ${tipoClass}">${despesa.tipo}</span>
                 </div>
                 ${actionsHTML} {/* Insere os botões gerados */}
            </div>
        </div>
    `;
}

function openDespesaModal(despesaId = null) {
    const isEditing = despesaId !== null;
    const despesa = isEditing ? appInstance.state.data.despesas.find(d => d.id === despesaId) : {};
    const title = isEditing ? 'Editar Despesa' : 'Registrar Nova Despesa';

     // Formata o valor para exibição inicial no input
    const valorFormatado = despesa.valor ? formatCurrencyForInput(despesa.valor) : '';
    // Desabilita opção de parcelamento se estiver editando
    const isParceladaExistente = isEditing && despesa.parcelamentoId;

    const modalContent = `
        <form id="despesa-form" class="space-y-4">
             <div>
                <label class="label-form">Tipo de Lançamento</label>
                <div class="flex gap-2">
                    <button type="button" class="btn-type flex-1 ${!isParceladaExistente ? 'active' : ''}" data-lancamento="unica" ${isParceladaExistente ? 'disabled' : ''}>Única</button>
                    <button type="button" class="btn-type flex-1 ${isParceladaExistente ? 'active' : ''}" data-lancamento="parcelada" ${isEditing ? 'disabled' : ''}>Parcelada</button>
                </div>
            </div>
            <div id="parcelamento-container" class="${isParceladaExistente ? '' : 'hidden'} grid grid-cols-2 gap-4">
                <div>
                    <label for="despesa-parcelas" class="label-form">Nº de Parcelas</label>
                    <input type="number" id="despesa-parcelas" class="input-form" min="2" value="${isParceladaExistente ? despesa.descricao.match(/\/(\d+)\)/)?.[1] || '2' : '2'}" ${isEditing ? 'disabled' : ''}>
                </div>
                 <div>
                    <label for="despesa-parcela-atual" class="label-form">Parcela Atual</label>
                    <input type="text" id="despesa-parcela-atual" class="input-form" value="${isParceladaExistente ? despesa.descricao.match(/\((\d+)\//)?.[1] || '' : ''}" disabled>
                 </div>
            </div>
            <div>
                <label for="despesa-descricao" class="label-form">Descrição ${isParceladaExistente ? '(Base)' : ''}</label>
                <input type="text" id="despesa-descricao" class="input-form" value="${isParceladaExistente ? despesa.descricao.replace(/\s*\(\d+\/\d+\)$/, '') : despesa.descricao || ''}" required ${isParceladaExistente ? 'disabled' : ''}>
            </div>
            <div class="grid grid-cols-2 gap-4">
                <div>
                     <label for="despesa-valor" class="label-form">${isParceladaExistente ? 'Valor da Parcela' : 'Valor'}</label>
                    <input type="text" id="despesa-valor" class="input-form" inputmode="decimal" value="${valorFormatado}" placeholder="0,00" required>
                </div>
                <div>
                     <label for="despesa-data" class="label-form">${isParceladaExistente ? 'Data da Parcela' : 'Data'}</label>
                    <input type="date" id="despesa-data" class="input-form" value="${despesa.data || new Date().toISOString().split('T')[0]}" required>
                </div>
            </div>
            <div>
                <label class="label-form">Tipo</label>
                <div class="flex gap-2" id="tipo-container">
                    <button type="button" class="btn-type flex-1" data-type="PF">Pessoal (PF)</button>
                    <button type="button" class="btn-type flex-1" data-type="PJ">Profissional (PJ)</button>
                </div>
                <input type="hidden" id="despesa-tipo" value="${despesa.tipo || ''}" required>
            </div>
            <div>
                <label for="despesa-subcategoria" class="label-form">Categoria</label>
                <select id="despesa-subcategoria" class="input-form" required disabled>
                    <option value="">Selecione um tipo primeiro</option>
                </select>
            </div>
             <div>
                <label for="despesa-pagamento" class="label-form">Forma de Pagamento</label>
                <select id="despesa-pagamento" class="input-form" required>
                    <option value="Cartão de Crédito" ${despesa.pagamento === 'Cartão de Crédito' ? 'selected' : ''}>Cartão de Crédito</option>
                    <option value="PIX" ${despesa.pagamento === 'PIX' ? 'selected' : ''}>PIX</option>
                    <option value="Dinheiro" ${despesa.pagamento === 'Dinheiro' ? 'selected' : ''}>Dinheiro</option>
                    <option value="Cartão de Débito" ${despesa.pagamento === 'Cartão de Débito' ? 'selected' : ''}>Cartão de Débito</option>
                    <option value="Boleto" ${despesa.pagamento === 'Boleto' ? 'selected' : ''}>Boleto</option>
                    <option value="Transferência" ${despesa.pagamento === 'Transferência' ? 'selected' : ''}>Transferência</option>
                     <option value="Outro" ${!['Cartão de Crédito', 'PIX', 'Dinheiro', 'Cartão de Débito', 'Boleto', 'Transferência'].includes(despesa.pagamento) ? 'selected' : ''}>Outro</option>
                </select>
            </div>
            <div>
                <label for="despesa-anexo" class="label-form">Anexar Comprovante (Opcional)</label>
                <input type="file" id="despesa-anexo" class="input-file" ${isEditing && despesa.anexo ? 'disabled' : ''}>
                 ${isEditing && despesa.anexo ? `<p class="text-xs text-gray-400 mt-1">Anexo existente: ${despesa.anexo.name} (não pode ser alterado).</p>` : ''}
            </div>
             <div class="flex justify-end gap-3 mt-6">
                 <button type="button" id="despesa-cancel-btn" class="btn-secondary">Cancelar</button>
                 <button type="submit" id="despesa-submit-btn" class="btn-primary">Salvar Despesa</button>
            </div>
        </form>
    `;

    openModal({
        title,
        content: modalContent,
        showFooter: false,
        onReady: () => {
            setupDespesaModalListeners(despesaId, despesa);
        }
    });
}

function setupDespesaModalListeners(despesaId, despesa) {
    const form = document.getElementById('despesa-form');
    const submitButton = document.getElementById('despesa-submit-btn');
    const isEditing = despesaId !== null;
    const isParceladaExistente = isEditing && despesa.parcelamentoId;

    document.getElementById('despesa-cancel-btn').addEventListener('click', closeModal);
    form.addEventListener('submit', async (e) => { // Marca como async
        e.preventDefault();
        setButtonLoadingState(submitButton, true); // **FASE 3: Ativa loading**
        try {
            await handleFormSubmit(form, despesaId); // Espera a submissão
             closeModal(); // Fecha apenas se bem-sucedido
        } catch (error) {
            console.error("Erro ao salvar despesa:", error);
            // Alert já é tratado dentro de handleFormSubmit se necessário
        } finally {
             setButtonLoadingState(submitButton, false); // **FASE 3: Desativa loading**
        }
    });

    document.getElementById('tipo-container').addEventListener('click', (e) => {
        if (e.target.matches('.btn-type[data-type]')) {
             document.querySelectorAll('#tipo-container .btn-type').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            const tipo = e.target.dataset.type;
            document.getElementById('despesa-tipo').value = tipo;
            updateCategoryOptions(tipo, isEditing ? despesa.subcategoria : null); // Passa null se for novo
        }
    });

    const lancamentoButtons = form.querySelectorAll('[data-lancamento]');
    lancamentoButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            if (e.currentTarget.disabled) return;
            lancamentoButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const isParcelada = btn.dataset.lancamento === 'parcelada';
            document.getElementById('parcelamento-container').classList.toggle('hidden', !isParcelada);
            document.querySelector('label[for="despesa-valor"]').textContent = isParcelada ? 'Valor da Parcela' : 'Valor';
            document.querySelector('label[for="despesa-data"]').textContent = isParcelada ? 'Data da 1ª Parcela' : 'Data';
        });
    });

     // **FASE 1: Melhoria Input Moeda** - Formata no blur
    const valorInput = document.getElementById('despesa-valor');
    valorInput.addEventListener('blur', () => {
        const value = parseCurrency(valorInput.value);
        valorInput.value = formatCurrencyForInput(value);
    });

    document.getElementById('despesa-subcategoria').addEventListener('change', (e) => {
        if (e.target.value === 'new') {
            const tipo = document.getElementById('despesa-tipo').value;
             if (!tipo) {
                 openAlert({title: "Atenção", message: "Selecione primeiro o Tipo (PF ou PJ)."});
                 e.target.value = ""; // Reseta o select
                 return;
             }
            openPrompt({
                title: "Nova Categoria de Despesa",
                message: "Qual o nome da nova categoria?",
                onConfirm: (newCategoryName) => {
                    if (newCategoryName) {
                        if (!appInstance.state.data.userCategories.despesas) {
                            appInstance.state.data.userCategories.despesas = [];
                        }
                         if (!appInstance.state.data.userCategories.despesas.includes(newCategoryName)) {
                            appInstance.state.data.userCategories.despesas.push(newCategoryName);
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

    // Pré-seleciona o tipo e carrega categorias ao editar
     if (isEditing && despesa.tipo) {
        const typeButton = document.querySelector(`#tipo-container .btn-type[data-type="${despesa.tipo}"]`);
        if (typeButton) {
            typeButton.click();
             // Garante que a categoria correta seja selecionada após as opções serem carregadas
             setTimeout(() => {
                const categorySelect = document.getElementById('despesa-subcategoria');
                if (categorySelect) categorySelect.value = despesa.subcategoria || "";
            }, 0);
        }
    } else if (!isEditing) {
         // Pré-seleciona PJ para novas despesas, por exemplo
         const defaultTypeButton = document.querySelector('#tipo-container .btn-type[data-type="PJ"]');
         if (defaultTypeButton) defaultTypeButton.click();
    }
}


function addDespesaActionListeners() {
    // Usa delegação de eventos no container da lista
    const container = document.getElementById('transaction-content-container');
    if (!container) return;

    container.addEventListener('click', (e) => {
        const editBtn = e.target.closest('.edit-despesa-btn');
        const deleteBtn = e.target.closest('.delete-despesa-btn');
        const editRecorrenteBtn = e.target.closest('.edit-recorrente-btn'); // Botão editar recorrente
        const deleteRecorrenteBtn = e.target.closest('.delete-recorrente-btn'); // Botão deletar recorrente
        const lancarRecorrenteBtn = e.target.closest('.lancar-recorrente-btn'); // Botão lançar recorrente

        if (editBtn) {
            const id = editBtn.dataset.id;
            if (id) openDespesaModal(id);
            else console.error("ID não encontrado no botão editar despesa.");
        } else if (deleteBtn) {
            const id = deleteBtn.dataset.id;
            if (id) {
                openConfirmation({
                    title: "Confirmar Exclusão",
                    message: "Tem certeza que deseja excluir esta despesa?",
                    onConfirm: () => deleteDespesa(id)
                });
            } else {
                console.error("ID não encontrado no botão excluir despesa.");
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


// **FASE 3: Separa lógica do submit em função async**
async function handleFormSubmit(form, despesaId) {
     return new Promise((resolve, reject) => {
        const valor = parseCurrency(form.querySelector('#despesa-valor').value);
        const tipo = form.querySelector('#despesa-tipo').value;
        const subcategoria = form.querySelector('#despesa-subcategoria').value;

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

        const anexoInput = form.querySelector('#despesa-anexo');
        let anexoData = null;
        if (anexoInput && anexoInput.files[0]) {
            anexoData = {
                name: anexoInput.files[0].name,
                size: anexoInput.files[0].size,
                type: anexoInput.files[0].type
            };
        }

        const isParcelada = form.querySelector('[data-lancamento="parcelada"]').classList.contains('active');

        try {
            if (isParcelada && !despesaId) {
                // Lógica de criação de parcelas
                const numParcelasInput = form.querySelector('#despesa-parcelas');
                const numParcelas = parseInt(numParcelasInput.value, 10);
                if (isNaN(numParcelas) || numParcelas < 2) {
                     openAlert({ title: "Erro", message: "Número de parcelas inválido." });
                     return reject(new Error('Número de parcelas inválido'));
                 }

                const dataValue = form.querySelector('#despesa-data').value;
                const parts = dataValue.split('-');
                const dataInicial = new Date(Date.UTC(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2])));
                 if (isNaN(dataInicial.getTime())) {
                      openAlert({ title: "Erro", message: "Data da primeira parcela inválida." });
                     return reject(new Error('Data inválida'));
                 }


                const descricaoBase = form.querySelector('#despesa-descricao').value;
                const parcelamentoId = `parc_${Date.now()}`;

                for (let i = 0; i < numParcelas; i++) {
                    const dataParcela = new Date(dataInicial);
                    dataParcela.setUTCMonth(dataInicial.getUTCMonth() + i);

                    const despesaData = {
                        id: `desp_parc_${parcelamentoId}_${i+1}`,
                        descricao: `${descricaoBase} (${i+1}/${numParcelas})`,
                        valor: valor, // Valor da parcela
                        data: dataParcela.toISOString().split('T')[0],
                        tipo: tipo,
                        subcategoria: subcategoria,
                        pagamento: form.querySelector('#despesa-pagamento').value,
                        parcelamentoId: parcelamentoId,
                        anexo: anexoData // Anexo é o mesmo para todas as parcelas
                    };
                    appInstance.state.data.despesas.push(despesaData);
                }
                 openAlert({title: "Sucesso", message: `${numParcelas} parcelas registradas.`});

            } else {
                 // Lógica para despesa única ou edição de parcela
                 const despesaData = {
                    id: despesaId || `desp_${Date.now()}_${Math.random().toString(16).slice(2)}`,
                    descricao: form.querySelector('#despesa-descricao').value,
                    valor: valor,
                    data: form.querySelector('#despesa-data').value,
                    tipo: tipo,
                    subcategoria: subcategoria,
                    pagamento: form.querySelector('#despesa-pagamento').value,
                    anexo: anexoData, // Anexo da despesa única/parcela
                    // Mantém o ID do parcelamento se estiver editando uma parcela
                    parcelamentoId: despesaId ? appInstance.state.data.despesas.find(d => d.id === despesaId)?.parcelamentoId : undefined
                };


                if (despesaId) {
                    const index = appInstance.state.data.despesas.findIndex(d => d.id === despesaId);
                    if (index > -1) {
                         // Mantém o anexo original se não for fornecido um novo ao editar
                         despesaData.anexo = anexoData || appInstance.state.data.despesas[index].anexo;
                        appInstance.state.data.despesas[index] = despesaData;
                    } else {
                         console.error("Despesa para editar não encontrada:", despesaId);
                         openAlert({ title: "Erro", message: "Não foi possível encontrar a despesa para editar." });
                         return reject(new Error('Despesa não encontrada para edição'));
                    }
                } else {
                    appInstance.state.data.despesas.push(despesaData);
                }
            }

            appInstance.saveData();
            renderActiveTabContent();
            appInstance.refreshSidebar();
            resolve(); // Resolve a promessa
        } catch (error) {
            console.error("Erro ao processar formulário de despesa:", error);
            openAlert({ title: "Erro", message: `Ocorreu um erro ao salvar: ${error.message}` });
            reject(error); // Rejeita a promessa
        }
    });
}


function deleteDespesa(despesaId) {
    // Adiciona confirmação extra se for uma parcela
     const despesa = appInstance.state.data.despesas.find(d => d.id === despesaId);
     if (despesa && despesa.parcelamentoId) {
         openConfirmation({
            title: "Excluir Parcela?",
            message: "Esta é uma parcela de uma compra maior. Deseja excluir apenas esta parcela ou todas as parcelas futuras desta compra?",
            confirmText: "Só Esta",
            cancelText: "Todas Futuras",
            onConfirm: () => { // Excluir só esta
                 appInstance.state.data.despesas = appInstance.state.data.despesas.filter(d => d.id !== despesaId);
                 finalizeDelete();
            },
             // No 'onCancel' (que na verdade é o botão "Todas Futuras" aqui)
             // A função closeModal padrão é chamada, mas precisamos adicionar a lógica de exclusão
             // Então, criamos um novo modal ou reabrimos a confirmação com a lógica correta.
             // Vamos simplificar por agora: adicionamos um listener customizado ao botão Cancelar.
             // (Esta parte pode precisar de ajuste na lib de modal ou uma abordagem diferente)

             // Solução alternativa: Usar um modal diferente para a segunda confirmação.
             // Ou, mais simples: O botão "Cancelar" aqui não faz nada além de fechar,
             // e adicionamos um TERCEIRO botão ou instrução clara.

             // Abordagem com 3 botões (requer ajuste em openConfirmation ou modal customizado):
             // Vamos manter 2 botões por enquanto e o "Cancelar" exclui todas as futuras.
             customCancelLogic: () => { // Adicionar isso a openConfirmation seria o ideal
                 const parcelamentoId = despesa.parcelamentoId;
                 const dataParcelaExcluida = despesa.data;
                 appInstance.state.data.despesas = appInstance.state.data.despesas.filter(d =>
                    !(d.parcelamentoId === parcelamentoId && d.data >= dataParcelaExcluida)
                 );
                 finalizeDelete();
                 closeModal(); // Fecha o modal de confirmação
             }
         });
         // Adiciona listener customizado ao botão Cancelar (se a lib não suportar `customCancelLogic`)
          setTimeout(() => {
                const cancelButton = document.getElementById('modal-cancel'); // ID padrão do botão cancelar
                if(cancelButton && !cancelButton.dataset.listenerAttached) {
                     cancelButton.dataset.listenerAttached = 'true'; // Evita adicionar múltiplos listeners
                     cancelButton.onclick = (e) => { // Sobrescreve o onclick padrão
                         e.preventDefault();
                         const parcelamentoId = despesa.parcelamentoId;
                         const dataParcelaExcluida = despesa.data;
                         appInstance.state.data.despesas = appInstance.state.data.despesas.filter(d =>
                            !(d.parcelamentoId === parcelamentoId && d.data >= dataParcelaExcluida)
                         );
                         finalizeDelete();
                         closeModal();
                     };
                }
          }, 0);


     } else {
         // Exclusão normal para despesa única
         appInstance.state.data.despesas = appInstance.state.data.despesas.filter(d => d.id !== despesaId);
         finalizeDelete();
     }
}

// Função auxiliar para finalizar a exclusão
function finalizeDelete() {
    appInstance.saveData();
    renderActiveTabContent();
    appInstance.refreshSidebar();
}


function updateCategoryOptions(tipo, selectedCategory = null) {
    const select = document.getElementById('despesa-subcategoria');
     if (!select) return;

    const userCategories = appInstance.state.data.userCategories?.despesas || [];
    const categories = getExpenseCategories(tipo, userCategories);

    select.innerHTML = '<option value="">Selecione uma categoria</option>';

    const allCategories = [...new Set([...categories, 'Metas e Objetivos', 'Recorrente', 'Pagamento de Dívidas'])].sort(); // Adiciona categorias especiais

    allCategories.forEach(cat => {
         if (!select.querySelector(`option[value="${cat}"]`)) {
            const option = new Option(cat, cat, false, selectedCategory === cat);
            select.add(option);
         }
    });

    if (!select.querySelector('option[value="new"]')) {
        select.add(new Option('+ Criar nova categoria', 'new'));
    }

    select.value = selectedCategory && allCategories.includes(selectedCategory) ? selectedCategory : "";
    select.disabled = !tipo;
}


// --- LÓGICA PARA DESPESAS RECORRENTES ---

// **FASE 3: Refatora renderRecorrentesList usando ui-helpers**
function renderRecorrentesList() {
    const { recorrentes = [] } = appInstance.state.data;
    const despesasRecorrentes = recorrentes.filter(r => r.tipo === 'despesa');
     const containerId = 'transaction-content-container';

    const emptyStateHTML = `<div class="text-center py-16 px-6 bg-gray-800/50 rounded-lg">
            <h3 class="text-xl font-semibold text-white mb-2">Nenhuma despesa recorrente.</h3>
            <p class="text-gray-400">Adicione contas como aluguel e assinaturas para automatizar seu controle.</p>
        </div>`;

     renderList(containerId, despesasRecorrentes, createRecorrenteItemHTML, emptyStateHTML, (a, b) => a.diaVencimento - b.diaVencimento); // Ordena por dia
    // Listeners delegados em addDespesaActionListeners
}

// **FASE 3: Simplifica createRecorrenteItemHTML usando ui-helpers**
function createRecorrenteItemHTML(item) {
    const additionalButtons = [
         {
             class: 'lancar-recorrente-btn btn-secondary text-sm py-1 px-2',
             label: 'Lançar Agora',
             icon: 'Lançar Agora',
             dataAttributes: { 'data-id': item.id }
         }
     ];
    const actionsHTML = createItemActionsHTML(item.id, 'edit-recorrente-btn', 'delete-recorrente-btn', additionalButtons);

     return `
        <div class="bg-gray-800/60 p-4 rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between">
            <div class="flex-grow min-w-0 mb-2 sm:mb-0">
                <p class="font-semibold text-white truncate" title="${item.descricao}">${item.descricao}</p>
                <p class="text-sm text-red-400">Estimado: ${formatCurrency(item.valor)}</p>
                <p class="text-xs text-gray-400">${item.frequencia} - Vence dia ${item.diaVencimento || 'N/D'}</p>
            </div>
             <div class="flex-shrink-0">
                 ${actionsHTML}
            </div>
        </div>
    `;
}

// **FASE 3: Adiciona feedback visual no modal recorrente**
function openRecorrenteModal(recorrenteId = null) {
     const isEditing = recorrenteId !== null;
    const item = isEditing ? appInstance.state.data.recorrentes.find(r => r.id === recorrenteId) : {};
    const title = isEditing ? 'Editar Despesa Recorrente' : 'Adicionar Despesa Recorrente';

    const valorFormatado = item.valor ? formatCurrencyForInput(item.valor) : '';


    const modalContent = `
        <form id="recorrente-form" class="space-y-4">
            <div>
                <label class="label-form">Descrição</label>
                <input type="text" id="recorrente-descricao" class="input-form" value="${item.descricao || ''}" placeholder="Ex: Aluguel, Assinatura de Software" required>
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
                <label class="label-form">Dia do Vencimento</label>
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
                    <!-- Opções carregadas dinamicamente -->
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
             const userCats = appInstance.state.data.userCategories?.despesas || [];
             const categories = getExpenseCategories(tipo, userCats);
             subcategoriaSelect.innerHTML = '<option value="">Selecione...</option>';
             [...new Set(categories)].sort().forEach(cat => {
                 const option = new Option(cat, cat, false, item.subcategoria === cat);
                 subcategoriaSelect.add(option);
             });
              if (item.subcategoria && categories.includes(item.subcategoria)) {
                 subcategoriaSelect.value = item.subcategoria;
             }
        };

        tipoContaSelect.addEventListener('change', (e) => loadRecorrenteCategories(e.target.value));
        loadRecorrenteCategories(tipoContaSelect.value);


        form.addEventListener('submit', async (e) => { // Marca async
            e.preventDefault();
            setButtonLoadingState(submitButton, true); // **FASE 3: Ativa loading**
            try {
                await handleRecorrenteFormSubmit(form, recorrenteId); // Espera a submissão
                 closeModal(); // Fecha se sucesso
            } catch (error) {
                console.error("Erro ao salvar recorrente:", error);
                // Alert já tratado dentro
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
             openAlert({ title: "Erro", message: "Insira um dia de vencimento válido (1-31)." });
             return reject(new Error('Dia inválido'));
         }

        const recorrenteData = {
            id: recorrenteId || `recor_${Date.now()}_${Math.random().toString(16).slice(2)}`,
            tipo: 'despesa', // Tipo da recorrência
            descricao: form.querySelector('#recorrente-descricao').value,
            valor: valor,
            frequencia: form.querySelector('#recorrente-frequencia').value,
            diaVencimento: dia,
            contaTipo: form.querySelector('#recorrente-tipo-conta').value, // PF ou PJ
            subcategoria: subcategoria, // Categoria padrão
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
                     appInstance.state.data.recorrentes.push(recorrenteData);
                }
            } else {
                appInstance.state.data.recorrentes.push(recorrenteData);
            }

            appInstance.saveData();
            renderRecorrentesList();
            resolve();
        } catch (error) {
             console.error("Erro no submit recorrente (despesa):", error);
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
    renderRecorrentesList();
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
                openAlert({ title: "Erro", message: "Por favor, insira um valor válido." });
                return;
            }

            const hoje = new Date();
            const dataLancamento = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), item.diaVencimento)).toISOString().split('T')[0];

            appInstance.state.data.despesas.push({
                id: `desp_rec_${Date.now()}_${Math.random().toString(16).slice(2)}`,
                descricao: item.descricao,
                valor: valorFinal,
                data: dataLancamento,
                subcategoria: item.subcategoria || 'Recorrente',
                tipo: item.contaTipo || 'PF',
                pagamento: 'Automático' // Ou buscar do item recorrente
            });

            appInstance.saveData();
            appInstance.refreshSidebar();
            openAlert({ title: "Sucesso", message: "Lançamento registrado com sucesso!" });
             if (config.activeTab === 'lancamentos') {
                renderActiveTabContent();
            }
        }
    });
}

// Função auxiliar para garantir que renderActiveTabContent exista no escopo
function renderActiveTabContent() {
    if (!config || !config.activeTab || !appInstance) return;

     if (typeof renderHeader === 'function') {
         renderHeader();
     } else {
         console.error("renderHeader não está definida.");
         return;
     }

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
