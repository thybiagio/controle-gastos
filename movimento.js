/* Movimento da Una: aqui ficam só as animações. As contas ficam no app.js */
const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

/* Troca de tela com um deslize. Lado 1 vem da direita, lado -1 vem da esquerda */
function deslizar(lado, mudar) {
    if (!document.startViewTransition || menosMovimento.matches) {
        mudar();
        return;
    }

    document.documentElement.style.setProperty('--sentido', lado);
    document.startViewTransition(mudar).ready.catch(() => {});
}

/* Leva um número do valor que está na tela até o novo, aos poucos */
const valoresNaTela = new Map();

function animar(elemento, destino, mostrar, duracao) {
    const anterior = valoresNaTela.get(elemento);
    const partida = anterior ? anterior.valor : 0;
    const vez = { valor: partida };
    valoresNaTela.set(elemento, vez);

    if (menosMovimento.matches || partida === destino) {
        vez.valor = destino;
        mostrar(destino);
        return;
    }

    const comeco = performance.now();

    function quadro(agora) {
        /* Se outro valor chegou no meio do caminho, esta animação para */
        if (valoresNaTela.get(elemento) !== vez) {
            return;
        }

        const tempo = Math.min(1, Math.max(0, (agora - comeco) / duracao));
        const suave = 1 - (1 - tempo) ** 3;
        vez.valor = tempo === 1 ? destino : partida + (destino - partida) * suave;
        mostrar(vez.valor);

        if (tempo < 1) {
            requestAnimationFrame(quadro);
        }
    }

    requestAnimationFrame(quadro);
}

/* Fecha uma janela suavemente. "inert" evita um segundo toque durante a saída */
async function fecharJanela(janela) {
    if (!menosMovimento.matches) {
        janela.inert = true;
        janela.classList.add('saindo');
        await janela.animate(
            [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(16px)' }],
            { duration: 220, easing: 'ease-in', fill: 'forwards' }
        ).finished;
    }

    janela.close();
    janela.getAnimations().forEach(animacao => animacao.cancel());
    janela.classList.remove('saindo');
    janela.inert = false;
}

/* Arrastar o dedo para o lado troca de tela */
let inicioDoToque = null;

document.addEventListener('touchstart', evento => {
    const toque = evento.touches[0];
    const naBorda = toque.clientX < 24 || toque.clientX > window.innerWidth - 24;
    const ocupado = evento.touches.length > 1 || evento.target.closest('input, dialog, nav');
    inicioDoToque = naBorda || ocupado ? null : { x: toque.clientX, y: toque.clientY };
}, { passive: true });

document.addEventListener('touchend', evento => {
    if (!inicioDoToque) {
        return;
    }

    const toque = evento.changedTouches[0];
    const andouX = toque.clientX - inicioDoToque.x;
    const andouY = toque.clientY - inicioDoToque.y;
    inicioDoToque = null;

    if (Math.abs(andouX) > 70 && Math.abs(andouX) > 2 * Math.abs(andouY)) {
        abrirVizinha(andouX < 0 ? 1 : -1);
    }
}, { passive: true });

/* Só na abertura do app o logo é escrito */
setTimeout(() => document.body.classList.remove('abrindo'), 1800);

/* Ícones que se expandem: o primeiro toque mostra o nome, o segundo faz a ação */
const acoes = document.querySelectorAll('.acao');

function expandirAcao(escolhida) {
    acoes.forEach(acao => {
        acao.classList.toggle('aberta', acao === escolhida);
        acao.setAttribute('aria-expanded', acao === escolhida);
    });
}

acoes.forEach(acao => {
    acao.addEventListener('click', evento => {
        if (!acao.classList.contains('aberta')) {
            /* Segura o toque aqui, para a ação só acontecer no próximo */
            evento.stopImmediatePropagation();
            expandirAcao(acao);
        }
    });
});

/* Tocar em qualquer outro lugar recolhe o nome */
document.addEventListener('click', () => expandirAcao(null));
