/**
 * configuracoes.js
 * Módulo para gerenciar as configurações do aplicativo, perfil e dados.
 */
import { openModal, closeModal, openConfirmation, openPrompt, openAlert } from '../utils/modal.js';
import { renderPinCreation } from '../core/auth.js';
import { saveData } from '../core/storage.js';

let appInstance;

export function renderConfiguracoes(instance) {
    appInstance = instance;
    const { mainContent } = appInstance.ui;
    const { data } = appInstance.state;
    
    const settings = data.settings || {};
    if (!settings.visibleTabs) {
        settings.visibleTabs = {
            prolabore: true, parcerias: true, contas: true,
            relatorios: true, dividas: true, metas: true, anexos: true,
        };
    }

    mainContent.innerHTML = `
        <div class="p-4 sm:p-6 lg:p-8 h-full flex flex-col overflow-y-auto">
            <header class="mb-8">
                <h1 class="text-3xl font-bold text-white">Configurações</h1>
                <p class="text-gray-400">Gira o seu perfil, segurança e dados da aplicação.</p>
            </header>

            <div class="space-y-8">
                <section class="config-section">
                    <h2 class="section-title">Personalizar Módulos</h2>
                    <div class="section-content space-y-4">
                        <p class="text-sm text-gray-400 mb-4">Ative ou desative os módulos para adaptar o Moneta às suas necessidades.</p>
                        ${renderToggle("prolabore", "Pró-labore", "Para gerir a sua retirada mensal.", settings.visibleTabs.prolabore)}
                        ${renderToggle("parcerias", "Parcerias & Laboratórios", "Para gerir fornecedores e custos de serviços.", settings.visibleTabs.parcerias)}
                        ${renderToggle("contas", "Minhas Contas", "Para acompanhar a sua reserva e outros ativos.", settings.visibleTabs.contas)}
                        ${renderToggle("dividas", "Gestão de Dívidas", "Para controlar e planear o pagamento de dívidas.", settings.visibleTabs.dividas)}
                        ${renderToggle("metas", "Metas Financeiras", "Para criar e acompanhar seus objetivos.", settings.visibleTabs.metas)}
                        ${renderToggle("anexos", "Gestão de Anexos", "Para centralizar seus comprovativos.", settings.visibleTabs.anexos)}
                        ${renderToggle("relatorios", "Relatórios", "Para análises visuais e exportação de dados.", settings.visibleTabs.relatorios)}
                    </div>
                </section>

                <section class="config-section">
                    <h2 class="section-title">Gestão de Categorias</h2>
                    <div class="section-content">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <h3 class="font-semibold text-white mb-2">Minhas Categorias de Receitas</h3>
                                <ul id="receitas-cat-list" class="space-y-2 text-sm text-gray-300"></ul>
                                <button id="add-receita-cat-btn" class="btn-secondary text-xs mt-3 w-full">Adicionar Categoria</button>
                            </div>
                             <div>
                                <h3 class="font-semibold text-white mb-2">Minhas Categorias de Despesas</h3>
                                <ul id="despesas-cat-list" class="space-y-2 text-sm text-gray-300"></ul>
                                <button id="add-despesa-cat-btn" class="btn-secondary text-xs mt-3 w-full">Adicionar Categoria</button>
                            </div>
                        </div>
                    </div>
                </section>

                <section class="config-section">
                    <h2 class="section-title">Perfil</h2>
                    <div class="section-content">
                        <div class="form-row">
                            <label for="profile-name" class="label-form">Seu Nome</label>
                            <input type="text" id="profile-name" class="input-form" value="${data.profile.name || 'Utilizador Pro'}">
                        </div>
                        <div class="flex justify-end mt-4">
                            <button id="save-profile-btn" class="btn-primary">Salvar Perfil</button>
                        </div>
                    </div>
                </section>
                
                <section class="config-section">
                    <h2 class="section-title">Segurança</h2>
                    <div class="section-content">
                         <div class="flex justify-between items-center">
                            <div>
                                <h3 class="font-semibold text-white">Alterar PIN de Acesso</h3>
                                <p class="text-sm text-gray-400">Altere seu PIN de 4 dígitos para aceder à aplicação.</p>
                            </div>
                            <button id="change-pin-btn" class="btn-secondary">Alterar PIN</button>
                        </div>
                    </div>
                </section>

                <section class="config-section">
                    <h2 class="section-title">Gestão de Dados</h2>
                    <div class="section-content space-y-4">
                        <div class="flex justify-between items-center">
                            <div>
                                <h3 class="font-semibold text-brand-red">Apagar Todos os Dados</h3>
                                <p class="text-sm text-gray-400">Esta ação é irreversível e irá remover tudo.</p>
                            </div>
                            <button id="delete-all-data-btn" class="btn-danger">Apagar Tudo</button>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    `;

    addConfigActionListeners();
    renderCategoryLists();
}

function renderCategoryLists() {
    const { userCategories } = appInstance.state.data;
    const receitasList = document.getElementById('receitas-cat-list');
    const despesasList = document.getElementById('despesas-cat-list');

    const createListItems = (categories, type) => {
        if (!categories || categories.length === 0) {
            return `<li class="text-gray-500">Nenhuma categoria personalizada.</li>`;
        }
        return categories.map(cat => `
            <li class="flex justify-between items-center group p-1 rounded-md hover:bg-gray-700/50">
                <span>${cat}</span>
                <div class="hidden group-hover:flex items-center gap-2">
                    <button data-type="${type}" data-category="${cat}" class="edit-cat-btn p-1 text-gray-400 hover:text-white">
                        <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L13.196 5.232z"></path></svg>
                    </button>
                    <button data-type="${type}" data-category="${cat}" class="delete-cat-btn p-1 text-gray-400 hover:text-red-500">
                        <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                    </button>
                </div>
            </li>
        `).join('');
    };

    receitasList.innerHTML = createListItems(userCategories?.receitas, 'receitas');
    despesasList.innerHTML = createListItems(userCategories?.despesas, 'despesas');

    addCategoryActionListeners();
}


function renderToggle(id, title, subtitle, isChecked) {
    return `
        <div class="flex justify-between items-center">
            <div>
                <h3 class="font-semibold text-white">${title}</h3>
                <p class="text-sm text-gray-400">${subtitle}</p>
            </div>
            <label class="toggle-switch-label">
                <input type="checkbox" data-tab-id="${id}" class="toggle-switch tab-toggle" ${isChecked ? 'checked' : ''}>
                <span class="slider"></span>
            </label>
        </div>
    `;
}

function addConfigActionListeners() {
    document.getElementById('save-profile-btn').addEventListener('click', () => {
        appInstance.state.data.profile.name = document.getElementById('profile-name').value;
        appInstance.saveData();
        appInstance.refreshSidebar();
        openAlert({ title: "Sucesso", message: "Perfil salvo com sucesso!" });
    });

    document.querySelectorAll('.tab-toggle').forEach(toggle => {
        toggle.addEventListener('change', (e) => {
            const tabId = e.target.dataset.tabId;
            const isVisible = e.target.checked;
            if (!appInstance.state.data.settings.visibleTabs) appInstance.state.data.settings.visibleTabs = {};
            appInstance.state.data.settings.visibleTabs[tabId] = isVisible;
            appInstance.saveData();
            appInstance.refreshSidebar();
        });
    });

    document.getElementById('add-receita-cat-btn').addEventListener('click', () => addCategory('receitas'));
    document.getElementById('add-despesa-cat-btn').addEventListener('click', () => addCategory('despesas'));

    document.getElementById('change-pin-btn').addEventListener('click', openChangePinModal);

    document.getElementById('delete-all-data-btn').addEventListener('click', () => {
        openPrompt({
            title: "⚠️ Confirmação Necessária",
            message: "Esta ação não pode ser desfeita. Para confirmar, digite 'APAGAR TUDO' no campo abaixo.",
            onConfirm: (inputValue) => {
                if (inputValue.toUpperCase() === 'APAGAR TUDO') {
                    localStorage.removeItem('moneta_data');
                    window.location.reload();
                } else {
                    openAlert({ title: "Ação Cancelada", message: "A confirmação estava incorreta. Seus dados estão seguros." });
                }
            }
        })
    });
}

function addCategoryActionListeners() {
    document.querySelectorAll('.edit-cat-btn').forEach(btn => {
        btn.addEventListener('click', () => editCategory(btn.dataset.type, btn.dataset.category));
    });
    document.querySelectorAll('.delete-cat-btn').forEach(btn => {
        btn.addEventListener('click', () => deleteCategory(btn.dataset.type, btn.dataset.category));
    });
}

function addCategory(type) {
    const title = type === 'receitas' ? "Nova Categoria de Receita" : "Nova Categoria de Despesa";
    openPrompt({
        title,
        message: "Qual o nome da nova categoria?",
        onConfirm: (newCategory) => {
            if (newCategory) {
                if (!appInstance.state.data.userCategories[type].includes(newCategory)) {
                    appInstance.state.data.userCategories[type].push(newCategory);
                    appInstance.saveData();
                    renderCategoryLists();
                } else {
                    openAlert({ title: "Aviso", message: "Essa categoria já existe." });
                }
            }
        }
    });
}

function editCategory(type, oldName) {
    openPrompt({
        title: "Editar Categoria",
        message: `Digite o novo nome para "${oldName}":`,
        defaultValue: oldName,
        onConfirm: (newName) => {
            if (newName && newName !== oldName) {
                const categories = appInstance.state.data.userCategories[type];
                const index = categories.indexOf(oldName);
                if (index > -1) {
                    categories[index] = newName;
                    appInstance.saveData();
                    renderCategoryLists();
                }
            }
        }
    });
}

function deleteCategory(type, name) {
    openConfirmation({
        title: "Excluir Categoria",
        message: `Tem certeza que deseja excluir a categoria "${name}"?`,
        onConfirm: () => {
            const categories = appInstance.state.data.userCategories[type];
            const index = categories.indexOf(name);
            if (index > -1) {
                categories.splice(index, 1);
                appInstance.saveData();
                renderCategoryLists();
            }
        }
    });
}

function openChangePinModal() {
    const originalPin = appInstance.state.pin;
    
    openPrompt({
        title: "Alterar PIN",
        message: "Para continuar, por favor, insira o seu PIN atual.",
        onConfirm: (currentPin) => {
            if (currentPin === originalPin) {
                // PIN correto, abre o modal para criar um novo
                const modalContent = `
                    <h3 class="text-xl font-bold text-white mb-2 text-center">Crie o seu novo PIN de 4 dígitos</h3>
                    <div class="pin-container flex justify-center gap-3 mb-4 mt-6">
                        ${Array(4).fill('<div class="pin-box"></div>').join('')}
                    </div>
                    <p class="pin-error text-red-500 h-5 mb-4 text-center"></p>
                    <div class="numpad-container w-full max-w-[280px] mx-auto"></div>
                `;

                openModal({
                    title: "Novo PIN",
                    content: modalContent,
                    showFooter: false,
                    onReady: () => {
                        const container = document.querySelector('.modal-content');
                        renderPinCreation(container, (newPin) => {
                            saveData(appInstance.state.data, newPin);
                            appInstance.state.pin = newPin; // Atualiza o PIN da sessão atual
                            closeModal();
                            openAlert({ title: "Sucesso!", message: "O seu PIN foi alterado com sucesso." });
                        });
                    }
                });
            } else {
                openAlert({ title: "Erro", message: "PIN atual incorreto. Tente novamente." });
            }
        }
    });
}

