import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ThemeService } from '../../core/services/theme.service';
import { TECH_LABELS } from './tech-list';
import type { TechCloudScene, TechHover } from './tech-cloud-scene';

@Component({
  selector: 'app-tech-cloud',
  imports: [],
  templateUrl: './tech-cloud.component.html',
  styleUrl: './tech-cloud.component.scss',
})
export class TechCloudComponent {
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  private readonly themeService = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly labels = TECH_LABELS;
  protected readonly ready = signal(false);
  protected readonly hover = signal<TechHover | null>(null);

  private scene?: TechCloudScene;
  private onScreen = true;

  constructor() {
    afterNextRender(() => void this.init());

    effect(() => {
      this.themeService.currentTheme();
      this.scene?.setTheme(this.readBackground());
    });
  }

  private async init(): Promise<void> {
    const canvasEl = this.canvas().nativeElement;
    const hostEl = this.host().nativeElement;
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    const { TechCloudScene } = await import('./tech-cloud-scene');
    const scene = new TechCloudScene(canvasEl, {
      reducedMotion,
      background: this.readBackground(),
      onHover: (h) => this.hover.set(h),
    });
    this.scene = scene;
    this.ready.set(true);
    scene.start();

    const resizeObserver = new ResizeObserver(() => {
      const rect = hostEl.getBoundingClientRect();
      scene.resize(rect.width, rect.height);
    });
    resizeObserver.observe(hostEl);

    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          this.onScreen = entry.isIntersecting;
          if (entry.isIntersecting && !document.hidden) scene.start();
          else scene.stop();
        }
      },
      { threshold: 0.05 },
    );
    visibilityObserver.observe(hostEl);

    const onVisibilityChange = () => {
      if (document.hidden) scene.stop();
      else if (this.onScreen) scene.start();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onPointerMove = (ev: PointerEvent) => {
      const rect = canvasEl.getBoundingClientRect();
      const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((ev.clientY - rect.top) / rect.height) * 2 - 1);
      scene.setPointer(nx, ny, true);
    };
    const onPointerLeave = () => {
      scene.setPointer(0, 0, false);
      this.hover.set(null);
    };
    hostEl.addEventListener('pointermove', onPointerMove);
    hostEl.addEventListener('pointerleave', onPointerLeave);

    this.destroyRef.onDestroy(() => {
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      hostEl.removeEventListener('pointermove', onPointerMove);
      hostEl.removeEventListener('pointerleave', onPointerLeave);
      scene.dispose();
    });
  }

  private readBackground(): string {
    const value = getComputedStyle(document.body)
      .getPropertyValue('--bg-app')
      .trim();
    return value || '#0a0a0a';
  }
}
