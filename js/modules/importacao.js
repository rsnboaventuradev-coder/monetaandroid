/**
 * importacao.js
 * Módulo para gerenciar a importação de extratos via OCR.
 */
import { openModal, closeModal, openAlert } from '../utils/modal.js';
import { parseCurrency, formatCurrencyForInput } from '../utils/formatters.js'; // Importa formatters
import { getExpenseCategories } from '../utils/categories.js'; // Para preencher categorias
import { getRevenueCategories } from '../utils/categories.js'; // Para preencher categorias

let appInstance = null;

/**
 * Inicia o fluxo de importação de extrato.
 * @param {object} instance - A instância principal do MonetaApp.
 */
export function startImportFlow(instance) {
    appInstance = instance;
    showImportModal();
}

/**
 * Exibe o modal inicial para o usuário selecionar o arquivo.
 */
function showImportModal() {
    const modalContent = `
        <div class="text-center">
            <p class="text-gray-300 mb-6">
                Importe seu extrato bancário (cartão, conta corrente, conta PJ) para registrar automaticamente seus gastos e receitas.
            </p>
             <div class="info-card mb-4 text-left">
                <h4 class="font-semibold text-brand-gold mb-1">💡 Dica</h4>
                <p class="text-sm text-gray-300">Para melhores resultados, use PDFs ou imagens nítidas do seu extrato. A análise é feita localmente no seu dispositivo.</p>
            </div>
            <input type="file" id="import-file-input" class="hidden" accept="image/png, image/jpeg, application/pdf">
            <button id="select-file-btn" class="btn-primary w-full mb-3">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24"fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5 mr-2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                Selecionar Arquivo (PDF, JPEG, PNG)
            </button>
            <button id="take-photo-btn" class="btn-secondary w-full" disabled>
                 <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5 mr-2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
                Tirar Foto (Em breve)
            </button>
        </div>
    `;

    openModal({
        title: 'Importar Extrato',
        content: modalContent,
        showFooter: false,
        onReady: () => {
            document.getElementById('select-file-btn').addEventListener('click', () => {
                document.getElementById('import-file-input').click();
            });

            document.getElementById('import-file-input').addEventListener('change', (event) => {
                const file = event.target.files[0];
                if (file) {
                    processFileWithOCR(file);
                }
            });
        }
    });
}

/**
 * Processa o arquivo selecionado com Tesseract.js.
 * @param {File} file - O arquivo de imagem ou PDF.
 */
async function processFileWithOCR(file) {
    const loadingContent = `
        <div class="text-center p-8">
            <div class="loader ease-linear rounded-full border-4 border-t-4 border-gray-200 h-12 w-12 mx-auto mb-4"></div>
            <p class="text-white font-semibold">Analisando seu extrato...</p>
            <p class="text-gray-400 text-sm">Isso pode levar alguns segundos. Nenhum dado sai do seu dispositivo.</p>
        </div>
        <style>.loader { border-top-color: #D4AF37; animation: spinner 1.5s linear infinite; } @keyframes spinner { to { transform: rotate(360deg); } }</style>
    `;

    openModal({ title: 'Analisando Extrato', content: loadingContent, showFooter: false });

    try {
        const { data: { text } } = await Tesseract.recognize(
            file,
            'por', // Língua portuguesa
            { logger: m => console.log(m.status === 'recognizing text' ? `Progresso OCR: ${(m.progress * 100).toFixed(0)}%` : m.status) } // Log mais detalhado
        );
        console.log("OCR Result:", text);
        showApprovalModal(text);
    } catch (error) {
        console.error("Erro no OCR:", error);
        closeModal(); // Fecha o modal de loading
        openAlert({ // Usa openAlert para feedback
            title: 'Erro na Análise',
            message: `Ocorreu um erro ao ler o arquivo: ${error.message || 'Erro desconhecido'}. Por favor, tente novamente com uma imagem/PDF de melhor qualidade ou contacte o suporte.`
        });
    }
}


/**
 * Orquestrador: Tenta interpretar o texto com diferentes parsers.
 * @param {string} text - O texto extraído pelo OCR.
 * @returns {Array<object>} - Uma lista de objetos de transação.
 */
function parseOCRText(text) {
    // Tenta primeiro o formato de extrato múltiplo, que pode ser mais estruturado
    const multiTransactions = parseMultiTransactionStatement(text);
    if (multiTransactions.length > 0) {
        console.log(`Parser MultiTransaction encontrou ${multiTransactions.length} transações.`);
        return multiTransactions;
    }

    // Se não encontrar, tenta o formato de comprovante único
    const singleTransaction = parseSingleTransactionVoucher(text);
     if (singleTransaction.length > 0) {
        console.log(`Parser SingleTransaction encontrou ${singleTransaction.length} transações.`);
        return singleTransaction;
    }

    console.log("Nenhum parser conseguiu extrair transações.");
    return []; // Retorna array vazio se nenhum parser funcionar
}


/**
 * Analisa o texto de um comprovante de transação única (PIX, TED, etc.).
 * @param {string} text - O texto extraído.
 * @returns {Array<object>} - Array com uma transação ou vazio.
 */
function parseSingleTransactionVoucher(text) {
    const transactions = [];
    // Remove linhas muito curtas ou com caracteres estranhos comuns de OCR
    const lines = text.split('\n').filter(line => line.trim().length > 2 && !/^[^\w\d\s.,/$-]+$/.test(line.trim()));

    // Regex mais flexíveis
    const dateRegex = /(\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4})/; // Aceita / ou - e ano com 2 ou 4 dígitos
    const timeRegex = /(\d{2}:\d{2}(?::\d{2})?)/; // Hora opcional com segundos
    const valueRegex = /(?:valor|total)\s*(?:da transferência|do pix|pago)?\s*R?\$\s*([\d.,]+)/i;
    const expenseKeywords = /comprovante de (?:pix|envio|pagamento)|transferência realizada/i;
    const revenueKeywords = /pix recebido|transferência recebida/i;
    const nameKeywordsExpense = /(?:para|destinatário|favorecido):?\s*$/i; // Palavras chave ANTES do nome (despesa)
    const nameKeywordsRevenue = /(?:de|origem|pagador):?\s*$/i;     // Palavras chave ANTES do nome (receita)

    let foundTransaction = false;

    for (let i = 0; i < lines.length && !foundTransaction; i++) {
        const line = lines[i];
        const isExpense = expenseKeywords.test(line);
        const isRevenue = revenueKeywords.test(line);

        if (isExpense || isRevenue) {
            // Analisa um bloco de linhas ao redor da palavra-chave
            const startIndex = Math.max(0, i - 5);
            const endIndex = Math.min(lines.length, i + 15);
            const transactionBlockLines = lines.slice(startIndex, endIndex);
            const transactionBlockText = transactionBlockLines.join('\n');

            const valueMatch = transactionBlockText.match(valueRegex);
            let dateMatch = transactionBlockText.match(dateRegex);
            let timeMatch = transactionBlockText.match(timeRegex); // Tenta pegar a hora

            // Se não achou data no bloco, tenta procurar em todo o texto
            if (!dateMatch) dateMatch = text.match(dateRegex);
            if (!timeMatch) timeMatch = text.match(timeRegex); // Tenta pegar hora globalmente


            if (valueMatch && dateMatch) {
                const rawValue = valueMatch[1];
                const value = parseCurrency(rawValue); // Usa parseCurrency robusto
                if (value === 0) continue;

                // Tenta normalizar a data para YYYY-MM-DD
                let dateStr = dateMatch[1].replace(/\//g, '-');
                const dateParts = dateStr.split('-');
                let year = dateParts[2];
                let month = dateParts[1];
                let day = dateParts[0];

                if (year.length === 2) year = `20${year}`; // Assume século 21 para ano com 2 dígitos
                 if (parseInt(day, 10) > 1000) { // Detecta formato YYYY-MM-DD
                    year = day; day = dateParts[2];
                 } else if (parseInt(dateParts[0],10) > 31){ // Detecta YYYY-DD-MM (menos comum)
                     year = dateParts[0]; day = dateParts[1]; month = dateParts[2];
                 }
                // Garante 2 dígitos para mês e dia
                month = month.padStart(2, '0');
                day = day.padStart(2, '0');
                const date = `${year}-${month}-${day}`;

                // Verifica se a data é válida
                 try {
                     if (isNaN(new Date(date).getTime())) throw new Error();
                 } catch(e) {
                     console.warn("Data inválida encontrada no comprovante:", dateMatch[1]);
                     continue; // Pula esta transação se a data for inválida
                 }


                const type = isExpense ? 'despesa' : 'receita';
                let description = type === 'despesa' ? 'Pagamento PIX/Transf.' : 'Recebimento PIX/Transf.'; // Descrição padrão

                // Tenta encontrar o nome de forma mais robusta
                const nameKeywords = type === 'despesa' ? nameKeywordsExpense : nameKeywordsRevenue;
                let nameFound = false;
                for (let j = 0; j < transactionBlockLines.length - 1; j++) {
                    // Verifica se a linha TERMINA com a palavra chave (e talvez ':')
                    if (nameKeywords.test(transactionBlockLines[j].trim())) {
                        // A próxima linha provavelmente tem o nome
                        const potentialNameLine = transactionBlockLines[j + 1].trim();
                        // Heurística: Linha não vazia, começa com letra, não é só número/data/valor, não é CPF/CNPJ puro
                        if (potentialNameLine &&
                            /^[a-zA-ZÀ-ú]/i.test(potentialNameLine) &&
                            !/^\d{2,4}[\/-]\d{1,2}[\/-]\d{2,4}$/.test(potentialNameLine) && // Não é data
                            !/^(R?\$?\s*)?[\d.,]+$/.test(potentialNameLine) && // Não é só valor
                            !/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(potentialNameLine) && // Não é só CPF
                            !/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(potentialNameLine)) // Não é só CNPJ
                        {
                            description = potentialNameLine.split(/cpf|cnpj/i)[0].trim(); // Pega até CPF/CNPJ
                             // Limita o tamanho da descrição
                             description = description.substring(0, 50);
                            nameFound = true;
                            break;
                        }
                    }
                }

                 // Se ainda não achou, tenta procurar por linhas que pareçam nomes (ex: nome completo)
                 if (!nameFound) {
                     for (let j = 0; j < transactionBlockLines.length; j++) {
                         const potentialNameLine = transactionBlockLines[j].trim();
                         // Heurística: Mais de uma palavra, começa com maiúscula, não contém palavras chave óbvias
                         if (potentialNameLine.includes(' ') &&
                             /^[A-ZÀ-Ú]/.test(potentialNameLine) &&
                             !/(?:valor|data|hora|cpf|cnpj|agência|conta|banco)/i.test(potentialNameLine) &&
                             !/^(R?\$?\s*)?[\d.,]+$/.test(potentialNameLine))
                         {
                             description = potentialNameLine.substring(0, 50);
                             break;
                         }
                     }
                 }


                transactions.push({
                    id: `trans_${Date.now()}_${transactions.length}`, // ID único temporário
                    date: date,
                    description: description.charAt(0).toUpperCase() + description.slice(1).toLowerCase(),
                    value: value,
                    category: 'Não categorizado', // Categoria inicial
                    type: type,
                    status: 'review' // Status inicial para revisão
                });

                foundTransaction = true; // Para o loop principal após achar a primeira
            }
        }
    }

    return transactions;
}


/**
 * Analisa o texto de um extrato bancário com múltiplas transações.
 * @param {string} text - O texto extraído pelo OCR.
 * @returns {Array<object>} - Lista de transações encontradas.
 */
function parseMultiTransactionStatement(text) {
    const transactions = [];
    // Remove linhas curtas demais ou que parecem ruído de OCR
    const lines = text.split('\n').filter(line => line.trim().length > 3 && line.length < 200);

    // Regex aprimorados
    // Formatos DD/MM, DD MMM, DD/MM/YYYY, DD de Mês de YYYY
    const dateRegexLine = /(?:^|\s)(\d{1,2}(?:[\/-]| de )\w+(?: de \d{4})?|\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?)(?:\s|$)/i;
    // Tenta capturar descrições mais longas e valores (com ou sem R$, D/C opcional)
    const transactionRegex = /([\d.,]+)\s*([CD])?(?:\s*R?)?\$?\s*$/; // Valor no final da linha, com C/D opcional
    const transactionRegexStart = /^(?:[\d.,]+)\s*(?:[CD])?/; // Valor no início
    const pixKeywords = /pix (?:env|rec|transf)/i;
    const debKeywords = /deb|pag|compra|saque|tar/i;
    const credKeywords = /cred|dep|transf rec|salario|rendimento/i;

    const months = {
        'jan': '01', 'fev': '02', 'mar': '03', 'abr': '04', 'mai': '05', 'jun': '06',
        'jul': '07', 'ago': '08', 'set': '09', 'out': '10', 'nov': '11', 'dez': '12',
        'janeiro': '01', 'fevereiro': '02', 'março': '03', 'abril': '04',
        'maio': '05', 'junho': '06', 'julho': '07', 'agosto': '08',
        'setembro': '09', 'outubro': '10', 'novembro': '11', 'dezembro': '12'
    };

    let currentYear = new Date().getFullYear().toString(); // Ano padrão
    let currentFullDate = null; // Armazena a data completa mais recente

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();

        // Tenta extrair data completa (DD/MM/YYYY ou DD de Mês de YYYY) para definir o ano
        const fullDateMatch = line.match(/(\d{1,2})[\/-]?(?:de)?\s*(\w+)\s*(?:de)?\s*(\d{4})/i);
        if (fullDateMatch) {
            const year = fullDateMatch[3];
            const monthName = fullDateMatch[2].toLowerCase().substring(0, 3);
            const day = fullDateMatch[1].padStart(2, '0');
            const month = months[monthName];
            if (month) {
                currentYear = year;
                currentFullDate = `${year}-${month}-${day}`;
                // console.log("Full date found:", currentFullDate);
                // Considera a linha como apenas data e pula para a próxima
                continue;
            }
        }

        // Tenta extrair data parcial (DD/MM ou DD Mês)
        const dateMatch = line.match(dateRegexLine);
        let potentialDatePart = '';
        let dateForTransaction = null;

        if (dateMatch) {
            potentialDatePart = dateMatch[1].trim();
            // Tenta formatar a data parcial
            const dateParts = potentialDatePart.replace(/ de /i, '/').replace(/-/g, '/').split('/');
            let day = dateParts[0];
            let monthPart = dateParts[1];
            let yearPart = dateParts[2]; // Pode ser ano ou não existir

            if (day && monthPart) {
                day = day.padStart(2, '0');
                let month;
                if (/\d+/.test(monthPart)) {
                    month = monthPart.padStart(2, '0');
                } else {
                    month = months[monthPart.toLowerCase().substring(0, 3)];
                }

                if (month) {
                     let year = yearPart && yearPart.length === 4 ? yearPart : currentYear;
                     // Heurística de mudança de ano: se o mês atual for menor que o anterior, incrementa o ano
                     if (currentFullDate){
                         const prevDate = new Date(currentFullDate);
                         if (parseInt(month, 10) < (prevDate.getUTCMonth() + 1)) {
                             // Possível mudança de ano para o ano seguinte - CUIDADO, pode não ser sempre verdade
                             // console.warn("Potential year change detected, but needs verification.");
                             // year = (parseInt(currentYear, 10) + 1).toString(); // DESATIVADO por ser arriscado
                         }
                     }

                    dateForTransaction = `${year}-${month}-${day}`;
                    // Verifica se a data é válida
                     try {
                         if (isNaN(new Date(dateForTransaction).getTime())) throw new Error();
                         currentFullDate = dateForTransaction; // Atualiza a última data válida
                         // Remove a data da linha para facilitar o parse do resto
                         line = line.replace(dateMatch[0], '').trim();
                         // console.log("Date found:", dateForTransaction, "Remaining line:", line);
                     } catch(e) {
                         // console.warn("Invalid date parsed:", dateForTransaction);
                         dateForTransaction = null; // Data inválida, ignora
                     }
                }
            }
        }

        // Se não achou data na linha atual, usa a última data válida encontrada
        if (!dateForTransaction) {
            dateForTransaction = currentFullDate;
        }

        // Se não temos nenhuma data ainda, não podemos processar
        if (!dateForTransaction) {
            // console.log("Skipping line (no valid date yet):", line);
            continue;
        }

        // Tenta encontrar valor no final da linha
        let valueMatch = line.match(transactionRegex);
        let description = line;
        let value = 0;
        let typeIndicator = null; // 'C' ou 'D'

        if (valueMatch) {
            const rawValue = valueMatch[1];
            typeIndicator = valueMatch[2]?.toUpperCase(); // C ou D
            value = parseCurrency(rawValue);
            // Remove o valor (e C/D) do final da descrição
            description = line.substring(0, valueMatch.index).trim();
            // console.log("Value found at end:", value, "Desc:", description, "TypeInd:", typeIndicator);
        } else {
             // Se não achou no final, tenta no início
             valueMatch = line.match(transactionRegexStart);
             if (valueMatch) {
                 const rawValue = valueMatch[0].match(/[\d.,]+/)[0];
                 typeIndicator = valueMatch[0].match(/[CD]/i)?.[0].toUpperCase();
                 value = parseCurrency(rawValue);
                  // Remove o valor (e C/D) do início da descrição
                 description = line.substring(valueMatch[0].length).trim();
                 // console.log("Value found at start:", value, "Desc:", description, "TypeInd:", typeIndicator);
             }
        }


        // Se nenhum valor foi encontrado na linha, pula
        if (value === 0) {
             // console.log("Skipping line (no value found):", lines[i].trim());
            continue;
        }

        // Determina o tipo (receita/despesa)
        let type;
        if (typeIndicator === 'C') {
            type = 'receita';
        } else if (typeIndicator === 'D') {
            type = 'despesa';
        } else {
            // Inferencia baseada em palavras-chave se C/D não estiver presente
            if (credKeywords.test(description.toLowerCase()) || pixKeywords.test(description.toLowerCase()) && !description.toLowerCase().includes('env')) {
                type = 'receita';
            } else if (debKeywords.test(description.toLowerCase()) || pixKeywords.test(description.toLowerCase())) {
                type = 'despesa';
            } else {
                // Último recurso: assume despesa se não houver indicador claro
                type = 'despesa';
                // console.warn("Assuming expense for:", description);
            }
        }

        // Limpa descrição (remove códigos, datas repetidas, etc.) - Pode precisar de ajustes
        description = description
            .replace(/[\d\/-]{8,}/, '') // Remove datas longas
            .replace(/cod(?:\.|igo)?\s*\d+/i, '') // Remove códigos
            .replace(/docto\s*\d+/i, '')
            .replace(/\s{2,}/g, ' ') // Remove espaços extras
            .trim();

         // Limita tamanho e capitaliza
         description = description.substring(0, 80); // Limite maior para extratos
         description = description.charAt(0).toUpperCase() + description.slice(1).toLowerCase();

        // Evita adicionar linhas que são apenas saldo ou cabeçalhos
        if (/saldo/i.test(description) || description.length < 3) {
             // console.log("Skipping line (likely header/footer):", lines[i].trim());
            continue;
        }

        transactions.push({
            id: `trans_${Date.now()}_${transactions.length}`, // ID único temporário
            date: dateForTransaction,
            description: description,
            value: value,
            category: 'Não categorizado',
            type: type,
            status: 'review' // Status inicial para revisão
        });
    }

    return transactions;
}


/**
 * Exibe o modal de aprovação com as transações extraídas.
 * @param {string} ocrText - O texto extraído pelo OCR.
 */
function showApprovalModal(ocrText) {
    const transactions = parseOCRText(ocrText);

    if (transactions.length === 0) {
         openModal({
            title: 'Nenhuma Transação Encontrada',
            content: `<p class="text-yellow-400 text-center">Não conseguimos identificar transações no arquivo enviado. Verifique a qualidade ou tente um parser diferente (se disponível).</p>`,
            footer: `<button id="close-btn" class="btn-secondary">Fechar</button>`,
            onReady: () => document.getElementById('close-btn').addEventListener('click', closeModal)
        });
        return;
    }

    // Prepara opções de categoria
    const { userCategories = {receitas: [], despesas: []} } = appInstance.state.data;
    const profession = appInstance.state.data.profile?.profession;
    const expenseCats = [...new Set(getExpenseCategories('PJ', userCategories.despesas).concat(getExpenseCategories('PF', userCategories.despesas)))].sort();
    const revenueCats = [...new Set(getRevenueCategories(profession, 'PJ', userCategories.receitas).concat(getRevenueCategories(profession, 'PF', userCategories.receitas)))].sort();

    const categoryOptions = (type) => {
        const cats = type === 'despesa' ? expenseCats : revenueCats;
        return cats.map(cat => `<option value="${cat}">${cat}</option>`).join('');
    };

    const contentHTML = `
        <p class="text-sm text-gray-400 mb-4">Encontramos ${transactions.length} transações. Revise e edite os dados abaixo antes de importar. Linhas ignoradas não serão salvas.</p>
        <div class="max-h-[60vh] overflow-y-auto pr-2">
            <div class="w-full text-sm text-left">
                <!-- Cabeçalho para Desktop -->
                <div class="hidden md:grid grid-cols-7 gap-3 text-xs text-gray-400 uppercase bg-gray-700/50 p-3 rounded-t-lg sticky top-0 z-10">
                    <span>Descrição</span>
                    <span>Data</span>
                    <span>Valor</span>
                    <span>Categoria</span>
                    <span class="text-center">Tipo (PF/PJ)</span>
                    <span class="text-center">Débito/Crédito</span>
                    <span class="text-right">Ação</span>
                </div>
                <!-- Lista de Itens -->
                <div id="transaction-review-list" class="space-y-3 md:space-y-0">
                    ${transactions.map((t, index) => `
                        <div class="bg-gray-800/50 p-3 rounded-lg md:rounded-none md:grid md:grid-cols-7 md:gap-3 md:items-center md:border-b md:border-gray-700 transaction-row" data-id="${t.id}" data-original-type="${t.type}">
                            <!-- Descrição -->
                            <div class="mb-2 md:mb-0">
                                <label class="md:hidden text-xs text-gray-400">Descrição</label>
                                <input type="text" class="input-import description-input" value="${t.description}">
                            </div>
                            <!-- Data -->
                            <div class="mb-2 md:mb-0">
                                <label class="md:hidden text-xs text-gray-400">Data</label>
                                <input type="date" class="input-import date-input" value="${t.date}">
                            </div>
                            <!-- Valor -->
                            <div class="mb-2 md:mb-0">
                                <label class="md:hidden text-xs text-gray-400">Valor</label>
                                <input type="text" class="input-import value-input" inputmode="decimal" value="${formatCurrencyForInput(t.value)}" placeholder="0,00">
                            </div>
                            <!-- Categoria -->
                            <div class="mb-2 md:mb-0">
                                <label class="md:hidden text-xs text-gray-400">Categoria</label>
                                <select class="input-import category-select">
                                    <option value="Não categorizado">Não categorizado</option>
                                    ${categoryOptions(t.type)}
                                </select>
                            </div>
                             <!-- Tipo PF/PJ -->
                            <div class="mb-2 md:mb-0 text-center">
                                <label class="md:hidden text-xs text-gray-400">Tipo (Conta)</label>
                                <select class="input-import account-type-select bg-gray-700/80 text-center py-1 rounded">
                                    <option value="PJ">PJ</option>
                                    <option value="PF">PF</option>
                                </select>
                            </div>
                            <!-- Tipo Débito/Crédito -->
                            <div class="mb-2 md:mb-0 text-center">
                                <label class="md:hidden text-xs text-gray-400">Débito/Crédito</label>
                                <button class="btn-toggle-type ${t.type} transaction-type-toggle">${t.type === 'despesa' ? 'Despesa' : 'Receita'}</button>
                            </div>
                            <!-- Ação -->
                            <div class="text-right">
                                <button class="btn-ignore-transaction text-xs text-gray-500 hover:text-red-500 p-1">Ignorar</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;

    openModal({
        title: 'Revisar e Aprovar Transações',
        content: contentHTML,
        footer: `
            <button id="cancel-approval-btn" class="btn-secondary">Cancelar</button>
            <button id="approve-all-btn" class="btn-primary">Importar Transações Visíveis</button>
        `,
        modalClass: 'modal-xl', // Usa classe para modal maior
        onReady: () => {
             // Listener para formatar valor no blur
            document.querySelectorAll('.value-input').forEach(input => {
                input.addEventListener('blur', () => {
                    const value = parseCurrency(input.value);
                    input.value = formatCurrencyForInput(value);
                });
            });

             // Listener para trocar tipo (Despesa/Receita) e atualizar categorias
             document.querySelectorAll('.transaction-type-toggle').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const button = e.currentTarget;
                    const row = button.closest('.transaction-row');
                    const categorySelect = row.querySelector('.category-select');
                    const isDespesa = button.classList.toggle('despesa');
                    button.classList.toggle('receita', !isDespesa);
                    button.textContent = isDespesa ? 'Despesa' : 'Receita';
                    const newType = isDespesa ? 'despesa' : 'receita';

                    // Recarrega as opções de categoria
                    const currentCategoryValue = categorySelect.value;
                    categorySelect.innerHTML = `<option value="Não categorizado">Não categorizado</option>${categoryOptions(newType)}`;
                    // Tenta manter a categoria selecionada se ela existir no novo tipo
                    if ( (newType === 'despesa' && expenseCats.includes(currentCategoryValue)) ||
                         (newType === 'receita' && revenueCats.includes(currentCategoryValue)) ) {
                        categorySelect.value = currentCategoryValue;
                    } else {
                        categorySelect.value = 'Não categorizado';
                    }
                });
            });

            document.getElementById('approve-all-btn').addEventListener('click', () => {
                let importCount = 0;
                let errorCount = 0;
                const transactionsToImport = [];

                document.querySelectorAll('#transaction-review-list .transaction-row').forEach(row => {
                     // Verifica se a linha foi removida (ignorada)
                     if (!row.closest('#transaction-review-list')) return;

                     const description = row.querySelector('.description-input').value.trim();
                     const date = row.querySelector('.date-input').value;
                     const value = parseCurrency(row.querySelector('.value-input').value);
                     const category = row.querySelector('.category-select').value;
                     const accountType = row.querySelector('.account-type-select').value; // PF ou PJ
                     const transactionType = row.querySelector('.transaction-type-toggle').classList.contains('despesa') ? 'despesa' : 'receita';

                     // Validação
                     if(!description || !date || isNaN(value) || value <= 0 || !category || !accountType || !transactionType) {
                         console.warn("Linha inválida ou incompleta ignorada:", {description, date, value, category, accountType, transactionType});
                         errorCount++;
                         row.style.backgroundColor = 'rgba(255, 82, 82, 0.2)'; // Destaca linha com erro
                         return; // Pula esta linha
                     }

                     const transactionData = {
                         id: `${transactionType.slice(0,3)}_${new Date(date).getTime()}_${Math.random().toString(16).slice(2)}`, // ID mais robusto
                         valor: value,
                         data: date,
                         subcategoria: category,
                         tipo: accountType, // PF ou PJ
                         pagamento: 'Importado' // Forma de pagamento padrão
                     };

                     if (transactionType === 'despesa') {
                         transactionData.descricao = description;
                         transactionsToImport.push({ type: 'despesa', data: transactionData });
                     } else {
                         transactionData.cliente = description; // Campo 'cliente' para receitas
                         transactionsToImport.push({ type: 'receita', data: transactionData });
                     }
                     importCount++;
                });

                if (errorCount > 0) {
                     openAlert({ title: "Atenção", message: `Foram encontradas ${errorCount} linhas com erros (destacadas em vermelho) que não serão importadas. Corrija-as ou clique em 'Importar' novamente para salvar as válidas.` });
                     return; // Não prossegue se houver erros
                 }

                // Adiciona as transações válidas aos dados do app
                transactionsToImport.forEach(item => {
                    if (item.type === 'despesa') {
                        appInstance.state.data.despesas.push(item.data);
                    } else {
                        appInstance.state.data.receitas.push(item.data);
                    }
                });

                appInstance.saveData();
                appInstance.refreshSidebar(); // Atualiza saldos, etc.
                closeModal();
                openAlert({
                    title: "Importação Concluída",
                    message: `${importCount} transação(ões) foram importadas com sucesso!`
                });
                // Navega para uma visão relevante, talvez o dashboard ou a última visão ativa
                appInstance.navigateTo(appInstance.state.currentPage || 'dashboard');
            });

            document.getElementById('cancel-approval-btn').addEventListener('click', closeModal);

            document.querySelectorAll('.btn-ignore-transaction').forEach(btn => {
                btn.addEventListener('click', (e) => {
                     const row = e.currentTarget.closest('.transaction-row');
                     row.style.opacity = '0.5'; // Atenua visualmente
                     row.style.pointerEvents = 'none'; // Desabilita interação
                     // Adiciona uma classe para saber que foi ignorada ao salvar
                     row.classList.add('ignored');
                     // Remove a linha do DOM após um tempo para feedback visual
                     setTimeout(() => row.remove(), 300);
                });
            });

        }
    });
}
