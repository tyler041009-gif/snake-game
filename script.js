const canvas = document.querySelector("#board");
const ctx = canvas.getContext("2d");
const preview = document.querySelector("#foodPreview");
const previewCtx = preview.getContext("2d");

const scoreEl = document.querySelector("#score");
const bestScoreEl = document.querySelector("#bestScore");
const speedEl = document.querySelector("#speed");
const overlay = document.querySelector("#overlay");
const overlayTitle = document.querySelector("#overlayTitle");
const overlayText = document.querySelector("#overlayText");
const startButton = document.querySelector("#startButton");
const pauseButton = document.querySelector("#pauseButton");
const restartButton = document.querySelector("#restartButton");
const muteButton = document.querySelector("#muteButton");

const gridSize = 24;
const cellSize = canvas.width / gridSize;
const startSnake = [
  { x: 8, y: 12 },
  { x: 7, y: 12 },
  { x: 6, y: 12 },
];
const directions = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const foodColors = ["#55f28a", "#4fd4ff", "#ff5fa7", "#ffd166"];

let snake;
let food;
let direction;
let queuedDirection;
let score;
let bestScore = Number(localStorage.getItem("snake-best-score") || 0);
let running = false;
let paused = false;
let gameOver = false;
let muted = false;
let lastTick = 0;
let tickRate = 150;
let audioContext;

function resetGame() {
  snake = startSnake.map((part) => ({ ...part }));
  direction = directions.right;
  queuedDirection = directions.right;
  score = 0;
  tickRate = 150;
  paused = false;
  gameOver = false;
  food = spawnFood();
  updateStats();
  drawFoodPreview();
  showOverlay("准备开始", "按空格或点击开始");
  draw();
}

function startGame() {
  if (gameOver) {
    resetGame();
  }
  running = true;
  paused = false;
  hideOverlay();
  lastTick = performance.now();
  requestAnimationFrame(loop);
}

function togglePause() {
  if (!running && !gameOver) {
    startGame();
    return;
  }
  if (gameOver) return;
  paused = !paused;
  if (paused) {
    showOverlay("已暂停", "按空格继续");
  } else {
    hideOverlay();
    lastTick = performance.now();
    requestAnimationFrame(loop);
  }
}

function loop(time) {
  if (!running || paused) return;
  if (time - lastTick >= tickRate) {
    step();
    lastTick = time;
  }
  draw();
  requestAnimationFrame(loop);
}

function step() {
  direction = queuedDirection;
  const head = snake[0];
  const nextHead = {
    x: head.x + direction.x,
    y: head.y + direction.y,
  };

  if (hitWall(nextHead) || hitSelf(nextHead)) {
    endGame();
    return;
  }

  snake.unshift(nextHead);

  if (nextHead.x === food.x && nextHead.y === food.y) {
    score += food.points;
    tickRate = Math.max(72, tickRate - 4);
    playTone(560, 0.055);
    food = spawnFood();
    drawFoodPreview();
    updateStats();
  } else {
    snake.pop();
  }
}

function endGame() {
  running = false;
  gameOver = true;
  playTone(180, 0.16);
  bestScore = Math.max(bestScore, score);
  localStorage.setItem("snake-best-score", String(bestScore));
  updateStats();
  showOverlay("游戏结束", "按重来或空格再来一局");
}

function spawnFood() {
  let nextFood;
  do {
    nextFood = {
      x: randomCell(),
      y: randomCell(),
      color: foodColors[Math.floor(Math.random() * foodColors.length)],
      points: Math.random() > 0.82 ? 30 : 10,
    };
  } while (snake.some((part) => part.x === nextFood.x && part.y === nextFood.y));
  return nextFood;
}

function randomCell() {
  return Math.floor(Math.random() * gridSize);
}

function hitWall(point) {
  return point.x < 0 || point.y < 0 || point.x >= gridSize || point.y >= gridSize;
}

function hitSelf(point) {
  return snake.some((part) => part.x === point.x && part.y === point.y);
}

function setDirection(nextName) {
  const next = directions[nextName];
  if (!next) return;
  const reversing = direction.x + next.x === 0 && direction.y + next.y === 0;
  if (!reversing) queuedDirection = next;
}

function draw() {
  drawBoard();
  drawFood();
  drawSnake();
}

function drawBoard() {
  ctx.fillStyle = "#0b0f13";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
  ctx.lineWidth = 1;
  for (let i = 1; i < gridSize; i += 1) {
    const pos = i * cellSize;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, canvas.height);
    ctx.moveTo(0, pos);
    ctx.lineTo(canvas.width, pos);
    ctx.stroke();
  }
}

function drawFood() {
  const centerX = food.x * cellSize + cellSize / 2;
  const centerY = food.y * cellSize + cellSize / 2;
  const radius = food.points > 10 ? cellSize * 0.42 : cellSize * 0.34;

  ctx.shadowColor = food.color;
  ctx.shadowBlur = 20;
  ctx.fillStyle = food.color;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawSnake() {
  snake.forEach((part, index) => {
    const inset = index === 0 ? 3 : 4;
    const x = part.x * cellSize + inset;
    const y = part.y * cellSize + inset;
    const size = cellSize - inset * 2;

    const gradient = ctx.createLinearGradient(x, y, x + size, y + size);
    gradient.addColorStop(0, index === 0 ? "#f5fff8" : "#55f28a");
    gradient.addColorStop(1, index === 0 ? "#4fd4ff" : "#1fb968");

    ctx.fillStyle = gradient;
    ctx.shadowColor = index === 0 ? "#4fd4ff" : "#55f28a";
    ctx.shadowBlur = index === 0 ? 16 : 7;
    roundRect(ctx, x, y, size, size, 7);
    ctx.fill();
    ctx.shadowBlur = 0;

    if (index === 0) drawEyes(x, y, size);
  });
}

function drawEyes(x, y, size) {
  const eyeRadius = size * 0.09;
  const offsetX = direction.x * size * 0.18;
  const offsetY = direction.y * size * 0.18;
  const eyeA = { x: x + size * 0.35 + offsetX, y: y + size * 0.38 + offsetY };
  const eyeB = { x: x + size * 0.65 + offsetX, y: y + size * 0.38 + offsetY };

  ctx.fillStyle = "#06100b";
  ctx.beginPath();
  ctx.arc(eyeA.x, eyeA.y, eyeRadius, 0, Math.PI * 2);
  ctx.arc(eyeB.x, eyeB.y, eyeRadius, 0, Math.PI * 2);
  ctx.fill();
}

function drawFoodPreview() {
  previewCtx.clearRect(0, 0, preview.width, preview.height);
  previewCtx.fillStyle = "#11161d";
  roundRect(previewCtx, 0, 0, preview.width, preview.height, 8);
  previewCtx.fill();
  previewCtx.shadowColor = food.color;
  previewCtx.shadowBlur = 22;
  previewCtx.fillStyle = food.color;
  previewCtx.beginPath();
  previewCtx.arc(preview.width / 2, preview.height / 2, food.points > 10 ? 24 : 18, 0, Math.PI * 2);
  previewCtx.fill();
  previewCtx.shadowBlur = 0;
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function updateStats() {
  scoreEl.textContent = score;
  bestScoreEl.textContent = bestScore;
  speedEl.textContent = `${Math.max(1, Math.round((150 / tickRate) * 10) / 10)}x`;
}

function showOverlay(title, text) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  overlay.classList.add("is-visible");
}

function hideOverlay() {
  overlay.classList.remove("is-visible");
}

function playTone(frequency, duration) {
  if (muted) return;
  audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.frequency.value = frequency;
  oscillator.type = "triangle";
  gain.gain.setValueAtTime(0.08, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

document.addEventListener("keydown", (event) => {
  const keys = {
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
  };

  if (keys[event.code]) {
    event.preventDefault();
    setDirection(keys[event.code]);
  }

  if (event.code === "Space") {
    event.preventDefault();
    togglePause();
  }
});

document.querySelectorAll("[data-dir]").forEach((button) => {
  button.addEventListener("click", () => {
    setDirection(button.dataset.dir);
    if (!running && !gameOver) startGame();
  });
});

startButton.addEventListener("click", startGame);
pauseButton.addEventListener("click", togglePause);
restartButton.addEventListener("click", () => {
  resetGame();
  startGame();
});
muteButton.addEventListener("click", () => {
  muted = !muted;
  muteButton.classList.toggle("is-muted", muted);
  muteButton.querySelector("span").textContent = muted ? "×" : "♪";
});

resetGame();
