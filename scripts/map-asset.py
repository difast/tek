"""Draw a schematic transport map using a Natural Earth country GeoJSON."""
import json
import math
import sys
from pathlib import Path

database = json.loads(Path(sys.argv[1]).read_text())
shape = next(item['geometry'] for item in database['features'] if item['properties']['ADMIN'] == 'Russia')
rings = [polygon[0] for polygon in shape['coordinates']]
def project(lon, lat):
    lon, lat = map(math.radians, (lon - 94, lat))
    pole = math.radians(63)
    cosine = math.sin(pole)*math.sin(lat)+math.cos(pole)*math.cos(lat)*math.cos(lon)
    scale = math.sqrt(2/(1+cosine))
    return (scale*math.cos(lat)*math.sin(lon), -scale*(math.cos(pole)*math.sin(lat)-math.sin(pole)*math.cos(lat)*math.cos(lon)))
points = [project(*point) for ring in rings for point in ring]
left = min(p[0] for p in points)
right = max(p[0] for p in points)
top = min(p[1] for p in points)
bottom = max(p[1] for p in points)
scale = min(1020/(right-left), 435/(bottom-top))
def xy(lon,lat):
    x,y=project(lon,lat)
    return (round((x-left)*scale+(1090-(right-left)*scale)/2,1),round((y-top)*scale+28,1))
def path(points):
    return 'M'+'L'.join(f'{x},{y}' for x,y in points)
outline = ''.join(path([xy(*p) for p in ring])+'Z' for ring in rings)
nodes = [
  ('Санкт-Петербург',30.32,59.94,-9,-12),
  ('Москва',37.62,55.75,-10,12),
  ('Ростов-на-Дону',39.7,47.23,-8,20),
  ('Волгоград',44.51,48.71,7,26),
  ('Казань',49.12,55.79,1,-13),
  ('Екатеринбург',60.60,56.84,-9,-13),
  ('Новосибирск',82.92,55.03,-26,-15),
  ('Красноярск',92.87,56.02,10,-12),
  ('Иркутск',104.29,52.29,6,24),
  ('Хабаровск',135.07,48.48,8,-11),
  ('Владивосток',131.89,43.12,7,22),
]
routes = [(0,1,4,5,6,7,8,9,10),(1,2,3,4)]
coords=[xy(lon,lat) for _,lon,lat,_,_ in nodes]
links=''
for route in routes:
    links+=f'<path d="{path([coords[i] for i in route])}"/>'
labels=''
for ((label,_,_,dx,dy),(x,y)) in zip(nodes,coords):
    labels+=f'<circle cx="{x}" cy="{y}" r="4" fill="#F59E0B" stroke="#101923" stroke-width="2"/><text x="{x+dx}" y="{y+dy}" text-anchor="{"end" if dx < -5 and label != "Новосибирск" else "start"}">{label}</text>'
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1090 510" role="img" aria-labelledby="title"><title id="title">Схема основных направлений перевозок по России</title><path d="{outline}" fill="#233951" stroke="#456078" stroke-width="1.1"/><g fill="none" stroke="#F59E0B" stroke-width="1.4" stroke-linejoin="round" opacity=".8">{links}</g><g fill="#fff" font-family="Arial,sans-serif" font-size="13" font-weight="600" stroke="#101923" stroke-width="3" paint-order="stroke">{labels}</g></svg>'
Path('public/brand/russia.svg').write_text(svg)
