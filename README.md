# TRPG 책장

TRPG 로그(코코포리아, Roll20, 그 밖의 HTML·TXT)를 모아 읽고, 비밀번호를 건 링크로 나누는 페이지입니다. https://harusal2.github.io/trpglogbookcase/
빌드 과정 없이 브라우저가 바로 읽는 ES 모듈입니다. Firebase 설정은 `config.js`, 보안 규칙은 `firestore.rules` 입니다.

- 로그인하지 않으면 로그는 그 브라우저의 IndexedDB(`log-shelf`)에만 저장됩니다. Google 로 로그인하면 계정(Firestore `users/{uid}`)에도 저장되어 다른 기기에서 보입니다. 본인만 읽을 수 있지만, 암호문이 아니므로 Firebase 콘솔을 볼 수 있는 사람(관리자)은 볼 수 있습니다.
- **실제 로그 파일을 이 저장소에 넣지 않습니다.**
- 공유 링크를 만들 때만, 브라우저에서 비밀번호로 잠근 암호문을 Firestore 에 올립니다(관리자 계정만).

## 구조

위에서 아래로만 부릅니다. 아래층은 위층을 모릅니다.

```
app.js         시작점. 주소 → 화면, 누른 것 → 할 일(CLICKS 표). 그리는 코드는 없음
files.js       HTML 내보내기, 백업·되돌리기
views/         화면 그리기
  library.js     책장(거르기·본문 찾기)        shelf-kit.js  디자인들이 같이 쓰는 책장 조각
  reader.js      읽는 화면 틀, 흘려 읽기         pager.js      쪽 넘기기
  lines.js       로그 한 줄 → HTML             progress.js   읽던 자리
  panels.js      옆 판(PANELS 표)              share.js      공유 판
  gate.js        공유받은 사람의 비밀번호 화면
dialogs/       창: add.js 넣기, edit.js 책 정보·표지, design.js 디자인, account.js 계정, fields.js 같이 쓰는 입력칸
designs/       디자인 하나에 파일 하나. index.js 가 목록
data/          state.js 지금 상태·보기 설정, storage.js IndexedDB, books.js 책 정보·표지·견본,
               sync.js 계정과 맞추기, pack.js 공유할 내용 추리기, cloud.js Firebase 창구
core/          화면을 모르는 바탕: parser.js 로그 읽기, zip.js 압축, crypt.js 잠그기, util.js
css/           base.css 공통, a·b·c·d.css 디자인별 (html 의 data-d 값으로 켜짐)
img/           1~6.jpg 기본 표지 사진(코드로 만든 그림), lib-*·read-* 디자인 미리보기, og.jpg 링크 썸네일
```

**책 정보(meta)** `id title series no rule date memo tags[] src at count ex chans[] marks[] cover cv{l 짜임 p 잉크 ph 사진} body chars[{n 원래 이름 a 표시 이름 c 색 r 역할(pc·me·nar) img h 숨김 cnt}] up 고친 때`, 이 기기에만 두는 표시 `dirty 안 올림 bn 서버에 있는 본문 조각 수`
**본문** `{ msgs: [{ t 탭 번호, k 종류, s 인물 번호, x 글, d 주사위[], a 수치 변화 }] }` 종류 `k` 는 `core/parser.js` 맨 위에 적혀 있습니다.

## 자주 고칠 일

- **안 읽히는 로그 모양**: `core/parser.js` 에 `ccfolia`·`roll20` 같은 함수를 하나 더 만들고 `parseLog` 에서 부릅니다. `Book.add(탭, 이름, 글, 색)` 만 부르면 제목·판정·내레이션 구분은 알아서 됩니다.
- **내레이션으로 볼 이름, 장 제목 규칙, 성공·실패 낱말**: `core/parser.js` 의 `NAR`, `Book.add`, `judge`.
- **디자인 추가**: `designs/e.js`(이름·책장·옆 칸) + `css/e.css` + `img/lib-e.jpg`·`img/read-e.jpg`, 그리고 `designs/index.js` 와 `index.html` 의 css 링크에 한 줄씩.
- **옆 판 추가**: `views/panels.js` 의 `PANELS` 에 한 칸, `index.html` 의 `#nav` 에 단추 하나.
- **단추 추가**: HTML 에 `data-이름` 을 달고 `app.js` 의 `CLICKS` 에 한 줄.
- **표지 짜임·잉크**: `data/books.js` 의 `LAYOUT`·`INK`. 번호로 저장되므로 순서를 바꾸지 말고 뒤에 더합니다.
- **다른 사람도 링크를 만들게 하기**: `firestore.rules` 의 `logshare` 와 `data/cloud.js` 의 `user().ok`. 무료 용량을 같이 쓰게 되는 점을 먼저 생각합니다.

저장된 책이 계속 열리도록 IndexedDB 이름, 책 정보의 칸 이름, 백업 파일의 `app: 'log-shelf'` 는 바꾸지 않습니다. 칸을 새로 만들면 `fixMeta` 가 기본값을 채웁니다.

## 계정

책은 늘 기기(IndexedDB)에 먼저 저장하고 `data/sync.js` 가 서버와 맞춥니다. 그래서 인터넷이 끊겨도 읽고 고칠 수 있습니다.

- 로그인한 책장은 `log-shelf-계정번호` 로 따로 둡니다. 로그인 전 책장(`log-shelf`)의 책은 물어보고 옮기며, 서버에 다 올라간 책만 원래 자리에서 지웁니다. 로그아웃하면 받아 둔 계정 책장을 기기에서 지웁니다.
- 받을 때는 지난번 뒤로 바뀐 책 정보만 받고, 본문은 펼칠 때 받습니다(무료 전송량을 아끼려고). 맞추는 때: 고치고 1.2초 뒤, 창을 다시 볼 때, 다시 연결될 때.
- 같은 책을 두 기기에서 고치면 나중에 고친 쪽(`up`)이 남습니다. 버린 책은 서버에 버렸다는 표시(`del`)만 남깁니다.
- 무료 요금제(Spark)는 모든 이용자가 저장 1GiB, 하루 쓰기 2만·읽기 5만 번을 같이 씁니다. 넘으면 돈이 나가지 않고 그날 저장이 멈추며, 고친 것은 기기에 남았다가 나중에 올라갑니다.

## 공유 링크

`#s-링크번호(20자)`. 내용은 `core/crypt.js` 가 PBKDF2(60만 번)와 AES-GCM 으로 잠급니다. 비밀번호는 어디에도 저장하지 않으므로 잊으면 새 링크를 만들어야 합니다.
링크를 가진 사람은 암호문을 내려받아 비밀번호를 계속 넣어 볼 수 있으니, 짧거나 뻔한 비밀번호는 피합니다.
`firestore.rules` 를 고치면 Firebase 콘솔에 다시 게시해야 합니다.

## 시험과 배포

```
python3 tests/check.py    # 로그 읽기, 네 디자인, 쪽 넘기기, 계정, 공유, 내보내기, 백업
npm run lint
```

main 에 올리면 `.github/workflows/pages.yml` 이 배포합니다. 파일 버전(`?v=`)은 `tools/stamp.mjs` 가 붙이므로 손댈 것이 없습니다.
