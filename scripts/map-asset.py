"""Generate the schematic route map from Natural Earth GeoJSON."""
import json
import math
import sys
from pathlib import Path

from shapely import union_all
from shapely.geometry import MultiPolygon, Polygon, mapping, shape

root = Path(__file__).resolve().parents[1]
countries = json.loads(Path(sys.argv[1]).read_text())['features']
base = next(shape(feature['geometry']) for feature in countries if feature['properties']['ADMIN'] == 'Russia')
regional_data = json.loads((root / 'scripts/map-data/southwest-regions.geojson').read_text())['features']
combined = union_all([base, *(shape(feature['geometry']) for feature in regional_data)])
# Omit tiny seams caused by different simplification scales in the source maps.
silhouette = mapping(MultiPolygon([
    Polygon(part.exterior, [ring for ring in part.interiors if Polygon(ring).area >= 0.01])
    for part in combined.geoms
]))


def polygons(geometry):
    return [geometry['coordinates']] if geometry['type'] == 'Polygon' else geometry['coordinates']


def project(lon, lat):
    lon, lat = map(math.radians, (lon - 94, lat))
    pole = math.radians(63)
    cosine = math.sin(pole)*math.sin(lat)+math.cos(pole)*math.cos(lat)*math.cos(lon)
    scale = math.sqrt(2/(1+cosine))
    return (scale*math.cos(lat)*math.sin(lon), -scale*(math.cos(pole)*math.sin(lat)-math.sin(pole)*math.cos(lat)*math.cos(lon)))


points = [project(*point) for polygon in polygons(silhouette) for point in polygon[0]]
left = min(p[0] for p in points)
right = max(p[0] for p in points)
top = min(p[1] for p in points)
bottom = max(p[1] for p in points)
scale = min(1020/(right-left), 435/(bottom-top))


def route_xy(lon, lat):
    x, y = project(lon, lat)
    return ((x-left)*scale+(1090-(right-left)*scale)/2, (y-top)*scale+28)


def path(points):
    return 'M'+'L'.join(f'{x:.1f},{y:.1f}' for x, y in points)


def outline(geometry, xy):
    return ''.join(path(xy(*point) for point in ring)+'Z' for polygon in polygons(geometry) for ring in polygon)


def render_svg(view_box, title, layers, styles=''):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view_box}" role="img" aria-labelledby="title">\n'
        f'<title id="title">{title}</title>\n'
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
    f'<path d="{outline(silhouette, route_xy)}" fill="#233951" stroke="#456078" stroke-width="1.1" fill-rule="evenodd"/>\n'
    f'<g fill="none" stroke="#F59E0B" stroke-width="1.4" stroke-linejoin="round" opacity=".8">{links}</g>\n'
    f'<g class="route-labels" fill="#fff" font-family="Arial,sans-serif" font-size="13" font-weight="600" stroke="#101923" stroke-width="3" paint-order="stroke">{labels}</g>'
)
(root / 'public/brand/russia.svg').write_text(render_svg(
    '0 0 1090 510', 'Схема основных направлений перевозок по России', route_layers,
    '<style>@media (max-width: 600px) {.route-labels text {display: none}.route-labels circle {r: 6}}</style>\n',
))
