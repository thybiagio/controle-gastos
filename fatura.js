/* Leitura da fatura em PDF. Tudo acontece neste aparelho: o arquivo não é
   enviado nem guardado. A pasta "leitor" é o pdf.js 6.5.438, da Mozilla */

/* Erro com uma frase pronta para mostrar na tela */
class ErroDaFatura extends Error {}

/* O leitor é grande, então só é carregado quando alguém escolhe um PDF */
async function carregarLeitor() {
    const leitor = await import('./leitor/pdf.min.mjs');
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
        return interpretarOurocard(await lerTextos(await documento.getPage(1)));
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
        const { total, vencimento } = await lerFatura(arquivo);
        campoFatura.value = escreverValor(total);
        campoFatura.dispatchEvent(new Event('input', { bubbles: true }));
        avisoFatura.textContent = 'Total de ' + emReais.format(total)
            + (vencimento ? ', vence em ' + vencimento + '.' + compararMes(vencimento) : '. Confira antes de unir.');
    } catch (erro) {
        avisoFatura.textContent = explicarErro(erro);
    }

    arquivoFatura.value = '';
    botaoFatura.disabled = false;
}

botaoFatura.addEventListener('click', () => arquivoFatura.click());
arquivoFatura.addEventListener('change', preencherFatura);
mesEscolhido.addEventListener('change', () => {
    avisoFatura.textContent = '';
});
