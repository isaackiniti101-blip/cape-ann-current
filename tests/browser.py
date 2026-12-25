"""Run against vite preview after a successful live forecast build."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url='http://127.0.0.1:4173/cape-ann-current/'
out=Path(os.getenv('CAPTURES','../'))
data=json.load(open('dist/forecast.json'))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium')
    page=b.new_page(has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    page.wait_for_function('navigator.serviceWorker.controller !== null')
    def btn(name):
        return page.get_by_role('button',name=name,exact=True)
    def pixel(x,y):
        return page.evaluate(f"Array.from(document.querySelector('canvas').getContext('2d').getImageData({x},{y},1,1).data)")
    for w,h,name in [(1280,800,'desktop'),(375,667,'small'),(844,390,'landscape'),(430,932,'large'),(390,844,'mobile')]:
        page.set_viewport_size(dict(width=w,height=h))
        page.wait_for_timeout(750)
        page.screenshot(path=out/(name+'.png'))
        assert page.locator('footer').evaluate('el=>el.scrollWidth<=el.offsetWidth')
        print(name,flush=True)
    land=pixel(186,380)
    ocean=pixel(308,448)
    page.touchscreen.tap(186,380)
    assert not page.locator('aside').count()
    slider=page.get_by_label('Forecast hour')
    slider.press('ArrowRight')
    page.wait_for_timeout(500)
    print(land,ocean,pixel(308,448))
    assert land==pixel(186,380) and ocean!=pixel(308,448)
    btn('Now').click()
    page.touchscreen.tap(301,460)
    page.locator('aside').wait_for(timeout=4000)
    page.wait_for_timeout(300)
    page.screenshot(path=out/'detail.png')
    print(page.locator('aside').inner_text())
    page.locator('summary').click()
    page.once('dialog',lambda d:d.accept('Test trip'))
    btn('Save forecast & note').click()
    assert 'Test trip' in page.locator('.entry').inner_text()
    btn('Delete entry').click()
    page.once('dialog',lambda d:d.accept('Test location'))
    btn('Save location').click()
    btn('Close').click()
    btn('Saved locations').click()
    page.get_by_text('Test location').click()
    btn('Close').click()
    btn('Recenter Cape Ann').click()
    btn('Saved locations').click()
    page.get_by_text('Blynman Canal',exact=True).click()
    assert page.locator('.grid').inner_text().count('Unavailable')==4
    assert 'ACT0841' in page.locator('aside').inner_text()
    btn('Close').click()
    btn('Recenter Cape Ann').click()
    for name in ['Waves','Period','Wind','Water temp','Currents']:
        page.locator('.mobile').click()
        page.locator('aside').get_by_text(name,exact=True).click()
        page.wait_for_timeout(400)
        print(name,pixel(308,448),flush=True)
    btn('Play').click()
    page.wait_for_timeout(1200)
    assert int(slider.input_value())>0
    btn('Pause').click()
    page.context.set_offline(True)
    page.reload()
    page.get_by_text('Offline',exact=False).first.wait_for()
    page.wait_for_timeout(500)
    assert int(slider.get_attribute('max'))>0
    print('Offline reload OK')
    page.context.set_offline(False)
    for mode in ['stale','error']:
        page=b.new_page(service_workers='block')
        page.route('**/forecast.json',lambda r:r.fulfill(json={**data,'updated':data['updated']-86400}) if mode=='stale' else r.abort())
        page.goto(url)
        page.locator('.status').filter(has_text='Stale forecast' if mode=='stale' else 'Forecast unavailable').wait_for(timeout=5000)
        print(mode,'OK')
    assert not errors,errors
