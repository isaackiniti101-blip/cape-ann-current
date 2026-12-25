import datetime as dt, json, math, tempfile, time, traceback
import xml.etree.ElementTree as ET
import h5py,numpy as np, requests
now=dt.datetime.now(dt.timezone.utc)
base='https://noaa-s111-pds.s3.amazonaws.com/'
def grid(f):
    inst=next(v for v in f['SurfaceCurrent'].values() if v.name.split('/')[-1].startswith('SurfaceCurrent'))
    x,y,dx,dy=[float(inst.attrs[k]) for k in ('gridOriginLongitude','gridOriginLatitude','gridSpacingLongitudinal','gridSpacingLatitudinal')]
    print('Grid',x,y,dx,dy)
    assert 0<dx<.04 and 0<dy<.04
    if x>180: x-=360
    i,j=math.floor((-70.94-x)/dx),math.floor((42.43-y)/dy)
    w,h=math.ceil(.58/dx)+1,math.ceil(.43/dy)+1
    assert min(i,j)>=0
    frames=[]
    for g in inst.values():
        if not isinstance(g,h5py.Group) or 'values' not in g: continue
        t=g.attrs['timePoint']
        if isinstance(t,bytes): t=t.decode()
        stamp=int(dt.datetime.fromisoformat(str(t)).timestamp())
        z=g['values'][j:j+h,i:i+w]
        assert z.shape==(h,w)
        v=z['surfaceCurrentSpeed'].astype(float)
        d=z['surfaceCurrentDirection'].astype(float)
        ok=(v>=0)&(v<20)&(d>=0)&(d<=360)
        assert ok.sum()>100
        frames.append([stamp,np.where(ok,np.rint(v*100),-1).astype(int).ravel().tolist(),np.where(ok,np.rint(d),0).astype(int).ravel().tolist()])
    frames.sort()
    assert len(frames)>=48 and frames[-1][0]>now.timestamp()+36*3600
    return dict(x=x+i*dx,y=y+j*dy,w=w,h=h,dx=dx,dy=dy,frames=frames)
def ocean():
    cycle=now.replace(hour=now.hour//6*6,minute=0,second=0,microsecond=0)
    for k in range(4):
        date=cycle-dt.timedelta(hours=k*6)
        prefix=date.strftime('ed1.0.1/model_forecast_guidance/gomofs/%Y/%m/%d/%H/dcf2/regional/')
        listing=requests.get(base,params={'list-type':2,'prefix':prefix},timeout=25)
        listing.raise_for_status()
        keys=[e.text for e in ET.fromstring(listing.content).findall('.//{*}Key') if e.text.lower().endswith('.h5')]
        print(prefix,keys)
        if not keys: continue
        with tempfile.TemporaryFile() as p, requests.get(base+keys[0],stream=True,timeout=80) as r:
            r.raise_for_status()
            for chunk in r.iter_content(1024*1024): p.write(chunk)
            p.seek(0)
            with h5py.File(p,'r') as f: result=grid(f)
        return dict(result,source='NOAA GoMOFS',cycle=int(date.timestamp()))
    raise RuntimeError('No NOAA run available')
try:
    result=ocean()
    with open('site/ocean.json','w') as f: json.dump(result,f,separators=(',',':'),allow_nan=False)
    print('Forecast hours',len(result['frames']))
except Exception:
    traceback.print_exc()
    print('::warning::NOAA forecast unavailable, using regional data from Open-Meteo')
