# 독후감 서재 (Reading Log)

읽은 책을 짧게 기록하는 개인 **독후감 서재** 웹앱입니다. 표지·제목·글쓴이·완독일·별점과 **길이 제한 없는 독후감**을 남기고,
메인 화면에서는 표지를 **한 줄에 5권씩** 정렬해 한눈에 봅니다.

- `index.html` 한 파일로 동작합니다(외부 라이브러리·폰트·빌드 도구 없음).
- 기록은 이 기기(`localStorage` `rl.*`)에 저장되고, Supabase `family_state` 테이블의 `family_id='reading-log'` 행으로 기기 간 자동 동기화됩니다.
- 다른 기기에서 처음 열면 클라우드 기록을 불러오며, 아무것도 바꾸지 않은 빈 기기는 서버 기록을 덮어쓰지 않습니다.

## 기능

- **메인 화면**
  - `📚 독후감 서재` · 완독 권수 · 검색창(`제목·글쓴이 검색`) · `+ 기록 추가`
  - 분류 탭 `전체 / 웹소설 / 소설 / 시 / 기타`(권수 표시) + 정렬 `최근 완독순 / 오래된 완독순 / 별점 높은순 / 제목순`
  - 책 그리드: 2/3 북커버(그림자) 아래 **제목 · 글쓴이 · 별점(반 별 + 숫자)** 3줄. 데스크톱(≥1024px) **5열**, 768px~ 4열, 600px~ 3열, 모바일 2열
  - 표지가 없거나 로드에 실패하면 분류별 색의 **타이포그래피 기본 표지**로 자동 대체
  - 기록이 없으면 안내와 `+ 첫 책 기록하기` 버튼(예시 책이 실제 데이터에 섞이지 않음)
- **상세 화면** (추가·조회·수정 공용)
  - 상단: `← 목록으로` · 저장 상태(`자동 저장됨` / `저장 중...` / `오프라인(기기 저장)`) · `삭제`(확인 후) · `저장하기`
  - 좌측: 큰 2/3 표지 미리보기, `표지 검색하기` 패널(현재 제목 자동 입력 → 결과 클릭 시 링크 적용), 직접 이미지 링크 붙여넣기(`https://...`), `표지 제거`
  - 우측: 분류 칩 4종(`웹소설` `소설` `시` `기타`), 책 제목, 글쓴이, 완독일(SVG 달력 아이콘), 별점(0.5점 단위 클릭 + 숫자 + 초기화)
  - 독후감: 길이 제한 없음, 입력한 만큼 높이가 늘어나는 textarea, 실시간 `공백 포함 N자 · 길이 제한 없음`
  - 자동 저장(디바운스)과 `저장하기` 즉시 저장, 작성 중 이탈 보호
- **안전**: 모든 값은 `textContent` 로만 표시하고, 표지 URL 은 `http(s)` 만 허용합니다(`javascript:` · `data:` 등 차단).

## 표지 검색

백엔드 없이 브라우저가 공개 API 를 직접 호출합니다.

| 소스 | 요청 | 표지 |
|---|---|---|
| Google Books | `https://www.googleapis.com/books/v1/volumes?q=…&maxResults=12` | thumbnail 의 `http→https`, `edge=curl` 제거 |
| Apple Books (iTunes) | `https://itunes.apple.com/search?term=…&entity=ebook&limit=12` | `artworkUrl100` 의 `100x100bb` → `600x600bb` |
| Open Library | `https://openlibrary.org/search.json?q=…&limit=10&fields=title,author_name,cover_i,cover_edition_key` | `covers.openlibrary.org/b/id/…-L.jpg` |

세 소스 결과를 번갈아 병합하고 제목·글쓴이 기준으로 중복을 지웁니다. 실패한 소스는 건너뛰고, 결과가 없으면 직접 링크를 붙여넣도록 안내합니다.

## 데이터

```jsonc
// localStorage: rl.state / rl.syncAt
{ "app": "reading-log", "version": 1, "touched": true,
  "books": [{ "id": "…", "title": "…", "author": "…",
              "category": "webnovel | novel | poem | etc",
              "rating": 4.5, "readDate": "2026-12-20",
              "cover": "https://…", "review": "…",
              "createdAt": 0, "updatedAt": 0 }] }
```
- Supabase: `family_state` 테이블의 `family_id='reading-log'` 행, `data` 에는 `rl.` 키만(`rl.syncAt` 제외).
- 동기화는 `updated_at` 이 더 최신인 쪽을 따르며, 오프라인일 때는 기기에 저장했다가 다음 저장 때 다시 맞춥니다.

## 배포

GitHub Pages 에 이 폴더를 그대로 올리면 됩니다(`main` 브랜치, 루트 `.nojekyll` 포함).
