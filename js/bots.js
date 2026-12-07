import { PITCH } from './constants.js';

// IA inteligente 2v2 para preencher qualquer vaga sem celular conectado
export function computeBotInput(player, players, ball, dt) {
  const input = {
    dx: 0,
    dz: 0,
    shoot: false,
    pass: false,
    tackle: false,
    finta: false,
  };

  if (player.state === 'ragdoll' || player.state === 'getup' || player.state === 'celebrate') {
    return input;
  }

  const isBlue = player.team === 'blue';
  const attackSign = isBlue ? 1 : -1;
  const enemyGoalX = attackSign * PITCH.halfLength;
  const ownGoalX = -attackSign * PITCH.halfLength;

  // Encontra o companheiro de time
  const teammate = players.find((p) => p.team === player.team && p.slotIndex !== player.slotIndex);
  const myDistToBall = Math.hypot(ball.x - player.x, ball.z - player.z);
  const mateDistToBall = teammate ? Math.hypot(ball.x - teammate.x, ball.z - teammate.z) : 999;

  // Define papel dinâmico: quem está mais perto (ou de pé) vai na bola, o outro cobre/apoia
  const mateDisabled = teammate && (teammate.state === 'ragdoll' || teammate.state === 'getup');
  const isChaser = mateDisabled || myDistToBall <= mateDistToBall + 0.6;

  let targetX = ball.x;
  let targetZ = ball.z;

  if (isChaser) {
    // Alinha ligeiramente atrás da bola em relação ao gol adversário
    const toGoalX = enemyGoalX - ball.x;
    const toGoalZ = 0 - ball.z;
    const len = Math.hypot(toGoalX, toGoalZ) || 1;
    const behindOffset = myDistToBall > 1.6 ? 0.75 : 0.35;

    targetX = ball.x - (toGoalX / len) * behindOffset;
    targetZ = ball.z - (toGoalZ / len) * behindOffset;

    // Ações ofensivas quando perto da bola
    if (myDistToBall < 1.45 && ball.y < 1.3) {
      const distToEnemyGoal = Math.hypot(enemyGoalX - player.x, player.z);

      // Chuta ao gol se estiver na zona de finalização
      if (distToEnemyGoal < 14.5 && (enemyGoalX - player.x) * attackSign > 1.5) {
        if (Math.random() < dt * 7.5) {
          input.shoot = true;
        }
      } else if (teammate && !mateDisabled) {
        // Verifica se há marcador na frente e passa para o companheiro bem posicionado
        const nearestEnemy = players
          .filter((p) => p.team !== player.team && p.state !== 'ragdoll')
          .sort(
            (a, b) =>
              Math.hypot(a.x - player.x, a.z - player.z) -
              Math.hypot(b.x - player.x, b.z - player.z)
          )[0];

        if (nearestEnemy) {
          const enemyDist = Math.hypot(nearestEnemy.x - player.x, nearestEnemy.z - player.z);
          if (enemyDist < 2.2 && (teammate.x - player.x) * attackSign > -1.0) {
            if (Math.random() < dt * 4.5) {
              input.pass = true;
            }
          } else if (enemyDist < 1.9 && Math.random() < dt * 2.5) {
            input.finta = true;
          }
        }
      }
    } else if (myDistToBall < 3.4 && myDistToBall > 1.3 && player.tackleCooldown <= 0) {
      // Tenta carrinho se um adversário estiver carregando a bola perto
      const carrier = players.find(
        (p) =>
          p.team !== player.team &&
          p.state !== 'ragdoll' &&
          Math.hypot(p.x - ball.x, p.z - ball.z) < 1.3
      );
      if (carrier && Math.random() < dt * 1.4) {
        input.tackle = true;
      }
    }
  } else {
    // Papel de apoio / zagueiro: posiciona entre a bola e o próprio gol, ou abre opção de passe
    const ballInDanger = (ball.x - ownGoalX) * attackSign < 15;
    if (ballInDanger) {
      targetX = ownGoalX * 0.65 + ball.x * 0.35;
      targetZ = ball.z * 0.45;
    } else {
      targetX = Math.max(-17, Math.min(17, ball.x + attackSign * 4.5));
      targetZ = ball.z > 0 ? -5.5 : 5.5;
    }
  }

  const diffX = targetX - player.x;
  const diffZ = targetZ - player.z;
  const dist = Math.hypot(diffX, diffZ);

  if (dist > 0.28) {
    input.dx = diffX / dist;
    input.dz = diffZ / dist;
  }

  return input;
}

export const KEEPER_PROFILES = {
  off: {
    label: 'Desligado',
    enabled: false,
  },
  easy: {
    label: 'Fácil',
    enabled: true,
    maxSpeed: 3.0,
    speedScale: 0.34,
    trackFactor: 0.52,
    predictTime: 0.0,
    canDive: false,
    diveDistMin: 99,
    diveDistMax: 0,
    diveSpeed: 0,
    diveCooldown: 3.0,
    diveExtraReach: 0,
    diveHeight: 1.5,
    saveExtraReach: -0.04,
    saveHeight: 1.5,
    clearDist: 2.1,
  },
  medium: {
    label: 'Médio',
    enabled: true,
    maxSpeed: 4.3,
    speedScale: 0.45,
    trackFactor: 0.68,
    predictTime: 0.12,
    canDive: true,
    diveDistMin: 2.5,
    diveDistMax: 6.8,
    diveSpeed: 5.8,
    diveCooldown: 2.4,
    diveExtraReach: 0.16,
    diveHeight: 1.95,
    saveExtraReach: 0.04,
    saveHeight: 1.75,
    clearDist: 2.8,
  },
  hard: {
    label: 'Difícil',
    enabled: true,
    maxSpeed: 6.5,
    speedScale: 0.72,
    trackFactor: 0.94,
    predictTime: 0.34,
    canDive: true,
    diveDistMin: 1.6,
    diveDistMax: 10.5,
    diveSpeed: 8.6,
    diveCooldown: 1.35,
    diveExtraReach: 0.34,
    diveHeight: 2.25,
    saveExtraReach: 0.16,
    saveHeight: 2.08,
    clearDist: 3.4,
  },
};

// IA de Goleiro: posicionamento na linha do gol, ponte acrobática e reposição
export function computeGoalkeeperInput(keeper, ball, dt, difficulty = 'medium') {
  const cfg = KEEPER_PROFILES[difficulty] || KEEPER_PROFILES.medium;
  const input = {
    dx: 0,
    dz: 0,
    shoot: false,
    pass: false,
    tackle: false,
    finta: false,
    dive: false,
    diveDir: 0,
    keeperCfg: cfg,
  };

  if (!cfg.enabled || keeper.state === 'ragdoll' || keeper.state === 'getup' || keeper.state === 'celebrate' || keeper.state === 'dive') {
    return input;
  }

  const isBlue = keeper.team === 'blue';
  const attackSign = isBlue ? 1 : -1;
  const homeX = -attackSign * (PITCH.halfLength - 1.15);

  // Prevê trajetória conforme dificuldade
  let desiredZ = ball.z * cfg.trackFactor;
  const movingTowardGoal = ball.vx * attackSign < -4.0;
  const distX = (ball.x - keeper.x) * attackSign;
  const ballSpeed = Math.hypot(ball.vx, ball.vz);

  if (cfg.canDive && movingTowardGoal && distX > cfg.diveDistMin && distX < cfg.diveDistMax) {
    const tToGoal = distX / Math.max(1, Math.abs(ball.vx));
    desiredZ = ball.z + ball.vz * Math.min(cfg.predictTime, tToGoal);

    const zGap = desiredZ - keeper.z;
    if (
      ballSpeed > 12.0 &&
      Math.abs(zGap) > 0.95 &&
      Math.abs(zGap) < 2.6 &&
      Math.abs(desiredZ) <= PITCH.goalHalfWidth + 0.45 &&
      keeper.diveCooldown <= 0
    ) {
      input.dive = true;
      input.diveDir = zGap > 0 ? 1 : -1;
      return input;
    }
  }

  // Limita o goleiro dentro da boca do gol
  const clampedZ = Math.max(-PITCH.goalHalfWidth + 0.65, Math.min(PITCH.goalHalfWidth - 0.65, desiredZ));
  let desiredX = homeX;

  // Só sai para rebater se a bola estiver devagar na pequena área
  if (ballSpeed < 7.5 && distX > -0.3 && distX < cfg.clearDist && Math.abs(ball.z) < PITCH.goalHalfWidth + 0.6) {
    desiredX = homeX + attackSign * Math.min(1.2, distX * 0.45);
    if (Math.hypot(ball.x - keeper.x, ball.z - keeper.z) < 1.35) {
      input.shoot = true;
    }
  }

  const diffX = desiredX - keeper.x;
  const diffZ = clampedZ - keeper.z;
  const dist = Math.hypot(diffX, diffZ);

  if (dist > 0.18) {
    const scale = Math.min(1, dist * 1.15) * cfg.speedScale;
    input.dx = (diffX / dist) * scale;
    input.dz = (diffZ / dist) * scale;
  }

  return input;
}
