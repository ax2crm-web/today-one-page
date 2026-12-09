"""한국천문연구원 음양력 정보 API로 날짜의 일진을 가져옴.

사용법:
    python scripts/fetch_iljin.py              # 오늘
    python scripts/fetch_iljin.py 2021-06-20   # 지정한 날짜

인증키는 프로젝트 맨 위 .env 의 KASI_KEY 에서 읽음. 키 값은 어디에도 출력하지 않음.
"""

import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime
from pathlib import Path

API_URL = "https://apis.data.go.kr/B090041/openapi/service/LrsrCldInfoService/getLunCalInfo"
ENV_PATH = Path(__file__).resolve().parent.parent / ".env"


def fail(message: str) -> None:
    print(f"오류: {message}", file=sys.stderr)
    sys.exit(1)


def read_key() -> str:
    if not ENV_PATH.exists():
        fail(".env 파일이 없음 (프로젝트 맨 위에 KASI_KEY=인증키 한 줄 필요)")
    for line in ENV_PATH.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if line.startswith("KASI_KEY="):
            key = line[len("KASI_KEY="):].strip().strip('"').strip("'")
            if key:
                # Encoding 키든 Decoding 키든 한 번 풀어서 원래 값으로 (unquote_plus 는 + 를 공백으로 바꾸므로 쓰지 않음)
                return urllib.parse.unquote(key)
    fail(".env 에 KASI_KEY 가 없음")


def parse_date(args: list[str]) -> date:
    if not args:
        return date.today()
    try:
        return datetime.strptime(args[0], "%Y-%m-%d").date()
    except ValueError:
        fail("날짜는 YYYY-MM-DD 형식으로 입력")


def fetch(day: date, key: str) -> bytes:
    params = urllib.parse.urlencode({
        "solYear": f"{day.year:04d}",
        "solMonth": f"{day.month:02d}",
        "solDay": f"{day.day:02d}",
        "ServiceKey": key,
    })
    try:
        with urllib.request.urlopen(f"{API_URL}?{params}", timeout=15) as res:
            return res.read()
    except urllib.error.HTTPError as e:
        fail(f"API 응답 오류 (HTTP {e.code})")  # 요청 주소(키 포함)는 출력하지 않음
    except urllib.error.URLError as e:
        fail(f"네트워크 오류 ({e.reason})")


def text(item: ET.Element, tag: str) -> str:
    return (item.findtext(tag) or "").strip()


def main() -> None:
    day = parse_date(sys.argv[1:])
    raw = fetch(day, read_key())

    try:
        root = ET.fromstring(raw)
    except ET.ParseError:
        fail("응답을 해석할 수 없음 (XML 아님)")

    # 인증키 문제는 다른 구조로 옴
    auth_msg = root.findtext(".//returnAuthMsg")
    if auth_msg:
        fail(f"인증키 확인 필요 (Decoding 키인지, 활용신청이 승인됐는지) - {auth_msg.strip()}")

    code = (root.findtext("./header/resultCode") or "").strip()
    if code != "00":
        msg = (root.findtext("./header/resultMsg") or "").strip()
        fail(f"resultCode={code or '(없음)'} resultMsg={msg or '(없음)'}")

    item = root.find("./body/items/item")
    if item is None:
        fail("해당 날짜 정보 없음")

    iljin = text(item, "lunIljin")[:2]  # 기해(己亥) → 기해
    leap = "윤" if text(item, "lunLeapmonth") == "윤" else ""
    lunar = f"{leap}{text(item, 'lunYear')}-{text(item, 'lunMonth')}-{text(item, 'lunDay')}"

    print(f"양력: {day.isoformat()} ({text(item, 'solWeek')})")
    print(f"음력: {lunar}")
    print(f"일진: {iljin}")


if __name__ == "__main__":
    main()
