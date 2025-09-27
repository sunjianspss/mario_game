class MarioGame {
    constructor() {
        this.gameContainer = document.getElementById('gameContainer');
        this.gameCanvas = document.getElementById('gameCanvas');
        this.mario = document.getElementById('mario');
        this.startScreen = document.getElementById('startScreen');
        this.gameOverScreen = document.getElementById('gameOverScreen');
        this.levelCompleteScreen = document.getElementById('levelCompleteScreen');
        this.startBtn = document.getElementById('startBtn');
        this.restartBtn = document.getElementById('restartBtn');
        this.nextLevelBtn = document.getElementById('nextLevelBtn');
        
        this.scoreElement = document.getElementById('score');
        this.livesElement = document.getElementById('lives');
        this.coinsElement = document.getElementById('coins');
        this.finalScoreElement = document.getElementById('finalScore');
        this.levelScoreElement = document.getElementById('levelScore');
        
        this.gameState = 'start';
        this.score = 0;
        this.lives = 3;
        this.coins = 0;
        this.currentLevelIndex = 0;
        
        this.marioPosition = { x: 50, y: 100 };
        this.marioVelocity = { x: 0, y: 0 };
        this.gravity = -0.8;
        this.jumpPower = 15;
        this.moveSpeed = 5;
        this.sprintSpeed = 8;
        this.groundY = 100;
        this.isJumping = false;
        this.isRunning = false;
        this.isSprinting = false;
        this.facingRight = true;
        this.worldWidth = 1200;
        this.containerWidth = 1200;
        
        this.keys = {};
        this.platforms = [];
        this.enemies = [];
        this.coinsList = [];
        this.powerUps = [];
        this.pipes = [];
        this.flag = null;
        this.bullets = [];
        this.lastShotTime = 0;
        this.shotCooldownMs = 250;
        
        this.gameLoop = null;
        this.lastTime = 0;
        
        this.sounds = {};
        this.audioContext = null;
        this.backgroundMusic = null;
        
        this.levels = this.buildLevels();
        this.init();
    }
    
    init() {
        this.startBtn.addEventListener('click', () => this.startGame());
        this.restartBtn.addEventListener('click', () => this.restartGame());
        if (this.nextLevelBtn) {
            this.nextLevelBtn.addEventListener('click', () => this.goToNextLevel());
        }
        
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
        document.addEventListener('keyup', (e) => this.handleKeyUp(e));
        
        this.initAudio();
        this.loadLevel(this.currentLevelIndex);
        this.createClouds();
        this.updateMarioPosition();
    }
    
    startGame() {
        this.gameState = 'playing';
        this.startScreen.classList.add('hidden');
        this.gameOverScreen.classList.add('hidden');
        if (this.levelCompleteScreen) this.levelCompleteScreen.classList.add('hidden');
        this.resetGame();
        if (this.audioContext) {
            this.startBackgroundMusic();
        }
        this.gameLoop = requestAnimationFrame((time) => this.update(time));
    }
    
    restartGame() {
        this.startGame();
    }
    
    resetGame() {
        this.score = 0;
        this.lives = 3;
        this.coins = 0;
        this.marioPosition = { x: 50, y: 100 };
        this.marioVelocity = { x: 0, y: 0 };
        this.updateUI();
        this.currentLevelIndex = 0;
        this.clearLevel();
        this.loadLevel(this.currentLevelIndex);
    }
    
    createLevel(levelDef) {
        // ground
        const ground = document.createElement('div');
        ground.className = 'ground';
        this.gameCanvas.appendChild(ground);
        
        // platforms
        levelDef.platforms.forEach(data => {
            const platform = document.createElement('div');
            platform.className = 'platform';
            platform.style.left = data.x + 'px';
            platform.style.bottom = data.y + 'px';
            platform.style.width = data.width + 'px';
            platform.style.height = data.height + 'px';
            this.gameCanvas.appendChild(platform);
            this.platforms.push({ element: platform, ...data });
        });

        // pipes
        levelDef.pipes.forEach(data => {
            const pipe = document.createElement('div');
            pipe.className = 'pipe';
            pipe.style.left = data.x + 'px';
            pipe.style.bottom = data.y + 'px';
            this.gameCanvas.appendChild(pipe);
            this.pipes.push({ element: pipe, x: data.x, y: data.y, width: 60, height: 80 });
        });

        // coins
        levelDef.coins.forEach(data => {
            const coin = document.createElement('div');
            coin.className = 'coin';
            coin.style.left = data.x + 'px';
            coin.style.bottom = data.y + 'px';
            this.gameCanvas.appendChild(coin);
            this.coinsList.push({ element: coin, x: data.x, y: data.y, width: 20, height: 20, collected: false });
        });

        // enemies
        levelDef.enemies.forEach(data => {
            const enemy = document.createElement('div');
            enemy.className = 'enemy';
            enemy.style.left = data.x + 'px';
            enemy.style.bottom = data.y + 'px';
            const feet = document.createElement('div');
            feet.className = 'enemy-feet';
            enemy.appendChild(feet);
            const eyebrows = document.createElement('div');
            eyebrows.className = 'enemy-eyebrows';
            enemy.appendChild(eyebrows);
            this.gameCanvas.appendChild(enemy);
            this.enemies.push({ element: enemy, x: data.x, y: data.y, width: 32, height: 28, direction: data.direction, speed: data.speed || 1 });
        });

        // power ups
        levelDef.powerUps.forEach(data => {
            const mushroom = document.createElement('div');
            mushroom.className = 'mushroom';
            mushroom.style.left = data.x + 'px';
            mushroom.style.bottom = data.y + 'px';
            this.gameCanvas.appendChild(mushroom);
            this.powerUps.push({ element: mushroom, x: data.x, y: data.y, width: 24, height: 24, collected: false });
        });

        // flag
        if (typeof levelDef.flagX === 'number') {
            const flag = document.createElement('div');
            flag.className = 'flag';
            flag.style.left = levelDef.flagX + 'px';
            flag.style.bottom = '100px';
            this.gameCanvas.appendChild(flag);
            this.flag = { element: flag, x: levelDef.flagX, y: 100, width: 14, height: 120 };
        }
    }

    loadLevel(index) {
        const levelDef = this.levels[Math.max(0, Math.min(index, this.levels.length - 1))];
        this.worldWidth = levelDef.worldWidth || 1200;
        this.containerWidth = this.gameContainer.clientWidth || 1200;
        this.gameCanvas.style.width = this.worldWidth + 'px';
        this.clearLevel();
        this.createLevel(levelDef);
        this.marioPosition = { x: 50, y: 100 };
        this.marioVelocity = { x: 0, y: 0 };
        this.updateMarioPosition();
    }

    clearLevel() {
        // remove dynamic elements
        [...this.platforms, ...this.pipes, ...this.coinsList, ...this.powerUps, ...this.enemies].forEach(item => {
            if (item && item.element && item.element.parentNode === this.gameCanvas) {
                this.gameCanvas.removeChild(item.element);
            }
        });
        this.platforms = [];
        this.pipes = [];
        this.coinsList = [];
        this.powerUps = [];
        this.enemies = [];
        if (this.flag && this.flag.element && this.flag.element.parentNode === this.gameCanvas) {
            this.gameCanvas.removeChild(this.flag.element);
        }
        this.flag = null;

        // remove bullets
        this.bullets.forEach(b => {
            if (b.element && b.element.parentNode === this.gameCanvas) {
                this.gameCanvas.removeChild(b.element);
            }
        });
        this.bullets = [];

        // remove ground
        Array.from(this.gameCanvas.querySelectorAll('.ground')).forEach(el => el.remove());
        // clouds persist
    }

    buildLevels() {
        return [
            {
                worldWidth: 1400,
                platforms: [
                    { x: 200, y: 200, width: 100, height: 20 },
                    { x: 400, y: 150, width: 80, height: 20 },
                    { x: 650, y: 250, width: 120, height: 20 },
                    { x: 850, y: 180, width: 100, height: 20 },
                    { x: 1100, y: 300, width: 150, height: 20 }
                ],
                pipes: [
                    { x: 300, y: 100 },
                    { x: 700, y: 100 },
                    { x: 1150, y: 100 }
                ],
                coins: [
                    { x: 250, y: 250 },
                    { x: 450, y: 200 },
                    { x: 650, y: 300 },
                    { x: 850, y: 230 },
                    { x: 1050, y: 350 }
                ],
                enemies: [
                    { x: 500, y: 100, direction: 1, speed: 1 },
                    { x: 900, y: 100, direction: -1, speed: 1 }
                ],
                powerUps: [
                    { x: 350, y: 120 },
                    { x: 750, y: 120 }
                ],
                flagX: 1320
            },
            {
                worldWidth: 1800,
                platforms: [
                    { x: 150, y: 200, width: 140, height: 20 },
                    { x: 420, y: 260, width: 120, height: 20 },
                    { x: 720, y: 180, width: 100, height: 20 },
                    { x: 980, y: 320, width: 160, height: 20 },
                    { x: 1300, y: 220, width: 120, height: 20 }
                ],
                pipes: [
                    { x: 280, y: 100 },
                    { x: 820, y: 100 },
                    { x: 1450, y: 100 }
                ],
                coins: [
                    { x: 200, y: 250 },
                    { x: 460, y: 310 },
                    { x: 760, y: 230 },
                    { x: 1000, y: 370 },
                    { x: 1350, y: 270 },
                    { x: 1600, y: 210 }
                ],
                enemies: [
                    { x: 600, y: 100, direction: 1, speed: 1.2 },
                    { x: 1200, y: 100, direction: -1, speed: 1.5 },
                    { x: 1550, y: 100, direction: 1, speed: 1.3 }
                ],
                powerUps: [
                    { x: 500, y: 120 },
                    { x: 1400, y: 120 }
                ],
                flagX: 1720
            }
        ];
    }
    
    createClouds() {
        for (let i = 0; i < 5; i++) {
            const cloud = document.createElement('div');
            cloud.className = 'cloud';
            cloud.style.width = (60 + Math.random() * 40) + 'px';
            cloud.style.height = (30 + Math.random() * 20) + 'px';
            cloud.style.left = (Math.random() * 1100) + 'px';
            cloud.style.top = (50 + Math.random() * 150) + 'px';
            cloud.style.animationDelay = (Math.random() * 20) + 's';
            this.gameCanvas.appendChild(cloud);
        }
    }
    
    initAudio() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.createSounds();
        } catch (e) {
            console.log('Audio not supported');
        }
    }
    
    createSounds() {
        // 跳跃音效
        this.sounds.jump = this.createTone(440, 0.1, 'square');
        // 金币音效
        this.sounds.coin = this.createTone(880, 0.2, 'sine');
        // 道具音效
        this.sounds.powerup = this.createTone(660, 0.3, 'triangle');
        // 敌人死亡音效
        this.sounds.enemy = this.createTone(220, 0.2, 'sawtooth');
        // 游戏结束音效
        this.sounds.gameover = this.createTone(110, 0.5, 'square');
        // 射击音效
        this.sounds.shoot = this.createTone(1200, 0.08, 'square');
    }
    
    createTone(frequency, duration, type = 'sine') {
        return () => {
            if (!this.audioContext) return;
            
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.frequency.value = frequency;
            oscillator.type = type;
            
            gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);
            
            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + duration);
        };
    }
    
    playSound(soundName) {
        if (this.sounds[soundName]) {
            this.sounds[soundName]();
        }
    }
    
    startBackgroundMusic() {
        if (!this.audioContext) return;
        
        const playNote = (frequency, duration) => {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.frequency.value = frequency;
            oscillator.type = 'triangle';
            
            gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);
            
            oscillator.start(this.audioContext.currentTime);
            oscillator.stop(this.audioContext.currentTime + duration);
        };
        
        const melody = [262, 294, 330, 262, 262, 294, 330, 262, 330, 349, 392, 330, 349, 392];
        let noteIndex = 0;
        
        const playNextNote = () => {
            if (this.gameState === 'playing' && noteIndex < melody.length) {
                playNote(melody[noteIndex], 0.3);
                noteIndex++;
                setTimeout(playNextNote, 400);
            } else if (this.gameState === 'playing') {
                noteIndex = 0;
                setTimeout(playNextNote, 1000);
            }
        };
        
        playNextNote();
    }
    
    updateMarioPosition() {
        this.mario.style.left = this.marioPosition.x + 'px';
        this.mario.style.bottom = this.marioPosition.y + 'px';
    }
    
    resetLevel() {
        // 重置金币
        this.coinsList.forEach(coin => {
            coin.collected = false;
            coin.element.style.display = 'block';
        });
        
        // 重置道具
        this.powerUps.forEach(powerUp => {
            powerUp.collected = false;
            powerUp.element.style.display = 'block';
        });
        
        // 重置敌人
        this.enemies.forEach(enemy => {
            enemy.element.remove();
        });
        this.enemies = [];
        
        // 重新创建敌人
        const enemyData = [
            { x: 500, y: 100, direction: 1 },
            { x: 900, y: 100, direction: -1 }
        ];
        
        enemyData.forEach(data => {
            const enemy = document.createElement('div');
            enemy.className = 'enemy';
            enemy.style.left = data.x + 'px';
            enemy.style.bottom = data.y + 'px';
            
            const feet = document.createElement('div');
            feet.className = 'enemy-feet';
            enemy.appendChild(feet);
            
            const eyebrows = document.createElement('div');
            eyebrows.className = 'enemy-eyebrows';
            enemy.appendChild(eyebrows);
            
            this.gameCanvas.appendChild(enemy);
            this.enemies.push({
                element: enemy,
                x: data.x,
                y: data.y,
                width: 32,
                height: 28,
                direction: data.direction,
                speed: 1
            });
        });
    }
    
    handleKeyDown(e) {
        if (this.gameState !== 'playing') return;
        
        this.keys[e.key.toLowerCase()] = true;
        
        if (e.key.toLowerCase() === 'w' && !this.isJumping) {
            this.jump();
        }
        
        if (e.key === ' ') {
            e.preventDefault();
            this.isSprinting = true;
        }

        if (e.key.toLowerCase() === 'j') {
            this.shoot();
        }
    }
    
    handleKeyUp(e) {
        this.keys[e.key.toLowerCase()] = false;
        
        if (e.key === ' ') {
            this.isSprinting = false;
        }
    }
    
    jump() {
        if (!this.isJumping) {
            this.marioVelocity.y = this.jumpPower;
            this.isJumping = true;
            this.mario.classList.add('jumping');
            this.playSound('jump');
            setTimeout(() => {
                this.mario.classList.remove('jumping');
            }, 500);
        }
    }
    
    update(currentTime) {
        if (this.gameState !== 'playing') return;
        
        const deltaTime = currentTime - this.lastTime;
        this.lastTime = currentTime;
        
        this.updateMario();
        this.updateEnemies();
        this.updateBullets(deltaTime);
        this.checkCollisions();
        this.updateCamera();
        
        this.gameLoop = requestAnimationFrame((time) => this.update(time));
    }
    
    updateMario() {
        // 水平移动
        if (this.keys['a']) {
            this.marioVelocity.x = -(this.isSprinting ? this.sprintSpeed : this.moveSpeed);
            this.facingRight = false;
            this.mario.style.transform = 'scaleX(-1)';
        } else if (this.keys['d']) {
            this.marioVelocity.x = this.isSprinting ? this.sprintSpeed : this.moveSpeed;
            this.facingRight = true;
            this.mario.style.transform = 'scaleX(1)';
        } else {
            this.marioVelocity.x *= 0.8; // 摩擦力
        }
        
        // 重力
        this.marioVelocity.y += this.gravity;
        
        // 更新位置
        this.marioPosition.x += this.marioVelocity.x;
        this.marioPosition.y += this.marioVelocity.y;
        
        // 边界检查
        if (this.marioPosition.x < 0) {
            this.marioPosition.x = 0;
        }
        const maxMarioX = Math.max(0, this.worldWidth - 32);
        if (this.marioPosition.x > maxMarioX) {
            this.marioPosition.x = maxMarioX;
        }
        
        // 地面碰撞
        if (this.marioPosition.y <= this.groundY) {
            this.marioPosition.y = this.groundY;
            this.marioVelocity.y = 0;
            this.isJumping = false;
        }
        
        // 平台碰撞
        this.checkPlatformCollisions();
        
        // 更新Mario位置
        this.mario.style.left = this.marioPosition.x + 'px';
        this.mario.style.bottom = this.marioPosition.y + 'px';
        
        // 添加跑步动画
        if (Math.abs(this.marioVelocity.x) > 0.5) {
            this.mario.classList.add('running');
        } else {
            this.mario.classList.remove('running');
        }
        
        // 掉落检测
        if (this.marioPosition.y < -100) {
            this.loseLife();
        }
    }
    
    checkPlatformCollisions() {
        // 平台碰撞检测
        this.platforms.forEach(platform => {
            if (this.marioPosition.x < platform.x + platform.width &&
                this.marioPosition.x + 32 > platform.x &&
                this.marioPosition.y < platform.y + platform.height &&
                this.marioPosition.y + 32 > platform.y) {
                
                // 从上方落到平台
                if (this.marioVelocity.y < 0 && this.marioPosition.y > platform.y + platform.height - 10) {
                    this.marioPosition.y = platform.y + platform.height;
                    this.marioVelocity.y = 0;
                    this.isJumping = false;
                }
            }
        });
        
        // 管道碰撞检测
        this.pipes.forEach(pipe => {
            if (this.marioPosition.x < pipe.x + pipe.width &&
                this.marioPosition.x + 32 > pipe.x &&
                this.marioPosition.y < pipe.y + pipe.height &&
                this.marioPosition.y + 32 > pipe.y) {
                
                // 从上方落到管道顶部
                if (this.marioVelocity.y < 0 && this.marioPosition.y > pipe.y + pipe.height - 15) {
                    this.marioPosition.y = pipe.y + pipe.height;
                    this.marioVelocity.y = 0;
                    this.isJumping = false;
                }
            }
        });
    }
    
    updateEnemies() {
        this.enemies.forEach(enemy => {
            enemy.x += enemy.direction * enemy.speed;
            
            // 边界反弹
            const maxEnemyX = Math.max(0, this.worldWidth - enemy.width);
            if (enemy.x <= 0 || enemy.x >= maxEnemyX) {
                enemy.direction *= -1;
            }
            
            enemy.element.style.left = enemy.x + 'px';
        });
    }
    
    checkCollisions() {
        // 金币碰撞
        this.coinsList.forEach(coin => {
            if (!coin.collected &&
                this.marioPosition.x < coin.x + coin.width &&
                this.marioPosition.x + 32 > coin.x &&
                this.marioPosition.y < coin.y + coin.height &&
                this.marioPosition.y + 32 > coin.y) {
                
                coin.collected = true;
                coin.element.style.display = 'none';
                this.coins++;
                this.score += 10;
                this.playSound('coin');
                this.updateUI();
            }
        });
        
        // 道具碰撞
        this.powerUps.forEach(powerUp => {
            if (!powerUp.collected &&
                this.marioPosition.x < powerUp.x + powerUp.width &&
                this.marioPosition.x + 32 > powerUp.x &&
                this.marioPosition.y < powerUp.y + powerUp.height &&
                this.marioPosition.y + 32 > powerUp.y) {
                
                powerUp.collected = true;
                powerUp.element.style.display = 'none';
                this.score += 50;
                this.playSound('powerup');
                this.updateUI();
            }
        });
        
        // 敌人碰撞
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const enemy = this.enemies[i];
            if (this.marioPosition.x < enemy.x + enemy.width &&
                this.marioPosition.x + 32 > enemy.x &&
                this.marioPosition.y < enemy.y + enemy.height &&
                this.marioPosition.y + 32 > enemy.y) {
                
                // 检查是否从上方踩踏（马里奥的底部在敌人的上半部分）
                const marioBottom = this.marioPosition.y;
                const enemyTop = enemy.y + enemy.height;
                const marioCenterX = this.marioPosition.x + 16;
                const enemyCenterX = enemy.x + enemy.width / 2;
                
                if (this.marioVelocity.y < 0 && 
                    marioBottom > enemyTop - 8 && 
                    marioBottom < enemyTop + 4 &&
                    Math.abs(marioCenterX - enemyCenterX) < enemy.width / 2) {
                    
                    // 踩踏敌人
                    this.marioVelocity.y = 8; // 反弹
                    this.score += 100;
                    this.playSound('enemy');
                    this.updateUI();
                    
                    // 移除敌人
                    enemy.element.style.display = 'none';
                    this.enemies.splice(i, 1);
                } else {
                    this.loseLife();
                }
            }
        }

        // 旗帜（关卡结束）碰撞
        if (this.flag) {
            const f = this.flag;
            if (this.marioPosition.x < f.x + f.width &&
                this.marioPosition.x + 32 > f.x &&
                this.marioPosition.y < f.y + f.height &&
                this.marioPosition.y + 32 > f.y) {
                this.levelComplete();
            }
        }
    }
    
    updateCamera() {
        // 简单的相机跟随效果
        const half = (this.gameContainer.clientWidth || this.containerWidth) / 2;
        const maxTranslate = Math.max(0, this.worldWidth - (this.gameContainer.clientWidth || this.containerWidth));
        const target = this.marioPosition.x - half + 16;
        const cameraX = Math.max(0, Math.min(target, maxTranslate));
        this.gameCanvas.style.transform = `translateX(-${cameraX}px)`;
    }
    
    loseLife() {
        this.lives--;
        this.updateUI();
        
        if (this.lives <= 0) {
            this.gameOver();
        } else {
            this.resetMarioPosition();
        }
    }
    
    resetMarioPosition() {
        this.marioPosition = { x: 50, y: 100 };
        this.marioVelocity = { x: 0, y: 0 };
    }
    
    gameOver() {
        this.gameState = 'gameOver';
        this.finalScoreElement.textContent = this.score;
        this.gameOverScreen.classList.remove('hidden');
        this.playSound('gameover');
        cancelAnimationFrame(this.gameLoop);
    }
    
    updateUI() {
        this.scoreElement.textContent = this.score;
        this.livesElement.textContent = this.lives;
        this.coinsElement.textContent = this.coins;
    }

    // 射击
    shoot() {
        const now = performance.now();
        if (now - this.lastShotTime < this.shotCooldownMs) return;
        this.lastShotTime = now;

        const bullet = document.createElement('div');
        bullet.className = 'bullet';
        const dir = this.facingRight ? 1 : -1;
        const startX = this.marioPosition.x + (this.facingRight ? 28 : -6);
        const startY = this.marioPosition.y + 18;
        bullet.style.left = startX + 'px';
        bullet.style.bottom = startY + 'px';
        this.gameCanvas.appendChild(bullet);
        this.bullets.push({ element: bullet, x: startX, y: startY, width: 10, height: 4, speed: 10 * dir, life: 2000 });
        this.playSound('shoot');
    }

    updateBullets(deltaMs) {
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const b = this.bullets[i];
            b.x += b.speed;
            b.life -= deltaMs;

            // 碰撞：墙/边界
            if (b.x < 0 || b.x > this.worldWidth || b.life <= 0) {
                if (b.element.parentNode === this.gameCanvas) this.gameCanvas.removeChild(b.element);
                this.bullets.splice(i, 1);
                continue;
            }

            // 管道/平台阻挡
            const hitSolid = this.pipes.concat(this.platforms).some(s => (
                b.x < s.x + s.width && b.x + b.width > s.x &&
                b.y < (s.y + (s.height || 0)) && b.y + b.height > s.y
            ));
            if (hitSolid) {
                if (b.element.parentNode === this.gameCanvas) this.gameCanvas.removeChild(b.element);
                this.bullets.splice(i, 1);
                continue;
            }

            // 击中敌人
            let destroyed = false;
            for (let j = this.enemies.length - 1; j >= 0; j--) {
                const e = this.enemies[j];
                if (b.x < e.x + e.width && b.x + b.width > e.x && b.y < e.y + e.height && b.y + b.height > e.y) {
                    this.score += 100;
                    this.playSound('enemy');
                    this.updateUI();
                    if (e.element && e.element.parentNode === this.gameCanvas) this.gameCanvas.removeChild(e.element);
                    this.enemies.splice(j, 1);
                    if (b.element && b.element.parentNode === this.gameCanvas) this.gameCanvas.removeChild(b.element);
                    this.bullets.splice(i, 1);
                    destroyed = true;
                    break;
                }
            }
            if (destroyed) continue;

            b.element.style.left = b.x + 'px';
        }
    }

    levelComplete() {
        if (this.gameState !== 'playing') return;
        this.gameState = 'levelComplete';
        if (this.levelScoreElement) this.levelScoreElement.textContent = this.score;
        if (this.levelCompleteScreen) this.levelCompleteScreen.classList.remove('hidden');
        cancelAnimationFrame(this.gameLoop);
    }

    goToNextLevel() {
        if (this.currentLevelIndex < this.levels.length - 1) {
            this.currentLevelIndex += 1;
            if (this.levelCompleteScreen) this.levelCompleteScreen.classList.add('hidden');
            this.startLevel();
        } else {
            // 全部通关，重新开始
            if (this.levelCompleteScreen) this.levelCompleteScreen.classList.add('hidden');
            this.resetGame();
            this.startLevel();
        }
    }

    startLevel() {
        this.gameState = 'playing';
        this.clearLevel();
        this.loadLevel(this.currentLevelIndex);
        this.gameLoop = requestAnimationFrame((time) => this.update(time));
    }
}

// 初始化游戏
window.addEventListener('load', () => {
    new MarioGame();
});