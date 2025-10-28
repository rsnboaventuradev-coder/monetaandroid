/**
 * Moneta - app.js
 * * Este é o ponto de entrada principal da aplicação.
 * Responsabilidades:
 * - Gerenciar o estado geral do aplicativo (view atual, dados do usuário).
 * - Orquestrar a renderização das telas principais (onboarding, login, app).
 * - Delegar lógica de negócio para os módulos importados.
 */

import { hasSavedData, loadData, saveData } from './core/storage.js';
import { renderOnboardingStep } from './modules/onboarding.js'; 
import { renderPinLoginView } from './core/auth.js';
import { renderSidebar, updateActiveSidebarItem } from './modules/sidebar.js';
import { renderDashboard } from './modules/dashboard.js';
import { renderReceitas } from './modules/receitas.js';
import { renderDespesas } from './modules/despesas.js';
import { renderProLabore } from './modules/prolabore.js';
import { renderParcerias } from './modules/parcerias.js';
import { renderContas } from './modules/contas/contas.js';
import { renderRelatorios } from './modules/relatorios.js';
import { renderConfiguracoes } from './modules/configuracoes.js';
import { renderDividas } from './modules/dividas.js';
import { renderMetas } from './modules/metas.js';
import { renderAnexos } from './modules/anexos.js';

// Objeto principal que controla toda a aplicação
const MonetaApp = {
    // Estado volátil da aplicação
    state: {
        pin: null, // PIN usado na sessão atual
        data: null, // Dados do usuário descriptografados
        currentView: null, // 'onboarding', 'pinLogin', 'app'
        currentPage: null, // View atual dentro do app (ex: 'dashboard')
        onboardingData: {}, // Coleta de dados durante o onboarding
    },

    // Elementos da UI cacheados para performance
    ui: {},

    /**
     * Ponto de entrada da aplicação.
     */
    init() {
        console.log("Iniciando Moneta App...");
        this.cacheSelectors();
        this.checkInitialState();
    },

    /**
     * Mapeia os elementos principais do DOM.
     */
    cacheSelectors() {
        this.ui = {
            mainContent: document.getElementById('main-content'),
            sidebar: document.getElementById('app-sidebar'),
            modalContainer: document.getElementById('modal-container'),
            appContainer: document.getElementById('app-container'),
        };
    },
    
    /**
     * Verifica se o usuário já tem dados salvos para decidir qual tela mostrar.
     */
    checkInitialState() {
        if (hasSavedData()) {
            this.switchView('pinLogin');
        } else {
            this.switchView('onboarding');
        }
    },

    /**
     * Gerencia a transição entre as telas principais.
     * @param {string} viewName - O nome da view para exibir.
     */
    switchView(viewName) {
        this.state.currentView = viewName;
        this.ui.mainContent.innerHTML = ''; 
        this.removeMobileHeader();

        // Limpeza de estado da sidebar para evitar bugs entre transições de view
        this.ui.sidebar.classList.remove('open');
        document.body.classList.remove('sidebar-open-noscroll');
        const overlay = document.getElementById('sidebar-overlay');
        if (overlay) overlay.remove();

        switch (viewName) {
            case 'onboarding':
                this.ui.sidebar.style.display = 'none'; // Esconde completamente no onboarding
                renderOnboardingStep(1, this);
                break;
            case 'pinLogin':
                this.ui.sidebar.style.display = 'none'; // Esconde completamente no login
                renderPinLoginView(this);
                break;
            case 'app':
                this.ui.sidebar.style.display = ''; // Garante que a sidebar seja visível para o CSS controlar
                this.addMobileHeader();
                this.setupMobileMenu();
                this.refreshSidebar();
                this.navigateTo('dashboard');
                break;
        }
    },

    addMobileHeader() {
        // Previne a adição de múltiplos headers
        if (document.getElementById('mobile-header')) return;

        const header = document.createElement('header');
        header.id = 'mobile-header';
        header.className = 'md:hidden bg-brand-darker p-4 flex items-center gap-4';
        header.innerHTML = `
            <button id="menu-toggle" class="text-white">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-6 w-6"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
            </button>
            <h1 id="header-title" class="text-lg font-semibold text-white"></h1>
        `;
        this.ui.appContainer.prepend(header);
        this.ui.headerTitle = document.getElementById('header-title');
    },

    removeMobileHeader() {
        const header = document.getElementById('mobile-header');
        if (header) {
            header.remove();
        }
    },

    setupMobileMenu() {
        const menuToggle = document.getElementById('menu-toggle');
        const sidebar = this.ui.sidebar;
        
        const openMenu = () => {
            sidebar.classList.add('open');
            document.body.classList.add('sidebar-open-noscroll');
            const overlay = document.createElement('div');
            overlay.id = 'sidebar-overlay';
            overlay.className = 'sidebar-overlay';
            this.ui.appContainer.appendChild(overlay);
            // Força o reflow para garantir que a transição de opacidade funcione
            setTimeout(() => overlay.classList.add('visible'), 10);
            overlay.addEventListener('click', closeMenu);
        };
    
        const closeMenu = () => {
            sidebar.classList.remove('open');
            document.body.classList.remove('sidebar-open-noscroll');
            const overlay = document.getElementById('sidebar-overlay');
            if (overlay) {
                overlay.classList.remove('visible');
                // Remove o elemento do DOM após a animação de fade-out
                setTimeout(() => overlay.remove(), 300);
            }
        };
    
        if (menuToggle) {
            // Remove listener antigo para evitar múltiplos handlers
            menuToggle.replaceWith(menuToggle.cloneNode(true));
            document.getElementById('menu-toggle').addEventListener('click', (e) => {
                e.stopPropagation();
                if (sidebar.classList.contains('open')) {
                    closeMenu();
                } else {
                    openMenu();
                }
            });
        }
        
        // Fechar o menu ao clicar em um item da navegação
        sidebar.addEventListener('click', (e) => {
            if (e.target.closest('.nav-item')) {
                closeMenu();
            }
        });
    },

    /**
     * Navega para uma view específica dentro da tela principal do app.
     * @param {string} viewName - O nome da view a ser exibida (ex: 'dashboard').
     */
    navigateTo(viewName) {
        console.log(`Navegando para: ${viewName}`);
        this.state.currentPage = viewName;
        updateActiveSidebarItem(viewName);

        // Atualiza o título no header mobile
        if (this.ui.headerTitle) {
            const navItem = document.getElementById(`nav-${viewName}`);
            this.ui.headerTitle.textContent = navItem ? navItem.querySelector('span').textContent : 'Dashboard';
        }


        switch (viewName) {
            case 'dashboard':
                renderDashboard(this, this.ui.mainContent);
                break;
            case 'receitas':
                renderReceitas(this);
                break;
            case 'despesas':
                renderDespesas(this);
                break;
            case 'prolabore':
                renderProLabore(this);
                break;
            case 'parcerias':
                renderParcerias(this);
                break;
            case 'contas':
                renderContas(this);
                break;
            case 'relatorios':
                renderRelatorios(this);
                break;
            case 'configuracoes':
                renderConfiguracoes(this);
                break;
            case 'dividas':
                renderDividas(this);
                break;
            case 'metas':
                renderMetas(this);
                break;
            case 'anexos':
                renderAnexos(this);
                break;
            case 'bloquear':
                this.switchView('pinLogin');
                break;
            default:
                this.ui.mainContent.innerHTML = `<div class="p-8 text-white">Em construção: ${viewName}</div>`;
        }
    },

    /**
     * Carrega os dados do usuário usando o PIN.
     */
    loadUserData(pin) {
        this.state.pin = pin;
        this.state.data = loadData(pin);

        if (this.state.data) {
            const defaults = {
                receitas: [], despesas: [], recorrentes: [], contas: [], parceiros: [],
                trabalhos: [], analisesRV: [], dividas: [], metas: [], proLaboreAportes: [],
                userCategories: { receitas: [], despesas: [] },
                settings: {
                    mesesReserva: 6, savingsGoal: 0, proLaboreValue: 3500, proLaboreDay: 10,
                    lastRebalanceDate: new Date().toISOString(),
                    visibleTabs: {
                        prolabore: true, parcerias: true, contas: true, relatorios: true,
                        dividas: true, metas: true, anexos: true,
                    }
                }
            };
            this.state.data = { ...defaults, ...this.state.data };
            this.state.data.userCategories = { ...defaults.userCategories, ...this.state.data.userCategories };
            this.state.data.settings = { ...defaults.settings, ...this.state.data.settings };
            this.state.data.settings.visibleTabs = { ...defaults.settings.visibleTabs, ...this.state.data.settings.visibleTabs };
            
            return true;
        }
        return false;
    },


    /**
     * Salva os dados do usuário.
     */
    saveData() {
        if (this.state.data && this.state.pin) {
            saveData(this.state.data, this.state.pin);
            console.log("Dados salvos com sucesso.");
        } else {
            console.error("Não foi possível salvar os dados: dados ou PIN não definidos.");
        }
    },

    /**
     * Força a re-renderização da sidebar com dados atualizados.
     */
    refreshSidebar() {
        if (this.state.currentView === 'app') {
            renderSidebar(this);
            updateActiveSidebarItem(this.state.currentPage);
        }
    }
};

// Inicia a aplicação quando o DOM estiver pronto
window.addEventListener('DOMContentLoaded', () => MonetaApp.init());

