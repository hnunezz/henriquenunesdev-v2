import { BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { config } from './app/app.config.server';

// A partir do patch de segurança da 19.2.x o bootstrap do servidor precisa
// repassar o BootstrapContext; sem ele o prerender falha com NG0401.
const bootstrap = (context: BootstrapContext) =>
  bootstrapApplication(AppComponent, config, context);

export default bootstrap;
