"""Generate the original vector mark and outlined Cyrillic wordmark."""
from pathlib import Path

target = Path('public/brand')
target.mkdir(parents=True, exist_ok=True)
sign = 'M5 25 27 5h34L49 17H32l-9 8h20L32 36H20L5 50zm10 15h10L15 50H5z'
letters = [
 'M14 0h6v4h5l8 8v4l-8 8h-5v4h-6v-4H8l-8-8v-4l8-8h6zm0 10h-4l-4 4 4 4h4zm6 0v8h3l4-4-4-4z',
 'M7 0h15l7 7v14l-7 7H7l-7-7V7zm3 6L6 10v8l4 4h9l4-4v-8l-4-4z',
 'M0 0h22l6 6v8l-6 6H6v8H0zm6 6v8h13l3-3V9l-3-3z',
 'M0 0h28v6H17v22h-6V6H0z',
 'M0 0h22l6 6v8l-6 6H6v8H0zm6 6v8h13l3-3V9l-3-3z',
 'M0 0h26v6H6v5h17v6H6v5h20v6H0z',
 'M0 0h6v18L22 0h6v28h-6V10L6 28H0zM8 -7h12v4H8z',
 'M7 0h20v6H10l-4 4v8l4 4h17v6H7l-7-7V7z',
]
positions = [0,37,70,102,134,166,196,228]
def svg(view, content):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}">{content}</svg>\n'
def horizontal(ink, accent, extended=False):
    word = ''.join(f'<path transform="translate({x} 0)" d="{path}"/>' for x,path in zip(positions,letters))
    signed = f'<path fill="{accent}" d="{sign}"/><g fill="{ink}" fill-rule="evenodd" transform="translate(70 16) scale(.78)">{word}</g>'
    if not extended:
        return svg('0 0 275 53', signed)
    caption = f'<text fill="{ink}" x="71" y="47" font-family="sans-serif" font-size="6.9" textLength="199" lengthAdjust="spacingAndGlyphs">ФЕДЕРАЛЬНАЯ ТРАНСПОРТНО-ЛОГИСТИЧЕСКАЯ КОМПАНИЯ</text>'
    return svg('0 0 275 57', signed+caption)

variants = {
 'horizontal':horizontal('#fff','#F59E0B'),
 'extended':horizontal('#fff','#F59E0B',True),
 'light':horizontal('#101923','#F59E0B'),
 'mono':horizontal('#101923','#101923'),
 'symbol':svg('0 0 65 55',f'<path fill="#F59E0B" d="{sign}"/>'),
 'compact':svg('0 0 64 64',f'<rect width="64" height="64" fill="#101923"/><path fill="#F59E0B" transform="translate(1 6) scale(.94)" d="{sign}"/>'),
}
for name, content in variants.items():
    (target / f'{name}.svg').write_text(content)
Path('src/app/icon.svg').write_text(variants['compact'])
