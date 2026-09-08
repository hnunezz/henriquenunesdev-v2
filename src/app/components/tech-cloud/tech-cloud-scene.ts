import * as THREE from 'three';
import { TECHS, type TechDef } from './tech-icons';

export interface TechHover {
  label: string;
  hex: string;
  /** Position in CSS pixels relative to the canvas. */
  x: number;
  y: number;
}

interface SceneOptions {
  reducedMotion: boolean;
  /** Background/fog colour as a CSS hex string, e.g. `#0a0a0a`. */
  background: string;
  onHover: (hover: TechHover | null) => void;
}

const MONO_COLOR = new THREE.Color('#8b8b95');
const ICON_SIZE = 256;

function drawIcon(path: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ICON_SIZE;
  const ctx = canvas.getContext('2d')!;
  const pad = ICON_SIZE * 0.14;
  const scale = (ICON_SIZE - pad * 2) / 24;
  ctx.translate(pad, pad);
  ctx.scale(scale, scale);
  // White fill — colour comes from the material, so a single texture can
  // be tinted anywhere between mono and brand.
  ctx.fillStyle = '#ffffff';
  ctx.fill(new Path2D(path));

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

interface Chip {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  def: TechDef;
  texture: THREE.CanvasTexture;
  brand: THREE.Color;
  /** Rest position on the shell, before per-frame orbit + bob. */
  home: THREE.Vector3;
  phase: number;
  bobSpeed: number;
  /** Independent timing for the self-lighting colour pulse. */
  pulsePhase: number;
  pulseSpeed: number;
}

/**
 * A slowly drifting field of technology logos. Framework-agnostic: give
 * it a canvas and drive it with `start` / `stop` / `setPointer` / `resize`.
 *
 * Logos sit mono most of the time and drift into their brand colour on
 * their own staggered schedule; hovering one snaps it fully lit. Each
 * logo orbits the origin by position and always billboards to the camera,
 * so nothing turns edge-on as it spins. Pointer parallax nudges the
 * camera, never the cloud.
 */
export class TechCloudScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly raycaster = new THREE.Raycaster();
  private readonly chips: Chip[] = [];

  private readonly pointer = new THREE.Vector2(0, 0);
  private readonly parallax = new THREE.Vector2(0, 0);
  private pointerActive = false;
  private spin = 0;
  private hovered: Chip | null = null;

  private rafId = 0;
  private running = false;
  private lastTime = 0;
  private width = 1;
  private height = 1;
  private readonly tmp = new THREE.Vector3();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: SceneOptions,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'low-power',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    this.camera.position.set(0, 0, 16);
    this.camera.lookAt(0, 0, 0);

    this.scene.fog = new THREE.Fog(0x000000, 14, 34);
    this.setTheme(this.options.background);

    this.buildChips();
    this.resize(canvas.clientWidth || 1, canvas.clientHeight || 1);
    this.renderFrame(0);
  }

  private buildChips(): void {
    const geometry = new THREE.PlaneGeometry(2.6, 2.6);
    const count = TECHS.length;

    TECHS.forEach((def, i) => {
      const texture = drawIcon(def.icon.path);
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        opacity: 1,
      });
      material.color.copy(MONO_COLOR);
      const mesh = new THREE.Mesh(geometry, material);

      // Even spread on a spherical shell (Fibonacci) so nothing clumps.
      const y = 1 - (2 * (i + 0.5)) / count;
      const r = Math.sqrt(1 - y * y);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 7 + Math.random() * 2;
      const home = new THREE.Vector3(
        Math.cos(theta) * r * radius,
        y * radius * 0.8,
        Math.sin(theta) * r * radius,
      );
      mesh.position.copy(home);

      this.scene.add(mesh);
      this.chips.push({
        mesh,
        def,
        texture,
        brand: new THREE.Color(`#${def.icon.hex}`),
        home,
        phase: Math.random() * Math.PI * 2,
        bobSpeed: 0.35 + Math.random() * 0.4,
        pulsePhase: Math.random() * Math.PI * 2,
        pulseSpeed: 0.12 + Math.random() * 0.22,
      });
    });
  }

  setTheme(background: string): void {
    const c = new THREE.Color(background);
    (this.scene.fog as THREE.Fog).color.copy(c);
    this.renderer.setClearColor(c, 0);
  }

  setPointer(nx: number, ny: number, active: boolean): void {
    this.pointerActive = active;
    if (active) this.pointer.set(nx, ny);
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      this.rafId = requestAnimationFrame(tick);
      this.renderFrame((now - this.lastTime) / 1000);
      this.lastTime = now;
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  private renderFrame(dt: number): void {
    const delta = Math.min(Math.max(dt, 0), 0.05);
    const t = performance.now() / 1000;
    const reduced = this.options.reducedMotion;

    // Pointer parallax nudges the camera; the cloud itself only spins.
    const targetX = this.pointerActive ? this.pointer.x : 0;
    const targetY = this.pointerActive ? this.pointer.y : 0;
    this.parallax.x += (targetX - this.parallax.x) * 0.05;
    this.parallax.y += (targetY - this.parallax.y) * 0.05;
    if (!reduced) {
      this.camera.position.x = this.parallax.x * 3;
      this.camera.position.y = this.parallax.y * 2;
      this.camera.lookAt(0, 0, 0);
    }

    if (!reduced) this.spin += delta * 0.12;
    const cos = Math.cos(this.spin);
    const sin = Math.sin(this.spin);

    for (const chip of this.chips) {
      const { home } = chip;
      chip.mesh.position.set(
        home.x * cos - home.z * sin,
        home.y + (reduced ? 0 : Math.sin(t * chip.bobSpeed + chip.phase) * 0.3),
        home.x * sin + home.z * cos,
      );
      chip.mesh.quaternion.copy(this.camera.quaternion);

      const dist = chip.mesh.position.distanceTo(this.camera.position);
      const depth = THREE.MathUtils.clamp((dist - 10) / 13, 0, 1);
      const isHover = this.hovered === chip;

      // Self-lighting: a slow wave that only crosses into "lit" near its
      // crest, so each logo colours up briefly on its own cadence.
      const wave = Math.sin(t * chip.pulseSpeed + chip.pulsePhase);
      const auto = reduced ? 0 : THREE.MathUtils.smoothstep(wave, 0.55, 0.95);
      const lit = isHover ? 1 : auto;

      chip.mesh.material.color.copy(MONO_COLOR).lerp(chip.brand, lit);
      chip.mesh.material.opacity = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(1, 0.22, depth),
        1,
        Math.max(lit, isHover ? 1 : 0),
      );

      const base = THREE.MathUtils.lerp(1.05, 0.6, depth);
      const target = (isHover ? 1.3 : 1 + lit * 0.12) * base;
      chip.mesh.scale.setScalar(
        THREE.MathUtils.lerp(chip.mesh.scale.x || target, target, 0.15),
      );
    }

    this.updateHover();
    this.renderer.render(this.scene, this.camera);
  }

  private updateHover(): void {
    let next: Chip | null = null;

    if (this.pointerActive) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(
        this.chips.map((c) => c.mesh),
        false,
      );
      if (hits.length) {
        next = this.chips.find((c) => c.mesh === hits[0].object) ?? null;
      }
    }

    this.hovered = next;

    if (!next) {
      this.options.onHover(null);
      return;
    }

    this.tmp.copy(next.mesh.position).project(this.camera);
    this.options.onHover({
      label: next.def.label,
      hex: `#${next.def.icon.hex}`,
      x: (this.tmp.x * 0.5 + 0.5) * this.width,
      y: (-this.tmp.y * 0.5 + 0.5) * this.height,
    });
  }

  dispose(): void {
    this.stop();
    for (const chip of this.chips) {
      chip.texture.dispose();
      chip.mesh.material.dispose();
    }
    this.chips[0]?.mesh.geometry.dispose();
    this.renderer.dispose();
  }
}
