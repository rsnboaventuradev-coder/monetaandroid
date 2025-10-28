/**
 * renda-variavel.js (Aba de Renda Variável)
 * Contém a lógica para a visualização, cadastro de ativos e a ferramenta Diagrama do Cerrado.
 * REVISADO: Adicionada seção de Análise de Carteira com gráfico de setores e insights.
 */
import { formatCurrency, formatDate, parseCurrency } from '../../utils/formatters.js';
import { openModal, closeModal, openConfirmation, openAlert } from '../../utils/modal.js';
import { isReservaCompleta } from './utils-contas.js';

let appInstance;

// Metadados do Diagrama do Cerrado para a interface
const diagramaCerradoPerguntas = {
    roe: { texto: "ROE consistentemente > 7% nos últimos anos?", tipo: "qualidade" },
    lucroOperacional: { texto: "Gerou lucro com a sua atividade principal no último ano?", tipo: "qualidade" },
    cagr: { texto: "Crescimento médio de receitas/lucros > 5% a.a. nos últimos 5 anos?", tipo: "qualidade" },
    vantagens: { texto: "É reconhecida como líder no seu setor?", tipo: "qualidade" },
    dividaLiquida: { texto: "Dívida líquida < Lucro líquido dos últimos 12 meses?", tipo: "saude" },
    divEbitda: { texto: "Dívida líquida / EBITDA < 2 nos últimos 2 anos?", tipo: "saude" },
    governanca: { texto: "Tem um histórico de boa gestão, sem escândalos de corrupção?", tipo: "governanca", eliminatorio: true },
    dividendos: { texto: "Tem um histórico consistente de pagar dividendos?", tipo: "governanca" },
    tamanho: { texto: "É uma 'Blue Chip' (empresa de primeira linha)?", tipo: "governanca" },
    tecnologia: { texto: "Investe em inovação para não se tornar obsoleta?", tipo: "perenidade", eliminatorio: true },
    perenidade: { texto: "O setor tem previsão de continuar relevante por muitos anos?", tipo: "perenidade" },
    tempoMercado: { texto: "Tem mais de 30 anos de existência?", tipo: "perenidade" },
    pvp: { texto: "O Preço / Valor Patrimonial (P/VP) está abaixo de 1.5?", tipo: "preco" },
    pl: { texto: "O Preço / Lucro (P/L) está abaixo de 15?", tipo: "preco" }
};

export function renderRendaVariavelTab(instance, container) {
    appInstance = instance;

    if (!isReservaCompleta(appInstance)) {
        container.innerHTML = `
            <div class="locked-feature">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-12 w-12 mx-auto text-brand-gold mb-4"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                <h3 class="text-xl font-semibold text-white">Conclua a sua Reserva de Emergência Primeiro</h3>
                <p class="text-gray-400 mt-2">A Renda Variável é para o crescimento a longo prazo. Garanta primeiro a sua segurança.</p>
                <button class="btn-primary mt-4" id="go-to-reserva-rv">Ir para Renda Fixa</button>
            </div>
        `;
        document.getElementById('go-to-reserva-rv').addEventListener('click', () => {
             document.querySelector('.tab-item[data-tab="renda-fixa"]').click();
        });
        return;
    }

    const { data } = appInstance.state;
    const ativosRV = (data.contas || []).filter(c => c.classeAtivo === 'Renda Variável');
    const ultimaAtualizacao = data.settings?.lastQuotesUpdate ? new Date(data.settings.lastQuotesUpdate).toLocaleTimeString('pt-BR') : 'Nunca';
    
    container.innerHTML = `
        <div class="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
             <div>
                <button id="update-quotes-btn" class="btn-secondary flex items-center" ${ativosRV.length === 0 ? 'disabled' : ''}>
                    <span id="update-quotes-icon">🔄</span>
                    <span id="update-quotes-text" class="ml-2">Atualizar Cotações</span>
                </button>
                <p class="text-xs text-gray-500 mt-1">Última atualização: <span id="last-update-time">${ultimaAtualizacao}</span></p>
            </div>
            <div class="flex gap-4">
                <button id="open-diagrama-btn" class="btn-secondary">🔍 Analisar Ação</button>
                <button id="add-rv-btn" class="btn-primary">➕ Adicionar Ativo</button>
            </div>
        </div>
        
        <div class="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div id="rv-list-container" class="lg:col-span-3 space-y-4"></div>
            <div class="lg:col-span-2 space-y-6">
                <div class="chart-card">
                    <h3 class="card-header">Alocação por Setor</h3>
                    <div class="h-60"><canvas id="alocacaoSetoresChart"></canvas></div>
                </div>
                <div class="info-card">
                    <h3 class="card-header">💡 Análise da Carteira</h3>
                    <p class="card-subtitle" id="insight-carteira-rv"></p>
                </div>
            </div>
        </div>
    `;

    renderRVList(ativosRV);
    renderAlocacaoSetoresChart(ativosRV);
    document.getElementById('insight-carteira-rv').innerHTML = gerarInsightRV(ativosRV);
    addRVActionListeners();
}

function renderRVList(ativosRV) {
    const container = document.getElementById('rv-list-container');
    if (!container) return;
    
    if (ativosRV.length === 0) {
        container.innerHTML = '<p class="text-center text-gray-500 py-8">Nenhum ativo de Renda Variável registado.</p>';
        return;
    }

    container.innerHTML = ativosRV.sort((a,b) => a.ticker.localeCompare(b.ticker)).map(renderAtivoRVItem).join('');
    
    document.querySelectorAll('.aportar-rv-btn').forEach(btn => btn.addEventListener('click', e => openAporteModal(e.currentTarget.dataset.id)));
    document.querySelectorAll('.analisar-rv-btn').forEach(btn => btn.addEventListener('click', e => openDiagramaModal(e.currentTarget.dataset.id)));
    document.querySelectorAll('.edit-rv-btn').forEach(btn => btn.addEventListener('click', e => openRVModal(e.currentTarget.dataset.id)));
    document.querySelectorAll('.delete-rv-btn').forEach(btn => btn.addEventListener('click', e => {
        const contaId = e.currentTarget.dataset.id;
        openConfirmation({
            title: "Confirmar Venda/Resgate",
            message: "Tem a certeza que deseja apagar este ativo? Esta ação é irreversível e representa a venda total da sua posição.",
            onConfirm: () => {
                appInstance.state.data.contas = appInstance.state.data.contas.filter(c => c.id !== contaId);
                appInstance.saveData();
                renderRendaVariavelTab(appInstance, document.getElementById('contas-tab-content'));
                appInstance.refreshSidebar();
            }
        });
    }));
}

function renderAtivoRVItem(ativo) {
    const rentabilidade = ativo.custoTotal > 0 ? (((ativo.valorAtual || ativo.custoTotal) - ativo.custoTotal) / ativo.custoTotal) * 100 : 0;
    const lucro = (ativo.valorAtual || ativo.custoTotal) - ativo.custoTotal;
    const precoMedio = ativo.quantidade > 0 ? ativo.custoTotal / ativo.quantidade : 0;
    const analise = (appInstance.state.data.analisesRV || []).find(a => a.ticker === ativo.ticker);

    return `
        <div class="bg-gray-800/60 p-4 rounded-lg">
            <div class="flex justify-between items-start">
                <div>
                    <h4 class="font-bold text-lg text-white">${ativo.nome} (${ativo.ticker})</h4>
                    <p class="text-xs text-gray-400">${ativo.setor || 'Sem setor'}</p>
                </div>
                <div class="flex items-center gap-1">
                     <button class="aportar-rv-btn btn-secondary text-xs" data-id="${ativo.id}">Aportar</button>
                     <button class="edit-rv-btn p-2 rounded-md hover:bg-gray-700" data-id="${ativo.id}">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                     </button>
                      <button class="delete-rv-btn p-2 rounded-md hover:bg-gray-700" data-id="${ativo.id}">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                     </button>
                </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4 text-center">
                <div>
                    <p class="text-xs text-gray-400">Posição Atual</p>
                    <p class="font-semibold text-white">${formatCurrency(ativo.valorAtual || ativo.custoTotal)}</p>
                </div>
                <div>
                    <p class="text-xs text-gray-400">Preço Médio</p>
                    <p class="font-semibold text-white">${formatCurrency(precoMedio)}</p>
                </div>
                <div>
                    <p class="text-xs text-gray-400">Quantidade</p>
                    <p class="font-semibold text-white">${ativo.quantidade}</p>
                </div>
                <div>
                    <p class="text-xs text-gray-400">Rentabilidade</p>
                    <p class="font-bold ${lucro >= 0 ? 'text-brand-green' : 'text-brand-red'}">${rentabilidade.toFixed(2)}%</p>
                </div>
            </div>
            ${analise ? `
                <div class="mt-3 pt-3 border-t border-gray-700/50 text-xs text-center text-brand-gold">
                    Nota Diagrama: ${analise.pontuacao}/14
                </div>
            ` : `
                <div class="mt-3 pt-3 border-t border-gray-700/50 text-center">
                     <button class="analisar-rv-btn btn-secondary text-xs w-full" data-id="${ativo.id}">Analisar com Diagrama do Cerrado</button>
                </div>
            `}
        </div>
    `;
}


function addRVActionListeners() {
    document.getElementById('add-rv-btn').addEventListener('click', () => openRVModal());
    document.getElementById('open-diagrama-btn').addEventListener('click', () => openDiagramaModal());
    document.getElementById('update-quotes-btn').addEventListener('click', updateAssetPrices);
}

async function updateAssetPrices() {
    const updateBtn = document.getElementById('update-quotes-btn');
    const btnIcon = document.getElementById('update-quotes-icon');
    const btnText = document.getElementById('update-quotes-text');
    
    btnIcon.innerHTML = `<svg class="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>`;
    btnText.textContent = 'Atualizando...';
    updateBtn.disabled = true;

    const ativosRV = appInstance.state.data.contas.filter(c => c.classeAtivo === 'Renda Variável');
    if (ativosRV.length === 0) {
        openAlert({ title: "Informação", message: "Nenhum ativo de Renda Variável para atualizar." });
        btnText.textContent = 'Atualizar Cotações';
        btnIcon.innerHTML = '🔄';
        updateBtn.disabled = false;
        return;
    }
    
    const tickers = ativosRV.map(a => a.ticker.replace(/\./g, '')).join(',');
    const url = `https://brapi.dev/api/quote/${tickers}`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            console.error('API Response:', response);
            throw new Error(`Falha na resposta da API: ${response.statusText}`);
        }
        
        const data = await response.json();
        const quotes = data.results;

        let updatedCount = 0;
        appInstance.state.data.contas.forEach(conta => {
            if (conta.classeAtivo === 'Renda Variável') {
                const quote = quotes.find(q => q.symbol === conta.ticker.replace(/\./g, ''));
                if (quote && quote.regularMarketPrice) {
                    conta.valorAtual = conta.quantidade * quote.regularMarketPrice;
                    updatedCount++;
                }
            }
        });

        appInstance.state.data.settings.lastQuotesUpdate = new Date().toISOString();
        appInstance.saveData();
        
        document.getElementById('last-update-time').textContent = new Date().toLocaleTimeString('pt-BR');
        renderRendaVariavelTab(appInstance, document.getElementById('contas-tab-content'));
        
        openAlert({ title: "Sucesso", message: `${updatedCount} ativo(s) foram atualizados com sucesso!`});

    } catch (error) {
        console.error("Erro ao atualizar cotações:", error);
        openAlert({ title: "Erro de Rede", message: "Não foi possível buscar as cotações. Verifique sua conexão com a internet ou a validade dos tickers." });
    } finally {
        btnText.textContent = 'Atualizar Cotações';
        btnIcon.innerHTML = '🔄';
        updateBtn.disabled = false;
    }
}


function openRVModal(contaId = null) {
    const isEditing = contaId !== null;
    const conta = isEditing ? appInstance.state.data.contas.find(c => c.id === contaId) : {};
    const title = isEditing ? `Editar ${conta.ticker}` : 'Adicionar Ativo de Renda Variável';

    const modalContent = `
        <form id="rv-form" class="space-y-4">
             <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="label-form">Ticker da Ação</label>
                    <input type="text" id="rv-ticker" class="input-form" value="${conta.ticker || ''}" placeholder="Ex: PETR4" required>
                </div>
                <div>
                    <label class="label-form">Nome do Ativo</label>
                    <input type="text" id="rv-nome" class="input-form" value="${conta.nome || ''}" placeholder="Ex: Petrobras" required>
                </div>
            </div>
            <div>
                <label class="label-form">Setor</label>
                <input type="text" id="rv-setor" class="input-form" value="${conta.setor || ''}" placeholder="Ex: Petróleo, Gás e Biocombustíveis">
            </div>
             <div class="grid grid-cols-2 gap-4">
                 <div>
                    <label class="label-form">Quantidade Total de Ações</label>
                    <input type="number" step="1" id="rv-quantidade" class="input-form" value="${conta.quantidade || ''}" required>
                </div>
                 <div>
                    <label class="label-form">Custo Total de Aquisição</label>
                    <input type="text" id="rv-custo-total" class="input-form" value="${(conta.custoTotal || '').toString().replace('.', ',')}" placeholder="R$ 0,00" required>
                </div>
            </div>
             <div>
                <label class="label-form">Valor Atual da Posição</label>
                <input type="text" id="rv-valor-atual" class="input-form" value="${(conta.valorAtual || '').toString().replace('.', ',')}" placeholder="Atualize manualmente ou via API">
            </div>
            <div class="flex justify-end gap-3 mt-6">
                 <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                 <button type="submit" class="btn-primary">Salvar Ativo</button>
            </div>
        </form>
    `;

    openModal({ title, content: modalContent, showFooter: false, onReady: () => {
        document.getElementById('rv-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const form = e.target;
            const ativoData = {
                id: contaId || `conta_rv_${Date.now()}`,
                classeAtivo: 'Renda Variável',
                ticker: form.querySelector('#rv-ticker').value.toUpperCase(),
                nome: form.querySelector('#rv-nome').value,
                setor: form.querySelector('#rv-setor').value,
                quantidade: parseInt(form.querySelector('#rv-quantidade').value) || 0,
                custoTotal: parseCurrency(form.querySelector('#rv-custo-total').value),
                valorAtual: parseCurrency(form.querySelector('#rv-valor-atual').value) || parseCurrency(form.querySelector('#rv-custo-total').value),
                data: new Date().toISOString()
            };
            
            if (isEditing) {
                const index = appInstance.state.data.contas.findIndex(c => c.id === contaId);
                if (index > -1) appInstance.state.data.contas[index] = ativoData;
            } else {
                 appInstance.state.data.contas.push(ativoData);
            }

            appInstance.saveData();
            closeModal();
            renderRendaVariavelTab(appInstance, document.getElementById('contas-tab-content'));
            appInstance.refreshSidebar();
        });
    }});
}

function openAporteModal(contaId) {
    const conta = appInstance.state.data.contas.find(c => c.id === contaId);
    if (!conta) return;

    const modalContent = `
        <form id="aporte-rv-form" class="space-y-4">
            <p class="text-sm text-gray-400">A adicionar um novo aporte para <strong>${conta.ticker}</strong>. Isto irá recalcular seu preço médio.</p>
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="label-form">Quantidade de Ações</label>
                    <input type="number" id="aporte-quantidade" class="input-form" required>
                </div>
                <div>
                    <label class="label-form">Valor Total da Compra</label>
                    <input type="text" id="aporte-valor" class="input-form" required>
                </div>
            </div>
            <div class="flex justify-end gap-3 mt-6">
                 <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
                 <button type="submit" class="btn-primary">Adicionar Aporte</button>
            </div>
        </form>
    `;
    openModal({ title: `Aportar em ${conta.ticker}`, content: modalContent, showFooter: false, onReady: () => {
        document.getElementById('aporte-rv-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const quantidade = parseInt(document.getElementById('aporte-quantidade').value, 10);
            const valor = parseCurrency(document.getElementById('aporte-valor').value);

            if (quantidade > 0 && valor > 0) {
                conta.quantidade += quantidade;
                conta.custoTotal += valor;
                appInstance.saveData();
                closeModal();
                renderRendaVariavelTab(appInstance, document.getElementById('contas-tab-content'));
            } else {
                openAlert({title: "Erro", message: "Por favor, preencha valores válidos."});
            }
        });
    }});
}

function openDiagramaModal(contaId = null) {
    const conta = contaId ? appInstance.state.data.contas.find(c => c.id === contaId) : null;
    const ticker = conta ? conta.ticker : '';
    const title = conta ? `Analisar ${ticker}` : "Analisar Nova Ação";
    
    const perguntasHTML = Object.entries(diagramaCerradoPerguntas).map(([key, value]) => `
        <div class="diagrama-grid py-3 border-b border-gray-700">
            <label class="diagrama-pergunta">${value.texto}</label>
            <div class="diagrama-botoes" data-key="${key}">
                <button data-value="true">Sim</button>
                <button data-value="false">Não</button>
            </div>
        </div>
    `).join('');

    const modalContent = `
        <form id="diagrama-form">
            <div class="mb-4">
                <label class="label-form">Ticker da Ação (ex: PETR4)</label>
                <input type="text" id="diagrama-ticker" class="input-form" value="${ticker}" required>
            </div>
            <div class="space-y-2">${perguntasHTML}</div>
            <div id="diagrama-resultado-container" class="mt-6"></div>
            <div class="flex justify-end gap-3 mt-6">
                 <button type="button" class="btn-secondary" onclick="closeModal()">Fechar</button>
                 <button type="submit" class="btn-primary">Salvar Análise</button>
            </div>
        </form>
    `;

    openModal({ title, content: modalContent, showFooter: false, modalClass: 'diagrama-modal', onReady: () => {
        const form = document.getElementById('diagrama-form');
        form.querySelectorAll('.diagrama-botoes button').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const parent = e.target.parentElement;
                parent.querySelectorAll('button').forEach(b => b.classList.remove('active-sim', 'active-nao'));
                btn.classList.add(btn.dataset.value === 'true' ? 'active-sim' : 'active-nao');
                updateDiagramaResultado();
            });
        });
        form.addEventListener('submit', handleDiagramaFormSubmit);
    }});
}

function updateDiagramaResultado() {
    const container = document.getElementById('diagrama-resultado-container');
    let pontuacao = 0;
    let eliminada = false;

    Object.keys(diagramaCerradoPerguntas).forEach(key => {
        const btnAtivo = document.querySelector(`.diagrama-botoes[data-key="${key}"] button.active-sim, .diagrama-botoes[data-key="${key}"] button.active-nao`);
        if (!btnAtivo) return;

        const resposta = btnAtivo.dataset.value === 'true';
        if (resposta) pontuacao++;

        if (diagramaCerradoPerguntas[key].eliminatorio && !resposta) {
            eliminada = true;
        }
    });

    let classificacao = '', mensagem = '', classeCor = '';
    if (eliminada) {
        classificacao = '🔴 Evitar';
        mensagem = 'Esta empresa não passou num critério eliminatório (Governança ou Inovação). O risco é muito elevado.';
        classeCor = 'diagrama-resultado-evitar';
    } else if (pontuacao >= 12) {
        classificacao = '💎 Ação de Elite';
        mensagem = 'Empresa de altíssima qualidade. Risco estrutural baixo. Peso máximo sugerido na carteira de RV: <strong>8%</strong>';
        classeCor = 'diagrama-resultado-elite';
    } else if (pontuacao >= 9) {
        classificacao = '🟢 Boa Ação';
        mensagem = 'Empresa com fundamentos sólidos. Peso máximo sugerido na carteira de RV: <strong>5%</strong>';
        classeCor = 'diagrama-resultado-boa';
    } else if (pontuacao >= 6) {
        classificacao = '🟡 Ação para Estudo';
        mensagem = 'Apresenta sinais de alerta importantes. Requer mais estudo. Peso máximo sugerido na carteira de RV: <strong>2%</strong>';
        classeCor = 'diagrama-resultado-estudo';
    } else {
        classificacao = '🔴 Evitar por Agora';
        mensagem = 'Não cumpre os critérios mínimos de segurança. Recomendamos procurar outras oportunidades.';
        classeCor = 'diagrama-resultado-evitar';
    }

    container.innerHTML = `
        <div class="diagrama-resultado ${classeCor}">
            <h4 class="font-bold text-lg">${classificacao} (Pontuação: ${pontuacao}/14)</h4>
            <p class="text-sm mt-1">${mensagem}</p>
        </div>
    `;
}

function handleDiagramaFormSubmit(e) {
    e.preventDefault();
    const ticker = document.getElementById('diagrama-ticker').value.toUpperCase();
    if (!ticker) return;

    if (!appInstance.state.data.analisesRV) {
        appInstance.state.data.analisesRV = [];
    }

    // Remove análise antiga se existir
    appInstance.state.data.analisesRV = appInstance.state.data.analisesRV.filter(a => a.ticker !== ticker);
    
    const analise = {
        id: `ana_rv_${Date.now()}`,
        ticker: ticker,
        data: new Date().toISOString(),
        respostas: {},
        pontuacao: 0
    };
    let pontuacao = 0;
    Object.keys(diagramaCerradoPerguntas).forEach(key => {
        const btnAtivo = document.querySelector(`.diagrama-botoes[data-key="${key}"] button.active-sim`);
        analise.respostas[key] = !!btnAtivo;
        if (btnAtivo) pontuacao++;
    });
    analise.pontuacao = pontuacao;

    appInstance.state.data.analisesRV.push(analise);
    appInstance.saveData();
    closeModal();
    renderRendaVariavelTab(appInstance, document.getElementById('contas-tab-content'));
}

function renderAlocacaoSetoresChart(ativosRV) {
    const ctx = document.getElementById('alocacaoSetoresChart')?.getContext('2d');
    if (!ctx) return;
    
    const alocacao = ativosRV.reduce((acc, inv) => {
        const setor = inv.setor || 'Não Informado';
        acc[setor] = (acc[setor] || 0) + (inv.valorAtual || inv.custoTotal);
        return acc;
    }, {});

    const labels = Object.keys(alocacao).length > 0 ? Object.keys(alocacao) : ['Sem Dados'];
    const valores = Object.keys(alocacao).length > 0 ? Object.values(alocacao) : [1];

    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: valores,
                backgroundColor: ['#D4AF37', '#4CAF50', '#3b82f6', '#a855f7', '#f97316', '#6b7280'],
                borderColor: '#1a1a1d',
                borderWidth: 4,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: '#9ca3af', boxWidth: 12, padding: 15 } }
            }
        }
    });
}

function gerarInsightRV(ativosRV) {
    if (ativosRV.length < 2) {
        return "Adicione mais ativos para começar a analisar a diversificação da sua carteira.";
    }

    const alocacao = ativosRV.reduce((acc, inv) => {
        const setor = inv.setor || 'Não Informado';
        acc[setor] = (acc[setor] || 0) + (inv.valorAtual || inv.custoTotal);
        return acc;
    }, {});
    
    const totalRV = Object.values(alocacao).reduce((sum, v) => sum + v, 0);
    const setores = Object.keys(alocacao);

    for (const setor of setores) {
        const percentual = (alocacao[setor] / totalRV) * 100;
        if (percentual > 35) { // Limite de concentração
            return `<strong class="text-yellow-400">Ponto de Atenção:</strong> Sua carteira está muito concentrada no setor de <strong>${setor}</strong> (${percentual.toFixed(0)}%). Considere diversificar em outros setores para reduzir riscos.`;
        }
    }

    if (setores.length < 3) {
        return `<strong class="text-yellow-400">Oportunidade:</strong> Sua carteira está concentrada em poucos setores. Busque ativos em diferentes áreas da economia para melhorar a diversificação.`;
    }

    return `<strong class="text-brand-green">Excelente!</strong> Sua carteira de ações está bem diversificada entre diferentes setores, o que é ótimo para a sua segurança a longo prazo.`;
}
