/* ==========================================================================
   Dino Neon Odyssey - HTML5 Canvas Visual Renderer
   Handles high-DPI scaling, perspective grids, particles, and custom theme rendering.
   ========================================================================== */

const GameCanvas = (() => {
  let canvas = null;
  let ctx = null;

  // Virtual game space dimensions (logical resolution)
  const VIRTUAL_WIDTH = 1000;
  const VIRTUAL_HEIGHT = 400;
  let scaleX = 1;
  let scaleY = 1;

  // Visual options
  let particlesEnabled = true;
  let scanlinesEnabled = true;
  let screenShakeEnabled = true;
  let activeTheme = 'synthwave';

  // Screen shake variables
  let shakeTime = 0;
  let shakeDuration = 0;
  let shakeMagnitude = 0;

  // Particle list
  let particles = [];

  // Theme palettes definitions
  const themes = {
    synthwave: {
      skyGradStart: '#0d0115',
      skyGradEnd: '#05000a',
      sunColorStart: '#ff007f',
      sunColorEnd: '#fcee0a',
      sunGlow: 'rgba(255, 0, 127, 0.6)',
      mountains: [
        { color: 'rgba(26, 7, 39, 0.8)', stroke: '#ff007f', speed: 0.1, height: 120 },
        { color: 'rgba(13, 3, 20, 0.9)', stroke: '#00f0ff', speed: 0.2, height: 80 }
      ],
      gridColor: '#ff007f',
      gridGlow: 'rgba(255, 0, 127, 0.4)',
      dinoColor: '#00f0ff',
      dinoGlow: 'rgba(0, 240, 255, 0.8)',
      obstacleColor: '#ff007f',
      obstacleGlow: 'rgba(255, 0, 127, 0.8)'
    },
    cyberpunk: {
      skyGradStart: '#05050a',
      skyGradEnd: '#0a0a0f',
      sunColorStart: '#00f0ff',
      sunColorEnd: '#0055ff',
      sunGlow: 'rgba(0, 240, 255, 0.5)',
      mountains: [
        { color: 'rgba(10, 10, 20, 0.85)', stroke: '#fcee0a', speed: 0.15, height: 140 },
        { color: 'rgba(15, 15, 30, 0.95)', stroke: '#00f0ff', speed: 0.3, height: 90 }
      ],
      gridColor: '#fcee0a',
      gridGlow: 'rgba(252, 238, 10, 0.3)',
      dinoColor: '#00f0ff',
      dinoGlow: 'rgba(0, 240, 255, 0.8)',
      obstacleColor: '#fcee0a',
      obstacleGlow: 'rgba(252, 238, 10, 0.6)'
    },
    matrix: {
      skyGradStart: '#000000',
      skyGradEnd: '#000501',
      sunColorStart: '#00ff41',
      sunColorEnd: '#002200',
      sunGlow: 'rgba(0, 255, 65, 0.5)',
      mountains: [
        { color: 'rgba(0, 5, 1, 0.9)', stroke: '#008f11', speed: 0.05, height: 110 },
        { color: 'rgba(0, 10, 2, 0.95)', stroke: '#00ff41', speed: 0.15, height: 75 }
      ],
      gridColor: '#00ff41',
      gridGlow: 'rgba(0, 255, 65, 0.3)',
      dinoColor: '#00ff41',
      dinoGlow: 'rgba(0, 255, 65, 0.8)',
      obstacleColor: '#00aa22',
      obstacleGlow: 'rgba(0, 170, 34, 0.5)'
    }
  };

  // Background stars/rain state
  let stars = [];
  const MAX_STARS = 60;

  function init(canvasId) {
    canvas = document.getElementById(canvasId);
    ctx = canvas.getContext('2d');
    
    // Set up stars
    stars = [];
    for (let i = 0; i < MAX_STARS; i++) {
      stars.push({
        x: Math.random() * VIRTUAL_WIDTH,
        y: Math.random() * (VIRTUAL_HEIGHT - 150), // stars only in sky
        size: Math.random() * 2 + 0.5,
        speed: Math.random() * 0.05 + 0.01,
        brightness: Math.random(),
        fadeSpeed: (Math.random() * 0.02 + 0.005) * (Math.random() > 0.5 ? 1 : -1)
      });
    }

    resize();
    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!canvas) return;

    // Get display size of canvas
    const rect = canvas.getBoundingClientRect();
    
    // Scale for high DPI screens (retina displays)
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;

    // Set scale mapping virtual units to device pixels
    scaleX = canvas.width / VIRTUAL_WIDTH;
    scaleY = canvas.height / VIRTUAL_HEIGHT;

    // Set context scale to handle normal coordinates
    ctx.resetTransform();
    ctx.scale(scaleX, scaleY);
  }

  function setTheme(themeName) {
    if (themes[themeName]) {
      activeTheme = themeName;
      // Change body class for CSS style changes
      document.body.className = '';
      document.body.classList.add(`theme-${themeName}`);
    }
  }

  function setParticlesEnabled(enabled) {
    particlesEnabled = enabled;
  }

  function setScanlinesEnabled(enabled) {
    scanlinesEnabled = enabled;
    const scanlineEl = document.getElementById('crt-scanlines');
    if (scanlineEl) {
      if (enabled) scanlineEl.classList.remove('disabled');
      else scanlineEl.classList.add('disabled');
    }
  }

  function setScreenShakeEnabled(enabled) {
    screenShakeEnabled = enabled;
  }

  function triggerScreenShake(durationMs = 200, magnitude = 6) {
    if (!screenShakeEnabled) return;
    shakeDuration = durationMs / 1000; // convert to seconds
    shakeTime = shakeDuration;
    shakeMagnitude = magnitude;
  }

  // --- Particles System ---

  function addParticle(x, y, vx, vy, color, size, life, type = 'square') {
    if (!particlesEnabled) return;
    particles.push({ x, y, vx, vy, color, size, originalSize: size, maxLife: life, life, type });
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      
      // Matrix rain particles fall down, regular dust floats backward
      if (p.type === 'rain') {
        p.vy += 20 * dt; // gravity for rain drops
      } else if (p.type === 'debris') {
        p.vy += 800 * dt; // strong gravity for explosion debris
      }
    }
  }

  function clearParticles() {
    particles = [];
  }

  // --- Render Helpers ---

  function drawSky(theme) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, VIRTUAL_HEIGHT);
    skyGrad.addColorStop(0, theme.skyGradStart);
    skyGrad.addColorStop(1, theme.skyGradEnd);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
  }

  function drawStars(theme, dt) {
    ctx.save();
    
    // Matrix theme has green falling rain instead of stars
    if (activeTheme === 'matrix') {
      ctx.fillStyle = '#00ff41';
      stars.forEach(s => {
        // Move star down as rain
        s.y += s.speed * 400 * dt;
        if (s.y > VIRTUAL_HEIGHT - 120) {
          s.y = 0;
          s.x = Math.random() * VIRTUAL_WIDTH;
        }
        
        ctx.shadowBlur = 4;
        ctx.shadowColor = '#00ff41';
        ctx.globalAlpha = s.brightness;
        ctx.fillRect(s.x, s.y, 1.5, s.size * 5); // tall stretch rain drops
      });
    } else {
      // Normal stars twinkling
      stars.forEach(s => {
        // slow drift left
        s.x -= s.speed * 10 * dt;
        if (s.x < 0) s.x = VIRTUAL_WIDTH;

        // Twinkle
        s.brightness += s.fadeSpeed * dt * 20;
        if (s.brightness > 1 || s.brightness < 0.2) {
          s.fadeSpeed = -s.fadeSpeed;
        }

        ctx.fillStyle = '#ffffff';
        ctx.shadowBlur = 6;
        ctx.shadowColor = '#ffffff';
        ctx.globalAlpha = Math.max(0.1, Math.min(1, s.brightness));
        ctx.fillRect(s.x, s.y, s.size, s.size);
      });
    }
    ctx.restore();
  }

  function drawSunOrMoon(theme, time) {
    ctx.save();
    const radius = 55;
    const cx = VIRTUAL_WIDTH * 0.75;
    const cy = 110;

    // Glowing blur
    ctx.shadowBlur = 30;
    ctx.shadowColor = theme.sunGlow;

    if (activeTheme === 'synthwave') {
      // Classic Synthwave Sun (gradient, horizontal bars cut out)
      const sunGrad = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
      sunGrad.addColorStop(0, theme.sunColorStart);
      sunGrad.addColorStop(1, theme.sunColorEnd);
      ctx.fillStyle = sunGrad;

      // Draw sun shape but clip it dynamically
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Horizontal cuts (stripes get wider at the bottom)
      ctx.shadowBlur = 0; // Disable shadow for clips
      ctx.fillStyle = theme.skyGradEnd;
      
      const numLines = 6;
      for (let i = 0; i < numLines; i++) {
        // Calculate Y position of the cut lines near the bottom half
        const startY = cy + 10 + i * 8;
        const lineThickness = 2 + i * 1.5;
        if (startY + lineThickness < cy + radius) {
          ctx.fillRect(cx - radius - 10, startY, radius * 2 + 20, lineThickness);
        }
      }
    } else if (activeTheme === 'cyberpunk') {
      // Cyberpunk glowing ring / moon
      ctx.strokeStyle = theme.sunColorStart;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Outer rings
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 10, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Matrix code circular node
      ctx.strokeStyle = '#00ff41';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
      
      // Draw grid text coordinates in the center of the ring
      ctx.fillStyle = '#00ff41';
      ctx.font = '9px Orbitron';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = 0.6;
      ctx.fillText('[SYSTEM_OK]', cx, cy - 8);
      ctx.fillText('LOC_GRID: ' + Math.floor(time * 10) % 9999, cx, cy + 8);
    }
    
    ctx.restore();
  }

  function drawMountains(theme, scrollOffset) {
    ctx.save();

    theme.mountains.forEach(m => {
      ctx.fillStyle = m.color;
      ctx.strokeStyle = m.stroke;
      ctx.lineWidth = 1.5;
      ctx.shadowBlur = 10;
      ctx.shadowColor = m.stroke;

      ctx.beginPath();
      // Start at left boundary of canvas
      ctx.moveTo(0, VIRTUAL_HEIGHT - 120);

      // Procedural mountain path based on mountain properties
      const step = 80;
      const numPeaks = Math.ceil(VIRTUAL_WIDTH / step) + 2;
      const layerOffset = (scrollOffset * m.speed) % step;

      for (let i = -1; i < numPeaks; i++) {
        const x = i * step - layerOffset;
        
        // Generate pseudo-random peak heights using a deterministic sine wave
        // to keep mountain shapes stable
        const seed = i + m.height;
        const peakHeight = m.height + Math.sin(seed * 0.8) * 35 + Math.cos(seed * 2.3) * 15;
        
        const y = VIRTUAL_HEIGHT - 120 - peakHeight;
        ctx.lineTo(x, y);
      }

      ctx.lineTo(VIRTUAL_WIDTH, VIRTUAL_HEIGHT - 120);
      ctx.lineTo(0, VIRTUAL_HEIGHT - 120);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    ctx.restore();
  }

  // Draw 3D scrolling ground grid
  function drawGroundGrid(theme, scrollX, groundY) {
    ctx.save();

    // 1. Draw flat ground baseline with thick glow
    ctx.strokeStyle = theme.gridColor;
    ctx.lineWidth = 3;
    ctx.shadowBlur = 15;
    ctx.shadowColor = theme.gridColor;
    
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(VIRTUAL_WIDTH, groundY);
    ctx.stroke();

    // 2. Draw ground fills
    ctx.shadowBlur = 0; // Turn off glow for performance
    const groundGrad = ctx.createLinearGradient(0, groundY, 0, VIRTUAL_HEIGHT);
    if (activeTheme === 'matrix') {
      groundGrad.addColorStop(0, '#000801');
      groundGrad.addColorStop(1, '#000000');
    } else if (activeTheme === 'cyberpunk') {
      groundGrad.addColorStop(0, 'rgba(20, 20, 30, 0.9)');
      groundGrad.addColorStop(1, '#050508');
    } else {
      // synthwave
      groundGrad.addColorStop(0, 'rgba(26, 7, 39, 0.9)');
      groundGrad.addColorStop(1, '#05000a');
    }
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, groundY, VIRTUAL_WIDTH, VIRTUAL_HEIGHT - groundY);

    // 3. Draw Perspective Longitudinal Lines (Lines from horizon radiating out)
    ctx.strokeStyle = theme.gridColor;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.5;
    
    const numLongLines = 24;
    const horizonCenter = VIRTUAL_WIDTH / 2;

    for (let i = 0; i <= numLongLines; i++) {
      // Line ranges from left to right at the bottom edge
      const bottomX = (i / numLongLines) * (VIRTUAL_WIDTH * 2) - (VIRTUAL_WIDTH * 0.5);
      // Perspective maps it from bottomX to a narrower spacing near horizonCenter
      const topX = horizonCenter + (bottomX - horizonCenter) * 0.15;
      
      ctx.beginPath();
      ctx.moveTo(topX, groundY);
      ctx.lineTo(bottomX, VIRTUAL_HEIGHT);
      ctx.stroke();
    }

    // 4. Draw Horizontal Grid Lines scrolling forward (downwards)
    // We scroll a fractional offset, and use exponential spacing: y = groundY + k * scale^n
    const gridSpeedScale = 1.6; // Speed multiplier for grid lines
    const lineSpacingBase = 1.25; // Exponential base
    const relativeOffset = (scrollX * gridSpeedScale) % 35; // standard scrolling offset

    const gridLines = [];
    let currY = 0;
    let index = 0;

    // Generate horizontal lines positions based on exponential spacing
    while (currY < (VIRTUAL_HEIGHT - groundY)) {
      // Offset simulates the forward movement of line grids
      const value = Math.pow(lineSpacingBase, index) * 8 - (relativeOffset * (index / 10));
      currY = groundY + value;
      if (currY >= groundY && currY <= VIRTUAL_HEIGHT) {
        gridLines.push(currY);
      }
      index++;
      if (index > 40) break; // Infinite loop fail-safe
    }

    gridLines.forEach((y, idx) => {
      // Fade out lines closer to the horizon
      const opacity = Math.min(0.8, (y - groundY) / (VIRTUAL_HEIGHT - groundY));
      ctx.strokeStyle = theme.gridColor;
      ctx.globalAlpha = opacity * 0.5;
      ctx.lineWidth = 1 + opacity * 1.5; // thicker lines closer to user
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIRTUAL_WIDTH, y);
      ctx.stroke();
    });

    ctx.restore();
  }

  // --- Object Rendering: Dino Player ---

  function drawDino(x, y, width, height, isDucking, animationFrame, activePowerups, theme) {
    ctx.save();

    // 1. Neon Dino Glow
    ctx.shadowBlur = 18;
    ctx.shadowColor = theme.dinoColor;
    ctx.strokeStyle = theme.dinoColor;
    ctx.fillStyle = theme.dinoColor;
    ctx.lineWidth = 2.5;

    // Determine Dino's coordinates path
    // Let's draw a nice vector styled Cybernetic Rex!
    ctx.beginPath();
    
    if (isDucking) {
      // Lower profile ducking path
      // Ground coordinates: y is Dino top. height is current height (smaller).
      const headX = x + width;
      const headY = y + height * 0.3;
      
      // Ducking wireframe outline
      ctx.moveTo(x, y + height); // Tail base
      ctx.lineTo(x + width * 0.1, y + height * 0.45); // tail
      ctx.lineTo(x + width * 0.35, y + height * 0.35); // body back
      ctx.lineTo(headX, y + height * 0.35); // top of head/snout
      ctx.lineTo(headX, y + height * 0.8); // snout bottom
      ctx.lineTo(x + width * 0.7, y + height * 0.85); // neck/chest
      ctx.lineTo(x + width * 0.5, y + height); // belly
    } else {
      // Standard running/jumping path
      // Drawing Dino coordinates
      ctx.moveTo(x + width * 0.05, y + height * 0.5); // Tail tip
      ctx.lineTo(x + width * 0.25, y + height * 0.35); // Tail top
      ctx.lineTo(x + width * 0.35, y + height * 0.2); // Spine
      ctx.lineTo(x + width * 0.6, y + height * 0.05); // Head back
      ctx.lineTo(x + width * 0.95, y + height * 0.05); // Snout top
      ctx.lineTo(x + width * 0.95, y + height * 0.25); // Snout front
      ctx.lineTo(x + width * 0.65, y + height * 0.3); // Jaw
      ctx.lineTo(x + width * 0.65, y + height * 0.45); // Neck / Chest
      ctx.lineTo(x + width * 0.8, y + height * 0.5); // Arm
      ctx.lineTo(x + width * 0.6, y + height * 0.55); // Body bottom
      ctx.lineTo(x + width * 0.45, y + height * 0.8); // Hip
      ctx.lineTo(x + width * 0.2, y + height * 0.85); // Lower body
      ctx.lineTo(x + width * 0.05, y + height * 0.5); // Tail close
    }
    
    ctx.closePath();
    
    // Fill slightly transparent, then stroke outlines
    ctx.globalAlpha = 0.15;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();

    // 2. Draw Eye (Glow point)
    ctx.save();
    ctx.fillStyle = activeTheme === 'matrix' ? '#00ff41' : '#ff3366';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    if (isDucking) {
      ctx.arc(x + width * 0.85, y + height * 0.5, 3, 0, Math.PI * 2);
    } else {
      ctx.arc(x + width * 0.75, y + height * 0.15, 3.5, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();

    // 3. Draw Legs (Moving in running cycles)
    ctx.beginPath();
    ctx.strokeStyle = theme.dinoColor;
    ctx.lineWidth = 2.5;

    const legLength = height * 0.25;
    const legY = y + height - legLength;

    if (y < (VIRTUAL_HEIGHT - 120 - height - 2)) {
      // In-Air: Leg positions tucked slightly
      ctx.moveTo(x + width * 0.4, legY);
      ctx.lineTo(x + width * 0.35, legY + legLength);
      
      ctx.moveTo(x + width * 0.55, legY);
      ctx.lineTo(x + width * 0.6, legY + legLength);
    } else {
      // On ground: Alternate legs back and forth based on animation frame
      const frameSpeed = isDucking ? 20 : 15; // legs flutter faster when ducking
      const legPhase = Math.sin(animationFrame * frameSpeed);
      
      // Leg 1
      const leg1Offset = legPhase * 10;
      ctx.moveTo(x + width * 0.4, legY);
      ctx.lineTo(x + width * 0.4 + leg1Offset, legY + legLength);
      
      // Leg 2
      const leg2Offset = -legPhase * 10;
      ctx.moveTo(x + width * 0.55, legY);
      ctx.lineTo(x + width * 0.55 + leg2Offset, legY + legLength);
    }
    ctx.stroke();

    // 4. Power-Up Visual Overlays (Shield bubble, double jump trails)
    if (activePowerups.shield) {
      // Draw shield aura bubble
      ctx.save();
      ctx.strokeStyle = '#00f0ff';
      ctx.fillStyle = 'rgba(0, 240, 255, 0.08)';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 15;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const cx = x + width / 2;
      const cy = y + height / 2;
      const r = Math.max(width, height) * 0.65;
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (activePowerups.slowmo) {
      // Draw trails
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = '#ffff33';
      ctx.shadowColor = '#ffff33';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      // Draw slightly offset ghost trails backwards
      ctx.moveTo(x - 15, y);
      // simplify trail draw
      ctx.arc(x - 15 + width / 2, y + height / 2, Math.max(width, height) * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  // --- Object Rendering: Obstacles ---

  function drawObstacle(obs, theme) {
    ctx.save();
    
    // Set custom glow based on obstacle properties
    ctx.lineWidth = 2.5;
    ctx.shadowBlur = 16;
    
    if (activeTheme === 'matrix') {
      ctx.strokeStyle = '#00ff41';
      ctx.shadowColor = '#00ff41';
    } else {
      ctx.strokeStyle = theme.obstacleColor;
      ctx.shadowColor = theme.obstacleColor;
    }

    const { x, y, width, height, type } = obs;

    if (type === 'cactus_small' || type === 'cactus_large') {
      // Vector cactus outlines
      ctx.beginPath();
      ctx.moveTo(x + width / 2, y + height); // bottom
      ctx.lineTo(x + width / 2, y); // main trunk vertical

      // Draw branching arms
      // Left arm
      ctx.moveTo(x + width / 2, y + height * 0.5);
      ctx.lineTo(x + width * 0.15, y + height * 0.5);
      ctx.lineTo(x + width * 0.15, y + height * 0.25);
      
      // Right arm
      ctx.moveTo(x + width / 2, y + height * 0.4);
      ctx.lineTo(x + width * 0.85, y + height * 0.4);
      ctx.lineTo(x + width * 0.85, y + height * 0.15);

      ctx.stroke();
      
      // Small decoration lines
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + width / 2 - 3, y + height * 0.8);
      ctx.lineTo(x + width / 2 + 3, y + height * 0.8);
      ctx.moveTo(x + width / 2 - 3, y + height * 0.6);
      ctx.lineTo(x + width / 2 + 3, y + height * 0.6);
      ctx.stroke();

    } else if (type === 'cactus_cluster') {
      // Render multiple cacti clumped together
      ctx.beginPath();
      // Cactus 1
      ctx.moveTo(x + width * 0.25, y + height);
      ctx.lineTo(x + width * 0.25, y + height * 0.2);
      ctx.moveTo(x + width * 0.25, y + height * 0.6);
      ctx.lineTo(x + width * 0.05, y + height * 0.6);
      ctx.lineTo(x + width * 0.05, y + height * 0.4);

      // Cactus 2 (center tallest)
      ctx.moveTo(x + width * 0.6, y + height);
      ctx.lineTo(x + width * 0.6, y);
      ctx.moveTo(x + width * 0.6, y + height * 0.5);
      ctx.lineTo(x + width * 0.85, y + height * 0.5);
      ctx.lineTo(x + width * 0.85, y + height * 0.35);

      ctx.stroke();

    } else if (type === 'pterodactyl') {
      // Cyber bird flapping wings
      const wingState = obs.wingState || 0;
      
      ctx.beginPath();
      // Body line (horizontal)
      ctx.moveTo(x + width * 0.1, y + height * 0.5);
      ctx.lineTo(x + width * 0.9, y + height * 0.5); // body/beak
      
      // Beak tilt
      ctx.lineTo(x + width * 0.75, y + height * 0.7);

      // Tail
      ctx.moveTo(x + width * 0.1, y + height * 0.5);
      ctx.lineTo(x, y + height * 0.3);

      // Flapping wings
      if (wingState === 0) {
        // Wings UP
        ctx.moveTo(x + width * 0.5, y + height * 0.5);
        ctx.lineTo(x + width * 0.3, y + height * 0.05); // wing top
        ctx.lineTo(x + width * 0.2, y + height * 0.2);
      } else {
        // Wings DOWN
        ctx.moveTo(x + width * 0.5, y + height * 0.5);
        ctx.lineTo(x + width * 0.3, y + height * 0.95); // wing bottom
        ctx.lineTo(x + width * 0.2, y + height * 0.8);
      }

      ctx.stroke();

      // Eye
      ctx.save();
      ctx.fillStyle = '#ff3366';
      ctx.shadowColor = '#ff3366';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(x + width * 0.7, y + height * 0.42, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  // --- Object Rendering: Power-ups ---

  function drawPowerUp(pu) {
    ctx.save();

    const { x, y, width, height, type } = pu;
    const cx = x + width / 2;
    const cy = y + height / 2;
    const radius = width / 2;

    // Pulse size animation
    const pulseOffset = Math.sin(Date.now() / 150) * 2;
    const drawRadius = radius + pulseOffset;

    // Glowing style based on power-up type
    let color = '#ffffff';
    if (type === 'shield') color = '#00f0ff';
    if (type === 'doublejump') color = '#ff007f';
    if (type === 'slowmo') color = '#ffff33';

    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 15;
    ctx.lineWidth = 2.5;

    // Outer Circle Ring
    ctx.beginPath();
    ctx.arc(cx, cy, drawRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner icon symbol
    ctx.lineWidth = 2;
    ctx.beginPath();

    if (type === 'shield') {
      // Shield polygon
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx + 6, cy - 4);
      ctx.lineTo(cx + 6, cy + 2);
      ctx.lineTo(cx, cy + 8);
      ctx.lineTo(cx - 6, cy + 2);
      ctx.lineTo(cx - 6, cy - 4);
      ctx.closePath();
      ctx.stroke();
    } else if (type === 'doublejump') {
      // Two upward chevron arrows
      ctx.moveTo(cx - 6, cy + 4);
      ctx.lineTo(cx, cy - 2);
      ctx.lineTo(cx + 6, cy + 4);

      ctx.moveTo(cx - 6, cy - 1);
      ctx.lineTo(cx, cy - 7);
      ctx.lineTo(cx + 6, cy - 1);
      ctx.stroke();
    } else if (type === 'slowmo') {
      // Small clock hands
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + 4, cy + 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  // --- Render Particles ---

  function drawParticles() {
    ctx.save();
    ctx.shadowBlur = 8;

    particles.forEach(p => {
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;

      if (p.type === 'circle') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'rain') {
        ctx.fillRect(p.x, p.y, 1, p.size * 4); // tall rain drop
      } else {
        // default square
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    });

    ctx.restore();
  }

  // --- Main Drawing Pipeline ---

  function render(gameState, dt) {
    if (!ctx) return;

    // Handle screen shake viewport adjustments
    ctx.save();
    if (shakeTime > 0) {
      shakeTime -= dt;
      const dx = (Math.random() * 2 - 1) * shakeMagnitude;
      const dy = (Math.random() * 2 - 1) * shakeMagnitude;
      ctx.translate(dx, dy);
    }

    const theme = themes[activeTheme];

    // Clear and draw sky
    drawSky(theme);

    // Draw background layers
    drawStars(theme, dt);
    drawSunOrMoon(theme, gameState.gameTime);
    drawMountains(theme, gameState.scrollX);

    // Draw ground grid lines
    drawGroundGrid(theme, gameState.scrollX, gameState.groundY);

    // Draw particles
    drawParticles();

    // Draw obstacles
    gameState.obstacles.forEach(obs => {
      drawObstacle(obs, theme);
    });

    // Draw power-ups
    gameState.powerups.forEach(pu => {
      drawPowerUp(pu);
    });

    // Draw player Dino
    if (!gameState.isDinoDead || Math.floor(gameState.gameTime * 15) % 2 === 0) {
      // Flash Dino slightly if dead (rebooting visual)
      drawDino(
        gameState.dino.x,
        gameState.dino.y,
        gameState.dino.width,
        gameState.dino.height,
        gameState.dino.isDucking,
        gameState.gameTime,
        gameState.activePowerups,
        theme
      );
    }

    ctx.restore(); // restore viewport translation from screen shake
  }

  function getActiveTheme() {
    return activeTheme;
  }

  return {
    init,
    resize,
    setTheme,
    getActiveTheme,
    setParticlesEnabled,
    setScanlinesEnabled,
    setScreenShakeEnabled,
    triggerScreenShake,
    addParticle,
    updateParticles,
    clearParticles,
    render,
    VIRTUAL_WIDTH,
    VIRTUAL_HEIGHT
  };
})();
