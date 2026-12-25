"""Build a UTC, south-to-north Cape Ann subset. Never publish a partial current run."""
import concurrent.futures as futures
import datetime as dt
import json
import math
import os
from pathlib import Path
import tempfile
import xml.etree.ElementTree as ET

import h5py
import numpy as np
import requests
from astral import Observer
from astral.sun import sun

now = dt.datetime.now(dt.UTC)
base = 'https://noaa-s111-pds.s3.amazonaws.com/'
target = Path('public/forecast.json')


def stamp(s):
    if isinstance(s, bytes):
        s = s.decode()
    return int(dt.datetime.fromisoformat(s).replace(tzinfo=dt.UTC).timestamp())


def grid(f):
    units = {row[0]: row[2] for row in f['Group_F/SurfaceCurrent']}
    assert units[b'surfaceCurrentSpeed'] == b'knots'
    assert units[b'surfaceCurrentDirection'] == b'arc-degrees'
    assert int(f.attrs['horizontalDatumValue']) == 4326
    inst = next(iter(f['SurfaceCurrent'].values()))
    x,y,dx,dy = [float(inst.attrs[k]) for k in ('gridOriginLongitude','gridOriginLatitude',
                                                 'gridSpacingLongitudinal','gridSpacingLatitudinal')]
    if x > 180:
        x -= 360
    assert 0 < dx < .04 and 0 < dy < .04
    i,j = math.floor((-70.95-x)/dx), math.floor((42.43-y)/dy)
    w,h = math.ceil(.62/dx)+2, math.ceil(.43/dy)+2
    assert min(i,j) >= 0
    frames = []
    for g in inst.values():
        if not isinstance(g,h5py.Group) or 'values' not in g:
            continue
        z = g['values'][j:j+h,i:i+w]
        assert z.shape == (h,w)
        v,d = z['surfaceCurrentSpeed'],z['surfaceCurrentDirection']
        ok = (v>=0)&(v<20)&(d>=0)&(d<=360)
        assert ok.sum() > 100
        # Signed hundredths of a knot, east then north. Missing pair = null.
        u,n = [np.rint(v*100*fn(np.deg2rad(d))).astype(int) for fn in (np.sin,np.cos)]
        frames.append([stamp(g.attrs['timePoint']),[int(a) if valid else None
                       for a,valid in zip(np.stack([u,n],-1).flat,np.repeat(ok,2))]])
    frames.sort()
    return dict(x=x+i*dx,y=y+j*dy,w=w,h=h,dx=dx,dy=dy,frames=frames,
                depth=abs(float(f.attrs['surfaceCurrentDepth'])))


def validate(data):
    f = data['frames']
    cycle = data['cycle']
    assert len(f)>=24 and f[-1][0]>=cycle+72*3600
    assert f[0][0]<=cycle+10800 and all(b[0]-a[0] in (3600,10800) for a,b in zip(f,f[1:]))
    assert all(len(v)==data['w']*data['h']*2 for _,v in f)
    assert cycle<=now.timestamp()+300 and data['x'] < -70.6 and data['y'] < 42.6
    return data


def get(url, **kwargs):
    r = requests.get(url,timeout=75,**kwargs)
    r.raise_for_status()
    return r


def ocean():
    cycle = now.replace(hour=now.hour//6*6,minute=0,second=0,microsecond=0)
    for k in range(5):
        date = cycle-dt.timedelta(hours=k*6)
        prefix = date.strftime('ed1.0.1/model_forecast_guidance/gomofs/%Y/%m/%d/%H/dcf2/regional/')
        try:
            listing = get(base,params={'list-type':2,'prefix':prefix})
            for e in ET.fromstring(listing.content).findall('.//{*}Key'):
                if not e.text.lower().endswith('.h5'):
                    continue
                print(e.text,flush=True)
                with tempfile.TemporaryFile() as p, get(base+e.text,stream=True) as r:
                    for chunk in r.iter_content(1024*1024):
                        p.write(chunk)
                    p.seek(0)
                    with h5py.File(p,'r') as f:
                        result = grid(f)
                return validate(dict(result,cycle=int(date.timestamp())))
        except Exception as exc:
            print('::warning::',prefix,repr(exc))
    raise RuntimeError('No validated GoMOFS cycle')


def station(s):
    current = s.startswith('A')
    args = dict(station=s,begin_date=(now.date()-dt.timedelta(days=1)).strftime('%Y%m%d'),
                end_date=(now.date()+dt.timedelta(days=5)).strftime('%Y%m%d'),
                time_zone='gmt',units='english',format='json',application='CapeAnnCurrent')
    if current:
        args.update(product='currents_predictions',interval='max_slack',vel_type='default')
    else:
        args.update(product='predictions',datum='MLLW',interval='hilo')
    res = get('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter',params=args).json()
    if current:
        return [[stamp(v['Time']),v['Type'],v['Velocity_Major']] for v in res['current_predictions']['cp']]
    return [[stamp(v['t']),v['type'],float(v['v'])] for v in res['predictions']]


def weather(marine):
    pts = [(round(42.45+i*.1,2),round(-70.95+j*.1,2)) for i in range(5) for j in range(7)]
    fields = ('wave_height,wave_direction,wave_period,sea_surface_temperature' if marine
              else 'wind_speed_10m,wind_direction_10m,wind_gusts_10m')
    args = dict(latitude=','.join(str(a) for a,b in pts),longitude=','.join(str(b) for a,b in pts),
                hourly=fields,forecast_days=5,timeformat='unixtime',temperature_unit='fahrenheit')
    if marine:
        args['length_unit']='imperial'
    else:
        args['wind_speed_unit']='kn'
    host = 'marine-api' if marine else 'api'
    rows = get(f'https://{host}.open-meteo.com/v1/'+('marine' if marine else 'forecast'),params=args).json()
    out = []
    for row in rows:
        hourly = row['hourly']
        units = [row['hourly_units'][k] for k in fields.split(',')]
        assert units in [['ft','°','s','°F'],['kn','°','kn']],units
        out.append([row['longitude'],row['latitude'],hourly['time'][0],
                    *[hourly[k] for k in fields.split(',')]])
    return out


def build():
    jobs = {s:(station,s) for s in '8441841 8441571 8441551 ACT0831 ACT0836 ACT0841'.split()}
    jobs.update(marine=(weather,True),wind=(weather,False))
    with futures.ThreadPoolExecutor(4) as pool:
        extras = {k:pool.submit(fn,arg) for k,(fn,arg) in jobs.items()}
        data = ocean()
        for k,job in extras.items():
            try:
                data[k] = job.result()
                print(k,len(data[k]))
            except Exception as exc:
                print('::warning::',k,repr(exc))
    data['sun'] = []
    for i in range(-1,6):
        day = sun(Observer(42.62,-70.66),date=now.date()+dt.timedelta(days=i))
        data['sun'].append([int(day[k].timestamp()) for k in ('sunrise','sunset')])
    data['updated'] = int(dt.datetime.now(dt.UTC).timestamp())
    if target.exists() and validate(json.loads(target.read_text()))['cycle']>data['cycle']:
        raise RuntimeError('Prevented cycle regression')
    tmp = target.with_suffix('.tmp')
    tmp.write_text(json.dumps(data,separators=(',',':'),allow_nan=False))
    validate(json.loads(tmp.read_text()))
    os.replace(tmp,target)


if __name__=='__main__':
    build()
