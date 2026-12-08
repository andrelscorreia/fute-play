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
  const teammate = players.find((p) => !p.isKeeper && p.team === player.team && p.slotIndex !== player.slotIndex);
  const myDistToBall = Math.hypot(ball.x - player.x, ball.z - player.z);
  const mateDistToBall = teammate ? Math.hypot(ball.x - teammate.x, ball.z - teammate.z) : 999;

  // Define papel dinâmico: quem está com a bola ou mais perto vai na bola, o outro apoia
  const mateDisabled = teammate && (teammate.state === 'ragdoll' || teammate.state === 'getup');
  const isCarrying = ball.carrier === player;
  const isChaser = isCarrying || mateDisabled || myDistToBall <= mateDistToBall + 0.6;

  let targetX = ball.x;
  let targetZ = ball.z;

  const nearestEnemy = players
    .filter((p) => !p.isKeeper && p.team !== player.team && p.state !== 'ragdoll')
    .sort(
      (a, b) =>
        Math.hypot(a.x - player.x, a.z - player.z) -
        Math.hypot(b.x - player.x, b.z - player.z)
    )[0];

  if (isCarrying) {
    // Com a bola dominada no pé: avança diretamente para o gol adversário!
    targetX = enemyGoalX;
    targetZ = 0;

    // Desvia levemente para o lado oposto do marcador próximo
    if (nearestEnemy) {
      const enemyDist = Math.hypot(nearestEnemy.x - player.x, nearestEnemy.z - player.z);
      const enemyInFront = (nearestEnemy.x - player.x) * attackSign > -0.2;
      if (enemyDist < 3.6 && enemyInFront) {
        const dodgeDir = player.z >= nearestEnemy.z ? 1 : -1;
        targetZ = Math.max(-PITCH.halfWidth + 1.8, Math.min(PITCH.halfWidth - 1.8, player.z + dodgeDir * 4.0));
      }
    }

    const distToEnemyGoal = Math.hypot(enemyGoalX - player.x, player.z);
    const distFromOwnGoal = (player.x - ownGoalX) * attackSign;

    // Perto do próprio gol e pressionado ou virado para trás: dá chutão para frente (nunca gol contra)
    if (distFromOwnGoal < 4.5 && (Math.sin(player.facing) * attackSign < 0 || (nearestEnemy && Math.hypot(nearestEnemy.x - player.x, nearestEnemy.z - player.z) < 2.6))) {
      input.shoot = true;
    } else if (distToEnemyGoal < 14.0 && (enemyGoalX - player.x) * attackSign > 1.5) {
      if (Math.random() < dt * 7.5) {
        input.shoot = true;
      }
    } else if (nearestEnemy) {
      const enemyDist = Math.hypot(nearestEnemy.x - player.x, nearestEnemy.z - player.z);
      if (teammate && !mateDisabled && enemyDist < 2.2 && (teammate.x - player.x) * attackSign > 0.5) {
        if (Math.random() < dt * 4.5) {
          input.pass = true;
        }
      } else if (enemyDist < 1.9 && Math.random() < dt * 2.8) {
        input.finta = true;
      }
    }
  } else if (isChaser) {
    // Verifica se o bot está à frente da bola (mais perto do gol adversário do que a bola)
    const isAheadOfBall = (ball.x - player.x) * attackSign > 0.15;

    if (isAheadOfBall && Math.abs(player.z - ball.z) < 1.45) {
      // Contorna a bola pela lateral para nunca empurrá-la contra o próprio gol!
      let sideSign = player.z >= ball.z ? 1 : -1;
      if (ball.z > PITCH.halfWidth - 2.4) sideSign = -1;
      if (ball.z < -PITCH.halfWidth + 2.4) sideSign = 1;
      targetX = ball.x - attackSign * 1.25;
      targetZ = ball.z + sideSign * 1.75;
    } else {
      // Alinha atrás da bola em relação ao gol adversário
      const toGoalX = enemyGoalX - ball.x;
      const toGoalZ = 0 - ball.z;
      const len = Math.hypot(toGoalX, toGoalZ) || 1;
      const behindOffset = myDistToBall > 1.6 ? 0.8 : 0.35;

      targetX = ball.x - (toGoalX / len) * behindOffset;
      targetZ = ball.z - (toGoalZ / len) * behindOffset;
    }

    // Ações ofensivas / defensivas quando perto da bola
    if (myDistToBall < 1.45 && ball.y < 1.3) {
      const distToEnemyGoal = Math.hypot(enemyGoalX - player.x, player.z);
      const ballNearOwnGoal = (ball.x - ownGoalX) * attackSign < 4.5;

      if (ballNearOwnGoal) {
        // Bola perigosa na própria área: afasta para o ataque
        input.shoot = true;
      } else if (distToEnemyGoal < 14.0 && (enemyGoalX - player.x) * attackSign > 1.5 && !isAheadOfBall) {
        if (Math.random() < dt * 7.5) {
          input.shoot = true;
        }
      }
    } else if (myDistToBall < 3.4 && myDistToBall > 1.3 && player.tackleCooldown <= 0) {
      // Tenta carrinho se um adversário estiver carregando a bola perto (evita dar carrinho rumo ao próprio gol com a bola na frente)
      const carrier = players.find(
        (p) =>
          p.team !== player.team &&
          p.state !== 'ragdoll' &&
          Math.hypot(p.x - ball.x, p.z - ball.z) < 1.3
      );
      if (carrier && !isAheadOfBall && Math.random() < dt * 1.4) {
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

  if (dist > 0.25) {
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
    maxSpeed: 4.4,
    speedScale: 0.48,
    trackFactor: 0.70,
    predictTime: 0.14,
    canDive: true,
    diveDistMin: 2.4,
    diveDistMax: 7.0,
    diveSpeed: 6.0,
    diveCooldown: 2.2,
    diveExtraReach: 0.18,
    diveHeight: 1.95,
    saveExtraReach: 0.06,
    saveHeight: 1.80,
    clearDist: 2.8,
  },
  medium: {
    label: 'Médio',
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
    saveExtraReach: 0.18,
    saveHeight: 2.10,
    clearDist: 3.4,
  },
  hard: {
    label: 'Difícil',
    enabled: true,
    maxSpeed: 8.4,
    speedScale: 0.92,
    trackFactor: 1.0,
    predictTime: 0.55,
    canDive: true,
    diveDistMin: 1.2,
    diveDistMax: 13.5,
    diveSpeed: 10.5,
    diveCooldown: 0.85,
    diveExtraReach: 0.55,
    diveHeight: 2.65,
    saveExtraReach: 0.32,
    saveHeight: 2.50,
    clearDist: 4.2,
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
