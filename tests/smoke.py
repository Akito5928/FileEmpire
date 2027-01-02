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
  run(g,'edit',['av.mp4'],{'fout':'0.3'});run(g,'edit',['v.mp4','f.ttf'],{'text':"テスト: 'A', 100%"});run(g,'edit',['a.wav'],{'eq1000':'3'})
  run(g,'overlay',['v.mp4','p.png'],{'w':'80','alpha':'0.5','key':'0x00ff00'})
  try:
    g.goto('http://localhost:8765/');g.set_input_files('#pick','fx/a.wav');g.wait_for_selector('#probe:has-text("audio")');g.select_option('#op','chain')
    for n,v in [('volume','0.5'),('highpass','f=200')]:
      g.fill('#o_name',n);g.fill('#o_arg',v);g.click('#chainadd')
    g.click('#run');g.wait_for_function("/完了しました|失敗/.test(document.querySelector('#status').textContent)")
    assert g.inner_text('#status')=='完了しました',g.text_content('#log')[-300:];print('ok chain')
  except Exception as e: bad.append('chain');print('NG chain',str(e)[:300])
  run(g,'create',['a.wav','b.wav'],save='x.7z')
  for op in ['x','l','t','h']: run(g,op,['x.7z'])
  run(g,'add',['x.7z','s.srt']);run(g,'del',['x.7z'],{'sel':'b.wav'});run(g,'rn',['x.7z'],{'from':'a.wav','to':'c.wav'})
  run(g,'zcmd',['x.7z'],{'cmd':'l /in/x.7z'});run(g,'caps');run(g,'bench')
  def same(name,f):
    try:
      with g.expect_download() as d: g.locator('#out a',has_text=name).click()
      assert open(d.value.path(),'rb').read()==open('fx/'+f,'rb').read()
      print('ok content',name)
    except Exception as e: bad.append('content '+name);print('NG content',name,str(e)[:200])
  run(g,'x',['x.7z']);same('a.wav','a.wav')
  run(g,'create',['a.wav'],{'vol':'8k','mx':'0'})
  try:
    vols=[]
    for i in range(g.locator('#out a').count()):
      with g.expect_download() as d: g.locator('#out a').nth(i).click()
      n=d.value.suggested_filename; d.value.save_as('fx/'+n); vols.append(n)
    assert len(vols)>1,vols
    run(g,'x',vols);same('a.wav','a.wav')
  except Exception as e: bad.append('volumes');print('NG volumes',str(e)[:200])
  try:
    g.goto('http://localhost:8765/');g.reload();g.set_input_files('#pick','fx/x.7z');g.wait_for_selector('#files li')
    g.click('#browse');g.wait_for_selector('#entries input');g.locator('#entries input').first.check();g.click('#run')
    g.wait_for_function("/完了|失敗/.test(document.querySelector('#status').textContent)")
    assert g.locator('#out a').count()==1;print('ok browse')
    g.check('#mt');g.select_option('#op','t');g.click('#run');g.wait_for_timeout(500)
    g.wait_for_function("/完了しました|失敗/.test(document.querySelector('#status').textContent)",timeout=60000)
    assert g.inner_text('#status')=='完了しました',g.text_content('#log')[-300:];print('ok 7z-mt')
  except Exception as e: bad.append('browse/mt');print('NG browse/mt',str(e)[:300])
  try:
    g.goto('http://localhost:8765/');g.set_input_files('#pick','fx/v.mp4' if os.path.exists('fx/v.mp4') else 'fx/a.wav')
    g.wait_for_selector('#suggest button');g.select_option('#op','convert');g.locator('#opts summary').click()
    g.fill('input[list=ffopts]','-ac');g.get_by_role('button',name='オプションを追加').click()
    assert '-ac' in g.input_value('#o_extra') and g.locator('#ffopts option').count()>500;print('ok options')
  except Exception as e: bad.append('options');print('NG options',str(e)[:300])
srv.kill();shutil.rmtree('fx')
print('failed:',bad);sys.exit(bool(bad))
