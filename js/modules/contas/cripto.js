/**
 * cripto.js (Aba de Criptoativos)
 * Módulo para gestão consciente e controlada de criptoativos.
 * REVISADO: Adicionada funcionalidade de editar e apagar ativos.
 */
import { formatCurrency, formatDate, parseCurrency } from '../../utils/formatters.js';
import { openModal, closeModal, openConfirmation } from '../../utils/modal.js';
import { isReservaCompleta } from './utils-contas.js';

let appInstance;
const ALOCACAO_MAX_RECOMENDADA = 5; // 5% do património total

export function renderCriptoTab(instance, container) {
    appInstance = instance;

    if (!isReservaCompleta(appInstance)) {
        container.innerHTML = `
            <div class="locked-feature">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-12 w-12 mx-auto text-brand-gold mb-4"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                <h3 class="text-xl font-semibold text-white">Segurança Primeiro</h3>
                <p class="text-gray-400 mt-2">Conclua a sua Reserva de Emergência e tenha experiência com Renda Fixa antes de explorar mercados de alto risco.</p>
                <button class="btn-primary mt-4" id="go-to-reserva-cripto">Ir para Renda Fixa</button>
            </div>
        `;
        document.getElementById('go-to-reserva-cripto').addEventListener('click', () => {
             document.querySelector('.tab-item[data-tab="renda-fixa"]').click();
        });
        return;
    }

    const { data } = appInstance.state;
    const ativosCripto = (data.contas || []).filter(inv => inv.classeAtivo === 'Criptoativos');
    const valorTotalCripto = ativosCripto.reduce((sum, a) => sum + (a.valorAtual || a.custoTotal), 0);
    const patrimonioTotal = (data.contas || []).filter(c => c.classeAtivo).reduce((sum, inv) => sum + (inv.valorAtual || inv.custoTotal || inv.valor), 0);
    const alocacaoAtual = patrimonioTotal > 0 ? (valorTotalCripto / patrimonioTotal) * 100 : 0;

    container.innerHTML = `
        <div class="info-card-red mb-6">
            <h3 class="card-header text-brand-red">🔴 Atenção: Mercado de Alto Risco</h3>
            <p class="card-subtitle">Criptoativos são extremamente voláteis. Invista apenas uma pequena parte do seu património que pode arriscar perder. A estratégia aqui é de longo prazo e especulação, não de segurança.</p>
        </div>

        <div class="flex justify-between items-center mb-6">
            <div>
                <h3 class="text-lg font-semibold text-white">Sua Alocação em Cripto: <span class="${alocacaoAtual > ALOCACAO_MAX_RECOMENDADA ? 'text-brand-red' : 'text-brand-gold'}">${alocacaoAtual.toFixed(2)}%</span></h3>
                <p class="text-xs text-gray-500">Recomendado: até ${ALOCACAO_MAX_RECOMENDADA}% do seu património total.</p>
            </div>
            <button id="add-cripto-btn" class="btn-primary">➕ Adicionar Cripto</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="cripto-list-container">
            ${ativosCripto.length > 0 ? ativosCripto.map(renderAtivoCriptoCard).join('') : '<p class="text-center text-gray-500 py-8 md:col-span-3">Nenhum criptoativo registado.</p>'}
        </div>
    `;

    addCriptoActionListeners(alocacaoAtual);
}

function renderAtivoCriptoCard(ativo) {
    const rentabilidade = ativo.custoTotal > 0 ? (((ativo.valorAtual || ativo.custoTotal) - ativo.custoTotal) / ativo.custoTotal) * 100 : 0;
    const lucro = (ativo.valorAtual || ativo.custoTotal) - ativo.custoTotal;
    const precoMedio = ativo.quantidade > 0 ? ativo.custoTotal / ativo.quantidade : 0;

    return `
        <div class="metric-card flex flex-col">
            <div class="flex justify-between items-start mb-2">
                <div>
                    <h4 class="font-bold text-lg text-white">${ativo.nome} (${ativo.ticker})</h4>
                    <span class="text-xs text-gray-500">Alta Volatilidade</span>
                </div>
                <!-- Botões de Ação -->
                <div class="flex items-center gap-1">
                     <button class="edit-cripto-btn p-2 rounded-md hover:bg-gray-700" data-id="${ativo.id}">
                       <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 text-gray-400"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                    </button>
                    <button class="delete-cripto-btn p-2 rounded-md hover:bg-gray-700" data-id="${ativo.id}">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4 text-gray-400"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </div>
            </div>
            <div class="flex-1">
                <span class="card-value">${formatCurrency(ativo.valorAtual || ativo.custoTotal)}</span>
                <span class="card-subtitle ${lucro >= 0 ? 'text-brand-green' : 'text-brand-red'} font-semibold">${rentabilidade.toFixed(2)}% (${formatCurrency(lucro)})</span>
            </div>
            <div class="text-xs text-gray-400 mt-4 pt-2 border-t border-gray-700 space-y-1">
                <p><strong>Quantidade:</strong> ${ativo.quantidade} ${ativo.ticker}</p>
                <p><strong>Preço Médio:</strong> ${formatCurrency(precoMedio)}</p>
            </div>
        </div>
    `;
}

function addCriptoActionListeners(alocacaoAtual) {
    document.getElementById('add-cripto-btn').addEventListener('click', () => {
        if (alocacaoAtual > ALOCACAO_MAX_RECOMENDADA) {
            openConfirmation({
                title: "⚠️ Alerta de Exposição ao Risco",
                message: `Você já possui ${alocacaoAtual.toFixed(2)}% do seu património em criptoativos, acima do máximo de ${ALOCACAO_MAX_RECOMENDADA}% recomendado. Deseja continuar?`,
                onConfirm: () => openCriptoModal(),
                confirmText: "Estou ciente do risco",
                cancelText: "Voltar"
            });
        } else {
            openCriptoModal();
        }
    });

    document.querySelectorAll('.edit-cripto-btn').forEach(btn => {
        btn.addEventListener('click', (e) => openCriptoModal(e.currentTarget.dataset.id));
    });

    document.querySelectorAll('.delete-cripto-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const contaId = e.currentTarget.dataset.id;
            openConfirmation({
                title: "Confirmar Venda/Resgate",
                message: "Tem a certeza que deseja apagar este ativo? Esta ação é irreversível.",
                onConfirm: () => {
                    appInstance.state.data.contas = appInstance.state.data.contas.filter(c => c.id !== contaId);
                    appInstance.saveData();
                    renderCriptoTab(appInstance, document.getElementById('contas-tab-content'));
                    appInstance.refreshSidebar();
                }
            });
        });
    });
}

function openCriptoModal(contaId = null) {
    const isEditing = contaId !== null;
    const conta = isEditing ? appInstance.state.data.contas.find(c => c.id === contaId) : {};
    const title = isEditing ? `Editar ${conta.ticker}` : "Adicionar Criptoativo";
    
    const modalContent = `
        <form id="cripto-form" class="space-y-4">
            <div>
                <label class="label-form">Criptoativo</label>
                <select id="cripto-nome" class="input-form" ${isEditing ? 'disabled' : ''}>
                    <option value="Bitcoin" ${conta.nome === 'Bitcoin' ? 'selected' : ''}>Bitcoin (BTC)</option>
                    <option value="Ethereum" ${conta.nome === 'Ethereum' ? 'selected' : ''}>Ethereum (ETH)</option>
                    <option value="Solana" ${conta.nome === 'Solana' ? 'selected' : ''}>Solana (SOL)</option>
                    <option value="Outra" ${!['Bitcoin', 'Ethereum', 'Solana'].includes(conta.nome) ? 'selected' : ''}>Outra</option>
                </select>
            </div>
            <div id="outra-cripto-container" class="${!isEditing || ['Bitcoin', 'Ethereum', 'Solana'].includes(conta.nome) ? 'hidden' : ''}">
                <label class="label-form">Nome e Ticker</label>
                <div class="grid grid-cols-2 gap-4">
                    <input type="text" id="cripto-nome-manual" class="input-form" value="${conta.nome || ''}" placeholder="Nome, ex: Cardano" ${isEditing ? 'disabled' : ''}>
                    <input type="text" id="cripto-ticker-manual" class="input-form" value="${conta.ticker || ''}" placeholder="Ticker, ex: ADA" ${isEditing ? 'disabled' : ''}>
                </div>
            </div>
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="label-form">Quantidade Total</label>
                    <input type="number" step="any" id="cripto-quantidade" class="input-form" value="${conta.quantidade || ''}" placeholder="ex: 0.01" required>
                </div>
                <div>
                    <label class="label-form">Custo Total Pago (R$)</label>
                    <input type="text" id="cripto-custo-total" class="input-form" value="${(conta.custoTotal || '').toString().replace('.', ',')}" placeholder="R$ 0,00" required>
                </div>
            </div>
            <div>
                <label class="label-form">Valor Atual Total (R$)</label>
                <input type="text" id="cripto-valor-atual" class="input-form" value="${(conta.valorAtual || '').toString().replace('.', ',')}" placeholder="R$ 0,00" required>
            </div>
            <div>
                <label class="label-form">Data da Primeira Compra</label>
                <input type="date" id="cripto-data" class="input-form" value="${conta.data || new Date().toISOString().split('T')[0]}" required>
            </div>
            <div class="flex justify-end gap-3 mt-6">
                <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                <button type="submit" class="btn-primary">Salvar Ativo</button>
            </div>
        </form>
    `;

    openModal({ title, content: modalContent, showFooter: false, onReady: () => {
        document.getElementById('cripto-nome').addEventListener('change', (e) => {
            if (e.target.value === 'Outra') {
                 document.getElementById('outra-cripto-container').classList.remove('hidden');
            } else {
                 document.getElementById('outra-cripto-container').classList.add('hidden');
            }
        });

        document.getElementById('cripto-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const form = e.target;
            
            let nome, ticker;
            const nomeSelecionado = form.querySelector('#cripto-nome').value;
            if (nomeSelecionado === 'Outra') {
                nome = form.querySelector('#cripto-nome-manual').value;
                ticker = form.querySelector('#cripto-ticker-manual').value.toUpperCase();
            } else {
                nome = nomeSelecionado;
                const match = nomeSelecionado.match(/\(([^)]+)\)/);
                ticker = match ? match[1] : '';
            }

            const ativoData = {
                id: contaId || `conta_cripto_${Date.now()}`,
                classeAtivo: 'Criptoativos',
                nome,
                ticker,
                quantidade: parseFloat(form.querySelector('#cripto-quantidade').value) || 0,
                custoTotal: parseCurrency(form.querySelector('#cripto-custo-total').value),
                valorAtual: parseCurrency(form.querySelector('#cripto-valor-atual').value),
                data: form.querySelector('#cripto-data').value,
            };

            if (isEditing) {
                const index = appInstance.state.data.contas.findIndex(c => c.id === contaId);
                if (index > -1) appInstance.state.data.contas[index] = ativoData;
            } else {
                appInstance.state.data.contas.push(ativoData);
            }
            
            appInstance.saveData();
            closeModal();
            renderCriptoTab(appInstance, document.getElementById('contas-tab-content'));
            appInstance.refreshSidebar();
        });
    }});
}

