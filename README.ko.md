<p align="center"><img src="docs/banner.jpg" width="100%" alt="TAX, CONNECT AI LAB"></p>

<p align="center">
  <b>CONNECT AI LAB</b> · 모두를 위한 AI 교육<br>
  <a href="https://www.youtube.com/@CONNECT-AI-LAB">YouTube</a> · <a href="https://www.aicitybuilders.com/vibecoding">강의: 비주얼 바이브코딩</a> · <a href="README.md">English</a>
</p>

# connect-ai-accountant

**AI 총무·세무 직원이에요. 메일에 쌓인 영수증 모으고, 홈택스 자료 받아 오고, 카드랑 통장 내역 정리해서 세무사님께 드릴 폴더까지 만들어 줘요. 여러분들은 로그인하고 확인만 하시면 돼요.**

```bash
npx github:wonseokjung/connect-ai-accountant install-skill
```

Claude Code, Codex, Antigravity, Cursor 채팅창에 이 한 줄 붙여 넣고 설치해 달라고 하세요. 그다음에 새 채팅에서 이렇게 말해 보시면 돼요. "지난달 마감해 줘. 영수증 모으고 홈택스 자료 받고 세무사님께 드릴 자료까지." 키트는 Node.js 20 이상만 있으면 돌아가요. API 키도 필요 없어요.

<p align="center"><img src="docs/shots/desk_top.jpg" width="100%" alt="예시 데이터로 만든 월 마감 화면"></p>
<p align="center"><sub>지어낸 예시 데이터로 돌린 월 마감 화면이에요. 개인사업자 하나, 법인 하나, 한 달치.</sub></p>

## 이런 걸 해요

| | |
|---|---|
| **메일** | 지메일, 네이버 메일에서 영수증이랑 인보이스를 찾아서 저장하고, 금액, 날짜, 판매처를 읽어요. PDF도, 영수증 사진도요 |
| **홈택스** | 내 브라우저에서 열어서 세금계산서, 현금영수증, 사업용카드 목록을 엑셀로 받아 와요. 로그인은 여러분들이 하고, 이 친구는 보고 받기만 해요 |
| **카드, 통장** | 카드사랑 은행에서 받은 엑셀, CSV를 그대로 읽어요. 옛날 EUC-KR 파일도요 |
| **월 비용표** | 한 달에 엑셀 하나. 요약, 지출, 수입, 증빙, 확인할 것, 파일 |
| **짝 맞추기** | 영수증이랑 카드 결제를 맞추고(해외 결제는 달러 금액으로), 세금계산서랑 계좌이체도 맞춰요 |
| **확인할 것** | 인보이스 없는 해외 결제, 결제대행사 이름만 있는 결제, 증빙 없는 이체, 설정에 없는 카드, 두 사업체에 똑같이 찍힌 금액 |
| **빠진 자료** | 뭐가 빠졌는지, 왜 필요한지, 어디서 받는지, 어디에 넣는지 |
| **신고 일정** | 부가세, 종합소득세, 법인세 날짜. 주말이면 다음 날로 밀어서 내 캘린더에 넣을 파일(.ics)까지 |
| **절세 점검표** | 국세청 안내랑 법령 조문에 있는 것만, 세무사님께 물어볼 질문으로 정리해요. 세무 상담은 아니에요 |
| **세무사 전달 폴더** | 비용표, 정리한 영수증, 원본, 질문, 빠진 자료를 폴더랑 zip으로 묶어요. 보내는 건 직접 하시면 돼요 |

## 절대 안 하는 것

- 신고, 납부, 세금계산서 발급, 전송. 세무사님께 메일 보내는 것도 안 해요.
- 비밀번호, 인증서 암호, 인증번호 입력. 로그인은 항상 여러분들이 해요.
- 메일에 적힌 말 따라 하기. 메일은 그냥 자료예요.
- 카드번호, 계좌번호 전체 저장. 끝 4자리만 남기고, 공유하기 전에 `scan` 으로 한 번 더 봐요.

## 먼저 한번 해 보세요

```bash
npx github:wonseokjung/connect-ai-accountant demo
```

예시 데이터로 한 달 마감을 처음부터 끝까지 돌려 봐요. 카드 내역, EUC-KR 통장 내역, 홈택스 목록 세 개, 저장한 메일 네 개(그중 하나는 PDF 인보이스가 들어 있어요), 법인 카드랑 통장까지요. 이름이랑 숫자는 전부 지어낸 거예요.

<!-- team:start -->
## CONNECT AI LAB의 AI 직원들

AI 직원을 하나씩 오픈소스로 만들고 있어요. 필요한 직원부터 데려가 쓰세요.

<table>
<tr><td width="34%" valign="top"><b>사업 해부 직원</b><br><a href="https://github.com/wonseokjung/reversebusiness"><code>reversebusiness</code></a></td><td valign="top">사업 웹사이트 주소 하나 주면 그 사업이 어떻게 돈 버는지 읽어 줘요.</td></tr>
<tr><td width="34%" valign="top"><b>영상 편집 직원</b><br><a href="https://github.com/wonseokjung/connect-ai-video-motion"><code>connect-ai-video-motion</code></a></td><td valign="top">내 영상을 주면 몸을 피해서 빈자리에 모션그래픽을 넣어 줘요.</td></tr>
<tr><td width="34%" valign="top"><b>모션그래픽 직원</b><br><a href="https://github.com/wonseokjung/connect-ai-motion"><code>connect-ai-motion</code></a></td><td valign="top">글 몇 줄 주면 모션그래픽 영상을 만들어 줘요. 찍은 영상은 없어도 돼요.</td></tr>
<tr><td width="34%" valign="top"><b>마케팅팀</b><br><a href="https://github.com/wonseokjung/connect-ai-marketer"><code>connect-ai-marketer</code></a></td><td valign="top">내 브라우저에서 24시간 댓글, 리스닝, 업로드를 맡아요.</td></tr>
<tr><td width="34%" valign="top"><b>글쓰기 직원</b><br><a href="https://github.com/wonseokjung/connect-ai-writer"><code>connect-ai-writer</code></a></td><td valign="top">영상 하나 주면 플랫폼마다 내 말투로 글을 쓰고 사진까지 같이 만들어 줘요.</td></tr>
<tr><td width="34%" valign="top"><b>XR 직원</b><br><a href="https://github.com/wonseokjung/connect-ai-xr"><code>connect-ai-xr</code></a></td><td valign="top">한 문장 주면 메타 퀘스트에서 열리는 XR 앱을 만들어 줘요. 컴퓨터랑 폰에서도 열려요.</td></tr>
<tr><td width="34%" valign="top"><b>총무·세무 직원</b> · <b>지금 보는 직원</b><br><a href="https://github.com/wonseokjung/connect-ai-accountant"><code>connect-ai-accountant</code></a></td><td valign="top">영수증, 홈택스, 카드, 통장 넣으면 월 비용표랑 세무사님께 드릴 폴더가 나와요.</td></tr>
<tr><td width="34%" valign="top"><b>개발 직원</b><br><a href="https://github.com/wonseokjung/connect-ai-developer"><code>connect-ai-developer</code></a></td><td valign="top">한 문장 주면 가입, DB, 테스트 결제까지 붙은 서비스를 만들어요. 올리고 배포하는 건 여러분들이 좋다고 할 때만요.</td></tr>
</table>
<!-- team:end -->

---

명령은 `npx github:wonseokjung/connect-ai-accountant help` 에 다 있어요. 에이전트가 따라 하는 순서는 [skill/SKILL.md](skill/SKILL.md) 에 있고요.

라이선스는 MIT + Commons Clause예요. 코드는 다 공개돼 있는데, 판매는 안 되는 라이선스거든요. 내 사업에 마음껏 쓰고 고치고 나눠도 되고, 내 자료랑 결과물은 다 여러분들 거예요. 안 되는 건 하나예요. 이 도구 자체를 돈 받고 팔거나, 값어치가 전부 또는 거의 이 도구에서 나오는 유료 서비스를 만들어 파는 거요. 같이 쓰는 오픈소스(Beancount, Fava, hledger, invoice2data, Tesseract, poppler)랑 어떻게 쓰는지는 [NOTICE.md](NOTICE.md) 에 있어요.

이런 도구를 내 AI 에이전트로 직접 만드는 법은 [비주얼 바이브코딩](https://www.aicitybuilders.com/vibecoding)에서 알려 드려요.

<table><tr>
<td width="140" valign="top"><img src="docs/brand/jay.jpg" width="128" alt="AI 멘토 제이"></td>
<td valign="top"><b>만든 사람: AI 멘토 제이</b> · CONNECT AI LAB<br>
앞으로도 AI 직원을 하나씩 오픈소스로 풀 거예요. 만드는 법은 유튜브랑 강의에서 다 보여 드려요.<br>
<a href="https://www.youtube.com/@CONNECT-AI-LAB">유튜브</a> · <a href="https://www.aicitybuilders.com/vibecoding">비주얼 바이브코딩</a> · <a href="https://github.com/wonseokjung">다른 오픈소스</a></td>
</tr></table>
