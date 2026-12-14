# AIFFEL Campus Agent Code Review Templete
- 개발자 : 김채영
- 리뷰어 : 홍성인

# ART(Agent Review Template)
[x]  **1. 원하는 기능이 의도한 대로 동작하나요?**
- 요청(프롬프트)한 기능이 정상적으로 구현되었는지?
- 실제 실행 화면/결과물을 캡처하여 근거로 첨부

> README에 적힌 기능(9개 스테이지, 5×5·7×7·10×10, 난이도 3단계, 최고 기록 저장, 힌트·오류 확인, 실행 취소·다시 실행)이 대부분 의도대로 동작합니다.
> Chrome에서 `index.html`을 직접 열고 마우스로 선을 클릭해 1단계부터 클리어까지 진행해 확인했습니다.
> 9개 퍼즐 모두 저장된 정답이 숫자 조건을 만족하고, 하나의 닫힌 고리를 이루는 것도 스크립트로 검증했습니다(불일치 0건).

| 첫 접속 시 게임 방법 | 메인 화면 | 스테이지 선택(잠금) |
|:---:|:---:|:---:|
| <img src="Review_fig/01_howto_first_visit.png" width="220"> | <img src="Review_fig/02_main.png" width="220"> | <img src="Review_fig/03_stage_select_locked.png" width="220"> |

| 숫자 상태 표시(충족=회색, 초과=빨강) / X표시 | 오류 확인(잘못된 선 빨간 표시) | 힌트(정답 선 초록 표시) |
|:---:|:---:|:---:|
| <img src="Review_fig/05_play_number_status.png" width="220"> | <img src="Review_fig/08_error_check.png" width="220"> | <img src="Review_fig/08b_hint.png" width="220"> |

| 일시정지 | 스테이지 클리어 + 최고 기록 | 클리어 후 다음 스테이지 해금 |
|:---:|:---:|:---:|
| <img src="Review_fig/07_pause.png" width="220"> | <img src="Review_fig/09_stage1_clear.png" width="220"> | <img src="Review_fig/10_stage_select_after_clear.png" width="220"> |

| 전체 클리어 화면(STAGE 9) |
|:---:|
| <img src="Review_fig/12_all_clear.png" width="220"> |

**동작하지 않거나 의도와 다른 부분**
- **페이지를 열고 처음 들어간 스테이지에서 `힌트`·`오류` 버튼이 비활성화된 채로 남습니다.**
  `showGameScreen()`(script.js L521-540)이 `buildGameBoard()`보다 먼저 `_resetHint()`·`_resetCheck()`를 부릅니다. 이 시점에는 `_bp`가 `null`이라 `btn.disabled = ... || !_bp`(L1577, L1644)가 `true`가 됩니다. 일시정지했다가 다시 시작하거나 다른 스테이지로 다시 들어가야 활성화됩니다.
  (실행 확인: 첫 진입 시 `hint.disabled=true, check.disabled=true` → 일시정지/재개 후 `false`)

  <img src="Review_fig/06_bug_hint_check_disabled.png" width="220">

- **메인 화면의 `내 기록` 버튼은 아무 화면도 열지 않습니다.** 콘솔에 `내 기록 (이후 단계에서 구현)`만 출력됩니다(L1808-1810). 스테이지별 최고 기록 자체는 스테이지 선택 카드와 전체 클리어 화면에 표시됩니다.
- `wall-link-puzzles-no-zero.json`은 코드에서 읽지 않습니다. 같은 데이터가 `script.js`의 `PUZZLES`에 그대로 들어 있습니다(내용 일치 확인).
- 화면 폭이 좁으면(480px) 클리어 창 버튼 글자가 두 줄로 줄바꿈됩니다(`다시 시/작`, `다음 스테이/지`).

[ ]  **2. 보안 검토를 수행했나요?**
- API 키, 비밀번호 등 민감 정보가 코드에 하드코딩되지 않았는지
- 사용자 입력값 검증 등 기본 보안 사항 확인
- 외부 데이터/의존성 사용 시 출처와 위험 검토했는지

> 저장소에 개발자가 보안 검토를 했다는 기록은 없습니다. 리뷰어가 직접 확인한 결과는 아래와 같습니다.

- **민감 정보 하드코딩: 없음.** API 키, 토큰, 비밀번호가 없고 서버 통신(`fetch` 등)도 없는 순수 정적 페이지입니다.
- **외부 의존성: 없음.** 외부 라이브러리, CDN, 웹폰트를 쓰지 않고 시스템 폰트만 사용합니다.
- **입력값 검증: 클릭 좌표는 안전하게 처리됩니다.** `_svgToEdge()`(L717-741)가 좌표를 보드 범위로 제한하고, 범위 밖이면 `null`을 돌려줍니다. `localStorage` 값을 읽을 때 `JSON.parse`를 `try/catch`로 감싼 점도 좋습니다.
- **개선 필요: `localStorage` 값을 `innerHTML`에 그대로 넣습니다.** 스테이지 카드(L1765-1771)와 전체 클리어 화면(L1277-1282)이 저장된 `bestTime` 문자열을 검증 없이 HTML로 넣습니다. `walllink_stage_1`의 `bestTime`을 HTML로 바꿔 보니 태그가 그대로 렌더링되었고, `onerror` 스크립트도 실행되었습니다(`document.title` 변경 확인).
  같은 브라우저의 저장소를 조작해야 가능한 문제라 위험도는 낮습니다. 다만 `textContent`를 쓰거나 `MM:SS` 형식을 검사하면 쉽게 막을 수 있습니다.

  <img src="Review_fig/14_localstorage_html_injection.png" width="220">

- 참고: 정답(`solution`)과 기록이 모두 클라이언트에 있어, 소스 보기로 정답을 보거나 기록을 고칠 수 있습니다. 서버가 없는 개인용 게임이라 보안 문제라기보다 설계상 한계로 봤습니다.

[ ]  **3. 에러가 난 부분을 디버깅하여 "문제를 해결한 기록"을 남겼나요?**
- 에이전트가 만든 코드의 오류를 어떻게 발견하고 수정했는지
- 새로운 시도 및 추가 실험이 기록되어 있는지

> 디버깅이나 실험 기록은 찾지 못했습니다.

- 커밋 4개가 모두 `Add files via upload` / `Update README.md`라서, 코드가 어떤 과정을 거쳐 수정되었는지 히스토리로 알 수 없습니다.
- README에는 기능 목록과 개발 환경만 있고, 오류와 해결 과정은 없습니다.
- 흔적은 남아 있습니다. 코드 주석의 `STEP 6`·`STEP 7`·`STEP 8`처럼 단계별로 구현한 흔적이 있고, 콘솔 디버그용 `debugBoardStatus()`(L1076-1092)도 있습니다. 파일명 `wall-link-puzzles-no-zero.json`과 데이터에 0 힌트가 하나도 없는 점으로 보아, 0을 빼는 시도를 했던 것으로 보입니다. 이런 과정을 README나 커밋 메시지에 남기면 이 항목을 충족할 수 있습니다.



# 참고 링크 및 코드 개선

## 1.리뷰 시 참고한 링크가 있다면 링크와 간략한 설명을 첨부합니다.

## 2.리뷰를 통해 개선을 제안할 부분이 있다면 내용과 간략한 설명을 첨부합니다.

### ① 첫 스테이지 진입 시 힌트·오류 버튼이 비활성화되는 버그 수정
`_resetHint()`·`_resetCheck()`가 게임판(`_bp`)을 만들기 전에 실행됩니다. 그래서 `!_bp` 조건 때문에 버튼이 꺼진 채로 남습니다. 두 줄을 `buildGameBoard()` 뒤로 옮기면 해결됩니다.

```js
// script.js - showGameScreen()
  document.getElementById('hud-label').textContent = 'STAGE ' + stageNum;
  timerReset();
  _updatePauseBtn();
-  _resetHint();
-  _resetCheck();

  buildGameBoard(boardSize, difficulty);
+  _resetHint();    // _bp가 만들어진 뒤에 버튼 상태 계산
+  _resetCheck();
  showScreen('screen-game');
```

### ② `localStorage` 값을 `innerHTML`에 넣지 않기
`bestTime`은 사용자가 바꿀 수 있는 저장소 값인데, 지금은 HTML 문자열에 그대로 이어 붙입니다. 읽을 때 `MM:SS` 형식인지 검사하면 이상한 값이 화면에 들어오지 않습니다. 기록을 화면에 넣을 때 `textContent`를 쓰면 더 안전합니다.

```js
// 읽을 때 형식 검사
function getStageBestTime(num) {
  try {
    const raw = localStorage.getItem(storageKey(num));
    if (raw) {
      const t = JSON.parse(raw).bestTime;
      if (typeof t === 'string' && /^\d{2}:\d{2}$/.test(t)) return t;
    }
  } catch {}
  return null;
}

// 화면에 넣을 때 textContent 사용 (showStageScreen의 stage-best 예시)
if (cleared) {
  const bestEl = document.createElement('div');
  bestEl.className = 'stage-best';
  bestEl.textContent = best || '--:--';
  btn.appendChild(bestEl);
}
```

### ③ 퍼즐 데이터를 JSON 파일로 분리
`script.js` 안의 `PUZZLES`(약 300줄)와 `wall-link-puzzles-no-zero.json`에 같은 데이터가 두 번 들어 있습니다. 실제로 쓰는 것은 `script.js` 쪽뿐입니다. JSON 하나만 남기고 시작할 때 읽어 오면, 퍼즐을 추가하거나 고칠 때 한 곳만 바꾸면 됩니다. 로직 코드도 짧아집니다.

```js
let PUZZLES = {};

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await fetch('wall-link-puzzles-no-zero.json');
    PUZZLES = await res.json();
  } catch (e) {
    console.error('[WALL LINK] 퍼즐 데이터를 불러오지 못했습니다.', e);
  }
  // ... 기존 이벤트 리스너 등록
});
```

> 참고: `fetch`는 `file://`로 직접 열면 브라우저가 막습니다. GitHub Pages나 로컬 서버(`python -m http.server`)에서 실행해야 합니다.

# 총평
