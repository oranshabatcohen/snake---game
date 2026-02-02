/**
 * SNAKE GAME
 * A classic snake game with modern features
 *
 * Features:
 * - Score tracking with localStorage persistence
 * - Pause/resume functionality
 * - Progressive difficulty (speed increases with score)
 * - Mobile touch controls
 * - Responsive canvas sizing
 */

// ============================================
// CONFIGURATION
// ============================================

const CONFIG = {
    // Grid settings
    GRID_SIZE: 20,           // Size of each grid cell in pixels
    TILE_COUNT: 20,          // Number of tiles in each direction

    // Game speed (lower = faster)
    INITIAL_SPEED: 120,      // Starting game speed in ms
    MIN_SPEED: 50,           // Fastest possible speed
    SPEED_INCREMENT: 2,      // Speed increase per food eaten

    // Scoring
    POINTS_PER_FOOD: 10,

    // Visual settings
    COLORS: {
        background: '#0f0f23',
        grid: 'rgba(255, 255, 255, 0.03)',
        snakeHead: '#00ff88',
        snakeBody: ['#00ff88', '#00e07a', '#00c76c', '#00ae5e', '#009550'],
        snakeGlow: 'rgba(0, 255, 136, 0.6)',
        food: '#ff6b6b',
        foodGlow: 'rgba(255, 107, 107, 0.5)',
        eyes: '#0f0f23',
        pauseOverlay: 'rgba(0, 0, 0, 0.75)',
        pauseText: '#00ff88'
    },

    // Storage key for high score
    STORAGE_KEY: 'snakeHighScore'
};

// ============================================
// GAME STATE
// ============================================

const gameState = {
    snake: [],
    food: { x: 0, y: 0 },
    direction: { x: 1, y: 0 },
    nextDirection: { x: 1, y: 0 },
    score: 0,
    highScore: 0,
    gameSpeed: CONFIG.INITIAL_SPEED,
    isPaused: false,
    isGameOver: false,
    gameLoop: null,
    lastRenderTime: 0,
    foodPulse: 0       // For food animation
};

// ============================================
// DOM ELEMENTS
// ============================================

let canvas, ctx;
let scoreDisplay, highScoreDisplay, finalScoreDisplay;
let gameOverOverlay, newRecordElement, speedIndicator;

/**
 * Initialize DOM element references
 */
function initDOMElements() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');

    scoreDisplay = document.getElementById('score');
    highScoreDisplay = document.getElementById('highScore');
    finalScoreDisplay = document.getElementById('finalScore');
    gameOverOverlay = document.getElementById('gameOverOverlay');
    newRecordElement = document.getElementById('newRecord');
    speedIndicator = document.getElementById('speedValue');
}

// ============================================
// CANVAS SETUP
// ============================================

/**
 * Set up canvas dimensions based on screen size
 * Ensures responsive sizing while maintaining grid alignment
 */
function setupCanvas() {
    const maxWidth = Math.min(window.innerWidth - 40, 400);
    const maxHeight = Math.min(window.innerHeight - 350, 400);
    const size = Math.min(maxWidth, maxHeight);

    // Ensure size is divisible by grid size
    const adjustedSize = Math.floor(size / CONFIG.GRID_SIZE) * CONFIG.GRID_SIZE;

    canvas.width = adjustedSize;
    canvas.height = adjustedSize;

    // Recalculate tile count based on actual canvas size
    CONFIG.TILE_COUNT = adjustedSize / CONFIG.GRID_SIZE;
}

// ============================================
// GAME INITIALIZATION
// ============================================

/**
 * Initialize or reset the game to starting state
 */
function initGame() {
    // Reset snake to starting position (3 segments)
    gameState.snake = [
        { x: 5, y: Math.floor(CONFIG.TILE_COUNT / 2) },
        { x: 4, y: Math.floor(CONFIG.TILE_COUNT / 2) },
        { x: 3, y: Math.floor(CONFIG.TILE_COUNT / 2) }
    ];

    // Reset direction (moving right)
    gameState.direction = { x: 1, y: 0 };
    gameState.nextDirection = { x: 1, y: 0 };

    // Reset score and speed
    gameState.score = 0;
    gameState.gameSpeed = CONFIG.INITIAL_SPEED;
    updateScoreDisplay();
    updateSpeedIndicator();

    // Reset game flags
    gameState.isPaused = false;
    gameState.isGameOver = false;

    // Hide game over overlay
    gameOverOverlay.classList.remove('visible');

    // Spawn initial food
    spawnFood();

    // Clear existing game loop and start new one
    if (gameState.gameLoop) {
        clearInterval(gameState.gameLoop);
    }
    gameState.gameLoop = setInterval(update, gameState.gameSpeed);

    // Initial draw
    draw();
}

/**
 * Load high score from localStorage
 */
function loadHighScore() {
    const saved = localStorage.getItem(CONFIG.STORAGE_KEY);
    gameState.highScore = saved ? parseInt(saved, 10) : 0;
    highScoreDisplay.textContent = gameState.highScore;
}

/**
 * Save high score to localStorage
 */
function saveHighScore() {
    localStorage.setItem(CONFIG.STORAGE_KEY, gameState.highScore.toString());
}

// ============================================
// FOOD SPAWNING
// ============================================

/**
 * Spawn food at a random location not occupied by the snake
 */
function spawnFood() {
    let newFood;

    do {
        newFood = {
            x: Math.floor(Math.random() * CONFIG.TILE_COUNT),
            y: Math.floor(Math.random() * CONFIG.TILE_COUNT)
        };
    } while (isPositionOnSnake(newFood.x, newFood.y));

    gameState.food = newFood;
}

/**
 * Check if a position is occupied by the snake
 */
function isPositionOnSnake(x, y) {
    return gameState.snake.some(segment => segment.x === x && segment.y === y);
}

// ============================================
// GAME UPDATE LOGIC
// ============================================

/**
 * Main game update function - called on each game tick
 */
function update() {
    if (gameState.isPaused || gameState.isGameOver) return;

    // Update direction from queued input
    gameState.direction = { ...gameState.nextDirection };

    // Calculate new head position
    const head = {
        x: gameState.snake[0].x + gameState.direction.x,
        y: gameState.snake[0].y + gameState.direction.y
    };

    // Check wall collision
    if (head.x < 0 || head.x >= CONFIG.TILE_COUNT ||
        head.y < 0 || head.y >= CONFIG.TILE_COUNT) {
        handleGameOver();
        return;
    }

    // Check self collision
    if (isPositionOnSnake(head.x, head.y)) {
        handleGameOver();
        return;
    }

    // Add new head to snake
    gameState.snake.unshift(head);

    // Check food collision
    if (head.x === gameState.food.x && head.y === gameState.food.y) {
        handleFoodEaten();
    } else {
        // Remove tail if no food eaten
        gameState.snake.pop();
    }

    // Update food animation
    gameState.foodPulse = (gameState.foodPulse + 0.1) % (Math.PI * 2);

    // Render the frame
    draw();
}

/**
 * Handle food being eaten
 */
function handleFoodEaten() {
    // Increase score
    gameState.score += CONFIG.POINTS_PER_FOOD;
    updateScoreDisplay();

    // Spawn new food
    spawnFood();

    // Increase speed (up to maximum)
    if (gameState.gameSpeed > CONFIG.MIN_SPEED) {
        gameState.gameSpeed -= CONFIG.SPEED_INCREMENT;
        clearInterval(gameState.gameLoop);
        gameState.gameLoop = setInterval(update, gameState.gameSpeed);
        updateSpeedIndicator();
    }
}

/**
 * Handle game over state
 */
function handleGameOver() {
    gameState.isGameOver = true;
    clearInterval(gameState.gameLoop);

    // Check for new high score
    const isNewRecord = gameState.score > gameState.highScore;

    if (isNewRecord) {
        gameState.highScore = gameState.score;
        saveHighScore();
        highScoreDisplay.textContent = gameState.highScore;

        // Animate high score display
        const highScoreItem = document.querySelector('.score-item--high');
        highScoreItem.classList.add('score-item--new-high');
        setTimeout(() => highScoreItem.classList.remove('score-item--new-high'), 500);
    }

    // Show game over overlay
    finalScoreDisplay.textContent = gameState.score;
    newRecordElement.style.display = isNewRecord ? 'block' : 'none';
    gameOverOverlay.classList.add('visible');
}

// ============================================
// RENDERING
// ============================================

/**
 * Main render function
 */
function draw() {
    // Clear canvas
    ctx.fillStyle = CONFIG.COLORS.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw grid
    drawGrid();

    // Draw food
    drawFood();

    // Draw snake
    drawSnake();

    // Draw pause overlay if paused
    if (gameState.isPaused) {
        drawPauseOverlay();
    }
}

/**
 * Draw the background grid
 */
function drawGrid() {
    ctx.strokeStyle = CONFIG.COLORS.grid;
    ctx.lineWidth = 1;

    for (let i = 0; i <= CONFIG.TILE_COUNT; i++) {
        const pos = i * CONFIG.GRID_SIZE;

        // Vertical lines
        ctx.beginPath();
        ctx.moveTo(pos, 0);
        ctx.lineTo(pos, canvas.height);
        ctx.stroke();

        // Horizontal lines
        ctx.beginPath();
        ctx.moveTo(0, pos);
        ctx.lineTo(canvas.width, pos);
        ctx.stroke();
    }
}

/**
 * Draw the food with pulsing glow effect
 */
function drawFood() {
    const x = gameState.food.x * CONFIG.GRID_SIZE + CONFIG.GRID_SIZE / 2;
    const y = gameState.food.y * CONFIG.GRID_SIZE + CONFIG.GRID_SIZE / 2;
    const baseRadius = CONFIG.GRID_SIZE / 2 - 3;

    // Pulsing effect
    const pulse = Math.sin(gameState.foodPulse) * 2;

    // Draw glow
    ctx.shadowColor = CONFIG.COLORS.foodGlow;
    ctx.shadowBlur = 15 + pulse;

    // Draw food
    ctx.fillStyle = CONFIG.COLORS.food;
    ctx.beginPath();
    ctx.arc(x, y, baseRadius + pulse / 2, 0, Math.PI * 2);
    ctx.fill();

    // Reset shadow
    ctx.shadowBlur = 0;
}

/**
 * Draw the snake with gradient body and eyes
 */
function drawSnake() {
    gameState.snake.forEach((segment, index) => {
        const x = segment.x * CONFIG.GRID_SIZE;
        const y = segment.y * CONFIG.GRID_SIZE;
        const isHead = index === 0;

        // Get color based on segment position
        const colorIndex = Math.min(index, CONFIG.COLORS.snakeBody.length - 1);
        ctx.fillStyle = CONFIG.COLORS.snakeBody[colorIndex];

        // Add glow to head
        if (isHead) {
            ctx.shadowColor = CONFIG.COLORS.snakeGlow;
            ctx.shadowBlur = 12;
        }

        // Draw segment with rounded corners
        const padding = 1;
        const size = CONFIG.GRID_SIZE - padding * 2;
        const radius = isHead ? 7 : 5;

        ctx.beginPath();
        ctx.roundRect(x + padding, y + padding, size, size, radius);
        ctx.fill();

        // Reset shadow
        ctx.shadowBlur = 0;

        // Draw eyes on head
        if (isHead) {
            drawEyes(segment);
        }
    });
}

/**
 * Draw eyes on the snake head based on direction
 */
function drawEyes(head) {
    ctx.fillStyle = CONFIG.COLORS.eyes;
    const eyeSize = 3;
    const eyeOffset = 5;

    let eye1, eye2;
    const baseX = head.x * CONFIG.GRID_SIZE;
    const baseY = head.y * CONFIG.GRID_SIZE;

    // Position eyes based on direction
    if (gameState.direction.x === 1) {
        // Moving right
        eye1 = { x: baseX + CONFIG.GRID_SIZE - eyeOffset, y: baseY + eyeOffset };
        eye2 = { x: baseX + CONFIG.GRID_SIZE - eyeOffset, y: baseY + CONFIG.GRID_SIZE - eyeOffset };
    } else if (gameState.direction.x === -1) {
        // Moving left
        eye1 = { x: baseX + eyeOffset, y: baseY + eyeOffset };
        eye2 = { x: baseX + eyeOffset, y: baseY + CONFIG.GRID_SIZE - eyeOffset };
    } else if (gameState.direction.y === -1) {
        // Moving up
        eye1 = { x: baseX + eyeOffset, y: baseY + eyeOffset };
        eye2 = { x: baseX + CONFIG.GRID_SIZE - eyeOffset, y: baseY + eyeOffset };
    } else {
        // Moving down
        eye1 = { x: baseX + eyeOffset, y: baseY + CONFIG.GRID_SIZE - eyeOffset };
        eye2 = { x: baseX + CONFIG.GRID_SIZE - eyeOffset, y: baseY + CONFIG.GRID_SIZE - eyeOffset };
    }

    ctx.beginPath();
    ctx.arc(eye1.x, eye1.y, eyeSize, 0, Math.PI * 2);
    ctx.arc(eye2.x, eye2.y, eyeSize, 0, Math.PI * 2);
    ctx.fill();
}

/**
 * Draw pause overlay on canvas
 */
function drawPauseOverlay() {
    // Semi-transparent background
    ctx.fillStyle = CONFIG.COLORS.pauseOverlay;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Pause text
    ctx.fillStyle = CONFIG.COLORS.pauseText;
    ctx.font = `bold ${Math.floor(canvas.width / 10)}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Add glow to text
    ctx.shadowColor = CONFIG.COLORS.snakeGlow;
    ctx.shadowBlur = 20;

    ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);

    // Subtitle
    ctx.shadowBlur = 0;
    ctx.font = `${Math.floor(canvas.width / 25)}px Inter, sans-serif`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillText('Press SPACE to resume', canvas.width / 2, canvas.height / 2 + 40);

    ctx.shadowBlur = 0;
}

// ============================================
// UI UPDATES
// ============================================

/**
 * Update score display
 */
function updateScoreDisplay() {
    scoreDisplay.textContent = gameState.score;
}

/**
 * Update speed indicator
 */
function updateSpeedIndicator() {
    const speedPercent = Math.round(
        ((CONFIG.INITIAL_SPEED - gameState.gameSpeed) /
            (CONFIG.INITIAL_SPEED - CONFIG.MIN_SPEED)) * 100
    );
    speedIndicator.textContent = speedPercent + '%';
}

// ============================================
// INPUT HANDLING
// ============================================

/**
 * Handle keyboard input
 */
function handleKeydown(e) {
    // Toggle pause on spacebar
    if (e.code === 'Space') {
        e.preventDefault();
        togglePause();
        return;
    }

    // Restart on Enter when game over
    if (e.code === 'Enter' && gameState.isGameOver) {
        restartGame();
        return;
    }

    // Ignore direction changes if paused or game over
    if (gameState.isPaused || gameState.isGameOver) return;

    // Handle direction changes
    const key = e.key.toLowerCase();

    switch (key) {
        case 'arrowup':
        case 'w':
            if (gameState.direction.y !== 1) {
                gameState.nextDirection = { x: 0, y: -1 };
            }
            break;
        case 'arrowdown':
        case 's':
            if (gameState.direction.y !== -1) {
                gameState.nextDirection = { x: 0, y: 1 };
            }
            break;
        case 'arrowleft':
        case 'a':
            if (gameState.direction.x !== 1) {
                gameState.nextDirection = { x: -1, y: 0 };
            }
            break;
        case 'arrowright':
        case 'd':
            if (gameState.direction.x !== -1) {
                gameState.nextDirection = { x: 1, y: 0 };
            }
            break;
    }
}

/**
 * Toggle pause state
 */
function togglePause() {
    if (gameState.isGameOver) return;

    gameState.isPaused = !gameState.isPaused;
    draw();
}

/**
 * Restart the game
 */
function restartGame() {
    initGame();
}

// ============================================
// TOUCH CONTROLS
// ============================================

let touchStartX = 0;
let touchStartY = 0;
const SWIPE_THRESHOLD = 30;

/**
 * Handle touch start for swipe detection
 */
function handleTouchStart(e) {
    const touch = e.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
}

/**
 * Handle touch end for swipe detection
 */
function handleTouchEnd(e) {
    if (gameState.isPaused || gameState.isGameOver) return;

    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - touchStartX;
    const deltaY = touch.clientY - touchStartY;

    // Determine swipe direction
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
        // Horizontal swipe
        if (Math.abs(deltaX) > SWIPE_THRESHOLD) {
            if (deltaX > 0 && gameState.direction.x !== -1) {
                gameState.nextDirection = { x: 1, y: 0 }; // Right
            } else if (deltaX < 0 && gameState.direction.x !== 1) {
                gameState.nextDirection = { x: -1, y: 0 }; // Left
            }
        }
    } else {
        // Vertical swipe
        if (Math.abs(deltaY) > SWIPE_THRESHOLD) {
            if (deltaY > 0 && gameState.direction.y !== -1) {
                gameState.nextDirection = { x: 0, y: 1 }; // Down
            } else if (deltaY < 0 && gameState.direction.y !== 1) {
                gameState.nextDirection = { x: 0, y: -1 }; // Up
            }
        }
    }
}

/**
 * Handle touch button press for mobile controls
 */
function handleTouchButton(direction) {
    if (gameState.isPaused || gameState.isGameOver) return;

    switch (direction) {
        case 'up':
            if (gameState.direction.y !== 1) {
                gameState.nextDirection = { x: 0, y: -1 };
            }
            break;
        case 'down':
            if (gameState.direction.y !== -1) {
                gameState.nextDirection = { x: 0, y: 1 };
            }
            break;
        case 'left':
            if (gameState.direction.x !== 1) {
                gameState.nextDirection = { x: -1, y: 0 };
            }
            break;
        case 'right':
            if (gameState.direction.x !== -1) {
                gameState.nextDirection = { x: 1, y: 0 };
            }
            break;
    }
}

/**
 * Set up touch control button event listeners
 */
function setupTouchControls() {
    const buttons = {
        up: document.getElementById('btnUp'),
        down: document.getElementById('btnDown'),
        left: document.getElementById('btnLeft'),
        right: document.getElementById('btnRight'),
        pause: document.getElementById('btnPause')
    };

    // Direction buttons
    Object.entries(buttons).forEach(([direction, button]) => {
        if (button && direction !== 'pause') {
            button.addEventListener('touchstart', (e) => {
                e.preventDefault();
                handleTouchButton(direction);
            });
        }
    });

    // Pause button
    if (buttons.pause) {
        buttons.pause.addEventListener('touchstart', (e) => {
            e.preventDefault();
            togglePause();
        });
    }

    // Swipe detection on canvas
    canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: true });
}

// ============================================
// WINDOW RESIZE HANDLING
// ============================================

/**
 * Handle window resize
 */
function handleResize() {
    setupCanvas();
    draw();
}

// ============================================
// INITIALIZATION
// ============================================

/**
 * Initialize the game when DOM is ready
 */
function init() {
    initDOMElements();
    setupCanvas();
    loadHighScore();
    setupTouchControls();

    // Event listeners
    document.addEventListener('keydown', handleKeydown);
    window.addEventListener('resize', handleResize);

    // Start the game
    initGame();
}

// Start when DOM is loaded
document.addEventListener('DOMContentLoaded', init);

// Expose restart function for button onclick
window.restartGame = restartGame;
