import { ice } from './ice.mjs';

export const sideways = () => window.matchMedia('(max-width: 640px)').matches;

export function paintSheet(canvas, board, aim, phase, sweeping, shot, previousShot) {
  const context = canvas.getContext('2d');
  const size = canvas.getBoundingClientRect();
  const density = Math.min(window.devicePixelRatio || 1, 3);
  const width = Math.max(1, Math.round(size.width * density));
  const height = Math.max(1, Math.round(size.height * density));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const c = context;
  if (sideways()) c.setTransform(0, -height / ice.width, width / ice.height, 0, 0, height);
  else c.setTransform(width / ice.width, 0, 0, height / ice.height, 0, 0);
  const wash = c.createLinearGradient(0, 0, ice.width, ice.height);
  wash.addColorStop(0, '#f4faf8');
  wash.addColorStop(.6, '#e3f0ee');
  wash.addColorStop(1, '#cadae0');
  c.fillStyle = wash;
  c.fillRect(0, 0, ice.width, ice.height);
  function line(x1, y1, x2, y2, colour, stroke = 1) {
    c.strokeStyle = colour;
    c.lineWidth = stroke;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  }
  function disc(x, y, radius, colour) {
    c.fillStyle = colour;
    c.beginPath(); c.arc(x, y, radius, 0, Math.PI * 2); c.fill();
  }
  // Fixed ice grain; stable when stones move and independent of the daily puzzle.
  for (let i = 0; i < 115; i++) {
    const x = (i * 97 + 13) % ice.width, y = (i * 53 + 19) % ice.height;
    line(x, y, x + 1, y - 2, '#bfd1d07a', .5);
  }
  disc(ice.centre, ice.tee, ice.house + .8, '#526f7a');
  disc(ice.centre, ice.tee, ice.house, '#457a91');
  disc(ice.centre, ice.tee, ice.house * 2 / 3, '#f4f1df');
  disc(ice.centre, ice.tee, ice.house / 3, '#b35447');
  disc(ice.centre, ice.tee, 6, '#fff8df');
  line(ice.centre, 0, ice.centre, ice.height, '#4d6c6b77', .9);
  line(0, ice.tee, ice.width, ice.tee, '#4d606e88', .8);
  line(0, ice.back, ice.width, ice.back, '#6e8889', .8);
  line(0, 237, ice.width, 237, '#ac574c', 3);
  line(ice.centre - 13, ice.start + 10, ice.centre + 13, ice.start + 10, '#435654', 3);
  if (phase === 'ready') {
    c.setLineDash([3, 4]);
    line(ice.centre, ice.start - 9, ice.centre + aim, ice.tee, '#294743', 1.5);
    c.setLineDash([]);
    c.strokeStyle = '#344a42'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(ice.centre + aim, ice.tee, 4, 0, Math.PI * 2); c.stroke();
  }
  if (previousShot) {
    c.strokeStyle = '#375f83'; c.lineWidth = 2;
    c.setLineDash([2, 5]);
    c.beginPath();
    previousShot.path.forEach(({x, y}, i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.stroke();
    c.setLineDash([]);
    const {x, y} = previousShot.path.at(-1);
    c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 6, y); c.lineTo(x, y + 6);
    c.lineTo(x - 6, y); c.closePath();
    c.fillStyle = '#fffbee'; c.fill(); c.stroke();
  }
  if (shot) {
    c.strokeStyle = '#37685f'; c.lineWidth = 2;
    c.beginPath();
    shot.path.forEach(({x, y}, i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.stroke();
    // Small crossbars give swept ice its own texture even in greyscale.
    let brushSpacing = 0;
    for (let i = 1; i < shot.path.length; i++) {
      const a = shot.path[i - 1], b = shot.path[i];
      if (!b.swept) { brushSpacing = 0; continue; }
      const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
      if (!length) continue;
      brushSpacing -= length;
      if (brushSpacing <= 0) {
        const nx = -dy / length * 3, ny = dx / length * 3;
        line(b.x - nx, b.y - ny, b.x + nx, b.y + ny, '#874825', 2);
        brushSpacing = 7;
      }
    }
  }
  for (const rock of board.rocks) {
    if (!rock.active) continue;
    const {x, y} = rock;
    disc(x + .8, y + 1.3, 7.5, '#324c5366');
    disc(x, y, 7, '#203a3c');
    disc(x, y - .35, 6.1, '#9daba5');
    disc(x, y - .9, 4.95, rock.kind === 'player' ? '#af4635' : '#215c81');
    if (rock.kind === 'player') {
      line(x - 2.6, y - 1.1, x + 2.6, y - 1.1, '#fff2cd', 1.55);
    } else {
      line(x - 1.9, y - 2.8, x + 1.9, y + .8, '#fff4dc', 1.35);
      line(x - 1.9, y + .8, x + 1.9, y - 2.8, '#fff4dc', 1.35);
    }
    if (rock.kind === 'player' && sweeping) {
      const offset = Math.sin(y * .36) * 4;
      line(x + offset - 5, y - 14, x + offset + 6, y - 13, '#9e442f', 3.2);
      line(x + offset + 1, y - 13, x + offset + 6, y - 23, '#334842', 1.6);
    }
  }
}
