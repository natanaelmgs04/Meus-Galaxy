// =============================================================================
// Visualizador 3D individual: girar, aproximar, trocar cor e animar o produto
// =============================================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Stage, damp } from './stage.js';
import { makeProduct } from './models.js';
import { gsap, initNav, initMagnetic, getProdutos, formatBRL, escapeHtml, CATEGORIAS, reduceMotion } from './common.js';

const $ = (s, r = document) => r.querySelector(s);
initNav();

const ANIMADOS = new Set(['laptop', 'buds', 'tv', 'washer']);
const ROTULO_ANIM = { laptop: 'Abrir / fechar', buds: 'Abrir estojo', tv: 'Ligar / desligar', washer: 'Centrifugar' };

async function main() {
    const alvo = new URLSearchParams(location.search).get('nome') || '';
    let produtos = [];
    try { produtos = await getProdutos(); } catch { /* servidor fora */ }
    const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const idx = produtos.findIndex(p => norm(p.nome) === norm(alvo) || p.id === norm(alvo).replace(/[^a-z0-9]+/g, '-'));

    if (idx === -1) return naoEncontrado(alvo, produtos);
    const p = produtos[idx];
    const cat = CATEGORIAS[p.categoria] || CATEGORIAS.generic;

    // painel de informações
    document.title = `${p.nome} · Meus Produtos Galaxy`;
    document.documentElement.style.setProperty('--chapter', cat.cor);
    document.documentElement.style.setProperty('--c', cat.cor);
    $('[data-cat]').textContent = cat.rotulo;
    $('[data-nome]').textContent = p.nome;
    $('[data-desc]').textContent = cat.frase;
    $('[data-preco]').textContent = formatBRL(p.preco);
    $('[data-chips]').innerHTML = [`${p.quantidade} em estoque`, ...cat.chips].map(c => `<li>${escapeHtml(c)}</li>`).join('');
    const enc = encodeURIComponent(p.nome);
    $('[data-actions]').innerHTML = `
        <a class="btn btn-primary btn-small" href="/painel?editar=${enc}" data-magnetic="0.2">Editar produto</a>
        <a class="btn btn-ghost btn-small" href="/painel?q=${enc}">Ver no painel</a>`;
    const prev = produtos[(idx - 1 + produtos.length) % produtos.length];
    const next = produtos[(idx + 1) % produtos.length];
    $('[data-prev]').href = `/produto?nome=${encodeURIComponent(prev.nome)}`;
    $('[data-prev]').title = prev.nome;
    $('[data-next]').href = `/produto?nome=${encodeURIComponent(next.nome)}`;
    $('[data-next]').title = next.nome;

    // palco 3D
    const canvas = $('.viewer-canvas');
    let stage;
    try {
        stage = new Stage(canvas, { fov: 32, z: 7.5 });
    } catch (e) {
        canvas.remove();
        $('.viewer-controls').remove();
        $('[data-desc]').insertAdjacentHTML('afterend', `<div class="top-photo" style="width:200px;height:200px">${p.foto ? `<img src="${escapeHtml(p.foto)}" alt="">` : ''}</div>`);
        return;
    }
    const { holder, model } = makeProduct(p, { video: $('.viewer-bg video') });
    stage.scene.add(holder);

    // desloca o enquadramento para o modelo ficar ao lado do texto
    const enquadrar = () => {
        const w = stage.width, h = stage.height;
        if (w >= 768) stage.camera.setViewOffset(w, h, -w * 0.18, 0, w, h);
        else stage.camera.setViewOffset(w, h, 0, h * 0.2, w, h);
        holder.scale.setScalar(w >= 768 ? 1.35 : 0.95);
    };
    enquadrar();
    window.addEventListener('resize', enquadrar);

    const controls = new OrbitControls(stage.camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 3.5;
    controls.maxDistance = 12;
    controls.autoRotate = !reduceMotion;
    controls.autoRotateSpeed = 1.2;
    controls.target.set(0, 0, 0);
    const camInicial = stage.camera.position.clone();

    // cores
    const swWrap = $('[data-swatches]');
    const swLabel = $('[data-swatch-label]');
    const hex = n => '#' + n.toString(16).padStart(6, '0');
    if (model.variants.length > 1) {
        swWrap.innerHTML = model.variants.map((v, i) => `<button type="button" class="swatch${i ? '' : ' is-active'}" role="radio" aria-checked="${!i}"
            aria-label="${escapeHtml(v.nome)}" style="--sw:${hex(v.c ?? v.back ?? 0x888888)}" data-sw="${i}"></button>`).join('');
        swLabel.textContent = `Cor: ${model.variants[0].nome}`;
        swWrap.addEventListener('click', e => {
            const b = e.target.closest('[data-sw]');
            if (!b) return;
            const i = Number(b.dataset.sw);
            model.setVariant(i);
            swWrap.querySelectorAll('.swatch').forEach(s => { s.classList.toggle('is-active', s === b); s.setAttribute('aria-checked', String(s === b)); });
            swLabel.textContent = `Cor: ${model.variants[i].nome}`;
            gsap.fromTo(holder.rotation, { y: holder.rotation.y - 0.6 }, { y: holder.rotation.y, duration: 1.2, ease: 'expo.out' });
        });
    } else {
        swLabel.parentElement.remove();
    }

    // animação própria do produto (abrir tampa, ligar TV...)
    const anim = { v: 0, alvo: ANIMADOS.has(p.categoria) ? 0.85 : 0 };
    const btnAnim = $('[data-ctl="animate"]');
    if (!ANIMADOS.has(p.categoria)) btnAnim.remove();
    else $('[data-anim-label]').textContent = ROTULO_ANIM[p.categoria];

    $('.viewer-controls').addEventListener('click', e => {
        const b = e.target.closest('[data-ctl]');
        if (!b) return;
        if (b.dataset.ctl === 'rotate') {
            controls.autoRotate = !controls.autoRotate;
            b.classList.toggle('is-active', controls.autoRotate);
            b.setAttribute('aria-pressed', String(controls.autoRotate));
        }
        if (b.dataset.ctl === 'animate') {
            anim.alvo = anim.alvo > 0.5 ? 0 : 1;
            b.classList.toggle('is-active', anim.alvo > 0.5);
            b.setAttribute('aria-pressed', String(anim.alvo > 0.5));
        }
        if (b.dataset.ctl === 'reset') {
            gsap.to(stage.camera.position, { x: camInicial.x, y: camInicial.y, z: camInicial.z, duration: 1.2, ease: 'expo.inOut' });
        }
    });

    stage.onFrame((t, dt) => {
        controls.update();
        anim.v = damp(anim.v, anim.alvo, 2.2, dt);
        model.animate(anim.v);
        model.tick(t, dt);
        holder.position.y = Math.sin(t * 0.9) * 0.05;
    });

    // entrada
    if (!reduceMotion) {
        gsap.from(holder.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 1.6, ease: 'expo.out', delay: 0.1 });
        gsap.from(holder.rotation, { y: -Math.PI * 1.2, duration: 2.2, ease: 'expo.out' });
        gsap.from('.viewer-panel > *', { y: 30, opacity: 0, duration: 1, stagger: 0.07, ease: 'expo.out', delay: 0.2 });
        gsap.from('.viewer-controls, .viewer-nav', { y: 30, opacity: 0, duration: 1, ease: 'expo.out', delay: 0.6 });
    }
    initMagnetic();

    // setas do teclado navegam entre produtos
    window.addEventListener('keydown', e => {
        if (e.target.closest('input, textarea')) return;
        if (e.key === 'ArrowLeft') location.href = $('[data-prev]').href;
        if (e.key === 'ArrowRight') location.href = $('[data-next]').href;
    });
}

function naoEncontrado(alvo, produtos) {
    $('.viewer-controls')?.remove();
    $('.viewer-nav')?.remove();
    $('.viewer-hint')?.remove();
    $('.viewer-canvas')?.remove();
    const sugestoes = produtos.slice(0, 4).map(p => `<li><a href="/produto?nome=${encodeURIComponent(p.nome)}">${escapeHtml(p.nome)}</a></li>`).join('');
    $('.viewer-panel').innerHTML = `
        <a class="viewer-back" href="/#colecao">← Voltar para a coleção</a>
        <p class="eyebrow">Produto não encontrado</p>
        <h1 class="viewer-name">${alvo ? `“${escapeHtml(alvo)}” não está na coleção` : 'Nenhum produto informado'}</h1>
        <p class="chapter-desc">Confira o nome ou escolha um destes:</p>
        <ul class="chapter-chips">${sugestoes}</ul>
        <div class="viewer-actions"><a class="btn btn-primary btn-small" href="/painel#buscar">Buscar no painel</a></div>`;
    gsap.from('.viewer-panel > *', { y: 30, opacity: 0, duration: 1, stagger: 0.07, ease: 'expo.out' });
}

main();
