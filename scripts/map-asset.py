"""Generate the route map and regional inset from Natural Earth country GeoJSON."""
import json
import math
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
countries = {
    feature['properties']['ADMIN']: feature['geometry']
    for feature in json.loads(Path(sys.argv[1]).read_text())['features']
    if feature['properties']['ADMIN'] == 'Russia'
}
regions = {
    feature['properties']['code']: feature['geometry']
    for feature in json.loads((root / 'scripts/map-data/ukraine-map-regions.geojson').read_text())['features']
}
region_labels = [
    ('UA-14', 'Донецкая область', 'А', 37.45, 48.07),
    ('UA-09', 'Луганская область', 'Б', 39.02, 48.95),
    ('UA-23', 'Запорожская область', 'В', 35.83, 47.12),
    ('UA-65', 'Херсонская область', 'Г', 33.55, 46.68),
    ('UA-43', 'Крым', '', 0, 0),
    ('UA-40', 'Севастополь', '', 0, 0),
]


def polygons(geometry):
    return [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']


def project(lon, lat):
    lon, lat = map(math.radians, (lon - 94, lat))
    pole = math.radians(63)
    cosine = math.sin(pole)*math.sin(lat)+math.cos(pole)*math.cos(lat)*math.cos(lon)
    scale = math.sqrt(2/(1+cosine))
    return (scale*math.cos(lat)*math.sin(lon), -scale*(math.cos(pole)*math.sin(lat)-math.sin(pole)*math.cos(lat)*math.cos(lon)))


points = [project(*point) for polygon in polygons(countries['Russia']) for point in polygon[0]]
left = min(p[0] for p in points)
right = max(p[0] for p in points)
top = min(p[1] for p in points)
bottom = max(p[1] for p in points)
scale = min(1020/(right-left), 435/(bottom-top))


def route_xy(lon, lat):
    x, y = project(lon, lat)
    return ((x-left)*scale+(1090-(right-left)*scale)/2, (y-top)*scale+28)


def inset_xy(lon, lat):
    return ((lon-31)*34, (51.5-lat)*49)


def path(points):
    return 'M'+'L'.join(f'{x:.1f},{y:.1f}' for x, y in points)


def outline(geometry, xy):
    return ''.join(path(xy(*point) for point in ring)+'Z' for polygon in polygons(geometry) for ring in polygon)


def regions_layer(xy, width):
    return ''.join(
        f'<path data-region="{code}" d="{outline(regions[code], xy)}" fill="url(#claimed)" stroke="#b4c7da" stroke-width="{width}"><title>{label}</title></path>'
        for code, label, *_ in region_labels
    )


def render_svg(view_box, title, layers, styles=''):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view_box}" role="img" aria-labelledby="title">\n'
        f'<title id="title">{title}</title>\n'
        '<defs><pattern id="claimed" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">'
        '<rect width="7" height="7" fill="#354e66"/><path d="M0 0V7" stroke="#a1b9cc" stroke-width="3"/></pattern></defs>\n'
        f'{styles}{layers}\n</svg>\n'
    )


nodes = [
    ('Санкт-Петербург', 30.32, 59.94, -9, -12),
    ('Москва', 37.62, 55.75, -10, 12),
    ('Ростов-на-Дону', 39.7, 47.23, -8, 20),
    ('Казань', 49.12, 55.79, 1, -13),
    ('Екатеринбург', 60.60, 56.84, -9, -13),
    ('Новосибирск', 82.92, 55.03, -26, -15),
    ('Красноярск', 92.87, 56.02, 10, -12),
    ('Иркутск', 104.29, 52.29, 6, 24),
    ('Хабаровск', 135.07, 48.48, 8, -11),
    ('Владивосток', 131.89, 43.12, 7, 22),
]
routes = [(0, 1, 3, 4, 5, 6, 7, 8, 9), (1, 2)]
coords = [route_xy(lon, lat) for _, lon, lat, _, _ in nodes]
links = ''.join(f'<path d="{path(coords[i] for i in route)}"/>' for route in routes)
labels = ''
for (label, _, _, dx, dy), (x, y) in zip(nodes, coords):
    anchor = 'end' if dx < -5 and label != 'Новосибирск' else 'start'
    labels += (
        f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4" fill="#F59E0B" stroke="#101923" stroke-width="2"/>'
        f'<text x="{x+dx:.1f}" y="{y+dy:.1f}" text-anchor="{anchor}">{label}</text>'
    )
route_layers = (
    f'<path d="{outline(countries["Russia"], route_xy)}" fill="#233951" stroke="#456078" stroke-width="1.1" fill-rule="evenodd"/>\n'
    f'<g fill-rule="evenodd">{regions_layer(route_xy, 0.8)}</g>\n'
    f'<g fill="none" stroke="#F59E0B" stroke-width="1.4" stroke-linejoin="round" opacity=".8">{links}</g>\n'
    f'<g class="route-labels" fill="#fff" font-family="Arial,sans-serif" font-size="13" font-weight="600" stroke="#101923" stroke-width="3" paint-order="stroke">{labels}</g>'
)
(root / 'public/brand/russia.svg').write_text(render_svg(
    '0 0 1090 510', 'Схема основных направлений перевозок по России', route_layers,
    '<style>@media (max-width: 600px) {.route-labels text {display: none}.route-labels circle {r: 6}}</style>\n',
))

inset_labels = ''
for _, _, label, lon, lat in region_labels:
    if label:
        x, y = inset_xy(lon, lat)
        inset_labels += (
            f'<circle cx="{x:.1f}" cy="{y:.1f}" r="12" fill="#101923"/>'
            f'<text x="{x:.1f}" y="{y+5:.1f}">{label}</text>'
        )
inset_layers = (
    '<rect width="380" height="375" fill="#142232"/>\n'
    f'<g fill-rule="evenodd" stroke="#456078" stroke-width="1"><path d="{outline(regions["Ukraine"], inset_xy)}" fill="#26303a"/>'
    f'<path d="{outline(regions["Russia"], inset_xy)}" fill="#233951"/></g>\n'
    f'<g fill-rule="evenodd">{regions_layer(inset_xy, 1)}</g>\n'
    f'<g text-anchor="middle" font-family="Arial,sans-serif" font-size="15" font-weight="700" fill="#fff">{inset_labels}</g>'
)
(root / 'public/brand/ukraine-regions.svg').write_text(render_svg(
    '0 0 380 375', 'Донецкая, Луганская, Запорожская и Херсонская области. Крым и Севастополь.', inset_layers,
))
