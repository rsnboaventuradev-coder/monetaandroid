/**
 * auth.js
 * Módulo para gerenciar a autenticação do usuário via PIN.
 */
import { saveData } from './storage.js';
import { renderNumpad } from '../utils/numpad.js';
import { openAlert } from '../utils/modal.js';
import { INVALID_PINS } from '../utils/constants.js';

/**
 * Renderiza a tela de login com PIN.
 * @param {object} appInstance - A instância principal do MonetaApp.
 */
export function renderPinLoginView(appInstance) {
    const { mainContent } = appInstance.ui;
    mainContent.innerHTML = `
        <div class="w-full max-w-sm mx-auto p-4 md:p-6 text-center h-full flex flex-col justify-center animate-fade-in">
            <img src="./logo.webp" alt="Logo Moneta" class="h-20 w-20 mx-auto mb-6">
            <h1 class="text-3xl font-bold text-white mb-2">Bem-vindo de volta!</h1>
            <p class="text-gray-400 mb-6">Digite seu PIN de 4 dígitos para continuar.</p>
            <div id="pin-container" class="flex justify-center gap-3 mb-4">
                ${Array(4).fill('<div class="pin-box"></div>').join('')}
            </div>
            <p id="pin-error" class="text-red-500 h-5 mb-4"></p>
            <div id="numpad-container" class="w-full max-w-[280px] mx-auto"></div>
        </div>
    `;
    initPinValidation(appInstance);
}

function initPinValidation(appInstance) {
    let currentPin = '';
    const pinBoxes = document.querySelectorAll('.pin-box');
    const pinError = document.getElementById('pin-error');
    const numpadContainer = document.getElementById('numpad-container');

    const updatePinDisplay = () => {
        pinBoxes.forEach((box, index) => {
            box.textContent = currentPin[index] ? '●' : '';
            box.classList.toggle('border-brand-gold', !!currentPin[index]);
        });
    };

    const validatePin = (pin) => {
        if (appInstance.loadUserData(pin)) {
            appInstance.switchView('app');
        } else {
            pinError.textContent = 'PIN incorreto. Tente novamente.';
            document.getElementById('pin-container').classList.add('animate-shake');
            currentPin = '';
            setTimeout(() => {
                updatePinDisplay();
                document.getElementById('pin-container').classList.remove('animate-shake');
            }, 500);
        }
    };

    renderNumpad(numpadContainer, {
        onKeyPress: (key) => {
            if (currentPin.length < 4) {
                pinError.textContent = '';
                currentPin += key;
                updatePinDisplay();
                if (currentPin.length === 4) {
                    setTimeout(() => validatePin(currentPin), 200);
                }
            }
        },
        onBackspace: () => {
            if (currentPin.length > 0) {
                pinError.textContent = '';
                currentPin = currentPin.slice(0, -1);
                updatePinDisplay();
            }
        }
    });
    updatePinDisplay();
}


/**
 * Renderiza a UI para criação de um novo PIN.
 * @param {HTMLElement} container - O elemento onde a UI será renderizada.
 * @param {function} onPinCreated - Callback chamado com o novo PIN válido.
 */
export function renderPinCreation(container, onPinCreated) {
     let currentPin = '';
    const pinBoxes = container.querySelectorAll('.pin-box');
    const pinError = container.querySelector('.pin-error');
    const numpadContainer = container.querySelector('.numpad-container');

    const updatePinDisplay = () => {
        pinBoxes.forEach((box, index) => {
            box.textContent = currentPin[index] ? '●' : '';
             box.classList.toggle('border-brand-gold', !!currentPin[index]);
        });
    };
    
    const validateAndFinalize = () => {
        if (INVALID_PINS.includes(currentPin)) {
            pinError.textContent = 'PIN muito fraco. Tente outra combinação.';
            container.querySelector('.pin-container').classList.add('animate-shake');
            currentPin = '';
            setTimeout(() => {
                updatePinDisplay();
                container.querySelector('.pin-container').classList.remove('animate-shake');
            }, 500);
            return;
        }
        onPinCreated(currentPin);
    };

    renderNumpad(numpadContainer, {
        onKeyPress: (key) => {
            if (currentPin.length < 4) {
                pinError.textContent = '';
                currentPin += key;
                updatePinDisplay();
                if (currentPin.length === 4) {
                   setTimeout(validateAndFinalize, 200);
                }
            }
        },
        onBackspace: () => {
            if (currentPin.length > 0) {
                pinError.textContent = '';
                currentPin = currentPin.slice(0, -1);
                updatePinDisplay();
            }
        }
    });
    updatePinDisplay();
}

