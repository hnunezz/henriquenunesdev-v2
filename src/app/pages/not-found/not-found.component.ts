import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { RevealDirective } from '../../core/directives/reveal.directive';
import { SEOService } from '../../core/services/seo.service';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, TranslateModule, RevealDirective],
  templateUrl: './not-found.component.html',
  styleUrl: './not-found.component.scss',
})
export class NotFoundComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private meta = inject(Meta);
  private seoService = inject(SEOService);

  // Caminho que a pessoa tentou acessar, sem query string nem fragmento
  readonly path = this.router.url.split(/[?#]/)[0];

  readonly shortcuts = [
    { labelKey: 'NAV.PROJECTS', anchor: '/projects' },
    { labelKey: 'NAV.STUDIO', anchor: '/studio' },
    { labelKey: 'NAV.ARTICLES', anchor: '/articles' },
    { labelKey: 'NAV.CONTACT', anchor: '/contact' },
  ];

  ngOnInit(): void {
    this.seoService.updateSEO({
      title: 'Página não encontrada',
      description: 'O endereço acessado não existe no portfólio de Henrique Nunes.',
      url: this.path,
    });
    this.meta.updateTag({ name: 'robots', content: 'noindex, follow' });
  }

  ngOnDestroy(): void {
    this.meta.updateTag({ name: 'robots', content: 'index, follow' });
  }
}
