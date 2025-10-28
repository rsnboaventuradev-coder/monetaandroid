/**
 * onboarding.js
 * Módulo que gerencia todo o fluxo de onboarding do novo usuário.
 * Renderiza as telas de perguntas e lida com a coleta de dados.
 */
import { saveData } from '../core/storage.js';
import { INVALID_PINS } from '../utils/constants.js';
import { renderPinCreation } from '../core/auth.js';
import { formatCurrency } from '../utils/formatters.js';

const questions = [
    {
        key: 'profession',
        title: "Qual é a sua profissão?",
        options: ["Dentista", "Médico", "Advogado", "Designer", "Fotógrafo", "Motorista Uber", "Professor", "Construtor", "Outro"]
    },
    {
        key: 'controlMethod',
        title: "Como você controla seu dinheiro hoje?",
        options: ["Nada", "Caderno", "Bloco de notas", "Planilha que não atualizo", "Já tentei apps", "Meu parceiro controla", "Outro"]
    },
    {
        key: 'incomeRange',
        title: "Em média, quanto você recebe por mês?",
        options: ["< R$1.000", "R$1.000 – R$2.500", "R$2.500 – R$5.000", "R$5.000 – R$8.000", "> R$8.000", "Não tenho renda fixa"],
        values: ["<1000", "1000-2500", "2500-5000", "5000-8000", ">8000", "variavel"]
    },
     {
        key: 'avgExpense',
        title: "Você sabe qual a média da sua despesa fixa durante o mês?",
        type: 'input'
    },
    {
        key: 'goal',
        title: "O que você quer conquistar nos próximos 3 meses?",
        options: ["Ter reserva de emergência", "Pagar dívidas", "Investir pela primeira vez", "Saber onde meu dinheiro vai", "Reduzir gastos com lazer", "Ter mais tranquilidade"]
    }
];

/**
 * Renderiza uma etapa específica do fluxo de onboarding.
 * @param {number} step - O número da etapa a ser exibida.
 * @param {object} appInstance - A instância principal do MonetaApp.
 */
export function renderOnboardingStep(step, appInstance) {
    const { mainContent } = appInstance.ui;
    mainContent.innerHTML = '';
    const totalSteps = questions.length + 1;

    const container = document.createElement('div');
    container.className = 'w-full max-w-lg mx-auto p-4 md:p-6 text-center h-full flex flex-col justify-center animate-fade-in';

    if (step <= questions.length) {
        const q = questions[step - 1];
        
        if (q.type === 'input') {
             container.innerHTML = `
                <h1 class="text-3xl font-bold text-white mb-2">${q.title}</h1>
                <p class="text-gray-400 mb-8">Passo ${step} de ${totalSteps}</p>
                <form id="expense-form">
                    <input type="text" id="expense-input" inputmode="decimal" class="input-form text-center text-2xl p-4 mb-4" placeholder="R$ 0,00">
                    <div class="grid grid-cols-2 gap-4">
                        <button type="button" id="nao-sei-btn" class="option-button p-4 rounded-lg">Não sei / Prefiro não informar</button>
                        <button type="submit" class="btn-primary p-4 rounded-lg">Confirmar</button>
                    </div>
                </form>
            `;
            mainContent.appendChild(container);
            addExpenseInputListeners(q.key, step, appInstance);

        } else {
            container.innerHTML = `
                <h1 class="text-3xl font-bold text-white mb-2">${q.title}</h1>
                <p class="text-gray-400 mb-8">Passo ${step} de ${totalSteps}</p>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    ${q.options.map((opt, index) => `<button class="option-button p-4 rounded-lg text-sm sm:text-base" data-value="${q.values ? q.values[index] : opt}">${opt}</button>`).join('')}
                </div>
            `;
            mainContent.appendChild(container);
            addOptionListeners(q.key, step, appInstance);
        }
    } else {
        container.innerHTML = `
            <h1 class="text-3xl font-bold text-white mb-2">Crie um PIN de 4 dígitos</h1>
            <p class="text-gray-400 mb-6">Ele é sua senha para acessar seus dados. Ninguém mais vê isso — nem nós.</p>
            <div class="pin-container flex justify-center gap-3 mb-4">
                ${Array(4).fill('<div class="pin-box"></div>').join('')}
            </div>
            <p class="pin-error text-red-500 h-5 mb-4"></p>
            <div class="numpad-container w-full max-w-[280px] mx-auto"></div>
        `;
        mainContent.appendChild(container);
        renderPinCreation(container, (pin) => finalizeOnboarding(appInstance, pin));
    }
}

function addExpenseInputListeners(key, currentStep, appInstance) {
    const form = document.getElementById('expense-form');
    const input = document.getElementById('expense-input');
    const naoSeiBtn = document.getElementById('nao-sei-btn');
    
    input.addEventListener('input', () => {
        let value = input.value.replace(/\D/g, '');
        value = (parseInt(value, 10) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
        if (value === 'NaN' || !value) value = '0,00';
        input.value = `R$ ${value}`;
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const rawValue = input.value.replace('R$ ', '').replace(/\./g, '').replace(',', '.');
        appInstance.state.onboardingData[key] = parseFloat(rawValue) || 0;
        renderOnboardingStep(currentStep + 1, appInstance);
    });

    naoSeiBtn.addEventListener('click', () => {
        appInstance.state.onboardingData[key] = null;
        renderOnboardingStep(currentStep + 1, appInstance);
    });
}


function addOptionListeners(key, currentStep, appInstance) {
    document.querySelectorAll('.option-button').forEach(button => {
        button.addEventListener('click', () => {
            appInstance.state.onboardingData[key] = button.dataset.value;
            renderOnboardingStep(currentStep + 1, appInstance);
        });
    });
}

function calculateReserveGoal(incomeRange, avgExpense, months = 6) {
    let goalValue = 0;

    if (avgExpense && avgExpense > 0) {
        goalValue = avgExpense * months;
    } else {
        let baseValue = 0;
        switch (incomeRange) {
            case '<1000':       baseValue = 800; break;
            case '1000-2500':   baseValue = 1800; break;
            case '2500-5000':   baseValue = 3500; break;
            case '5000-8000':   baseValue = 6000; break;
            case '>8000':       baseValue = 7000; break;
            case 'variavel':
            default:
                 baseValue = 1500; break;
        }
        goalValue = baseValue * months;
    }
    
    return { value: goalValue, formatted: formatCurrency(goalValue) };
}


function finalizeOnboarding(appInstance, pin) {
    appInstance.state.onboardingData.pin = pin;
    appInstance.state.pin = pin;
    
    const { incomeRange, avgExpense, goal } = appInstance.state.onboardingData;
    const reserveGoal = calculateReserveGoal(incomeRange, avgExpense, 6);

    const initialData = {
        profile: {
            name: 'Utilizador Pro',
            profession: appInstance.state.onboardingData.profession,
            goal: goal,
            incomeRange: incomeRange,
            avgExpense: avgExpense
        },
        settings: {
            mesesReserva: 6,
            focusMode: null,
            visibleTabs: {
                parcerias: true,
                contas: true,
                relatorios: true,
                dividas: true,
                prolabore: true,
                metas: true,
                anexos: true,
            }
        },
        userCategories: { receitas: [], despesas: [] },
        receitas: [], despesas: [], parceiros: [],
        trabalhos: [], contas: [], analisesRV: [],
        recorrentes: [], dividas: [], metas: []
    };

    if (goal === "Ter reserva de emergência" || goal === "Investir pela primeira vez") {
        const dataAlvo = new Date();
        dataAlvo.setMonth(dataAlvo.getMonth() + 3);
        initialData.metas.push({
            id: `meta_${Date.now()}`,
            nome: "Reserva de Emergência (Meta Inicial)",
            valorAlvo: reserveGoal.value,
            dataAlvo: dataAlvo.toISOString().split('T')[0],
            depositos: [],
        });
    }

    if (avgExpense && avgExpense > 0) {
        initialData.recorrentes.push({
            id: `recor_${Date.now()}`,
            tipo: 'despesa',
            descricao: 'Custos Fixos (Estimativa Onboarding)',
            valor: avgExpense,
            frequencia: 'Mensal',
            diaVencimento: 10
        });
    }

    appInstance.state.data = initialData;

    saveData(initialData, pin);

    const { mainContent } = appInstance.ui;
    mainContent.innerHTML = `
        <div class="w-full max-w-lg mx-auto p-4 md:p-6 text-center h-full flex flex-col justify-center animate-fade-in">
            <h1 class="text-3xl font-bold text-brand-gold mb-4">Parabéns!</h1>
            <p class="text-gray-300 text-lg mb-8">Sua aplicação foi pré-configurada para si.</p>
            <p class="text-gray-400 mb-2">Sua meta de Reserva de Emergência (6 meses) é de <span class="text-white font-bold">${reserveGoal.formatted}</span>.</p>
            <p class="text-sm text-gray-500">Este valor será recalculado automaticamente à medida que você lança suas despesas.</p>
            <button id="start-btn" class="btn-primary p-3 rounded-lg mt-8 w-full max-w-xs mx-auto">Vamos começar</button>
        </div>
    `;

    document.getElementById('start-btn').addEventListener('click', () => {
        appInstance.switchView('app');
    });
}
