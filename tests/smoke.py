import subprocess,time,wave,shutil,sys,os
from playwright.sync_api import sync_playwright
os.makedirs('fx',exist_ok=True)
for n in 'ab':
  w=wave.open(f'fx/{n}.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(8000);w.writeframes(bytes(16000));w.close()
open('fx/s.srt','w').write('1\n00:00:00,000 --> 00:00:01,000\ntest\n')
shutil.copy(subprocess.check_output(['fc-match','-f','%{file}','DejaVu Sans'],text=True),'fx/f.ttf')
srv=subprocess.Popen(['python3','-m','http.server','8765','-d','dist'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
bad=[]
def run(g,op,files=(),opts={},save=None):
  try:
    g.goto('http://localhost:8765/');g.check('#all')
    if files:
      g.set_input_files('#pick',['fx/'+f for f in files]);g.wait_for_function(f'document.querySelectorAll("#files li").length=={len(files)}')
    g.select_option('#op',op)
    for k,v in opts.items(): g.eval_on_selector('#o_'+k,'(e,v)=>e.value=v',v)
    g.click('#run');g.wait_for_function("/完了|失敗/.test(document.querySelector('#status').textContent)",timeout=60000)
    assert g.inner_text('#status')=='完了しました',g.text_content('#log')[-300:]
    if save:
      with g.expect_download() as d: g.locator('#out a').first.click()
      d.value.save_as('fx/'+save)
    print('ok',op,flush=True)
  except Exception as e: bad.append(op);print('NG',op,str(e)[:350],flush=True)
with sync_playwright() as p:
  g=p.chromium.launch().new_page()
  run(g,'gen',save='v.mp4')
  run(g,'ffcmd',['v.mp4','a.wav'],{'cmd':'-i /in/v.mp4 -i /in/a.wav -c:v copy -c:a aac /out/av.mp4'},'av.mp4')
  run(g,'suba',['av.mp4','s.srt'],save='sub.mp4')
  run(g,'frames',['v.mp4'],save='p.png')
  for op in ['convert','cut','audio','meta','info','edit','chapter','stream']: run(g,op,['av.mp4'])
  run(g,'split',['av.mp4'],{'t':'2'});run(g,'subx',['sub.mp4']);run(g,'burn',['v.mp4','s.srt','f.ttf'])
  run(g,'merge',['av.mp4','av.mp4']);run(g,'overlay',['v.mp4','p.png'],{'key':'0x00ff00'});run(g,'mix',['a.wav','b.wav'])
  run(g,'bsf',['av.mp4'],{'name':'h264_mp4toannexb','fmt':'h264'});run(g,'seq',['p.png']);run(g,'filter',['a.wav'],{'name':'volume'})
  run(g,'complex',['v.mp4','v.mp4'],{'graph':'[0:v][1:v]hstack[v]'})
  run(g,'create',['a.wav','b.wav'],save='x.7z')
  for op in ['x','l','t','h']: run(g,op,['x.7z'])
  run(g,'add',['x.7z','s.srt']);run(g,'del',['x.7z'],{'sel':'b.wav'});run(g,'rn',['x.7z'],{'from':'a.wav','to':'c.wav'})
  run(g,'zcmd',['x.7z'],{'cmd':'l /in/x.7z'});run(g,'caps');run(g,'bench')
srv.kill();shutil.rmtree('fx')
print('failed:',bad);sys.exit(bool(bad))
