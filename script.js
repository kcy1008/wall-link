// =====================================================
// WALL LINK - script.js
// =====================================================

// =====================================================
// 게임 상태 관리
// boardSize / difficulty 두 값이 현재 퍼즐을 결정한다.
// =====================================================
const gameState = {
  stageNum: null,   // 1 ~ 9
};

// =====================================================
// 타이머 상태
// =====================================================
const timerState = {
  intervalId:  null,   // setInterval 핸들
  startMs:     null,   // Date.now() 기준점
  elapsedMs:   0,      // 누적 경과 ms
  running:     false,
};

function _timerFormat(ms) {
  const totalSec = Math.floor(ms / 1000);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return mm + ':' + ss;
}

function _timerTick() {
  const el = document.getElementById('hud-timer');
  if (el) el.textContent = _timerFormat(Date.now() - timerState.startMs + timerState.elapsedMs);
}

function timerStart() {
  if (timerState.running) return;
  timerState.startMs = Date.now();
  timerState.running = true;
  timerState.intervalId = setInterval(_timerTick, 500);
}

function timerStop() {
  if (!timerState.running) return;
  timerState.elapsedMs += Date.now() - timerState.startMs;
  timerState.running = false;
  clearInterval(timerState.intervalId);
  timerState.intervalId = null;
}

function timerReset() {
  timerStop();
  timerState.elapsedMs = 0;
  timerState.startMs   = null;
  const el = document.getElementById('hud-timer');
  if (el) el.textContent = '00:00';
}

function timerGetElapsed() {
  if (timerState.running) return Date.now() - timerState.startMs + timerState.elapsedMs;
  return timerState.elapsedMs;
}

// =====================================================
// 상수 — 게임판 크기
// =====================================================
const BOARD_SIZES = [5, 7, 10];

const BOARD_SIZE_LABEL = {
  5:  '5×5',
  7:  '7×7',
  10: '10×10',
};

// =====================================================
// 상수 — 난이도
// =====================================================
const DIFFICULTIES = ['easy', 'normal', 'hard'];

const DIFFICULTY_LABEL = {
  easy:   '쉬움',
  normal: '보통',
  hard:   '어려움',
};

const DIFFICULTY_COLOR = {
  easy:   'var(--easy-color)',
  normal: 'var(--normal-color)',
  hard:   'var(--hard-color)',
};

// =====================================================
// 상수 — 스테이지 목록 (9개)
// =====================================================
const STAGES = [
  { num: 1, boardSize: 5,  difficulty: 'easy'   },
  { num: 2, boardSize: 5,  difficulty: 'normal' },
  { num: 3, boardSize: 5,  difficulty: 'hard'   },
  { num: 4, boardSize: 7,  difficulty: 'easy'   },
  { num: 5, boardSize: 7,  difficulty: 'normal' },
  { num: 6, boardSize: 7,  difficulty: 'hard'   },
  { num: 7, boardSize: 10, difficulty: 'easy'   },
  { num: 8, boardSize: 10, difficulty: 'normal' },
  { num: 9, boardSize: 10, difficulty: 'hard'   },
];

// =====================================================
// 게임판 조작 — 전역 상태
// =====================================================
let boardMode  = 'wall';  // 'wall' | 'xmark'
let hEdges     = [];      // hEdges[r][c]: 가로 엣지 (r=0..N, c=0..N-1)
let vEdges     = [];      // vEdges[r][c]: 세로 엣지 (r=0..N-1, c=0..N)
let _bp        = null;    // 보드 파라미터 { size, PAD, cs, wallStroke }
let _hoverEdge = null;    // 현재 hover 중인 엣지 { type, r, c } | null
let _lastTouch = 0;       // 터치·클릭 중복 방지용 타임스탬프
let _history   = [];      // undo/redo 히스토리
let _histIdx   = -1;      // 현재 히스토리 위치
let cellStatus = [];      // cellStatus[r][c] = 'free'|'unsatisfied'|'satisfied'|'exceeded'
let _solved    = false;   // 성공 판정 플래그 (중복 실행 방지)
let _paused    = false;   // 일시정지 플래그

// =====================================================
// 힌트 상태
// =====================================================
const HINT_MAX = 3;
let hintState = { remaining: HINT_MAX };

// =====================================================
// 퍼즐 데이터
//
// 구조: PUZZLES["{size}-{difficulty}"]
//   예) PUZZLES["5-easy"], PUZZLES["10-hard"]
//
// 각 퍼즐 객체:
//   { grid: N×N 배열, 셀 숫자(0~3) 또는 null(빈칸)
//     solution: { H: (N+1)×N, V: N×(N+1) } — 힌트 기능용, 화면 미노출 }
// =====================================================
const PUZZLES = {

  "5-easy": {
    grid: [
      [2, 3, null, 1, null],
      [3, null, 1, 2, null],
      [3, 1, null, 1, 3],
      [2, 1, 2, 2, null],
      [null, 2, 1, null, null],
    ],
    solution: {
      H: [
        [0, 1, 0, 0, 0],
        [1, 0, 1, 1, 0],
        [1, 0, 0, 0, 1],
        [1, 0, 0, 1, 1],
        [0, 1, 1, 0, 0],
        [1, 0, 0, 0, 0],
      ],
      V: [
        [0, 1, 1, 0, 0, 0],
        [1, 0, 0, 0, 1, 0],
        [0, 1, 0, 0, 0, 1],
        [1, 0, 0, 1, 0, 0],
        [1, 1, 0, 0, 0, 0],
      ],
    },
  },

  "5-normal": {
    grid: [
      [3, 3, null, 3, null],
      [2, null, null, 1, null],
      [2, null, null, 1, 3],
      [null, 1, 2, 1, 2],
      [null, null, null, 2, 2],
    ],
    solution: {
      H: [
        [1, 0, 1, 0, 1],
        [0, 1, 0, 1, 0],
        [1, 0, 0, 0, 1],
        [0, 1, 1, 0, 1],
        [0, 0, 0, 0, 0],
        [0, 0, 0, 1, 1],
      ],
      V: [
        [1, 1, 1, 1, 1, 1],
        [1, 0, 0, 0, 0, 1],
        [0, 1, 0, 0, 1, 0],
        [0, 0, 0, 1, 0, 1],
        [0, 0, 0, 1, 0, 1],
      ],
    },
  },

  "5-hard": {
    grid: [
      [1, 2, null, null, null],
      [null, 2, null, 2, null],
      [1, 3, 1, 1, 2],
      [1, null, null, null, 3],
      [null, 3, null, null, 2],
    ],
    solution: {
      H: [
        [0, 0, 1, 0, 0],
        [1, 1, 0, 1, 0],
        [1, 1, 0, 0, 0],
        [0, 1, 0, 0, 1],
        [0, 0, 1, 0, 1],
        [0, 1, 0, 1, 0],
      ],
      V: [
        [0, 0, 1, 1, 0, 0],
        [1, 0, 0, 0, 1, 0],
        [0, 0, 1, 0, 1, 0],
        [0, 1, 0, 0, 0, 1],
        [0, 1, 1, 1, 1, 0],
      ],
    },
  },

  "7-easy": {
    grid: [
      [null, null, 1, null, 1, null, 1],
      [null, null, 1, 1, 1, 3, 1],
      [1, 3, 3, 1, null, null, 3],
      [2, null, 1, null, null, null, 2],
      [3, null, 2, null, 1, 1, 2],
      [2, 3, 2, null, 1, 1, 2],
      [null, 1, null, 1, 3, 3, 3],
    ],
    solution: {
      H: [
        [0, 0, 0, 1, 1, 1, 0],
        [0, 0, 0, 0, 0, 1, 0],
        [0, 1, 0, 0, 0, 1, 1],
        [0, 0, 1, 0, 0, 0, 1],
        [1, 0, 0, 1, 0, 0, 0],
        [1, 0, 1, 0, 0, 0, 1],
        [0, 1, 0, 0, 0, 1, 0],
        [0, 0, 0, 0, 1, 0, 1],
      ],
      V: [
        [0, 0, 0, 1, 0, 0, 1, 0],
        [0, 0, 0, 1, 0, 1, 0, 0],
        [0, 1, 1, 1, 0, 0, 0, 1],
        [0, 1, 0, 0, 0, 0, 1, 0],
        [1, 0, 0, 1, 1, 0, 1, 0],
        [0, 1, 1, 0, 1, 0, 0, 1],
        [0, 0, 0, 0, 1, 1, 1, 1],
      ],
    },
  },

  "7-normal": {
    grid: [
      [null, 1, null, 1, null, null, 1],
      [2, null, 1, 1, 2, null, 1],
      [3, null, null, 1, null, null, 1],
      [2, null, null, null, 1, 1, 3],
      [null, 3, 1, null, null, null, null],
      [1, 3, null, 1, null, null, 3],
      [null, 2, 3, 3, 3, null, 1],
    ],
    solution: {
      H: [
        [0, 0, 0, 0, 0, 1, 0],
        [0, 1, 1, 1, 1, 0, 0],
        [1, 0, 0, 0, 1, 1, 0],
        [1, 0, 0, 0, 1, 1, 1],
        [0, 1, 0, 0, 0, 0, 1],
        [0, 1, 0, 0, 0, 0, 1],
        [0, 1, 0, 1, 0, 1, 1],
        [0, 0, 1, 0, 1, 0, 0],
      ],
      V: [
        [0, 0, 0, 0, 0, 1, 1, 0],
        [0, 1, 0, 0, 0, 0, 1, 0],
        [1, 0, 0, 0, 1, 0, 0, 0],
        [0, 1, 0, 0, 0, 0, 0, 1],
        [0, 0, 1, 0, 0, 0, 1, 0],
        [0, 1, 0, 0, 0, 0, 0, 1],
        [0, 0, 1, 1, 1, 1, 0, 0],
      ],
    },
  },

  "7-hard": {
    grid: [
      [1, 3, null, 3, 1, null, null],
      [null, null, 3, 2, 1, null, null],
      [null, 2, null, null, null, null, null],
      [null, 2, 1, null, null, 1, null],
      [3, null, null, null, null, null, 1],
      [null, null, null, null, 1, 1, 3],
      [null, 1, 2, 2, 2, 3, null],
    ],
    solution: {
      H: [
        [0, 1, 0, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 0, 0, 0, 0],
        [0, 1, 0, 0, 1, 0, 0],
        [1, 0, 0, 0, 0, 0, 0],
        [0, 1, 0, 0, 0, 1, 1],
        [0, 0, 0, 1, 1, 0, 1],
        [1, 1, 1, 0, 0, 1, 0],
      ],
      V: [
        [0, 1, 1, 1, 1, 0, 0, 0],
        [0, 1, 1, 1, 1, 0, 0, 0],
        [0, 1, 0, 0, 1, 0, 0, 0],
        [0, 0, 1, 0, 0, 1, 0, 0],
        [1, 1, 1, 0, 0, 1, 0, 0],
        [1, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 0, 1, 0, 1, 1, 0],
      ],
    },
  },

  "10-easy": {
    grid: [
      [null, null, null, null, 1, null, null, 2, 1, null],
      [null, null, null, null, 3, 1, null, null, 1, 2],
      [null, null, null, null, 2, 1, null, null, null, 1],
      [null, null, null, null, 2, 1, null, null, null, 1],
      [null, null, null, 2, 2, null, null, null, 1, null],
      [null, null, 1, 3, null, null, null, 1, 3, 2],
      [null, null, null, 3, null, null, null, 1, 1, null],
      [null, 1, 2, 2, null, null, 1, 3, 1, 1],
      [2, 2, null, null, 1, null, 1, 2, 1, 1],
      [3, 1, null, 2, 3, null, 2, 2, null, 2],
    ],
    solution: {
      H: [
        [0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        [0, 0, 0, 0, 1, 1, 0, 1, 1, 1],
        [0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 1, 0, 0, 0, 0, 1, 1],
        [0, 0, 0, 1, 0, 0, 0, 0, 1, 1],
        [0, 0, 0, 1, 0, 0, 0, 1, 0, 0],
        [0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
        [1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
        [1, 1, 1, 1, 0, 1, 1, 0, 1, 1],
      ],
      V: [
        [0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0],
        [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
        [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
        [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
        [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
        [0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],
        [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
        [0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1],
        [0, 1, 0, 0, 0, 0, 0, 1, 1, 0, 1],
        [1, 0, 0, 0, 1, 1, 0, 1, 1, 0, 1],
      ],
    },
  },

  "10-normal": {
    grid: [
      [null, null, 1, 3, 3, 3, 2, 2, 3, 1],
      [null, null, null, null, 1, null, 1, 1, 1, 2],
      [null, null, null, 3, 1, null, null, null, null, 3],
      [null, null, 1, 2, null, null, null, null, 3, 2],
      [null, null, 1, 1, null, null, null, 1, null, 3],
      [null, null, null, 1, null, null, null, 3, 2, null],
      [1, null, null, 1, null, null, 3, 1, 3, null],
      [3, 1, 2, 2, 1, null, null, null, 2, null],
      [null, 3, null, null, null, null, null, 1, null, 1],
      [2, null, null, 2, null, 1, 1, 2, 2, null],
    ],
    solution: {
      H: [
        [0, 0, 0, 1, 0, 1, 0, 0, 1, 0],
        [0, 0, 0, 0, 1, 0, 1, 1, 0, 0],
        [0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
        [0, 0, 0, 1, 0, 0, 0, 0, 1, 1],
        [0, 0, 0, 0, 0, 0, 0, 0, 1, 1],
        [0, 0, 0, 0, 0, 0, 0, 1, 0, 1],
        [0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        [1, 0, 1, 1, 0, 0, 1, 0, 1, 0],
        [0, 0, 1, 0, 0, 0, 0, 1, 1, 0],
        [0, 1, 0, 1, 0, 0, 0, 0, 1, 0],
        [1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
      ],
      V: [
        [0, 0, 0, 1, 1, 1, 1, 0, 1, 1, 0],
        [0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1],
        [0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],
        [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],
        [0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 0],
        [0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0],
        [1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0],
        [1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 0],
        [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0],
      ],
    },
  },

  "10-hard": {
    grid: [
      [null, null, null, null, null, null, 3, null, 1, null],
      [null, 1, 3, 2, 3, null, null, 1, 1, 3],
      [null, 1, null, 3, null, null, 1, 1, null, 2],
      [null, 2, 1, null, null, 2, 2, null, null, null],
      [null, 1, null, null, null, null, 3, null, null, 1],
      [1, null, null, null, null, null, null, 1, null, null],
      [null, null, 1, 3, 2, 1, null, 3, 1, 1],
      [2, 1, null, 2, null, 3, null, 2, null, null],
      [null, null, 1, 1, null, 1, null, 3, null, 2],
      [null, null, 2, 1, 3, null, null, 2, null, 1],
    ],
    solution: {
      H: [
        [0, 0, 0, 0, 0, 0, 1, 1, 1, 1],
        [0, 0, 1, 0, 1, 0, 1, 0, 0, 1],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [0, 0, 0, 1, 0, 1, 0, 0, 0, 0],
        [1, 1, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        [0, 0, 0, 1, 1, 0, 0, 1, 0, 0],
        [0, 0, 0, 1, 0, 0, 1, 0, 0, 0],
        [1, 1, 0, 0, 0, 1, 0, 1, 0, 1],
        [0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
        [0, 0, 1, 1, 1, 0, 0, 0, 1, 0],
      ],
      V: [
        [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
        [0, 0, 1, 1, 1, 1, 0, 1, 0, 1, 0],
        [0, 0, 1, 1, 1, 1, 0, 1, 0, 0, 1],
        [0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1],
        [1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1],
        [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
        [1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1],
        [1, 0, 0, 0, 1, 1, 1, 0, 1, 0, 1],
        [0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0],
        [0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0],
      ],
    },
  },

};

// =====================================================
// 퍼즐 가져오기
// 데이터가 없으면 플레이스홀더를 자동 생성한다.
// =====================================================
function getPuzzle(boardSize, difficulty) {
  const key    = boardSize + '-' + difficulty;
  const puzzle = PUZZLES[key];
  if (puzzle) return puzzle;
  return createPlaceholderPuzzle(boardSize);
}

// 플레이스홀더 퍼즐 — 디자인 확인·렌더링 테스트용
function createPlaceholderPuzzle(size) {
  const grid = Array.from({ length: size }, () => Array(size).fill(null));
  const nums = [1, 2, 3, 2, 1, 2, 3, 2];
  let   idx  = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if ((r + c) % 3 === 0 && r > 0 && c > 0) {
        grid[r][c] = nums[idx % nums.length];
        idx++;
      }
    }
  }
  return { grid };
}

// =====================================================
// localStorage 키 형식: walllink_stage_{n}
//   예) walllink_stage_1 ~ walllink_stage_9
// =====================================================
function storageKey(stageNum) {
  return 'walllink_stage_' + stageNum;
}

// ─── 스테이지 헬퍼 ─────────────────────────────────
function getStage(num) { return STAGES[num - 1]; }

function isStageCleared(num) {
  try {
    const raw = localStorage.getItem(storageKey(num));
    return !!(raw && JSON.parse(raw).cleared);
  } catch { return false; }
}

function isStageUnlocked(num) {
  if (num === 1) return true;
  return isStageCleared(num - 1);
}

function getStageBestTime(num) {
  try {
    const raw = localStorage.getItem(storageKey(num));
    if (raw) { const d = JSON.parse(raw); return d.bestTime || null; }
  } catch {}
  return null;
}

// =====================================================
// SVG 네임스페이스
// =====================================================
const SVG_NS = 'http://www.w3.org/2000/svg';

// =====================================================
// 화면 전환
// =====================================================
function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');
}

// =====================================================
// 게임 플레이 화면으로 이동
// =====================================================
function showGameScreen(stageNum) {
  _hidePause();
  _paused = false;

  const stage = getStage(stageNum);
  const { boardSize, difficulty } = stage;
  gameState.stageNum = stageNum;

  const layout = document.querySelector('.game-layout');
  if (layout) layout.style.setProperty('--stage-accent', DIFFICULTY_COLOR[difficulty]);

  document.getElementById('hud-label').textContent = 'STAGE ' + stageNum;
  timerReset();
  _updatePauseBtn();
  _resetHint();
  _resetCheck();

  buildGameBoard(boardSize, difficulty);
  showScreen('screen-game');
}

// =====================================================
// SVG 게임판 렌더링
// =====================================================
function buildGameBoard(boardSize, difficulty) {
  const puzzleData = getPuzzle(boardSize, difficulty);
  const grid       = puzzleData.grid;
  const size       = boardSize;

  gameState.puzzle = puzzleData;

  const container = document.getElementById('board-container');
  container.innerHTML = '';

  const VB   = 300;
  const PAD  = 20;
  const GRID = VB - PAD * 2;
  const cs   = GRID / size;

  const dotX = c => PAD + c * cs;
  const dotY = r => PAD + r * cs;

  const wallStroke = Math.min(5.5, Math.max(2.0, cs * 0.1));
  const fontSize   = Math.max(9,   Math.round(cs * 0.5));

  _bp = { size, PAD, cs, wallStroke };
  _initEdges(size);
  const dotR       = size <= 5 ? 2.8 : size <= 7 ? 2.2 : 1.6;

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('id', 'game-board-svg');
  svg.setAttribute('viewBox', '0 0 ' + VB + ' ' + VB);
  svg.setAttribute('xmlns', SVG_NS);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label',
    BOARD_SIZE_LABEL[boardSize] + ' ' + DIFFICULTY_LABEL[difficulty] + ' 슬리더링크 게임판');
  svg.style.setProperty('--wall-stroke', '' + wallStroke);

  // ── 레이어 1: 안내선 ──
  const guideG = document.createElementNS(SVG_NS, 'g');
  guideG.setAttribute('class', 'guide-lines');

  for (let r = 0; r <= size; r++) {
    for (let c = 0; c < size; c++) {
      const ln = document.createElementNS(SVG_NS, 'line');
      ln.setAttribute('x1', dotX(c).toFixed(2));     ln.setAttribute('y1', dotY(r).toFixed(2));
      ln.setAttribute('x2', dotX(c + 1).toFixed(2)); ln.setAttribute('y2', dotY(r).toFixed(2));
      ln.setAttribute('class', 'guide-h');
      ln.setAttribute('data-type', 'h'); ln.setAttribute('data-r', r); ln.setAttribute('data-c', c);
      guideG.appendChild(ln);
    }
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size; c++) {
      const ln = document.createElementNS(SVG_NS, 'line');
      ln.setAttribute('x1', dotX(c).toFixed(2)); ln.setAttribute('y1', dotY(r).toFixed(2));
      ln.setAttribute('x2', dotX(c).toFixed(2)); ln.setAttribute('y2', dotY(r + 1).toFixed(2));
      ln.setAttribute('class', 'guide-v');
      ln.setAttribute('data-type', 'v'); ln.setAttribute('data-r', r); ln.setAttribute('data-c', c);
      guideG.appendChild(ln);
    }
  }
  svg.appendChild(guideG);

  // ── 레이어 2: 셀 숫자 ──
  const numberG = document.createElementNS(SVG_NS, 'g');
  numberG.setAttribute('class', 'cell-numbers');

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const num = grid[r][c];
      if (num === null) continue;

      const cx = dotX(c) + cs / 2;
      const cy = dotY(r) + cs / 2;

      const text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('x', cx.toFixed(2));
      text.setAttribute('y', cy.toFixed(2));
      text.setAttribute('id', 'num-' + r + '-' + c);
      text.setAttribute('class', 'cell-number');
      text.setAttribute('dominant-baseline', 'central');
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('font-size', fontSize);
      text.setAttribute('data-r', r);
      text.setAttribute('data-c', c);
      text.textContent = num;
      numberG.appendChild(text);
    }
  }
  svg.appendChild(numberG);

  // ── 레이어 3: 꼭짓점 점 ──
  const dotG = document.createElementNS(SVG_NS, 'g');
  dotG.setAttribute('class', 'dots');

  for (let r = 0; r <= size; r++) {
    for (let c = 0; c <= size; c++) {
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', dotX(c).toFixed(2));
      circle.setAttribute('cy', dotY(r).toFixed(2));
      circle.setAttribute('r', dotR);
      circle.setAttribute('class', 'dot');
      dotG.appendChild(circle);
    }
  }
  svg.appendChild(dotG);

  // ── 레이어 4: 설치된 벽 (STEP 7에서 채움) ──
  const wallG = document.createElementNS(SVG_NS, 'g');
  wallG.setAttribute('id', 'wall-group');
  wallG.setAttribute('class', 'walls');
  svg.appendChild(wallG);

  // ── 레이어 5: hover 미리보기 (STEP 7에서 채움) ──
  const hoverG = document.createElementNS(SVG_NS, 'g');
  hoverG.setAttribute('id', 'hover-group');
  svg.appendChild(hoverG);

  // ── 레이어 6: 클릭 히트박스 (STEP 7에서 이벤트 연결) ──
  const hitG = document.createElementNS(SVG_NS, 'g');
  hitG.setAttribute('id', 'hit-group');

  for (let r = 0; r <= size; r++) {
    for (let c = 0; c < size; c++) {
      const ln = document.createElementNS(SVG_NS, 'line');
      ln.setAttribute('x1', dotX(c).toFixed(2));     ln.setAttribute('y1', dotY(r).toFixed(2));
      ln.setAttribute('x2', dotX(c + 1).toFixed(2)); ln.setAttribute('y2', dotY(r).toFixed(2));
      ln.setAttribute('class', 'hit-h');
      ln.setAttribute('data-type', 'h'); ln.setAttribute('data-r', r); ln.setAttribute('data-c', c);
      hitG.appendChild(ln);
    }
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size; c++) {
      const ln = document.createElementNS(SVG_NS, 'line');
      ln.setAttribute('x1', dotX(c).toFixed(2)); ln.setAttribute('y1', dotY(r).toFixed(2));
      ln.setAttribute('x2', dotX(c).toFixed(2)); ln.setAttribute('y2', dotY(r + 1).toFixed(2));
      ln.setAttribute('class', 'hit-v');
      ln.setAttribute('data-type', 'v'); ln.setAttribute('data-r', r); ln.setAttribute('data-c', c);
      hitG.appendChild(ln);
    }
  }
  svg.appendChild(hitG);

  container.appendChild(svg);
  _initCellStatus();   // SVG text 요소 생성 후 초기 색상 적용
  _attachBoardEvents(svg);
}

// =====================================================
// STEP 6 — 벽·X표시 조작 함수
// =====================================================

// ─── 초기화 ───────────────────────────────────────────
function _initEdges(size) {
  hEdges   = Array.from({ length: size + 1 }, () => Array(size).fill(0));
  vEdges   = Array.from({ length: size },     () => Array(size + 1).fill(0));
  _history = [];
  _histIdx = -1;
  _hoverEdge = null;
  _solved = false;
  _hideWin();
}

// ─── 좌표 변환: 화면 → SVG ────────────────────────────
function _clientToSVG(svg, cx, cy) {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const pt = svg.createSVGPoint();
  pt.x = cx; pt.y = cy;
  return pt.matrixTransform(ctm.inverse());
}

// ─── SVG 좌표 → 가장 가까운 엣지 ─────────────────────
// 반환: { type:'h'|'v', r, c } | null
function _svgToEdge(sx, sy) {
  if (!_bp) return null;
  const { size, PAD, cs } = _bp;
  const fx = (sx - PAD) / cs;
  const fy = (sy - PAD) / cs;
  const T  = 0.42; // 격자 단위 허용 거리 (셀 크기의 42%)

  // 보드 범위 밖이면 null
  if (fx < -T || fx > size + T || fy < -T || fy > size + T) return null;

  // 가로 엣지 후보 (행 snap, 열 floor)
  const hr = Math.min(Math.max(Math.round(fy), 0), size);
  const hc = Math.min(Math.max(Math.floor(fx), 0), size - 1);
  const hd = Math.abs(fy - hr);

  // 세로 엣지 후보 (행 floor, 열 snap)
  const vr = Math.min(Math.max(Math.floor(fy), 0), size - 1);
  const vc = Math.min(Math.max(Math.round(fx), 0), size);
  const vd = Math.abs(fx - vc);

  if (hd > T && vd > T) return null; // 셀 중앙 데드존

  if (hd <= T && (vd > T || hd <= vd)) return { type: 'h', r: hr, c: hc };
  return { type: 'v', r: vr, c: vc };
}

// ─── SVG 선분 좌표 설정 헬퍼 ──────────────────────────
function _setSegCoords(el, type, r, c) {
  const { PAD, cs } = _bp;
  if (type === 'h') {
    el.setAttribute('x1', (PAD + c * cs).toFixed(2));
    el.setAttribute('y1', (PAD + r * cs).toFixed(2));
    el.setAttribute('x2', (PAD + (c + 1) * cs).toFixed(2));
    el.setAttribute('y2', (PAD + r * cs).toFixed(2));
  } else {
    el.setAttribute('x1', (PAD + c * cs).toFixed(2));
    el.setAttribute('y1', (PAD + r * cs).toFixed(2));
    el.setAttribute('x2', (PAD + c * cs).toFixed(2));
    el.setAttribute('y2', (PAD + (r + 1) * cs).toFixed(2));
  }
}

// ─── X 표시 선분 쌍 생성 ──────────────────────────────
function _makeXLines(type, r, c, strokeWidth, stroke) {
  const { PAD, cs } = _bp;
  const mx  = type === 'h' ? PAD + (c + 0.5) * cs : PAD + c * cs;
  const my  = type === 'h' ? PAD + r * cs          : PAD + (r + 0.5) * cs;
  const arm = cs * 0.14;
  const sw  = strokeWidth.toFixed(2);
  return [
    [mx - arm, my - arm, mx + arm, my + arm],
    [mx - arm, my + arm, mx + arm, my - arm],
  ].map(([x1, y1, x2, y2]) => {
    const l = document.createElementNS(SVG_NS, 'line');
    l.setAttribute('x1', x1.toFixed(2)); l.setAttribute('y1', y1.toFixed(2));
    l.setAttribute('x2', x2.toFixed(2)); l.setAttribute('y2', y2.toFixed(2));
    l.setAttribute('stroke-width', sw);
    l.setAttribute('stroke-linecap', 'round');
    if (stroke) l.setAttribute('stroke', stroke);
    return l;
  });
}

// ─── 엣지 렌더링 ──────────────────────────────────────
function _renderEdge(type, r, c) {
  if (!_bp) return;
  const { wallStroke } = _bp;
  const wallG = document.getElementById('wall-group');
  if (!wallG) return;

  const id  = 'edge-' + type + '-' + r + '-' + c;
  const old = document.getElementById(id);
  if (old) old.remove();

  const state = type === 'h' ? hEdges[r][c] : vEdges[r][c];
  if (state === 0) return;

  if (state === 1) {
    const el = document.createElementNS(SVG_NS, 'line');
    el.setAttribute('id', id);
    el.setAttribute('class', type === 'h' ? 'wall-h' : 'wall-v');
    el.setAttribute('stroke-width', wallStroke);
    _setSegCoords(el, type, r, c);
    wallG.appendChild(el);
  } else { // -1: X표시
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('id', id);
    _makeXLines(type, r, c, wallStroke * 0.7, null).forEach(l => {
      l.setAttribute('class', 'xmark-seg');
      g.appendChild(l);
    });
    wallG.appendChild(g);
  }
}

// ─── hover 미리보기 ───────────────────────────────────
function _clearHover() {
  const hg = document.getElementById('hover-group');
  if (hg) hg.innerHTML = '';
  _hoverEdge = null;
  const svg = document.getElementById('game-board-svg');
  if (svg) svg.style.cursor = '';
}

function _showHover(edge) {
  if (!edge || !_bp) { _clearHover(); return; }
  const { type, r, c } = edge;

  if (_hoverEdge && _hoverEdge.type === type && _hoverEdge.r === r && _hoverEdge.c === c) return;

  _clearHover();
  _hoverEdge = { type, r, c };

  const hg = document.getElementById('hover-group');
  if (!hg) return;
  const svg = document.getElementById('game-board-svg');
  if (svg) svg.style.cursor = 'pointer';

  const { wallStroke } = _bp;
  const curState = type === 'h' ? hEdges[r][c] : vEdges[r][c];

  if (boardMode === 'wall') {
    const el = document.createElementNS(SVG_NS, 'line');
    _setSegCoords(el, type, r, c);
    el.setAttribute('stroke', curState === 1 ? '#909090' : '#f0a830');
    el.setAttribute('stroke-width', wallStroke);
    el.setAttribute('stroke-linecap', 'round');
    el.setAttribute('opacity', '0.5');
    el.setAttribute('pointer-events', 'none');
    hg.appendChild(el);
  } else { // xmark
    const color = curState === -1 ? '#909090' : '#e05a5a';
    _makeXLines(type, r, c, wallStroke * 0.75, color).forEach(l => {
      l.setAttribute('opacity', '0.55');
      l.setAttribute('pointer-events', 'none');
      hg.appendChild(l);
    });
  }
}

function _updateHoverPreview() {
  if (!_hoverEdge) return;
  const e = _hoverEdge;
  _hoverEdge = null;
  _showHover(e);
}

// ─── 히스토리 ──────────────────────────────────────────
function _histPush(type, r, c, oldState, newState) {
  _history = _history.slice(0, _histIdx + 1);
  _history.push({ type, r, c, oldState, newState });
  _histIdx = _history.length - 1;
}

// ─── 엣지 상태 적용 ───────────────────────────────────
function _applyEdge(type, r, c, newState) {
  if (_paused) return;
  const oldState = type === 'h' ? hEdges[r][c] : vEdges[r][c];
  if (oldState === newState) return;
  if (!timerState.running && !_solved && newState !== 0) {
    timerStart();
    _updatePauseBtn();
  }
  _histPush(type, r, c, oldState, newState);
  if (type === 'h') hEdges[r][c] = newState;
  else              vEdges[r][c] = newState;
  _renderEdge(type, r, c);
  _updateNeighborStatus(type, r, c);
  _updateHoverPreview();
  _checkWin();
}

// ─── 클릭/터치 처리 ───────────────────────────────────
function _handleClick(clientX, clientY) {
  if (!_bp || _solved || _paused) return;
  const svg = document.getElementById('game-board-svg');
  if (!svg) return;
  const sp = _clientToSVG(svg, clientX, clientY);
  if (!sp) return;
  const edge = _svgToEdge(sp.x, sp.y);
  if (!edge) return;

  const { type, r, c } = edge;
  const cur = type === 'h' ? hEdges[r][c] : vEdges[r][c];

  // 벽 모드: 비어있으면 벽, 벽이면 제거, X면 벽으로 교체
  // X 모드: 비어있으면 X, X면 제거, 벽이면 X로 교체
  const next = boardMode === 'wall'
    ? (cur === 1 ? 0 : 1)
    : (cur === -1 ? 0 : -1);

  _applyEdge(type, r, c, next);
}

// ─── 실행 취소 / 다시 실행 ────────────────────────────
function _undoEdge() {
  if (_paused || _solved) return;
  if (_histIdx < 0) return;
  const { type, r, c, oldState } = _history[_histIdx--];
  if (type === 'h') hEdges[r][c] = oldState;
  else              vEdges[r][c] = oldState;
  _renderEdge(type, r, c);
  _updateNeighborStatus(type, r, c);
  _updateHoverPreview();
}

function _redoEdge() {
  if (_paused || _solved) return;
  if (_histIdx >= _history.length - 1) return;
  const { type, r, c, newState } = _history[++_histIdx];
  if (type === 'h') hEdges[r][c] = newState;
  else              vEdges[r][c] = newState;
  _renderEdge(type, r, c);
  _updateNeighborStatus(type, r, c);
  _updateHoverPreview();
  _checkWin();
}

// ─── 게임판 초기화 ────────────────────────────────────
function _resetBoard() {
  if (!_bp) return;
  _hidePause();
  timerReset();
  _solved = false;
  _paused = false;
  _resetHint();
  _resetCheck();
  _initEdges(_bp.size);
  const wg = document.getElementById('wall-group');
  if (wg) wg.innerHTML = '';
  _clearHover();
  _initCellStatus();  // 상태 재계산 + 숫자 색상 즉시 복구
}

// ─── 조작 모드 전환 ───────────────────────────────────
function _setMode(mode) {
  boardMode = mode;
  document.getElementById('ctrl-wall')?.classList.toggle('active',  mode === 'wall');
  document.getElementById('ctrl-xmark')?.classList.toggle('active', mode === 'xmark');
  _updateHoverPreview();
}

// ─── SVG 이벤트 연결 ──────────────────────────────────
function _attachBoardEvents(svg) {
  svg.addEventListener('contextmenu', e => e.preventDefault());

  svg.addEventListener('mousemove', (e) => {
    const sp = _clientToSVG(svg, e.clientX, e.clientY);
    _showHover(sp ? _svgToEdge(sp.x, sp.y) : null);
  });

  svg.addEventListener('mouseleave', () => _clearHover());

  svg.addEventListener('click', (e) => {
    if (Date.now() - _lastTouch < 400) return;
    _handleClick(e.clientX, e.clientY);
  });

  svg.addEventListener('touchstart', (e) => {
    e.preventDefault();
    _lastTouch = Date.now();
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    const sp = _clientToSVG(svg, t.clientX, t.clientY);
    _showHover(sp ? _svgToEdge(sp.x, sp.y) : null);
    _handleClick(t.clientX, t.clientY);
  }, { passive: false });

  svg.addEventListener('touchend', () => _clearHover());
}

// =====================================================
// STEP 7 — 셀별 벽 개수 계산 & 충족 상태 관리
// =====================================================

// 셀 (r, c) 주변에 설치된 벽의 수 (X표시 제외)
function countWalls(r, c) {
  let n = 0;
  if (hEdges[r]     && hEdges[r][c]     === 1) n++; // 위
  if (hEdges[r + 1] && hEdges[r + 1][c] === 1) n++; // 아래
  if (vEdges[r]     && vEdges[r][c]     === 1) n++; // 왼쪽
  if (vEdges[r]     && vEdges[r][c + 1] === 1) n++; // 오른쪽
  return n;
}

// 셀 (r, c) 의 충족 상태
// 반환: 'free' | 'unsatisfied' | 'satisfied' | 'exceeded'
function getCellStatus(r, c) {
  const clue = gameState.puzzle?.grid?.[r]?.[c];
  if (clue === null || clue === undefined) return 'free';
  const walls = countWalls(r, c);
  if (walls === clue) return 'satisfied';
  return walls < clue ? 'unsatisfied' : 'exceeded';
}

// 엣지 변경 시 인접 셀의 상태 갱신
function _updateNeighborStatus(type, r, c) {
  if (!_bp) return;
  const { size } = _bp;
  if (type === 'h') {
    if (r > 0 && r - 1 < size) {
      cellStatus[r - 1][c] = getCellStatus(r - 1, c);
      _updateNumberColor(r - 1, c);
    }
    if (r < size) {
      cellStatus[r][c] = getCellStatus(r, c);
      _updateNumberColor(r, c);
    }
  } else {
    if (c > 0 && c - 1 < size) {
      cellStatus[r][c - 1] = getCellStatus(r, c - 1);
      _updateNumberColor(r, c - 1);
    }
    if (c < size) {
      cellStatus[r][c] = getCellStatus(r, c);
      _updateNumberColor(r, c);
    }
  }
}

// 보드 초기화 시 전체 셀 상태 계산
function _initCellStatus() {
  if (!_bp) return;
  const { size } = _bp;
  cellStatus = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => getCellStatus(r, c))
  );
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      _updateNumberColor(r, c);
    }
  }
}

// ─── 전체 보드 상태 조회 (디버그·정답 판정용) ────────────
function getBoardStatus() {
  if (!_bp) return null;
  const { size } = _bp;
  return Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => ({
      r, c,
      clue:   gameState.puzzle?.grid?.[r]?.[c] ?? null,
      walls:  countWalls(r, c),
      status: cellStatus[r]?.[c] ?? 'free',
    }))
  );
}

// ─── 숫자 색상 DOM 업데이트 ──────────────────────────────
function _updateNumberColor(r, c) {
  const el = document.getElementById('num-' + r + '-' + c);
  if (!el) return;
  const s = cellStatus[r]?.[c];
  if (s === 'satisfied') el.style.fill = '#777780';
  else if (s === 'exceeded') el.style.fill = '#FF5252';
  else el.style.fill = '';   // 'unsatisfied' / 'free' → CSS 기본값 (#E8E8F0)
}

// ─── 콘솔 디버그 함수 (브라우저 DevTools에서 호출 가능) ──
function debugBoardStatus() {
  if (!_bp) { console.warn('[WALL LINK] 게임판이 없습니다.'); return null; }
  const { size } = _bp;
  const status = getBoardStatus();
  const icon = { satisfied: '✓', exceeded: '!', unsatisfied: ' ', free: '·' };

  console.group('[WALL LINK] 셀별 벽 개수 / 상태');
  for (let r = 0; r < size; r++) {
    const row = status[r].map(cell => {
      const c = cell.clue === null ? '.' : String(cell.clue);
      return c + '(' + cell.walls + ')' + icon[cell.status];
    }).join('  ');
    console.log('행' + String(r).padStart(2) + ':  ' + row);
  }
  console.groupEnd();
  return status;
}

// =====================================================
// STEP 8 — 게임 성공 판정
// =====================================================

// 모든 벽이 단일 폐곡선을 형성하는지 확인
// 조건: ① 벽 ≥ 1 ② 모든 꼭짓점 차수 = 0 or 2 ③ BFS로 단일 연결 성분
function _isSingleLoop() {
  const { size } = _bp;

  // 활성 벽 목록
  const walls = [];
  for (let r = 0; r <= size; r++)
    for (let c = 0; c < size; c++)
      if (hEdges[r][c] === 1) walls.push({ type: 'h', r, c });
  for (let r = 0; r < size; r++)
    for (let c = 0; c <= size; c++)
      if (vEdges[r][c] === 1) walls.push({ type: 'v', r, c });

  if (walls.length === 0) return false;

  // 꼭짓점 차수 검사 (T자/십자 교차 → 차수 ≥ 3 → 실패)
  for (let r = 0; r <= size; r++) {
    for (let c = 0; c <= size; c++) {
      let d = 0;
      if (c > 0    && hEdges[r][c - 1] === 1) d++;
      if (c < size && hEdges[r][c]     === 1) d++;
      if (r > 0    && vEdges[r - 1][c] === 1) d++;
      if (r < size && vEdges[r][c]     === 1) d++;
      if (d !== 0 && d !== 2) return false;
    }
  }

  // BFS: 모든 벽이 하나의 연결 성분인지 확인
  const edgeKey = e => e.type + e.r + ',' + e.c;
  const getAdj = (e) => {
    const pts = e.type === 'h'
      ? [[e.r, e.c], [e.r, e.c + 1]]
      : [[e.r, e.c], [e.r + 1, e.c]];
    const adj = [];
    for (const [r, c] of pts) {
      if (c > 0    && hEdges[r][c - 1] === 1) adj.push({ type: 'h', r, c: c - 1 });
      if (c < size && hEdges[r][c]     === 1) adj.push({ type: 'h', r, c });
      if (r > 0    && vEdges[r - 1][c] === 1) adj.push({ type: 'v', r: r - 1, c });
      if (r < size && vEdges[r][c]     === 1) adj.push({ type: 'v', r, c });
    }
    return adj;
  };

  const seen = new Set([edgeKey(walls[0])]);
  const q = [walls[0]];
  while (q.length) {
    for (const ne of getAdj(q.shift())) {
      const k = edgeKey(ne);
      if (!seen.has(k)) { seen.add(k); q.push(ne); }
    }
  }
  return seen.size === walls.length;
}

// 성공 판정 메인 — _applyEdge 호출 후 자동 실행
function _checkWin() {
  if (!_bp || _solved) return;

  // 숫자가 있는 모든 셀이 satisfied 여야 함
  const { size } = _bp;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const s = cellStatus[r]?.[c];
      if (s === 'unsatisfied' || s === 'exceeded') return;
    }
  }

  if (!_isSingleLoop()) return;

  _solved = true;
  timerStop();
  _updatePauseBtn();
  _updateHintBtn();
  _updateCheckBtn();
  const progress = _saveProgress();
  _showWin(progress);
}

// ─── 클리어 기록 localStorage 저장 ──────────────────
function _saveProgress() {
  const { stageNum } = gameState;
  if (!stageNum) return { timeStr: '00:00', isNewRecord: false, prevBest: '--:--' };

  const key = storageKey(stageNum);
  let data = {};
  try {
    const raw = localStorage.getItem(key);
    if (raw) data = JSON.parse(raw);
  } catch {}

  const elapsed      = timerGetElapsed();
  const timeStr      = _timerFormat(elapsed);
  const prevBest     = data.bestTime || null;
  const isNewRecord  = !prevBest || elapsed < _parseTime(prevBest);

  data.cleared = true;
  if (isNewRecord) data.bestTime = timeStr;

  localStorage.setItem(key, JSON.stringify(data));
  return { timeStr, isNewRecord, prevBest: prevBest || '--:--' };
}

function _parseTime(str) {
  const [mm, ss] = (str || '99:99').split(':').map(Number);
  return (mm * 60 + ss) * 1000;
}

// 전체 스테이지 최고 기록 합산 (ms). 미클리어 스테이지 있으면 null
function getTotalBestMs() {
  let total = 0;
  for (const s of STAGES) {
    const best = getStageBestTime(s.num);
    if (!best) return null;
    total += _parseTime(best);
  }
  return total;
}

// ms → HH:MM:SS 또는 MM:SS
function _formatTotalTime(ms) {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  if (h > 0) return String(h).padStart(2, '0') + ':' + mm + ':' + ss;
  return mm + ':' + ss;
}

// ─── 성공 오버레이 표시 ──────────────────────────────
function _showWin(progress) {
  const { stageNum } = gameState;
  const { timeStr, isNewRecord, prevBest } = progress || { timeStr: '00:00', isNewRecord: false, prevBest: '--:--' };
  const isLast = stageNum === 9;

  // STAGE 9 클리어 → 전체 완료 화면
  if (isLast) { _showAllClear(progress); return; }

  const timesHtml =
    '<div class="win-times">' +
      '<div class="win-time-row">' +
        '<span class="win-time-label">이번 기록</span>' +
        '<span class="win-time-val">' + timeStr + '</span>' +
      '</div>' +
      '<div class="win-time-row">' +
        '<span class="win-time-label">최고 기록</span>' +
        '<span class="win-time-val">' + (isNewRecord ? timeStr : prevBest) + '</span>' +
      '</div>' +
    '</div>';

  const newRecordHtml = isNewRecord ? '<div class="win-new-record">NEW RECORD!</div>' : '';

  const ov = document.createElement('div');
  ov.id = 'win-overlay';
  ov.innerHTML =
    '<div class="win-box">' +
      '<div class="win-title">STAGE ' + stageNum + ' CLEAR</div>' +
      newRecordHtml + timesHtml +
      '<div class="win-btns">' +
        '<button id="win-restart">다시 시작</button>' +
        '<button id="win-next">다음 스테이지</button>' +
        '<button id="win-stages">스테이지 선택</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(ov);

  document.getElementById('win-restart').addEventListener('click', () => { _hideWin(); _resetBoard(); });
  document.getElementById('win-next').addEventListener('click', () => { _hideWin(); showGameScreen(stageNum + 1); });
  document.getElementById('win-stages').addEventListener('click', () => { _hideWin(); showStageScreen(); });
}

// ─── 전체 스테이지 완료 화면 ──────────────────────────
function _showAllClear(progress) {
  const { timeStr, isNewRecord, prevBest } = progress || { timeStr: '00:00', isNewRecord: false, prevBest: '--:--' };

  // 스테이지별 최고 기록 행
  const stageRows = STAGES.map(s => {
    const best = getStageBestTime(s.num) || '--:--';
    return '<div class="ac-stage-row">' +
      '<span class="ac-stage-name">STAGE ' + s.num +
        ' <span class="ac-stage-sub">' + BOARD_SIZE_LABEL[s.boardSize] + ' · ' + DIFFICULTY_LABEL[s.difficulty] + '</span>' +
      '</span>' +
      '<span class="ac-stage-time">' + best + '</span>' +
    '</div>';
  }).join('');

  // 합계 시간
  const totalMs = getTotalBestMs();
  const totalStr = totalMs !== null ? _formatTotalTime(totalMs) : '--:--';

  const newRecordHtml = isNewRecord
    ? '<div class="win-new-record ac-newrecord">STAGE 9 · NEW RECORD!</div>'
    : '';

  const ov = document.createElement('div');
  ov.id = 'win-overlay';
  ov.className = 'all-clear-overlay';
  ov.innerHTML =
    '<div class="all-clear-box">' +
      '<div class="ac-trophy">🏆</div>' +
      '<div class="ac-title">ALL STAGES CLEAR!</div>' +
      '<div class="ac-count">9 / 9</div>' +
      newRecordHtml +

      // 총 합계
      '<div class="ac-total-wrap">' +
        '<span class="ac-total-label">전체 합계 기록</span>' +
        '<span class="ac-total-time">' + totalStr + '</span>' +
      '</div>' +

      // 스테이지별 기록 목록
      '<div class="ac-records">' + stageRows + '</div>' +

      // 버튼
      '<div class="ac-btns">' +
        '<button id="ac-btn-retry">처음부터 다시 도전하기</button>' +
        '<button id="ac-btn-stages">스테이지 선택으로 돌아가기</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(ov);

  document.getElementById('ac-btn-retry').addEventListener('click', () => {
    _hideWin();
    showGameScreen(1);
  });
  document.getElementById('ac-btn-stages').addEventListener('click', () => {
    _hideWin();
    showStageScreen();
  });
}

// ─── 성공 오버레이 제거 ──────────────────────────────
function _hideWin() {
  document.getElementById('win-overlay')?.remove();
  _solved = false;
}

// =====================================================
// 일시정지 기능
// =====================================================
function _isPausable() {
  // 타이머가 한 번이라도 작동했고, 클리어되지 않은 상태
  return (timerState.running || timerState.elapsedMs > 0) && !_solved;
}

function _updatePauseBtn() {
  const btn = document.getElementById('btn-pause');
  if (!btn) return;
  btn.disabled = !_isPausable() && !_paused;
  btn.style.opacity = (btn.disabled) ? '0.35' : '';
}

function showPause() {
  if (_paused || !_isPausable()) return;
  _paused = true;
  timerStop();
  _updatePauseBtn();
  _updateHintBtn();
  _updateCheckBtn();

  const elapsed = timerGetElapsed();
  const timeStr = _timerFormat(elapsed);
  const stageNum = gameState.stageNum;

  const ov = document.createElement('div');
  ov.id = 'pause-overlay';
  ov.innerHTML =
    '<div class="pause-box">' +
      '<div class="pause-title">PAUSE</div>' +
      '<div class="pause-time">' + timeStr + '</div>' +
      '<div class="pause-btns">' +
        '<button id="pause-resume">계속하기</button>' +
        '<button id="pause-restart">다시 시작</button>' +
        '<button id="pause-stages">스테이지 선택</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(ov);

  document.getElementById('pause-resume').addEventListener('click', () => {
    hidePause();
  });
  document.getElementById('pause-restart').addEventListener('click', () => {
    _hidePause();
    _resetBoard();
  });
  document.getElementById('pause-stages').addEventListener('click', () => {
    _hidePause();
    _paused = false;
    showStageScreen();
  });
}

function hidePause() {
  if (!_paused) return;
  _hidePause();
  if (!_solved) timerStart();
  _updatePauseBtn();
  _updateHintBtn();
  _updateCheckBtn();
}

function _hidePause() {
  document.getElementById('pause-overlay')?.remove();
  _paused = false;
}

// =====================================================
// 게임 방법 팝업
// =====================================================
let _howtoGameWasRunning = false; // howto 오픈 시 타이머 작동 여부

function showHowTo() {
  if (document.getElementById('howto-overlay')) return; // 이미 열려있음

  // 게임 중이면 타이머만 조용히 정지 (pause 오버레이 없이)
  _howtoGameWasRunning = timerState.running && !_paused && !_solved;
  if (_howtoGameWasRunning) timerStop();

  // 최초 확인 기록
  try { localStorage.setItem('walllink_howto_seen', '1'); } catch {}

  const G = '#686890'; // 점 색
  const W = 5;         // wall stroke-width
  const DR = 3;        // dot radius

  // 공통 3×3 도트 그리드 (110×110 viewBox, 간격 40, 패딩 15)
  function dots(extra) {
    const pts = [[15,15],[55,15],[95,15],[15,55],[55,55],[95,55],[15,95],[55,95],[95,95]];
    return pts.map(([x,y]) => `<circle cx="${x}" cy="${y}" r="${DR}" fill="${G}"/>`).join('') + (extra||'');
  }
  function wall(x1,y1,x2,y2,c) {
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${W}" stroke-linecap="round"/>`;
  }
  function num(x,y,n,c) {
    return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" fill="${c}" font-size="17" font-weight="800" font-family="'Courier New',monospace">${n}</text>`;
  }
  function svg(content) {
    return `<svg viewBox="0 0 110 110" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${content}</svg>`;
  }

  // ── 목표 SVG: 4×4 칸 그리드 — 실제 게임처럼 구불구불한 고리 ──
  // 도트: 15,40,65,90,115 (간격 25, viewBox 130×130)
  function dots5() {
    const pos = [15,40,65,90,115];
    return pos.flatMap(y => pos.map(x =>
      `<circle cx="${x}" cy="${y}" r="${DR}" fill="${G}"/>`
    )).join('');
  }
  function svg5(c) {
    return `<svg viewBox="0 0 130 130" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${c}</svg>`;
  }
  function g5(x1,y1,x2,y2) { // 초록 벽선
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#5ab870" stroke-width="3.5" stroke-linecap="round"/>`;
  }
  function n5(col,row,n) { // 셀 숫자 (col·row = 0-based)
    return `<text x="${15+col*25+12.5}" y="${15+row*25+12.5}" text-anchor="middle" dominant-baseline="central" fill="rgba(240,168,48,0.9)" font-size="12" font-weight="800" font-family="'Courier New',monospace">${n}</text>`;
  }

  // 루프 경로 (16개 엣지, 닫힌 고리):
  // (15,15)→(65,15) → (65,40)→(115,40) → (115,90)→(90,90)
  // → (90,115)→(15,115) → (15,15)로 복귀
  const goalSvg = svg5(dots5() +
    g5(15,15,40,15) + g5(40,15,65,15) +          // 상단 좌측 2칸
    g5(65,15,65,40) +                              // 꺾임 (↓)
    g5(65,40,90,40) + g5(90,40,115,40) +          // 2행 우측 2칸
    g5(115,40,115,65) + g5(115,65,115,90) +       // 우측 아래 (↓)
    g5(115,90,90,90) +                             // 3행 우측 꺾임
    g5(90,90,90,115) +                             // 꺾임 (↓)
    g5(90,115,65,115) + g5(65,115,40,115) + g5(40,115,15,115) + // 하단 3칸
    g5(15,115,15,90) + g5(15,90,15,65) + g5(15,65,15,40) + g5(15,40,15,15) + // 좌측 (↑)
    n5(1,0,2) + n5(3,0,1) +
    n5(0,1,1) + n5(3,1,2) +
    n5(3,2,2) +
    n5(0,3,2) + n5(2,3,2));

  // ── 규칙 1: 숫자 = 그 칸에 접한 선의 수 ──
  // 왼쪽: 2가 쓰인 칸에 2개 선 (정답)
  const r1Good = svg(dots() +
    wall(15,15,55,15,'#5ab870') + wall(55,15,55,55,'#5ab870') +
    num(35,35,'2','#f0a830'));
  // 오른쪽: 2가 쓰인 칸인데 선이 3개 (오답)
  const r1Bad = svg(dots() +
    wall(15,15,55,15,'#e06060') + wall(55,15,55,55,'#e06060') + wall(15,55,55,55,'#e06060') +
    num(35,35,'2','#e06060'));

  // ── 규칙 2: 선이 모두 하나로 이어진 고리 ──
  // 왼쪽: 하나의 닫힌 사각형 고리
  const r2Good = svg(dots() +
    wall(15,15,55,15,'#5ab870') + wall(55,15,55,55,'#5ab870') +
    wall(15,55,55,55,'#5ab870') + wall(15,15,15,55,'#5ab870'));
  // 오른쪽: 3개 선만 그려져 열려 있음 (끊긴 고리)
  const r2Bad = svg(dots() +
    wall(15,15,55,15,'#e06060') + wall(55,15,55,55,'#e06060') +
    wall(15,55,55,55,'#e06060') +
    `<circle cx="15" cy="15" r="5" fill="none" stroke="#e06060" stroke-width="2.5"/>` +
    `<circle cx="15" cy="55" r="5" fill="none" stroke="#e06060" stroke-width="2.5"/>`);

  // ── 규칙 3: 한 점에서 선이 3개 이상 만나면 안 됨 ──
  // 왼쪽: 한 점에서 선 2개만 만남 (L자, 올바름)
  const r3Good = svg(dots() +
    wall(55,15,55,55,'#5ab870') + wall(15,55,55,55,'#5ab870'));
  // 오른쪽: 한 점에서 선 3개 (T자, 고리 불가)
  const r3Bad = svg(dots() +
    wall(15,55,55,55,'#e06060') + wall(55,55,95,55,'#e06060') + wall(55,15,55,55,'#e06060') +
    `<circle cx="55" cy="55" r="6" fill="none" stroke="#e06060" stroke-width="2.5"/>`);

  // ── 규칙 4: 숫자 없는 칸은 자유 ──
  const r4Num = svg(dots() +
    wall(55,15,55,55,'#f0a830') +
    num(35,35,'1','#f0a830'));
  const r4Free = svg(dots() +
    wall(15,15,55,15,'#5ab870') + wall(55,15,55,55,'#5ab870') + wall(15,55,55,55,'#5ab870') +
    `<text x="35" y="80" text-anchor="middle" fill="rgba(140,145,175,0.9)" font-size="11" font-weight="700">숫자 없음</text>`);

  function rule(no, text, good, bad, goodLabel, badLabel) {
    return `
      <div class="howto-rule">
        <div class="rule-title"><span class="rule-no">${no}</span>${text}</div>
        <div class="rule-examples">
          <div class="rule-ex">${good}<div class="ex-label good">${goodLabel || '올바른 예'}</div></div>
          <div class="rule-ex">${bad}<div class="ex-label bad">${badLabel || '잘못된 예'}</div></div>
        </div>
      </div>`;
  }

  const ov = document.createElement('div');
  ov.id = 'howto-overlay';
  ov.innerHTML = `
    <div class="howto-box" role="dialog" aria-modal="true" aria-label="게임 방법">
      <div class="howto-header">
        <h2 class="howto-title">게임 방법</h2>
        <button class="howto-close" id="howto-close" aria-label="닫기">✕</button>
      </div>

      <div class="howto-content">

        <div class="howto-goal">
          <div class="howto-goal-svg-wrap">
            <div class="howto-goal-svg">${goalSvg}</div>
            <div class="howto-goal-example-label">완성 예시</div>
          </div>
          <div class="howto-goal-text">
            <div class="howto-goal-title">목표</div>
            <p>점과 점 사이에 선을 그어<br><strong>하나의 닫힌 고리</strong>를 완성하세요.</p>
            <p class="howto-goal-sub">고리는 시작도 끝도 없이<br>이어진 하나의 테두리입니다.</p>
          </div>
        </div>

        <div class="howto-rules">
          ${rule(1,
            '숫자는 그 칸에 접한 선의 수입니다.',
            r1Good, r1Bad,
            '선 2개 → ✓',
            '선 3개 → ✗ (숫자는 2)')}
          ${rule(2,
            '모든 선이 하나로 이어진 고리여야 합니다.',
            r2Good, r2Bad,
            '닫힌 고리 → ✓',
            '끝이 열려 있음 → ✗')}
          ${rule(3,
            '한 점에서 선이 3개 이상 만나면 안 됩니다.',
            r3Good, r3Bad,
            '2개만 만남 → ✓',
            '3개 만남 → ✗')}
          <div class="howto-rule">
            <div class="rule-title"><span class="rule-no">4</span>숫자 없는 칸은 선 개수가 자유입니다.</div>
            <div class="rule-examples">
              <div class="rule-ex">${r4Num}<div class="ex-label" style="color:var(--wall)">숫자 있는 칸</div></div>
              <div class="rule-ex">${r4Free}<div class="ex-label good">숫자 없는 칸 (자유)</div></div>
            </div>
          </div>
        </div>

        <div class="howto-controls">
          <div class="howto-ctrl-title">조작 방법</div>
          <div class="howto-ctrl-grid">
            <div class="ctrl-row">
              <span class="ctrl-key">🖱 클릭</span>
              <span class="ctrl-desc">선 그리기 / 지우기</span>
            </div>
            <div class="ctrl-row">
              <span class="ctrl-key">👆 탭</span>
              <span class="ctrl-desc">선 그리기 / 지우기</span>
            </div>
            <div class="ctrl-row">
              <span class="ctrl-key">▬ / ✕</span>
              <span class="ctrl-desc">벽·X표시 모드 전환</span>
            </div>
            <div class="ctrl-row">
              <span class="ctrl-key">↩ ↪</span>
              <span class="ctrl-desc">실행 취소 / 다시 실행</span>
            </div>
          </div>
        </div>

        <div class="howto-tips">
          <div class="howto-tip">
            <div class="howto-tip-title">💡 힌트</div>
            <div class="howto-tip-desc">아직 그리지 않은 정답 선 하나를 자동으로 그려줍니다.<br>스테이지당 최대 3회 사용할 수 있습니다.</div>
          </div>
          <div class="howto-tip">
            <div class="howto-tip-title">🔍 오류 확인</div>
            <div class="howto-tip-desc">잘못 그린 선을 빨간색으로 2초간 표시합니다.<br>스테이지당 최대 3회 사용할 수 있습니다.</div>
          </div>
          <div class="howto-tip-note">두 기능 모두 시간 페널티는 없습니다.</div>
        </div>
      </div>

      <button class="howto-confirm" id="howto-confirm">확인</button>
    </div>`;
  document.body.appendChild(ov);

  document.getElementById('howto-close').addEventListener('click', _hideHowTo);
  document.getElementById('howto-confirm').addEventListener('click', _hideHowTo);
  ov.addEventListener('click', e => { if (e.target === ov) _hideHowTo(); });
}

function _hideHowTo() {
  document.getElementById('howto-overlay')?.remove();
  if (_howtoGameWasRunning && !_paused && !_solved) {
    timerStart();
    _howtoGameWasRunning = false;
  }
}

// =====================================================
// 힌트 기능
// =====================================================
function _resetHint() {
  hintState.remaining = HINT_MAX;
  _updateHintBtn();
}

function _updateHintBtn() {
  const btn = document.getElementById('ctrl-hint');
  if (!btn) return;
  const label = btn.querySelector('.ctrl-label');
  if (label) label.textContent = '힌트 ' + hintState.remaining + '/' + HINT_MAX;
  btn.disabled = hintState.remaining <= 0 || _paused || _solved || !_bp;
}

function _applyHint() {
  if (_paused || _solved || hintState.remaining <= 0 || !_bp) return;

  const puzzle = gameState.puzzle;
  if (!puzzle?.solution) return;

  const { size } = _bp;
  const { H, V } = puzzle.solution;

  // 아직 벽으로 놓지 않은 정답 엣지 수집 (X 표시도 후보 포함)
  const candidates = [];
  for (let r = 0; r <= size; r++) {
    for (let c = 0; c < size; c++) {
      if (H[r][c] === 1 && hEdges[r][c] !== 1) candidates.push({ type: 'h', r, c });
    }
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size; c++) {
      if (V[r][c] === 1 && vEdges[r][c] !== 1) candidates.push({ type: 'v', r, c });
    }
  }

  if (candidates.length === 0) return;

  // 사용 횟수 감소 (undo해도 복구하지 않음)
  hintState.remaining--;
  _updateHintBtn();

  // 무작위로 하나 선택 후 엣지 적용 (타이머 시작·히스토리·클리어 판정 포함)
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  _applyEdge(pick.type, pick.r, pick.c, 1);

  // 초록색 하이라이트 2초
  const edgeEl = document.getElementById('edge-' + pick.type + '-' + pick.r + '-' + pick.c);
  if (edgeEl) {
    edgeEl.style.stroke = '#5ab870';
    edgeEl.style.filter = 'drop-shadow(0 0 5px rgba(90,184,112,0.75))';
    edgeEl.style.transition = 'stroke 0.6s ease, filter 0.6s ease';
    setTimeout(() => {
      if (edgeEl.isConnected) {
        edgeEl.style.stroke = '';
        edgeEl.style.filter = '';
        setTimeout(() => { if (edgeEl.isConnected) edgeEl.style.transition = ''; }, 650);
      }
    }, 1500);
  }
}

// =====================================================
// 오류 확인 기능
// =====================================================
const CHECK_MAX = 3;
let checkState = { remaining: CHECK_MAX };

function _resetCheck() {
  checkState.remaining = CHECK_MAX;
  _updateCheckBtn();
}

function _updateCheckBtn() {
  const btn = document.getElementById('ctrl-check');
  if (!btn) return;
  const label = btn.querySelector('.ctrl-label');
  if (label) label.textContent = '오류 ' + checkState.remaining + '/' + CHECK_MAX;
  btn.disabled = checkState.remaining <= 0 || _paused || _solved || !_bp
    || !!document.getElementById('howto-overlay');
}

function _applyCheck() {
  if (_paused || _solved || checkState.remaining <= 0 || !_bp) return;
  if (document.getElementById('howto-overlay')) return;

  const puzzle = gameState.puzzle;
  if (!puzzle?.solution) return;

  const { size } = _bp;
  const { H, V } = puzzle.solution;

  // 현재 배치된 모든 벽 엣지 수집
  const placedWalls = [];
  for (let r = 0; r <= size; r++)
    for (let c = 0; c < size; c++)
      if (hEdges[r][c] === 1) placedWalls.push({ type: 'h', r, c });
  for (let r = 0; r < size; r++)
    for (let c = 0; c <= size; c++)
      if (vEdges[r][c] === 1) placedWalls.push({ type: 'v', r, c });

  // 그려진 선이 없으면 차감 없이 안내만
  if (placedWalls.length === 0) {
    _showCheckToast('선을 먼저 그려주세요.', 'neutral');
    return;
  }

  // 정답 엣지 총 수 계산
  let totalSolutionEdges = 0;
  for (let r = 0; r <= size; r++)
    for (let c = 0; c < size; c++)
      if (H[r][c] === 1) totalSolutionEdges++;
  for (let r = 0; r < size; r++)
    for (let c = 0; c <= size; c++)
      if (V[r][c] === 1) totalSolutionEdges++;

  // 잘못된 선 (솔루션에 없는 벽)
  const wrongEdges = placedWalls.filter(e =>
    e.type === 'h' ? H[e.r][e.c] !== 1 : V[e.r][e.c] !== 1
  );

  // 올바르게 그린 선 / 아직 안 그린 정답 선
  const correctCount = placedWalls.length - wrongEdges.length;
  const missingCount = totalSolutionEdges - correctCount;

  // 횟수 차감
  checkState.remaining--;
  _updateCheckBtn();

  if (wrongEdges.length === 0) {
    const msg = missingCount === 0
      ? '완벽해요! 모든 선이 맞아요.'
      : '현재까지 잘하고 있어요! 아직 ' + missingCount + '개 선이 남았어요.';
    _showCheckToast(msg, 'good');
  } else {
    _showCheckToast('잘못된 선 ' + wrongEdges.length + '개 · 아직 그릴 선 ' + missingCount + '개', 'bad');

    // 빨간 하이라이트 1.5초 후 페이드
    wrongEdges.forEach(e => {
      const el = document.getElementById('edge-' + e.type + '-' + e.r + '-' + e.c);
      if (!el) return;
      el.style.stroke = '#FF5252';
      el.style.filter = 'drop-shadow(0 0 5px rgba(255,82,82,0.75))';
      el.style.transition = 'stroke 0.6s ease, filter 0.6s ease';
      setTimeout(() => {
        if (el.isConnected) {
          el.style.stroke = '';
          el.style.filter = '';
          setTimeout(() => { if (el.isConnected) el.style.transition = ''; }, 650);
        }
      }, 1500);
    });
  }
}

// kind: 'good' | 'bad' | 'neutral'
function _showCheckToast(msg, kind) {
  document.getElementById('check-toast')?.remove();
  const toast = document.createElement('div');
  toast.id = 'check-toast';
  toast.className = 'check-toast check-toast-' + kind;
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('check-toast-hide');
    setTimeout(() => toast.remove(), 400);
  }, 1600);
}

// =====================================================
// 스테이지 선택 화면 — 렌더링 및 화면 전환
// =====================================================
function showStageScreen() {
  // 게임 중 뒤로 가기 시 타이머·일시정지 상태 정리
  timerStop();
  _hidePause();
  _solved = false;

  const grid = document.getElementById('stage-grid');
  grid.innerHTML = '';

  // 전체 클리어 시 배너 표시
  const wrapper = document.querySelector('.stage-select-wrapper');
  document.getElementById('all-clear-banner')?.remove();
  if (isAllCleared()) {
    const totalMs  = getTotalBestMs();
    const totalStr = totalMs !== null ? _formatTotalTime(totalMs) : '--:--';
    const banner = document.createElement('div');
    banner.id = 'all-clear-banner';
    banner.className = 'all-clear-banner';
    banner.innerHTML =
      '<span class="acb-trophy">🏆</span>' +
      '<span class="acb-text">ALL STAGES CLEAR!</span>' +
      '<span class="acb-time">' + totalStr + '</span>' +
      '<button class="acb-view" id="acb-view-btn">전체 기록 보기</button>';
    // stage-grid 앞에 삽입
    wrapper.insertBefore(banner, grid);
    document.getElementById('acb-view-btn').addEventListener('click', () => _showAllClearStandalone());
  }

  STAGES.forEach(stage => {
    const unlocked = isStageUnlocked(stage.num);
    const cleared  = isStageCleared(stage.num);
    const best     = getStageBestTime(stage.num);

    const btn = document.createElement('button');
    btn.className = 'stage-card' +
      (cleared  ? ' cleared' : '') +
      (!unlocked ? ' locked'  : '');
    btn.disabled = !unlocked;
    btn.setAttribute('role', 'listitem');

    const diffColor = DIFFICULTY_COLOR[stage.difficulty];
    btn.style.setProperty('--card-accent', diffColor);

    btn.innerHTML =
      '<div class="stage-num">STAGE ' + stage.num + '</div>' +
      '<div class="stage-info">' +
        BOARD_SIZE_LABEL[stage.boardSize] + ' · ' + DIFFICULTY_LABEL[stage.difficulty] +
      '</div>' +
      (cleared  ? '<div class="stage-best">' + (best || '--:--') + '</div>' : '') +
      (!unlocked ? '<div class="stage-lock">🔒</div>' : '');

    if (unlocked) {
      btn.addEventListener('click', () => showGameScreen(stage.num));
    }
    grid.appendChild(btn);
  });

  showScreen('screen-stage');
}

// 스테이지 선택 화면에서 전체 기록 보기 (버튼 리스너는 _showAllClear 내부에서 처리)
function _showAllClearStandalone() {
  if (document.getElementById('win-overlay')) return;
  _showAllClear(null);
}

// 전체 클리어 수 (0 ~ 9)
function getTotalClearedCount() {
  return STAGES.filter(s => isStageCleared(s.num)).length;
}

// 모든 스테이지 클리어 여부
function isAllCleared() {
  return getTotalClearedCount() >= STAGES.length;
}

// =====================================================
// 이벤트 리스너 등록
// =====================================================
document.addEventListener('DOMContentLoaded', () => {

  // ── 메인 화면 ──
  document.getElementById('btn-solo').addEventListener('click', () => {
    showStageScreen();
  });

  document.getElementById('btn-records').addEventListener('click', () => {
    console.log('내 기록 (이후 단계에서 구현)');
  });

  // ── 스테이지 선택 화면 ──
  document.getElementById('btn-back-main').addEventListener('click', () => {
    showScreen('screen-main');
  });

  // ── 게임 플레이 화면 ──
  document.getElementById('btn-back-stage').addEventListener('click', () => {
    showStageScreen();
  });

  document.getElementById('btn-pause').addEventListener('click', () => {
    if (_paused) hidePause();
    else         showPause();
  });

  // 메인 화면 게임 방법 버튼
  document.getElementById('btn-howto').addEventListener('click', () => showHowTo());
  // 게임 화면 게임 방법 버튼
  document.getElementById('btn-howto-game').addEventListener('click', () => showHowTo());

  // 탭 전환 / 창 최소화 시 자동 일시정지
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !_paused && _isPausable() && !document.getElementById('howto-overlay')) showPause();
  });

  document.getElementById('ctrl-wall' ).addEventListener('click', () => _setMode('wall'));
  document.getElementById('ctrl-xmark').addEventListener('click', () => _setMode('xmark'));
  document.getElementById('ctrl-undo' ).addEventListener('click', () => _undoEdge());
  document.getElementById('ctrl-redo' ).addEventListener('click', () => _redoEdge());
  document.getElementById('ctrl-hint' ).addEventListener('click', () => _applyHint());
  document.getElementById('ctrl-check').addEventListener('click', () => _applyCheck());
  document.getElementById('ctrl-reset').addEventListener('click', () => _resetBoard());

  // 최초 접속 시 자동으로 게임 방법 표시
  try {
    if (!localStorage.getItem('walllink_howto_seen')) showHowTo();
  } catch {}

  console.log('WALL LINK 스크립트 로드 완료');
});
