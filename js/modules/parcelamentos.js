/**
 * parcelamentos.js
 * Módulo para gerenciar compras e vendas parceladas.
 */
import { formatCurrency, formatDate } from '../utils/formatters.js';
import { openModal, closeModal } from '../utils/modal.js';

let appInstance;

// Função principal para renderizar a visão de parcelamentos
export function renderParcelamentos(instance) {
    appInstance = instance;
    const { mainContent } = instance.ui;

    mainContent.innerHTML = `
        <div class="p-4 sm:p-6 lg:p-8 h-full flex flex-col">
            <header class="mb-8">
                <h1 class="text-3xl font-bold text-white">📅 Gestão de Parcelamentos</h1>
                <p class="text-gray-400">Visualize todas as suas parcelas futuras de despesas.</p>
            </header>

            <div id="parcelamentos-list-container" class="flex-1 overflow-y-auto space-y-4">
                <!-- Conteúdo será carregado aqui -->
                 <div class="text-center py-16 px-6 bg-gray-800/50 rounded-lg">
                    <p class="text-gray-400">Carregando parcelamentos...</p>
                 </div>
            </div>
        </div>
    `;

    renderParcelamentosList();
    // Não há botão "Nova Parcela" aqui, elas são criadas via Despesas
}

// Renderiza a lista de parcelas futuras
function renderParcelamentosList() {
    const container = document.getElementById('parcelamentos-list-container');
    if (!container) return;

    const { despesas = [] } = appInstance.state.data;
    const hoje = new Date().toISOString().split('T')[0]; // Data de hoje em YYYY-MM-DD

    // Filtra despesas que SÃO parcelamentos E que a data da parcela é HOJE ou FUTURA
    const parcelasFuturas = despesas
        .filter(d => d.parcelamentoId && d.data >= hoje)
        .sort((a, b) => new Date(a.data) - new Date(b.data)); // Ordena por data da parcela

    if (parcelasFuturas.length === 0) {
        container.innerHTML = `<div class="text-center py-16 px-6 bg-gray-800/50 rounded-lg">
            <h3 class="text-xl font-semibold text-white mb-2">Nenhuma parcela futura encontrada.</h3>
            <p class="text-gray-400">Ao registrar uma despesa, escolha a opção "Parcelada" para que as parcelas apareçam aqui.</p>
        </div>`;
        return;
    }

    // Agrupa as parcelas por ID de parcelamento para visualização
    const parcelamentosAgrupados = parcelasFuturas.reduce((acc, parcela) => {
        if (!acc[parcela.parcelamentoId]) {
            // Encontra a primeira parcela (ou qualquer uma) para pegar a descrição base
            const primeiraParcela = despesas.find(d => d.parcelamentoId === parcela.parcelamentoId);
            const nomeBase = primeiraParcela ? primeiraParcela.descricao.replace(/\s*\(\d+\/\d+\)$/, '') : 'Parcelamento';
            acc[parcela.parcelamentoId] = {
                nome: nomeBase,
                parcelas: []
            };
        }
        acc[parcela.parcelamentoId].parcelas.push(parcela);
        return acc;
    }, {});

    container.innerHTML = Object.entries(parcelamentosAgrupados).map(([id, grupo]) => `
        <div class="bg-gray-800/60 p-4 rounded-lg">
            <h3 class="font-semibold text-white mb-3 border-b border-gray-700 pb-2">${grupo.nome}</h3>
            <ul class="space-y-2">
                ${grupo.parcelas.map(parcela => `
                    <li class="flex justify-between items-center text-sm">
                        <span>${parcela.descricao.match(/\(\d+\/\d+\)/)?.[0] || 'Parcela'} - Vence em: ${formatDate(parcela.data)}</span>
                        <span class="font-medium text-red-400">${formatCurrency(parcela.valor)}</span>
                    </li>
                `).join('')}
            </ul>
        </div>
    `).join('');

    // Adicionar listeners se houver ações futuras (ex: marcar como paga manualmente, editar grupo, etc.)
    // addParcelamentosActionListeners();
}

/*
// Exemplo de como listeners poderiam ser adicionados no futuro
function addParcelamentosActionListeners() {
    document.querySelectorAll('.marcar-pago-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            // Lógica para marcar parcela como paga
        });
    });
}
*/
