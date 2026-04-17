/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, Trophy, Gamepad2, Disc3 } from 'lucide-react';

// --- Track Data ---
const TRACKS = [
  {
    id: 1,
    title: "Neural Override - AI Synthetic Mk-I",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
  },
  {
    id: 2,
    title: "Cyber Grid - DeepLearning Audio",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
  },
  {
    id: 3,
    title: "Neon Pulse - Generative Synthwave",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
  }
];

// --- Game Constants ---
const GRID_SIZE = 20;
const INITIAL_SNAKE = [
  { x: 10, y: 10 },
  { x: 10, y: 11 },
  { x: 10, y: 12 },
];
const INITIAL_DIRECTION = { x: 0, y: -1 };
const INITIAL_SPEED = 150;

type Point = { x: number; y: number };

// Helper to generate food coordinates not on the snake
const generateFood = (snake: Point[]): Point => {
  let newFood: Point;
  while (true) {
    newFood = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };
    const isOnSnake = snake.some((segment) => segment.x === newFood.x && segment.y === newFood.y);
    if (!isOnSnake) break;
  }
  return newFood;
};

export default function App() {
  // --- Game State ---
  const [snake, setSnake] = useState<Point[]>(INITIAL_SNAKE);
  const [direction, setDirection] = useState<Point>(INITIAL_DIRECTION);
  const [food, setFood] = useState<Point>({ x: 5, y: 5 });
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [isGamePaused, setIsGamePaused] = useState(false);
  const [gameSpeed, setGameSpeed] = useState(INITIAL_SPEED);
  
  // Refs for game loop state avoiding stale closures
  const directionRef = useRef<Point>(INITIAL_DIRECTION);
  const snakeRef = useRef<Point[]>(INITIAL_SNAKE);
  const gameLoopRef = useRef<number | null>(null);

  // --- Audio State ---
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Init food on mount
  useEffect(() => {
    setFood(generateFood(INITIAL_SNAKE));
  }, []);

  // Sync refs
  useEffect(() => { directionRef.current = direction; }, [direction]);
  useEffect(() => { snakeRef.current = snake; }, [snake]);

  // --- Audio Setup ---
  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch(error => {
            if (error.name === 'NotAllowedError') {
              // Pause the UI if auto-play is blocked by the browser
              setIsPlaying(false);
            } else if (error.name !== 'AbortError') {
              // Ignore AbortError caused by rapid track switching
              console.error('Audio playback error:', error);
            }
          });
        }
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, currentTrackIndex]);

  const handleTrackEnd = () => {
    setCurrentTrackIndex((prev) => (prev + 1) % TRACKS.length);
  };

  const togglePlay = () => setIsPlaying(!isPlaying);
  const nextTrack = () => setCurrentTrackIndex((prev) => (prev + 1) % TRACKS.length);
  const prevTrack = () => setCurrentTrackIndex((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);
  const toggleMute = () => setIsMuted(!isMuted);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
    }
  }, [isMuted]);

  // --- Game Logic ---
  const resetGame = () => {
    setSnake(INITIAL_SNAKE);
    setDirection(INITIAL_DIRECTION);
    directionRef.current = INITIAL_DIRECTION;
    setScore(0);
    setGameOver(false);
    setIsGamePaused(false);
    setFood(generateFood(INITIAL_SNAKE));
  };

  const gameTick = useCallback(() => {
    if (gameOver || isGamePaused) return;

    const currentSnake = [...snakeRef.current];
    const head = currentSnake[0];
    const currentDir = directionRef.current;

    const newHead = { x: head.x + currentDir.x, y: head.y + currentDir.y };

    // Collision Check (Wall)
    if (
      newHead.x < 0 ||
      newHead.x >= GRID_SIZE ||
      newHead.y < 0 ||
      newHead.y >= GRID_SIZE
    ) {
      setGameOver(true);
      if (score > highScore) setHighScore(score);
      return;
    }

    // Collision Check (Self)
    if (currentSnake.some((segment) => segment.x === newHead.x && segment.y === newHead.y)) {
      setGameOver(true);
      if (score > highScore) setHighScore(score);
      return;
    }

    currentSnake.unshift(newHead);

    // Food Check
    if (newHead.x === food.x && newHead.y === food.y) {
      setScore((s) => s + 10);
      setFood(generateFood(currentSnake));
    } else {
      currentSnake.pop();
    }

    setSnake(currentSnake);
  }, [gameOver, isGamePaused, food, score, highScore]);

  // Game Loop Interval
  useEffect(() => {
    gameLoopRef.current = window.setInterval(gameTick, gameSpeed);
    return () => {
      if (gameLoopRef.current) window.clearInterval(gameLoopRef.current);
    };
  }, [gameTick, gameSpeed]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Prevent scrolling when playing with arrow keys
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
        e.preventDefault();
      }

      if (gameOver) {
        if (e.key === "Enter") resetGame();
        return;
      }

      const currentDir = directionRef.current;
      switch (e.key) {
        case "ArrowUp":
        case "w":
        case "W":
          if (currentDir.y !== 1) setDirection({ x: 0, y: -1 });
          break;
        case "ArrowDown":
        case "s":
        case "S":
          if (currentDir.y !== -1) setDirection({ x: 0, y: 1 });
          break;
        case "ArrowLeft":
        case "a":
        case "A":
          if (currentDir.x !== 1) setDirection({ x: -1, y: 0 });
          break;
        case "ArrowRight":
        case "d":
        case "D":
          if (currentDir.x !== -1) setDirection({ x: 1, y: 0 });
          break;
        case " ":
        case "Escape":
          setIsGamePaused((p) => !p);
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gameOver]);

  // --- Render ---
  return (
    <div className="min-h-screen font-sans flex flex-col items-center justify-center p-4 selection:bg-[#ff007f] selection:text-white bg-[#050505] text-[#ffffff]">
      
      <div className="w-full max-w-[1024px] h-[768px] max-h-full flex flex-col">
        
        {/* Header / HUD */}
        <header className="flex justify-between items-baseline mb-6 shrink-0 w-full">
          <h1 className="text-[32px] font-black tracking-tighter uppercase bg-gradient-to-r from-[#00f2ff] to-[#ff007f] bg-clip-text text-transparent flex items-center gap-3">
            <Gamepad2 className="w-8 h-8 text-[#00f2ff]" />
            CYBER_SERPENT
          </h1>
          <div className="font-mono text-[#888888] text-xs">V 2.0.4 - ACTIVE_SESSION</div>
        </header>

        {/* Main Content Area: Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr_280px] lg:grid-rows-[1fr_180px] gap-5 flex-1 w-full min-h-0">
          
          {/* STATS (Row 1, Col 1) */}
          <div className="bg-[#111111] border border-white/10 rounded-[20px] p-6 lg:row-start-1 lg:col-start-1 flex flex-col justify-center">
            <div className="mb-5">
              <div className="text-[10px] uppercase text-[#888888] mb-1 tracking-[2px] font-sans">Highest Score</div>
              <div className="text-[48px] font-[800] font-mono text-[#ff007f] leading-none">{highScore.toString().padStart(6, '0')}</div>
            </div>
            <div className="mb-8">
              <div className="text-[10px] uppercase text-[#888888] mb-1 tracking-[2px] font-sans">Pixels Consumed</div>
              <div className="text-[18px] font-semibold font-mono">{Math.floor(score / 10).toString()}</div>
            </div>
            
            {/* Speed Control */}
            <div className="mt-auto border-t border-white/5 pt-4">
              <div className="flex justify-between items-end mb-3">
                <div className="text-[10px] uppercase text-[#888888] tracking-[2px] font-sans">Game Speed</div>
                <div className="text-[12px] font-mono text-[#00f2ff]">
                  {Math.round(((350 - gameSpeed) / 250) * 100)}%
                </div>
              </div>
              <input 
                type="range" 
                min="50" 
                max="300" 
                step="5"
                value={350 - gameSpeed}
                onChange={(e) => setGameSpeed(350 - Number(e.target.value))}
                className="w-full h-1 bg-[#222] rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:bg-[#00f2ff] [&::-webkit-slider-thumb]:rounded-sm [&::-webkit-slider-thumb]:shadow-[0_0_10px_#00f2ff] focus:outline-none focus:ring-1 focus:ring-[#00f2ff]/50"
              />
              <div className="flex justify-between text-[8px] text-[#555] font-mono mt-2 uppercase">
                <span>Slow</span>
                <span>Fast</span>
              </div>
            </div>
          </div>

          {/* KEY HINTS (Row 2, Col 1) */}
          <div className="bg-[#111111] border border-white/10 rounded-[20px] p-6 lg:row-start-2 lg:col-start-1 font-mono text-[11px] text-[#888888] overflow-hidden flex flex-col justify-center">
               <div className="text-[10px] uppercase text-[#888888] mb-4 tracking-[2px] font-sans">Control Mapping</div>
               <div className="flex justify-between items-center border-b border-white/5 pb-2 mb-2">
                 <span>Move Up</span>
                 <span className="bg-[#222] px-2 py-[2px] rounded text-white border border-[#333]">W</span>
               </div>
               <div className="flex justify-between items-center border-b border-white/5 pb-2 mb-2">
                 <span>Move Down</span>
                 <span className="bg-[#222] px-2 py-[2px] rounded text-white border border-[#333]">S</span>
               </div>
               <div className="flex justify-between items-center border-b border-white/5 pb-2 mb-2">
                 <span>Pause</span>
                 <span className="bg-[#222] px-2 py-[2px] rounded text-white border border-[#333]">ESC</span>
               </div>
               <div className="flex justify-between items-center">
                 <span>Restart</span>
                 <span className="bg-[#222] px-2 py-[2px] rounded text-white border border-[#333]">ENTER</span>
               </div>
          </div>

          {/* GAME VIEWPORT (Row 1-2, Col 2) */}
          <div className="bg-[radial-gradient(circle_at_center,#1a1a1a_0%,#050505_100%)] border-2 border-[#00f2ff] shadow-[0_0_30px_rgba(0,242,255,0.15)] rounded-[20px] p-6 lg:row-span-2 lg:col-start-2 flex flex-col items-center justify-center relative overflow-hidden">
              
              <div 
                className="relative bg-black/50 overflow-hidden border border-[#00f2ff]/20"
                style={{ 
                  width: '400px', 
                  height: '400px',
                  // grid
                  backgroundImage: 'linear-gradient(rgba(0, 242, 255, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 242, 255, 0.05) 1px, transparent 1px)',
                  backgroundSize: '20px 20px'
                }}
              >
                {/* Food */}
                <div 
                  className="absolute bg-[#ff007f] rounded-full shadow-[0_0_15px_#ff007f]"
                  style={{
                    width: '18px',
                    height: '18px',
                    left: `${food.x * 20 + 1}px`,
                    top: `${food.y * 20 + 1}px`,
                  }}
                />

                {/* Snake */}
                {snake.map((segment, idx) => {
                  return (
                    <div
                      key={`${segment.x}-${segment.y}-${idx}`}
                      className="absolute rounded-[2px] bg-[#39ff14] shadow-[0_0_10px_#39ff14]"
                      style={{
                        width: '18px',
                        height: '18px',
                        left: `${segment.x * 20 + 1}px`,
                        top: `${segment.y * 20 + 1}px`,
                      }}
                    />
                  );
                })}

                {/* Overlays */}
                {gameOver && (
                  <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center backdrop-blur-sm z-20">
                    <h2 className="text-4xl font-black text-[#ff007f] mb-4 tracking-wider" style={{textShadow: '0 0 10px #ff007f'}}>GAME OVER</h2>
                    <p className="text-[#00f2ff] mb-6 font-mono font-bold text-xl">Final Score: {score}</p>
                    <button 
                      onClick={resetGame}
                      className="px-6 py-2 border border-[#00f2ff]/50 bg-[#00f2ff]/10 text-[#00f2ff] font-bold uppercase tracking-widest hover:bg-[#00f2ff] hover:text-black transition-colors rounded-lg shadow-[0_0_15px_rgba(0,242,255,0.2)]"
                    >
                      Restart (Enter)
                    </button>
                  </div>
                )}
                
                {(!gameOver && isGamePaused) && (
                  <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center backdrop-blur-sm z-20">
                    <h2 className="text-3xl font-black text-[#00f2ff] mb-4 tracking-wider" style={{textShadow: '0 0 10px #00f2ff'}}>PAUSED</h2>
                    <p className="text-[#888888] font-mono text-sm">(Press Space or Esc to resume)</p>
                  </div>
                )}

                {(!gameOver && score === 0 && snake.length === INITIAL_SNAKE.length && direction.x === 0 && direction.y === -1 && !isGamePaused) && (
                  <div className="absolute bottom-4 left-0 right-0 text-center text-[#00f2ff]/50 font-mono text-sm animate-pulse pointer-events-none">
                    Use W/A/S/D or Arrows to move
                  </div>
                )}
              </div>

              <div className="mt-8 text-center hidden lg:block">
                  <div className="text-[48px] font-[800] font-mono text-[#00f2ff] leading-none">{score.toString().padStart(6, '0')}</div>
                  <div className="text-[12px] uppercase tracking-[2px] text-[#888888] mt-2">Current Points</div>
              </div>
          </div>

          {/* MUSIC PLAYER (Row 1, Col 3) */}
          <div className="bg-[#111111] border border-white/10 rounded-[20px] p-6 lg:row-start-1 lg:col-start-3 relative overflow-hidden flex flex-col">
              <div className="text-[10px] uppercase tracking-[1px] text-[#ff007f] mb-2 font-mono flex justify-between items-center">
                 <span>System Audio // {String(currentTrackIndex + 1).padStart(2, '0')}</span>
                 <Disc3 className={`w-4 h-4 text-[#ff007f] ${isPlaying ? 'animate-[spin_4s_linear_infinite]' : ''}`} />
              </div>
              <div className="text-[20px] font-bold mb-1 truncate">{TRACKS[currentTrackIndex].title}</div>
              <div className="text-[#888888] text-[14px] mb-6">AI Synthesis Engine</div>
              
              {/* Progress Mock */}
              <div className="h-[2px] w-full bg-[#333] mb-2 relative">
                <div className="h-full bg-[#00f2ff] transition-all duration-300" style={{ width: isPlaying ? '45%' : '10%' }}></div>
              </div>
              <div className="flex justify-between text-[10px] text-[#888888] font-mono mb-6">
                  <span>01:42</span>
                  <span>03:20</span>
              </div>

              {/* Controls */}
              <div className="flex gap-4 mt-auto items-center">
                  <button 
                    onClick={prevTrack}
                    className="bg-[#222] border-none text-white p-3 rounded-xl cursor-pointer flex items-center justify-center transition-colors hover:bg-[#333]"
                  >
                    <SkipBack className="w-5 h-5 fill-current" />
                  </button>
                  <button 
                    onClick={togglePlay}
                    className="bg-[#00f2ff] text-black w-12 h-12 rounded-full cursor-pointer flex items-center justify-center transition-colors hover:bg-opacity-80 shrink-0"
                  >
                    {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-1" />}
                  </button>
                  <button 
                    onClick={nextTrack}
                    className="bg-[#222] border-none text-white p-3 rounded-xl cursor-pointer flex items-center justify-center transition-colors hover:bg-[#333]"
                  >
                    <SkipForward className="w-5 h-5 fill-current" />
                  </button>
                  
                  <button
                    onClick={toggleMute}
                    className="bg-transparent border-none text-[#888] p-3 cursor-pointer flex items-center justify-center transition-colors hover:text-white ml-auto"
                    aria-label={isMuted ? "Unmute" : "Mute"}
                  >
                    {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </button>
              </div>

              <audio 
                ref={audioRef}
                src={TRACKS[currentTrackIndex].url}
                onEnded={handleTrackEnd}
              />
          </div>

          {/* PLAYLIST (Row 2, Col 3) */}
          <div className="bg-[#111111] border border-white/10 rounded-[20px] p-4 lg:row-start-2 lg:col-start-3 relative overflow-y-auto flex flex-col justify-center">
             {TRACKS.map((track, i) => (
                <div 
                  key={track.id} 
                  onClick={() => setCurrentTrackIndex(i)}
                  className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-colors ${currentTrackIndex === i ? 'bg-white/5 border border-white/10' : 'hover:bg-white/5 border border-transparent'} mb-1 last:mb-0`}
                >
                  <div 
                    className="w-8 h-8 rounded shrink-0" 
                    style={{ background: i===0?'linear-gradient(45deg, #00f2ff, #000)':i===1?'linear-gradient(45deg, #ff007f, #000)':'linear-gradient(45deg, #39ff14, #000)' }}
                  ></div>
                  <div className="flex flex-col overflow-hidden">
                      <div className="text-[13px] font-semibold truncate">{track.title}</div>
                      <div className="text-[11px] text-[#888888]">Track {i + 1}</div>
                  </div>
                </div>
             ))}
          </div>

        </div>
      </div>
    </div>
  );
}

