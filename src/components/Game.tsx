import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Heart, Diamond as DiamondIcon, Play, RotateCcw, ArrowRight } from 'lucide-react';

// --- Constants ---
const GRAVITY = 0.5;
const JUMP_FORCE = -12;
const MOVE_SPEED = 5;
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 500;
const PLAYER_WIDTH = 40;
const PLAYER_HEIGHT = 30;
const ENEMY_WIDTH = 35;
const ENEMY_HEIGHT = 35;
const DIAMOND_SIZE = 20;

// --- Types ---
interface Point {
  x: number;
  y: number;
}

interface Entity extends Point {
  width: number;
  height: number;
}

interface Player extends Entity {
  vx: number;
  vy: number;
  isJumping: boolean;
  isGrounded: boolean;
  facing: 'left' | 'right';
  isDead: boolean;
}

interface Enemy extends Entity {
  vx: number;
  patrolRange: number;
  startX: number;
  isDead: boolean;
}

interface Diamond extends Entity {
  collected: boolean;
}

interface Platform extends Entity {
  type: 'ground' | 'platform';
}

interface Level {
  platforms: Platform[];
  enemies: Enemy[];
  diamonds: Diamond[];
  goal: Entity;
  pointsToNext: number;
}

// --- Levels Data ---
const LEVELS: Level[] = [
  {
    platforms: [
      { x: 0, y: 450, width: 2000, height: 50, type: 'ground' },
      { x: 300, y: 350, width: 150, height: 20, type: 'platform' },
      { x: 550, y: 250, width: 150, height: 20, type: 'platform' },
      { x: 800, y: 350, width: 150, height: 20, type: 'platform' },
      { x: 1100, y: 250, width: 200, height: 20, type: 'platform' },
    ],
    enemies: [
      { x: 400, y: 415, width: ENEMY_WIDTH, height: ENEMY_HEIGHT, vx: 2, patrolRange: 100, startX: 400, isDead: false },
      { x: 850, y: 315, width: ENEMY_WIDTH, height: ENEMY_HEIGHT, vx: 2, patrolRange: 50, startX: 850, isDead: false },
    ],
    diamonds: [
      { x: 350, y: 310, width: DIAMOND_SIZE, height: DIAMOND_SIZE, collected: false },
      { x: 600, y: 210, width: DIAMOND_SIZE, height: DIAMOND_SIZE, collected: false },
      { x: 850, y: 310, width: DIAMOND_SIZE, height: DIAMOND_SIZE, collected: false },
      { x: 1150, y: 210, width: DIAMOND_SIZE, height: DIAMOND_SIZE, collected: false },
    ],
    goal: { x: 1800, y: 350, width: 60, height: 100 },
    pointsToNext: 3,
  },
  {
    platforms: [
      { x: 0, y: 450, width: 2500, height: 50, type: 'ground' },
      { x: 200, y: 350, width: 100, height: 20, type: 'platform' },
      { x: 400, y: 250, width: 100, height: 20, type: 'platform' },
      { x: 600, y: 150, width: 100, height: 20, type: 'platform' },
      { x: 850, y: 250, width: 150, height: 20, type: 'platform' },
      { x: 1100, y: 350, width: 150, height: 20, type: 'platform' },
      { x: 1350, y: 200, width: 150, height: 20, type: 'platform' },
      { x: 1600, y: 300, width: 150, height: 20, type: 'platform' },
    ],
    enemies: [
      { x: 500, y: 415, width: ENEMY_WIDTH, height: ENEMY_HEIGHT, vx: 3, patrolRange: 150, startX: 500, isDead: false },
      { x: 900, y: 215, width: ENEMY_WIDTH, height: ENEMY_HEIGHT, vx: 2, patrolRange: 60, startX: 900, isDead: false },
      { x: 1400, y: 165, width: ENEMY_WIDTH, height: ENEMY_HEIGHT, vx: 4, patrolRange: 70, startX: 1400, isDead: false },
    ],
    diamonds: [
      { x: 420, y: 210, width: DIAMOND_SIZE, height: DIAMOND_SIZE, collected: false },
      { x: 620, y: 110, width: DIAMOND_SIZE, height: DIAMOND_SIZE, collected: false },
      { x: 900, y: 210, width: DIAMOND_SIZE, height: DIAMOND_SIZE, collected: false },
      { x: 1150, y: 310, width: DIAMOND_SIZE, height: DIAMOND_SIZE, collected: false },
      { x: 1400, y: 160, width: DIAMOND_SIZE, height: DIAMOND_SIZE, collected: false },
    ],
    goal: { x: 2300, y: 350, width: 60, height: 100 },
    pointsToNext: 4,
  }
];

export const Game: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'gameOver' | 'levelWin' | 'gameWin'>('menu');
  const [currentLevelIdx, setCurrentLevelIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [levelScore, setLevelScore] = useState(0);
  const [cameraX, setCameraX] = useState(0);

  // Game objects refs to avoid re-renders
  const playerRef = useRef<Player>({
    x: 50, y: 400, width: PLAYER_WIDTH, height: PLAYER_HEIGHT,
    vx: 0, vy: 0, isJumping: false, isGrounded: false, facing: 'right', isDead: false
  });
  const levelRef = useRef<Level>(JSON.parse(JSON.stringify(LEVELS[0])));
  const keysRef = useRef<{ [key: string]: boolean }>({});

  const resetPlayer = (x = 50, y = 400) => {
    playerRef.current = {
      ...playerRef.current,
      x, y, vx: 0, vy: 0, isJumping: false, isGrounded: false, isDead: false
    };
  };

  const startLevel = (idx: number) => {
    setCurrentLevelIdx(idx);
    levelRef.current = JSON.parse(JSON.stringify(LEVELS[idx]));
    resetPlayer();
    setLevelScore(0);
    setCameraX(0);
    setGameState('playing');
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { keysRef.current[e.code] = true; };
    const handleKeyUp = (e: KeyboardEvent) => { keysRef.current[e.code] = false; };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  useEffect(() => {
    if (gameState !== 'playing') return;

    let animationFrameId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const update = () => {
      const player = playerRef.current;
      const level = levelRef.current;

      if (player.isDead) {
        setGameState('gameOver');
        return;
      }

      // --- Input ---
      if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) {
        player.vx = -MOVE_SPEED;
        player.facing = 'left';
      } else if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) {
        player.vx = MOVE_SPEED;
        player.facing = 'right';
      } else {
        player.vx = 0;
      }

      if ((keysRef.current['Space'] || keysRef.current['ArrowUp'] || keysRef.current['KeyW']) && player.isGrounded) {
        player.vy = JUMP_FORCE;
        player.isGrounded = false;
        player.isJumping = true;
      }

      // --- Physics ---
      player.vy += GRAVITY;
      player.x += player.vx;
      player.y += player.vy;

      // --- Collisions ---
      player.isGrounded = false;
      level.platforms.forEach(plat => {
        if (
          player.x < plat.x + plat.width &&
          player.x + player.width > plat.x &&
          player.y < plat.y + plat.height &&
          player.y + player.height > plat.y
        ) {
          // Collision from top
          if (player.vy > 0 && player.y + player.height - player.vy <= plat.y) {
            player.y = plat.y - player.height;
            player.vy = 0;
            player.isGrounded = true;
            player.isJumping = false;
          }
          // Collision from bottom
          else if (player.vy < 0 && player.y - player.vy >= plat.y + plat.height) {
            player.y = plat.y + plat.height;
            player.vy = 0;
          }
          // Side collisions
          else if (player.vx > 0) {
            player.x = plat.x - player.width;
          } else if (player.vx < 0) {
            player.x = plat.x + plat.width;
          }
        }
      });

      // --- Enemies ---
      level.enemies.forEach(enemy => {
        if (enemy.isDead) return;

        // Patrol
        enemy.x += enemy.vx;
        if (Math.abs(enemy.x - enemy.startX) > enemy.patrolRange) {
          enemy.vx *= -1;
        }

        // Collision with player
        if (
          player.x < enemy.x + enemy.width &&
          player.x + player.width > enemy.x &&
          player.y < enemy.y + enemy.height &&
          player.y + player.height > enemy.y
        ) {
          // Jump on head
          if (player.vy > 0 && player.y + player.height - player.vy <= enemy.y + 10) {
            enemy.isDead = true;
            player.vy = JUMP_FORCE / 1.5; // Bounce
          } else {
            player.isDead = true;
          }
        }
      });

      // --- Diamonds ---
      level.diamonds.forEach(diamond => {
        if (!diamond.collected &&
          player.x < diamond.x + diamond.width &&
          player.x + player.width > diamond.x &&
          player.y < diamond.y + diamond.height &&
          player.y + player.height > diamond.y
        ) {
          diamond.collected = true;
          setLevelScore(prev => prev + 1);
          setScore(prev => prev + 1);
        }
      });

      // --- Goal ---
      if (
        player.x < level.goal.x + level.goal.width &&
        player.x + player.width > level.goal.x &&
        player.y < level.goal.y + level.goal.height &&
        player.y + player.height > level.goal.y
      ) {
        if (levelScore >= level.pointsToNext) {
          if (currentLevelIdx === LEVELS.length - 1) {
            setGameState('gameWin');
          } else {
            setGameState('levelWin');
          }
          return;
        }
      }

      // --- Camera ---
      const targetCameraX = Math.max(0, player.x - CANVAS_WIDTH / 2);
      setCameraX(targetCameraX);

      // --- Bounds ---
      if (player.x < 0) player.x = 0;
      if (player.y > CANVAS_HEIGHT) player.isDead = true;

      draw();
      animationFrameId = requestAnimationFrame(update);
    };

    const draw = () => {
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      ctx.save();
      ctx.translate(-cameraX, 0);

      const level = levelRef.current;
      const player = playerRef.current;

      // Draw Background (simple gradient + clouds)
      const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      gradient.addColorStop(0, '#0F172A'); // Darker top
      gradient.addColorStop(1, '#1E293B'); // Lighter bottom
      ctx.fillStyle = gradient;
      ctx.fillRect(cameraX, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Draw some simple stars/dots in the background
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      for (let i = 0; i < 50; i++) {
        const x = (i * 137.5) % 2000;
        const y = (i * 123.4) % CANVAS_HEIGHT;
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Goal
      ctx.fillStyle = levelScore >= level.pointsToNext ? '#10B981' : '#475569';
      ctx.shadowBlur = levelScore >= level.pointsToNext ? 20 : 0;
      ctx.shadowColor = '#10B981';
      ctx.fillRect(level.goal.x, level.goal.y, level.goal.width, level.goal.height);
      ctx.shadowBlur = 0;

      ctx.fillStyle = 'white';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(levelScore >= level.pointsToNext ? 'EXIT OPEN' : `${level.pointsToNext - levelScore} DIAMONDS NEEDED`, level.goal.x + level.goal.width / 2, level.goal.y - 20);

      // Draw Platforms
      level.platforms.forEach(plat => {
        // Platform body
        ctx.fillStyle = plat.type === 'ground' ? '#334155' : '#475569';
        ctx.fillRect(plat.x, plat.y, plat.width, plat.height);
        
        // Grass top
        ctx.fillStyle = plat.type === 'ground' ? '#F97316' : '#F97316'; // Orange grass for fox theme
        ctx.fillRect(plat.x, plat.y, plat.width, 6);
        
        // Detail lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.strokeRect(plat.x, plat.y, plat.width, plat.height);
      });

      // Draw Diamonds
      level.diamonds.forEach(diamond => {
        if (diamond.collected) return;
        ctx.save();
        ctx.translate(diamond.x + diamond.width / 2, diamond.y + diamond.height / 2);
        const float = Math.sin(Date.now() / 200) * 5;
        ctx.translate(0, float);
        
        ctx.fillStyle = '#22D3EE';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#22D3EE';
        ctx.beginPath();
        ctx.moveTo(0, -diamond.height / 2);
        ctx.lineTo(diamond.width / 2, 0);
        ctx.lineTo(0, diamond.height / 2);
        ctx.lineTo(-diamond.width / 2, 0);
        ctx.closePath();
        ctx.fill();
        
        ctx.fillStyle = 'white';
        ctx.fillRect(-4, -4, 3, 3);
        ctx.restore();
      });

      // Draw Enemies
      level.enemies.forEach(enemy => {
        if (enemy.isDead) return;
        ctx.fillStyle = '#8B5CF6';
        ctx.beginPath();
        ctx.roundRect(enemy.x, enemy.y, enemy.width, enemy.height, 8);
        ctx.fill();
        
        // Eyes
        ctx.fillStyle = 'white';
        const eyeOffset = enemy.vx > 0 ? 20 : 5;
        ctx.fillRect(enemy.x + eyeOffset, enemy.y + 10, 8, 8);
        ctx.fillStyle = 'black';
        ctx.fillRect(enemy.x + eyeOffset + (enemy.vx > 0 ? 4 : 2), enemy.y + 12, 3, 3);
        
        // Spikes
        ctx.fillStyle = '#4C1D95';
        ctx.beginPath();
        ctx.moveTo(enemy.x + 5, enemy.y);
        ctx.lineTo(enemy.x + 10, enemy.y - 5);
        ctx.lineTo(enemy.x + 15, enemy.y);
        ctx.fill();
      });

      // Draw Player (Fox)
      ctx.save();
      ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
      if (player.facing === 'left') ctx.scale(-1, 1);
      
      // Body
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.roundRect(-player.width / 2, -player.height / 2, player.width, player.height, 10);
      ctx.fill();
      
      // Tail
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.ellipse(-player.width / 2 - 5, 0, 15, 8, Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'white';
      ctx.beginPath();
      ctx.ellipse(-player.width / 2 - 15, -5, 8, 5, Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();
      
      // Head
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.roundRect(player.width / 2 - 15, -player.height / 2 - 10, 20, 20, 8);
      ctx.fill();
      
      // Ears
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(player.width / 2 - 10, -player.height / 2 - 10);
      ctx.lineTo(player.width / 2 - 5, -player.height / 2 - 20);
      ctx.lineTo(player.width / 2, -player.height / 2 - 10);
      ctx.fill();
      
      // Eye
      ctx.fillStyle = 'black';
      ctx.beginPath();
      ctx.arc(player.width / 2, -player.height / 2, 2, 0, Math.PI * 2);
      ctx.fill();
      
      // Legs (simple animation)
      const legOffset = Math.sin(Date.now() / 100) * 5 * (player.vx !== 0 ? 1 : 0);
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      // Front leg
      ctx.beginPath();
      ctx.moveTo(player.width / 2 - 10, player.height / 2);
      ctx.lineTo(player.width / 2 - 10 + legOffset, player.height / 2 + 8);
      ctx.stroke();
      // Back leg
      ctx.beginPath();
      ctx.moveTo(-player.width / 2 + 10, player.height / 2);
      ctx.lineTo(-player.width / 2 + 10 - legOffset, player.height / 2 + 8);
      ctx.stroke();

      ctx.restore();

      ctx.restore();
    };

    animationFrameId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animationFrameId);
  }, [gameState, currentLevelIdx, levelScore]);

  return (
    <div className="relative w-full h-screen bg-slate-900 flex flex-col items-center justify-center overflow-hidden font-sans">
      {/* Game UI Overlay */}
      <div className="absolute top-4 left-4 right-4 flex justify-between items-start z-10 pointer-events-none">
        <div className="flex gap-4">
          <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-3 flex items-center gap-3 shadow-xl">
            <div className="w-10 h-10 rounded-full bg-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/20">
              <Trophy className="text-white w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-white/50 font-bold">Total Score</p>
              <p className="text-xl font-black text-white leading-none">{score}</p>
            </div>
          </div>
          <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-3 flex items-center gap-3 shadow-xl">
            <div className="w-10 h-10 rounded-full bg-cyan-500 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <DiamondIcon className="text-white w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-white/50 font-bold">Level {currentLevelIdx + 1}</p>
              <p className="text-xl font-black text-white leading-none">{levelScore} / {levelRef.current.pointsToNext}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Canvas Container */}
      <div className="relative border-8 border-slate-800 rounded-3xl shadow-2xl overflow-hidden bg-slate-200">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="block"
        />

        {/* Screens Overlay */}
        <AnimatePresence>
          {gameState === 'menu' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/90 backdrop-blur-sm flex flex-col items-center justify-center text-center p-8"
            >
              <motion.div
                initial={{ y: -20 }}
                animate={{ y: 0 }}
                className="mb-8"
              >
                <h1 className="text-6xl font-black text-white mb-2 tracking-tighter italic">FOX ESCAPE</h1>
                <p className="text-orange-400 font-bold uppercase tracking-[0.3em] text-sm">Parkour Adventure</p>
              </motion.div>
              
              <div className="grid grid-cols-1 gap-4 w-full max-w-xs">
                <button
                  onClick={() => startLevel(0)}
                  className="group relative bg-orange-500 hover:bg-orange-400 text-white font-black py-4 px-8 rounded-2xl transition-all flex items-center justify-center gap-3 shadow-lg shadow-orange-500/20"
                >
                  <Play className="w-6 h-6 fill-current" />
                  <span className="text-xl">START GAME</span>
                </button>
                
                <div className="mt-8 text-white/40 text-xs font-medium space-y-2">
                  <p>ARROW KEYS or WASD to move & jump</p>
                  <p>Collect diamonds to unlock the exit</p>
                  <p>Jump on enemies to defeat them</p>
                </div>
              </div>
            </motion.div>
          )}

          {gameState === 'gameOver' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute inset-0 bg-red-950/90 backdrop-blur-md flex flex-col items-center justify-center text-center p-8"
            >
              <h2 className="text-5xl font-black text-white mb-2 tracking-tighter">GAME OVER</h2>
              <p className="text-red-400 font-bold mb-8">The fox was caught!</p>
              <button
                onClick={() => startLevel(currentLevelIdx)}
                className="bg-white text-red-950 font-black py-4 px-8 rounded-2xl hover:bg-red-100 transition-all flex items-center gap-3"
              >
                <RotateCcw className="w-5 h-5" />
                TRY AGAIN
              </button>
            </motion.div>
          )}

          {gameState === 'levelWin' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute inset-0 bg-emerald-950/90 backdrop-blur-md flex flex-col items-center justify-center text-center p-8"
            >
              <div className="w-20 h-20 bg-emerald-500 rounded-full flex items-center justify-center mb-6 shadow-lg shadow-emerald-500/40">
                <Trophy className="text-white w-10 h-10" />
              </div>
              <h2 className="text-5xl font-black text-white mb-2 tracking-tighter">LEVEL COMPLETE!</h2>
              <p className="text-emerald-400 font-bold mb-8">You found the exit!</p>
              <button
                onClick={() => startLevel(currentLevelIdx + 1)}
                className="bg-white text-emerald-950 font-black py-4 px-8 rounded-2xl hover:bg-emerald-50 transition-all flex items-center gap-3"
              >
                NEXT LEVEL
                <ArrowRight className="w-5 h-5" />
              </button>
            </motion.div>
          )}

          {gameState === 'gameWin' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 bg-cyan-950/90 backdrop-blur-md flex flex-col items-center justify-center text-center p-8"
            >
              <motion.div
                animate={{ rotate: [0, 10, -10, 0] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="w-24 h-24 bg-cyan-500 rounded-full flex items-center justify-center mb-6 shadow-lg shadow-cyan-500/40"
              >
                <Trophy className="text-white w-12 h-12" />
              </motion.div>
              <h2 className="text-6xl font-black text-white mb-2 tracking-tighter italic">VICTORY!</h2>
              <p className="text-cyan-400 font-bold mb-4 uppercase tracking-widest">You escaped the park!</p>
              <div className="bg-white/10 p-4 rounded-2xl mb-8">
                <p className="text-white/60 text-sm font-bold uppercase mb-1">Final Score</p>
                <p className="text-4xl font-black text-white">{score}</p>
              </div>
              <button
                onClick={() => {
                  setScore(0);
                  startLevel(0);
                }}
                className="bg-cyan-500 text-white font-black py-4 px-8 rounded-2xl hover:bg-cyan-400 transition-all"
              >
                PLAY AGAIN
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer Controls Info */}
      <div className="mt-8 flex gap-8 text-white/30 text-[10px] font-black tracking-[0.2em] uppercase">
        <div className="flex items-center gap-2">
          <span className="px-2 py-1 bg-white/10 rounded border border-white/10">ARROWS</span>
          <span>MOVE</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-1 bg-white/10 rounded border border-white/10">SPACE</span>
          <span>JUMP</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-1 bg-white/10 rounded border border-white/10">ESC</span>
          <span>PAUSE</span>
        </div>
      </div>
    </div>
  );
};
