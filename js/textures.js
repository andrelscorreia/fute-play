const THREE = window.THREE;

function applySRGB(tex) {
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  else if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
}

export function createPitchTexture(anisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // O plano do campo mede 48 x 30 unidades, e as linhas ficam em 44 x 26
  const W = canvas.width;
  const H = canvas.height;

  // Base verde profundo de estádio
  ctx.fillStyle = '#156329';
  ctx.fillRect(0, 0, W, H);

  // Listras de corte do gramado (12 faixas ao longo de X)
  const marginX = (2 / 48) * W;
  const marginY = (2 / 30) * H;
  const pitchW = W - marginX * 2;
  const pitchH = H - marginY * 2;
  const stripes = 12;
  const stripeW = pitchW / stripes;

  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1e7d38' : '#145c27';
    ctx.fillRect(marginX + i * stripeW, marginY, stripeW + 1, pitchH);
  }

  // Granulado sutil de grama para dar textura orgânica (otimizado para TV)
  for (let i = 0; i < 3500; i++) {
    const rx = Math.random() * W;
    const ry = Math.random() * H;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rx, ry, 2, 2);
  }

  // Linhas brancas do campo
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const left = marginX;
  const right = W - marginX;
  const top = marginY;
  const bottom = H - marginY;
  const cx = W / 2;
  const cy = H / 2;

  // Linhas laterais e de fundo
  ctx.strokeRect(left, top, pitchW, pitchH);

  // Linha do meio de campo
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx, bottom);
  ctx.stroke();

  // Círculo central (raio ~ 4.2m -> 4.2/44 * pitchW)
  const centerR = (4.2 / 44) * pitchW;
  ctx.beginPath();
  ctx.arc(cx, cy, centerR, 0, Math.PI * 2);
  ctx.stroke();

  // Ponto central
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  // Grandes áreas (profundidade 6.5m, largura 14m)
  const penW = (6.5 / 44) * pitchW;
  const penH = (14.0 / 26) * pitchH;
  ctx.strokeRect(left, cy - penH / 2, penW, penH);
  ctx.strokeRect(right - penW, cy - penH / 2, penW, penH);

  // Pequenas áreas (profundidade 2.4m, largura 8.2m)
  const goalBoxW = (2.4 / 44) * pitchW;
  const goalBoxH = (8.2 / 26) * pitchH;
  ctx.strokeRect(left, cy - goalBoxH / 2, goalBoxW, goalBoxH);
  ctx.strokeRect(right - goalBoxW, cy - goalBoxH / 2, goalBoxW, goalBoxH);

  // Marcas do pênalti e meias-luas
  const penSpotOffset = (4.8 / 44) * pitchW;
  const arcR = (3.2 / 44) * pitchW;

  ctx.beginPath();
  ctx.arc(left + penSpotOffset, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(right - penSpotOffset, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(left + penSpotOffset, cy, arcR, -0.68, 0.68);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(right - penSpotOffset, cy, arcR, Math.PI - 0.68, Math.PI + 0.68);
  ctx.stroke();

  // Arcos de escanteio
  const cornerR = 13;
  ctx.beginPath();
  ctx.arc(left, top, cornerR, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(left, bottom, cornerR, -Math.PI / 2, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(right, top, cornerR, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(right, bottom, cornerR, Math.PI, Math.PI * 1.5);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  applySRGB(tex);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBallTexture(anisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);

  // Painéis clássicos pretos de bola de futebol
  const drawPentagon = (cx, cy, r) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#111827';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#94a3b8';
    ctx.stroke();
  };

  const rows = [
    { y: 42, xs: [64, 192, 320, 448] },
    { y: 128, xs: [0, 128, 256, 384, 512] },
    { y: 214, xs: [64, 192, 320, 448] },
  ];
  rows.forEach((row) => {
    row.xs.forEach((x) => drawPentagon(x, row.y, 28));
  });

  // Costuras sutis
  ctx.strokeStyle = 'rgba(100,116,139,0.45)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  applySRGB(tex);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createJerseyTexture(number, teamColor, accentColor, anisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Cilindro usa UV horizontal ao redor do tronco: frente e costas
  ctx.fillStyle = teamColor;
  ctx.fillRect(0, 0, 512, 256);

  // Faixas verticais estilizadas
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let x = 0; x < 512; x += 48) {
    ctx.fillRect(x, 0, 18, 256);
  }

  // Barra de destaque na gola e barra inferior
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 512, 24);
  ctx.fillRect(0, 232, 512, 24);

  // Números nas costas e na frente
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 112px "Barlow Condensed", "Arial Black", sans-serif';

  // Costas e frente ao redor do cilindro
  [128, 384].forEach((cx) => {
    ctx.strokeText(String(number), cx, 132);
    ctx.fillText(String(number), cx, 132);
  });

  const tex = new THREE.CanvasTexture(canvas);
  applySRGB(tex);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createNetTexture(anisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.lineWidth = 4;

  const step = 32;
  for (let i = 0; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  applySRGB(tex);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createAdBoardTexture(text, bgColor, textColor, anisotropy = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 96);

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 88);

  ctx.fillStyle = textColor;
  ctx.font = '800 42px "Barlow Condensed", "Arial", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 49);

  const tex = new THREE.CanvasTexture(canvas);
  applySRGB(tex);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createPlayerBadgeTexture(label, bgHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.moveTo(20, 8);
  ctx.lineTo(108, 8);
  ctx.arcTo(118, 8, 118, 18, 10);
  ctx.lineTo(118, 38);
  ctx.arcTo(118, 48, 108, 48, 10);
  ctx.lineTo(20, 48);
  ctx.arcTo(10, 48, 10, 38, 10);
  ctx.lineTo(10, 18);
  ctx.arcTo(10, 8, 20, 8, 10);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 29);

  const tex = new THREE.CanvasTexture(canvas);
  applySRGB(tex);
  tex.needsUpdate = true;
  return tex;
}
