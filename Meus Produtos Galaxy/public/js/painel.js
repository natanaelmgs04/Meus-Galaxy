// =============================================================================
// Painel de gestão: listar, buscar, adicionar, atualizar e excluir (CRUD)
// =============================================================================
import {
    gsap, initCommon, api, getProdutos, formatBRL, escapeHtml, CATEGORIAS, detectCategoria,
    fotoHtml, toast, lenis, reduceMotion
} from './common.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

initCommon();

const lista = $('#lista');
const inputQ = $('[data-q]');
const inputQtd = $('[data-qtd]');
const info = $('[data-info]');
const form = $('[data-form]');
const erroForm = $('[data-form-error]');

let produtos = [];
let modo = 'adicionar';
let nomeOriginal = null;
let excluindo = null;
let ultimoFoco = null;

const ICON = {
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'
};

const normalizar = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// ---------------------------------------------------------------------------
// Lista
// ---------------------------------------------------------------------------
async function carregar() {
    try {
        produtos = await getProdutos();
    } catch (e) {
        toast('Não foi possível carregar os produtos. O servidor está rodando?', 'erro');
        produtos = [];
    }
    atualizarResumo();
    render();
}

function atualizarResumo() {
    const valor = produtos.reduce((s, p) => s + p.preco * p.quantidade, 0);
    const unidades = produtos.reduce((s, p) => s + p.quantidade, 0);
    const top = [...produtos].sort((a, b) => b.preco - a.preco)[0];
    $('[data-s-itens]').textContent = produtos.length;
    $('[data-s-unidades]').textContent = unidades;
    $('[data-s-valor]').textContent = formatBRL(valor);
    $('[data-s-top]').textContent = top ? top.nome : '—';
    $('[data-s-top]').title = top ? `${top.nome} · ${formatBRL(top.preco)}` : '';
}

function filtrados() {
    const q = normalizar(inputQ.value.trim());
    const qtd = inputQtd.value.trim();
    return produtos.filter(p =>
        (!q || normalizar(p.nome).includes(q)) &&
        (qtd === '' || p.quantidade === Number(qtd))
    );
}

function render({ animar = true } = {}) {
    const itens = filtrados();
    const filtro = inputQ.value.trim() || inputQtd.value.trim();
    info.innerHTML = filtro
        ? `<b>${itens.length}</b> de ${produtos.length} produto(s) encontrados`
        : `<b>${produtos.length}</b> produto(s) cadastrados`;

    if (!produtos.length) {
        lista.innerHTML = `<div class="dash-empty"><strong>Nenhum produto cadastrado ainda.</strong>
            <span>Comece adicionando o primeiro item da sua coleção.</span>
            <button class="btn btn-primary" type="button" data-add>Adicionar produto</button></div>`;
        return;
    }
    if (!itens.length) {
        lista.innerHTML = `<div class="dash-empty"><strong>Nada encontrado.</strong>
            <span>Nenhum produto corresponde a essa busca.</span>
            <button class="btn btn-ghost" type="button" data-limpar>Limpar filtros</button></div>`;
        return;
    }
    lista.innerHTML = itens.map(p => {
        const cat = CATEGORIAS[p.categoria] || CATEGORIAS.generic;
        const nome = escapeHtml(p.nome);
        return `<article class="prow" style="--c:${cat.cor}" data-nome="${nome}">
            <div class="prow-photo">${fotoHtml(p)}</div>
            <div class="prow-name"><strong title="${nome}">${nome}</strong><span><span class="dot"></span>${cat.rotulo}</span></div>
            <div class="prow-price"><small>Preço</small>${formatBRL(p.preco)}</div>
            <div class="prow-qty"><small>Estoque</small><b>${p.quantidade}</b> un.</div>
            <div class="prow-actions">
                <a class="icon-btn" href="/produto?nome=${encodeURIComponent(p.nome)}" aria-label="Ver ${nome} em 3D" title="Ver em 3D">${ICON.eye}</a>
                <button class="icon-btn" type="button" data-edit aria-label="Editar ${nome}" title="Editar">${ICON.edit}</button>
                <button class="icon-btn danger" type="button" data-del aria-label="Excluir ${nome}" title="Excluir">${ICON.trash}</button>
            </div>
        </article>`;
    }).join('');
    if (animar && !reduceMotion) {
        gsap.from('.prow', { y: 24, opacity: 0, duration: 0.7, stagger: 0.04, ease: 'expo.out', clearProps: 'all' });
    }
}

let debounce;
inputQ.addEventListener('input', () => { clearTimeout(debounce); debounce = setTimeout(() => render({ animar: false }), 120); });
inputQtd.addEventListener('input', () => render({ animar: false }));

document.addEventListener('click', e => {
    if (e.target.closest('[data-add]')) return abrirSheet('adicionar');
    if (e.target.closest('[data-limpar]')) { inputQ.value = ''; inputQtd.value = ''; return render(); }
    const row = e.target.closest('.prow');
    const p = row && produtos.find(x => x.nome === row.dataset.nome);
    if (e.target.closest('[data-edit]') && p) return abrirSheet('atualizar', p);
    if (e.target.closest('[data-del]') && p) return abrirModal(p);
    if (e.target.closest('[data-close]')) fecharTudo();
    if (e.target.closest('[data-confirm-delete]')) confirmarExclusao();
});

$$('[data-view]').forEach(b => b.addEventListener('click', () => {
    $$('[data-view]').forEach(x => x.classList.toggle('is-active', x === b));
    lista.classList.toggle('is-grid', b.dataset.view === 'grid');
    try { localStorage.setItem('galaxy-view', b.dataset.view); } catch { /* sem storage */ }
}));
try {
    if (localStorage.getItem('galaxy-view') === 'grid') $('[data-view="grid"]').click();
} catch { /* sem storage */ }

// ---------------------------------------------------------------------------
// Gaveta (adicionar / atualizar)
// ---------------------------------------------------------------------------
function abrirSheet(m, p = null) {
    modo = m;
    nomeOriginal = p ? p.nome : null;
    ultimoFoco = document.activeElement;
    form.reset();
    erroForm.textContent = '';
    const editar = m === 'atualizar';
    $('[data-sheet-eyebrow]').textContent = editar ? 'Atualizar produto' : 'Novo produto';
    $('[data-sheet-title]').textContent = editar ? p.nome : 'Adicionar produto';
    $('[data-sheet-desc]').textContent = editar
        ? 'Altere o que quiser. Os campos já vêm preenchidos com os dados atuais.'
        : 'Preencha os dados. A pré-visualização atualiza enquanto você digita.';
    $('[data-submit]').textContent = editar ? 'Salvar alterações' : 'Adicionar produto';
    if (editar) {
        form.nome.value = p.nome;
        form['preço'].value = p.preco.toFixed(2).replace('.', ',');
        form.quantidade.value = p.quantidade;
        form.url_foto.value = p.url_foto;
    }
    preview();
    document.body.classList.add('sheet-open');
    lenis?.stop();
    setTimeout(() => form.nome.focus(), 350);
}

function fecharTudo() {
    document.body.classList.remove('sheet-open', 'modal-open');
    lenis?.start();
    excluindo = null;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    ultimoFoco?.focus?.();
}

window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && (document.body.classList.contains('sheet-open') || document.body.classList.contains('modal-open'))) fecharTudo();
});

function parsePreco(v) {
    let s = String(v).replace(/[^\d.,-]/g, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    return Number.parseFloat(s);
}

let previewTimer;
function preview() {
    const nome = form.nome.value.trim() || 'Nome do produto';
    const preco = parsePreco(form['preço'].value);
    const qtd = Number.parseInt(form.quantidade.value, 10);
    const cat = CATEGORIAS[detectCategoria(nome)] || CATEGORIAS.generic;
    $('[data-pv-nome]').textContent = nome;
    $('[data-pv-cat]').textContent = `Modelo 3D: ${cat.rotulo}`;
    $('[data-pv-meta]').textContent = `${formatBRL(Number.isFinite(preco) ? preco : 0)} · ${Number.isFinite(qtd) ? qtd : 0} un.`;
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => {
        const url = form.url_foto.value.trim();
        const foto = /^https?:\/\/\S+$/i.test(url) ? '/img?url=' + encodeURIComponent(url) : '';
        $('[data-pv-photo]').innerHTML = fotoHtml({ nome, foto });
    }, 350);
}
form.addEventListener('input', preview);

function validarCliente() {
    const nome = form.nome.value.trim();
    const preco = parsePreco(form['preço'].value);
    const qtd = Number(form.quantidade.value);
    const url = form.url_foto.value.trim();
    if (nome.length < 2) return ['nome', 'Informe o nome do produto (mínimo 2 caracteres).'];
    if (!Number.isFinite(preco) || preco < 0) return ['preço', 'Informe um preço válido, por exemplo 1.299,90.'];
    if (form.quantidade.value === '' || !Number.isInteger(qtd) || qtd < 0) return ['quantidade', 'A quantidade deve ser um número inteiro (0 ou mais).'];
    if (url && !/^https?:\/\/\S+$/i.test(url)) return ['url_foto', 'A URL da imagem deve começar com http:// ou https://'];
    return null;
}

form.addEventListener('submit', async e => {
    e.preventDefault();
    const erro = validarCliente();
    if (erro) {
        erroForm.textContent = erro[1];
        form[erro[0]].focus();
        gsap.fromTo(form[erro[0]], { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, 0.3)' });
        return;
    }
    erroForm.textContent = '';
    const dados = {
        nome: form.nome.value.trim(),
        'preço': form['preço'].value,
        quantidade: form.quantidade.value,
        url_foto: form.url_foto.value.trim()
    };
    const botao = $('[data-submit]');
    botao.disabled = true;
    try {
        if (modo === 'adicionar') {
            await api('/api/produtos', { method: 'POST', body: dados });
            toast(`“${dados.nome}” foi adicionado à coleção.`);
        } else {
            await api(`/api/produtos/${encodeURIComponent(nomeOriginal)}`, { method: 'PUT', body: dados });
            toast(`“${dados.nome}” foi atualizado.`);
        }
        fecharTudo();
        await carregar();
        destacar(dados.nome);
    } catch (err) {
        erroForm.textContent = err.message;
    } finally {
        botao.disabled = false;
    }
});

function destacar(nome) {
    const row = $$('.prow').find(r => r.dataset.nome === nome);
    if (!row) return;
    row.classList.add('is-highlight');
    const y = row.getBoundingClientRect().top + scrollY - innerHeight / 3;
    lenis ? lenis.scrollTo(y) : scrollTo({ top: y, behavior: 'smooth' });
    setTimeout(() => row.classList.remove('is-highlight'), 2600);
}

// ---------------------------------------------------------------------------
// Excluir
// ---------------------------------------------------------------------------
function abrirModal(p) {
    excluindo = p;
    ultimoFoco = document.activeElement;
    $('[data-modal-desc]').textContent = `“${p.nome}” será removido da coleção. Essa ação não pode ser desfeita.`;
    document.body.classList.add('modal-open');
    lenis?.stop();
    setTimeout(() => $('[data-confirm-delete]').focus(), 100);
}

async function confirmarExclusao() {
    if (!excluindo) return;
    const p = excluindo;
    const row = $$('.prow').find(r => r.dataset.nome === p.nome);
    try {
        await api(`/api/produtos/${encodeURIComponent(p.nome)}`, { method: 'DELETE' });
        fecharTudo();
        if (row && !reduceMotion) await gsap.to(row, { x: 60, opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, marginTop: -10, duration: 0.5, ease: 'power3.in' });
        toast(`“${p.nome}” foi excluído.`);
        await carregar();
    } catch (err) {
        fecharTudo();
        toast(err.message, 'erro');
    }
}

// ---------------------------------------------------------------------------
// Rotas antigas (#adicionar, #atualizar, #excluir, #buscar, ?quantidade=, ?editar=)
// ---------------------------------------------------------------------------
function rotaInicial() {
    const params = new URLSearchParams(location.search);
    if (params.has('quantidade')) inputQtd.value = params.get('quantidade');
    if (params.has('q')) inputQ.value = params.get('q');
    if (params.has('quantidade') || params.has('q')) render();
    const editar = params.get('editar');
    if (editar) {
        const p = produtos.find(x => x.nome.toLowerCase() === editar.toLowerCase());
        if (p) abrirSheet('atualizar', p);
    }
    rotaHash();
}

function rotaHash() {
    const hash = location.hash.slice(1);
    if (hash === 'adicionar') abrirSheet('adicionar');
    if (hash === 'buscar') setTimeout(() => inputQ.focus(), 300);
    if (hash === 'atualizar' || hash === 'excluir') {
        const sel = hash === 'atualizar' ? '[data-edit]' : '[data-del]';
        toast(hash === 'atualizar' ? 'Escolha um produto e toque no lápis para editar.' : 'Escolha um produto e toque na lixeira para excluir.');
        gsap.fromTo(sel, { scale: 1 }, { scale: 1.25, duration: 0.35, yoyo: true, repeat: 5, stagger: 0.04, ease: 'power2.inOut', delay: 0.6 });
    }
}

if (!reduceMotion) {
    gsap.from('.dash-head > *, .dash-stats .stat, .toolbar', { y: 30, opacity: 0, duration: 1, stagger: 0.07, ease: 'expo.out' });
}
carregar().then(rotaInicial);
window.addEventListener('hashchange', rotaHash);
