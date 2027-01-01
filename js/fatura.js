/* Leitura da fatura em PDF. Tudo acontece neste aparelho: o arquivo não é
   enviado nem guardado. A pasta "leitor" é o pdf.js 6.5.438, da Mozilla */

/* Erro com uma frase pronta para mostrar na tela */
class ErroDaFatura extends Error {}

/* O leitor é grande, então só é carregado quando alguém escolhe um PDF */
async function carregarLeitor() {
    const leitor = await import('../leitor/pdf.min.mjs');
    leitor.GlobalWorkerOptions.workerSrc = new URL('leitor/pdf.worker.min.mjs', document.baseURI).href;
    return leitor;
}

/* Devolve os textos da página com a posição de cada um.
   No PDF, x cresce para a direita e y cresce para cima */
async function lerTextos(pagina) {
    const leitura = pagina.streamTextContent().getReader();
    const textos = [];

    while (true) {
        const { value, done } = await leitura.read();

        if (done) {
            return textos;
        }

        for (const item of value.items) {
            if (item.str && item.str.trim()) {
                textos.push({ texto: item.str.trim(), x: item.transform[4], y: item.transform[5] });
            }
        }
    }
}

const EH_DINHEIRO = /^(R\$\s*)?-?[\d.]*\d,\d{2}$/;
const EH_DATA = /^(\d{2})\/(\d{2})\/(\d{4})$/;

/* "Total" e o valor na mesma linha, à direita */
function acharNaLinha(textos, rotulo) {
    const nome = textos.find(item => item.texto === rotulo);

    return nome && textos
        .filter(item => EH_DINHEIRO.test(item.texto) && Math.abs(item.y - nome.y) < 3 && item.x > nome.x)
        .sort((a, b) => a.x - b.x)[0];
}

/* "Valor" e "Vencimento" têm a resposta logo abaixo */
function acharAbaixo(textos, rotulo, formato) {
    const nome = textos.find(item => item.texto === rotulo);

    return nome && textos
        .filter(item => formato.test(item.texto) && item.y < nome.y && nome.y - item.y < 35 && Math.abs(item.x - nome.x) < 40)
        .sort((a, b) => b.y - a.y)[0];
}

/* Junta os textos que estão na mesma altura, de cima para baixo */
function juntarLinhas(textos) {
    const linhas = [];

    for (const item of textos) {
        const linha = linhas.find(outra => Math.abs(outra[0].y - item.y) < 3);

        if (linha) {
            linha.push(item);
        } else {
            linhas.push([item]);
        }
    }

    return linhas.sort((a, b) => b[0].y - a[0].y).map(linha => linha.sort((a, b) => a.x - b.x));
}

/* "LOJA DA ESQUINA" vira "Loja Da Esquina" */
function arrumarNome(texto) {
    return texto.trim().slice(0, 40).toLowerCase().replace(/(^|\s)\S/g, letra => letra.toUpperCase());
}

const EH_PARCELA = /^(.*?)\s*PARC\D*(\d+)\/(\d+)/i;
const EH_CATEGORIA = /^[A-ZÀ-Ú][a-zà-ú]/;
const SALDO_ANTERIOR = 'Saldo anterior';

/* Lê a lista de compras. O banco escreve o nome da categoria e, abaixo, as compras dela.
   Só vale se a soma de tudo for igual ao total da fatura */
function interpretarCompras(linhas, total) {
    const centavos = {};
    const parcelas = [];
    let categoria = null;

    for (const linha of linhas) {
        const textos = linha.map(item => item.texto);
        const valor = textos.length > 1 && EH_DINHEIRO.test(textos[textos.length - 1])
            ? lerValor(textos[textos.length - 1])
            : null;

        if (textos.includes('Descrição')) {
            categoria = SALDO_ANTERIOR;
        } else if (textos[0] === 'Total da Fatura') {
            break;
        } else if (categoria && valor !== null) {
            const parcela = textos.map(texto => texto.match(EH_PARCELA)).find(Boolean);
            centavos[categoria] = (centavos[categoria] || 0) + Math.round(valor * 100);

            if (parcela) {
                parcelas.push({ nome: arrumarNome(parcela[1]) || 'Parcela', valor, faltam: parcela[3] - parcela[2] });
            }
        } else if (categoria && textos.length === 1 && EH_CATEGORIA.test(textos[0]) && !/\d/.test(textos[0])) {
            categoria = textos[0] === 'Pagamentos/Créditos' ? SALDO_ANTERIOR : textos[0];
        }
    }

    const soma = Object.values(centavos).reduce((a, b) => a + b, 0);

    if (soma !== Math.round(total * 100)) {
        return { categorias: null, parcelas: [] };
    }

    /* Saldo anterior já pago dá zero e não precisa aparecer */
    const categorias = Object.fromEntries(Object.entries(centavos)
        .filter(([, valor]) => valor !== 0)
        .map(([nome, valor]) => [nome, valor / 100]));

    return { categorias, parcelas };
}

/* Só aceita o total se ele aparecer igual em dois lugares da fatura */
function interpretarOurocard(textos) {
    if (!textos.some(item => item.texto.includes('OUROCARD'))) {
        throw new ErroDaFatura('Por enquanto só leio faturas Ourocard. Digite o valor.');
    }

    const noResumo = acharNaLinha(textos, 'Total');
    const noTopo = acharAbaixo(textos, 'Valor', EH_DINHEIRO);
    const data = acharAbaixo(textos, 'Vencimento', EH_DATA);
    const total = noResumo ? lerValor(noResumo.texto) : NaN;

    if (!noTopo || !(total >= 0) || total !== lerValor(noTopo.texto)) {
        throw new ErroDaFatura('Não consegui confirmar o total. Confira na fatura e digite o valor.');
    }

    return { total, vencimento: data ? data.texto : null };
}

async function lerFatura(arquivo) {
    const leitor = await carregarLeitor();
    const tarefa = leitor.getDocument({ data: await arquivo.arrayBuffer(), verbosity: 0 });

    try {
        const documento = await tarefa.promise;
        const fatura = interpretarOurocard(await lerTextos(await documento.getPage(1)));
        const linhas = [];

        for (let numero = 2; numero <= documento.numPages; numero++) {
            linhas.push(...juntarLinhas(await lerTextos(await documento.getPage(numero))));
        }

        return { ...fatura, ...interpretarCompras(linhas, fatura.total) };
    } finally {
        /* Libera a memória e esquece o arquivo */
        await tarefa.destroy();
    }
}

function explicarErro(erro) {
    if (erro instanceof ErroDaFatura) {
        return erro.message;
    }

    if (erro.name === 'PasswordException') {
        return 'Este PDF pede senha, e ainda não sei abrir. Digite o valor.';
    }

    return 'Não consegui ler este arquivo. Digite o valor.';
}

/* Botão "Ler do PDF", na tela Atualizar */
const campoFatura = document.querySelector('#campo-fatura');
const arquivoFatura = document.querySelector('#arquivo-fatura');
const avisoFatura = document.querySelector('#aviso-fatura');
const botaoFatura = document.querySelector('#ler-fatura');

/* Avisa se a fatura é de um mês e o formulário está em outro */
function compararMes(vencimento) {
    const [, , mes, ano] = vencimento.match(EH_DATA);
    const daFatura = paraNumero(ano + '-' + mes);

    if (ano + '-' + mes === mesEscolhido.value) {
        return ' Confira antes de unir.';
    }

    return ' Atenção: o mês escolhido não é ' + nomeCompleto(daFatura) + '.';
}

async function preencherFatura() {
    const arquivo = arquivoFatura.files[0];

    if (!arquivo) {
        return;
    }

    botaoFatura.disabled = true;
    avisoFatura.textContent = 'Lendo a fatura neste aparelho…';

    try {
        const { total, vencimento, categorias, parcelas } = await lerFatura(arquivo);
        const quantas = categorias ? guardarSugestoes(parcelas, vencimento) : 0;
        campoFatura.value = escreverValor(total);
        campoFatura.dispatchEvent(new Event('input', { bubbles: true }));
        categoriasDoMes = categorias;
        avisoFatura.textContent = 'Total de ' + emReais.format(total)
            + (vencimento ? ', vence em ' + vencimento + '.' + compararMes(vencimento) : '. Confira antes de unir.')
            + (categorias ? '' : ' Não consegui separar por categoria.')
            + (quantas ? ' Há parcelas para conferir em Próximo mês.' : '');
    } catch (erro) {
        avisoFatura.textContent = explicarErro(erro);
    }

    arquivoFatura.value = '';
    botaoFatura.disabled = false;
}

botaoFatura.addEventListener('click', () => arquivoFatura.click());
arquivoFatura.addEventListener('change', preencherFatura);

/* Parcelas da fatura viram sugestões em Próximo mês. Só entram se a pessoa quiser */
const CHAVE_SUGESTOES = 'una-sugestoes';
const formSugestoes = document.querySelector('#form-sugestoes');

function lerSugestoes() {
    const sugestoes = JSON.parse(localStorage.getItem(CHAVE_SUGESTOES)) || [];
    return sugestoes.filter(conta => paraNumero(conta.ultimo) > mesAtual());
}

/* Deixa de fora as que já estão na lista. Devolve quantas são novas */
function guardarSugestoes(parcelas, vencimento) {
    if (!vencimento) {
        return 0;
    }

    const [, , mes, ano] = vencimento.match(EH_DATA);
    const daFatura = paraNumero(ano + '-' + mes);
    const naLista = lerContas();
    const novas = [];

    for (const { nome, valor, faltam } of parcelas) {
        const conta = { nome, valor, ultimo: paraNome(daFatura + faltam), cartao: true };
        const igual = naLista.findIndex(outra => outra.ultimo === conta.ultimo && Math.abs(outra.valor - valor) < 0.05);

        if (igual >= 0) {
            naLista.splice(igual, 1);
        } else if (faltam > 0 && daFatura + faltam > mesAtual()) {
            novas.push(conta);
        }
    }

    localStorage.setItem(CHAVE_SUGESTOES, JSON.stringify(novas));
    mostrarProximo();
    return novas.length;
}

function mostrarSugestoes() {
    const sugestoes = lerSugestoes();

    document.querySelector('#cartao-sugestoes').hidden = sugestoes.length === 0;
    document.querySelector('#valor-sugestoes').textContent = sugestoes.length + (sugestoes.length === 1 ? ' nova' : ' novas');
    document.querySelector('#lista-sugestoes').replaceChildren(...sugestoes.map((conta, i) => {
        const linha = criar('label', 'linha', '');
        const nome = criar('span', 'conta-nome', conta.nome);
        const marca = criar('input', 'marca', '');

        marca.type = 'checkbox';
        marca.name = 'parcela';
        marca.value = i;
        marca.checked = true;
        nome.append(criar('small', '', explicarPrazo(conta)));
        linha.append(marca, nome, criar('strong', 'conta-valor', emReais.format(conta.valor)));
        return linha;
    }));
}

formSugestoes.addEventListener('submit', evento => {
    evento.preventDefault();
    const sugestoes = lerSugestoes();
    const marcadas = new FormData(formSugestoes).getAll('parcela').map(i => sugestoes[i]);

    salvarContas([...lerContas(), ...marcadas]);
    localStorage.removeItem(CHAVE_SUGESTOES);
    mostrarProximo();
});

document.querySelector('#recusar-sugestoes').addEventListener('click', () => {
    localStorage.removeItem(CHAVE_SUGESTOES);
    mostrarProximo();
});
