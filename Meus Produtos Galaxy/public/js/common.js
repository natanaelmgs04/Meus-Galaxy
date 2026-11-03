// =============================================================================
// Utilidades compartilhadas: scroll suave, cursor, navegação, toasts, API
// =============================================================================
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);
export { gsap, ScrollTrigger };

export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isTouch = matchMedia('(hover: none), (pointer: coarse)').matches;

export const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatBRL = v => brl.format(v || 0);

export function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const CATEGORIAS = {
    phone: { rotulo: 'Smartphone', cor: '#4361ee', frase: 'Câmera tripla, tela vibrante e o poder do ecossistema Galaxy no seu bolso.', chips: ['Tela AMOLED', 'Câmera tripla', '5G'] },
    tablet: { rotulo: 'Tablet', cor: '#4cc9f0', frase: 'Uma tela enorme para criar, estudar e maratonar — com a S Pen sempre à mão.', chips: ['Tela grande', 'S Pen', 'Multitarefa'] },
    laptop: { rotulo: 'Notebook', cor: '#7209b7', frase: 'Fino, leve e pronto para trabalho de verdade. Abra a tampa e a produtividade começa.', chips: ['Tela Full HD', 'Leve e fino', 'Produtividade'] },
    buds: { rotulo: 'Fones', cor: '#f72585', frase: 'Som envolvente e cancelamento de ruído num estojo que cabe na palma da mão.', chips: ['Cancelamento de ruído', 'Estojo de carga', 'Bluetooth'] },
    band: { rotulo: 'Pulseira', cor: '#2ec4b6', frase: 'Saúde, sono e treinos acompanhados no pulso, com bateria para a semana toda.', chips: ['Monitor cardíaco', 'Sono', 'Bateria longa'] },
    tv: { rotulo: 'Smart TV', cor: '#3a0ca3', frase: 'Cores Quantum Dot em 55 polegadas. O cinema da casa, agora em outra galáxia.', chips: ['QLED 4K', 'Quantum Dot', 'Smart Hub'] },
    washer: { rotulo: 'Lava e Seca', cor: '#4895ef', frase: 'Lava, seca e cuida das roupas com eficiência — o tambor gira enquanto você rola.', chips: ['Lava e seca', 'Motor Inverter', 'Eficiência'] },
    generic: { rotulo: 'Produto', cor: '#b5179e', frase: 'Mais um item para a sua coleção Galaxy.', chips: ['Galaxy', 'Ecossistema'] }
};

// Mesma regra do servidor: o nome define qual modelo 3D o produto recebe
export function detectCategoria(nome) {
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

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------
export async function api(path, { method = 'GET', body } = {}) {
    const res = await fetch(path, {
        method,
        headers: body ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
        body: body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.erro || 'Não foi possível concluir a operação.');
    return data;
}
export const getProdutos = () => api('/api/produtos');

// ---------------------------------------------------------------------------
// Scroll suave (Lenis) sincronizado com o GSAP ScrollTrigger
// ---------------------------------------------------------------------------
export let lenis = null;
export function initSmoothScroll() {
    if (reduceMotion) return null;
    lenis = new Lenis({ duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    window.__lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(time => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    // links âncora com scroll suave
    document.addEventListener('click', e => {
        const a = e.target.closest('a[href^="#"], a[href^="/#"]');
        if (!a) return;
        const hash = a.getAttribute('href').replace(/^\//, '');
        if (location.pathname !== '/' && a.getAttribute('href').startsWith('/#')) return;
        const alvo = hash.length > 1 && document.querySelector(hash);
        if (alvo) { e.preventDefault(); lenis.scrollTo(alvo, { offset: 0 }); closeMenu(); }
    });
    return lenis;
}

// ---------------------------------------------------------------------------
// Cursor personalizado + botões magnéticos
// ---------------------------------------------------------------------------
export function initCursor() {
    if (isTouch || reduceMotion || !document.body.classList.contains('page-home')) return;
    const dot = document.createElement('div');
    dot.className = 'cursor-dot';
    const ring = document.createElement('div');
    ring.className = 'cursor-ring';
    const label = document.createElement('span');
    ring.appendChild(label);
    document.body.append(dot, ring);
    const xDot = gsap.quickTo(dot, 'x', { duration: 0.08 }), yDot = gsap.quickTo(dot, 'y', { duration: 0.08 });
    const xR = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' }), yR = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    window.addEventListener('pointermove', e => { xDot(e.clientX); yDot(e.clientY); xR(e.clientX); yR(e.clientY); });
    document.addEventListener('pointerover', e => {
        const el = e.target.closest('a, button, [data-cursor], input, select, textarea, label');
        ring.classList.toggle('is-hover', !!el);
        const txt = el?.closest('[data-cursor]')?.dataset.cursor || '';
        label.textContent = txt;
        ring.classList.toggle('has-label', !!txt);
    });
    document.addEventListener('pointerleave', () => gsap.to([dot, ring], { opacity: 0 }));
    document.addEventListener('pointerenter', () => gsap.to([dot, ring], { opacity: 1 }));
}

export function initMagnetic(root = document) {
    if (isTouch || reduceMotion) return;
    root.querySelectorAll('[data-magnetic]').forEach(el => {
        const strength = Number(el.dataset.magnetic) || 0.35;
        const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
        const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
        el.addEventListener('pointermove', e => {
            const r = el.getBoundingClientRect();
            xTo((e.clientX - r.left - r.width / 2) * strength);
            yTo((e.clientY - r.top - r.height / 2) * strength);
        });
        el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });
}

// Cartões que inclinam em 3D seguindo o mouse + brilho que acompanha o cursor
export function initTilt(root = document) {
    root.querySelectorAll('[data-tilt]').forEach(el => {
        if (el.dataset.tiltReady) return;
        el.dataset.tiltReady = '1';
        el.addEventListener('pointermove', e => {
            const r = el.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
            el.style.setProperty('--mx', `${px * 100}%`);
            el.style.setProperty('--my', `${py * 100}%`);
            if (isTouch || reduceMotion) return;
            gsap.to(el, { rotateY: (px - 0.5) * 14, rotateX: (0.5 - py) * 12, duration: 0.5, ease: 'power3.out', transformPerspective: 900 });
        });
        el.addEventListener('pointerleave', () => gsap.to(el, { rotateY: 0, rotateX: 0, duration: 0.8, ease: 'elastic.out(1, 0.5)' }));
    });
}

// ---------------------------------------------------------------------------
// Navegação (pílula flutuante + menu em tela cheia no celular)
// ---------------------------------------------------------------------------
let menuOpen = false;
export function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    document.body.classList.remove('menu-open');
    document.querySelector('.menu-toggle')?.setAttribute('aria-expanded', 'false');
    lenis?.start();
}
export function initNav() {
    const nav = document.querySelector('.nav');
    const toggle = document.querySelector('.menu-toggle');
    toggle?.addEventListener('click', () => {
        menuOpen = !menuOpen;
        document.body.classList.toggle('menu-open', menuOpen);
        toggle.setAttribute('aria-expanded', String(menuOpen));
        if (menuOpen) {
            lenis?.stop();
            gsap.fromTo('.mobile-menu a', { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.06, duration: 0.7, ease: 'expo.out', delay: 0.15 });
        } else lenis?.start();
    });
    document.querySelectorAll('.mobile-menu a').forEach(a => a.addEventListener('click', closeMenu));
    window.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

    // esconde ao descer, mostra ao subir
    let last = 0;
    const onScroll = y => {
        nav?.classList.toggle('is-scrolled', y > 40);
        nav?.classList.toggle('is-hidden', y > last && y > 400 && !menuOpen);
        last = y;
    };
    if (lenis) lenis.on('scroll', ({ scroll }) => onScroll(scroll));
    else window.addEventListener('scroll', () => onScroll(scrollY), { passive: true });

    // barra de progresso do scroll
    const bar = document.querySelector('.scroll-progress');
    if (bar) {
        gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
    }
}

// ---------------------------------------------------------------------------
// Divisão de texto para animações letra a letra / palavra a palavra
// ---------------------------------------------------------------------------
export function splitChars(el) {
    const text = el.textContent;
    el.setAttribute('aria-label', text);
    el.innerHTML = text.split(' ').map(word =>
        `<span class="word" aria-hidden="true">${[...word].map(ch => `<span class="char-wrap"><span class="char">${escapeHtml(ch)}</span></span>`).join('')}</span>`
    ).join('<span class="space"> </span>');
    return el.querySelectorAll('.char');
}

export function splitWords(el) {
    const text = el.textContent.trim().replace(/\s+/g, ' ');
    el.setAttribute('aria-label', text);
    el.innerHTML = text.split(' ').map(w => `<span class="w" aria-hidden="true">${escapeHtml(w)}</span>`).join(' ');
    return el.querySelectorAll('.w');
}

// Revela elementos com [data-reveal] ao entrar na tela
export function initReveals(root = document) {
    root.querySelectorAll('[data-reveal]').forEach(el => {
        if (reduceMotion) { el.style.opacity = 1; return; }
        gsap.fromTo(el, { y: 60, opacity: 0, filter: 'blur(8px)' }, {
            y: 0, opacity: 1, filter: 'blur(0px)', duration: 1.2, ease: 'expo.out',
            delay: Number(el.dataset.revealDelay) || 0,
            scrollTrigger: { trigger: el, start: 'top 88%', once: true }
        });
    });
    root.querySelectorAll('[data-split]').forEach(el => {
        const chars = splitChars(el);
        if (reduceMotion) return;
        gsap.from(chars, {
            yPercent: 120, rotate: 8, duration: 1.1, ease: 'expo.out', stagger: 0.025,
            scrollTrigger: { trigger: el, start: 'top 85%', once: true }
        });
    });
}

// Contador animado de números
export function countUp(el, valor, { formato = v => Math.round(v).toLocaleString('pt-BR'), duracao = 2 } = {}) {
    const obj = { v: 0 };
    el.textContent = formato(0);
    gsap.to(obj, {
        v: valor, duration: reduceMotion ? 0 : duracao, ease: 'power3.out',
        onUpdate: () => { el.textContent = formato(obj.v); },
        scrollTrigger: { trigger: el, start: 'top 90%', once: true }
    });
}

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------
export function toast(msg, tipo = 'ok') {
    let wrap = document.querySelector('.toasts');
    if (!wrap) {
        wrap = document.createElement('div');
        wrap.className = 'toasts';
        wrap.setAttribute('role', 'status');
        wrap.setAttribute('aria-live', 'polite');
        document.body.appendChild(wrap);
    }
    const t = document.createElement('div');
    t.className = `toast toast-${tipo}`;
    t.innerHTML = `<span class="toast-dot"></span><span>${escapeHtml(msg)}</span>`;
    wrap.appendChild(t);
    gsap.fromTo(t, { y: 30, opacity: 0, scale: 0.9 }, { y: 0, opacity: 1, scale: 1, duration: 0.6, ease: 'expo.out' });
    setTimeout(() => gsap.to(t, { y: -10, opacity: 0, duration: 0.4, onComplete: () => t.remove() }), 4200);
}

// Foto com fallback (gradiente com as iniciais quando a imagem falha)
export function fotoHtml(p, cls = '') {
    const iniciais = p.nome.replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase() || 'G';
    if (!p.foto) return `<div class="foto-fallback ${cls}">${iniciais}</div>`;
    return `<img class="${cls}" src="${escapeHtml(p.foto)}" alt="${escapeHtml(p.nome)}" loading="lazy" decoding="async"
        onerror="this.outerHTML='<div class=&quot;foto-fallback ${cls}&quot;>${iniciais}</div>'">`;
}

export function initCommon() {
    initSmoothScroll();
    initNav();
    initCursor();
    initMagnetic();
    initTilt();
    document.documentElement.classList.add('js');
}
