// =============================================================================
// Página inicial: hero em órbita, vitrine 3D guiada pelo scroll, coleção e números
// =============================================================================
import * as THREE from 'three';
import { Stage, damp } from './stage.js';
import { makeProduct } from './models.js';
import {
    gsap, ScrollTrigger, initCommon, initReveals, initTilt, initMagnetic, getProdutos, formatBRL, escapeHtml,
    CATEGORIAS, splitChars, splitWords, countUp, fotoHtml, reduceMotion, isTouch, lenis
} from './common.js';

const $ = (s, r = document) => r.querySelector(s);
const TAU = Math.PI * 2;
const HINTS = {
    laptop: 'Role para abrir a tampa', buds: 'Role para abrir o estojo', tv: 'Role para ligar a TV',
    washer: 'Role para centrifugar', phone: 'Role para girar o aparelho', tablet: 'Role para girar o tablet',
    band: 'Role para girar a pulseira', generic: 'Role para girar'
};
const pad = n => String(n).padStart(2, '0');
const produtoUrl = p => `/produto?nome=${encodeURIComponent(p.nome)}`;

initCommon();

// ---------------------------------------------------------------------------
// Loader
// ---------------------------------------------------------------------------
const loaderCount = $('[data-loader-count]');
const prog = { v: 0 };
function bump(v) {
    gsap.to(prog, { v, duration: 0.7, ease: 'power2.out', overwrite: true, onUpdate: () => { loaderCount.textContent = Math.round(prog.v); } });
}
gsap.to('.loader-word span', { opacity: 1, y: 0, stagger: 0.06, duration: 0.8, ease: 'expo.out' });

const heroVideo = $('.hero-video');
const videoPronto = new Promise(res => {
    if (heroVideo.readyState >= 2) return res();
    heroVideo.addEventListener('loadeddata', res, { once: true });
    setTimeout(res, 3500);
});
const fontes = Promise.race([
    Promise.all([document.fonts.load('600 100px Poppins'), document.fonts.load('800 100px Poppins')]),
    new Promise(r => setTimeout(r, 2500))
]).then(() => bump(30));

// ---------------------------------------------------------------------------
// Inicialização
// ---------------------------------------------------------------------------
async function main() {
    let produtos = [];
    try {
        produtos = await getProdutos();
    } catch {
        produtos = [];
    }
    bump(55);
    await fontes;

    preencherHero(produtos);
    montarMarquee(produtos);
    montarVitrine(produtos);
    montarColecao(produtos);
    montarNumeros(produtos);

    let palco = null;
    try {
        palco = montarPalco(produtos);
        window.__palco = palco; // útil para depurar no console
    } catch (erro) {
        console.warn('WebGL indisponível, usando fotos.', erro);
        document.body.classList.add('no-webgl');
    }
    bump(85);
    await videoPronto;
    bump(100);

    initReveals();
    initTilt();
    initMagnetic();
    animacoesDeScroll(produtos, palco);
    await new Promise(r => setTimeout(r, 750));
    sairDoLoader(palco);
}

function sairDoLoader(palco) {
    const tl = gsap.timeline({ onComplete: () => { document.body.classList.remove('is-loading'); ScrollTrigger.refresh(); } });
    tl.to('.loader-inner', { y: -40, opacity: 0, duration: 0.6, ease: 'power3.in' })
        .to('.loader', { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, '-=0.15')
        .add(() => palco?.entrar(), '-=0.7')
        .from('.hero-word .char', { yPercent: 115, rotate: 10, duration: 1.4, stagger: 0.07, ease: 'expo.out' }, '-=0.6')
        .from('.hero-kicker, .hero-eyebrow', { y: 30, opacity: 0, duration: 1, stagger: 0.1, ease: 'expo.out' }, '-=1.2')
        .from('.hero-sub, .hero-ctas > *', { y: 30, opacity: 0, duration: 1, stagger: 0.08, ease: 'expo.out' }, '-=1')
        .from('.hero-meta > *', { y: 20, opacity: 0, duration: 0.8, stagger: 0.08, ease: 'expo.out' }, '-=0.8')
        .from('.nav', { y: -80, opacity: 0, duration: 1, ease: 'expo.out' }, '-=1.1');
}

// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------
function preencherHero(produtos) {
    splitChars($('#heroWord'));
    const total = produtos.reduce((s, p) => s + p.preco * p.quantidade, 0);
    $('[data-total-itens]').textContent = pad(produtos.length);
    $('[data-total-valor]').textContent = formatBRL(total).replace(/,\d+$/, '');
}

function montarMarquee(produtos) {
    const nomes = produtos.length ? produtos.map(p => p.nome) : ['Galaxy', 'Samsung', 'Coleção'];
    const item = n => `<span class="mq-item">${escapeHtml(n)}</span><span class="mq-star" aria-hidden="true">✦</span>`;
    document.querySelectorAll('[data-marquee]').forEach((track, idx) => {
        const lista = idx ? [...nomes].reverse() : nomes;
        const bloco = `<div class="mq-group">${lista.map(item).join('')}</div>`;
        track.innerHTML = bloco + bloco.replace('class="mq-group"', 'class="mq-group" aria-hidden="true"');
    });
}

function montarVitrine(produtos) {
    const chapters = $('.chapters');
    const rail = $('.showcase-rail');
    if (!produtos.length) {
        chapters.innerHTML = `<article class="chapter chapter-empty"><div class="chapter-sticky"><div class="chapter-info">
            <p class="eyebrow">Vitrine vazia</p><h3 class="chapter-name">Nenhum produto ainda</h3>
            <p class="chapter-desc">Adicione o primeiro produto no painel e ele aparece aqui em 3D.</p>
            <a class="btn btn-primary" href="/painel#adicionar">Adicionar produto</a></div></div></article>`;
        return;
    }
    const n = produtos.length;
    chapters.innerHTML = produtos.map((p, i) => {
        const cat = CATEGORIAS[p.categoria] || CATEGORIAS.generic;
        return `<article class="chapter" id="p-${escapeHtml(p.id)}" data-index="${i}" style="--c:${cat.cor}">
            <div class="chapter-sticky">
                <div class="chapter-info">
                    <p class="chapter-index"><span>${pad(i + 1)}</span> / ${pad(n)}</p>
                    <p class="eyebrow chapter-cat"><span class="dot"></span>${cat.rotulo}</p>
                    <h3 class="chapter-name">${escapeHtml(p.nome)}</h3>
                    <p class="chapter-desc">${cat.frase}</p>
                    <ul class="chapter-chips">${cat.chips.map(c => `<li>${c}</li>`).join('')}</ul>
                    <div class="chapter-buy">
                        <div class="chapter-price"><span>Preço</span><strong>${formatBRL(p.preco)}</strong></div>
                        <div class="chapter-qty"><span>Estoque</span><strong>${p.quantidade} ${p.quantidade === 1 ? 'unidade' : 'unidades'}</strong></div>
                    </div>
                    <a class="btn btn-ghost btn-small chapter-link" href="${produtoUrl(p)}" data-magnetic="0.2">Abrir visualizador 3D <span aria-hidden="true">↗</span></a>
                </div>
                <div class="chapter-photo">${fotoHtml(p)}</div>
                <p class="chapter-hint"><span class="hint-line"></span>${HINTS[p.categoria] || HINTS.generic}</p>
            </div>
        </article>`;
    }).join('');
    rail.innerHTML = produtos.map((p, i) => `<li><button type="button" data-go="${i}" aria-label="Ir para ${escapeHtml(p.nome)}">
        <span class="rail-dot"></span><span class="rail-name">${escapeHtml(p.nome)}</span></button></li>`).join('');
    rail.addEventListener('click', e => {
        const b = e.target.closest('[data-go]');
        if (!b) return;
        const alvo = chapters.children[Number(b.dataset.go)];
        const y = alvo.getBoundingClientRect().top + scrollY + 2;
        lenis ? lenis.scrollTo(y) : scrollTo({ top: y, behavior: 'smooth' });
    });
}

function montarColecao(produtos) {
    const track = $('.collection-track');
    if (!produtos.length) {
        track.innerHTML = `<p class="empty">Nenhum produto cadastrado. <a href="/painel#adicionar">Adicionar agora</a></p>`;
        return;
    }
    track.innerHTML = produtos.map((p, i) => {
        const cat = CATEGORIAS[p.categoria] || CATEGORIAS.generic;
        return `<a class="pcard" href="${produtoUrl(p)}" data-tilt data-cursor="Ver 3D" style="--c:${cat.cor}">
            <span class="pcard-index">${pad(i + 1)}</span>
            <div class="pcard-media">${fotoHtml(p, 'pcard-img')}</div>
            <div class="pcard-body">
                <span class="pcard-cat"><span class="dot"></span>${cat.rotulo}</span>
                <h3 class="pcard-name">${escapeHtml(p.nome)}</h3>
                <div class="pcard-foot">
                    <strong>${formatBRL(p.preco)}</strong>
                    <span class="pcard-qty">${p.quantidade} un.</span>
                </div>
            </div>
            <span class="pcard-shine" aria-hidden="true"></span>
        </a>`;
    }).join('') + `<a class="pcard pcard-add" href="/painel#adicionar" data-tilt data-cursor="Novo">
            <span class="pcard-plus" aria-hidden="true">+</span><span>Adicionar produto</span></a>`;
}

function montarNumeros(produtos) {
    const valor = produtos.reduce((s, p) => s + p.preco * p.quantidade, 0);
    const unidades = produtos.reduce((s, p) => s + p.quantidade, 0);
    const media = produtos.length ? produtos.reduce((s, p) => s + p.preco, 0) / produtos.length : 0;
    const brlInt = v => formatBRL(v).replace(/,\d+$/, '');
    countUp($('[data-count-valor]'), valor, { formato: brlInt });
    countUp($('[data-count-itens]'), produtos.length, { formato: v => pad(Math.round(v)) });
    countUp($('[data-count-unidades]'), unidades, { formato: v => pad(Math.round(v)) });
    countUp($('[data-count-media]'), media, { formato: brlInt });

    const max = Math.max(1, ...produtos.map(p => p.preco));
    $('.bars').innerHTML = produtos.map(p => {
        const cat = CATEGORIAS[p.categoria] || CATEGORIAS.generic;
        return `<div class="bar" style="--h:${(p.preco / max) * 100}%;--c:${cat.cor}" title="${escapeHtml(p.nome)}: ${formatBRL(p.preco)}">
            <span class="bar-fill"></span><span class="bar-label">${escapeHtml(p.nome.replace(/^(Galaxy|Smart)\s+/i, '').split(' ').slice(0, 2).join(' '))}</span></div>`;
    }).join('');

    const top = [...produtos].sort((a, b) => b.preco - a.preco)[0];
    $('.tile-top-body').innerHTML = top ? `<a href="${produtoUrl(top)}" class="top-link">
        <div class="top-photo">${fotoHtml(top)}</div>
        <div><strong>${escapeHtml(top.nome)}</strong><span>${formatBRL(top.preco)}</span></div></a>` : '<p>—</p>';

    const cont = {};
    produtos.forEach(p => { cont[p.categoria] = (cont[p.categoria] || 0) + 1; });
    $('.tile-cats .chips').innerHTML = Object.entries(cont).map(([c, q]) => {
        const cat = CATEGORIAS[c] || CATEGORIAS.generic;
        return `<span class="chip" style="--c:${cat.cor}"><span class="dot"></span>${cat.rotulo}<b>${q}</b></span>`;
    }).join('');
}

// ---------------------------------------------------------------------------
// Palco 3D
// ---------------------------------------------------------------------------
function montarPalco(produtos) {
    const canvas = $('#gl');
    const stage = new Stage(canvas);
    const itens = produtos.map((p, i) => {
        const { holder, model } = makeProduct(p, { video: heroVideo });
        holder.scale.setScalar(0.0001);
        holder.visible = false;
        stage.scene.add(holder);
        return { holder, model, anim: model.rest, i, p };
    });

    const estado = { modo: 'orbita', heroP: 0, ativo: 0, cp: 0, entrou: false, pausado: false };
    const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
    if (!isTouch) {
        window.addEventListener('pointermove', e => {
            mouse.x = (e.clientX / innerWidth) * 2 - 1;
            mouse.y = (e.clientY / innerHeight) * 2 - 1;
        });
    }

    const alvo = new THREE.Vector3();
    const n = Math.max(itens.length, 1);
    const capitulos = () => document.querySelectorAll('.chapter');

    stage.onFrame((t, dt) => {
        if (estado.pausado) return;
        const vs = stage.viewSize();
        const mobile = stage.isMobile;
        mouse.sx = damp(mouse.sx, mouse.x, 3, dt);
        mouse.sy = damp(mouse.sy, mouse.y, 3, dt);

        // progresso dentro do capítulo ativo (0..1)
        if (estado.modo === 'vitrine') {
            const el = capitulos()[estado.ativo];
            if (el) {
                const r = el.getBoundingClientRect();
                estado.cp = THREE.MathUtils.clamp(-r.top / Math.max(r.height - innerHeight, 1), 0, 1);
            }
        }

        for (const it of itens) {
            const { holder, model, i } = it;
            let escala, ry, rx = 0, anim = model.rest;
            if (!estado.entrou) {
                escala = 0.0001; ry = 0; alvo.set(0, 0, 0);
            } else if (estado.modo === 'orbita') {
                const hp = estado.heroP;
                const a = (i / n) * TAU + t * 0.12 + hp * 1.4;
                const fuga = Math.min(1, hp * 1.6); // os produtos "voam" para fora antes do manifesto
                const R = (mobile ? vs.w * 0.4 : Math.min(vs.w * 0.36, 4.1)) * (1 + fuga * fuga * 3);
                alvo.set(Math.cos(a) * R, Math.sin(a) * R * 0.16 + (mobile ? -0.1 : -0.35), Math.sin(a) * R * 0.42 + fuga * 5);
                escala = (mobile ? 0.34 : 0.44) * (1 + hp * 0.5);
                ry = t * 0.35 + i * 1.3;
                rx = Math.sin(t * 0.6 + i) * 0.15;
            } else {
                const ativo = i === estado.ativo;
                const fx = mobile ? 0 : Math.min(vs.w * 0.2, 2.6);
                if (ativo) {
                    alvo.set(fx, mobile ? vs.h * 0.17 : -0.05, 0);
                    escala = mobile ? Math.min(0.78, vs.w * 0.33, vs.h * 0.16) : Math.min(1.3, vs.h * 0.27);
                    const [s0, s1] = model.spin;
                    ry = THREE.MathUtils.lerp(s0, s1, estado.cp) + mouse.sx * 0.25;
                    rx = mouse.sy * 0.12;
                    anim = estado.cp;
                } else {
                    const dir = i < estado.ativo ? 1 : -1;
                    alvo.set(fx, dir * vs.h * 0.85, -2.5);
                    escala = 0.35;
                    ry = dir * 1.4;
                }
            }

            holder.position.x = damp(holder.position.x, alvo.x, 4.2, dt);
            holder.position.y = damp(holder.position.y, alvo.y, 4.2, dt);
            holder.position.z = damp(holder.position.z, alvo.z, 4.2, dt);
            const s = damp(holder.scale.x, escala, 4.5, dt);
            holder.scale.setScalar(s);
            holder.visible = s > 0.02;

            // rotação pelo caminho mais curto
            let diff = ry - holder.rotation.y;
            if (estado.modo === 'orbita') diff = ((diff + Math.PI) % TAU + TAU) % TAU - Math.PI;
            holder.rotation.y += diff * (1 - Math.exp(-5 * dt));
            holder.rotation.x = damp(holder.rotation.x, rx, 4, dt);

            it.anim = damp(it.anim, anim, 5, dt);
            if (holder.visible) {
                model.animate(it.anim);
                model.tick(t, dt);
            }
        }
        // leve deriva da câmera com o mouse
        stage.camera.position.x = damp(stage.camera.position.x, mouse.sx * 0.35, 2, dt);
        stage.camera.position.y = damp(stage.camera.position.y, -mouse.sy * 0.2, 2, dt);
        stage.camera.lookAt(0, 0, 0);
    });

    return {
        stage, estado, itens,
        entrar() { estado.entrou = true; },
        modo(m) {
            if (m === 'vitrine' && estado.modo === 'orbita') {
                // normaliza as rotações acumuladas da órbita
                itens.forEach(it => { it.holder.rotation.y = ((it.holder.rotation.y % TAU) + TAU) % TAU - Math.PI; });
            }
            estado.modo = m;
        }
    };
}

// ---------------------------------------------------------------------------
// Animações de scroll
// ---------------------------------------------------------------------------
function animacoesDeScroll(produtos, palco) {
    const root = document.documentElement;

    // Hero: conteúdo sobe e some; vídeo aproxima
    if (!reduceMotion) {
        gsap.to('.hero-content', { yPercent: -35, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 20%', scrub: true } });
        gsap.to('.hero-video', { scale: 1.3, filter: 'blur(6px) saturate(1.3)', ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
        gsap.to('.hero-meta', { opacity: 0, y: 40, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '30% top', scrub: true } });
    }

    // Progresso da "órbita" até a vitrine
    ScrollTrigger.create({
        trigger: '.hero', start: 'top top', endTrigger: '.showcase', end: 'top 40%', scrub: true,
        onUpdate: self => { if (palco) palco.estado.heroP = self.progress; }
    });

    // Marquee com velocidade reagindo ao scroll
    document.querySelectorAll('.marquee-row').forEach(row => {
        const dir = Number(row.dataset.dir);
        const track = row.querySelector('.marquee-track');
        const tween = gsap.fromTo(track, { xPercent: dir > 0 ? 0 : -50 }, { xPercent: dir > 0 ? -50 : 0, duration: 28, ease: 'none', repeat: -1 });
        let skew = 0;
        gsap.ticker.add(() => {
            const v = lenis ? lenis.velocity : 0;
            tween.timeScale(1 + Math.min(Math.abs(v) * 0.12, 5));
            skew += ((Math.max(-8, Math.min(8, v * 0.4))) - skew) * 0.1;
            row.style.setProperty('--skew', `${skew * -dir}deg`);
        });
    });

    // Manifesto: palavras acendem com o scroll
    const palavras = splitWords($('[data-manifesto]'));
    gsap.fromTo(palavras, { opacity: 0.12 }, {
        opacity: 1, stagger: 0.08, ease: 'none',
        scrollTrigger: { trigger: '.manifesto', start: 'top 75%', end: 'bottom 55%', scrub: true }
    });

    // Vitrine
    const chapters = [...document.querySelectorAll('.chapter[data-index]')];
    const railBtns = [...document.querySelectorAll('.showcase-rail button')];
    const ghost = $('.ghost-word span');
    const ativar = i => {
        const p = produtos[i];
        if (!p) return;
        const cat = CATEGORIAS[p.categoria] || CATEGORIAS.generic;
        if (palco) palco.estado.ativo = i;
        railBtns.forEach((b, j) => b.classList.toggle('is-active', j === i));
        gsap.to(root, { '--chapter': cat.cor, duration: 1.2, ease: 'power2.out' });
        ghost.textContent = p.nome.replace(/^Galaxy\s+/i, '').toUpperCase();
    };

    ScrollTrigger.create({
        trigger: '.showcase', start: 'top 45%', end: 'bottom 55%',
        onToggle: self => {
            document.body.classList.toggle('in-showcase', self.isActive);
            if (palco) palco.modo(self.isActive || self.progress >= 1 ? 'vitrine' : 'orbita');
        },
        onLeaveBack: () => palco?.modo('orbita')
    });

    // Pausa o WebGL quando a vitrine sai de cena (economiza bateria)
    ScrollTrigger.create({
        trigger: '.collection', start: 'top top', end: 'max',
        onToggle: self => {
            if (palco) palco.estado.pausado = self.isActive;
            document.body.classList.toggle('gl-off', self.isActive);
        }
    });

    chapters.forEach((ch, i) => {
        ScrollTrigger.create({
            trigger: ch, start: 'top 50%', end: 'bottom 50%',
            onToggle: self => { if (self.isActive) ativar(i); }
        });
        const info = ch.querySelector('.chapter-info');
        if (reduceMotion) return;
        const nome = ch.querySelector('.chapter-name');
        const chars = splitChars(nome);
        const tl = gsap.timeline({ scrollTrigger: { trigger: ch, start: 'top 65%', toggleActions: 'play none none reverse' } });
        tl.from(info.querySelectorAll('.chapter-index, .chapter-cat'), { y: 20, opacity: 0, duration: 0.8, stagger: 0.08, ease: 'expo.out' })
            .from(chars, { yPercent: 110, duration: 1.1, stagger: 0.02, ease: 'expo.out' }, '-=0.6')
            .from(info.querySelectorAll('.chapter-desc, .chapter-chips li, .chapter-buy > *, .chapter-link'), { y: 30, opacity: 0, duration: 0.9, stagger: 0.06, ease: 'expo.out' }, '-=0.9');
        gsap.from(ch.querySelector('.chapter-hint'), { opacity: 0, x: -20, duration: 1, scrollTrigger: { trigger: ch, start: 'top 30%', toggleActions: 'play none none reverse' } });
        // o texto se afasta no fim de cada capítulo
        gsap.to(info, { opacity: 0, y: -60, ease: 'power1.in', scrollTrigger: { trigger: ch, start: 'bottom 85%', end: 'bottom 45%', scrub: true } });
    });
    if (produtos.length) ativar(0);

    // Coleção: scroll horizontal fixado (desktop)
    const mm = gsap.matchMedia();
    mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
        const track = $('.collection-track');
        const distancia = () => Math.max(0, track.scrollWidth - $('.collection-viewport').clientWidth);
        const tween = gsap.to(track, {
            x: () => -distancia(), ease: 'none',
            scrollTrigger: { trigger: '.collection', start: 'top top', end: () => '+=' + distancia(), pin: '.collection-pin', scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1 }
        });
        // cartões giram levemente conforme passam
        gsap.utils.toArray('.pcard').forEach(card => {
            gsap.fromTo(card, { rotateY: -18, z: -80 }, {
                rotateY: 12, z: 0, ease: 'none',
                scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true }
            });
        });
        return () => gsap.set(track, { x: 0 });
    });

    // Barras do gráfico
    gsap.from('.bar-fill', { scaleY: 0, transformOrigin: 'bottom', duration: 1.4, stagger: 0.07, ease: 'expo.out', scrollTrigger: { trigger: '.bars', start: 'top 85%', once: true } });

    // Lista de ações (gerenciar)
    gsap.from('.action-list li', { y: 50, opacity: 0, duration: 1, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: '.action-list', start: 'top 85%', once: true } });
    const ringVideo = $('.manage-media video');
    ScrollTrigger.create({ trigger: '.manage', start: 'top bottom', end: 'bottom top', onToggle: s => (s.isActive ? ringVideo.play().catch(() => {}) : ringVideo.pause()) });

    // Palavra gigante do rodapé
    gsap.fromTo('.footer-word', { yPercent: 60, opacity: 0.2 }, { yPercent: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });
}

main();
