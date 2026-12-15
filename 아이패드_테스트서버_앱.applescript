-- Finder에서 .command 실행이 막히는 경우를 위한 클릭용 실행기입니다.
set launcher_path to POSIX path of (path to me)
set web_folder to do shell script "/usr/bin/dirname " & quoted form of launcher_path
set server_script to web_folder & "/아이패드_테스트서버.command"
tell application "Terminal"
  activate
  do script "chmod +x " & quoted form of server_script & "; " & quoted form of server_script
end tell
