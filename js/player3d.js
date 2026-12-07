import * as THREE from 'three';
import { createJerseyTexture } from './textures.js';

const PLAYER_PROFILES = [
  { number: 1, team: 'blue', skin: 0xf1c27d, hairColor: 0x1e293b, hairStyle: 'spiky', label: 'J1' },
  { number: 2, team: 'blue', skin: 0x8d5524, hairColor: 0x0f172a, hairStyle: 'afro', label: 'J2' },
  { number: 3, team: 'red', skin: 0xffdbac, hairColor: 0x92400e, hairStyle: 'quiff', label: 'J3' },
  { number: 4, team: 'red', skin: 0xc68642, hairColor: 0x111827, hairStyle: 'bandana', label: 'J4' },
];

export function createCartoonPlayer(slotIndex, shadowTex, anisotropy = 4, customProfile = null) {
  const profile = customProfile || PLAYER_PROFILES[slotIndex];
  const isBlue = profile.team === 'blue';
  const isKeeper = Boolean(profile.isKeeper);
  const teamColor = profile.jerseyColor || (isBlue ? '#1d4ed8' : '#dc2626');
  const accentColor = profile.accentColor || (isBlue ? '#93c5fd' : '#fca5a5');
  const shortsColor = isBlue ? 0x1e3a8a : 0x7f1d1d;
  const ringColor = isBlue ? 0x38bdf8 : 0xf87171;

  const root = new THREE.Group();

  // Sombra de contato no chão (sempre no gramado mesmo quando o boneco pula)
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.35),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.022;
  root.add(contactShadow);

  // Anel de seleção no gramado indicando time / jogador ativo
  const ringMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const selectionRing = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.72, 28), ringMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.03;
  root.add(selectionRing);

  // Pivô principal do corpo (altura da cintura ~0.72 para girar naturalmente no ragdoll)
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.72;
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: profile.skin, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: profile.hairColor, roughness: 0.75 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: shortsColor, roughness: 0.72 });
  const sockMat = new THREE.MeshStandardMaterial({ color: isBlue ? 0x3b82f6 : 0xef4444, roughness: 0.7 });
  const cleatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.15 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: isBlue ? 0x93c5fd : 0xfca5a5,
    roughness: 0.45,
  });

  // Camisa numerada procedural
  const jerseyTex = createJerseyTexture(profile.number, teamColor, accentColor, anisotropy);
  const jerseyMat = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.68 });

  // Calção
  const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.28, 14), shortsMat);
  shorts.position.y = -0.05;
  shorts.castShadow = true;
  bodyGroup.add(shorts);

  // Tronco / Camisa
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.33, 0.56, 16), jerseyMat);
  torso.position.y = 0.32;
  torso.rotation.y = Math.PI / 2;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Gola branca
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 16), whiteMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.60;
  bodyGroup.add(collar);

  // Cabeça grande e expressiva (estilo cartoon)
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.94;
  bodyGroup.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.37, 20, 18), skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Cabelo ou boné de goleiro
  if (profile.hairStyle === 'cap') {
    const capColor = new THREE.MeshStandardMaterial({ color: isBlue ? 0x1d4ed8 : 0xdc2626, roughness: 0.6 });
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.39, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      capColor
    );
    crown.rotation.x = -0.15;
    crown.castShadow = true;
    headGroup.add(crown);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.26), capColor);
    visor.position.set(0, 0.14, 0.34);
    visor.rotation.x = 0.12;
    headGroup.add(visor);
  } else if (profile.hairStyle === 'spiky') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.385, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairMat
    );
    cap.rotation.x = -0.2;
    headGroup.add(cap);
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 6), hairMat);
      spike.position.set((i - 2) * 0.11, 0.39 - Math.abs(i - 2) * 0.03, 0.02);
      spike.rotation.z = (2 - i) * 0.22;
      spike.castShadow = true;
      headGroup.add(spike);
    }
  } else if (profile.hairStyle === 'afro') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), hairMat);
    crown.position.set(0, 0.14, -0.06);
    crown.castShadow = true;
    headGroup.add(crown);
  } else if (profile.hairStyle === 'quiff') {
    const baseHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.385, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat
    );
    baseHair.rotation.x = -0.25;
    headGroup.add(baseHair);
    const quiff = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.36), hairMat);
    quiff.position.set(0, 0.34, 0.16);
    quiff.rotation.x = 0.35;
    quiff.castShadow = true;
    headGroup.add(quiff);
  } else {
    // Bandana + cabelo volumoso
    const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.39, 16, 12), hairMat);
    hairTop.position.set(0, 0.12, -0.05);
    headGroup.add(hairTop);
    const headband = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.045, 8, 20), whiteMat);
    headband.rotation.x = Math.PI / 2 - 0.15;
    headband.position.y = 0.12;
    headGroup.add(headband);
  }

  // Olhos expressivos + pupilas
  const eyeWhiteGeo = new THREE.SphereGeometry(0.075, 10, 10);
  const pupilGeo = new THREE.SphereGeometry(0.04, 8, 8);
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  [-0.13, 0.13].forEach((ex) => {
    const eye = new THREE.Mesh(eyeWhiteGeo, whiteMat);
    eye.position.set(ex, 0.03, 0.325);
    eye.scale.set(1, 1.15, 0.6);
    headGroup.add(eye);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(ex, 0.03, 0.365);
    headGroup.add(pupil);
  });

  // Sorriso e boca de susto (para tombos ragdoll!)
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.022, 8, 14, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x7c2d12 })
  );
  smile.position.set(0, -0.10, 0.335);
  smile.rotation.z = Math.PI;
  headGroup.add(smile);

  const shockMouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.065, 0.022, 8, 14),
    new THREE.MeshBasicMaterial({ color: 0x7c2d12 })
  );
  shockMouth.position.set(0, -0.13, 0.35);
  shockMouth.visible = false;
  headGroup.add(shockMouth);

  // Estrelinhas giratórias de tontura (ragdoll)
  const dizzyGroup = new THREE.Group();
  dizzyGroup.position.y = 0.56;
  dizzyGroup.visible = false;
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const starGeo = new THREE.OctahedronGeometry(0.08, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const star = new THREE.Mesh(starGeo, starMat);
    star.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
    dizzyGroup.add(star);
  }
  headGroup.add(dizzyGroup);

  // Braços articulados (goleiro usa luvas grandes acolchoadas)
  function buildArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.38, 0.52, 0);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10, 0.095, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: teamColor, roughness: 0.7 })
    );
    sleeve.position.y = -0.09;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.26, 10), skinMat);
    forearm.position.y = -0.31;
    forearm.castShadow = true;
    pivot.add(forearm);

    if (isKeeper) {
      const glove = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.20, 0.16), gloveMat);
      glove.position.y = -0.49;
      glove.castShadow = true;
      pivot.add(glove);
    } else {
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), skinMat);
      hand.position.y = -0.45;
      pivot.add(hand);
    }

    bodyGroup.add(pivot);
    return pivot;
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Pernas articuladas (coxa, meião e chuteira)
  function buildLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, -0.14, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.24, 10), skinMat);
    thigh.position.y = -0.12;
    thigh.castShadow = true;
    pivot.add(thigh);

    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.24, 10), sockMat);
    sock.position.y = -0.34;
    sock.castShadow = true;
    pivot.add(sock);

    const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.32), cleatMat);
    cleat.position.set(0, -0.50, 0.06);
    cleat.castShadow = true;
    pivot.add(cleat);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.03, 0.33), whiteMat);
    sole.position.set(0, -0.56, 0.06);
    pivot.add(sole);

    bodyGroup.add(pivot);
    return pivot;
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    slotIndex,
    label: profile.label,
    team: profile.team,
    number: profile.number,
    isKeeper,
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    contactShadow,
    selectionRing,
    ringMat,
    smile,
    shockMouth,
    dizzyGroup,
  };
}

export function createGoalkeeper(team, slotIndex, shadowTex, anisotropy = 4) {
  const isBlue = team === 'blue';
  return createCartoonPlayer(slotIndex, shadowTex, anisotropy, {
    number: 1,
    team,
    skin: isBlue ? 0xf1c27d : 0xc68642,
    hairColor: 0x0f172a,
    hairStyle: 'cap',
    label: isBlue ? 'GOL AZUL' : 'GOL VERM',
    isKeeper: true,
    jerseyColor: isBlue ? '#eab308' : '#10b981',
    accentColor: '#ffffff',
  });
}

export function animateCartoonPlayer(player, dt, time) {
  const m = player.model;
  const speed = Math.hypot(player.vx, player.vz);

  // Ajusta opacidade/escala da sombra de contato conforme a altura
  const hRatio = Math.max(0.35, 1 - player.y * 0.3);
  m.contactShadow.scale.setScalar(hRatio);
  m.contactShadow.material.opacity = 0.55 * hRatio;

  // Anel no chão sempre visível e destacado para humanos
  m.ringMat.opacity = player.isBot ? 0.42 : 0.88;

  if (player.state === 'ragdoll') {
    m.smile.visible = false;
    m.shockMouth.visible = true;
    m.dizzyGroup.visible = true;
    m.dizzyGroup.rotation.y += dt * 7.5;

    // Aplica rotação física de tombo
    m.bodyGroup.position.y = 0.42;
    m.bodyGroup.rotation.x = player.ragRotX;
    m.bodyGroup.rotation.y = player.ragRotY;
    m.bodyGroup.rotation.z = player.ragRotZ;

    // Braços e pernas esperneando no tombo
    const flail = Math.sin(time * 22 + player.slotIndex) * 0.9;
    m.leftArm.rotation.x = -1.8 + flail;
    m.rightArm.rotation.x = -1.8 - flail;
    m.leftArm.rotation.z = -0.6;
    m.rightArm.rotation.z = 0.6;
    m.leftLeg.rotation.x = 0.6 - flail * 0.6;
    m.rightLeg.rotation.x = -0.6 + flail * 0.6;
    return;
  }

  if (player.state === 'getup') {
    m.smile.visible = false;
    m.shockMouth.visible = true;
    m.dizzyGroup.visible = true;
    m.dizzyGroup.rotation.y += dt * 6;

    const p = 1 - Math.min(1, player.stateTimer / 0.45);
    m.bodyGroup.position.y = THREE.MathUtils.lerp(0.42, 0.72, p);
    m.bodyGroup.rotation.x = THREE.MathUtils.lerp(player.ragRotX, 0, p);
    m.bodyGroup.rotation.z = THREE.MathUtils.lerp(player.ragRotZ, 0, p);
    m.bodyGroup.rotation.y = THREE.MathUtils.lerp(player.ragRotY, 0, p);

    // Balança a cabeça ao levantar
    m.headGroup.rotation.y = Math.sin(time * 28) * 0.45 * (1 - p * 0.5);
    m.leftArm.rotation.set(0, 0, -0.2);
    m.rightArm.rotation.set(0, 0, 0.2);
    m.leftLeg.rotation.set(0, 0, 0);
    m.rightLeg.rotation.set(0, 0, 0);
    return;
  }

  // Estado normal
  m.smile.visible = true;
  m.shockMouth.visible = false;
  m.dizzyGroup.visible = false;
  m.headGroup.rotation.y = THREE.MathUtils.damp(m.headGroup.rotation.y, 0, 12, dt);

  if (player.state === 'dive') {
    // Ponte acrobática do goleiro!
    const tilt = player.diveDir >= 0 ? -1.15 : 1.15;
    m.bodyGroup.position.y = 0.48;
    m.bodyGroup.rotation.set(0, 0, tilt);
    m.leftArm.rotation.set(-2.5, 0, -0.3);
    m.rightArm.rotation.set(-2.5, 0, 0.3);
    m.leftLeg.rotation.x = 0.25;
    m.rightLeg.rotation.x = -0.25;
    return;
  }

  if (player.state === 'slide') {
    // Carrinho estilizado
    m.bodyGroup.position.y = 0.34;
    m.bodyGroup.rotation.x = -0.95;
    m.bodyGroup.rotation.z = 0;
    m.bodyGroup.rotation.y = 0;
    m.rightLeg.rotation.x = -0.75;
    m.leftLeg.rotation.x = 0.65;
    m.leftArm.rotation.set(0.4, 0, -0.9);
    m.rightArm.rotation.set(0.4, 0, 0.9);
    return;
  }

  if (player.state === 'celebrate') {
    m.bodyGroup.position.y = 0.72 + Math.abs(Math.sin(time * 10 + player.slotIndex)) * 0.35;
    m.bodyGroup.rotation.set(0, 0, 0);
    m.leftArm.rotation.set(-2.6, 0, -0.35);
    m.rightArm.rotation.set(-2.6, 0, 0.35);
    m.leftLeg.rotation.x = Math.sin(time * 10) * 0.35;
    m.rightLeg.rotation.x = -Math.sin(time * 10) * 0.35;
    return;
  }

  m.bodyGroup.position.y = 0.72;
  m.bodyGroup.rotation.z = 0;

  if (player.fintaTimer > 0) {
    // Giro 360° da finta
    const prog = 1 - player.fintaTimer / 0.34;
    m.bodyGroup.rotation.y = prog * Math.PI * 2;
  } else {
    m.bodyGroup.rotation.y = THREE.MathUtils.damp(m.bodyGroup.rotation.y, 0, 18, dt);
  }

  // Inclinação leve ao correr
  const lean = Math.min(0.22, speed * 0.025);
  m.bodyGroup.rotation.x = THREE.MathUtils.damp(m.bodyGroup.rotation.x, lean, 12, dt);

  // Animação de corrida + chute
  if (player.kickAnim > 0) {
    const kp = player.kickAnim / 0.25;
    m.rightLeg.rotation.x = -Math.sin(kp * Math.PI) * 1.35;
    m.leftLeg.rotation.x = 0.25;
    m.leftArm.rotation.x = -0.8;
    m.rightArm.rotation.x = 0.7;
  } else if (speed > 0.35) {
    player.walkPhase += dt * (4.5 + speed * 1.45);
    const swing = Math.sin(player.walkPhase) * Math.min(0.95, 0.25 + speed * 0.08);
    m.leftLeg.rotation.x = swing;
    m.rightLeg.rotation.x = -swing;
    m.leftArm.rotation.set(-swing * 0.85, 0, -0.14);
    m.rightArm.rotation.set(swing * 0.85, 0, 0.14);
  } else {
    const idleBob = Math.sin(time * 3.2 + player.slotIndex) * 0.04;
    m.leftLeg.rotation.x = THREE.MathUtils.damp(m.leftLeg.rotation.x, 0, 12, dt);
    m.rightLeg.rotation.x = THREE.MathUtils.damp(m.rightLeg.rotation.x, 0, 12, dt);
    if (player.isKeeper) {
      // Goleiro em postura de alerta com luvas levantadas
      m.leftArm.rotation.set(-0.55 + idleBob, 0, -0.35);
      m.rightArm.rotation.set(-0.55 - idleBob, 0, 0.35);
    } else {
      m.leftArm.rotation.set(idleBob, 0, -0.15);
      m.rightArm.rotation.set(-idleBob, 0, 0.15);
    }
  }
}
