import './styles.css';
import { GameEngine } from './core/Engine';
const root = document.getElementById('game-root');
if (!root) throw new Error('Game root element was not found');
const engine = new GameEngine();
void engine.start(root).catch((error: unknown) => {
  const loading = document.getElementById('loading');
  if (loading) loading.textContent = error instanceof Error ? error.message : 'ENGINE INITIALIZATION FAILED';
  console.error(error);
});
window.addEventListener('pagehide', () => engine.dispose(), { once: true });
document.getElementById('fire')?.addEventListener('pointerdown', () => {
  const reticle = document.querySelector('.reticle'); reticle?.classList.add('hit');
  window.setTimeout(() => reticle?.classList.remove('hit'), 90);
});