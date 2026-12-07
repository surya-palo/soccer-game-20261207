// Striker Showdown — render.js
// Everything drawn on the canvas: pitch, crowd, players, ball, scoreboard,
// banners and screens. One job: turn match state into pixels.

import { PITCH, TEAMS } from './config.js';
import { pitchBounds, goalMouth } from './physics.js';
import { clockText } from './match.js';

const STRIPES = 12;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawPitch(ctx, time) {
  const b = pitchBounds();
  // Surround: dark stands.
  ctx.fillStyle = '#17251c';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  // Mown stripes.
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(b.left + (PITCH.width / STRIPES) * i, b.top, PITCH.width / STRIPES + 1, PITCH.height);
  }
  // Touchlines and markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(b.left, b.top, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(b.left + PITCH.width / 2, b.top);
  ctx.lineTo(b.left + PITCH.width / 2, b.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(b.left + PITCH.width / 2, b.top + PITCH.height / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.left + PITCH.width / 2, b.top + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [0, 1]) {
    const x0 = side === 0 ? b.left : b.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 132), b.top + 92, 132, PITCH.height - 184);
    ctx.strokeRect(Math.min(x0, x0 + dir * 54), b.top + 182, 54, PITCH.height - 364);
    ctx.beginPath();
    ctx.arc(x0 + dir * 110, b.top + PITCH.height / 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0, b.top, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0, b.bottom, 14, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
  drawGoals(ctx);
}

function drawGoals(ctx) {
  const b = pitchBounds();
  for (const teamKey of ['home', 'away']) {
    const g = goalMouth(teamKey);
    const x = teamKey === 'home' ? g.x - PITCH.goalDepth : g.x;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, g.yTop, PITCH.goalDepth, PITCH.goalWidth);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(x, g.yTop, PITCH.goalDepth, PITCH.goalWidth);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const nx = x + (PITCH.goalDepth / 5) * i;
      ctx.beginPath();
      ctx.moveTo(nx, g.yTop);
      ctx.lineTo(nx, g.yBottom);
      ctx.stroke();
    }
    for (let i = 1; i < 9; i++) {
      const ny = g.yTop + (PITCH.goalWidth / 9) * i;
      ctx.beginPath();
      ctx.moveTo(x, ny);
      ctx.lineTo(x + PITCH.goalDepth, ny);
      ctx.stroke();
    }
  }
}

// The crowd: coloured dots in the stands that bounce when excited.
export function drawCrowd(ctx, match, time) {
  const b = pitchBounds();
  const excitement = match.crowdExcitement;
  const palette = ['#f87171', '#fbbf24', '#60a5fa', '#f472b6', '#a3e635', '#e5e7eb', '#fb923c'];
  const gap = 15;
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const dot = (x, y, phase) => {
    const bounce = excitement > 0.5 ? Math.abs(Math.sin(time / 130 + phase)) * 9 * excitement : Math.sin(time / 900 + phase) * 1.2;
    ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
    ctx.beginPath();
    ctx.arc(x, y - bounce, 4.2, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let x = b.left - 34; x <= b.right + 34; x += gap) {
    dot(x, b.top - 26, x * 0.13);
    dot(x, b.top - 10, x * 0.07 + 2);
    dot(x, b.bottom + 12, x * 0.11 + 4);
    dot(x, b.bottom + 28, x * 0.05 + 1);
  }
  for (let y = b.top + 10; y <= b.bottom - 10; y += gap) {
    dot(b.left - 26, y, y * 0.09);
    dot(b.right + 26, y, y * 0.06 + 3);
  }
}

function drawPlayer(ctx, p, match, time) {
  const team = TEAMS[p.team];
  const isControlled = match.controlled === p && match.phase !== 'title';
  const bob = Math.sin(time / 160 + p.number * 1.7) * 1.5;
  // Selection ring and stamina arc under the controlled player.
  if (isControlled) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100));
    ctx.stroke();
    ctx.strokeStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100));
    ctx.stroke();
  }
  // Shadow, then the kit: body circle, head, boots and number.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.fillRect(p.x - 7, p.y + bob + 8, 14, 6);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob - 4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + bob + 1);
  if (p.role === 'keeper') {
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText('GK', p.x, p.y + bob - 20);
  }
  if (p.kickFlash > 0) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, p.kickFlash / 6)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 18 + (8 - p.kickFlash), 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z * 1.6;
  const scale = 1 + ball.z / 160;
  // Shadow stays on the grass; the ball rises above it.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 9, 9 * (1 - ball.z / 260), 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const y = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, y, 9 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ball.x, y, 9 * scale, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagon that spins with the ball, so it reads at speed.
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 5;
    const px = ball.x + Math.cos(a) * 4 * scale;
    const py = y + Math.sin(a) * 4 * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawScoreboard(ctx, match) {
  const w = 430;
  const h = 66;
  const x = (ctx.canvas.width - w) / 2;
  const y = 6;
  ctx.fillStyle = 'rgba(10,15,25,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('AZR', x + 52, y + 22);
  ctx.fillStyle = '#fca5a5';
  ctx.fillText('CRM', x + w - 52, y + 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText(`${match.scoreHome}  :  ${match.scoreAway}`, x + w / 2, y + 22);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(clockText(match), x + w / 2, y + 50);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOR CUP FINAL', 14, y + 20);
  ctx.textAlign = 'right';
  ctx.fillText(match.phase === 'play' ? 'WASD move · SPACE shoot · X pass · SHIFT sprint' : 'ENTER kick off · M mute', ctx.canvas.width - 14, y + 20);
}

function banner(ctx, big, small, color) {
  const cx = ctx.canvas.width / 2;
  const cy = ctx.canvas.height / 2 - 40;
  ctx.fillStyle = 'rgba(10,15,25,0.82)';
  roundRect(ctx, cx - 300, cy - 64, 600, 128, 16);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  roundRect(ctx, cx - 300, cy - 64, 600, 128, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(big, cx, cy - 12);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(small, cx, cy + 38);
}

export function drawScreens(ctx, match) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  if (match.phase === 'title') {
    ctx.fillStyle = 'rgba(8,12,20,0.72)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('STRIKER SHOWDOWN', w / 2, h / 2 - 118);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Harbor Cup Final — Azure Strikers vs Crimson Rovers', w / 2, h / 2 - 62);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — run     SPACE (hold) — charge a shot     X — pass to a team-mate', w / 2, h / 2 - 8);
    ctx.fillText('SHIFT — sprint (drains stamina)     Mouse — aim, click — shoot at the pointer', w / 2, h / 2 + 24);
    ctx.fillText('Score more than the Rovers in 2:00. Press ENTER or click to kick off.', w / 2, h / 2 + 56);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('▶  KICK OFF', w / 2, h / 2 + 110);
  } else if (match.phase === 'kickoff') {
    banner(ctx, 'KICK OFF', match.kickoffTeam === 'home' ? 'Azure Strikers to start' : 'Crimson Rovers to start', '#fde047');
  } else if (match.phase === 'goal') {
    const homeScored = match.lastScorer === 'home';
    banner(ctx, 'GOAL!', `${match.goalScorerName} — ${match.scoreHome} : ${match.scoreAway}`, homeScored ? '#4ade80' : '#f87171');
  } else if (match.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(8,12,20,0.78)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('FULL TIME', w / 2, h / 2 - 96);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(`AZR  ${match.scoreHome}  :  ${match.scoreAway}  CRM`, w / 2, h / 2 - 28);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '22px system-ui, sans-serif';
    const text = match.scoreHome > match.scoreAway
      ? 'Azure Strikers win the Harbor Cup!'
      : match.scoreAway > match.scoreHome
        ? 'Crimson Rovers take it — demand a rematch.'
        : 'A dead-heat draw — nothing splits them.';
    ctx.fillText(text, w / 2, h / 2 + 30);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('Press R or ENTER for a rematch', w / 2, h / 2 + 84);
  }
}

export function drawGame(ctx, match, time) {
  ctx.save();
  if (match.shake > 0) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  drawCrowd(ctx, match, time);
  drawPitch(ctx, time);
  const players = [...match.away, ...match.home];
  players.sort((a, b) => a.y - b.y);
  for (const p of players) drawPlayer(ctx, p, match, time);
  drawBall(ctx, match.ball);
  ctx.restore();
  drawScoreboard(ctx, match);
  drawScreens(ctx, match);
}
