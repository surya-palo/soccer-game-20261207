// Striker Showdown — config.js
// Every tuning number for the match lives here: pitch size, teams, physics,
// stamina and clock. One job: constants, no logic.

export const PITCH = {
  width: 960,
  height: 600,
  margin: 46, // grass border around the touchlines, where the crowd sits
  lineWidth: 3,
  goalWidth: 150,
  goalDepth: 26,
};

export const MATCH = {
  durationSeconds: 120, // a full match lasts two minutes
  goalCelebrationSeconds: 2.6,
  kickoffCountdownSeconds: 1.2,
  halfLengthSeconds: 120,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'AZURE STRIKERS',
    short: 'AZR',
    kit: '#2563eb',
    kitTrim: '#dbeafe',
    shorts: '#1e3a8a',
  },
  away: {
    key: 'away',
    name: 'CRIMSON ROVERS',
    short: 'CRM',
    kit: '#dc2626',
    kitTrim: '#fecaca',
    shorts: '#7f1d1d',
  },
};

export const BALL = {
  radius: 9,
  friction: 0.985, // per frame at 60fps
  maxSpeed: 15,
  dribbleOffset: 16,
  shotPower: 13.5,
  shotRise: 5.2, // vertical (z) speed of a struck ball
  gravity: 0.32, // pulls the ball's height back to the grass
  passPower: 8.5,
};

export const PLAYER = {
  radius: 14,
  walkSpeed: 2.6,
  sprintSpeed: 4.1,
  sprintDrain: 0.55, // stamina per frame while sprinting
  staminaRegen: 0.22,
  tackleRange: 24,
  tackleCooldownFrames: 45,
  controlRadius: 22, // how close a player must be to trap the ball
  shotChargeMax: 40, // frames of holding shoot to reach full power
};

export const AI = {
  pressRadius: 190, // opponents chase the ball inside this range
  supportSpread: 130,
  keeperLineOffset: 26, // how far off his line the keeper stands
  keeperDiveSpeed: 6.4,
  keeperReactionFrames: 7,
  passLead: 26, // pass aimed ahead of the receiver's run
};

export const CROWD = {
  rows: 2,
  seatGap: 15,
  baseExcitement: 0.12,
  goalExcitement: 1,
};
