import './style.css';
import { ParticleWordmark } from './engine/ParticleWordmark.js';

async function bootstrap() {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  document.querySelectorAll('[data-wordmark]').forEach((el) => {
    new ParticleWordmark(el);
  });
}

bootstrap();
