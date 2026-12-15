#!/bin/bash
# Finder에서 실행해도 현재 폴더를 정확히 찾도록 합니다.
APP_DIR="$(cd "$(dirname "$0")" && pwd)"
MY_IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"

clear
echo "=============================================="
echo "       명리학 사주 공부 노트 · 아이패드 연결"
echo "=============================================="
echo
if [ -z "$MY_IP" ]; then
  echo "Wi-Fi 주소를 찾지 못했습니다."
  echo "맥과 아이패드를 같은 Wi-Fi에 연결한 뒤 다시 실행하세요."
  echo
  read -r -p "창을 닫으려면 Enter를 누르세요..."
  exit 1
fi

echo "1) 맥과 아이패드를 같은 Wi-Fi에 연결하세요."
echo "2) 아이패드 Safari에서 아래 주소를 여세요."
echo
echo "       http://$MY_IP:8080"
echo
echo "3) Safari 공유 버튼 → '홈 화면에 추가'를 누르세요."
echo
echo "서버를 멈추려면 이 창에서 Control + C를 누르세요."
echo "이 창은 닫지 말고 그대로 두세요."
echo

if ! command -v python3 >/dev/null 2>&1; then
  echo "오류: python3를 찾지 못했습니다."
  echo "macOS 터미널에서 'xcode-select --install'을 실행한 후 다시 시도하세요."
  read -r -p "창을 닫으려면 Enter를 누르세요..."
  exit 1
fi

python3 -m http.server 8080 --directory "$APP_DIR"
echo
echo "서버가 종료되었습니다."
read -r -p "창을 닫으려면 Enter를 누르세요..."
