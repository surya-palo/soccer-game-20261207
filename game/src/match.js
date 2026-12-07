// Striker Showdown — match.js
// The match itself: teams, kickoff, score, clock, goals and full time.
// One job: match state. Rendering and input live elsewhere.

import { PITCH, MATCH, TEAMS, BALL, PLAYER } from './config.js';
import { pitchBounds } from './physics.js';

export const PHASES = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

// Formation spots as fractions of the pitch (home attacks to the right).
const FORMATION = [
  { role: 'keeper', homeX: 0.04, homeY: 0.5, number: 1 },
  { role: 'defender', homeX: 0.24, homeY: 0.22, number: 2 },
  { role: 'defender', homeX: 0.22, homeY: 0.78, number: 3 },
  { role: 'midfielder', homeX: 0.45, homeY: 0.5, number: 8 },
  { role: 'winger', homeX: 0.62, homeY: 0.18, number: 7 },
  { role: 'winger', homeX: 0.62, homeY: 0.82, number: 11 },
  { role: 'striker', homeX: 0.68, homeY: 0.5, number: 9 },
];

function makePlayer(teamKey, spot) {
  return {
    team: teamKey,
    role: spot.role,
    number: spot.number,
    homeX: spot.homeX,
    homeY: spot.homeY,
    x: 0,
    y: 0,
    facing: teamKey === 'home' ? 0 : Math.PI,
    stamina: 100,
    tackleCooldown: 0,
    diveCooldown: 0,
    diving: false,
    kickFlash: 0,
  };
}

export function createMatch() {
  const b = pitchBounds();
  const match = {
    phase: PHASES.TITLE,
    phaseTimer: 0,
    timeLeft: MATCH.durationSeconds,
    scoreHome: 0,
    scoreAway: 0,
    lastScorer: null,
    goalScorerName: '',
    kickoffTeam: 'home',
    controlled: null,
    ball: { x: b.left + PITCH.width / 2, y: b.top + PITCH.height / 2, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null },
    home: FORMATION.map((s) => makePlayer('home', s)),
    away: FORMATION.map((s) => makePlayer('away', s)),
    crowdExcitement: 0.12,
    shake: 0,
    events: [],
  };
  placeTeams(match, 'home');
  match.controlled = match.home.find((p) => p.role === 'striker');
  return match;
}

// Put both teams on their formation spots for a kickoff by `teamKey`.
export function placeTeams(match, kickoffTeam) {
  const b = pitchBounds();
  for (const p of match.home) {
    p.x = b.left + PITCH.width * p.homeX;
    p.y = b.top + PITCH.height * p.homeY;
    p.stamina = 100;
    p.tackleCooldown = 0;
  }
  for (const p of match.away) {
    p.x = b.left + PITCH.width * (1 - p.homeX);
    p.y = b.top + PITCH.height * p.homeY;
    p.stamina = 100;
    p.tackleCooldown = 0;
  }
  const kicker = (kickoffTeam === 'home' ? match.home : match.away).find((p) => p.role === 'striker');
  const other = (kickoffTeam === 'home' ? match.away : match.home).find((p) => p.role === 'striker');
  kicker.x = b.left + PITCH.width / 2 - (kickoffTeam === 'home' ? 14 : -14);
  kicker.y = b.top + PITCH.height / 2;
  other.x = b.left + PITCH.width / 2 + (kickoffTeam === 'home' ? 110 : -110);
  other.y = b.top + PITCH.height / 2 + 70;
  match.ball.x = b.left + PITCH.width / 2;
  match.ball.y = b.top + PITCH.height / 2;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.owner = kicker;
  match.kickoffTeam = kickoffTeam;
}

export function startMatch(match) {
  match.scoreHome = 0;
  match.scoreAway = 0;
  match.timeLeft = MATCH.durationSeconds;
  match.lastScorer = null;
  match.goalScorerName = '';
  match.crowdExcitement = 0.12;
  match.events = [];
  placeTeams(match, 'home');
  match.controlled = match.home.find((p) => p.role === 'striker');
  match.phase = PHASES.KICKOFF;
  match.phaseTimer = MATCH.kickoffCountdownSeconds;
  return match;
}

export function scoreGoal(match, teamKey, scorer) {
  if (teamKey === 'home') match.scoreHome += 1;
  else match.scoreAway += 1;
  match.lastScorer = teamKey;
  match.goalScorerName = scorer ? `#${scorer.number} ${TEAMS[teamKey].name}` : TEAMS[teamKey].name;
  match.crowdExcitement = 1;
  match.shake = 10;
  match.phase = PHASES.GOAL;
  match.phaseTimer = MATCH.goalCelebrationSeconds;
  match.events.push({ type: 'goal', team: teamKey, at: MATCH.durationSeconds - match.timeLeft });
}

export function resultText(match) {
  if (match.scoreHome > match.scoreAway) return 'AZURE STRIKERS WIN THE HARBOR CUP!';
  if (match.scoreAway > match.scoreHome) return 'CRIMSON ROVERS TAKE IT — REMATCH?';
  return 'A DEAD-HEAT DRAW — NOTHING SPLITS THEM!';
}

export function clockText(match) {
  const elapsed = Math.max(0, MATCH.durationSeconds - match.timeLeft);
  const minutes = Math.floor(elapsed / 60);
  const seconds = Math.floor(elapsed % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function allPlayers(match) {
  return [...match.home, ...match.away];
}

// Who should the human control? The outfield player nearest the ball on the
// home team — re-picked whenever possession changes hands.
export function pickControlled(match) {
  const outfield = match.home.filter((p) => p.role !== 'keeper');
  let best = outfield[0];
  let bestD = Infinity;
  for (const p of outfield) {
    const d = Math.hypot(p.x - match.ball.x, p.y - match.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  match.controlled = best;
  return best;
}
