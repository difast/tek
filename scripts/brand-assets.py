"""Build the horizontal logo and brand variants from the supplied SVG mark."""
from pathlib import Path
from xml.etree import ElementTree

target = Path('public/brand')
favicon = (target / 'favicon.svg').read_text()
root = ElementTree.fromstring(favicon)
paths = [node.attrib['d'] for node in root.iter('{http://www.w3.org/2000/svg}path')]

def svg(view, content):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}">{content}</svg>\n'

def mark(color):
    return f'<g fill="{color}">' + ''.join(f'<path d="{path}"/>' for path in paths) + '</g>'

def horizontal(ink, accent, extended=False):
    word = f'<text x="64" y="40" fill="{ink}" font-family="system-ui, sans-serif" font-size="27" font-weight="800" letter-spacing="1">ФОРТРЕЙС</text>'
    if not extended:
        return svg('0 0 240 60', mark(accent) + word)
    caption = f'<text fill="{ink}" x="65" y="54" font-family="sans-serif" font-size="6.9" textLength="199" lengthAdjust="spacingAndGlyphs">ФЕДЕРАЛЬНАЯ ТРАНСПОРТНО-ЛОГИСТИЧЕСКАЯ КОМПАНИЯ</text>'
    return svg('0 0 280 60', mark(accent) + word + caption)

variants = {
 'horizontal':horizontal('#fff','#F59E0B'),
 'extended':horizontal('#fff','#F59E0B',True),
 'light':horizontal('#101923','#F59E0B'),
 'mono':horizontal('#101923','#101923'),
 'symbol':svg('0 0 59 60', mark('#F59E0B')),
 'compact':favicon,
}
for name, content in variants.items():
    (target / f'{name}.svg').write_text(content)
Path('src/app/icon.svg').write_text(favicon)
