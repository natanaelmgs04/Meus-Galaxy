// =============================================================================
// Palco 3D compartilhado: renderer, câmera, iluminação de estúdio e loop
// =============================================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { setAnisotropy } from './models.js';

export class Stage {
    constructor(canvas, { fov = 30, z = 9, maxDpr = 1.75 } = {}) {
        this.canvas = canvas;
        this.isMobile = matchMedia('(max-width: 767px)').matches;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : maxDpr));
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.05;
        this.renderer.setClearColor(0x000000, 0);
        setAnisotropy(Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
        this.camera.position.set(0, 0, z);

        // Ambiente de estúdio (reflexos realistas nos metais e vidros)
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environmentIntensity = 0.95;

        // Luz principal + luzes de recorte nas cores da marca
        const key = new THREE.DirectionalLight(0xffffff, 2.4);
        key.position.set(3, 4, 6);
        const rimPink = new THREE.DirectionalLight(0xf72585, 4.5);
        rimPink.position.set(-6, 2, -4);
        const rimBlue = new THREE.DirectionalLight(0x4361ee, 5);
        rimBlue.position.set(6, -1, -4);
        const top = new THREE.DirectionalLight(0x4cc9f0, 1.2);
        top.position.set(0, 6, 1);
        this.scene.add(key, rimPink, rimBlue, top);
        this.lights = { key, rimPink, rimBlue, top };

        this.clock = new THREE.Clock();
        this.callbacks = [];
        this.running = true;
        this.visible = true;

        this.resize = this.resize.bind(this);
        this.resize();
        new ResizeObserver(this.resize).observe(canvas);
        window.addEventListener('resize', this.resize);

        // Só renderiza quando o canvas está visível na tela
        new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }).observe(canvas);
        document.addEventListener('visibilitychange', () => { this.running = !document.hidden; });

        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    onFrame(fn) { this.callbacks.push(fn); }

    resize() {
        const w = this.canvas.clientWidth || window.innerWidth;
        const h = this.canvas.clientHeight || window.innerHeight;
        this.isMobile = w < 768;
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.width = w; this.height = h;
    }

    // Largura visível do mundo (em unidades 3D) na profundidade z=0
    viewSize() {
        const dist = this.camera.position.z;
        const h = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * dist;
        return { w: h * this.camera.aspect, h };
    }

    loop() {
        requestAnimationFrame(this.loop);
        const dt = Math.min(this.clock.getDelta(), 0.05);
        const t = this.clock.elapsedTime;
        if (!this.running || !this.visible) return;
        for (const fn of this.callbacks) fn(t, dt);
        this.renderer.render(this.scene, this.camera);
    }
}

// Suavização exponencial independente de FPS
export const damp = (a, b, lambda, dt) => THREE.MathUtils.lerp(a, b, 1 - Math.exp(-lambda * dt));
