/* Una sem internet: guarda no aparelho uma cópia completa de cada versão.
   A cada publicação, VERSAO muda junto com o "?v=" do index.html */
const VERSAO = 6;
const CAIXA = 'una-app-' + VERSAO;
const FONTE = 'https://fonts.googleapis.com/css2?family=Sora:wght@400;600&display=swap';
const ARQUIVOS = [
    'style.css?v=' + VERSAO,
    'movimento.js?v=' + VERSAO,
    'app.js?v=' + VERSAO,
    'manifest.webmanifest',
    'marca/una-icone.svg',
    'marca/una-icone-180.png'
];

/* Ou guarda tudo da mesma versão, ou não guarda nada e tenta na próxima vez */
async function guardarApp() {
    const pagina = await fetch('./', { cache: 'reload' });
    const html = await pagina.clone().text();

    if (!pagina.ok || !html.includes('app.js?v=' + VERSAO + '"')) {
        throw new Error('O site ainda está mudando de versão.');
    }

    const caixa = await caches.open(CAIXA);
    await caixa.addAll(ARQUIVOS.map(arquivo => new Request(arquivo, { cache: 'reload' })));
    await caixa.put('./', pagina);
    await guardarFonte(caixa);
}

/* A letra vem do Google. Se ela falhar, o app funciona com a letra do aparelho */
async function guardarFonte(caixa) {
    try {
        const resposta = await fetch(FONTE);
        const css = await resposta.clone().text();
        const letras = [...css.matchAll(/url\((https:[^)]+)\)/g)].map(achado => achado[1]);

        /* O mesmo arquivo serve para dois pesos. O Set tira os repetidos */
        await caixa.addAll([...new Set(letras)]);
        await caixa.put(FONTE, resposta);
    } catch (erro) {
        console.warn('A letra Sora não foi guardada.', erro);
    }
}

/* Apaga as cópias velhas da Una. A anterior fica, porque pode estar aberta */
async function apagarAntigas() {
    const nomes = await caches.keys();
    const antigas = nomes.filter(nome => nome.startsWith('una-app-')
        && Number(nome.replace('una-app-', '')) < VERSAO - 1);
    await Promise.all(antigas.map(nome => caches.delete(nome)));
}

/* Primeiro procura na cópia do aparelho. Só vai à internet se não achar */
async function responder(pedido) {
    const endereco = new URL(pedido.url);
    const raiz = new URL('./', self.location).pathname;
    const ehPagina = pedido.mode === 'navigate'
        && [raiz, raiz + 'index.html'].includes(endereco.pathname);

    const caixa = await caches.open(CAIXA);
    const guardado = await caixa.match(ehPagina ? './' : pedido);
    return guardado || await caches.match(pedido) || fetch(pedido);
}

self.addEventListener('install', evento => {
    self.skipWaiting();
    evento.waitUntil(guardarApp());
});

self.addEventListener('activate', evento => {
    evento.waitUntil(apagarAntigas());
});

self.addEventListener('fetch', evento => {
    if (evento.request.method === 'GET') {
        evento.respondWith(responder(evento.request));
    }
});
