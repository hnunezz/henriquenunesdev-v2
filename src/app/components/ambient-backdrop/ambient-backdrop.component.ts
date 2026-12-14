import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';

/**
 * Camada de fundo viva (inspirada na Resend): brilhos roxos discretos à
 * deriva, grão, luz percorrendo as bordas da coluna e um glow que segue o
 * cursor. Tudo fica atrás do conteúdo e ignora eventos de ponteiro.
 */
@Component({
  selector: 'app-ambient-backdrop',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ambient-backdrop.component.html',
  styleUrl: './ambient-backdrop.component.scss',
  host: { 'aria-hidden': 'true' },
})
export class AmbientBackdropComponent {
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cursor = viewChild<ElementRef<HTMLElement>>('cursor');

  constructor() {
    afterNextRender(() => this.trackCursor());
  }

  private trackCursor(): void {
    const el = this.cursor()?.nativeElement;
    if (!el) return;

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointer.matches || reducedMotion.matches) return;

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 3;
    let x = targetX;
    let y = targetY;
    let frame = 0;

    const tick = () => {
      x += (targetX - x) * 0.08;
      y += (targetY - y) * 0.08;
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      frame =
        Math.abs(targetX - x) > 0.3 || Math.abs(targetY - y) > 0.3
          ? requestAnimationFrame(tick)
          : 0;
    };

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      el.classList.add('is-active');
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const onLeave = () => el.classList.remove('is-active');

    this.zone.runOutsideAngular(() => {
      window.addEventListener('pointermove', onMove, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeave);
    });

    this.destroyRef.onDestroy(() => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      cancelAnimationFrame(frame);
    });
  }
}
