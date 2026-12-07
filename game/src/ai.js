// Striker Showdown — ai.js
// Team-mate support runs, opponent pressing and goalkeeper positioning.
// One job: decide where each non-controlled player runs each frame.

import { PITCH, AI } from './config.js';
import { pitchBounds, goalMouth, distance, clamp } from './physics.js';

function moveToward(player, tx, ty, speed) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { x: 0, y: 0 };
  const s = Math.min(speed, d / 8);
  return { x: (dx / d) * s, y: (dy / d) * s };
}

// A team-mate without the ball: spread out, offer a passing lane, and make a
// forward run when the carrier is under pressure.
export function teammateMove(player, match) {
  const { ball, home } = match;
  const b = pitchBounds();
  const attackingRight = true;
  const carrier = ball.owner;
  const homeX = b.left + PITCH.width * player.homeX;
  const homeY = b.top + PITCH.height * player.homeY;
  let tx = homeX;
  let ty = homeY;
  if (carrier && carrier.team === 'home') {
    // Push up the pitch and away from the carrier to open a lane.
    const forward = attackingRight ? 90 : -90;
    tx = clamp(homeX + forward * 0.45, b.left + 40, b.right - 40);
    ty = clamp(homeY + (player.y < carrier.y ? -34 : 34), b.top + 30, b.bottom - 30);
    // The winger on the far side sprints toward the box when a shot is on.
    if (player.role === 'winger' && Math.abs(carrier.x - b.right) < 260) {
      tx = b.right - 120;
      ty = b.top + PITCH.height / 2 + (player.homeY > 0.5 ? 60 : -60);
    }
  } else if (!carrier) {
    // Loose ball: the closest team-mate hunts it, the rest hold shape.
    const mates = home.filter((p) => p.role !== 'keeper');
    const closest = mates.reduce((best, p) => (distance(p.x, p.y, ball.x, ball.y) < distance(best.x, best.y, ball.x, ball.y) ? p : best), mates[0]);
    if (closest === player) {
      tx = ball.x;
      ty = ball.y;
    }
  }
  return moveToward(player, tx, ty, 0.85);
}

// An opponent without the ball: press the carrier, cover the nearest lane,
// or hold a compact shape when the ball is far away.
export function opponentMove(player, match) {
  const { ball, away } = match;
  const b = pitchBounds();
  const carrier = ball.owner;
  if (carrier && carrier.team === 'home') {
    const mates = away.filter((p) => p.role !== 'keeper');
    const closest = mates.reduce((best, p) => (distance(p.x, p.y, carrier.x, carrier.y) < distance(best.x, best.y, carrier.x, carrier.y) ? p : best), mates[0]);
    if (closest === player) return moveToward(player, carrier.x, carrier.y, 1);
    if (distance(player.x, player.y, ball.x, ball.y) < AI.pressRadius) {
      // Second presser cuts the passing lane to the nearest team-mate.
      const target = match.home.find((p) => p !== carrier && p.role !== 'keeper');
      if (target) return moveToward(player, (carrier.x + target.x) / 2, (carrier.y + target.y) / 2, 0.9);
    }
  } else if (!carrier) {
    const mates = away.filter((p) => p.role !== 'keeper');
    const closest = mates.reduce((best, p) => (distance(p.x, p.y, ball.x, ball.y) < distance(best.x, best.y, ball.x, ball.y) ? p : best), mates[0]);
    if (closest === player) return moveToward(player, ball.x, ball.y, 1);
  }
  const homeX = b.left + PITCH.width * (1 - player.homeX);
  const homeY = b.top + PITCH.height * player.homeY;
  return moveToward(player, homeX, homeY, 0.7);
}

// The goalkeeper: shuffle along his line tracking the ball, step out when it
// is close, and dive at a fast shot heading for his goal.
export function keeperMove(keeper, match) {
  const { ball } = match;
  const b = pitchBounds();
  const ownGoal = goalMouth(keeper.team);
  const attacking = ball.vx * (keeper.team === 'home' ? 1 : -1) < -4;
  const ballComing = keeper.team === 'home' ? ball.vx < -3 : ball.vx > 3;
  const distToGoal = keeper.team === 'home' ? ball.x - b.left : b.right - ball.x;

  // A hard shot on target: dive across the goal mouth toward its line.
  if (ballComing && attacking && distToGoal < 320 && ball.z < 60 && keeper.diveCooldown <= 0) {
    const t = clamp(Math.abs(ball.vy) > 0.1 ? (ownGoal.x - ball.x) / ball.vx : 0, 0, 40);
    const interceptY = ball.y + ball.vy * t;
    keeper.diving = true;
    keeper.diveCooldown = 50;
    const dir = interceptY >= keeper.y ? 1 : -1;
    return { x: 0, y: dir * AI.keeperDiveSpeed, dive: true };
  }
  if (keeper.diving) {
    keeper.diving = false;
    return { x: 0, y: 0, dive: false };
  }
  const lineX = keeper.team === 'home'
    ? b.left + AI.keeperLineOffset
    : b.right - AI.keeperLineOffset;
  const stepOut = distToGoal < 170 ? 26 : 0;
  const tx = keeper.team === 'home' ? lineX + stepOut : lineX - stepOut;
  const ty = clamp(ball.y, ownGoal.yTop + 12, ownGoal.yBottom - 12);
  return { ...moveToward(keeper, tx, ty, 1), dive: false };
}

// Pick the best team-mate to receive a pass: the most open one roughly in the
// aimed direction, preferring forward runners.
export function choosePassTarget(carrier, team, aimX, aimY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of team) {
    if (mate === carrier || mate.role === 'keeper') continue;
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 || d > 520) continue;
    const alignment = (dx * aimX + dy * aimY) / (d || 1);
    const forward = carrier.team === 'home' ? dx : -dx;
    const score = alignment * 2 + forward / 200 + (d < 300 ? 0.4 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}
