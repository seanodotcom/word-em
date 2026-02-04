import './style.css'
import { TableScene } from './scene/TableScene';
import { GameEngine } from './logic/GameEngine';

// DOM Elements
const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <canvas id="gameCanvas" class="absolute top-0 left-0 w-full h-full"></canvas>
  <div id="ui-layer" class="absolute top-0 left-0 w-full h-full pointer-events-none">
    <!-- Main Menu overlay -->
    <div id="main-menu" class="absolute inset-0 flex flex-col items-center justify-center bg-black/80 pointer-events-auto z-50">
        <h1 class="text-6xl font-serif text-amber-400 mb-8 drop-shadow-lg font-bold">Texas Word 'em</h1>
        <button id="btn-start" class="px-8 py-3 bg-green-700 hover:bg-green-600 text-white font-bold rounded-lg text-xl shadow-lg border border-green-500 transition cursor-pointer">Start Game</button>
    </div>

    <!-- HUD (Hidden by default) -->
    <div id="hud" class="hidden absolute inset-0 flex flex-col pointer-events-none p-4">
        <!-- Top Info -->
        <div class="flex justify-between items-start">
            <div class="bg-black/50 p-2 rounded text-white backdrop-blur">
                <div class="text-sm text-gray-400">Pot</div>
                <div id="pot-display" class="text-2xl font-bold text-yellow-400">0</div>
            </div>
            <div class="bg-black/50 p-2 rounded text-white backdrop-blur">
                <div class="text-sm text-gray-400">Phase</div>
                <div id="phase-display" class="text-xl font-bold">WAITING</div>
            </div>
        </div>

        <!-- Spacer -->
        <div class="flex-grow"></div>

        <!-- Bottom Controls -->
        <div class="flex flex-col items-center gap-4 pointer-events-auto pb-8">
             <div id="player-hand-display" class="flex gap-2">
                <!-- Hole Dice Placeholders -->
             </div>
             <div class="flex gap-4">
                <button id="btn-check" class="px-6 py-2 bg-blue-600 text-white rounded font-bold hover:bg-blue-500 cursor-pointer">Check</button>
                <button id="btn-bet" class="px-6 py-2 bg-yellow-600 text-white rounded font-bold hover:bg-yellow-500 cursor-pointer">Bet 10</button>
                <button id="btn-fold" class="px-6 py-2 bg-red-600 text-white rounded font-bold hover:bg-red-500 cursor-pointer">Fold</button>
             </div>
        </div>
    </div>
  </div>
`;

async function init() {
  const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
  const scene = new TableScene(canvas);
  const game = new GameEngine();

  // Start Animation Loop
  scene.animate();

  // UI Logic
  const menu = document.getElementById('main-menu')!;
  const hud = document.getElementById('hud')!;
  const startBtn = document.getElementById('btn-start')!;
  const potDisplay = document.getElementById('pot-display')!;
  const phaseDisplay = document.getElementById('phase-display')!;

  // State Tracking
  let lastHandSize = 0;
  let lastCommunitySize = 0;
  let lastPhase = '';

  // Animation State / Sequencer
  type AnimationStep =
    | { type: 'ROLL', dice: any[], isCommunity: boolean }
    | { type: 'WAIT_SETTLE', startTime?: number }
    | { type: 'DELAY', duration: number, startTime?: number }
    | { type: 'ORGANIZE' };

  let animationQueue: AnimationStep[] = [];
  let currentStep: AnimationStep | null = null;

  startBtn.addEventListener('click', () => {
    menu.classList.add('hidden');
    hud.classList.remove('hidden');

    // Init Game
    game.addPlayer('Human Player');
    game.addPlayer('Bot 1', true);
    game.initialize();

    updateUI(game);
  });

  // Main Loop
  setInterval(() => {
    if (game.currentPhase === 'SETUP') return;

    // 1. Logic Updates: Check for new dice and enqueue animations
    // Phase Change Detection
    if (game.currentPhase !== lastPhase) {
      if (game.currentPhase === 'ANTE') {
        scene.clearDice();
        lastHandSize = 0;
        lastCommunitySize = 0;
        animationQueue = [];
        currentStep = null;
      }
      lastPhase = game.currentPhase;
    }

    // Community Dice Roll Logic
    if (game.communityCards.length > lastCommunitySize) {
      const newDice = game.communityCards.slice(lastCommunitySize);
      // Wait for any previous animations? Or just append?
      // Sequence: Roll -> Wait Settle -> Wait 400ms -> Organize -> Wait 600ms
      animationQueue.push({ type: 'ROLL', dice: newDice, isCommunity: true });
      animationQueue.push({ type: 'WAIT_SETTLE' });
      animationQueue.push({ type: 'DELAY', duration: 400 });
      animationQueue.push({ type: 'ORGANIZE' });
      animationQueue.push({ type: 'DELAY', duration: 600 });

      lastCommunitySize = game.communityCards.length;
    }

    // Hand Dice Roll Logic
    const player = game.players[0];
    if (player && player.hand.length > lastHandSize) {
      const newDice = player.hand.slice(lastHandSize);
      animationQueue.push({ type: 'ROLL', dice: newDice, isCommunity: false });
      animationQueue.push({ type: 'WAIT_SETTLE' });
      animationQueue.push({ type: 'DELAY', duration: 400 });
      animationQueue.push({ type: 'ORGANIZE' });
      // No extra delay needed after player roll usually, but maybe for betting?

      lastHandSize = player.hand.length;
    }

    // 2. Animation Processor
    if (!currentStep && animationQueue.length > 0) {
      currentStep = animationQueue.shift()!;
    }

    if (currentStep) {
      switch (currentStep.type) {
        case 'ROLL':
          scene.rollDice(currentStep.dice, currentStep.isCommunity);
          currentStep = null; // Done immediately, next step will be WAIT_SETTLE
          break;

        case 'WAIT_SETTLE':
          // Check velocity
          if (scene.diceManager.isSettled()) {
            currentStep = null; // Ready for next
          }
          break;

        case 'DELAY':
          if (!currentStep.startTime) currentStep.startTime = Date.now();
          if (Date.now() - currentStep.startTime >= currentStep.duration) {
            currentStep = null;
          }
          break;

        case 'ORGANIZE':
          scene.organizeDice();
          currentStep = null;
          break;
      }
    }

    updateUI(game);
  }, 50); // Faster tick for smoother response

  // Button Listeners
  document.getElementById('btn-check')?.addEventListener('click', () => {
    game.advancePhase(); // Debug: Force Advance
  });
  document.getElementById('btn-bet')?.addEventListener('click', () => {
    game.advancePhase(); // Debug
  });
  document.getElementById('btn-fold')?.addEventListener('click', () => {
    game.startRound(); // Debug: Restart
  });

  function updateUI(g: GameEngine) {
    potDisplay.textContent = g.pot.toString();
    phaseDisplay.textContent = g.currentPhase;

    // Display Hand Text (Debug) - REMOVED as per user request (3D dice only)
    const handDiv = document.getElementById('player-hand-display')!;
    if (handDiv) handDiv.innerHTML = '';

    // const player = g.players[0];
    // if (player) {
    //   handDiv.innerHTML = player.hand.map(t => {
    //     // Get texture URL from scene dice manager
    //     const imgUrl = scene.diceManager.getDiceTextureURL(t.letter, t.value);
    //     return `<div class="w-16 h-16 rounded overflow-hidden border-2 border-amber-900 shadow-md transform hover:scale-110 transition">
    //             <img src="${imgUrl}" class="w-full h-full object-cover">
    //          </div>`;
    //   }).join('');
    // }
  }
}

init();
