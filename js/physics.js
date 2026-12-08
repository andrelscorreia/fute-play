import { PITCH } from './constants.js';

export const BALL_RADIUS = 0.34;
export const PLAYER_RADIUS = 0.48;
export const GRAVITY = 24.0;

export function triggerRagdoll(player, dirX, dirZ, power, audio, particles) {
  if (player.state === 'ragdoll' || player.invulnTimer > 0) return;

  const len = Math.hypot(dirX, dirZ) || 1;
  const nx = dirX / len;
  const nz = dirZ / len;

  player.state = 'ragdoll';
  player.ragdollGroundTimer = 1.5; // ~1.5s estatelado no gramado
  player.stateTimer = 0;
  player.vx = nx * power;
  player.vz = nz * power;
  player.vy = 5.4 + Math.min(3.0, power * 0.25);
  player.y = Math.max(player.y, 0.15);

  player.ragRotX = 0;
  player.ragRotY = 0;
  player.ragRotZ = 0;
  player.ragVelX = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 6);
  player.ragVelY = (Math.random() - 0.5) * 10;
  player.ragVelZ = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 6);

  audio.playRagdollBonk();
  particles.spawnImpactSparks(player.x, player.y + 0.9, player.z, 0xfacc15, 10);
}

export function stepBallPhysics(ball, dt, audio, particles, onGoal, onPostShake) {
  const prevX = ball.x;
  const prevY = ball.y;
  const prevZ = ball.z;
  ball.stealLockTimer = Math.max(0, (ball.stealLockTimer || 0) - dt);

  if (
    ball.carrier &&
    (ball.carrier.state !== 'normal' ||
      ball.carrier.y > 0.65 ||
      ball.carrier.kickIgnoreBallTimer > 0)
  ) {
    ball.carrier = null;
  }

  const hasCarrier = Boolean(ball.carrier);

  if (!hasCarrier) {
    // Efeito Magnus de curva nos chutes
    const horizSpeed = Math.hypot(ball.vx, ball.vz);
    if (horizSpeed > 1.0 && Math.abs(ball.spinY) > 0.05) {
      const curveFactor = 0.18;
      const ax = -ball.vz * ball.spinY * curveFactor;
      const az = ball.vx * ball.spinY * curveFactor;
      ball.vx += ax * dt;
      ball.vz += az * dt;
    }
    ball.spinY *= Math.exp(-1.15 * dt);

    // Gravidade e movimento
    ball.vy -= GRAVITY * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;

    // Arrasto do ar
    const airDrag = Math.exp(-0.32 * dt);
    ball.vx *= airDrag;
    ball.vz *= airDrag;

    // Quique e atrito na grama
    if (ball.y <= BALL_RADIUS) {
      ball.y = BALL_RADIUS;
      if (ball.vy < -1.4) {
        audio.playBounce(Math.min(1, Math.abs(ball.vy) / 12));
      }
      if (ball.vy < -0.75) {
        ball.vy = -ball.vy * 0.68;
      } else {
        ball.vy = 0;
      }
      const grassFriction = Math.exp(-1.55 * dt);
      ball.vx *= grassFriction;
      ball.vz *= grassFriction;
    }
  } else if (ball.y > BALL_RADIUS) {
    ball.y = Math.max(BALL_RADIUS, ball.y - 6.0 * dt);
  }

  // Rotação visual da bola conforme rolagem + efeito
  if (ball.mesh) {
    ball.mesh.rotation.z -= (ball.vx * dt) / BALL_RADIUS;
    ball.mesh.rotation.x += (ball.vz * dt) / BALL_RADIUS;
    ball.mesh.rotation.y += ball.spinY * dt * 0.5;
  }

  // Colisão com postes verticais das traves e travessão
  const postRadiusSum = BALL_RADIUS + PITCH.postRadius;
  const sides = [-1, 1];
  const postsZ = [-PITCH.goalHalfWidth, PITCH.goalHalfWidth];

  for (const s of sides) {
    const px = s * PITCH.halfLength;
    for (const pz of postsZ) {
      if (ball.y <= PITCH.goalHeight + BALL_RADIUS) {
        const dx = ball.x - px;
        const dz = ball.z - pz;
        const dist = Math.hypot(dx, dz);
        if (dist < postRadiusSum && dist > 0.0001) {
          const nx = dx / dist;
          const nz = dz / dist;
          ball.x = px + nx * postRadiusSum;
          ball.z = pz + nz * postRadiusSum;
          const dot = ball.vx * nx + ball.vz * nz;
          if (dot < 0) {
            ball.vx -= 1.78 * dot * nx;
            ball.vz -= 1.78 * dot * nz;
            ball.carrier = null;
            audio.playPostHit();
            particles.spawnImpactSparks(px, ball.y, pz, 0xffffff, 14);
            onPostShake(0.35);
          }
        }
      }
    }

    // Colisão com travessão horizontal
    if (Math.abs(ball.z) <= PITCH.goalHalfWidth + BALL_RADIUS) {
      const dx = ball.x - px;
      const dy = ball.y - PITCH.goalHeight;
      const dist = Math.hypot(dx, dy);
      if (dist < postRadiusSum && dist > 0.0001) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = px + nx * postRadiusSum;
        ball.y = PITCH.goalHeight + ny * postRadiusSum;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 1.78 * dot * nx;
          ball.vy -= 1.78 * dot * ny;
          ball.carrier = null;
          audio.playPostHit();
          particles.spawnImpactSparks(px, PITCH.goalHeight, ball.z, 0xffffff, 14);
          onPostShake(0.35);
        }
      }
    }
  }

  // Colisão física completa das redes (externa e interna) + validação de gol apenas pela boca frontal
  const hw = PITCH.goalHalfWidth;
  const gh = PITCH.goalHeight;
  const backX = PITCH.halfLength + PITCH.goalDepth;
  const goalTriggerX = PITCH.halfLength + BALL_RADIUS * 0.35;
  let insideAnyGoalCage = false;

  for (const s of sides) {
    const localX = ball.x * s;
    const prevLocalX = prevX * s;

    const wasInsideCage =
      prevLocalX >= PITCH.halfLength &&
      prevLocalX <= backX &&
      Math.abs(prevZ) < hw &&
      prevY < gh;

    let enteredThroughFront = false;
    if (prevLocalX < PITCH.halfLength && localX >= PITCH.halfLength && localX > prevLocalX) {
      const tFront = (PITCH.halfLength - prevLocalX) / (localX - prevLocalX);
      const crossZ = prevZ + (ball.z - prevZ) * tFront;
      const crossY = prevY + (ball.y - prevY) * tFront;
      if (Math.abs(crossZ) < hw - BALL_RADIUS * 0.15 && crossY < gh - BALL_RADIUS * 0.15) {
        enteredThroughFront = true;
      }
    }

    if (wasInsideCage || enteredThroughFront) {
      // Bola legitimamente dentro da rede do gol: amortece e segura lá dentro
      if (localX >= PITCH.halfLength) {
        insideAnyGoalCage = true;

        if (!ball.goalScored && localX > goalTriggerX) {
          const inGoalZ = Math.abs(ball.z) < hw - BALL_RADIUS * 0.2;
          const inGoalY = ball.y < gh - BALL_RADIUS * 0.2;
          if (inGoalZ && inGoalY) {
            ball.goalScored = true;
            onGoal(s > 0 ? 'blue' : 'red');
          }
        }

        const maxGoalX = backX - BALL_RADIUS;
        if (localX > maxGoalX) {
          ball.x = s * maxGoalX;
          ball.vx = -s * Math.abs(ball.vx) * 0.24;
          ball.vz *= 0.6;
        }
        const maxGoalZ = hw - BALL_RADIUS;
        if (ball.z > maxGoalZ) {
          ball.z = maxGoalZ;
          ball.vz = -Math.abs(ball.vz) * 0.28;
        } else if (ball.z < -maxGoalZ) {
          ball.z = -maxGoalZ;
          ball.vz = Math.abs(ball.vz) * 0.28;
        }
        if (ball.y > gh - BALL_RADIUS) {
          ball.y = gh - BALL_RADIUS;
          ball.vy = -Math.abs(ball.vy) * 0.28;
        }
      }
    } else if (
      localX > PITCH.halfLength - BALL_RADIUS * 0.3 &&
      localX < backX + BALL_RADIUS &&
      Math.abs(ball.z) < hw + BALL_RADIUS &&
      ball.y < gh + BALL_RADIUS
    ) {
      // Bola fora da meta encostando por fora nas redes laterais, teto ou fundo -> rebate!
      if (Math.abs(prevZ) >= hw - BALL_RADIUS * 0.2 && localX > PITCH.halfLength) {
        const zSign = prevZ >= 0 ? 1 : -1;
        ball.z = zSign * (hw + BALL_RADIUS);
        if (ball.vz * zSign < 0) {
          ball.vz = zSign * Math.max(1.0, Math.abs(ball.vz) * 0.42);
          ball.vx *= 0.85;
          audio.playBounce(0.28);
        }
      } else if (prevY >= gh - BALL_RADIUS * 0.2 && localX > PITCH.halfLength) {
        ball.y = gh + BALL_RADIUS;
        if (ball.vy < 0) {
          ball.vy = Math.max(1.2, Math.abs(ball.vy) * 0.38);
          audio.playBounce(0.28);
        }
      } else if (prevLocalX >= backX - BALL_RADIUS * 0.2) {
        ball.x = s * (backX + BALL_RADIUS);
        if (ball.vx * s < 0) {
          ball.vx = s * Math.max(1.0, Math.abs(ball.vx) * 0.42);
          audio.playBounce(0.28);
        }
      }
    }
  }

  if (insideAnyGoalCage) {
    return;
  }

  // Paredes / placas ao redor do campo (mantém o ritmo arcade frenético)
  if (ball.z > PITCH.wallZ - BALL_RADIUS) {
    ball.z = PITCH.wallZ - BALL_RADIUS;
    ball.vz = -Math.abs(ball.vz) * 0.72;
    ball.carrier = null;
    audio.playBounce(0.35);
  } else if (ball.z < -PITCH.wallZ + BALL_RADIUS) {
    ball.z = -PITCH.wallZ + BALL_RADIUS;
    ball.vz = Math.abs(ball.vz) * 0.72;
    ball.carrier = null;
    audio.playBounce(0.35);
  }

  const outsideGoalMouth = Math.abs(ball.z) >= PITCH.goalHalfWidth || ball.y >= PITCH.goalHeight;
  if (outsideGoalMouth) {
    if (ball.x > PITCH.wallX - BALL_RADIUS) {
      ball.x = PITCH.wallX - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.72;
      ball.carrier = null;
      audio.playBounce(0.35);
    } else if (ball.x < -PITCH.wallX + BALL_RADIUS) {
      ball.x = -PITCH.wallX + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.72;
      ball.carrier = null;
      audio.playBounce(0.35);
    }
  }
}

export function stepPlayerPhysics(
  player,
  input,
  players,
  ball,
  dt,
  audio,
  particles,
  onSwapSlot,
  onStatEvent
) {
  const prevPX = player.x;
  const prevPZ = player.z;
  player.kickAnim = Math.max(0, player.kickAnim - dt);
  player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  player.fintaCooldown = Math.max(0, player.fintaCooldown - dt);
  player.fintaTimer = Math.max(0, player.fintaTimer - dt);
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  player.kickIgnoreBallTimer = Math.max(0, player.kickIgnoreBallTimer - dt);
  player.diveCooldown = Math.max(0, (player.diveCooldown || 0) - dt);
  if (input.keeperCfg) {
    player.keeperCfg = input.keeperCfg;
  }

  // Estado RAGDOLL (girando no ar e estatelado no chão por ~1,5s)
  if (player.state === 'ragdoll') {
    if (ball.carrier === player) ball.carrier = null;
    player.vy -= GRAVITY * dt;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.z += player.vz * dt;

    if (player.y > 0.05) {
      // Girando no ar
      player.ragRotX += player.ragVelX * dt;
      player.ragRotY += player.ragVelY * dt;
      player.ragRotZ += player.ragVelZ * dt;
    }

    if (player.y <= 0) {
      player.y = 0;
      if (player.vy < -2.2) {
        player.vy = -player.vy * 0.32;
        audio.playBounce(0.45);
        particles.spawnTurfBurst(player.x, 0, player.z, 6);
      } else {
        player.vy = 0;
      }
      // Estatelado de barriga/costas no gramado
      player.vx *= Math.exp(-6.5 * dt);
      player.vz *= Math.exp(-6.5 * dt);
      player.ragRotX += (Math.PI / 2 - player.ragRotX) * Math.min(1, dt * 10);
      player.ragRotZ *= Math.exp(-8 * dt);

      player.ragdollGroundTimer -= dt;
      if (player.ragdollGroundTimer <= 0) {
        player.state = 'getup';
        player.stateTimer = 0.45;
      }
    }
    clampPlayerBounds(player, prevPX, prevPZ);
    return;
  }

  // Levantando e balançando a cabeça
  if (player.state === 'getup') {
    if (ball.carrier === player) ball.carrier = null;
    player.stateTimer -= dt;
    player.vx *= Math.exp(-8 * dt);
    player.vz *= Math.exp(-8 * dt);
    if (player.stateTimer <= 0) {
      player.state = 'normal';
      player.invulnTimer = 0.7;
    }
    return;
  }

  // Comemoração após gol
  if (player.state === 'celebrate') {
    if (ball.carrier === player) ball.carrier = null;
    player.vx *= Math.exp(-5 * dt);
    player.vz *= Math.exp(-5 * dt);
    player.x += player.vx * dt;
    player.z += player.vz * dt;
    clampPlayerBounds(player, prevPX, prevPZ);
    return;
  }

  // Ponte acrobática do Goleiro (dive)
  if (player.state === 'dive') {
    player.stateTimer -= dt;
    player.vy -= GRAVITY * dt;
    player.y = Math.max(0, player.y + player.vy * dt);
    if (player.y === 0) player.vy = 0;
    player.z += player.vz * dt;
    player.vz *= Math.exp(-3.2 * dt);

    // Alcance da defesa em ponte conforme dificuldade
    const kCfg = player.keeperCfg;
    const diveExtra = kCfg ? kCfg.diveExtraReach : 0.16;
    const diveH = kCfg ? kCfg.diveHeight : 1.95;
    const bDist = Math.hypot(ball.x - player.x, ball.z - player.z);
    if (bDist < PLAYER_RADIUS + BALL_RADIUS + diveExtra && ball.y < diveH && player.kickIgnoreBallTimer <= 0) {
      const clearSign = player.team === 'blue' ? 1 : -1;
      ball.carrier = null;
      ball.vx = clearSign * 14.5;
      ball.vz = (player.diveDir || (ball.z >= 0 ? 1 : -1)) * 7.5;
      ball.vy = 4.2;
      ball.spinY = 0;
      ball.lastTouchedBy = player;
      player.kickIgnoreBallTimer = 0.35;
      if (audio && audio.playSave) audio.playSave();
      particles.spawnImpactSparks(ball.x, ball.y, ball.z, 0xffffff, 12);
    }

    if (player.stateTimer <= 0) {
      player.state = 'normal';
      player.y = 0;
      player.vy = 0;
    }
    clampPlayerBounds(player, prevPX, prevPZ);
    return;
  }

  // Carrinho (Botão Y)
  if (player.state === 'slide') {
    if (ball.carrier === player) ball.carrier = null;
    player.stateTimer -= dt;
    player.x += player.vx * dt;
    player.z += player.vz * dt;
    player.vx *= Math.exp(-2.8 * dt);
    player.vz *= Math.exp(-2.8 * dt);

    if (Math.random() < 0.5) {
      particles.spawnTurfBurst(player.x, 0, player.z, 2);
    }

    // Verifica acerto em adversários durante carrinho (derruba e arranca a bola!)
    for (const other of players) {
      if (other.team === player.team || other.state === 'ragdoll') continue;
      if (other.y > 0.68 || other.fintaTimer > 0) continue; // Pulo ou Finta esquivam!
      const d = Math.hypot(other.x - player.x, other.z - player.z);
      if (d < PLAYER_RADIUS * 2.15) {
        if (ball.carrier === other) {
          ball.carrier = null;
          ball.stealLockTimer = 0.25;
          other.kickIgnoreBallTimer = 0.5;
          ball.vx = player.vx * 0.85;
          ball.vz = player.vz * 0.85;
          ball.vy = 2.4;
        }
        triggerRagdoll(other, player.vx, player.vz, 11.5, audio, particles);
      }
    }

    // Carrinho direto na bola (tira do pé de quem estiver dominando, a menos que esteja fintando)
    const bDist = Math.hypot(ball.x - player.x, ball.z - player.z);
    if (
      bDist < PLAYER_RADIUS + BALL_RADIUS + 0.42 &&
      ball.y < 1.0 &&
      player.kickIgnoreBallTimer <= 0 &&
      (!ball.carrier || ball.carrier.team === player.team || ball.carrier.fintaTimer <= 0)
    ) {
      if (ball.carrier && ball.carrier !== player) {
        ball.carrier.kickIgnoreBallTimer = 0.42;
      }
      ball.carrier = null;
      ball.stealLockTimer = 0.24;
      const fx = Math.sin(player.facing);
      const fz = Math.cos(player.facing);
      ball.vx = fx * 15.0 + player.vx * 0.4;
      ball.vz = fz * 15.0 + player.vz * 0.4;
      ball.vy = 2.6;
      ball.lastTouchedBy = player;
      player.kickIgnoreBallTimer = 0.25;
      audio.playKick(0.85);
    }

    if (player.stateTimer <= 0) {
      player.state = 'normal';
    }
    clampPlayerBounds(player, prevPX, prevPZ);
    return;
  }

  // Ações do controle (A, B, X, Y) + Ponte do Goleiro
  const distToBall = Math.hypot(ball.x - player.x, ball.z - player.z);
  const canTouchBall = ball.carrier === player || (distToBall < 1.55 && ball.y < 1.55);
  const enemyGoalX = (player.team === 'blue' ? 1 : -1) * PITCH.halfLength;

  if (input.dive && player.isKeeper && (player.diveCooldown || 0) <= 0) {
    const kCfg = player.keeperCfg || input.keeperCfg;
    player.state = 'dive';
    player.stateTimer = 0.40;
    player.diveCooldown = kCfg ? kCfg.diveCooldown : 2.4;
    player.diveDir = input.diveDir || 1;
    player.facing = player.team === 'blue' ? Math.PI / 2 : -Math.PI / 2;
    player.vx = 0;
    player.vz = player.diveDir * (kCfg ? kCfg.diveSpeed : 5.8);
    player.vy = 2.9;
    audio.playDribbleDash();
    clampPlayerBounds(player, prevPX, prevPZ);
    return;
  }

  // Botão Y: Carrinho / Empurrão
  if (input.tackle && player.tackleCooldown <= 0 && player.y <= 0.1) {
    if (ball.carrier === player) ball.carrier = null;
    player.state = 'slide';
    player.stateTimer = 0.36;
    player.tackleCooldown = 1.1;
    const fx = Math.abs(input.dx) + Math.abs(input.dz) > 0.1 ? input.dx : Math.sin(player.facing);
    const fz = Math.abs(input.dx) + Math.abs(input.dz) > 0.1 ? input.dz : Math.cos(player.facing);
    const len = Math.hypot(fx, fz) || 1;
    player.facing = Math.atan2(fx, fz);
    player.vx = (fx / len) * 15.5;
    player.vz = (fz / len) * 15.5;
    if (onStatEvent) onStatEvent(player.team, 'tackles');
    particles.spawnTurfBurst(player.x, 0, player.z, 8);
    audio.playDribbleDash();
  }

  // Botão X: Finta (se perto da bola) ou Trocar de jogador com Bot do mesmo time
  if (input.finta && player.fintaCooldown <= 0) {
    if (!player.isBot && distToBall > 2.35 && onSwapSlot) {
      const swapped = onSwapSlot(player);
      if (swapped) {
        player.fintaCooldown = 0.35;
      } else {
        doFinta(player, input, audio, particles);
      }
    } else {
      doFinta(player, input, audio, particles);
    }
  }

  // Botão A: Chute forte ao gol (com mira nos cantos e curva!)
  if (input.shoot && canTouchBall) {
    const dirX = enemyGoalX - ball.x;
    const hasDirAim = Math.abs(input.dz) > 0.12;
    const dirZ = hasDirAim ? input.dz * 6.5 : -ball.z * 0.15;
    const dLen = Math.hypot(dirX, dirZ) || 1;

    // Mistura direção do gol com o direcional do jogador para acertar os ângulos
    const aimX = (dirX / dLen) * 0.72 + (Math.abs(input.dx) > 0.1 ? input.dx : Math.sin(player.facing)) * 0.28;
    const aimZ = (dirZ / dLen) * 0.72 + (hasDirAim ? input.dz : Math.cos(player.facing) * 0.5) * 0.28;
    const fLen = Math.hypot(aimX, aimZ) || 1;

    const powerMult = typeof input.power === 'number' ? input.power : 1.0;
    const shotPower = 23.5;
    let shotVy = 5.2 + Math.random() * 0.8;
    if (powerMult > 1.0) {
      shotVy += (powerMult - 1.0) * 8.0;
    }
    if (powerMult > 1.35) {
      // Carregou demais! A bola sobe muito e vai por cima do travessão (para fora)
      shotVy += (powerMult - 1.35) * 16.0;
    }
    ball.carrier = null;
    ball.stealLockTimer = 0.2;
    ball.vx = (aimX / fLen) * shotPower;
    ball.vz = (aimZ / fLen) * shotPower;
    ball.vy = shotVy;
    // Curva proporcional ao ângulo lateral
    ball.spinY = (input.dz || Math.cos(player.facing)) * (player.team === 'blue' ? 4.8 : -4.8);
    ball.lastTouchedBy = player;

    player.kickAnim = 0.25;
    player.kickIgnoreBallTimer = 0.24;
    player.facing = Math.atan2(aimX, aimZ);
    if (onStatEvent) onStatEvent(player.team, 'shots');
    audio.playKick(1.25);
    particles.spawnImpactSparks(ball.x, ball.y, ball.z, 0xffffff, 7);
  }

  // Botão B: Passe curto (perto da bola) ou Pulo (longe da bola)
  if (input.pass) {
    if (canTouchBall) {
      const mate = players.find((p) => !p.isKeeper && p.team === player.team && p.slotIndex !== player.slotIndex);
      let passX = Math.sin(player.facing);
      let passZ = Math.cos(player.facing);

      if (Math.abs(input.dx) + Math.abs(input.dz) > 0.15) {
        passX = input.dx;
        passZ = input.dz;
      } else if (mate) {
        passX = mate.x - ball.x;
        passZ = mate.z - ball.z;
      }
      const pLen = Math.hypot(passX, passZ) || 1;
      const passSpeed = 14.2;
      ball.carrier = null;
      ball.stealLockTimer = 0.18;
      ball.vx = (passX / pLen) * passSpeed;
      ball.vz = (passZ / pLen) * passSpeed;
      ball.vy = 2.0;
      ball.spinY = 0;
      ball.lastTouchedBy = player;

      player.kickAnim = 0.22;
      player.kickIgnoreBallTimer = 0.22;
      player.facing = Math.atan2(passX, passZ);
      audio.playKick(0.8);
    } else if (player.y <= 0.05) {
      // Pulo arcade
      if (ball.carrier === player) ball.carrier = null;
      player.vy = 8.4;
      audio.playDribbleDash();
    }
  }

  // Movimentação normal + Finta
  const kCfg = player.keeperCfg;
  const maxSpeed = player.isKeeper ? (kCfg ? kCfg.maxSpeed : 4.3) : player.fintaTimer > 0 ? 13.0 : 9.2;
  const accel = 42.0;
  const inputMag = Math.hypot(input.dx, input.dz);
  if (inputMag > 0.08) {
    const nx = input.dx / Math.max(1, inputMag);
    const nz = input.dz / Math.max(1, inputMag);
    player.vx += nx * accel * dt;
    player.vz += nz * accel * dt;

    const targetFacing = Math.atan2(nx, nz);
    player.facing = lerpAngle(player.facing, targetFacing, Math.min(1, dt * 14));
  } else {
    const stopDamp = Math.exp(-12 * dt);
    player.vx *= stopDamp;
    player.vz *= stopDamp;
  }

  const spd = Math.hypot(player.vx, player.vz);
  if (spd > maxSpeed) {
    player.vx = (player.vx / spd) * maxSpeed;
    player.vz = (player.vz / spd) * maxSpeed;
  }

  // Física vertical do jogador (pulo)
  if (player.y > 0 || player.vy > 0) {
    player.vy -= GRAVITY * dt;
    player.y += player.vy * dt;
    if (player.y <= 0) {
      player.y = 0;
      player.vy = 0;
    }
  }

  player.x += player.vx * dt;
  player.z += player.vz * dt;
  clampPlayerBounds(player, prevPX, prevPZ);

  // Colisão Jogador <-> Bola (condução/drible, defesas de goleiro e bolada na cabeça!)
  if (player.kickIgnoreBallTimer <= 0) {
    const dx = ball.x - player.x;
    const dz = ball.z - player.z;
    const horizDist = Math.hypot(dx, dz);
    const minDist = PLAYER_RADIUS + BALL_RADIUS;

    // Defesa firme do goleiro parado ou em movimento conforme dificuldade
    const ballSpeed = Math.hypot(ball.vx, ball.vy, ball.vz);
    const saveExtra = kCfg ? kCfg.saveExtraReach : 0.04;
    const saveH = kCfg ? kCfg.saveHeight : 1.75;
    if (player.isKeeper && horizDist < minDist + saveExtra && ball.y < saveH) {
      const clearSign = player.team === 'blue' ? 1 : -1;
      const flank = ball.z >= 0 ? 1 : -1;
      ball.carrier = null;
      ball.vx = clearSign * Math.max(12.0, ballSpeed * 0.65);
      ball.vz = flank * (4.5 + Math.random() * 3.5);
      ball.vy = Math.max(3.2, ball.vy * 0.5);
      ball.spinY = 0;
      ball.lastTouchedBy = player;
      player.kickIgnoreBallTimer = 0.3;
      if (audio && audio.playSave) audio.playSave();
      particles.spawnImpactSparks(ball.x, ball.y, ball.z, 0xffffff, 10);

      // Chute foguete na cabeça do goleiro ainda pode derrubá-lo após defender!
      if (ballSpeed > 23.0 && ball.y > 1.15) {
        triggerRagdoll(player, -clearSign, flank * 0.3, 6.5, audio, particles);
      }
      return;
    }

    // Bolada forte na cabeça!
    if (
      horizDist < minDist + 0.08 &&
      ball.y >= player.y + 0.95 &&
      ball.y <= player.y + 1.95 &&
      ballSpeed > 13.0 &&
      ball.lastTouchedBy !== player &&
      ball.carrier !== player
    ) {
      const bvx = ball.vx;
      const bvz = ball.vz;
      ball.carrier = null;
      ball.vx = -bvx * 0.45;
      ball.vz = -bvz * 0.45;
      ball.vy = Math.max(3.0, ball.vy * 0.5);
      triggerRagdoll(player, bvx, bvz, 7.5, audio, particles);
      return;
    }

    // Domínio firme no pé + disputa de bola no corpo a corpo
    if (!player.isKeeper) {
      if (ball.carrier === player) {
        const carryDist = minDist + 0.06;
        const fx = Math.sin(player.facing);
        const fz = Math.cos(player.facing);
        const targetX = player.x + fx * carryDist;
        const targetZ = player.z + fz * carryDist;
        const followT = Math.min(1, dt * 22);
        ball.x += (targetX - ball.x) * followT;
        ball.z += (targetZ - ball.z) * followT;
        ball.y = Math.max(BALL_RADIUS, ball.y + (BALL_RADIUS - ball.y) * Math.min(1, dt * 14));
        ball.vx = player.vx;
        ball.vz = player.vz;
        ball.vy = 0;
        ball.spinY = 0;
        ball.lastTouchedBy = player;
      } else if (
        !ball.carrier &&
        horizDist < minDist + 0.14 &&
        ball.y < player.y + 1.05 &&
        player.y <= 0.45 &&
        (ballSpeed < 18.0 || ball.y < 0.78)
      ) {
        ball.carrier = player;
        ball.stealLockTimer = 0.14;
        ball.vy = Math.min(ball.vy, 0.8);
        ball.spinY = 0;
        ball.lastTouchedBy = player;
      } else if (
        ball.carrier &&
        ball.carrier.team !== player.team &&
        horizDist < minDist + 0.05 &&
        ball.y < player.y + 1.0 &&
        ball.carrier.fintaTimer <= 0 &&
        (ball.stealLockTimer || 0) <= 0
      ) {
        // Desarme direto no pé de quem está conduzindo (a finta protege a bola!)
        const prevCarrier = ball.carrier;
        prevCarrier.kickIgnoreBallTimer = 0.34;
        ball.carrier = player;
        ball.stealLockTimer = 0.30;
        ball.lastTouchedBy = player;
        audio.playKick(0.45);
        particles.spawnTurfBurst(ball.x, 0, ball.z, 4);
      }
    }
  }
}

export function resolvePlayerCollisions(players, audio, particles, ball = null) {
  const minDist = PLAYER_RADIUS * 2;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist && dist > 0.0001 && Math.abs(a.y - b.y) < 1.1) {
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minDist - dist) * 0.5;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        // Trombada entre adversários: tira a bola do pé ou derruba em ragdoll!
        if (
          a.team !== b.team &&
          a.state === 'normal' &&
          b.state === 'normal'
        ) {
          const relVx = a.vx - b.vx;
          const relVz = a.vz - b.vz;
          const impact = relVx * nx + relVz * nz;
          if (impact > 11.2) {
            const spdA = Math.hypot(a.vx, a.vz);
            const spdB = Math.hypot(b.vx, b.vz);
            if (ball && (ball.carrier === a || ball.carrier === b)) {
              ball.carrier = null;
              ball.stealLockTimer = 0.25;
              ball.vx += nx * 4.5;
              ball.vz += nz * 4.5;
              ball.vy = Math.max(ball.vy, 2.2);
            }
            if (spdA > spdB + 1.5 && b.fintaTimer <= 0) {
              triggerRagdoll(b, nx, nz, 9.0, audio, particles);
            } else if (spdB > spdA + 1.5 && a.fintaTimer <= 0) {
              triggerRagdoll(a, -nx, -nz, 9.0, audio, particles);
            } else {
              // Os dois caem numa trombada épica!
              triggerRagdoll(a, -nx, -nz, 7.5, audio, particles);
              triggerRagdoll(b, nx, nz, 7.5, audio, particles);
            }
          } else if (
            ball &&
            impact > 5.0 &&
            (ball.carrier === a || ball.carrier === b) &&
            (ball.stealLockTimer || 0) <= 0
          ) {
            const carrier = ball.carrier;
            const challenger = carrier === a ? b : a;
            if (carrier.fintaTimer <= 0) {
              const pushSign = carrier === a ? -1 : 1;
              carrier.kickIgnoreBallTimer = 0.34;
              ball.carrier = null;
              ball.stealLockTimer = 0.26;
              ball.vx = pushSign * nx * 6.5 + challenger.vx * 0.4;
              ball.vz = pushSign * nz * 6.5 + challenger.vz * 0.4;
              ball.vy = 1.6;
              audio.playKick(0.5);
              particles.spawnImpactSparks(ball.x, ball.y, ball.z, 0xfacc15, 5);
            }
          }
        }
      }
    }
  }
}

function doFinta(player, input, audio, particles) {
  player.fintaTimer = 0.34;
  player.fintaCooldown = 0.95;
  const fx = Math.abs(input.dx) + Math.abs(input.dz) > 0.1 ? input.dx : Math.sin(player.facing);
  const fz = Math.abs(input.dx) + Math.abs(input.dz) > 0.1 ? input.dz : Math.cos(player.facing);
  const len = Math.hypot(fx, fz) || 1;
  player.vx = (fx / len) * 12.5;
  player.vz = (fz / len) * 12.5;
  audio.playDribbleDash();
  particles.spawnTurfBurst(player.x, 0, player.z, 5);
}

function clampPlayerBounds(player, prevX = player.x, prevZ = player.z) {
  const maxX = PITCH.wallX - PLAYER_RADIUS;
  const maxZ = PITCH.wallZ - PLAYER_RADIUS;
  const hw = PITCH.goalHalfWidth;

  if (player.z > maxZ) player.z = maxZ;
  if (player.z < -maxZ) player.z = -maxZ;

  // Impede jogadores de atravessarem as redes laterais e de fundo dos gols
  if (Math.abs(player.x) > PITCH.halfLength) {
    if (Math.abs(prevZ) >= hw) {
      if (Math.abs(player.z) < hw + PLAYER_RADIUS) {
        player.z = (prevZ >= 0 ? 1 : -1) * (hw + PLAYER_RADIUS);
      }
      if (player.x > maxX) player.x = maxX;
      if (player.x < -maxX) player.x = -maxX;
    } else {
      const maxGoalX = PITCH.halfLength + PITCH.goalDepth - PLAYER_RADIUS;
      const maxGoalZ = hw - PLAYER_RADIUS;
      if (player.x > maxGoalX) player.x = maxGoalX;
      if (player.x < -maxGoalX) player.x = -maxGoalX;
      if (player.z > maxGoalZ) player.z = maxGoalZ;
      if (player.z < -maxGoalZ) player.z = -maxGoalZ;
      return;
    }
  } else {
    if (player.x > maxX) player.x = maxX;
    if (player.x < -maxX) player.x = -maxX;
  }
}

function lerpAngle(a, b, t) {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
