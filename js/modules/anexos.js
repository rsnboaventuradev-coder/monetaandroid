/**
 * anexos.js
 * Módulo para gerenciar anexos de transações.
 */
import { formatCurrency, formatDate } from '../utils/formatters.js';

export function renderAnexos(instance) {
    const { mainContent } = instance.ui;
    const { despesas = [] } = instance.state.data;

    // Filtra apenas despesas que tenham a propriedade 'anexo'
    const despesasComAnexo = despesas.filter(d => d.anexo);

    mainContent.innerHTML = `
        <div class="p-4 sm:p-6 lg:p-8 h-full flex flex-col">
            <header class="mb-8">
                <h1 class="text-3xl font-bold text-white">📎 Gestão de Anexos</h1>
                <p class="text-gray-400">Visualize todas as suas transações com comprovativos anexados.</p>
            </header>

            <div id="anexos-list-container" class="flex-1 overflow-y-auto">
                ${despesasComAnexo.length === 0 
                    ? `<div class="text-center py-16 px-6 bg-gray-800/50 rounded-lg">
                           <h3 class="text-xl font-semibold text-white mb-2">Nenhum anexo encontrado.</h3>
                           <p class="text-gray-400">Ao registar uma despesa, utilize o campo "Anexar Comprovante" para que ela apareça aqui.</p>
                       </div>`
                    : createAnexosList(despesasComAnexo)
                }
            </div>
        </div>
    `;
}

function createAnexosList(despesas) {
    const listItems = despesas.map(d => `
        <div class="bg-gray-800/60 p-4 rounded-lg flex items-center justify-between hover:bg-gray-800 transition-colors">
            <div class="flex items-center gap-4">
                 <div class="p-3 rounded-full bg-gray-700/50">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-6 w-6 text-brand-gold"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
                </div>
                <div>
                    <p class="font-semibold text-white">${d.descricao}</p>
                    <p class="text-sm text-gray-400">Valor: ${formatCurrency(d.valor)} em ${formatDate(d.data)}</p>
                </div>
            </div>
            <div class="text-right">
                <p class="text-sm font-medium text-white">${d.anexo.name || 'Ficheiro Anexado'}</p>
                <p class="text-xs text-gray-500">${((d.anexo.size || 0) / 1024).toFixed(1)} KB</p>
            </div>
        </div>
    `).join('');

    return `<div class="space-y-3">${listItems}</div>`;
}