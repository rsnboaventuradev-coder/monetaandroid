/**
 * storage.js
 * Módulo para gerenciar o armazenamento local e a criptografia dos dados.
 */
import { STORAGE_KEY } from '../utils/constants.js';

/**
 * Salva os dados do usuário no localStorage, criptografando-os com o PIN.
 * @param {object} data - O objeto de dados do usuário.
 * @param {string} pin - O PIN de 4 dígitos.
 */
export function saveData(data, pin) {
    try {
        const encryptedData = CryptoJS.AES.encrypt(JSON.stringify(data), pin).toString();
        localStorage.setItem(STORAGE_KEY, encryptedData);
    } catch (e) {
        console.error("Erro ao salvar dados:", e);
    }
}

/**
 * Carrega os dados do usuário do localStorage, descriptografando-os com o PIN.
 * @param {string} pin - O PIN de 4 dígitos.
 * @returns {object|null} O objeto de dados do usuário ou null se houver erro.
 */
export function loadData(pin) {
    try {
        const encryptedData = localStorage.getItem(STORAGE_KEY);
        if (!encryptedData) return null;
        const bytes = CryptoJS.AES.decrypt(encryptedData, pin);
        const originalText = bytes.toString(CryptoJS.enc.Utf8);
        if (!originalText) {
             console.error("PIN incorreto ou dados corrompidos.");
            return null;
        }
        return JSON.parse(originalText);
    } catch (e) {
        console.error("Erro ao carregar dados. O PIN pode estar incorreto.", e);
        return null;
    }
}

/**
 * Verifica se existem dados salvos no localStorage.
 * @returns {boolean}
 */
export function hasSavedData() {
    return localStorage.getItem(STORAGE_KEY) !== null;
}
