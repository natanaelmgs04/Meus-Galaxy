const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');

const app = express();
const port = process.env.PORT || 3001;

const produtoPath = path.join(__dirname, 'produtos.json');
const publicDir = path.join(__dirname, 'public');
const cacheDir = path.join(__dirname, '.cache', 'img');

app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// ---------------------------------------------------------------------------
// Arquivos estáticos e bibliotecas (servidas localmente, sem depender de CDN)
// ---------------------------------------------------------------------------
// HTML/CSS/JS revalidam sempre (ETag); vídeos ficam em cache
app.use(express.static(publicDir, {
    extensions: ['html'],
    setHeaders(res, file) {
        res.setHeader('Cache-Control', /\.(mp4|svg|png|jpe?g|webp)$/i.test(file) ? 'public, max-age=86400' : 'no-cache');
    }
}));
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules/three'), { maxAge: '7d' }));
app.use('/vendor/gsap', express.static(path.join(__dirname, 'node_modules/gsap'), { maxAge: '7d' }));
app.use('/vendor/lenis', express.static(path.join(__dirname, 'node_modules/lenis/dist'), { maxAge: '7d' }));

// ---------------------------------------------------------------------------
// Dados
// ---------------------------------------------------------------------------
function lerProdutos() {
    try {
        const data = fs.readFileSync(produtoPath, 'utf-8');
        const lista = JSON.parse(data);
        return Array.isArray(lista) ? lista : [];
    } catch (erro) {
        console.error('Não foi possível ler produtos.json:', erro.message);
        return [];
    }
}

// Escrita atômica: grava num arquivo temporário e renomeia (não corrompe o JSON)
function salvarDados(produtos) {
    const tmp = produtoPath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(produtos, null, 2));
    fs.renameSync(tmp, produtoPath);
}

function slugify(texto) {
    return String(texto)
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// Aceita "1299.99", "1.299,99", "1299,99", "R$ 1.299,99"
function parsePreco(valor) {
    if (typeof valor === 'number') return valor;
    let s = String(valor ?? '').replace(/[^\d.,-]/g, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    const n = Number.parseFloat(s);
    return Number.isFinite(n) ? n : NaN;
}

function categoria(nome) {
    const n = String(nome).toLowerCase();
    if (/book|notebook|laptop/.test(n)) return 'laptop';
    if (/\btab\b|tablet/.test(n)) return 'tablet';
    if (/buds|fone|earbud/.test(n)) return 'buds';
    if (/\bfit\b|watch|rel[oó]gio|pulseira/.test(n)) return 'band';
    if (/\btv\b|qled|oled|televis/.test(n)) return 'tv';
    if (/lava|seca|washer|m[aá]quina de lavar/.test(n)) return 'washer';
    if (/galaxy (s|a|m|z)|flip|fold|celular|smartphone|phone/.test(n)) return 'phone';
    return 'generic';
}

function normalizar(p) {
    const preco = parsePreco(p['preço'] ?? p.preco);
    const quantidade = Number.parseInt(p.quantidade, 10);
    return {
        id: slugify(p.nome),
        nome: p.nome,
        preco: Number.isFinite(preco) ? preco : 0,
        quantidade: Number.isFinite(quantidade) ? quantidade : 0,
        url_foto: p.url_foto || '',
        foto: p.url_foto ? '/img?url=' + encodeURIComponent(p.url_foto) : '',
        categoria: categoria(p.nome)
    };
}

function encontrarIndice(produtos, nome) {
    const alvo = String(nome ?? '').trim().toLowerCase();
    const alvoSlug = slugify(alvo);
    return produtos.findIndex(p => p.nome.toLowerCase() === alvo || slugify(p.nome) === alvoSlug);
}

// Valida e monta o registro no MESMO formato do JSON original
function validar(dados, { parcial = false } = {}) {
    const erros = [];
    const saida = {};

    if (!parcial || dados.nome !== undefined) {
        const nome = String(dados.nome ?? '').trim().replace(/\s+/g, ' ');
        if (nome.length < 2 || nome.length > 80) erros.push('O nome deve ter entre 2 e 80 caracteres.');
        saida.nome = nome;
    }
    const precoBruto = dados['preço'] ?? dados.preco;
    if (!parcial || precoBruto !== undefined) {
        const preco = parsePreco(precoBruto);
        if (!Number.isFinite(preco) || preco < 0) erros.push('Informe um preço válido (ex.: 1299,90).');
        else saida['preço'] = preco.toFixed(2);
    }
    if (!parcial || dados.quantidade !== undefined) {
        const q = Number.parseInt(dados.quantidade, 10);
        if (!Number.isInteger(q) || q < 0) erros.push('A quantidade deve ser um número inteiro maior ou igual a 0.');
        else saida.quantidade = String(q);
    }
    if (dados.url_foto !== undefined) {
        const url = String(dados.url_foto).trim();
        if (url && !/^https?:\/\/\S+$/i.test(url)) erros.push('A URL da imagem deve começar com http:// ou https://');
        saida.url_foto = url;
    } else if (!parcial) {
        saida.url_foto = '';
    }
    return { erros, saida };
}

// ---------------------------------------------------------------------------
// Operações (usadas pela API JSON e pelas rotas antigas de formulário)
// ---------------------------------------------------------------------------
function adicionar(dados) {
    const { erros, saida } = validar(dados);
    if (erros.length) return { status: 400, erro: erros.join(' ') };
    const produtos = lerProdutos();
    if (encontrarIndice(produtos, saida.nome) !== -1) return { status: 409, erro: 'Já existe um produto com esse nome.' };
    const registro = { nome: saida.nome, 'preço': saida['preço'], quantidade: saida.quantidade, url_foto: saida.url_foto };
    produtos.push(registro);
    salvarDados(produtos);
    return { status: 201, produto: normalizar(registro) };
}

function atualizar(nomeAtual, dados) {
    const produtos = lerProdutos();
    const i = encontrarIndice(produtos, nomeAtual);
    if (i === -1) return { status: 404, erro: 'Produto não encontrado.' };
    // remove campos vazios: o usuário só altera o que preencher
    const limpos = {};
    for (const [k, v] of Object.entries(dados)) {
        if (v !== undefined && v !== null && String(v).trim() !== '') limpos[k] = v;
    }
    if (dados.url_foto !== undefined) limpos.url_foto = dados.url_foto; // permite apagar a foto
    const { erros, saida } = validar(limpos, { parcial: true });
    if (erros.length) return { status: 400, erro: erros.join(' ') };
    if (saida.nome && saida.nome.toLowerCase() !== produtos[i].nome.toLowerCase()) {
        const dup = encontrarIndice(produtos, saida.nome);
        if (dup !== -1 && dup !== i) return { status: 409, erro: 'Já existe outro produto com esse nome.' };
    }
    produtos[i] = { ...produtos[i], ...saida };
    salvarDados(produtos);
    return { status: 200, produto: normalizar(produtos[i]) };
}

function excluir(nome) {
    const produtos = lerProdutos();
    const i = encontrarIndice(produtos, nome);
    if (i === -1) return { status: 404, erro: 'Produto não encontrado.' };
    const [removido] = produtos.splice(i, 1);
    salvarDados(produtos);
    return { status: 200, produto: normalizar(removido) };
}

// ---------------------------------------------------------------------------
// API JSON
// ---------------------------------------------------------------------------
app.get('/api/produtos', (req, res) => {
    let lista = lerProdutos().map(normalizar);
    const { q, quantidade } = req.query;
    if (q) {
        const termo = slugify(q);
        lista = lista.filter(p => p.id.includes(termo));
    }
    if (quantidade !== undefined && quantidade !== '') {
        const qtd = Number.parseInt(quantidade, 10);
        if (Number.isInteger(qtd)) lista = lista.filter(p => p.quantidade === qtd);
    }
    res.json(lista);
});

app.get('/api/produtos/:nome', (req, res) => {
    const produtos = lerProdutos();
    const i = encontrarIndice(produtos, req.params.nome);
    if (i === -1) return res.status(404).json({ erro: 'Produto não encontrado.' });
    res.json(normalizar(produtos[i]));
});

app.post('/api/produtos', (req, res) => {
    const r = adicionar(req.body || {});
    res.status(r.status).json(r);
});

app.put('/api/produtos/:nome', (req, res) => {
    const r = atualizar(req.params.nome, req.body || {});
    res.status(r.status).json(r);
});

app.delete('/api/produtos/:nome', (req, res) => {
    const r = excluir(req.params.nome);
    res.status(r.status).json(r);
});

// ---------------------------------------------------------------------------
// Proxy de imagens com cache em disco
// Deixa as fotos externas na mesma origem (necessário para texturas WebGL)
// e o site continua mostrando as fotos mesmo se o link original ficar lento.
// ---------------------------------------------------------------------------
fs.mkdirSync(cacheDir, { recursive: true });

function hostPermitido(urlStr) {
    try {
        const u = new URL(urlStr);
        if (!/^https?:$/.test(u.protocol)) return false;
        const h = u.hostname.toLowerCase();
        if (h === 'localhost' || h.endsWith('.local') || h === '0.0.0.0' || h === '[::1]') return false;
        if (/^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return false;
        return true;
    } catch {
        return false;
    }
}

app.get('/img', async (req, res) => {
    const url = String(req.query.url || '');
    if (!hostPermitido(url)) return res.status(400).send('URL inválida');

    const chave = crypto.createHash('sha1').update(url).digest('hex');
    const arquivo = path.join(cacheDir, chave);
    const meta = arquivo + '.json';

    if (fs.existsSync(arquivo) && fs.existsSync(meta)) {
        const { tipo } = JSON.parse(fs.readFileSync(meta, 'utf-8'));
        res.set('Content-Type', tipo);
        res.set('Cache-Control', 'public, max-age=604800');
        return res.sendFile(arquivo, { dotfiles: 'allow' });
    }

    try {
        const resposta = await fetch(url, {
            signal: AbortSignal.timeout(12000),
            headers: { 'User-Agent': 'Mozilla/5.0 (Orbita)', Accept: 'image/*' }
        });
        const tipo = resposta.headers.get('content-type') || '';
        if (!resposta.ok || !tipo.startsWith('image/')) return res.status(502).send('Imagem indisponível');
        const buffer = Buffer.from(await resposta.arrayBuffer());
        if (buffer.length > 8 * 1024 * 1024) return res.status(413).send('Imagem muito grande');
        fs.writeFileSync(arquivo, buffer);
        fs.writeFileSync(meta, JSON.stringify({ tipo, url }));
        res.set('Content-Type', tipo);
        res.set('Cache-Control', 'public, max-age=604800');
        res.send(buffer);
    } catch (erro) {
        res.status(504).send('Tempo esgotado ao buscar a imagem');
    }
});

// ---------------------------------------------------------------------------
// Páginas
// ---------------------------------------------------------------------------
app.get('/', (req, res) => res.sendFile(path.join(publicDir, 'index.html')));
app.get('/painel', (req, res) => res.sendFile(path.join(publicDir, 'painel.html')));
app.get('/produto', (req, res) => res.sendFile(path.join(publicDir, 'produto.html')));

// Rotas antigas: continuam funcionando e levam para as telas novas
app.get('/produtos', (req, res) => res.redirect('/#colecao'));
app.get('/adicionar-produto', (req, res) => res.redirect('/painel#adicionar'));
app.get('/atualizar-produto', (req, res) => res.redirect('/painel#atualizar'));
app.get('/excluir-produto', (req, res) => res.redirect('/painel#excluir'));
app.get('/buscar', (req, res) => res.redirect('/painel#buscar'));
app.get('/buscar/produto-Nome', (req, res) => {
    res.redirect('/produto?nome=' + encodeURIComponent(String(req.query.nome || '')));
});
app.get('/buscar/produto-quantidade', (req, res) => {
    res.redirect('/painel?quantidade=' + encodeURIComponent(String(req.query.quantidade || '')));
});

// Envio de formulário sem JavaScript (fallback)
function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function mensagemHtml(titulo, mensagem, tipo = 'success', voltarPara = '/painel') {
    const cor = tipo === 'success' ? '#4cc9f0' : '#f72585';
    return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(titulo)} · Órbita</title><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/css/main.css"></head>
<body class="page-message"><main class="message-card" style="--msg:${cor}">
<span class="eyebrow">${tipo === 'success' ? 'Tudo certo' : 'Algo deu errado'}</span>
<h1>${escapeHtml(titulo)}</h1><p>${escapeHtml(mensagem)}</p>
<a class="btn btn-primary" href="${escapeHtml(voltarPara)}">Voltar</a></main><footer><script src="/js/assinatura.js"></script></footer></body></html>`;
}

app.post('/adicionar-produto', (req, res) => {
    const r = adicionar(req.body || {});
    if (r.erro) return res.status(r.status).send(mensagemHtml('Não foi possível adicionar', r.erro, 'danger'));
    res.send(mensagemHtml('Produto adicionado', `"${r.produto.nome}" agora faz parte da sua galáxia.`));
});

app.post('/atualizar-produto', (req, res) => {
    const { nome, novoNome, novoPreço, novoPreco, novaQuantidade, novaUrl_foto } = req.body || {};
    const r = atualizar(nome, { nome: novoNome, 'preço': novoPreço ?? novoPreco, quantidade: novaQuantidade, url_foto: novaUrl_foto || undefined });
    if (r.erro) return res.status(r.status).send(mensagemHtml('Não foi possível atualizar', r.erro, 'danger'));
    res.send(mensagemHtml('Produto atualizado', `Os dados de "${r.produto.nome}" foram salvos.`));
});

app.post('/excluir-produto', (req, res) => {
    const r = excluir((req.body || {}).nome);
    if (r.erro) return res.status(r.status).send(mensagemHtml('Não foi possível excluir', r.erro, 'danger'));
    res.send(mensagemHtml('Produto excluído', `"${r.produto.nome}" foi removido.`));
});

app.use((req, res) => {
    res.status(404).send(mensagemHtml('Página não encontrada', 'Esse endereço não existe. Volte para o início.', 'danger', '/'));
});

app.listen(port, () => {
    console.log(`Servidor rodando em http://localhost:${port}`);
});
