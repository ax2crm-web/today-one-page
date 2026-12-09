# 한국천문연구원 음양력 정보 API 명세 (오늘의 한 장용)

이 파일은 scripts/fetch_iljin.py를 만들 때 읽는 명세임. 운세 재료인 "일진"을 날짜별로 가져오는 데 씀.

## 1. 하는 일

양력 날짜 하나를 보내면, 그 날의 음력 날짜와 간지(일진 · 월 간지 · 세차)를 돌려줌.

## 2. 호출 주소

```
https://apis.data.go.kr/B090041/openapi/service/LrsrCldInfoService/getLunCalInfo
```

- 방식 : GET
- 응답 형식 : XML

## 3. 요청값

| 이름 | 필수 | 형식 | 예 | 설명 |
|---|---|---|---|---|
| ServiceKey | 필수 | 문자열 | (인증키) | 공공데이터포털에서 받은 인증키 |
| solYear | 필수 | 4자리 | 2026 | 양력 연 |
| solMonth | 필수 | 2자리 | 12 | 양력 월. 한 자리 달은 앞에 0을 붙임 (예 : 03) |
| solDay | 필수로 씀 | 2자리 | 09 | 양력 일. 한 자리 날은 앞에 0을 붙임 (예 : 05) |

요청 예

```
https://apis.data.go.kr/B090041/openapi/service/LrsrCldInfoService/getLunCalInfo?solYear=2026&solMonth=12&solDay=09&ServiceKey=(인증키)
```

## 4. 인증키 다루는 방법

- 인증키는 프로젝트 맨 위의 .env 파일에 `KASI_KEY=인증키` 한 줄로 있음
- 스크립트가 .env를 직접 읽음. Claude는 .env를 열어 보지 않음 (권한 규칙으로 읽기 거부)
- 스크립트는 읽은 키를 **urllib.parse.unquote로 한 번 풀고**, 요청 주소를 만들 때 urlencode로 한 번만 인코딩함. 이렇게 하면 .env에 Encoding 키(%2B 같은 글자가 들어 있음)와 Decoding 키 중 어느 것을 넣어도 동작함
- unquote_plus는 쓰지 않음 (키에 들어 있는 + 가 공백으로 바뀜)
- 인증키 값은 화면 출력, 로그, 오류 메시지 어디에도 남기지 않음. 오류를 보여 줄 때 요청 주소 전체를 출력하지 않음

## 5. 응답 구조

정상 응답

```xml
<response>
  <header>
    <resultCode>00</resultCode>
    <resultMsg>NORMAL SERVICE.</resultMsg>
  </header>
  <body>
    <items>
      <item>
        <lunYear>2021</lunYear>
        <lunMonth>05</lunMonth>
        <lunDay>11</lunDay>
        <lunLeapmonth>평</lunLeapmonth>
        <lunIljin>기해(己亥)</lunIljin>
        <lunWolgeon>갑오(甲午)</lunWolgeon>
        <lunSecha>신축(辛丑)</lunSecha>
        <solYear>2021</solYear>
        <solMonth>06</solMonth>
        <solDay>20</solDay>
        <solWeek>일</solWeek>
      </item>
    </items>
  </body>
</response>
```

(값은 2021-06-20 예시. 실제 응답에는 solJd, solLeapyear, lunNday, 페이지 정보 등이 더 있음)

| 응답 항목 | 뜻 | 이 앱에서 |
|---|---|---|
| lunIljin | 일진 (그 날의 간지) | **씀.** 앞의 한글 두 글자만 씀 (기해(己亥) → 기해) |
| lunYear · lunMonth · lunDay | 음력 연 · 월 · 일 | 음력 날짜로 출력 |
| lunLeapmonth | 윤달 여부 (평 / 윤) | 윤이면 음력 날짜 앞에 "윤"을 붙임 |
| lunWolgeon | 월 간지 | 쓰지 않음 (음력 달 기준으로 나와 사주의 월주와 다를 수 있음) |
| lunSecha | 세차 (연 간지) | 쓰지 않음 (기준 확인 전) |

## 6. 오류 처리

- resultCode가 00이 아니면 resultCode와 resultMsg를 알려 줌
- 인증키 문제는 위 구조가 아니라 다른 XML로 올 수 있음. 예 : `<OpenAPI_ServiceResponse>` 안의 `returnAuthMsg`에 `SERVICE_KEY_IS_NOT_REGISTERED_ERROR`. 이 경우 "인증키 확인 필요 (Decoding 키인지, 활용신청이 승인됐는지)"라고 알려 줌
- item이 없으면 "해당 날짜 정보 없음"으로 알려 줌
- 네트워크 오류는 한 번만 알리고 멈춤 (반복 호출하지 않음)

## 7. 확인된 점과 주의점

- 인증키는 활용신청 후 바로 발급됨 (2026-12-03 확인)
- 월 간지(lunWolgeon)는 절기가 아니라 음력 달 기준으로 나옴. 2015-01-10 조회 시 병자가 나옴 (사주 월주로는 정축)
- 일일 호출 한도가 있으므로 같은 날짜를 반복 호출하지 않음. 한도는 공공데이터포털 활용신청 화면에서 확인
- 이 스크립트는 날짜의 일진을 구하는 데만 씀. 생년월일은 입력받거나 저장하지 않음 (내 일주는 웹 화면에서 계산해 내 계정 정보에 저장함)
