/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { motion, AnimatePresence } from 'motion/react';
import { Trophy, RefreshCw, Play, Pause, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import { useEffect, useRef, useState, useCallback } from 'react';

// --- Constants ---
const GRID_SIZE = 20;
const INITIAL_SPEED = 150;
const MIN_SPEED = 60;
const SPEED_INCREMENT = 2;

type Point = { x: number; y: number };
type GameState = 'START' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [snake, setSnake] = useState<Point[]>([{ x: 10, y: 10 }]);
  const [food, setFood] = useState<Point>({ x: 15, y: 15 });
  const [direction, setDirection] = useState<Point>({ x: 0, y: -1 });
  const [gameState, setGameState] = useState<GameState>('START');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('snake-high-score');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [lastUpdateTime, setLastUpdateTime] = useState(0);
  const [speed, setSpeed] = useState(INITIAL_SPEED);

  const directionRef = useRef<Point>({ x: 0, y: -1 });
  const gameLoopRef = useRef<number | null>(null);
  const previousSnakeRef = useRef<Point[]>([{ x: 10, y: 10 }]);

  // --- Sound Effects --- (unchanged)
  const playSound = (freq: number) => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.1);
    } catch (e) {}
  };

  // --- Game Logic ---
  const generateFood = useCallback((currentSnake: Point[]): Point => {
    let newFood;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      if (!currentSnake.some(s => s.x === newFood.x && s.y === newFood.y)) break;
    }
    return newFood;
  }, []);

  const moveSnake = useCallback(() => {
    setSnake(prevSnake => {
      previousSnakeRef.current = [...prevSnake]; // Capture for interpolation
      const head = prevSnake[0];
      const newHead = {
        x: head.x + directionRef.current.x,
        y: head.y + directionRef.current.y,
      };

      if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
        setGameState('GAME_OVER');
        playSound(100);
        return prevSnake;
      }

      if (prevSnake.some(s => s.x === newHead.x && s.y === newHead.y)) {
        setGameState('GAME_OVER');
        playSound(100);
        return prevSnake;
      }

      const newSnake = [newHead, ...prevSnake];

      if (newHead.x === food.x && newHead.y === food.y) {
        setScore(s => s + 10);
        setFood(generateFood(newSnake));
        setSpeed(prev => Math.max(MIN_SPEED, prev - SPEED_INCREMENT));
        playSound(440);
        return newSnake;
      }

      newSnake.pop();
      return newSnake;
    });
  }, [food, generateFood]);

  const resetGame = () => {
    const initialSnake = [{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }];
    setSnake(initialSnake);
    previousSnakeRef.current = initialSnake;
    setFood({ x: 15, y: 15 });
    setDirection({ x: 0, y: -1 });
    directionRef.current = { x: 0, y: -1 };
    setScore(0);
    setSpeed(INITIAL_SPEED);
    setGameState('PLAYING');
    setLastUpdateTime(performance.now());
  };

  // --- Controls --- (unchanged)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'w', 'W'].includes(e.key) && directionRef.current.y !== 1) directionRef.current = { x: 0, y: -1 };
      else if (['ArrowDown', 's', 'S'].includes(e.key) && directionRef.current.y !== -1) directionRef.current = { x: 0, y: 1 };
      else if (['ArrowLeft', 'a', 'A'].includes(e.key) && directionRef.current.x !== 1) directionRef.current = { x: -1, y: 0 };
      else if (['ArrowRight', 'd', 'D'].includes(e.key) && directionRef.current.x !== -1) directionRef.current = { x: 1, y: 0 };
      else if (e.key === ' ' || e.key === 'p' || e.key === 'P') setGameState(prev => (prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev));
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // --- High Score Logic --- (unchanged)
  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('snake-high-score', score.toString());
    }
  }, [score, highScore]);

  // --- Animation Hook for Smooth Rendering ---
  const [renderProgress, setRenderProgress] = useState(0);

  useEffect(() => {
    let frameId: number;
    const animate = (time: number) => {
      if (gameState === 'PLAYING') {
        const timeSinceLastUpdate = time - lastUpdateTime;
        const progress = Math.min(timeSinceLastUpdate / speed, 1);
        setRenderProgress(progress);

        if (timeSinceLastUpdate > speed) {
          moveSnake();
          setLastUpdateTime(time);
        }
      }
      frameId = requestAnimationFrame(animate);
    };
    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [gameState, lastUpdateTime, speed, moveSnake]);

  // --- Rendering ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cellSize = canvas.width / GRID_SIZE;

    // Helper: Interpolate between two points
    const lerp = (v0: number, v1: number, t: number) => v0 + (v1 - v0) * t;

    // Clear background
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle Grid
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cellSize, 0); ctx.lineTo(i * cellSize, canvas.height); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cellSize); ctx.lineTo(canvas.width, i * cellSize); ctx.stroke();
    }

    // Draw Realistic Food (Sphere)
    const fx = food.x * cellSize + cellSize / 2;
    const fy = food.y * cellSize + cellSize / 2;
    const foodRadius = cellSize * 0.4;
    
    const foodGrad = ctx.createRadialGradient(fx - foodRadius/3, fy - foodRadius/3, foodRadius/10, fx, fy, foodRadius);
    foodGrad.addColorStop(0, '#ff7e7e'); // Highlight
    foodGrad.addColorStop(0.3, '#ef4444'); // Base
    foodGrad.addColorStop(1, '#7f1d1d'); // Shadow
    
    ctx.fillStyle = foodGrad;
    ctx.shadowBlur = 10; ctx.shadowColor = '#ef4444';
    ctx.beginPath();
    ctx.arc(fx, fy, foodRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Draw Smooth Snake
    const currentSnake = snake;
    const prevSnake = previousSnakeRef.current;
    
    // Ensure both arrays are comparable for the length of the shorter one (handling growth)
    const segmentsToDraw = Math.max(currentSnake.length, prevSnake.length);

    for (let i = segmentsToDraw - 1; i >= 0; i--) {
      const curr = currentSnake[i] || currentSnake[currentSnake.length - 1];
      const prev = prevSnake[i] || prevSnake[prevSnake.length - 1];

      // Interpolated Position
      const rx = lerp(prev.x, curr.x, renderProgress) * cellSize + cellSize / 2;
      const ry = lerp(prev.y, curr.y, renderProgress) * cellSize + cellSize / 2;

      // Organic Scale: Head is larger, Tail tapers
      const taperFactor = 1 - (i / segmentsToDraw) * 0.4;
      const radius = (cellSize / 2) * 0.85 * (i === 0 ? 1.1 : taperFactor);

      // Gradient for 3D rounded look
      const grad = ctx.createRadialGradient(rx - radius/2, ry - radius/2, 2, rx, ry, radius);
      if (i === 0) { // Head
        grad.addColorStop(0, '#86efac');
        grad.addColorStop(1, '#22c55e');
      } else { // Body
        grad.addColorStop(0, '#22c55e');
        grad.addColorStop(1, '#166534');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(rx, ry, radius, 0, Math.PI * 2);
      ctx.fill();

      // Individual segment "depth" shadow
      ctx.strokeStyle = 'rgba(0,0,0,0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Add Face to Head
      if (i === 0) {
        ctx.fillStyle = '#fff';
        const eyeSize = radius * 0.25;
        const offset = radius * 0.4;
        
        // Horizontal eyes regardless of direction for simplicity, or we could rotate
        ctx.beginPath();
        ctx.arc(rx - offset, ry - offset, eyeSize, 0, Math.PI * 2);
        ctx.arc(rx + offset, ry - offset, eyeSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(rx - offset, ry - offset, eyeSize/2, 0, Math.PI * 2);
        ctx.arc(rx + offset, ry - offset, eyeSize/2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [snake, food, renderProgress]);

  return (
    <div className="min-h-screen bg-[#020617] flex flex-col items-center justify-center p-4 font-mono text-slate-50 overflow-hidden relative">
      {/* Game Layout */}
      <div className="relative z-10 w-full max-w-2xl flex flex-col gap-8">
        
        {/* Header / Stats */}
        <div className="flex items-end justify-between border-b border-slate-800 pb-4">
          <div className="flex flex-col">
            <span className="text-xs uppercase tracking-widest text-slate-500">Engine v1.0</span>
            <h1 className="text-4xl font-bold tracking-tighter text-emerald-500">NEON SNAKE</h1>
          </div>
          
          <div className="flex gap-12 text-right">
            <div className="flex flex-col">
              <span className="text-xs uppercase tracking-widest text-slate-500">Score</span>
              <span className="text-3xl font-bold">{score.toString().padStart(4, '0')}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-xs uppercase tracking-widest text-slate-500">Best</span>
              <span className="text-3xl font-bold text-slate-400">{highScore.toString().padStart(4, '0')}</span>
            </div>
          </div>
        </div>

        {/* Game Container */}
        <div className="relative aspect-square w-full bg-[#0f172a] rounded-none border-4 border-[#1e293b] overflow-hidden shadow-[0_0_20px_rgba(34,197,94,0.05)]">
          <canvas
            ref={canvasRef}
            width={500}
            height={500}
            className="w-full h-full block"
          />

          {/* Overlays */}
          <AnimatePresence>
            {gameState === 'START' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-[#020617]/90 flex flex-col items-center justify-center p-8 text-center"
              >
                <motion.div
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                >
                  <h2 className="text-5xl font-black text-white mb-2 tracking-tighter italic uppercase">Initialize</h2>
                  <p className="text-slate-400 text-xs uppercase tracking-widest mb-8">Establish Neural Link</p>
                  
                  <button
                    onClick={resetGame}
                    className="px-10 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase tracking-widest transition-colors"
                  >
                    Load Core
                  </button>
                </motion.div>
              </motion.div>
            )}

            {gameState === 'GAME_OVER' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-[#020617]/95 flex flex-col items-center justify-center p-8 text-center"
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                >
                  <h2 className="text-6xl font-black text-white mb-2 italic tracking-tighter">SYSTEM FAILURE</h2>
                  <p className="text-slate-400 mb-8 uppercase tracking-widest text-sm">Collision Detected in Sector 7</p>
                  
                  <button
                    onClick={resetGame}
                    className="px-12 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase tracking-widest transition-colors"
                  >
                    Restart Core
                  </button>
                </motion.div>
              </motion.div>
            )}

            {gameState === 'PAUSED' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center"
              >
                <div className="bg-white text-black px-8 py-3 font-bold uppercase tracking-widest">
                  Paused
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer Controls / Info */}
        <footer className="w-full grid grid-cols-3 items-center border-t border-slate-800 pt-6">
          <div className="text-xs text-slate-500 uppercase tracking-widest">
            Status: <span className={`transition-colors ${gameState === 'PLAYING' ? 'text-emerald-500 animate-pulse' : 'text-slate-600'}`}>
              {gameState === 'PLAYING' ? 'Operational' : 'Offline'}
            </span>
          </div>
          
          <div className="flex justify-center gap-2">
            {['↑', '↓', '←', '→'].map(key => (
              <div key={key} className="w-8 h-8 border border-slate-700 flex items-center justify-center text-xs text-slate-400 uppercase">
                {key}
              </div>
            ))}
          </div>

          <div className="text-right text-xs text-slate-500 uppercase tracking-widest font-mono">
            Grid Res: {GRID_SIZE}x{GRID_SIZE}
          </div>
        </footer>
      </div>
    </div>
  );
}
