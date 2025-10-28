/**
 * ui-helpers.js
 * Funções utilitárias para renderização de componentes de UI comuns.
 */
import { formatCurrency, formatDate } from './formatters.js'; // Importa formatters se necessário para templates padrão

/**
 * Cria o HTML para os botões de ação padrão (Editar, Excluir).
 * @param {string} itemId - O ID do item ao qual as ações se referem.
 * @param {string} editBtnClass - Classe CSS para o botão de editar (identifica o listener).
 * @param {string} deleteBtnClass - Classe CSS para o botão de excluir (identifica o listener).
 * @param {Array<object>} [additionalButtons=[]] - Array de objetos para botões adicionais [{ class: 'btn-class', label: 'Texto', icon: '<svg>...</svg>', dataAttributes: {'data-id': itemId, ...} }].
 * @returns {string} HTML dos botões de ação.
 */
export function createItemActionsHTML(itemId, editBtnClass, deleteBtnClass, additionalButtons = []) {
    const buttons = additionalButtons.map(btn => {
        const dataAttrs = Object.entries(btn.dataAttributes || {'data-id': itemId})
                               .map(([key, value]) => `${key}="${value}"`)
                               .join(' ');
        return `
            <button class="${btn.class} p-2 rounded-md hover:bg-gray-700" ${dataAttrs} aria-label="${btn.label}">
                ${btn.icon || btn.label}
            </button>
        `;
    }).join('');

    return `
        <div class="flex flex-col sm:flex-row items-center gap-1 action-buttons">
            ${buttons}
            <button class="${editBtnClass} p-2 rounded-md hover:bg-gray-700" data-id="${itemId}" aria-label="Editar">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 text-gray-400"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            </button>
            <button class="${deleteBtnClass} p-2 rounded-md hover:bg-gray-700" data-id="${itemId}" aria-label="Excluir">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 text-gray-400"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
        </div>
    `;
}

/**
 * Renderiza uma lista de itens num container ou exibe uma mensagem de estado vazio.
 * @param {string} containerId - ID do elemento container da lista.
 * @param {Array<object>} items - Array de objetos a serem listados.
 * @param {function} itemTemplate - Função que recebe um item e retorna seu HTML.
 * @param {string} emptyStateHTML - HTML a ser exibido se a lista estiver vazia.
 * @param {function | null} [sortFunction=null] - Função opcional para ordenar os items antes de renderizar.
 */
export function renderList(containerId, items = [], itemTemplate, emptyStateHTML, sortFunction = null) {
    const container = document.getElementById(containerId);
    if (!container) {
        console.error(`Container com ID "${containerId}" não encontrado.`);
        return;
    }

    const itemsToRender = sortFunction ? [...items].sort(sortFunction) : items;

    if (itemsToRender.length === 0) {
        container.innerHTML = emptyStateHTML;
    } else {
        container.innerHTML = `<div class="space-y-3">${itemsToRender.map(itemTemplate).join('')}</div>`;
    }
}

/**
 * Adiciona feedback visual a um botão durante uma operação assíncrona.
 * @param {string|HTMLButtonElement} buttonSelectorOrElement - Seletor CSS ou o próprio elemento do botão.
 * @param {boolean} isLoading - True para mostrar o estado de loading, false para restaurar.
 * @param {string} [loadingText='Salvando...'] - Texto a ser exibido durante o loading.
 */
export function setButtonLoadingState(buttonSelectorOrElement, isLoading, loadingText = 'Salvando...') {
    const button = typeof buttonSelectorOrElement === 'string'
        ? document.querySelector(buttonSelectorOrElement)
        : buttonSelectorOrElement;

    if (!button) return;

    if (isLoading) {
        button.disabled = true;
        button.dataset.originalText = button.innerHTML; // Salva o conteúdo original
        button.innerHTML = `
            <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            ${loadingText}
        `;
    } else {
        button.disabled = false;
        if (button.dataset.originalText) {
            button.innerHTML = button.dataset.originalText; // Restaura o conteúdo original
            delete button.dataset.originalText;
        }
    }
}
