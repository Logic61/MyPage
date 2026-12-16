"""Read local font outlines for print-window-leaves.mjs. Prints JSON to stdout.
Development only, with fontTools[woff]. No fonts or code run on a visitor's machine.
"""
from pathlib import Path
import json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.varLib.instancer import instantiateVariableFont

root=Path(__file__).resolve().parents[1]
out={'ink':{},'song':{},'roman':{},'italic':{}}

def read(file,face,chars=None,weight=None):
    with TTFont(file) as src:
        font=instantiateVariableFont(src,{'wght':weight}) if weight else src
        mapping=font.getBestCmap()
        if chars and not set(map(ord,chars)).intersection(mapping):
            return
        glyphs=font.getGlyphSet()
        for n,key in mapping.items():
            if chars and chr(n) not in chars:
                continue
            bounds=BoundsPen(glyphs)
            pen=SVGPathPen(glyphs)
            glyphs[key].draw(pen)
            glyphs[key].draw(bounds)
            out[face][chr(n)]=[pen.getCommands(),font['head'].unitsPerEm,
                font['hmtx'][key][0],bounds.bounds]

read(root/'scripts/cloudrest-leaves.woff2','ink')
needed=set(out['ink']) | set('芣苢《》，。？·')
for f in sorted((root/'node_modules/@fontsource/noto-serif-sc/files').glob('*-400-normal.woff2')):
    read(f,'song',needed)
    needed.difference_update(out['song'])
    if not needed:
        break
if needed:
    raise ValueError('Missing characters in the printed book: '+''.join(sorted(needed)))
for style,name in [('normal','roman'),('italic','italic')]:
    read(root/f'node_modules/@fontsource-variable/eb-garamond/files/eb-garamond-latin-wght-{style}.woff2',
         name,set(map(chr,range(32,127))) | set('’“”·'),450)
print(json.dumps(out,ensure_ascii=True,separators=(',',':')))
