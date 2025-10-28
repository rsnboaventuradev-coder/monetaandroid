/**
 * modal.js
 * Utilitário para criar e gerenciar modais de forma centralizada, robusta e segura.
 * Tudo funciona offline, sem dependências externas.
 */

let currentModal = null;

/**
 * Exibe um modal genérico.
 * @param {object} options - Opções para o modal.
 * @param {string} options.title - Título do modal (obrigatório).
 * @param {string} options.content - Conteúdo HTML do modal (obrigatório).
 * @param {string|null} [options.footer=null] - HTML customizado para o rodapé.
 * @param {boolean} [options.showFooter=true] - Se deve mostrar o rodapé.
 * @param {string} [options.modalClass=''] - Classe CSS adicional para o modal-content para customizar o tamanho.
 * @param {function|null} [options.onReady=null] - Callback executado quando o modal está pronto no DOM.
 */
export function openModal(options) {
    // Validação básica
    if (!options || !options.title || typeof options.title !== 'string') {
        console.error('ERRO: "title" é obrigatório e deve ser uma string.');
        return;
    }

    if (!options.content || typeof options.content !== 'string') {
        console.error('ERRO: "content" é obrigatório e deve ser uma string válida.');
        return;
    }

    // Fecha o modal atual se existir
    if (currentModal) closeModal();

    const modalContainer = document.getElementById('modal-container');
    if (!modalContainer) {
        console.error('ERRO: O container do modal ("modal-container") não foi encontrado no DOM.');
        return;
    }

    // Cria o contêiner do modal
    currentModal = document.createElement('div');
    currentModal.className = 'modal-overlay';

    const modalContentDiv = document.createElement('div');
    // Adiciona a classe padrão e a classe customizada, se existir
    modalContentDiv.className = `modal-content ${options.modalClass || ''}`;
    modalContentDiv.setAttribute('role', 'dialog');
    modalContentDiv.setAttribute('aria-modal', 'true');
    modalContentDiv.setAttribute('aria-labelledby', 'modal-title');

    // Cabeçalho
    const header = document.createElement('header');
    header.className = 'modal-header';

    const h2 = document.createElement('h2');
    h2.id = 'modal-title';
    h2.className = 'text-lg font-semibold text-white';
    h2.textContent = options.title;

    const closeButton = document.createElement('button');
    closeButton.className = 'modal-close-btn';
    closeButton.setAttribute('aria-label', 'Fechar modal');
    closeButton.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-6 w-6"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;

    header.appendChild(h2);
    header.appendChild(closeButton);

    // Corpo
    const body = document.createElement('div');
    body.className = 'modal-body';

    // Garante que o conteúdo seja tratado como string segura
    if (options.content.trim() === '') {
        body.innerHTML = '<p class="text-gray-400">Conteúdo vazio.</p>';
    } else {
        body.innerHTML = options.content; // Seguro por ser controlado pelo código
    }

    // Montagem do conteúdo principal
    modalContentDiv.appendChild(header);
    modalContentDiv.appendChild(body);

    // Rodapé
    if (options.showFooter !== false) {
        const footerEl = document.createElement('footer');
        footerEl.className = 'modal-footer';

        if (typeof options.footer === 'string' && options.footer.trim() !== '') {
            footerEl.innerHTML = options.footer;
        }

        modalContentDiv.appendChild(footerEl);
    }

    // Montagem final
    currentModal.appendChild(modalContentDiv);
    modalContainer.appendChild(currentModal);

    // Eventos
    modalContentDiv.addEventListener('click', (e) => e.stopPropagation());
    currentModal.addEventListener('click', closeModal);
    closeButton.addEventListener('click', closeModal);

    // Executa callback se fornecido
    if (typeof options.onReady === 'function') {
        setTimeout(options.onReady, 0); // Assegura execução após renderização
    }
}

/**
 * Fecha o modal atualmente aberto.
 */
export function closeModal() {
    if (currentModal) {
        currentModal.remove();
        currentModal = null;
    }
}

/**
 * SUGESTÃO: Abre um modal de alerta simples para substituir o alert() nativo.
 * @param {object} options - Opções para o alerta.
 * @param {string} options.title - Título do alerta.
 * @param {string} options.message - Mensagem a ser exibida.
 */
export function openAlert({ title = "Aviso", message }) {
    openModal({
        title,
        content: `<p class="text-gray-300 text-center">${message}</p>`,
        footer: `<button id="modal-ok-btn" class="btn-primary">OK</button>`,
        onReady: () => {
            document.getElementById('modal-ok-btn').addEventListener('click', closeModal);
        }
    });
}


/**
 * Exibe um modal de confirmação (Sim/Não).
 * @param {object} options - Opções para a confirmação.
 * @param {string} options.title - Título do modal.
 * @param {string} options.message - Mensagem de confirmação.
 * @param {function} options.onConfirm - Função chamada ao confirmar.
 * @param {string} [options.confirmText='Confirmar'] - Texto do botão de confirmação.
 * @param {string} [options.cancelText='Cancelar'] - Texto do botão de cancelar.
 */
export function openConfirmation(options) {
    if (!options || !options.title || !options.message || typeof options.onConfirm !== 'function') {
        console.error('ERRO: "title", "message" e "onConfirm" são obrigatórios.');
        return;
    }

    const confirmText = options.confirmText || 'Confirmar';
    const cancelText = options.cancelText || 'Cancelar';

    openModal({
        title: options.title,
        content: `<p class="text-gray-300 text-center">${options.message}</p>`,
        footer: `
            <button id="modal-cancel" class="btn-secondary">${cancelText}</button>
            <button id="modal-confirm" class="btn-primary">${confirmText}</button>
        `,
        onReady: () => {
            const confirmBtn = document.getElementById('modal-confirm');
            const cancelBtn = document.getElementById('modal-cancel');

            confirmBtn.addEventListener('click', () => {
                options.onConfirm();
                closeModal();
            });

            cancelBtn.addEventListener('click', closeModal);
        }
    });
}

/**
 * Exibe um modal com campo de input.
 * @param {object} options - Opções para o prompt.
 * @param {string} options.title - Título do modal.
 * @param {string} options.message - Rótulo do campo.
 * @param {string} [options.defaultValue=''] - Valor padrão do input.
 * @param {function} options.onConfirm - Função chamada ao salvar, recebendo o valor digitado.
 */
export function openPrompt(options) {
    if (!options || !options.title || !options.message || typeof options.onConfirm !== 'function') {
        console.error('ERRO: "title", "message" e "onConfirm" são obrigatórios.');
        return;
    }

    const defaultValue = options.defaultValue || '';

    openModal({
        title: options.title,
        content: `
            <label for="prompt-input" class="label-form block text-sm text-gray-300 mb-1">${options.message}</label>
            <input type="text" id="prompt-input" class="input-form w-full mt-2" value="${defaultValue}" autofocus>
        `,
        footer: `
            <button id="modal-cancel" class="btn-secondary">Cancelar</button>
            <button id="modal-confirm" class="btn-primary">Salvar</button>
        `,
        onReady: () => {
            const input = document.getElementById('prompt-input');
            const confirmBtn = document.getElementById('modal-confirm');
            const cancelBtn = document.getElementById('modal-cancel');

            confirmBtn.addEventListener('click', () => {
                options.onConfirm(input.value.trim() || '');
                closeModal();
            });

            cancelBtn.addEventListener('click', closeModal);

            // Permite pressionar Enter para confirmar
            input.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    confirmBtn.click();
                }
            });
        }
    });
}
