// =============================================================================
// Modelos 3D procedurais de cada produto (Three.js + materiais PBR)
// Cada produto do JSON vira um modelo de acordo com a categoria do nome.
// =============================================================================
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const FONT = '"Poppins", system-ui, sans-serif';
const BRAND = { blue: '#4361ee', indigo: '#3a0ca3', pink: '#f72585', violet: '#7209b7', cyan: '#4cc9f0' };
let ANISO = 8;
export function setAnisotropy(n) { ANISO = n; }

// ---------------------------------------------------------------------------
// Geometrias utilitárias
// ---------------------------------------------------------------------------
function rrShape(w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
}

// Plano com cantos arredondados e UV 0..1 (para telas)
function panel(w, h, r) {
    const g = new THREE.ShapeGeometry(rrShape(w, h, r), 24);
    g.computeBoundingBox();
    const b = g.boundingBox, uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), (p.getY(i) - b.min.y) / (b.max.y - b.min.y));
    }
    uv.needsUpdate = true;
    return g;
}

// Bloco com cantos e bordas arredondadas (corpo de celular, tablet, notebook...)
function slab(w, h, d, r, b) {
    const depth = Math.max(d - 2 * b, 0.0001);
    let g = new THREE.ExtrudeGeometry(rrShape(w - 2 * b, h - 2 * b, Math.max(r - b, 0.002)), {
        depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 10, curveSegments: 28
    });
    g.translate(0, 0, -depth / 2);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    g = mergeVertices(g, 1e-4);
    g.computeVertexNormals();
    return g;
}

// ---------------------------------------------------------------------------
// Materiais
// ---------------------------------------------------------------------------
const M = {
    metal: (c, r = 0.3) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: r, clearcoat: 0.35, clearcoatRoughness: 0.18 }),
    glass: c => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.15, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 }),
    black: () => new THREE.MeshPhysicalMaterial({ color: 0x030305, metalness: 0.2, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02 }),
    screen: tex => new THREE.MeshPhysicalMaterial({
        color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.15,
        roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.01
    }),
    plastic: (c, r = 0.32) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
    matte: (c, r = 0.78) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: 0, sheen: 0.12, sheenRoughness: 0.8, sheenColor: 0xffffff }),
    lens: () => new THREE.MeshPhysicalMaterial({
        color: 0x05050a, metalness: 0.5, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0,
        iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [250, 700]
    }),
    glow: c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false })
};

// ---------------------------------------------------------------------------
// Texturas de tela desenhadas em canvas
// ---------------------------------------------------------------------------
function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    draw(ctx, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = ANISO;
    return t;
}

function rand(seed) {
    let s = seed;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function galaxyWallpaper(ctx, w, h, seed = 7) {
    ctx.fillStyle = '#05041a';
    ctx.fillRect(0, 0, w, h);
    const blobs = [
        [0.15, 0.25, 0.75, BRAND.pink, 0.85],
        [0.9, 0.55, 0.8, BRAND.blue, 0.9],
        [0.45, 0.95, 0.7, BRAND.violet, 0.9],
        [0.7, 0.1, 0.45, BRAND.cyan, 0.45]
    ];
    const m = Math.max(w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, r, c, a] of blobs) {
        const g = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * m);
        g.addColorStop(0, c);
        g.addColorStop(1, 'transparent');
        ctx.globalAlpha = a;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
    }
    ctx.globalAlpha = 1;
    const rnd = rand(seed);
    for (let i = 0; i < (w * h) / 2600; i++) {
        ctx.globalAlpha = rnd() * 0.8;
        ctx.fillStyle = '#fff';
        const s = rnd() * 1.8 + 0.3;
        ctx.fillRect(rnd() * w, rnd() * h, s, s);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
}

function horaAtual() {
    const d = new Date();
    return {
        hora: d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        data: d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    };
}

function phoneTex() {
    return canvasTex(600, 1270, (ctx, w, h) => {
        galaxyWallpaper(ctx, w, h, 11);
        const { hora, data } = horaAtual();
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.font = `600 190px ${FONT}`;
        ctx.fillText(hora, w / 2, h * 0.27);
        ctx.font = `400 34px ${FONT}`;
        ctx.globalAlpha = 0.85;
        ctx.fillText(data, w / 2, h * 0.27 + 64);
        ctx.globalAlpha = 1;
        // barra de status
        ctx.font = `500 26px ${FONT}`;
        ctx.textAlign = 'left';
        ctx.fillText(hora, 40, 62);
        ctx.textAlign = 'right';
        ctx.fillText('5G  86%', w - 40, 62);
        // câmera frontal (furo)
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.arc(w / 2, 52, 17, 0, Math.PI * 2); ctx.fill();
        // notificação em vidro
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.beginPath(); ctx.roundRect(40, h * 0.62, w - 80, 120, 34); ctx.fill();
        ctx.fillStyle = BRAND.pink;
        ctx.beginPath(); ctx.roundRect(64, h * 0.62 + 30, 60, 60, 16); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'left';
        ctx.font = `600 28px ${FONT}`;
        ctx.fillText('Meus Produtos Galaxy', 146, h * 0.62 + 56);
        ctx.font = `400 24px ${FONT}`;
        ctx.globalAlpha = 0.75;
        ctx.fillText('Sua coleção foi atualizada', 146, h * 0.62 + 92);
        ctx.globalAlpha = 1;
        // atalhos
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        for (const x of [90, w - 90]) { ctx.beginPath(); ctx.arc(x, h - 120, 46, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath(); ctx.roundRect(w / 2 - 70, h - 34, 140, 8, 4); ctx.fill();
    });
}

function tabletTex() {
    return canvasTex(1600, 1040, (ctx, w, h) => {
        galaxyWallpaper(ctx, w, h, 23);
        const { hora, data } = horaAtual();
        ctx.fillStyle = '#fff';
        ctx.font = `600 150px ${FONT}`;
        ctx.fillText(hora, 90, 250);
        ctx.font = `400 38px ${FONT}`;
        ctx.globalAlpha = 0.85;
        ctx.fillText(data, 96, 310);
        ctx.globalAlpha = 1;
        // widgets em vidro
        const card = (x, y, cw, ch) => {
            ctx.fillStyle = 'rgba(255,255,255,0.13)';
            ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 40); ctx.fill();
        };
        card(w - 560, 90, 470, 300);
        ctx.fillStyle = '#fff';
        ctx.font = `600 44px ${FONT}`;
        ctx.fillText('Notas', w - 510, 170);
        ctx.font = `400 30px ${FONT}`;
        ctx.globalAlpha = 0.8;
        ['• Desenhar com a S Pen', '• Revisar projeto', '• Galaxy em 3D'].forEach((t, i) => ctx.fillText(t, w - 510, 230 + i * 48));
        ctx.globalAlpha = 1;
        card(90, 420, 620, 300);
        const g = ctx.createLinearGradient(130, 0, 670, 0);
        g.addColorStop(0, BRAND.blue); g.addColorStop(1, BRAND.pink);
        ctx.fillStyle = g;
        for (let i = 0; i < 9; i++) {
            const bh = 40 + Math.abs(Math.sin(i * 1.7)) * 160;
            ctx.beginPath(); ctx.roundRect(140 + i * 62, 680 - bh, 36, bh, 12); ctx.fill();
        }
        // dock
        card(w / 2 - 420, h - 150, 840, 110);
        const cores = [BRAND.blue, BRAND.pink, BRAND.cyan, BRAND.violet, '#2ec4b6', '#ffb703', '#fb5607'];
        cores.forEach((c, i) => {
            ctx.fillStyle = c;
            ctx.beginPath(); ctx.roundRect(w / 2 - 380 + i * 110, h - 132, 74, 74, 22); ctx.fill();
        });
    });
}

function laptopTex() {
    return canvasTex(1600, 1080, (ctx, w, h) => {
        galaxyWallpaper(ctx, w, h, 31);
        // janela
        ctx.fillStyle = 'rgba(10,10,28,0.78)';
        ctx.beginPath(); ctx.roundRect(170, 110, w - 340, h - 290, 26); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.beginPath(); ctx.roundRect(170, 110, w - 340, 64, [26, 26, 0, 0]); ctx.fill();
        ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
            ctx.fillStyle = c; ctx.beginPath(); ctx.arc(214 + i * 34, 142, 10, 0, Math.PI * 2); ctx.fill();
        });
        const g = ctx.createLinearGradient(260, 0, 1100, 0);
        g.addColorStop(0, BRAND.blue); g.addColorStop(1, BRAND.pink);
        ctx.fillStyle = g;
        ctx.font = `800 180px ${FONT}`;
        ctx.fillText('GALAXY', 250, 420);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = `400 40px ${FONT}`;
        ctx.fillText('Meus produtos, em outra dimensão.', 256, 490);
        for (let i = 0; i < 3; i++) {
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.beginPath(); ctx.roundRect(256 + i * 380, 560, 340, 200, 22); ctx.fill();
            ctx.fillStyle = [BRAND.cyan, BRAND.pink, BRAND.violet][i];
            ctx.beginPath(); ctx.roundRect(286 + i * 380, 590, 90, 90, 20); ctx.fill();
        }
        // barra de tarefas
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(0, h - 76, w, 76);
        for (let i = 0; i < 8; i++) {
            ctx.fillStyle = i === 0 ? BRAND.blue : 'rgba(255,255,255,0.35)';
            ctx.beginPath(); ctx.roundRect(w / 2 - 300 + i * 76, h - 60, 46, 46, 12); ctx.fill();
        }
    });
}

function watchTex() {
    return canvasTex(400, 700, (ctx, w, h) => {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, h);
        const { hora } = horaAtual();
        ctx.lineCap = 'round';
        ctx.lineWidth = 22;
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.beginPath(); ctx.arc(w / 2, 250, 150, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
        const g = ctx.createLinearGradient(50, 0, 350, 0);
        g.addColorStop(0, BRAND.cyan); g.addColorStop(0.5, BRAND.blue); g.addColorStop(1, BRAND.pink);
        ctx.strokeStyle = g;
        ctx.beginPath(); ctx.arc(w / 2, 250, 150, Math.PI * 0.75, Math.PI * 1.95); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.font = `600 96px ${FONT}`;
        ctx.fillText(hora, w / 2, 285);
        ctx.font = `500 30px ${FONT}`;
        ctx.fillStyle = BRAND.cyan;
        ctx.fillText('7.432 passos', w / 2, 340);
        ctx.fillStyle = BRAND.pink;
        ctx.font = `600 54px ${FONT}`;
        ctx.fillText('♥ 72', w / 2, 520);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = `400 26px ${FONT}`;
        ctx.fillText('bpm', w / 2, 560);
    });
}

function washerTex() {
    return canvasTex(512, 150, (ctx, w, h) => {
        ctx.fillStyle = '#020306';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = BRAND.cyan;
        ctx.font = `600 84px ${FONT}`;
        ctx.textAlign = 'left';
        ctx.fillText('1:25', 28, 104);
        ctx.font = `500 26px ${FONT}`;
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillText('40°C', 260, 62);
        ctx.fillText('1400 rpm', 260, 104);
        ctx.fillStyle = BRAND.pink;
        ctx.beginPath(); ctx.arc(470, 75, 12, 0, Math.PI * 2); ctx.fill();
    });
}

function drumTex() {
    return canvasTex(512, 512, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w / 2);
        g.addColorStop(0, '#9aa0a8'); g.addColorStop(1, '#3a3d43');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        for (let r = 40; r < 250; r += 26) {
            const n = Math.floor((Math.PI * 2 * r) / 22);
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2;
                ctx.beginPath(); ctx.arc(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 4, 0, Math.PI * 2); ctx.fill();
            }
        }
    });
}

function initialsTex(nome) {
    return canvasTex(800, 1000, (ctx, w, h) => {
        galaxyWallpaper(ctx, w, h, nome.length * 13);
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.font = `700 120px ${FONT}`;
        const palavras = nome.split(' ').slice(0, 3);
        palavras.forEach((p, i) => ctx.fillText(p, w / 2, h / 2 - (palavras.length - 1) * 70 + i * 140));
    });
}

// Câmera traseira (anel + lente iridescente)
function cameraLens(ringColor, r = 0.06) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, 0.028, 48), M.metal(ringColor, 0.22));
    ring.rotation.x = Math.PI / 2;
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.78, 0.03, 48), M.lens());
    lens.rotation.x = Math.PI / 2;
    lens.position.z = -0.002;
    const iris = new THREE.Mesh(new THREE.CircleGeometry(r * 0.36, 32), M.lens());
    iris.rotation.y = Math.PI;
    iris.position.z = -0.0175;
    const glint = new THREE.Mesh(new THREE.CircleGeometry(r * 0.1, 16), M.glow(0x8fa6ff));
    glint.rotation.y = Math.PI;
    glint.position.set(r * 0.28, r * 0.28, -0.018);
    g.add(ring, lens, iris, glint);
    return { group: g, ring };
}

// =============================================================================
// Construtores por categoria
// =============================================================================
function buildPhone() {
    const g = new THREE.Group();
    const W = 0.74, H = 1.56, D = 0.082;
    const variants = [
        { nome: 'Menta', back: 0xbcd6c8, frame: 0xc7d3cc },
        { nome: 'Grafite', back: 0x2a2c31, frame: 0x45474d },
        { nome: 'Lavanda', back: 0xc8bce3, frame: 0xcdc4e4 },
        { nome: 'Creme', back: 0xefe6d4, frame: 0xe4dccb }
    ];
    const frameMat = M.metal(variants[0].frame, 0.3);
    const backMat = M.glass(variants[0].back);
    g.add(new THREE.Mesh(slab(W, H, D, 0.1, 0.022), frameMat));

    const front = new THREE.Mesh(panel(W - 0.012, H - 0.012, 0.094), M.black());
    front.position.z = D / 2 + 0.0006;
    const screen = new THREE.Mesh(panel(W - 0.048, H - 0.048, 0.076), M.screen(phoneTex()));
    screen.position.z = D / 2 + 0.0012;
    const back = new THREE.Mesh(panel(W - 0.012, H - 0.012, 0.094), backMat);
    back.rotation.y = Math.PI;
    back.position.z = -D / 2 - 0.0006;
    g.add(front, screen, back);

    const rings = [];
    [H / 2 - 0.17, H / 2 - 0.335, H / 2 - 0.5].forEach(y => {
        const cam = cameraLens(variants[0].frame);
        cam.group.position.set(-W / 2 + 0.16, y, -D / 2 - 0.012);
        rings.push(cam.ring);
        g.add(cam.group);
    });
    const flash = new THREE.Mesh(new THREE.CircleGeometry(0.02, 24), M.glow(0xfff3d6));
    flash.rotation.y = Math.PI;
    flash.position.set(-W / 2 + 0.3, H / 2 - 0.17, -D / 2 - 0.0012);
    g.add(flash);

    const btnGeo = new RoundedBoxGeometry(0.014, 0.22, 0.03, 2, 0.006);
    const b1 = new THREE.Mesh(btnGeo, frameMat); b1.position.set(W / 2 + 0.004, 0.32, 0);
    const b2 = new THREE.Mesh(new RoundedBoxGeometry(0.014, 0.11, 0.03, 2, 0.006), frameMat); b2.position.set(W / 2 + 0.004, 0.06, 0);
    g.add(b1, b2);

    return {
        root: g, variants, rest: 0, spin: [-0.55, Math.PI + 0.35], pose: { x: 0.05, y: -0.35 },
        setVariant(i) { const v = variants[i]; frameMat.color.set(v.frame); backMat.color.set(v.back); rings.forEach(r => r.material.color.set(v.frame)); },
        animate() {}, tick() {}
    };
}

function buildTablet() {
    const g = new THREE.Group();
    const W = 1.9, H = 1.24, D = 0.05;
    const variants = [
        { nome: 'Cinza', c: 0x6a6d74 },
        { nome: 'Prata', c: 0xbfc2c8 },
        { nome: 'Lavanda', c: 0xbcb2d8 },
        { nome: 'Menta', c: 0xb5cfc2 }
    ];
    const bodyMat = M.metal(variants[0].c, 0.42);
    g.add(new THREE.Mesh(slab(W, H, D, 0.08, 0.016), bodyMat));
    const front = new THREE.Mesh(panel(W - 0.01, H - 0.01, 0.075), M.black());
    front.position.z = D / 2 + 0.0006;
    const screen = new THREE.Mesh(panel(W - 0.09, H - 0.09, 0.045), M.screen(tabletTex()));
    screen.position.z = D / 2 + 0.0012;
    g.add(front, screen);
    const cam = cameraLens(variants[0].c, 0.042);
    cam.group.position.set(-W / 2 + 0.13, H / 2 - 0.13, -D / 2 - 0.01);
    g.add(cam.group);
    const pen = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.78, 8, 24), M.plastic(0x2b2d33, 0.35));
    pen.rotation.z = Math.PI / 2;
    pen.position.set(0.1, -0.3, -D / 2 - 0.021);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.06, 24), M.plastic(0x111111, 0.4));
    tip.rotation.z = Math.PI / 2;
    tip.position.set(0.1 + 0.43, -0.3, -D / 2 - 0.021);
    g.add(pen, tip);
    return {
        root: g, variants, rest: 0, spin: [-0.5, Math.PI + 0.3], pose: { x: 0.1, y: -0.3 },
        setVariant(i) { bodyMat.color.set(variants[i].c); cam.ring.material.color.set(variants[i].c); },
        animate() {}, tick() {}
    };
}

function buildLaptop() {
    const g = new THREE.Group();
    const W = 2.1, Dp = 1.42, T = 0.055, LT = 0.034;
    const variants = [
        { nome: 'Grafite', c: 0x4a4c53 },
        { nome: 'Prata', c: 0xc6c9ce },
        { nome: 'Azul-noite', c: 0x2e3756 }
    ];
    const bodyMat = M.metal(variants[0].c, 0.38);
    const base = new THREE.Mesh(slab(W, Dp, T, 0.07, 0.014), bodyMat);
    base.rotation.x = -Math.PI / 2;
    g.add(base);

    // teclado (InstancedMesh)
    const cols = 12, rows = 5, kw = 0.122, gap = 0.021, step = kw + gap;
    const keyGeo = new RoundedBoxGeometry(kw, 0.018, 0.112, 2, 0.008);
    const keyMat = M.plastic(0x16171b, 0.55);
    const keys = new THREE.InstancedMesh(keyGeo, keyMat, cols * rows + 1);
    const m4 = new THREE.Matrix4();
    let k = 0;
    const x0 = -((cols - 1) * step) / 2, z0 = -Dp / 2 + 0.2;
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            m4.makeTranslation(x0 + c * step, T / 2 + 0.006, z0 + r * 0.135);
            keys.setMatrixAt(k++, m4);
        }
    }
    m4.makeScale(5.2, 1, 1).setPosition(0, T / 2 + 0.006, z0 + rows * 0.135);
    keys.setMatrixAt(k, m4);
    g.add(keys);

    const pad = new THREE.Mesh(panel(0.78, 0.42, 0.03), M.metal(variants[0].c, 0.22));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, T / 2 + 0.0008, Dp / 2 - 0.28);
    g.add(pad);

    // tampa articulada
    const hinge = new THREE.Group();
    hinge.position.set(0, T / 2, -Dp / 2 + 0.012);
    const lid = new THREE.Group();
    lid.position.set(0, Dp / 2, -LT / 2);
    lid.add(new THREE.Mesh(slab(W, Dp, LT, 0.07, 0.011), bodyMat));
    const bezel = new THREE.Mesh(panel(W - 0.02, Dp - 0.02, 0.06), M.black());
    bezel.position.z = LT / 2 + 0.0006;
    const screenMat = M.screen(laptopTex());
    const screen = new THREE.Mesh(panel(W - 0.1, Dp - 0.13, 0.02), screenMat);
    screen.position.set(0, 0.02, LT / 2 + 0.0012);
    lid.add(bezel, screen);
    hinge.add(lid);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, W * 0.8, 24), M.metal(0x1d1e22, 0.4));
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0, T / 2 + 0.005, -Dp / 2 + 0.03);
    g.add(hinge, barrel);

    const CLOSED = Math.PI / 2 - 0.01, OPEN = -0.3;
    return {
        root: g, variants, rest: 1, spin: [-0.7, 0.7], pose: { x: 0.42, y: 0 },
        setVariant(i) { bodyMat.color.set(variants[i].c); pad.material.color.set(variants[i].c); },
        animate(t) {
            const e = THREE.MathUtils.smoothstep(t, 0, 0.75);
            hinge.rotation.x = THREE.MathUtils.lerp(CLOSED, OPEN, e);
            screenMat.emissiveIntensity = 0.05 + 1.1 * THREE.MathUtils.smoothstep(t, 0.35, 0.9);
        },
        tick() {}
    };
}

function roundedProfile(rIn, t, w, cr = 0.012, seg = 5) {
    // perfil retangular arredondado para LatheGeometry
    const pts = [];
    const corners = [
        [rIn + cr, -w / 2 + cr, Math.PI, 1.5 * Math.PI],
        [rIn + t - cr, -w / 2 + cr, 1.5 * Math.PI, 2 * Math.PI],
        [rIn + t - cr, w / 2 - cr, 0, 0.5 * Math.PI],
        [rIn + cr, w / 2 - cr, 0.5 * Math.PI, Math.PI]
    ];
    for (const [cx, cy, a0, a1] of corners) {
        for (let i = 0; i <= seg; i++) {
            const a = a0 + ((a1 - a0) * i) / seg;
            pts.push(new THREE.Vector2(cx + Math.cos(a) * cr, cy + Math.sin(a) * cr));
        }
    }
    pts.push(pts[0].clone());
    return pts;
}

function buildBand() {
    const g = new THREE.Group();
    const variants = [
        { nome: 'Grafite', c: 0x26272c, m: 0x3c3e44 },
        { nome: 'Rosé', c: 0xe2b3ad, m: 0xd9b8a9 },
        { nome: 'Prata', c: 0xb9bdc4, m: 0xc8cbd0 }
    ];
    const modMat = M.metal(variants[0].m, 0.35);
    const strapMat = M.matte(variants[0].c, 0.72);
    g.add(new THREE.Mesh(slab(0.46, 0.76, 0.11, 0.11, 0.035), modMat));
    const front = new THREE.Mesh(panel(0.43, 0.73, 0.1), M.black());
    front.position.z = 0.0556;
    const screen = new THREE.Mesh(panel(0.37, 0.65, 0.07), M.screen(watchTex()));
    screen.position.z = 0.0562;
    g.add(front, screen);

    const strapGeo = new THREE.LatheGeometry(roundedProfile(0.4, 0.034, 0.36), 128);
    strapGeo.rotateZ(Math.PI / 2);
    strapGeo.scale(1, 1.3, 1);
    const strap = new THREE.Mesh(strapGeo, strapMat);
    strap.position.z = -0.46;
    g.add(strap);
    // sensor traseiro
    const sensor = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.02, 48), M.black());
    sensor.rotation.x = Math.PI / 2;
    sensor.position.z = -0.062;
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.02, 20), M.glow(0x3cff8f));
    led.rotation.y = Math.PI; led.position.z = -0.073;
    g.add(sensor, led);
    return {
        root: g, variants, rest: 0, spin: [-0.6, Math.PI * 1.15], pose: { x: 0.12, y: 0.45 },
        setVariant(i) { modMat.color.set(variants[i].m); strapMat.color.set(variants[i].c); },
        animate() {}, tick() {}
    };
}

function buildBuds() {
    const g = new THREE.Group();
    const variants = [
        { nome: 'Branco', c: 0xf1f1ee },
        { nome: 'Grafite', c: 0x2b2c31 }
    ];
    const shellMat = M.plastic(variants[0].c, 0.28);
    const budMat = M.plastic(variants[0].c, 0.2);
    const W = 0.95, Dp = 0.8;

    const bottom = new THREE.Mesh(slab(W, Dp, 0.36, 0.33, 0.14), shellMat);
    bottom.rotation.x = -Math.PI / 2;
    bottom.position.y = 0.18;
    g.add(bottom);
    const cavity = new THREE.Mesh(panel(0.76, 0.56, 0.24), M.matte(0x0d0d10, 0.9));
    cavity.rotation.x = -Math.PI / 2;
    cavity.position.y = 0.3605;
    g.add(cavity);
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.014, 20), M.glow(0x3cff8f));
    led.position.set(0, 0.25, Dp / 2 + 0.0015);
    g.add(led);

    const hinge = new THREE.Group();
    hinge.position.set(0, 0.36, -Dp / 2 + 0.02);
    const lid = new THREE.Mesh(slab(W, Dp, 0.24, 0.33, 0.1), shellMat);
    lid.rotation.x = -Math.PI / 2;
    lid.position.set(0, 0.12, Dp / 2 - 0.02);
    const lidInner = new THREE.Mesh(panel(0.76, 0.56, 0.22), M.matte(0x111114, 0.85));
    lidInner.rotation.x = Math.PI / 2;
    lidInner.position.set(0, -0.001, Dp / 2 - 0.02);
    hinge.add(lid, lidInner);
    g.add(hinge);

    const buds = [-1, 1].map(side => {
        const b = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.15, 48, 32), budMat);
        body.scale.set(1, 0.82, 1.05);
        const touch = new THREE.Mesh(new THREE.CircleGeometry(0.075, 40), M.metal(0x9aa0a8, 0.25));
        touch.rotation.x = -Math.PI / 2;
        touch.position.y = 0.123;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 24), M.matte(0x8e9096, 0.85));
        tip.scale.set(1, 0.9, 1.1);
        tip.position.set(side * 0.06, -0.07, -0.05);
        const wing = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 12, 32, Math.PI * 1.1), M.matte(0x8e9096, 0.85));
        wing.rotation.set(Math.PI / 2, 0, side > 0 ? 0.4 : Math.PI - 0.4);
        wing.position.set(-side * 0.08, -0.02, 0.06);
        b.add(body, touch, tip, wing);
        b.userData.side = side;
        b.position.set(side * 0.2, 0.32, 0.02);
        g.add(b);
        return b;
    });

    return {
        root: g, variants, rest: 0.62, spin: [-0.6, 0.9], pose: { x: 0.5, y: 0 },
        setVariant(i) { shellMat.color.set(variants[i].c); budMat.color.set(variants[i].c); },
        animate(t) {
            const open = THREE.MathUtils.smoothstep(t, 0, 0.45);
            hinge.rotation.x = -1.85 * open;
            const rise = THREE.MathUtils.smoothstep(t, 0.35, 0.95);
            buds.forEach(b => {
                const s = b.userData.side;
                b.position.set(s * (0.2 + 0.2 * rise), 0.32 + 0.5 * rise, 0.02 + 0.08 * rise);
                b.rotation.set(-0.3 * rise, s * 0.6 * rise, s * -0.5 * rise);
            });
        },
        tick(time) {
            buds.forEach(b => { b.position.y += Math.sin(time * 2 + b.userData.side) * 0.0015; });
        }
    };
}

function buildTV(opts) {
    const g = new THREE.Group();
    const W = 2.5, H = 1.45;
    const variants = [
        { nome: 'Titan', c: 0x1c1d22 },
        { nome: 'Prata', c: 0x8b8e95 }
    ];
    const frameMat = M.metal(variants[0].c, 0.35);
    g.add(new THREE.Mesh(slab(W, H, 0.045, 0.03, 0.01), frameMat));
    const base = new THREE.Mesh(panel(W - 0.016, H - 0.016, 0.02), M.black());
    base.position.z = 0.0228;

    let tex;
    if (opts.video) {
        tex = new THREE.VideoTexture(opts.video);
        tex.colorSpace = THREE.SRGBColorSpace;
    } else {
        tex = canvasTex(1600, 930, (ctx, w, h) => galaxyWallpaper(ctx, w, h, 5));
    }
    const screenMat = M.screen(tex);
    const screen = new THREE.Mesh(panel(W - 0.04, H - 0.04, 0.01), screenMat);
    screen.position.z = 0.0234;
    g.add(base, screen);

    const backBox = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.95, 0.1, 4, 0.03), M.plastic(0x17181c, 0.6));
    backBox.position.set(0, -0.1, -0.07);
    const neck = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.42, 0.05, 3, 0.02), frameMat);
    neck.position.set(0, -H / 2 - 0.12, -0.07);
    const foot = new THREE.Mesh(slab(1.0, 0.42, 0.035, 0.08, 0.012), frameMat);
    foot.rotation.x = -Math.PI / 2;
    foot.position.set(0, -H / 2 - 0.33, -0.05);
    g.add(backBox, neck, foot);
    return {
        root: g, variants, rest: 1, spin: [-0.55, 0.55], pose: { x: 0.04, y: -0.2 },
        setVariant(i) { frameMat.color.set(variants[i].c); },
        animate(t) { screenMat.emissiveIntensity = 0.03 + 1.12 * THREE.MathUtils.smoothstep(t, 0.05, 0.55); },
        tick() {}
    };
}

function buildWasher() {
    const g = new THREE.Group();
    const W = 1.25, H = 1.75, D = 1.2;
    const variants = [
        { nome: 'Inox Black', c: 0x2f3137, metal: 0.65, r: 0.32 },
        { nome: 'Branco', c: 0xeef0f2, metal: 0, r: 0.25 },
        { nome: 'Inox', c: 0xaeb1b6, metal: 0.9, r: 0.3 }
    ];
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: variants[0].c, metalness: variants[0].metal, roughness: variants[0].r, clearcoat: 0.7, clearcoatRoughness: 0.12 });
    g.add(new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 6, 0.07), bodyMat));

    const zf = D / 2;
    const strip = new THREE.Mesh(panel(W - 0.1, 0.26, 0.04), M.black());
    strip.position.set(0, H / 2 - 0.2, zf + 0.001);
    const display = new THREE.Mesh(panel(0.44, 0.13, 0.02), M.screen(washerTex()));
    display.position.set(0.12, H / 2 - 0.2, zf + 0.002);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.082, 0.05, 48), M.metal(0xd4d7dc, 0.15));
    knob.rotation.x = Math.PI / 2;
    knob.position.set(-0.38, H / 2 - 0.2, zf + 0.026);
    const drawer = new THREE.Mesh(panel(0.36, 0.008, 0.004), M.black());
    drawer.position.set(-0.38, H / 2 - 0.36, zf + 0.001);
    g.add(strip, display, knob, drawer);

    // porta + tambor
    const doorY = -0.12;
    const recess = new THREE.Mesh(new THREE.CircleGeometry(0.44, 64), M.matte(0x060608, 0.9));
    recess.position.set(0, doorY, zf + 0.002);
    const drum = new THREE.Group();
    drum.position.set(0, doorY, zf + 0.006);
    const drumBack = new THREE.Mesh(new THREE.CircleGeometry(0.36, 64), new THREE.MeshPhysicalMaterial({ map: drumTex(), metalness: 0.9, roughness: 0.35 }));
    drum.add(drumBack);
    for (let i = 0; i < 3; i++) {
        const paddle = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.16, 0.05, 2, 0.02), M.metal(0xb0b4ba, 0.3));
        const a = (i / 3) * Math.PI * 2;
        paddle.position.set(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.025);
        paddle.rotation.z = a + Math.PI / 2;
        drum.add(paddle);
    }
    g.add(recess, drum);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.47, doorY, zf + 0.04);
    const door = new THREE.Group();
    door.position.x = 0.47;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.055, 32, 128), M.metal(0x2c2e33, 0.18));
    const inner = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.025, 20, 96), M.metal(0xc9ccd1, 0.12));
    inner.position.z = 0.02;
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.4, 64), new THREE.MeshPhysicalMaterial({
        color: 0x5b6b8a, transparent: true, opacity: 0.28, roughness: 0.02, metalness: 0, clearcoat: 1, depthWrite: false
    }));
    glass.position.z = 0.03;
    door.add(ring, inner, glass);
    doorPivot.add(door);
    g.add(doorPivot);

    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.06, 20), M.plastic(0x111111));
        foot.position.set(sx * (W / 2 - 0.12), -H / 2 - 0.03, sz * (D / 2 - 0.12));
        g.add(foot);
    });

    let speed = 1.5;
    return {
        root: g, variants, rest: 0.25, spin: [-0.65, 0.65], pose: { x: 0.08, y: -0.4 },
        setVariant(i) { const v = variants[i]; bodyMat.color.set(v.c); bodyMat.metalness = v.metal; bodyMat.roughness = v.r; },
        animate(t) {
            speed = 1.5 + 14 * THREE.MathUtils.smoothstep(t, 0.1, 0.7);
            doorPivot.rotation.y = -1.25 * THREE.MathUtils.smoothstep(t, 0.82, 1);
        },
        tick(time, dt) { drum.rotation.z -= dt * speed; }
    };
}

function buildGeneric(opts, produto) {
    const g = new THREE.Group();
    const variants = [{ nome: 'Vidro', c: 0x1a1b2e }];
    const frame = new THREE.Mesh(slab(1.3, 1.62, 0.07, 0.1, 0.022), M.metal(0x2a2c35, 0.25));
    g.add(frame);
    const mat = new THREE.MeshPhysicalMaterial({ map: initialsTex(produto.nome), roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03 });
    const face = new THREE.Mesh(panel(1.22, 1.54, 0.085), mat);
    face.position.z = 0.0362;
    g.add(face);
    if (produto.foto) {
        new THREE.TextureLoader().load(produto.foto, tex => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = ANISO;
            // "contain": mantém a proporção da foto dentro do cartão
            const a = tex.image.width / tex.image.height, cardA = 1.22 / 1.54;
            if (a > cardA) { tex.repeat.set(1, a / cardA); tex.offset.set(0, (1 - a / cardA) / 2); }
            else { tex.repeat.set(cardA / a, 1); tex.offset.set((1 - cardA / a) / 2, 0); }
            tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
            mat.color.set(0xffffff);
            mat.map = tex;
            mat.needsUpdate = true;
        });
    }
    return {
        root: g, variants, rest: 0, spin: [-0.6, 0.6], pose: { x: 0, y: -0.2 },
        setVariant() {}, animate() {}, tick() {}
    };
}

const BUILDERS = {
    phone: [buildPhone, 1.0],
    tablet: [buildTablet, 1.08],
    laptop: [buildLaptop, 1.1],
    band: [buildBand, 0.82],
    buds: [buildBuds, 0.86],
    tv: [buildTV, 1.2],
    washer: [buildWasher, 1.0],
    generic: [buildGeneric, 0.95]
};

/**
 * Cria o modelo 3D de um produto. Retorna um objeto com:
 *  holder (Group para posicionar), model (API da categoria), size (escala base)
 */
export function makeProduct(produto, opts = {}) {
    const [build, factor] = BUILDERS[produto.categoria] || BUILDERS.generic;
    const model = build(opts, produto);
    model.animate(model.rest);

    const inner = model.root;
    const box = new THREE.Box3().setFromObject(inner);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    inner.position.sub(center);

    const norm = new THREE.Group();
    norm.add(inner);
    norm.scale.setScalar((2 / Math.max(size.x, size.y, size.z)) * factor);

    const pose = new THREE.Group(); // inclinação de "foto de catálogo"
    pose.rotation.set(model.pose.x, model.pose.y, 0);
    pose.add(norm);

    const holder = new THREE.Group();
    holder.add(pose);
    holder.userData.produto = produto;
    return { holder, pose, model };
}
