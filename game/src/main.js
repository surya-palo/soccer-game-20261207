// Striker Showdown — main.js
// The game loop: read input, run AI and physics, advance the match clock,
// and draw. Also exposes a small debug hook (window.__soccer) that the
// maker's own play-tests and screenshots use to set a match state.

import { PITCH, BALL, PLAYER, MATCH } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { createMatch, startMatch, scoreGoal, placeTeams, pickControlled, PHASES, allPlayers } from './match.js';
import { stepBall, stepPlayer, separatePlayers, tryTackle, strikeBall, goalMouth, distance, clamp } from './physics.js';
import { teammateMove, opponentMove, keeperMove, choosePassTarget } from './ai.js';
import { drawGame } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = new Input(canvas);
const sounds = new SoundBank();
const match = createMatch();

let chargeFrames = 0;
let lastPhase = match.phase;
let lastStatus = '';

function setStatus(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  status.textContent = text;
}

// The human shoots toward the mouse, or toward the Rovers' goal.
function shoot(power) {
  const goal = goalMouth('away');
  const aim = input.aimVector(match.controlled.x, match.controlled.y, goal.x, goal.cy);
  const lift = 0.35 + power * 0.65;
  strikeBall(match.ball, match.controlled.x, match.controlled.y, aim.x, aim.y, power, lift);
  match.ball.lastTouch = match.controlled;
  match.controlled.kickFlash = 8;
  sounds.kick(0.5 + power * 0.5);
}

function pass() {
  const goal = goalMouth('away');
  const aim = input.aimVector(match.controlled.x, match.controlled.y, goal.x, goal.cy);
  const target = choosePassTarget(match.controlled, match.home, aim.x, aim.y);
  if (!target) return;
  const dx = target.x + 26 * (target.x - match.controlled.x) / 200 - match.controlled.x;
  const dy = target.y - match.controlled.y;
  const d = Math.hypot(dx, dy) || 1;
  strikeBall(match.ball, match.controlled.x, match.controlled.y, dx / d, dy / d, 0.45, 0);
  match.ball.lastTouch = match.controlled;
  match.ball.passTarget = target;
  match.controlled.kickFlash = 8;
  sounds.kick(0.4);
}

// Whoever is nearest the loose ball traps it; a pass aimed at a team-mate
// is trapped by them first.
function trapBall() {
  const ball = match.ball;
  if (ball.owner || ball.z > 26) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 7) return; // too hot to trap: it must be blocked or it flies on
  for (const p of allPlayers(match)) {
    if (distance(p.x, p.y, ball.x, ball.y) < PLAYER.controlRadius) {
      ball.owner = p;
      ball.lastTouch = p;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      if (p.team === 'home') pickControlled(match);
      return;
    }
  }
}

function updatePlay() {
  const ball = match.ball;
  // Clock runs only while the ball is in play.
  match.timeLeft -= 1 / 60;
  if (match.timeLeft <= 0) {
    match.timeLeft = 0;
    match.phase = PHASES.FULLTIME;
    match.phaseTimer = 0;
    sounds.whistle(3);
    setStatus(`Full time: Azure Strikers ${match.scoreHome}, Crimson Rovers ${match.scoreAway}.`);
    return;
  }

  // The controlled player.
  const me = match.controlled;
  const move = input.moveVector();
  const sprinting = input.down('ShiftLeft', 'ShiftRight');
  stepPlayer(me, move.x, move.y, sprinting);
  if (ball.owner === me) {
    if (input.down('Space')) chargeFrames = Math.min(PLAYER.shotChargeMax, chargeFrames + 1);
    if (input.wasPressed('Space') && chargeFrames === 0) chargeFrames = 1;
    if (!input.down('Space') && chargeFrames > 0) {
      shoot(0.25 + 0.75 * (chargeFrames / PLAYER.shotChargeMax));
      chargeFrames = 0;
    }
    if (input.wasPressed('KeyX', 'KeyC')) pass();
    if (input.mouseClicked) shoot(0.8);
    // Dribble: the ball stays a step ahead of the run.
    ball.x = me.x + Math.cos(me.facing) * BALL.dribbleOffset;
    ball.y = me.y + Math.sin(me.facing) * BALL.dribbleOffset;
    ball.z = 0;
  } else {
    chargeFrames = 0;
  }
  if (input.wasPressed('Tab')) {
    const outfield = match.home.filter((p) => p.role !== 'keeper' && p !== me);
    match.controlled = outfield.reduce((best, p) => (distance(p.x, p.y, ball.x, ball.y) < distance(best.x, best.y, ball.x, ball.y) ? p : best), outfield[0]);
  }
  if (input.wasPressed('KeyM')) {
    sounds.ensure();
    const muted = sounds.toggleMute();
    setStatus(muted ? 'Sound muted.' : 'Sound on.');
  }

  // Team-mates and opponents.
  for (const p of match.home) {
    if (p === me || p.role === 'keeper') continue;
    const mv = teammateMove(p, match);
    stepPlayer(p, mv.x, mv.y, false);
  }
  for (const p of match.away) {
    if (p.role === 'keeper') continue;
    const mv = opponentMove(p, match);
    stepPlayer(p, mv.x, mv.y, false);
    // Pressing tackles: an opponent close to the carrier steals the ball.
    if (ball.owner && ball.owner.team === 'home' && p.tackleCooldown <= 0) {
      if (tryTackle(p, ball.owner, ball)) {
        sounds.kick(0.5);
        pickControlled(match);
      }
    }
  }
  // Goalkeepers.
  for (const p of [...match.home, ...match.away]) {
    if (p.role !== 'keeper') continue;
    const mv = keeperMove(p, match);
    stepPlayer(p, mv.x, mv.y, false);
    if (mv.dive) p.diving = true;
    else if (p.diving && Math.abs(p.y - clamp(ball.y, 0, 1e9)) > 0) p.diving = false;
  }
  // The home keeper can smother a slow ball; any keeper blocks a fast one.
  for (const p of [...match.home, ...match.away]) {
    if (p.role !== 'keeper') continue;
    if (!ball.owner && ball.z < 30 && distance(p.x, p.y, ball.x, ball.y) < 24) {
      ball.owner = p;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      if (p.team === 'home') pickControlled(match);
    }
  }
  // The controlled player can win the ball back with a tackle too.
  if (ball.owner && ball.owner.team === 'away' && me.tackleCooldown <= 0) {
    if (tryTackle(me, ball.owner, ball)) sounds.kick(0.5);
  }

  for (const p of allPlayers(match)) {
    if (p.tackleCooldown > 0) p.tackleCooldown -= 1;
    if (p.diveCooldown > 0) p.diveCooldown -= 1;
    if (p.kickFlash > 0) p.kickFlash -= 1;
  }

  // The ball carrier's team-mates clear out; the ball itself moves.
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.facing) * BALL.dribbleOffset;
    ball.y = o.y + Math.sin(o.facing) * BALL.dribbleOffset;
    ball.z = 0;
    // AI carriers dribble toward the goal they attack, then shoot.
    if (o.team === 'away') {
      const goal = goalMouth('home');
      const distGoal = Math.hypot(goal.x - o.x, goal.cy - o.y);
      const dirX = (goal.x - o.x) / (distGoal || 1);
      const dirY = (goal.cy - o.y) / (distGoal || 1);
      o.facing = Math.atan2(dirY, dirX);
      stepPlayer(o, dirX * 0.8, dirY * 0.8, false);
      if (distGoal < 240) {
        const aimY = clamp(goal.cy + (Math.random() - 0.5) * 90, goal.yTop + 12, goal.yBottom - 12);
        const dx = goal.x - o.x;
        const dy = aimY - o.y;
        const d = Math.hypot(dx, dy) || 1;
        strikeBall(ball, o.x, o.y, dx / d, dy / d, 0.55 + Math.random() * 0.3, 0.7);
        ball.lastTouch = o;
        o.kickFlash = 8;
        sounds.kick(0.8);
      }
    }
  } else {
    const scorer = stepBall(ball);
    if (scorer) {
      const shooter = ball.lastTouch;
      scoreGoal(match, scorer, shooter);
      sounds.cheer(1);
      sounds.whistle(1);
      setStatus(`Goal! ${match.goalScorerName}. ${match.scoreHome} — ${match.scoreAway}.`);
      return;
    }
    trapBall();
  }
  separatePlayers(allPlayers(match));
  if (match.crowdExcitement > 0.12) match.crowdExcitement = Math.max(0.12, match.crowdExcitement - 0.004);
  if (match.shake > 0) match.shake = Math.max(0, match.shake - 0.4);
  setStatus(`Azure Strikers ${match.scoreHome}, Crimson Rovers ${match.scoreAway}. ${Math.ceil(match.timeLeft)} seconds left.`);
}

function update() {
  if (match.phase === PHASES.TITLE) {
    if (input.wasPressed('Enter', 'Space') || input.mouseClicked) {
      sounds.ensure();
      sounds.click();
      startMatch(match);
      setStatus('Kick off! Azure Strikers to start.');
    }
  } else if (match.phase === PHASES.KICKOFF) {
    match.phaseTimer -= 1 / 60;
    if (match.phaseTimer <= 0) {
      match.phase = PHASES.PLAY;
      sounds.whistle(1);
    }
  } else if (match.phase === PHASES.PLAY) {
    updatePlay();
  } else if (match.phase === PHASES.GOAL) {
    match.phaseTimer -= 1 / 60;
    stepBall(match.ball);
    if (match.phaseTimer <= 0) {
      if (match.timeLeft <= 0) {
        match.phase = PHASES.FULLTIME;
        sounds.whistle(3);
      } else {
        placeTeams(match, match.lastScorer === 'home' ? 'away' : 'home');
        match.controlled = match.home.find((p) => p.role === 'striker');
        match.phase = PHASES.KICKOFF;
        match.phaseTimer = MATCH.kickoffCountdownSeconds;
      }
    }
    if (match.crowdExcitement > 0.12) match.crowdExcitement = Math.max(0.12, match.crowdExcitement - 0.004);
    if (match.shake > 0) match.shake = Math.max(0, match.shake - 0.4);
  } else if (match.phase === PHASES.FULLTIME) {
    if (input.wasPressed('KeyR', 'Enter', 'Space') || input.mouseClicked) {
      sounds.ensure();
      sounds.click();
      startMatch(match);
    }
  }
  if (match.phase !== lastPhase) {
    lastPhase = match.phase;
  }
  input.endFrame();
}

function resize() {
  canvas.width = PITCH.width + PITCH.margin * 2;
  canvas.height = PITCH.height + PITCH.margin * 2 + 8;
}

function frame(time) {
  update();
  drawGame(ctx, match, time);
  requestAnimationFrame(frame);
}

// Demo states for the maker's own screenshots and play-tests: real match
// states reached through the same functions real play uses.
function applyDemo(name) {
  if (name === 'play') {
    startMatch(match);
    match.phase = PHASES.PLAY;
    match.timeLeft = 87;
    match.ball.owner = null;
    match.ball.x = canvas.width / 2 + 60;
    match.ball.y = canvas.height / 2 - 40;
    match.ball.vx = 3;
    match.ball.vy = -1;
    match.controlled = match.home.find((p) => p.role === 'striker');
    match.controlled.x = match.ball.x - 40;
    match.controlled.y = match.ball.y + 30;
  } else if (name === 'goal') {
    startMatch(match);
    match.phase = PHASES.GOAL;
    match.phaseTimer = 2.2;
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.timeLeft = 43;
    match.lastScorer = 'home';
    match.goalScorerName = '#9 AZURE STRIKERS';
    match.crowdExcitement = 1;
    match.ball.x = goalMouth('away').x + 10;
    match.ball.y = canvas.height / 2;
    match.ball.owner = null;
  } else if (name === 'fulltime') {
    startMatch(match);
    match.phase = PHASES.FULLTIME;
    match.timeLeft = 0;
    match.scoreHome = 3;
    match.scoreAway = 1;
    match.ball.x = canvas.width / 2;
    match.ball.y = canvas.height / 2;
  }
}

resize();
window.addEventListener('resize', resize);
input.onFirstGesture = () => sounds.ensure();
const demo = new URLSearchParams(window.location.search).get('demo');
if (demo) applyDemo(demo);
window.__soccer = {
  match,
  PHASES,
  startMatch: () => startMatch(match),
  applyDemo,
  state: () => ({
    phase: match.phase,
    scoreHome: match.scoreHome,
    scoreAway: match.scoreAway,
    timeLeft: match.timeLeft,
    ballOwner: match.ball.owner ? `${match.ball.owner.team}#${match.ball.owner.number}` : null,
    ballX: Math.round(match.ball.x),
    ballY: Math.round(match.ball.y),
    ballSpeed: Math.round(Math.hypot(match.ball.vx, match.ball.vy) * 10) / 10,
  }),
};
requestAnimationFrame(frame);
