const THREE = window.THREE;
import {
  createPitchTexture,
  createNetTexture,
  createAdBoardTexture,
} from './textures.js';
import { PITCH } from './constants.js';

export { PITCH };

export function buildStadium(scene, renderer) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const group = new THREE.Group();
  const decorGroup = new THREE.Group();
  group.add(decorGroup);

  // 1. Gramado externo amplo (evita cenário flutuando no vazio)
  const outerApronGeo = new THREE.PlaneGeometry(110, 80);
  const outerApronMat = new THREE.MeshStandardMaterial({
    color: 0x14532d,
    roughness: 0.92,
    metalness: 0.0,
  });
  const outerApron = new THREE.Mesh(outerApronGeo, outerApronMat);
  outerApron.rotation.x = -Math.PI / 2;
  outerApron.position.y = -0.025;
  outerApron.receiveShadow = true;
  decorGroup.add(outerApron);

  // Pista escura ao redor do campo
  const trackGeo = new THREE.PlaneGeometry(58, 38);
  const trackMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.05,
  });
  const track = new THREE.Mesh(trackGeo, trackMat);
  track.rotation.x = -Math.PI / 2;
  track.position.y = -0.012;
  track.receiveShadow = true;
  group.add(track);

  // 2. Campo jogável com listras e linhas demarcadas
  const pitchTex = createPitchTexture(maxAniso);
  const pitchGeo = new THREE.PlaneGeometry(48, 30);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughness: 0.88,
    metalness: 0.0,
  });
  const pitch = new THREE.Mesh(pitchGeo, pitchMat);
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0;
  pitch.receiveShadow = true;
  group.add(pitch);

  // 3. Traves 3D com redes (Esquerda = Time Azul defende, Direita = Time Vermelho defende)
  const netTex = createNetTexture(maxAniso);
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
    metalness: 0.45,
  });
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
    roughness: 0.8,
  });

  const goalPosts = [];

  function buildGoal(sideSign) {
    // sideSign: -1 (Esquerda, x = -22), +1 (Direita, x = +22)
    const goalGroup = new THREE.Group();
    const xLine = sideSign * PITCH.halfLength;
    const xBack = sideSign * (PITCH.halfLength + PITCH.goalDepth);
    const hw = PITCH.goalHalfWidth;
    const h = PITCH.goalHeight;
    const r = PITCH.postRadius;

    // Postes frontais (vertical)
    const postGeo = new THREE.CylinderGeometry(r, r, h, 14);
    const leftPost = new THREE.Mesh(postGeo, postMat);
    leftPost.position.set(xLine, h / 2, -hw);
    leftPost.castShadow = true;
    goalGroup.add(leftPost);

    const rightPost = new THREE.Mesh(postGeo, postMat);
    rightPost.position.set(xLine, h / 2, hw);
    rightPost.castShadow = true;
    goalGroup.add(rightPost);

    // Travessão superior
    const crossbarGeo = new THREE.CylinderGeometry(r, r, hw * 2 + r * 2, 14);
    const crossbar = new THREE.Mesh(crossbarGeo, postMat);
    crossbar.rotation.x = Math.PI / 2;
    crossbar.position.set(xLine, h, 0);
    crossbar.castShadow = true;
    goalGroup.add(crossbar);

    // Estrutura traseira de sustentação
    const backPostGeo = new THREE.CylinderGeometry(r * 0.65, r * 0.65, h, 10);
    const bLeft = new THREE.Mesh(backPostGeo, postMat);
    bLeft.position.set(xBack, h / 2, -hw);
    goalGroup.add(bLeft);

    const bRight = new THREE.Mesh(backPostGeo, postMat);
    bRight.position.set(xBack, h / 2, hw);
    goalGroup.add(bRight);

    const backBarGeo = new THREE.CylinderGeometry(r * 0.65, r * 0.65, hw * 2, 10);
    const backTop = new THREE.Mesh(backBarGeo, postMat);
    backTop.rotation.x = Math.PI / 2;
    backTop.position.set(xBack, h, 0);
    goalGroup.add(backTop);

    const backGround = new THREE.Mesh(backBarGeo, postMat);
    backGround.rotation.x = Math.PI / 2;
    backGround.position.set(xBack, r * 0.65, 0);
    goalGroup.add(backGround);

    const sideBarGeo = new THREE.CylinderGeometry(r * 0.65, r * 0.65, PITCH.goalDepth, 10);
    [-hw, hw].forEach((zPos) => {
      const topSide = new THREE.Mesh(sideBarGeo, postMat);
      topSide.rotation.z = Math.PI / 2;
      topSide.position.set((xLine + xBack) / 2, h, zPos);
      goalGroup.add(topSide);

      const botSide = new THREE.Mesh(sideBarGeo, postMat);
      botSide.rotation.z = Math.PI / 2;
      botSide.position.set((xLine + xBack) / 2, r * 0.65, zPos);
      goalGroup.add(botSide);
    });

    // Redes 3D (fundo, topo e laterais)
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, h), netMat);
    backNet.position.set(xBack, h / 2, 0);
    backNet.rotation.y = sideSign > 0 ? -Math.PI / 2 : Math.PI / 2;
    goalGroup.add(backNet);

    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.goalDepth, hw * 2), netMat);
    topNet.position.set((xLine + xBack) / 2, h, 0);
    topNet.rotation.x = Math.PI / 2;
    goalGroup.add(topNet);

    [-hw, hw].forEach((zPos) => {
      const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.goalDepth, h), netMat);
      sideNet.position.set((xLine + xBack) / 2, h / 2, zPos);
      goalGroup.add(sideNet);
    });

    // Registra posições das traves para colisão física
    goalPosts.push(
      { x: xLine, z: -hw, h, r },
      { x: xLine, z: hw, h, r }
    );

    group.add(goalGroup);
  }

  buildGoal(-1);
  buildGoal(1);

  // 4. Bandeirinhas de escanteio animáveis
  const flags = [];
  const flagPoleGeo = new THREE.CylinderGeometry(0.035, 0.04, 1.35, 8);
  const flagPoleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const flagClothGeo = new THREE.ConeGeometry(0.22, 0.48, 3);
  [
    [-PITCH.halfLength, -PITCH.halfWidth, 0x3b82f6],
    [-PITCH.halfLength, PITCH.halfWidth, 0x3b82f6],
    [PITCH.halfLength, -PITCH.halfWidth, 0xef4444],
    [PITCH.halfLength, PITCH.halfWidth, 0xef4444],
  ].forEach(([fx, fz, color]) => {
    const pole = new THREE.Mesh(flagPoleGeo, flagPoleMat);
    pole.position.set(fx, 0.675, fz);
    pole.castShadow = true;
    group.add(pole);

    const cloth = new THREE.Mesh(
      flagClothGeo,
      new THREE.MeshStandardMaterial({ color, roughness: 0.65 })
    );
    cloth.rotation.z = -Math.PI / 2;
    cloth.position.set(fx + (fx < 0 ? 0.22 : -0.22), 1.2, fz);
    group.add(cloth);
    flags.push(cloth);
  });

  // 5. Placas de publicidade ao redor do campo
  const ads = [
    { text: 'FUTE-PLAY 3D', bg: '#1d4ed8', fg: '#ffffff' },
    { text: 'CHUTE CERTO', bg: '#f59e0b', fg: '#0f172a' },
    { text: 'CANTO DO SOSSEGO', bg: '#15803d', fg: '#ffffff' },
    { text: 'GOLAÇO TURBO', bg: '#dc2626', fg: '#ffffff' },
  ];
  const adTextures = ads.map((a) => createAdBoardTexture(a.text, a.bg, a.fg, maxAniso));
  const adGeo = new THREE.BoxGeometry(6.8, 0.85, 0.18);

  // Laterais Norte (z = -14.1) e Sul (z = +14.1)
  for (let i = 0; i < 6; i++) {
    const xPos = -18 + i * 7.2;
    const matN = new THREE.MeshStandardMaterial({ map: adTextures[i % adTextures.length], roughness: 0.5 });
    const boardN = new THREE.Mesh(adGeo, matN);
    boardN.position.set(xPos, 0.425, -PITCH.wallZ - 0.15);
    boardN.castShadow = true;
    boardN.receiveShadow = true;
    group.add(boardN);

    const matS = new THREE.MeshStandardMaterial({ map: adTextures[(i + 2) % adTextures.length], roughness: 0.5 });
    const boardS = new THREE.Mesh(adGeo, matS);
    boardS.position.set(xPos, 0.425, PITCH.wallZ + 0.15);
    boardS.castShadow = true;
    group.add(boardS);
  }

  // Fundos Oeste e Leste (encostando nos postes até as laterais sem brecha)
  const endAdGeo = new THREE.BoxGeometry(0.18, 0.85, 10.3);
  [-1, 1].forEach((sideSign) => {
    [-8.85, 8.85].forEach((zPos, idx) => {
      const matE = new THREE.MeshStandardMaterial({
        map: adTextures[(idx + (sideSign > 0 ? 1 : 0)) % adTextures.length],
        roughness: 0.5,
      });
      const boardE = new THREE.Mesh(endAdGeo, matE);
      boardE.position.set(sideSign * (PITCH.wallX + 0.15), 0.425, zPos);
      boardE.castShadow = true;
      group.add(boardE);
    });
  });

  // 6. Arquibancadas e Torcida Instanciada
  const standMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
  const tierMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 }),
    standMat,
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 }),
  ];

  // Arquibancada Norte (fundo principal visível pela câmera FIFA)
  const northTierGeo = new THREE.BoxGeometry(52, 1.1, 2.2);
  for (let t = 0; t < 4; t++) {
    const tier = new THREE.Mesh(northTierGeo, tierMaterials[t % tierMaterials.length]);
    tier.position.set(0, 0.55 + t * 1.1, -17.0 - t * 2.1);
    tier.receiveShadow = true;
    decorGroup.add(tier);
  }

  // Arquibancadas Laterais (Leste e Oeste)
  [-1, 1].forEach((side) => {
    for (let t = 0; t < 3; t++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 32), standMat);
      tier.position.set(side * (27.5 + t * 2.1), 0.55 + t * 1.1, -1);
      tier.receiveShadow = true;
      decorGroup.add(tier);
    }
  });

  // Torcida colorida (InstancedMesh)
  const crowdPositions = [];
  for (let t = 0; t < 4; t++) {
    for (let x = -23; x <= 23; x += 1.45) {
      if (Math.random() < 0.85) {
        crowdPositions.push({
          x: x + (Math.random() - 0.5) * 0.4,
          y: 1.45 + t * 1.1,
          z: -17.0 - t * 2.1 + (Math.random() - 0.5) * 0.3,
          phase: Math.random() * Math.PI * 2,
          team: x < 0 ? 0 : 1,
        });
      }
    }
  }
  [-1, 1].forEach((side) => {
    for (let t = 0; t < 3; t++) {
      for (let z = -14; z <= 12; z += 1.6) {
        if (Math.random() < 0.8) {
          crowdPositions.push({
            x: side * (27.5 + t * 2.1),
            y: 1.45 + t * 1.1,
            z,
            phase: Math.random() * Math.PI * 2,
            team: side < 0 ? 0 : 1,
          });
        }
      }
    }
  });

  const fanBodyGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.65, 8);
  const fanMat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  const crowdMesh = new THREE.InstancedMesh(fanBodyGeo, fanMat, crowdPositions.length);
  const fanPalette = [
    new THREE.Color(0x3b82f6),
    new THREE.Color(0x60a5fa),
    new THREE.Color(0xef4444),
    new THREE.Color(0xf87171),
    new THREE.Color(0xfacc15),
    new THREE.Color(0xf8fafc),
  ];
  const dummy = new THREE.Object3D();
  crowdPositions.forEach((p, idx) => {
    const s = 0.9 + Math.random() * 0.22;
    p.scale = s;
    dummy.position.set(p.x, p.y, p.z);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(idx, dummy.matrix);
    const c =
      Math.random() < 0.65
        ? fanPalette[p.team === 0 ? Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 2)]
        : fanPalette[4 + Math.floor(Math.random() * 2)];
    crowdMesh.setColorAt(idx, c);
  });
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  if (typeof crowdMesh.computeBoundingSphere === 'function') crowdMesh.computeBoundingSphere();
  decorGroup.add(crowdMesh);

  // 7. Torres de iluminação nos 4 cantos do estádio
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.35 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3d1,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  [
    [-27, -21],
    [27, -21],
    [-27, 17],
    [27, 17],
  ].forEach(([tx, tz]) => {
    const tower = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 16, 8), pylonMat);
    pole.position.y = 8;
    tower.add(pole);

    const head = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, 0.5), pylonMat);
    head.position.y = 16;
    head.lookAt(-tx, 0, -tz);
    tower.add(head);

    const bulbs = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.15), lampMat);
    bulbs.position.set(0, 0, 0.27);
    head.add(bulbs);

    tower.position.set(tx, 0, tz);
    decorGroup.add(tower);
  });

  scene.add(group);

  let lastCrowdUpdate = -1;
  let wasCelebrating = false;
  let ultraLight = false;

  return {
    goalPosts,
    setUltraLight(enabled) {
      ultraLight = Boolean(enabled);
      decorGroup.visible = !ultraLight;
    },
    update(time, celebrateBoost) {
      if (ultraLight) return;

      // Bandeirinhas balançando
      for (let i = 0; i < flags.length; i++) {
        flags[i].rotation.y = Math.sin(time * 5.2 + i * 1.3) * 0.25;
      }

      // Evita reenviar matrizes da torcida para a GPU todo frame quando parado (grande ganho em Smart TVs)
      if (celebrateBoost > 0) {
        wasCelebrating = true;
        if (time - lastCrowdUpdate >= 0.05) {
          lastCrowdUpdate = time;
          for (let i = 0; i < crowdPositions.length; i++) {
            const p = crowdPositions[i];
            dummy.position.set(p.x, p.y + Math.abs(Math.sin(time * 11.0 + p.phase)) * 0.38, p.z);
            dummy.scale.set(p.scale, p.scale, p.scale);
            dummy.updateMatrix();
            crowdMesh.setMatrixAt(i, dummy.matrix);
          }
          crowdMesh.instanceMatrix.needsUpdate = true;
        }
      } else if (wasCelebrating) {
        wasCelebrating = false;
        for (let i = 0; i < crowdPositions.length; i++) {
          const p = crowdPositions[i];
          dummy.position.set(p.x, p.y, p.z);
          dummy.scale.set(p.scale, p.scale, p.scale);
          dummy.updateMatrix();
          crowdMesh.setMatrixAt(i, dummy.matrix);
        }
        crowdMesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
