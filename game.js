/* ==========================================================================
   Dino Neon Odyssey - Core Game Loop & Physics Coordinator
   Ties inputs, physics, obstacle spawning, collision math, and UI overlays.
   ========================================================================== */

const GameEngine = (() => {
  // Game States
  const STATES = {
    START: 'START',
    PLAYING: 'PLAYING',
    GAMEOVER: 'GAMEOVER',
    PAUSED: 'PAUSED'
  };
  let currentState = STATES.START;

  // Physics constants (in logical units)
  const GROUND_Y = 280;
  const GRAVITY = 1500; // units/sec^2
  const JUMP_FORCE = -550;
  const DOUBLE_JUMP_FORCE = -450;
  const FAST_FALL_FORCE = 1800; // extra gravity when pressing down in air

  // Velocities & Speeds
  const INITIAL_SPEED = 280; // px/sec
  const ACCELERATION = 8; // speed increase per second
  const MAX_SPEED = 800;

  // Timing
  let lastTime = 0;
  let gameTime = 0;
  let scrollX = 0;

  // Scoring
  let score = 0;
  let highScore = 0;
  let lastScoreMilestone = 0;

  // Entities lists
  let dino = {
    x: 80,
    y: 0, // dynamic
    vy: 0,
    width: 44,
    height: 54,
    isGrounded: false,
    isDucking: false,
    canDoubleJump: false,
    normalHeight: 54,
    duckHeight: 32,
    invincibleTime: 0
  };

  let obstacles = [];
  let powerups = [];
  let nextObstacleTime = 0;
  let nextPowerupTime = 0;

  // Power-up durations (seconds)
  const POWERUP_DURATIONS = {
    shield: 7,
    doublejump: 8,
    slowmo: 6
  };

  // Current active power-ups state
  let activePowerups = {
    shield: 0,      // time remaining
    doublejump: 0,  // time remaining
    slowmo: 0       // time remaining
  };

  // Keyboard state
  const keys = {};

  // Touch controls state
  let touchStartY = 0;
  let touchStartX = 0;

  // UI elements cached
  let hudEl, currentScoreEl, highScoreEl, activePowerupsEl;
  let menuOverlay, gameOverOverlay, leaderboardModal, settingsModal;
  let playerInitialsInput, newHighScoreBadge, highScoreForm;

  function init() {
    // 1. Initialise the canvas renderer
    GameCanvas.init('game-canvas');

    // 2. Fetch High Score
    const records = Leaderboard.getLeaderboard();
    highScore = records.length > 0 ? records[0].score : 0;

    // 3. Cache UI Elements
    hudEl = document.getElementById('hud');
    currentScoreEl = document.getElementById('current-score');
    highScoreEl = document.getElementById('high-score');
    activePowerupsEl = document.getElementById('active-powerups');

    menuOverlay = document.getElementById('menu-overlay');
    gameOverOverlay = document.getElementById('game-over-overlay');
    leaderboardModal = document.getElementById('leaderboard-modal');
    settingsModal = document.getElementById('settings-modal');
    
    playerInitialsInput = document.getElementById('player-initials');
    newHighScoreBadge = document.getElementById('new-high-score-badge');
    highScoreForm = document.getElementById('high-score-form');

    updateHighScoreUI();

    // 4. Bind DOM Listeners (UI Actions)
    bindUIEvents();

    // 5. Bind Game Controls (Keyboard / Touch)
    bindGameControls();

    // 6. Set theme preset
    const themeSelect = document.getElementById('theme-select');
    GameCanvas.setTheme(themeSelect.value);

    // 7. Request first frame
    requestAnimationFrame(gameLoop);
  }

  // --- UI Bindings ---

  function bindUIEvents() {
    // Menu buttons
    document.getElementById('start-btn').addEventListener('click', () => {
      startGame();
    });

    document.getElementById('leaderboard-btn').addEventListener('click', () => {
      showLeaderboard();
    });

    document.getElementById('settings-btn').addEventListener('click', () => {
      settingsModal.classList.remove('hidden');
    });

    // Close Modals
    document.getElementById('close-leaderboard-btn').addEventListener('click', () => {
      leaderboardModal.classList.add('hidden');
    });

    document.getElementById('close-settings-btn').addEventListener('click', () => {
      settingsModal.classList.add('hidden');
    });

    // Reset leaderboard
    document.getElementById('reset-leaderboard-btn').addEventListener('click', () => {
      if (confirm('ARE YOU SURE YOU WANT TO WIPE ALL RECORDS FROM CYBER DATABASE?')) {
        Leaderboard.resetLeaderboard();
        populateLeaderboardTable();
      }
    });

    // Game Over actions
    document.getElementById('restart-btn').addEventListener('click', () => {
      startGame();
    });

    document.getElementById('game-over-menu-btn').addEventListener('click', () => {
      goToMenu();
    });

    document.getElementById('submit-score-btn').addEventListener('click', () => {
      submitHighScore();
    });

    // Settings adjustments
    document.getElementById('bgm-toggle').addEventListener('change', (e) => {
      AudioEngine.setBGMEnabled(e.target.checked);
    });

    document.getElementById('bgm-volume').addEventListener('input', (e) => {
      AudioEngine.setBGMVolume(e.target.value);
    });

    document.getElementById('sfx-toggle').addEventListener('change', (e) => {
      AudioEngine.setSFXEnabled(e.target.checked);
    });

    document.getElementById('sfx-volume').addEventListener('input', (e) => {
      AudioEngine.setSFXVolume(e.target.value);
    });

    document.getElementById('theme-select').addEventListener('change', (e) => {
      GameCanvas.setTheme(e.target.value);
    });

    document.getElementById('particles-toggle').addEventListener('change', (e) => {
      GameCanvas.setParticlesEnabled(e.target.checked);
    });

    document.getElementById('screen-shake-toggle').addEventListener('change', (e) => {
      GameCanvas.setScreenShakeEnabled(e.target.checked);
    });

    document.getElementById('scanlines-toggle').addEventListener('change', (e) => {
      GameCanvas.setScanlinesEnabled(e.target.checked);
    });
  }

  function bindGameControls() {
    // Key listeners
    window.addEventListener('keydown', (e) => {
      keys[e.code] = true;

      // Prevent window scroll on Space/Arrows when playing
      if (currentState === STATES.PLAYING && ['Space', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) {
        e.preventDefault();
      }

      // Quick start or pause shortcuts
      if (e.code === 'Space') {
        if (currentState === STATES.START) {
          startGame();
        } else if (currentState === STATES.GAMEOVER) {
          // If inputting name, don't restart on space
          if (document.activeElement !== playerInitialsInput) {
            startGame();
          }
        } else if (currentState === STATES.PLAYING) {
          handleJumpInput();
        }
      }

      if ((e.code === 'ArrowUp' || e.code === 'KeyW') && currentState === STATES.PLAYING) {
        handleJumpInput();
      }
    });

    window.addEventListener('keyup', (e) => {
      keys[e.code] = false;
    });

    // Touch controls (Mobile support)
    const canvasEl = document.getElementById('game-canvas');
    
    canvasEl.addEventListener('touchstart', (e) => {
      if (currentState !== STATES.PLAYING) return;
      const touch = e.touches[0];
      touchStartY = touch.clientY;
      touchStartX = touch.clientX;
      
      // Default tap: Jump
      handleJumpInput();
      e.preventDefault();
    }, { passive: false });

    canvasEl.addEventListener('touchmove', (e) => {
      if (currentState !== STATES.PLAYING) return;
      const touch = e.touches[0];
      const diffY = touch.clientY - touchStartY;

      // Swipe down to duck
      if (diffY > 30) {
        keys['ArrowDown'] = true;
      }
      e.preventDefault();
    }, { passive: false });

    canvasEl.addEventListener('touchend', (e) => {
      keys['ArrowDown'] = false;
      e.preventDefault();
    }, { passive: false });
  }

  // --- Input Actions ---

  function handleJumpInput() {
    if (dino.isGrounded) {
      // Normal Jump
      dino.vy = JUMP_FORCE;
      dino.isGrounded = false;
      AudioEngine.playJump();
      // Add jump particles
      spawnJumpParticles();
    } else if (activePowerups.doublejump > 0 && dino.canDoubleJump) {
      // Double Jump
      dino.vy = DOUBLE_JUMP_FORCE;
      dino.canDoubleJump = false;
      AudioEngine.playJump();
      spawnJumpParticles();
    }
  }

  // --- Game State Switchers ---

  function startGame() {
    currentState = STATES.PLAYING;
    menuOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    hudEl.classList.remove('hidden');

    // Reset game parameters
    gameTime = 0;
    scrollX = 0;
    score = 0;
    lastScoreMilestone = 0;
    
    obstacles = [];
    powerups = [];
    nextObstacleTime = 1.5; // seconds before first obstacle
    nextPowerupTime = 8.0;  // seconds before first powerup

    // Reset Dino
    dino.y = GROUND_Y - dino.normalHeight;
    dino.vy = 0;
    dino.width = 44;
    dino.height = dino.normalHeight;
    dino.isGrounded = true;
    dino.isDucking = false;
    dino.canDoubleJump = false;
    dino.invincibleTime = 0;

    // Reset active power-ups
    activePowerups.shield = 0;
    activePowerups.doublejump = 0;
    activePowerups.slowmo = 0;

    GameCanvas.clearParticles();

    // Start background track
    AudioEngine.startBGM();
  }

  function handleGameOver() {
    currentState = STATES.GAMEOVER;
    AudioEngine.stopBGM();
    AudioEngine.playCrash();
    GameCanvas.triggerScreenShake(300, 10);

    // Spawn rich death explosion particles
    spawnCrashExplosion();

    // Show Game Over Overlay
    gameOverOverlay.classList.remove('hidden');
    document.getElementById('final-score').innerText = Math.floor(score);

    // High Score validation
    const qualifies = Leaderboard.checkHighScore(score);
    if (qualifies) {
      newHighScoreBadge.classList.remove('hidden');
      highScoreForm.classList.remove('hidden');
      playerInitialsInput.value = '';
      playerInitialsInput.focus();
    } else {
      newHighScoreBadge.classList.add('hidden');
      highScoreForm.classList.add('hidden');
    }

    if (score > highScore) {
      highScore = score;
      updateHighScoreUI();
    }
  }

  function goToMenu() {
    currentState = STATES.START;
    menuOverlay.classList.remove('hidden');
    gameOverOverlay.classList.add('hidden');
    hudEl.classList.add('hidden');
    AudioEngine.stopBGM();
    GameCanvas.clearParticles();
  }

  function showLeaderboard() {
    populateLeaderboardTable();
    leaderboardModal.classList.remove('hidden');
  }

  function populateLeaderboardTable() {
    const listEl = document.getElementById('leaderboard-list');
    const noScoresEl = document.getElementById('no-scores');
    listEl.innerHTML = '';

    const records = Leaderboard.getLeaderboard();

    if (records.length === 0) {
      noScoresEl.classList.remove('hidden');
    } else {
      noScoresEl.classList.add('hidden');
      records.forEach((r, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>#${idx + 1}</td>
          <td>${r.name}</td>
          <td>${r.score}</td>
          <td>${r.date}</td>
        `;
        listEl.appendChild(tr);
      });
    }
  }

  function submitHighScore() {
    const name = playerInitialsInput.value.trim().toUpperCase();
    if (name.length > 0) {
      Leaderboard.saveScore(name, score);
      highScoreForm.classList.add('hidden');
      newHighScoreBadge.classList.add('hidden');
      showLeaderboard();
    }
  }

  function updateHighScoreUI() {
    highScoreEl.innerText = String(Math.floor(highScore)).padStart(5, '0');
  }

  // --- Main Update Logic ---

  function update(dt) {
    // Cap delta time to prevent physics clipping if tab goes inactive
    if (dt > 0.1) dt = 0.1;

    // Scale physics time based on slow motion power-up
    const timeScale = activePowerups.slowmo > 0 ? 0.55 : 1.0;
    const scaledDt = dt * timeScale;

    gameTime += scaledDt;

    // Calculate current running speed
    const currentSpeed = Math.min(MAX_SPEED, INITIAL_SPEED + ACCELERATION * gameTime);
    scrollX += currentSpeed * scaledDt;

    // 1. Update Score
    score += currentSpeed * scaledDt * 0.05; // speed-proportional scoring
    currentScoreEl.innerText = String(Math.floor(score)).padStart(5, '0');

    // Milestones (every 1000 points, play SFX chime)
    if (Math.floor(score / 1000) > Math.floor(lastScoreMilestone / 1000)) {
      AudioEngine.playMilestone();
      lastScoreMilestone = score;
    }

    // 2. Update Power-up Timers
    updatePowerupTimers(dt);

    // 3. Update Dino Player Physics
    updateDinoPhysics(scaledDt, dt); // Dino jumping uses raw input speed limits but scaled time

    // 4. Spawn Obstacles and Powerups
    spawnScheduler(scaledDt, currentSpeed);

    // 5. Update Entities movement
    updateEntities(scaledDt, currentSpeed);

    // 6. Handle Collisions
    if (dino.invincibleTime > 0) {
      dino.invincibleTime -= dt;
    } else {
      checkCollisions();
    }

    // 7. Update visual particles
    GameCanvas.updateParticles(scaledDt);
    spawnRunParticles(scaledDt);
  }

  function updatePowerupTimers(dt) {
    let hudHtml = '';

    Object.keys(activePowerups).forEach(key => {
      if (activePowerups[key] > 0) {
        activePowerups[key] -= dt;
        if (activePowerups[key] < 0) activePowerups[key] = 0;
        
        // Build indicator elements in HTML
        if (activePowerups[key] > 0) {
          const pct = (activePowerups[key] / POWERUP_DURATIONS[key]) * 100;
          let label = key;
          let colorVar = '--border-color';
          if (key === 'slowmo') { label = 'SLOW TIME'; colorVar = '--neon-yellow'; }
          if (key === 'doublejump') { label = 'DOUBLE JUMP'; colorVar = '--border-color'; }
          if (key === 'shield') { label = 'ENERGY SHIELD'; colorVar = '--accent-color'; }

          hudHtml += `
            <div class="powerup-indicator" style="border-color: var(${colorVar}); color: var(${colorVar})">
              <span>${label}</span>
              <div class="bar-container">
                <div class="bar" style="width: ${pct}%; background-color: var(${colorVar}); box-shadow: 0 0 5px var(${colorVar})"></div>
              </div>
            </div>
          `;
        }
      }
    });

    activePowerupsEl.innerHTML = hudHtml;
  }

  function updateDinoPhysics(scaledDt, rawDt) {
    // Handle Ducking input
    const isDuckPressed = keys['ArrowDown'] || keys['KeyS'];

    if (isDuckPressed && dino.isGrounded) {
      if (!dino.isDucking) {
        dino.isDucking = true;
        dino.height = dino.duckHeight;
        dino.y = GROUND_Y - dino.duckHeight;
        AudioEngine.playDuck();
      }
    } else {
      if (dino.isDucking) {
        dino.isDucking = false;
        dino.height = dino.normalHeight;
        dino.y = GROUND_Y - dino.normalHeight;
      }
    }

    // Apply Gravity
    if (!dino.isGrounded) {
      let gravityMultiplier = 1.0;
      // High jump control: lower gravity if space bar is held
      if (dino.vy < 0 && !(keys['Space'] || keys['ArrowUp'] || keys['KeyW'])) {
        gravityMultiplier = 2.0; // fall faster if button is released early
      }
      // Fast fall control: higher gravity if down is pressed in air
      if (isDuckPressed) {
        gravityMultiplier = 3.5;
      }

      dino.vy += GRAVITY * gravityMultiplier * scaledDt;
      dino.y += dino.vy * scaledDt;

      // Land check
      if (dino.y >= GROUND_Y - dino.height) {
        dino.y = GROUND_Y - dino.height;
        dino.vy = 0;
        dino.isGrounded = true;
        dino.canDoubleJump = activePowerups.doublejump > 0;
      }
    } else {
      // Recharge double jump if powerup is active
      if (activePowerups.doublejump > 0) {
        dino.canDoubleJump = true;
      }
    }
  }

  function updateEntities(scaledDt, currentSpeed) {
    // 1. Move Obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const obs = obstacles[i];
      obs.x -= currentSpeed * scaledDt;
      
      // Animate Pterodactyl wing flap
      if (obs.type === 'pterodactyl') {
        obs.wingTimer = (obs.wingTimer || 0) + scaledDt;
        if (obs.wingTimer > 0.15) {
          obs.wingState = obs.wingState === 0 ? 1 : 0;
          obs.wingTimer = 0;
        }
      }

      // Remove off-screen obstacles
      if (obs.x + obs.width < 0) {
        obstacles.splice(i, 1);
      }
    }

    // 2. Move Powerups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const pu = powerups[i];
      pu.x -= currentSpeed * scaledDt;

      // Hover floating motion
      pu.y = pu.baseY + Math.sin(gameTime * 4) * 8;

      // Remove off-screen powerups
      if (pu.x + pu.width < 0) {
        powerups.splice(i, 1);
      }
    }
  }

  // --- Spawner Logic ---

  function spawnScheduler(scaledDt, currentSpeed) {
    // Obstacles spawning
    nextObstacleTime -= scaledDt;
    if (nextObstacleTime <= 0) {
      spawnObstacle(currentSpeed);
      // Wait time randomizer, scaling down as speed increases to keep pacing tight
      const speedFactor = INITIAL_SPEED / currentSpeed;
      nextObstacleTime = 0.9 + Math.random() * 1.5 * speedFactor;
    }

    // Powerups spawning
    nextPowerupTime -= scaledDt;
    if (nextPowerupTime <= 0) {
      spawnPowerup();
      // Spawn every 18-28 seconds
      nextPowerupTime = 18.0 + Math.random() * 10;
    }
  }

  function spawnObstacle(currentSpeed) {
    const r = Math.random();
    let type, width, height, y;

    // Obstacle types: Cacti, Pterodactyl (only spawn bird above certain speeds/times)
    if (gameTime > 12 && r < 0.28) {
      // Pterodactyl
      type = 'pterodactyl';
      width = 44;
      height = 30;
      
      // Spawns at 3 levels: low (jump), middle (duck/jump), high (run under)
      const heightRand = Math.random();
      if (heightRand < 0.33) {
        y = GROUND_Y - 30; // low
      } else if (heightRand < 0.66) {
        y = GROUND_Y - 55; // middle
      } else {
        y = GROUND_Y - 85; // high
      }
    } else {
      // Cactus
      const cactiTypes = [
        { type: 'cactus_small', w: 22, h: 44 },
        { type: 'cactus_large', w: 32, h: 62 },
        { type: 'cactus_cluster', w: 55, h: 48 }
      ];
      
      const choice = cactiTypes[Math.floor(Math.random() * cactiTypes.length)];
      type = choice.type;
      width = choice.w;
      height = choice.h;
      y = GROUND_Y - height;
    }

    obstacles.push({
      type,
      x: GameCanvas.VIRTUAL_WIDTH + 50,
      y,
      width,
      height,
      wingState: 0,
      wingTimer: 0
    });
  }

  function spawnPowerup() {
    const types = ['shield', 'doublejump', 'slowmo'];
    const type = types[Math.floor(Math.random() * types.length)];
    const width = 28;
    const height = 28;
    
    // Float at easy jump heights (e.g. 100 to 160 px above ground)
    const baseY = GROUND_Y - 80 - Math.random() * 50;

    powerups.push({
      type,
      x: GameCanvas.VIRTUAL_WIDTH + 50,
      baseY,
      y: baseY,
      width,
      height
    });
  }

  // --- Collisions ---

  function checkCollisions() {
    // Setup Dino hit box slightly smaller than visual to feel "fair" (Juice / Design)
    const paddingX = dino.width * 0.15;
    const paddingY = dino.height * 0.1;
    const dinoHit = {
      x: dino.x + paddingX,
      y: dino.y + paddingY,
      width: dino.width - 2 * paddingX,
      height: dino.height - 2 * paddingY
    };

    // 1. Check Obstacles collision
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      // Padding check on obstacles
      const obsPaddingX = obs.width * 0.1;
      const obsPaddingY = obs.height * 0.1;
      
      const obsHit = {
        x: obs.x + obsPaddingX,
        y: obs.y + obsPaddingY,
        width: obs.width - 2 * obsPaddingX,
        height: obs.height - 2 * obsPaddingY
      };

      if (rectsIntersect(dinoHit, obsHit)) {
        if (activePowerups.shield > 0) {
          // Shield absorbs hit
          activePowerups.shield = 0;
          dino.invincibleTime = 1.0; // 1 second buffer
          GameCanvas.triggerScreenShake(200, 6);
          // Play Shield Break particles & sound
          spawnShieldBreakParticles();
          AudioEngine.playMilestone(); // milestone tone as shield save chime
          obstacles.splice(i, 1);
          break;
        } else {
          // Death!
          handleGameOver();
        }
      }
    }

    // 2. Check Powerups collision
    for (let i = powerups.length - 1; i >= 0; i--) {
      const pu = powerups[i];
      if (rectsIntersect(dino, pu)) {
        // Collect!
        const type = pu.type;
        activePowerups[type] = POWERUP_DURATIONS[type];
        
        AudioEngine.playPowerUp();
        spawnCollectParticles(pu.x + pu.width / 2, pu.y + pu.height / 2, type);
        
        // Double jump grants second jump immediately if in air
        if (type === 'doublejump') {
          dino.canDoubleJump = true;
        }

        powerups.splice(i, 1);
      }
    }
  }

  function rectsIntersect(r1, r2) {
    return (
      r1.x < r2.x + r2.width &&
      r1.x + r1.width > r2.x &&
      r1.y < r2.y + r2.height &&
      r1.y + r1.height > r2.y
    );
  }

  // --- Particles Emitter triggers ---

  function spawnRunParticles(dt) {
    if (currentState !== STATES.PLAYING || !dino.isGrounded) return;

    // Dust emits slowly based on frame steps
    if (Math.random() < 0.25) {
      const px = dino.x + dino.width * 0.1;
      const py = GROUND_Y;
      const vx = -100 - Math.random() * 100;
      const vy = -30 - Math.random() * 50;
      const color = GameCanvas.getActiveTheme() === 'matrix' ? '#00ff41' : 'rgba(255, 0, 127, 0.4)';
      GameCanvas.addParticle(px, py, vx, vy, color, Math.random() * 3 + 1, 0.4);
    }
  }

  function spawnJumpParticles() {
    for (let i = 0; i < 8; i++) {
      const px = dino.x + dino.width * 0.3;
      const py = dino.y + dino.height;
      const vx = -50 - Math.random() * 150;
      const vy = 20 + Math.random() * 100;
      const color = '#00f0ff';
      GameCanvas.addParticle(px, py, vx, vy, color, Math.random() * 4 + 2, 0.5, 'circle');
    }
  }

  function spawnCollectParticles(cx, cy, type) {
    let color = '#ffff33';
    if (type === 'shield') color = '#00f0ff';
    if (type === 'doublejump') color = '#ff007f';

    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 150 + 50;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      GameCanvas.addParticle(cx, cy, vx, vy, color, Math.random() * 5 + 2, 0.6, 'circle');
    }
  }

  function spawnShieldBreakParticles() {
    const cx = dino.x + dino.width / 2;
    const cy = dino.y + dino.height / 2;
    for (let i = 0; i < 25; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 250 + 100;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      GameCanvas.addParticle(cx, cy, vx, vy, '#00f0ff', Math.random() * 4 + 2, 0.8, 'debris');
    }
  }

  function spawnCrashExplosion() {
    const cx = dino.x + dino.width / 2;
    const cy = dino.y + dino.height / 2;
    
    // Cyber blue and pink explosion fragments
    const colors = ['#00f0ff', '#ff007f', '#ffffff'];

    for (let i = 0; i < 40; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 350 + 100;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const color = colors[Math.floor(Math.random() * colors.length)];
      
      GameCanvas.addParticle(cx, cy, vx, vy, color, Math.random() * 6 + 3, 0.9, 'debris');
    }
  }

  // --- Main Engine Loop ---

  function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    if (currentState === STATES.PLAYING) {
      update(dt);
    }

    // Prepare game state bundle for renderer
    const stateBundle = {
      scrollX,
      groundY: GROUND_Y,
      gameTime,
      dino,
      obstacles,
      powerups,
      activePowerups,
      isDinoDead: currentState === STATES.GAMEOVER
    };

    // Render current frame
    GameCanvas.render(stateBundle, dt);

    requestAnimationFrame(gameLoop);
  }

  return {
    init
  };
})();

// Self-initializing
window.addEventListener('load', () => {
  GameEngine.init();
});
