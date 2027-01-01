const telas = document.querySelectorAll('.tela');
const abas = document.querySelectorAll('.aba');

function abrirTela(nome) { 
    telas.forEach(tela => {
        tela.classList.toggle("ativa", tela.id === nome);
    });

    abas.forEach(aba => {
        const estaAtiva = aba.dataset.tela === nome;
        aba.classList.toggle("ativa", estaAtiva);
        aba.setAttribute("aria-current", estaAtiva ? "page" : "false");
    });

    window.scrollTo(0,0);
}

abas.forEach(aba => {
    aba.addEventListener('click', () => {
        abrirTela(aba.dataset.tela);
    });
});

abrirTela("inicio");

const formMes = document.querySelector('#form-mes');

formMes.addEventListener('submit', evento => {
    evento.preventDefault();
    salvarMes(mesEscolhido.value, lerFormulario());
    mostrarInicio();
    abrirTela('inicio');
});

const livrePrevia = document.querySelector('#livre-previa');
const emReais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function lerValor(texto) {
    const limpo = texto.replace(/\.(?=\d{3})/g, '').replace(',', '.');
    return Number(limpo) || 0;
}

function lerFormulario() {
    const mes = {};

    for (const [nome, texto] of new FormData(formMes)) {
        mes[nome] = lerValor(texto);
    }

    return mes;
}

function calcularLivre(mes) {
    return mes.salario - mes.guardado - mes.fixos - mes.fatura - mes.mercado - mes.outros;
}

formMes.addEventListener('input', () => {
    const livre = calcularLivre(lerFormulario());
    livrePrevia.textContent = emReais.format(livre);
});

/* Curva da Una: cada mês guardado é meia volta */
const NOMES_DOS_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/* Troca "2026-10" por um número, para ficar fácil andar de mês em mês */
function paraNumero(nome) {
    const [ano, mes] = nome.split('-').map(Number);
    return ano * 12 + mes - 1;
}

function paraNome(numero) {
    const ano = Math.floor(numero / 12);
    const mes = String(numero % 12 + 1).padStart(2, '0');
    return ano + '-' + mes;
}

function guardadoEm(meses, numero) {
    const mes = meses[paraNome(numero)];
    return mes ? mes.guardado : 0;
}

/* Conta para trás até achar um mês sem guardar. O mês atual ainda em aberto não corta */
function contarSequencia(meses, atual) {
    let numero = meses[paraNome(atual)] ? atual : atual - 1;
    let quantos = 0;

    while (guardadoEm(meses, numero) > 0) {
        quantos++;
        numero--;
    }

    return quantos;
}

function desenharCurva(meses, atual) {
    const primeiro = Math.min(atual, ...Object.keys(meses).map(paraNumero));
    const inicio = Math.max(primeiro, atual - 10);
    const doze = Array.from({ length: 12 }, (_, i) => inicio + i);
    const maior = Math.max(...doze.map(numero => guardadoEm(meses, numero)));
    let tracos = '';
    let outros = '';
    let voltas = 0;

    doze.forEach((numero, i) => {
        const x = 4 + i * 25;
        const meio = x + 12.5;
        const valor = guardadoEm(meses, numero);

        if (valor > 0) {
            const altura = 8 + 22 * valor / maior;

            if (voltas === 0) {
                tracos += ' M' + x + ' 36';
            }

            tracos += ' A12.5 ' + altura + ' 0 0 ' + (voltas % 2) + ' ' + (x + 25) + ' 36';
            voltas++;
        } else {
            const passou = numero < atual || meses[paraNome(numero)];
            voltas = 0;
            outros += passou
                ? '<circle cx="' + meio + '" cy="36" r="4"/>'
                : '<line class="futuro" x1="' + (meio - 6) + '" y1="36" x2="' + (meio + 6) + '" y2="36"/>';
        }

        const classe = numero === atual ? ' class="atual"' : '';
        outros += '<text' + classe + ' x="' + meio + '" y="90">' + NOMES_DOS_MESES[numero % 12][0] + '</text>';
    });

    const caminho = tracos ? '<path pathLength="1" d="' + tracos + '"/>' : '';
    document.querySelector('#curva').innerHTML = caminho + outros;
}

function mostrarCurva(meses) {
    const agora = new Date();
    const atual = agora.getFullYear() * 12 + agora.getMonth();
    const sequencia = contarSequencia(meses, atual);
    let proximo = atual;

    while (meses[paraNome(proximo)]) {
        proximo++;
    }

    const convite = 'Una mais um em ' + NOMES_DOS_MESES[proximo % 12] + '.';
    let frase = sequencia + ' meses unidos. ' + convite;

    if (Object.keys(meses).length === 0) {
        frase = 'Una o seu primeiro mês.';
    } else if (sequencia === 0) {
        frase = 'Recomeçar também conta. ' + convite;
    } else if (sequencia === 1) {
        frase = '1 mês guardado. ' + convite;
    }

    desenharCurva(meses, atual);
    document.querySelector('#frase').textContent = frase;
}

/* Meses salvos no aparelho */
const CHAVE = 'una-meses';
const mesEscolhido = document.querySelector('#mes-escolhido');
const totalGuardado = document.querySelector('#total-guardado');
const valorLivre = document.querySelector('#valor-livre');

function lerMeses() {
    return JSON.parse(localStorage.getItem(CHAVE)) || {};
}

function salvarMes(nome, mes) {
    const meses = lerMeses();
    meses[nome] = mes;
    localStorage.setItem(CHAVE, JSON.stringify(meses));
}

function mostrarInicio() {
    const meses = lerMeses();
    const nomes = Object.keys(meses).sort();
    let total = 0;

    for (const nome of nomes) {
        total += meses[nome].guardado;
    }

    const ultimo = meses[nomes[nomes.length - 1]];

    totalGuardado.textContent = emReais.format(total);
    valorLivre.textContent = emReais.format(ultimo ? calcularLivre(ultimo) : 0);
    mostrarCurva(meses);
}

const hoje = new Date();
const numeroDoMes = String(hoje.getMonth() + 1).padStart(2, '0');
mesEscolhido.value = hoje.getFullYear() + '-' + numeroDoMes;

mostrarInicio();



/* Traz de volta um mês já salvo */
function escreverValor(numero) {
    if (!numero) {
        return '';
    }

    return numero.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function preencherFormulario() {
    const mes = lerMeses()[mesEscolhido.value] || {};

    for (const campo of formMes.querySelectorAll('input[name]')) {
        campo.value = escreverValor(mes[campo.name]);
    }

    formMes.dispatchEvent(new Event('input'));
}

mesEscolhido.addEventListener('change', preencherFormulario);

preencherFormulario();


/* Backup: um arquivo com todos os meses */
const arquivoBackup = document.querySelector('#arquivo-backup');
const avisoBackup = document.querySelector('#aviso-backup');

async function fazerBackup() {
    const texto = JSON.stringify({ app: 'una', meses: lerMeses() }, null, 2);
    const dia = new Date().toLocaleDateString('pt-BR').replaceAll('/', '-');
    const arquivo = new File([texto], 'backup-una-' + dia + '.json', { type: 'application/json' });

    const noCelular = window.matchMedia('(pointer: coarse)').matches;

    if (noCelular && navigator.canShare && navigator.canShare({ files: [arquivo] })) {
        try {
            await navigator.share({ files: [arquivo] });
            avisoBackup.textContent = 'Backup pronto. Confira se o arquivo foi salvo.';
        } catch (erro) {
            avisoBackup.textContent = 'O backup não foi salvo.';
        }
        return;
    }

    const link = document.createElement('a');
    link.href = URL.createObjectURL(arquivo);
    link.download = arquivo.name;
    link.click();
    avisoBackup.textContent = 'Backup pronto. Confira nos seus downloads.';
}

function backupValido(dados) {
    if (!dados || dados.app !== 'una' || !dados.meses) {
        return false;
    }

    return Object.entries(dados.meses).every(([nome, mes]) => {
        const campos = ['guardado', 'salario', 'fixos', 'fatura', 'mercado', 'outros'];
        return /^\d{4}-\d{2}$/.test(nome) && mes && campos.every(campo => Number.isFinite(mes[campo]));
    });
}

async function restaurarBackup() {
    const arquivo = arquivoBackup.files[0];

    if (!arquivo) {
        return;
    }

    let dados = null;

    try {
        dados = JSON.parse(await arquivo.text());
    } catch (erro) {
        dados = null;
    }

    arquivoBackup.value = '';

    if (!backupValido(dados)) {
        avisoBackup.textContent = 'Este arquivo não é um backup da Una. Nada foi mudado.';
        return;
    }

    const quantos = Object.keys(dados.meses).length;

    if (!confirm('Trocar os dados deste aparelho pelos do backup? Meses no arquivo: ' + quantos)) {
        avisoBackup.textContent = 'Nada foi mudado.';
        return;
    }

    localStorage.setItem(CHAVE, JSON.stringify(dados.meses));
    mostrarInicio();
    preencherFormulario();
    avisoBackup.textContent = 'Backup restaurado.';
}

document.querySelector('#fazer-backup').addEventListener('click', fazerBackup);
document.querySelector('#restaurar-backup').addEventListener('click', () => arquivoBackup.click());
arquivoBackup.addEventListener('change', restaurarBackup);