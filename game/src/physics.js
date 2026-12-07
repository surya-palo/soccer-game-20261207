// Striker Showdown — physics.js
// Ball and player movement, bounces, goals and tackles. Pure functions over
// the match state: no drawing, no input, no AI decisions.

import { PITCH, BALL, PLAYER } from './config.js';

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// The pitch rectangle the ball may roll in, and the two goal mouths.
export function pitchBounds() {
  return {
    left: PITCH.margin,
    right: PITCH.margin + PITCH.width,
    top: PITCH.margin,
    bottom: PITCH.margin + PITCH.height,
  };
}

export function goalMouth(teamKey) {
  const b = pitchBounds();
  const cy = b.top + PITCH.height / 2;
  const half = PITCH.goalWidth / 2;
  if (teamKey === 'home') return { x: b.left, yTop: cy - half, yBottom: cy + half, cy };
  return { x: b.right, yTop: cy - half, yBottom: cy + half, cy };
}

// Step the ball one frame: friction, height (z) under gravity, wall bounces,
// and goal detection. Returns 'home' | 'away' | null when a goal is scored.
export function stepBall(ball) {
  ball.x += ball.vx;
  ball.y += ball.vy;
  ball.z += ball.vz;
  ball.vz -= BALL.gravity;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = 0;
  }
  ball.vx *= BALL.friction;
  ball.vy *= BALL.friction;
  if (Math.abs(ball.vx) < 0.05) ball.vx = 0;
  if (Math.abs(ball.vy) < 0.05) ball.vy = 0;
  ball.spin += Math.hypot(ball.vx, ball.vy) * 0.06;

  const b = pitchBounds();
  const homeGoal = goalMouth('home');
  const awayGoal = goalMouth('away');
  const inHomeMouth = ball.y > homeGoal.yTop && ball.y < homeGoal.yBottom;
  const inAwayMouth = ball.y > awayGoal.yTop && ball.y < awayGoal.yBottom;

  if (ball.x - BALL.radius <= b.left) {
    if (inHomeMouth && ball.vx < 0) {
      if (ball.x <= b.left - PITCH.goalDepth) return 'away'; // ball crossed the home line: away scores
      return null; // still travelling inside the goal mouth
    }
    ball.x = b.left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x + BALL.radius >= b.right) {
    if (inAwayMouth && ball.vx > 0) {
      if (ball.x >= b.right + PITCH.goalDepth) return 'home';
      return null;
    }
    ball.x = b.right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y - BALL.radius <= b.top) {
    ball.y = b.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL.radius >= b.bottom) {
    ball.y = b.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  return null;
}

// Move a player, keeping them inside the pitch (keepers may step into their
// goal mouth a little). Sprinting drains stamina and costs top speed when empty.
export function stepPlayer(player, moveX, moveY, sprinting) {
  const tired = player.stamina <= 0;
  const wantSprint = sprinting && !tired && (moveX !== 0 || moveY !== 0);
  const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (wantSprint) player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain);
  else player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen);
  player.x += moveX * speed;
  player.y += moveY * speed;
  const b = pitchBounds();
  const pad = PLAYER.radius;
  const overhang = player.role === 'keeper' ? PITCH.goalDepth : 0;
  player.x = clamp(player.x, b.left - overhang + pad * 0.4, b.right + overhang - pad * 0.4);
  player.y = clamp(player.y, b.top + pad, b.bottom - pad);
  if (moveX !== 0 || moveY !== 0) player.facing = Math.atan2(moveY, moveX);
}

// Keep two players from overlapping: push them apart along their centres.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// A tackle: the defender must stay on the carrier's heels for a short press
// (15 frames) before the steal lands, so a carrier who turns or passes away
// keeps the ball. Once the press is complete the defender wins it.
export function tryTackle(defender, carrier, ball) {
  if (defender.tackleCooldown > 0) return false;
  if (distance(defender.x, defender.y, carrier.x, carrier.y) > PLAYER.tackleRange) {
    defender.pressFrames = 0;
    return false;
  }
  defender.pressFrames = (defender.pressFrames ?? 0) + 1;
  if (defender.pressFrames < 15) return false;
  defender.pressFrames = 0;
  defender.tackleCooldown = PLAYER.tackleCooldownFrames;
  ball.owner = defender;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  return true;
}

// Strike the ball from a player: direction, power 0..1, and optional lift.
export function strikeBall(ball, fromX, fromY, dirX, dirY, power, lift = 0) {
  const speed = 4 + power * BALL.shotPower;
  ball.vx = dirX * speed;
  ball.vy = dirY * speed;
  ball.vz = lift * BALL.shotRise;
  ball.x = fromX + dirX * (PLAYER.radius + BALL.radius + 2);
  ball.y = fromY + dirY * (PLAYER.radius + BALL.radius + 2);
  ball.owner = null;
}
