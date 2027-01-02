import subprocess,time,wave
from playwright.sync_api import sync_playwright
w=wave.open('a.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(8000);w.writeframes(bytes(16000));w.close()
srv=subprocess.Popen(['python3','-m','http.server','8765','-d','dist']);time.sleep(1)
try:
  with sync_playwright() as p:
    g=p.chromium.launch().new_page()
    for op,opts in [('convert',{'fmt':'mp3'}),('create',{'fmt':'zip'}),('filter',{'name':'volume'}),('chapter',{}),('stream',{})]:
      g.goto('http://localhost:8765/');g.set_input_files('#pick','a.wav');g.wait_for_selector('#probe:has-text("audio")')
      g.select_option('#op',op)
      for k,v in opts.items():
        (g.select_option if k=='fmt' else g.fill)('#o_'+k,v)
      g.click('#run');g.wait_for_function("/完了|失敗/.test(document.querySelector('#status').textContent)",timeout=90000)
      st=g.inner_text('#status');print(op,st)
      assert st=='完了しました',g.text_content('#log')[-800:]
finally: srv.kill()
