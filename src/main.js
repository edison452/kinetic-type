import './style.css';
import { WORDMARK_CONFIG } from './config.js';
import { ParticleWordmark } from './engine/ParticleWordmark.js';

async function bootstrap() {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  document.querySelectorAll('[data-wordmark]').forEach((el) => {
    new ParticleWordmark(el, WORDMARK_CONFIG);
  });
}

bootstrap();
