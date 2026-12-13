import './style.css';
import { Game } from './core/Game';

const canvas = document.getElementById('view');
const bar = document.getElementById('load-bar');
const label = document.getElementById('load-label');

if (!(canvas instanceof HTMLCanvasElement) || !bar || !label) {
  throw new Error('Missing game shell');
}

const game = new Game(canvas, (n, text) => {
  bar.style.width = `${Math.round(n * 100)}%`;
  label.textContent = text;
});

game.start().catch((err: unknown) => {
  label.textContent = err instanceof Error ? err.message : 'The campus failed to start.';
});
