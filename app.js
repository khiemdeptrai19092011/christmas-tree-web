(() => {
  'use strict';

  const W = 805;
  const H = 805;
  const CW = 5;
  const CH = 7;
  const COLS = W / CW;
  const ROWS = H / CH;
  const TREE_H = 2.5;
  const TREE_R = 1.15;
  const BASE_Y = -1.2;
  const TIERS = 5;
  const CAM_DIST = 9.0;
  const FOCAL = 2250.0 * 805 / 900;
  const TILT = 0.22;
  const NSNOW = 380;
  const FRAME_MS = 1000 / 30;

  const RED = [230, 45, 50];
  const GOLD = [255, 205, 70];
  const BAUBLES = [RED, GOLD, [70, 130, 255], [255, 125, 190], [255, 150, 40], [170, 90, 230]];
  const GIFTS = [
    [200, 1.20, [.55, .42, .50], 25, [150, 100, 210], GOLD, 0.00],
    [250, 1.05, [.42, .55, .42], -15, [60, 170, 90], RED, 0.25],
    [320, 1.30, [.60, .40, .50], 40, RED, GOLD, 0.50],
    [10, 1.20, [.45, .35, .45], 10, [60, 100, 230], RED, 0.75],
    [80, 1.25, [.50, .45, .50], -30, [235, 120, 40], GOLD, 1.00],
    [140, 1.10, [.38, .30, .38], 20, RED, GOLD, 1.25]
  ];

  // A small seeded generator keeps the scene repeatable on each page load.
  let randomState = 7;
  function random() {
    randomState |= 0;
    randomState = randomState + 0x6D2B79F5 | 0;
    let value = Math.imul(randomState ^ randomState >>> 15, 1 | randomState);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  }
  function uniform(min, max) {
    return min + random() * (max - min);
  }
  function normal() {
    const u = Math.max(random(), Number.EPSILON);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
  }
  function randInt(max) {
    return Math.floor(random() * max);
  }

  const GLYPH_ROWS = {
    '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
    '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
    '%': ['##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'],
    '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
    '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
    '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
    '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
    '@': ['.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.###.']
  };
  const GLYPHS = '01#$%&*+=@'.split('').map((key) => GLYPH_ROWS[key]);
  const GLYPH_BITS = GLYPHS.map((glyph) => glyph.map((row) => row.split('').map((pixel) => pixel === '#')));

  function treeRadius(height) {
    const fraction = (height * TIERS) % 1;
    return TREE_R * (1 - height) * (0.62 + 0.38 * (1 - fraction));
  }

  function rotateY(x, y, z, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [x * c + z * s, y, -x * s + z * c];
  }

  function addSphere(cloud, cx, cy, cz, radius, count, color, appearAt) {
    for (let i = 0; i < count; i++) {
      let x = normal();
      let y = normal();
      let z = normal();
      const length = Math.sqrt(x * x + y * y + z * z) || 1;
      const scale = radius / length;
      cloud.add(cx + x * scale, cy + y * scale, cz + z * scale, color, appearAt);
    }
  }

  class Cloud {
    constructor() {
      this.positions = [];
      this.colors = [];
      this.times = [];
    }
    add(x, y, z, color, appearAt) {
      this.positions.push(x, y, z);
      this.colors.push(color[0], color[1], color[2]);
      this.times.push(appearAt);
    }
    finish() {
      return {
        pos: new Float32Array(this.positions),
        col: Uint8Array.from(this.colors, (value) => Math.max(0, Math.min(255, value))),
        t0: new Float32Array(this.times),
        count: this.times.length
      };
    }
  }

  function buildScene() {
    const cloud = new Cloud();

    // Snowy ground disc.
    for (let i = 0; i < 34000; i++) {
      const radius = 1.8 * Math.sqrt(random());
      const angle = random() * 2 * Math.PI;
      const shade = 190 + random() * 60;
      cloud.add(radius * Math.cos(angle), BASE_Y - 0.02, radius * Math.sin(angle),
        [shade * 0.85, shade * 0.93, shade], radius * 0.35);
    }

    // Trunk.
    for (let i = 0; i < 120; i++) {
      const angle = random() * 2 * Math.PI;
      cloud.add(0.13 * Math.cos(angle), BASE_Y + random() * 0.3, 0.13 * Math.sin(angle), [110, 70, 40], 0.2);
    }

    // Tree body, with points concentrated near the outside of the tiers.
    for (let i = 0; i < 22000; i++) {
      const height = Math.pow(random(), 0.85);
      const angle = random() * 2 * Math.PI;
      const radius = treeRadius(height) * (1 - Math.pow(random(), 3) * 0.85);
      const green = random();
      const color = [15 + 35 * green, 105 + 125 * green, 25 + 40 * green];
      cloud.add(radius * Math.cos(angle), BASE_Y + height * TREE_H, radius * Math.sin(angle),
        color, 0.4 + height * 2.8 + random() * 0.25);
    }

    // Red spiral garland.
    const garlandHeights = Array.from({ length: 3500 }, () => uniform(0.07, 0.90)).sort((a, b) => a - b);
    for (const height of garlandHeights) {
      const angle = height * 5.5 * 2 * Math.PI;
      const radius = treeRadius(height) * 1.04;
      const colorScale = uniform(0.8, 1.1);
      cloud.add(radius * Math.cos(angle), BASE_Y + height * TREE_H + uniform(-0.02, 0.02), radius * Math.sin(angle),
        RED.map((value) => value * colorScale), 3.4 + (height - 0.07) * 2.2);
    }

    // Colored baubles.
    for (let i = 0; i < 20; i++) {
      const height = uniform(0.08, 0.85);
      const angle = uniform(0, 2 * Math.PI);
      const radius = treeRadius(height) * 0.97;
      addSphere(cloud, radius * Math.cos(angle), BASE_Y + height * TREE_H - 0.03, radius * Math.sin(angle),
        0.1, 260, BAUBLES[i % BAUBLES.length], 4.6 + i * 0.12);
    }

    // Five-point star, sampled from its filled silhouette.
    const starPoints = [];
    const starY = BASE_Y + TREE_H + 0.13;
    while (starPoints.length < 800) {
      const x = uniform(-1, 1);
      const y = uniform(-1, 1);
      const angle = Math.atan2(y, x);
      const radius = Math.hypot(x, y);
      const starPeriod = 2 * Math.PI / 5;
      const wrappedAngle = ((angle - Math.PI / 2 + Math.PI / 5) % starPeriod + starPeriod) % starPeriod;
      const edgeAngle = Math.abs(wrappedAngle - Math.PI / 5);
      if (radius <= 1.0 + (0.42 - 1.0) * edgeAngle / (Math.PI / 5)) {
        starPoints.push([x * 0.19, starY + y * 0.19, uniform(-0.04, 0.04)]);
      }
    }
    for (const point of starPoints) cloud.add(point[0], point[1], point[2], [255, 215, 80], 4.2);

    // Gift boxes, with points distributed across each face and ribbon strips.
    for (const [degrees, distance, size, yawDegrees, boxColor, ribbonColor, delay] of GIFTS) {
      const angle = degrees * Math.PI / 180;
      const yaw = yawDegrees * Math.PI / 180;
      const [sx, sy, sz] = size;
      const baseX = distance * Math.cos(angle);
      const baseY = BASE_Y + sy / 2;
      const baseZ = distance * Math.sin(angle);
      const faceAreas = [sy * sz, sy * sz, sx * sz, sx * sz, sx * sy, sx * sy];
      const totalArea = faceAreas.reduce((sum, value) => sum + value, 0);
      const edgeCumulative = [];
      faceAreas.reduce((sum, value, index) => (edgeCumulative[index] = sum + value / totalArea), 0);
      const ribbonWidth = 0.06 * (sx + sz);

      for (let i = 0; i < 3200; i++) {
        const pick = random();
        let face = edgeCumulative.findIndex((limit) => pick < limit);
        if (face < 0) face = 5;
        const point = [uniform(-0.5, 0.5) * sx, uniform(-0.5, 0.5) * sy, uniform(-0.5, 0.5) * sz];
        const axis = Math.floor(face / 2);
        const sign = face % 2 ? 1 : -1;
        point[axis] = sign * size[axis] / 2;
        const onRibbon = ((Math.abs(point[0]) < ribbonWidth) && axis !== 0) ||
          ((Math.abs(point[2]) < ribbonWidth) && axis !== 2);
        const jitter = uniform(0.85, 1.1);
        const rawColor = onRibbon ? ribbonColor : boxColor;
        const color = rawColor.map((value) => value * jitter);
        const spun = rotateY(point[0], point[1], point[2], yaw);
        const appearAt = 5.4 + delay + (point[1] / sy + 0.5) * 0.4 + (onRibbon ? 0.35 : 0);
        cloud.add(spun[0] + baseX, spun[1] + baseY, spun[2] + baseZ, color, appearAt);
      }

      for (const sign of [-1, 1]) {
        const bow = [];
        for (let i = 0; i < 40; i++) {
          let x = normal();
          let y = normal();
          let z = normal();
          const length = Math.sqrt(x * x + y * y + z * z) || 1;
          const scale = 0.055 / length;
          bow.push(rotateY(sign * 0.07 + x * scale, sy / 2 + 0.03 + y * scale, z * scale, yaw));
        }
        for (const point of bow) cloud.add(point[0] + baseX, point[1] + baseY, point[2] + baseZ, ribbonColor, 6.6 + delay);
      }
    }

    return cloud.finish();
  }

  function project(x, y, z, angle) {
    const cYaw = Math.cos(angle);
    const sYaw = Math.sin(angle);
    const rx = x * cYaw + z * sYaw;
    const rz = -x * sYaw + z * cYaw;
    const cTilt = Math.cos(TILT);
    const sTilt = Math.sin(TILT);
    const ry = y * cTilt - rz * sTilt;
    const depth = y * sTilt + rz * cTilt;
    const scale = FOCAL / (CAM_DIST - depth);
    return [W / 2 + rx * scale, H / 2 - ry * scale, depth];
  }

  const canvas = document.getElementById('tree');
  const context = canvas.getContext('2d', { alpha: false });
  const frameImage = context.createImageData(W, H);
  const imagePixels = frameImage.data;
  const cellCount = COLS * ROWS;
  const cellDepth = new Float32Array(cellCount);
  const cellGlyph = new Int8Array(cellCount);
  const cellRed = new Uint8Array(cellCount);
  const cellGreen = new Uint8Array(cellCount);
  const cellBlue = new Uint8Array(cellCount);
  const scene = buildScene();
  const sparklePalette = [[255, 235, 150], [150, 220, 255], [255, 125, 155], [185, 255, 195]];
  const sparkles = Array.from({ length: 28 }, (_, i) => {
    const height = 0.12 + (i / 27) * 0.78;
    const around = i * 2.399963229728653;
    const radius = treeRadius(height) * 1.035;
    return {
      x: radius * Math.cos(around),
      y: BASE_Y + height * TREE_H,
      z: radius * Math.sin(around),
      phase: (i * 1.73) % (2 * Math.PI),
      color: sparklePalette[i % sparklePalette.length]
    };
  });

  const snowX = new Float32Array(NSNOW);
  const snowY = new Float32Array(NSNOW);
  const snowZ = new Float32Array(NSNOW);
  const snowFall = new Float32Array(NSNOW);
  const snowPhase = new Float32Array(NSNOW);
  for (let i = 0; i < NSNOW; i++) {
    snowX[i] = uniform(-3, 3);
    snowY[i] = uniform(BASE_Y, 2.4);
    snowZ[i] = uniform(-3, 3);
    snowFall[i] = uniform(0.25, 0.7);
    snowPhase[i] = uniform(0, 6.28);
  }

  const state = { time: 0, angle: 0, paused: false, running: true, last: performance.now() };

  function render(time, angle) {
    cellDepth.fill(-Infinity);
    cellGlyph.fill(-1);
    cellRed.fill(0);
    cellGreen.fill(0);
    cellBlue.fill(0);
    const cYaw = Math.cos(angle);
    const sYaw = Math.sin(angle);
    const cTilt = Math.cos(TILT);
    const sTilt = Math.sin(TILT);

    for (let i = 0; i < scene.count; i++) {
      if (scene.t0[i] > time) continue;
      const p = i * 3;
      const x = scene.pos[p];
      const y = scene.pos[p + 1];
      const z = scene.pos[p + 2];
      const rx = x * cYaw + z * sYaw;
      const rz = -x * sYaw + z * cYaw;
      const ry = y * cTilt - rz * sTilt;
      const depth = y * sTilt + rz * cTilt;
      const scale = FOCAL / (CAM_DIST - depth);
      const screenX = W / 2 + rx * scale;
      const screenY = H / 2 - ry * scale;
      const cellX = Math.floor(screenX / CW);
      const cellY = Math.floor(screenY / CH);
      if (cellX < 0 || cellX >= COLS || cellY < 0 || cellY >= ROWS) continue;
      const cell = cellY * COLS + cellX;
      if (depth <= cellDepth[cell]) continue;

      cellDepth[cell] = depth;
      cellGlyph[cell] = i % 10;
      const shade = Math.max(0.45, Math.min(1, 0.45 + 0.55 * (depth + 2.2) / 4.4));
      cellRed[cell] = scene.col[p] * shade;
      cellGreen[cell] = scene.col[p + 1] * shade;
      cellBlue[cell] = scene.col[p + 2] * shade;
    }

    // Expand each selected 5 x 7 text cell into the original pixel-size image.
    for (let cell = 0; cell < cellCount; cell++) {
      const cellX = cell % COLS;
      const cellY = Math.floor(cell / COLS);
      const glyphIndex = cellGlyph[cell];
      const glyph = glyphIndex < 0 ? null : GLYPH_BITS[glyphIndex];
      const red = cellRed[cell];
      const green = cellGreen[cell];
      const blue = cellBlue[cell];
      for (let gy = 0; gy < CH; gy++) {
        let pixel = ((cellY * CH + gy) * W + cellX * CW) * 4;
        for (let gx = 0; gx < CW; gx++, pixel += 4) {
          const bright = glyph !== null && glyph[gy][gx];
          const multiplier = bright ? 1 : 97 / 256;
          imagePixels[pixel] = bright ? red : Math.floor(red * multiplier);
          imagePixels[pixel + 1] = bright ? green : Math.floor(green * multiplier);
          imagePixels[pixel + 2] = bright ? blue : Math.floor(blue * multiplier);
          imagePixels[pixel + 3] = 255;
        }
      }
    }

    // Snow is projected on top of the character cells as tiny white squares.
    for (let i = 0; i < NSNOW; i++) {
      const projected = project(snowX[i], snowY[i], snowZ[i], angle);
      const sx = Math.trunc(projected[0]);
      const sy = Math.trunc(projected[1]);
      const brightness = Math.max(0.5, Math.min(1, 0.5 + 0.5 * (projected[2] + 2.2) / 4.4));
      const value = Math.floor(255 * brightness);
      for (let dx = 0; dx <= 1; dx++) {
        for (let dy = 0; dy <= 1; dy++) {
          const px = sx + dx;
          const py = sy + dy;
          if (px < 0 || px >= W || py < 0 || py >= H) continue;
          const offset = (py * W + px) * 4;
          imagePixels[offset] = value;
          imagePixels[offset + 1] = value;
          imagePixels[offset + 2] = value;
          imagePixels[offset + 3] = 255;
        }
      }
    }
    context.putImageData(frameImage, 0, 0);
    drawSparkles(time, angle);
  }

  function drawSparkles(time, angle) {
    context.save();
    context.globalCompositeOperation = 'lighter';

    // The tree lights stay in 3D and twinkle at slightly different rhythms.
    for (const sparkle of sparkles) {
      const [x, y, depth] = project(sparkle.x, sparkle.y, sparkle.z, angle);
      const cellX = Math.floor(x / CW);
      const cellY = Math.floor(y / CH);
      if (cellX < 0 || cellX >= COLS || cellY < 0 || cellY >= ROWS) continue;
      const cell = cellY * COLS + cellX;
      // Hide lights on the far side of the tree while allowing a soft halo at the edge.
      if (depth + 0.16 < cellDepth[cell]) continue;

      const wave = (Math.sin(time * 3.1 + sparkle.phase) + 1) * 0.5;
      const strength = 0.28 + wave * 0.72;
      const [red, green, blue] = sparkle.color;
      const radius = 5 + strength * 11;
      const halo = context.createRadialGradient(x, y, 0, x, y, radius);
      halo.addColorStop(0, `rgba(${red}, ${green}, ${blue}, ${0.34 * strength})`);
      halo.addColorStop(0.22, `rgba(${red}, ${green}, ${blue}, ${0.18 * strength})`);
      halo.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);
      context.fillStyle = halo;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);

      context.fillStyle = `rgba(255, 255, 225, ${0.48 + 0.42 * strength})`;
      context.beginPath();
      context.arc(x, y, 0.8 + strength * 1.15, 0, 2 * Math.PI);
      context.fill();

      if (strength > 0.82) {
        const ray = 2.5 + strength * 3;
        context.strokeStyle = `rgba(255, 250, 220, ${0.18 + strength * 0.3})`;
        context.lineWidth = 0.8;
        context.beginPath();
        context.moveTo(x - ray, y);
        context.lineTo(x + ray, y);
        context.moveTo(x, y - ray);
        context.lineTo(x, y + ray);
        context.stroke();
      }
    }

    // A wider, warm glow and a brief four-point glint make the tree topper shine.
    const [starX, starY] = project(0, BASE_Y + TREE_H + 0.13, 0, angle);
    const starWave = (Math.sin(time * 2.4) + 1) * 0.5;
    const starRadius = 25 + starWave * 14;
    const starGlow = context.createRadialGradient(starX, starY, 0, starX, starY, starRadius);
    starGlow.addColorStop(0, `rgba(255, 220, 105, ${0.38 + starWave * 0.16})`);
    starGlow.addColorStop(0.28, `rgba(255, 190, 65, ${0.17 + starWave * 0.1})`);
    starGlow.addColorStop(1, 'rgba(255, 175, 45, 0)');
    context.fillStyle = starGlow;
    context.fillRect(starX - starRadius, starY - starRadius, starRadius * 2, starRadius * 2);
    context.strokeStyle = `rgba(255, 250, 210, ${0.3 + starWave * 0.35})`;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(starX - 7, starY);
    context.lineTo(starX + 7, starY);
    context.moveTo(starX, starY - 9);
    context.lineTo(starX, starY + 9);
    context.stroke();
    context.restore();
  }

  function animate(now) {
    if (!state.running) return;
    const elapsedMs = now - state.last;
    if (elapsedMs >= FRAME_MS) {
      state.last = now;
      const dt = state.paused ? 0 : elapsedMs / 1000;
      state.time += dt;
      state.angle += dt * 0.5;

      for (let i = 0; i < NSNOW; i++) {
        snowY[i] -= snowFall[i] * dt;
        snowX[i] += Math.sin(state.time * 1.3 + snowPhase[i]) * 0.15 * dt;
        if (snowY[i] < BASE_Y) {
          snowY[i] = 2.4;
          snowX[i] = uniform(-3, 3);
        }
      }
      render(state.time, state.angle);
    }
    requestAnimationFrame(animate);
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      state.paused = !state.paused;
    } else if (event.key.toLowerCase() === 'r') {
      state.time = 0;
    } else if (event.key === 'Escape') {
      state.running = false;
    }
  });

  requestAnimationFrame(animate);
})();
