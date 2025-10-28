/**
 * numpad.js
 * Módulo reutilizável para renderizar um teclado numérico na tela.
 */

/**
 * Renderiza um teclado numérico dentro de um container e anexa os listeners.
 * @param {HTMLElement} container - O elemento do DOM onde o teclado será inserido.
 * @param {object} callbacks - Objeto com as funções de callback { onKeyPress, onBackspace }.
 */
export function renderNumpad(container, callbacks) {
    const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'backspace'];

    const numpadHTML = `
        <div class="grid grid-cols-3 gap-4">
            ${keys.map(key => {
                if (key === 'backspace') {
                    return `
                        <button class="numpad-button" data-key="${key}">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"></path><line x1="18" y1="9" x2="12" y2="15"></line><line x1="12" y1="9" x2="18" y2="15"></line></svg>
                        </button>
                    `;
                }
                if (key === '') return '<div></div>'; // Espaço em branco
                return `<button class="numpad-button" data-key="${key}">${key}</button>`;
            }).join('')}
        </div>
    `;

    container.innerHTML = numpadHTML;

    container.addEventListener('click', (e) => {
        const button = e.target.closest('.numpad-button');
        if (!button) return;

        const key = button.dataset.key;
        if (key === 'backspace') {
            callbacks.onBackspace();
        } else if (key !== '') {
            callbacks.onKeyPress(key);
        }
    });
}
