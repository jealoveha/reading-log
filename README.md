# 독후감 서재 (Reading Log)

읽은 책을 짧게 기록하는 개인 **독후감 서재** 웹앱 — 표지·제목·글쓴이·완독일·별점과 **길이 제한 없는 독후감**을 남기고,
메인 화면에서는 표지를 한 줄에 5권씩 정렬해 한눈에 봅니다.

- **단일 파일**: `index.html` 하나로 동작합니다(외부 라이브러리·폰트·빌드 도구 없음).
- **로컬 사본**: `downloads/reading-log.html` (같은 파일 복사본)
- **디자인 원본(시안)**: `downloads/reading-log-main-preview.png` · `downloads/reading-log-detail-preview.png`
  (사용자 확정 수정: "표지가 너무 커. 한줄에 5개 올수있게 해주고 사이즈 줄여줘. 그리고 제작해줘" → 메인 그리드를 5열로 줄임)
- **검증 스크린샷**: `downloads/reading-log-main-live.png`(1180×860) · `downloads/reading-log-detail-live.png`(1180×860) · `downloads/reading-log-mobile-live.png`(390×844) · `downloads/reading-log-cover-search-live.png`(1180×860, 표지 검색 패널 + 3사 바로가기 + 리디·교보·Apple Books 결과)
- **배포 주소**: `https://jealoveha.github.io/reading-log/` (저장소 `jealoveha/reading-log`, 공개, `main`·`gh-pages` 두 브랜치에 같은 커밋을 푸시)
- **표지 검색 중계 Edge Function (Supabase)**: `supabase/functions/book-cover-search/index.ts` (사용자 전달용 복사본 `downloads/book-cover-search-index.ts`)
  - 대시보드에 붙여넣어 배포하기 전까지는 앱이 조용히 `리디·교보 자동 검색 연결 전 · 아래 바로가기를 이용해 보세요` 한 줄 안내만 보여 주고, 기존 3소스 검색과 3사 바로가기 버튼으로 그대로 동작합니다.

---

## 1. 기능

### 메인 화면
- **상단 바**: `📚 독후감 서재` · `완독 N권` · 검색창(`제목·글쓴이 검색`) · `+ 기록 추가`
- **필터 바**: `전체 / 웹소설 / 소설 / 시 / 기타` 탭(각 권수 표시) + 정렬 `최근 완독순 / 오래된 완독순 / 별점 높은순 / 제목순`
- **책 그리드**: 2/3 비율 북커버(부드러운 그림자)와 그 아래 **제목 · 글쓴이 · 별점(반 별 + 숫자)** 3줄만.
  - 데스크톱·태블릿 가로(≥1024px, 예: 1180×860) **한 줄에 5권** (`grid-template-columns: repeat(5, minmax(0,1fr))`)
  - 768~1023px → 4열, 600~767px → 3열, 그 아래(모바일 390px 포함) → 2열
  - 1180×860 기준 첫 화면에 10권(5×2)이 모두 들어옵니다(카드 높이·여백을 그에 맞춰 조정).
- **표지 폴백**: 표지 URL 이 없거나 이미지 로드에 실패하면, 분류별 색·장식이 있는 **타이포그래피 기본 표지**(분류 태그 + 제목 + 글쓴이)로 자동 대체됩니다.
- **빈 상태**: 기록이 없으면 안내 문구와 `+ 첫 책 기록하기` 버튼만 보입니다. **가짜 예시 책은 저장 데이터에 들어가지 않습니다**(예시 책은 테스트·스크린샷의 seed 로만 사용).
- 검색·분류 결과가 없으면 별도의 "찾는 책이 없어요" 안내와 `검색·분류 초기화` 버튼을 보여 줍니다.

### 상세 화면 (추가·조회·수정 공용, 해시 라우팅 `#/book/<id>`)
- **상단 바**: `← 목록으로`, 저장 상태(`자동 저장됨` / `저장 중...` / `오프라인(기기 저장)`), `삭제`(확인 모달 후 삭제), `저장하기`(즉시 저장)
- **좌측 표지 영역**
  - 큰 `2/3` 표지 미리보기(로드 실패 시 기본 표지 + 안내 문구)
  - `표지 검색하기` 버튼 → 펼침형 **표지 검색 패널**(검색어에 현재 책 제목이 자동으로 들어가고, 열면 바로 검색)
  - 검색 결과는 **썸네일 + 제목 + 글쓴이 + 출처 라벨** 목록. 클릭하면 그 이미지 **링크(URL)** 가 표지로 적용되고 ✓ 표시됩니다.
  - **한국 서점 결과 우선**: Supabase Edge Function(`book-cover-search`)이 돌려주는 **리디 · 교보 · 알라딘** 결과를 맨 앞쪽에 우선 배치합니다(기존 Google Books·Apple Books·Open Library 결과와 URL·정규화 중복 제거, 최대 24개).
  - **3사 원클릭 바로가기 버튼**: `리디 ↗` · `교보 ↗` · `알라딘 ↗` — 현재 검색어(비어 있으면 책 제목)를 URL 인코딩해 새 탭(`target="_blank" rel="noopener noreferrer"`)으로 엽니다. 검색어를 입력할 때마다 href 가 실시간으로 바뀝니다.
  - 짧은 사용 팁: `새 탭에서 표지 길게 누르기/우클릭 → 이미지 주소 복사 → 위 링크 칸에 붙여넣기`
  - 중계 함수가 아직 없거나(404) 네트워크·CORS 오류가 나면 결과에는 아무 영향 없이 패널 안에 `리디·교보 자동 검색 연결 전 · 아래 바로가기를 이용해 보세요` 한 줄만 조용히 보입니다.
  - **직접 이미지 링크 붙여넣기** 입력칸(`https://...`, 입력 후 0.6초 또는 Enter/포커스 아웃 시 적용)
  - `표지 제거` 버튼(표지가 있을 때만 표시)
  - 표지 이미지 `<img>` 에는 모두 `referrerpolicy="no-referrer"` 를 붙입니다(리디·교보·알라딘 CDN 호환).
- **우측 정보·독후감 영역**
  - 분류 선택 칩: `웹소설 / 소설 / 시 / 기타` (딱 4가지)
  - 책 제목 입력칸(큰 제목)
  - 글쓴이 · 완독일(`<input type="date">` + **선 아이콘 SVG**, OS 이모지 📅 미사용) · 별점
    - 별점: 별의 왼쪽/오른쪽 절반을 눌러 **0.5점 단위(0.5~5.0)** 선택, 숫자 표시, `초기화` 버튼
  - **독후감**: `maxlength` 없음(길이 제한 없음). 입력한 만큼 `<textarea>` 높이가 자동으로 늘어납니다(auto-resize, 내부 스크롤 없음).
    우상단에 실시간 `공백 포함 N자 · 길이 제한 없음` 표시.
- **자동 저장**: 입력 후 0.45초 디바운스로 로컬 저장 → 0.35초 뒤 Supabase 동기화. `저장하기` 는 디바운스를 기다리지 않고 즉시 저장.
- **이탈 보호**: 저장 대기 중(`dirty`)에 창을 닫거나 새로고침하면 `beforeunload` 경고. 앱 안에서 뒤로 가면 대기 중인 저장을 먼저 flush 합니다.
- **빈 새 기록 정리**: `+ 기록 추가` 로 열어 아무것도 적지 않고 나가면 그 빈 기록은 목록에 남지 않습니다.

### 안전(XSS·위험 URL)
- 제목·글쓴이·독후감·표지 URL 등 모든 사용자 값은 `textContent` / DOM 속성으로만 그립니다(`innerHTML` 에 사용자 값 주입 없음).
- 표지 URL 은 `safeCoverUrl()` 로 검사: `http:`/`https:` 만 허용(`http://` 는 `https://` 로 올림, `//host/...` 허용), `javascript:` · `data:` · `vbscript:` · `ftp:` 등은 빈 값으로 버려 위험한 주소는 적용되지 않습니다.

---

## 2. 데이터 저장

### localStorage
| 키 | 내용 |
|---|---|
| `rl.state` | `{ app:'reading-log', version:1, touched:boolean, books:[Book...] }` |
| `rl.syncAt` | 마지막으로 서버와 맞춘 시각(ms epoch, 문자열) |

> 접두사 `rl.` 은 `writing-log`(`wl.*`) · `writing-log-2`(`wl2.*`) · 포켓몬 대시보드(`fp.*`) 등과 겹치지 않습니다.

### Book 스키마
```jsonc
{
  "id": "b…",                    // 고유 id
  "title": "채식주의자",
  "author": "한강",
  "category": "webnovel | novel | poem | etc",   // 웹소설 | 소설 | 시 | 기타
  "rating": 4.5,                 // 0 ~ 5, 0.5 단위 (0 = 별점 없음)
  "readDate": "2026-12-20",      // 완독일 YYYY-MM-DD (빈 문자열 가능)
  "cover": "https://…",          // 표지 이미지 URL (http(s)만, 없으면 "")
  "review": "…",                 // 독후감 — 길이 제한 없음
  "createdAt": 1766000000000,    // ms epoch
  "updatedAt": 1766000000000
}
```

### Supabase 동기화 (기존 프로젝트·테이블 공유, 행 분리)
`writing-log` 와 **같은 프로젝트·같은 테이블**을 쓰지만 키를 완전히 분리해 데이터가 섞이지 않습니다.

```js
APP_ID = 'reading-log'
PFX = 'rl.'            // STATE_KEY='rl.state', SYNC_KEY='rl.syncAt'
SUPABASE_URL = 'https://zntwhazvsokwrsrtzgml.supabase.co'
SUPABASE_TABLE = 'family_state'
FAMILY_ID = 'reading-log'    // family_id='reading-log' 행에만 읽고 쓴다
```
- **읽기**: 부팅 시 `GET /rest/v1/family_state?family_id=eq.reading-log&select=family_id,data,updated_at`
- **쓰기**: `POST /rest/v1/family_state?on_conflict=family_id` (`Prefer: resolution=merge-duplicates,return=minimal`), 본문 `[{ family_id:'reading-log', data:{ 'rl.state': '…json…' }, updated_at }]`
- `data` 에는 `rl.` 로 시작하는 키만 담고 `rl.syncAt` 은 제외합니다(`collectState()`).
- **최신 우선**: 서버 `updated_at` 이 이 기기의 `rl.syncAt` 보다 새로우면 서버 기록으로 복원, 반대면 올립니다.
- **빈 기기 보호**: 기록이 없는 기기(`touched=false`, `books=[]`)는 절대 서버를 덮어쓰지 않습니다.
- **오프라인**: 서버에 닿지 않으면 `오프라인(기기 저장)` 상태로 로컬에 계속 저장하고, 다음 저장 때 다시 동기화합니다.

---

## 3. 표지 검색 소스 (기존 3개 공개 API + Supabase Edge Function 중계)

검색할 때 **기존 세 공개 API 와 리디·교보·알라딘 중계 함수(Supabase Edge Function, 8초 타임아웃)를 동시에(병렬로)** 호출합니다.
결과는 먼저 **리디 → 교보 → 알라딘** 결과를 맨 앞쪽에 배치하고, 그 뒤에 기존 세 소스를 번갈아 담으며 URL 과 제목+글쓴이(첫 글쓴이) 기준으로 중복을 지워 최대 24개를 보여 줍니다(`mergeCoverResults(parts, koreanItems, max)`).

### 3-1. 기존 공개 API (브라우저가 직접 호출)

| 소스 | 요청 | 표지 변환 | 비고 |
|---|---|---|---|
| Google Books | `GET https://www.googleapis.com/books/v1/volumes?q=<검색어>&maxResults=12` | `imageLinks.thumbnail`/`smallThumbnail` → `https://` 로 바꾸고 `edge=curl` 제거 | 한국 도서 메타데이터가 가장 넓음. 다만 익명 요청 일일 할당량이 차면 `429` 가 올 수 있음 |
| Apple Books (iTunes Search) | `GET https://itunes.apple.com/search?term=<검색어>&entity=ebook&limit=12` | `artworkUrl100` 의 `100x100bb` → `600x600bb` (고해상도) | `country=KR` 는 결과가 0이라 기본(US) 카탈로그를 사용. 한국어판 전자책이 있는 제목(예: 어린 왕자)은 잘 나옴. 검색어와 무관한 결과는 앱에서 걸러 냄 |
| Open Library | `GET https://openlibrary.org/search.json?q=<검색어>&limit=10&fields=title,author_name,cover_i,cover_edition_key` | `cover_i` → `https://covers.openlibrary.org/b/id/<id>-L.jpg`, 없으면 `cover_edition_key` → `.../b/olid/<key>-L.jpg` | CORS `*`. 한국 도서는 일부만 표지 있음 |

### 3-2. 리디·교보·알라딘 (Supabase Edge Function `book-cover-search` 경유)

파일: `supabase/functions/book-cover-search/index.ts` (복사본 `downloads/book-cover-search-index.ts`)

| 소스 | 요청(함수 서버 쪽) | 표지 URL | 비고 |
|---|---|---|---|
| 리디 | `GET https://search-api.ridibooks.com/search?keyword=…&site=ridi-store&what=base&where=book&offset=0&limit=10` (JSON) | `https://img.ridicdn.net/cover/{b_id}/large` | 웹소설·e북·웹툰 포함. `b_id`·`title`·`author`(+`author2`) 사용. 브라우저 User-Agent 헤더가 없으면 Cloudflare 가 403 을 주므로 UA 를 붙여 호출 |
| 교보문고 | `GET https://search.kyobobook.co.kr/search?keyword=…` (HTML) | `https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/{bid}.jpg` | `<li class="prod_item">` 블록에서 `id="cmdtName_{pid}"` 제목·`<a class="author">` 저자·`data-bid`(ISBN 등 도서 코드) 추출. 상품코드(pid) 경로는 “제공된 상품이미지가 없습니다” 안내 이미지(34150B)가 내려와서 검색 페이지 지연 로딩 이미지와 같은 `data-bid` 경로를 쓴다 |
| 알라딘(선택) | `GET https://www.aladin.co.kr/ttb/api/ItemSearch.aspx?ttbkey=…&Query=…&Output=JS&Version=20131101&Cover=Big&MaxResults=10` | `item[].cover` (http→https 로 올림) | 환경 변수 `ALADIN_TTB_KEY` 가 있을 때만 호출. 없으면 `{ "ok": false, "reason": "no_key" }` 로 조용히 건너뜀 |

- **요청/응답 규격**
  - `GET /functions/v1/book-cover-search?q=<검색어>` · `OPTIONS` → `204` (CORS `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Headers: authorization, x-client-info, apikey, content-type`)
  - 빈 검색어 → `400 { "ok": false, "error": "query_required" }`, 100자 초과 검색어는 앞 100자만 사용
  - 응답: `{ query, results: [{ source, label, title, author, cover }], sources: { ridi, kyobo, aladin } }`
    - `source`: `ridi` | `kyobo` | `aladin`, `label`: `리디` | `교보` | `알라딘`, `cover`: 반드시 `https://`
    - `sources.<key>`: `{ ok: true, count }` 또는 `{ ok: false, reason }` (`no_key`, `timeout`, `http_403` …)
  - 각 소스 `AbortSignal.timeout(7000)` 로 병렬 호출(`Promise.allSettled`), 소스별 최대 10건, 검색어와 관련 있는 항목만 남기고 정확한 제목 일치를 먼저 정렬
  - 공개 저장소이므로 함수·문서 어디에도 실명·지명 같은 개인정보 문자열이 없습니다.
- **프론트엔드 연동**: `COVER_PROXY_URL = SUPABASE_URL + '/functions/v1/book-cover-search'` 를 `apikey`·`Authorization: Bearer <SUPABASE_KEY>` 헤더로 호출(8초 타임아웃). 실패해도 `pickerErrors` 에 넣지 않고 조용한 안내 한 줄만 보여 줍니다.

### 3-3. Supabase 대시보드에서 함수 배포하기 (사용자용)

1. https://supabase.com/dashboard → 프로젝트(`zntwhazvsokwrsrtzgml`) → **Edge Functions** → **Deploy a new function** → 이름 **`book-cover-search`**
2. 코드 편집기에 `downloads/book-cover-search-index.ts` 내용을 **통째로 붙여넣기** → **Deploy**
3. 함수 설정에서 **Verify JWT** 를 **OFF** 으로 변경 (앱은 publishable key 를 `Authorization: Bearer …` 로 보내므로 JWT 검증을 켜 두면 401 이 됩니다)
4. (선택) **알라딘도 자동 검색에 포함하려면** 함수의 **Secrets** 에 `ALADIN_TTB_KEY` = 알라딘 TTB 오픈API 키 추가. 없으면 알라딘만 조용히 건너뜁니다.
5. 배포 후 같은 주소 `https://zntwhazvsokwrsrtzgml.supabase.co/functions/v1/book-cover-search?q=소년이%20온다` 를 브라우저에서 열어 `results` 가 보이면 완료. 앱은 다시 배포하지 않아도 다음 검색부터 자동으로 리디·교보 결과를 받아옵니다.

- 실패한 소스는 결과 하단에 `사용할 수 없는 소스: …` 로 조용히 알리고, 나머지 소스 결과는 그대로 보여 줍니다.
- 모든 소스 실패/빈 결과일 때는 `직접 이미지 링크를 붙여넣을 수 있어요` 안내를 보여 줍니다(직접 URL 입력칸은 항상 열려 있음).
- **실제 검증 결과** (2026-12-25): 기존 공개 API·중계 Edge Function 모두 실제 응답으로 확인했습니다(아래 5절).

---

## 4. 파일 구성

```
work/reading-log/
├── index.html                  # 앱 전체 (CSS·JS 인라인, 단일 파일)
├── test_reading_log.py         # Playwright 종합 검증 스위트 (299 checks)
├── tools/check_cover_sources.py      # 기존 공개 표지 API 를 앱 UI 로 호출해 소스별 결과 확인 (Supabase 는 mock)
├── tools/check_book_cover_search.py  # Edge Function 을 Deno 로 로컬 실행해 실제 리디·교보 응답·표지 URL 검증
├── tools/shot_cover_search_live.py   # 라이브 페이지에서 표지 검색 패널 스크린샷 생성 (REST·중계는 mock)
├── supabase/functions/book-cover-search/index.ts  # 표지 검색 중계 Edge Function (Deno)
├── shots/                      # 테스트 보조 스크린샷 폴더
└── README.md
downloads/reading-log.html          # 단독 파일 복사본
downloads/book-cover-search-index.ts # Edge Function 복사본(대시보드에 붙여넣을 파일)
work/github-reading-log/            # GitHub Pages 배포용 (index.html, README.md, supabase/functions/book-cover-search/index.ts)
```

## 5. 테스트

```bash
cd work/reading-log
LD_LIBRARY_PATH=/workspace/tmp/libs/usr/lib/x86_64-linux-gnu TMPDIR=/workspace/tmp python3 test_reading_log.py
# 다른 주소의 사본 점검:  python3 test_reading_log.py https://<user>.github.io/reading-log/
# 기존 표지 API 점검:    LD_LIBRARY_PATH=… python3 tools/check_cover_sources.py 채식주의자 "소년이 온다" "어린 왕자"
# Edge Function 실제 검증:  python3 tools/check_book_cover_search.py   (Deno 필요, DENO_BIN 으로 경로 지정)
```

- Supabase 요청은 전부 Playwright `route` 로 가짜 서버(`FakeSB`)에 가로챕니다 — **실제 DB 에 쓰지 않습니다**.
- 표지 검색 API·이미지·중계 Edge Function 도 `CoverMock` 으로 가로채 네트워크 상태와 무관하게 같은 결과가 나오며, 그 밖의 외부 요청은 모두 차단합니다(`_catch` 는 로컬`127.0.0.1` 과 테스트 대상 페이지의 origin 만 통과).
- 최근 실행 결과: **299/299 통과** (`shots/test-output.txt`).
- 스위트 맨 끝에서 실제 Supabase 로 **읽기 전용 GET** 만 보내 `writing-log` · `writing-log-2` 등 기존 행의 `updated_at` 이 그대로인지, `reading-log` 행은 테스트가 쓰지 않았는지(없으면 그대로 없음, 사용자가 라이브 앱에서 먼저 기록을 남겼으면 그 행에 테스트용 mock 표지·테스트 id 가 없음) 확인합니다. 앱을 쓰지 않는 중에 돌리면 모든 행이 그대로임을 확인할 수 있고, 사용자가 동시에 편집 중인 행은 `updated_at` 이 바뀌어 보일 수 있습니다(테스트는 실제 DB 에 쓰지 않음).

검증 항목(요약):
1. 정적·개인정보: 제목, viewport/PWA 메타, 📅 미사용(SVG 아이콘), 실명·지명 문자열 없음, 상수(APP_ID/PFX/STATE_KEY/SYNC_KEY/FAMILY_ID/TABLE/URL), 분류 4종·탭 5개·정렬 4종
2. 빈 상태 → `+ 첫 책 기록하기` → 추가·자동 저장·push→ 목록 카드·새로고침 유지·빈 기록 자동 정리
3. 메인 5열(1180×860, 10권 5×2, 표지 2/3·폭 ≤190px·안 겹침·가로 넘침 0·한 화면에 들어옴) + 반응형(1024→5, 820→4, 768→4, 600→3, 390→2)
4. 분류 4종 필터·권수, 제목/글쓴이 검색, 결과 없음 안내·초기화, 정렬 4종(최근/오래된/별점/제목)
5. 상세 편집·디바운스 자동 저장·저장 상태 문구·`저장하기` 즉시 저장·새로고침 유지·삭제 확인 모달·삭제 반영
6. 표지 검색 UI: 제목 자동 입력·자동 검색·3소스 병합·중복 제거·무관 결과 제외·출처 라벨·썸네일 클릭 적용·표지 제거·직접 URL·위험 URL 차단·불량 이미지 폴백·빈 결과/전체 실패/일부 실패 안내
6-1. 리디·교보 중계(Edge Function): 3사 바로가기 버튼 URL·실시간 href 갱신(검색어 입력·비우면 책 제목·제목 수정), mock 응답 리디→교보→알라딘 우선 정렬·URL/정규화 중복 제거·출처 라벨·aladin http→https·잘못된 source/위험 표지 제거, 404·500·네트워크·깨진 JSON 폴백(기존 결과 유지 + 조용한 한 줄 안내, pickerErrors 미포함), 일부 한국 소스 실패 안내, 모든 표지 `<img>` 의 `referrerpolicy="no-referrer"`
7. 긴 독후감(5,600자) 입력·글자수·높이 자동 확장·내부 스크롤 없음·저장·새로고침 복원, 짧은 한 줄 허용
8. 반 별점 0.5~5.0 클릭·숫자·초기화·메인 카드 반 별
9. XSS/위험 URL: 제목·글쓴이·독후감·검색어에 태그 주입 시 실행 안 됨, `javascript:`/`data:` 표지 거부, `safeCoverUrl` 동작
10. Supabase mock: GET 범위, POST payload(`family_id='reading-log'`, `rl.*` 만, `rl.syncAt` 제외), 새 기기 복원, 서버 최신 우선, 로컬 최신 push, POST 실패→오프라인→재시도 성공, GET 실패 시 로컬 유지, 기존 `wl.*`/`fp.*` 키 무접촉
11. 상세 레이아웃: 1180 2단(검색 패널 펼쳐도 화면 안·넘침 0), 820 1단, 390 1단·상단 버튼 화면 안

### 표지 검색 중계 Edge Function 실제 검증 (2026-12-25, Deno 로 로컬 실행 → 실제 리디·교보 응답)

`tools/check_book_cover_search.py` 결과 **48/48 통과** (`deno check index.ts` 통과).

| 검색어 | 리디 | 교보 | 알라딘 | 합계 | 첫 결과(리디 → 교보) |
|---|---|---|---|---|---|
| `소년이 온다` | 3건 | 10건 | `no_key` | 13 | 리디 `소년이 온다`/한강 → 교보 `소년이 온다`/한강 |
| `시맨틱 에러` | 6건 | 10건 | `no_key` | 16 | 리디 `시맨틱 에러`/엔지, 저수리 → 교보 `시맨틱 에러`/저수리 |
| `채식주의자` | 10건 | 7건 | `no_key` | 17 | 리디 `개정판 \| 채식주의자`/한강 → 교보 `채식주의자`/한강 |
| `어린 왕자` | 10건 | 10건 | `no_key` | 20 | 리디 `어린왕자` → 교보 `어린 왕자` |

- 표지 이미지 URL 16건을 실제로 내려받아 전부 **HTTP 200 · image/jpeg** 확인:
  - 리디 `https://img.ridicdn.net/cover/{b_id}/large` (예: `6149000574` 소년이 온다, `3392000020` 시맨틱 에러)
  - 교보 `https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/{bid}.jpg` (예: `9788936434120` 소년이 온다·169KB, `4832401343877` 시맨틱 에러·103KB, `9791175911703` 어린 왕자·30KB — 모두 458×664 안팎 실제 표지 JPEG) — 상품코드(pid)로 부르면 34150B 안내 이미지가 와서 검사 스크립트가 이 크기를 placeholder 로 걸러냅니다.
- 리디 검색 API 는 일반 HTTP 클라이언트 User-Agent 로는 Cloudflare 403 을 주고, 브라우저 UA 를 붙이면 200 JSON 을 돌려줍니다 → 함수가 브라우저 UA·Referer·Origin 을 붙여 호출합니다.
- 알라딘은 `ALADIN_TTB_KEY` 가 없어 `{ "ok": false, "reason": "no_key" }` 로 건너뛰는 것까지 확인했습니다(키를 넣으면 같은 파서로 `item[]` 의 `title`·`author`·`cover` 를 읽습니다).
- 프로토콜 확인: `OPTIONS` 204 + CORS 헤더, 빈 검색어 400, POST 405, 150자 검색어 → 100자 절단.

### 실제 표지 API 검증 (2026-12-25, 앱 UI + 실제 네트워크, Supabase 는 mock)
| 검색어 | Google Books | Apple Books | Open Library | 합계 |
|---|---|---|---|---|
| `채식주의자` | `429` 할당량 초과(이 환경 IP) | 0 | 1 (`covers.openlibrary.org/b/id/7412625-L.jpg`) | 1 |
| `소년이 온다` | `429` | 0 | 1 (`b/id/8047485-L.jpg`) | 1 |
| `어린 왕자` | `429` | 11 (한국어판, `600x600bb` 변환) | 1 (`Le petit prince`) | 12 |
| `불편한 편의점` | `429` | 0 | 0 | 0 (→ 직접 링크 안내) |

- 세 API 모두 **브라우저 CORS 허용** 확인(Google Books/Apple Books `access-control-allow-origin: *` 계열 응답, Open Library `*`). 단, Apple iTunes API 는 `Origin: null`(file://) 에는 ACAO 를 주지 않으므로 http(s) 로 열어야 합니다(로컬 서버·GitHub Pages 모두 해당).
- Google Books 는 이 환경의 공유 IP 에서 익명 일일 할당량이 차 `429` 를 반환했지만, CORS 헤더는 정상적으로 내려오고(응답 본문의 429를 앱이 읽어 실패 소스로 처리) 할당량이 남아 있는 네트워크에서는 그대로 동작합니다. 앱은 Google 이 실패해도 나머지 소스로 계속 검색합니다.
- Apple Books 는 `country=KR` 로 부르면 0건(한국 iTunes 도서 스토어 미운영)이라 기본 카탈로그로 호출하며, 한국어 전자책이 있는 제목(어린 왕자 등)은 한국어판 표지가 여러 개 나옵니다.
- 한국 웹소설은 기존 세 공개 API 에는 표지가 거의 없지만, **리디·교보 중계 함수**가 웹소설·e북 표지를 채워 줍니다. 중계 함수가 없을 때는 기본 타이포그래피 표지 + **3사 바로가기 버튼** + **직접 이미지 링크 붙여넣기**로 보완합니다.

## 6. 배포 방법 (GitHub Pages)

`work/github-reading-log/` 에 `index.html` · `README.md` · `.nojekyll` · `supabase/functions/book-cover-search/index.ts` 가 `main` 브랜치로 커밋되어 있고, 같은 커밋을 `gh-pages` 브랜치에도 푸시합니다.

```bash
cd work/github-reading-log
git add -A && git commit -m "..."
git push origin main && git push origin main:gh-pages
```

- 사이트 주소: `https://jealoveha.github.io/reading-log/` (GitHub Pages 소스 `gh-pages`). Supabase `family_id='reading-log'` 행으로 기기 간 동기화됩니다.
- 공개 저장소이므로 `index.html` · `README.md` · 함수 파일 어디에도 실명·지명 등 개인정보 문자열이 없습니다.
- 표지 검색 중계 함수는 저장소에는 소스만 두고(참고용), 실제 실행은 Supabase Edge Functions 에 사용자가 대시보드에서 붙여넣어 배포합니다(3-3절).
