"""Regenerate the small cover WOFF2s. Optional development tool (fonttools[woff]).
The locked Fontsource Noto Serif SC 2.003 shards come from npm ci.
Only horizontal, unshaped marks printed on the gate and objects are included.
Pass --brush-source /path/to/MaShanZheng-Regular.ttf to remake the brush set.
The original font and both licences are linked from public/world/README.md.
"""
from pathlib import Path
import argparse
import hashlib
import re
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

args = argparse.ArgumentParser(description=__doc__)
args.add_argument('--brush-source', type=Path)
options = args.parse_args()

root = Path(__file__).resolve().parents[1]
source = root / 'node_modules/@fontsource/noto-serif-sc/files'
regular = set('跳至正文云庭有光正在铺开展院纸页与山色装订画卷待风铃扫净石阶松风入夜合拢榫卯栽松理石陈琴展卷悬挂绢幕点亮檐灯《》何德死则又育年月日请稍候正在准备山中风声')
# These are printed on the bindings, manuscript and controls. A new or
# resumed article can always use the local Song or full book font as well.
regular.update('诗词种子近作续读来客簿听山仪我将故事的种子寄予风时间使之发芽残花其因')
regular.update('多元正态分布从线性变换到联合密度再实际计算由独立标准正态变量构造推导条件采样和似然讨论：')
regular.update('山居小引博客项目简历设置目录沉浸体验回到候云台此刻所在此间无事随意走走观山起身跳跃翻窗')
regular.update('左侧行走拖动环顾轻触物件远眺隐显界面暂停锁定鼠标中心准心靠近器按操作打开收提示')
regular.update('渡云桥天光水庭东云栈日轮台松间露台山门前居中书斋留云阁照影木阶轩听亭棋琴荷池西窗枕书读诗小记存笺看原文')
for file in ['src/components/CloudrestCover.astro','src/scripts/mountain-world/cover.ts','src/data/gate-verses.ts']:
    regular.update(re.findall(r'[\u3400-\u9fff，。？、…]', (root / file).read_text(encoding='utf-8')))

for weight in (400, 700):
    chars = regular if weight == 400 else set('茶榭雪棋亭松下博客简历项目观山小引走进云庭留云阁书斋山居去试羽管键琴到琴前坐下去荷池看斜阳循灯去照影轩西窗枕书去读诗')
    family = 'Courtyard Entry'
    style = 'Bold' if weight == 700 else 'Regular'
    glyphs, widths, cmap = {}, {}, {}
    for file in sorted(source.glob(f'noto-serif-sc-*-{weight}-normal.woff2')):
        with TTFont(file) as f:
            if not glyphs:
                units = f['head'].unitsPerEm
                ascent, descent = f['hhea'].ascent, f['hhea'].descent
                glyphs['.notdef'] = TTGlyphPen(None).glyph()
                widths['.notdef'] = (units,0)
            assert units == f['head'].unitsPerEm
            in_font = f.getBestCmap()
            needed = (set(map(ord, chars)) & in_font.keys()) - cmap.keys()
            if not needed:
                continue
            gs = f.getGlyphSet()
            for code in sorted(needed):
                shape = in_font[code]
                name = 'uni%04X' % code
                recording = DecomposingRecordingPen(gs)
                gs[shape].draw(recording)
                pen = TTGlyphPen(None)
                recording.replay(pen)
                glyphs[name] = pen.glyph()
                widths[name] = f['hmtx'][shape]
                cmap[code] = name

    missing = chars - set(map(chr,cmap))
    if missing:
        raise ValueError('Missing in the local font: ' + ''.join(sorted(missing)))
    builder = FontBuilder(units,isTTF=True)
    builder.setupGlyphOrder(list(glyphs))
    builder.setupCharacterMap(cmap)
    builder.setupGlyf(glyphs)
    builder.setupHorizontalMetrics(widths)
    builder.setupHorizontalHeader(ascent=ascent, descent=descent)
    builder.setupNameTable(dict(familyName=family,styleName=style,fullName=family+' '+style,
        psName='CourtyardEntry-'+style, copyright='Google Inc. Derived from Noto Serif SC.',
        licenseDescription='SIL Open Font License 1.1',licenseInfoURL='https://openfontlicense.org/'))
    builder.setupOS2(sTypoAscender=ascent,sTypoDescender=descent,usWinAscent=ascent,usWinDescent=-descent,usWeightClass=weight)
    builder.setupPost()
    builder.font.recalcTimestamp = False
    builder.font['head'].created = builder.font['head'].modified = 3786912000
    builder.font['head'].macStyle = int(weight == 700)
    builder.font['OS/2'].fsSelection = 32 if weight == 700 else 64
    builder.font.flavor = 'woff2'
    file = root / f'src/assets/gate-{weight}.woff2'
    builder.save(file)
    print(weight, len(chars), file.stat().st_size, 'bytes')

if options.brush_source:
    from fontTools import subset
    digest = hashlib.sha256(options.brush_source.read_bytes()).hexdigest()
    if digest != '6d2546bb189c732a8ca29af9e22457b152387d158aa459e4ac2ce1e51788b7fb':
        raise ValueError('Unexpected Ma Shan Zheng source. See public/world/README.md')
    brush = set('中书云何光则又夜客山归德斋死洛留笺育访阁摘星亭听争如清月下人笑语流傅里叶级数')
    brush.update('简历陈冠宇照影轩幻梦映录骑往海边行与园博苑余姚杭州联合正态反链验棋匣')
    with TTFont(options.brush_source, recalcTimestamp=False) as font:
        missing = brush - set(map(chr, font.getBestCmap()))
        if missing:
            raise ValueError('Missing brush lettering: ' + ''.join(sorted(missing)))
        config = subset.Options()
        config.name_IDs = [0,1,2,3,4,5,6,8,9,11,13,14]
        sub = subset.Subsetter(options=config)
        sub.populate(text=''.join(sorted(brush)))
        sub.subset(font)
        names = font['name']
        for code, label in [(1,'Cloudrest Inscription'), (3,'Cloudrest Inscription 1.0'),
                (4,'Cloudrest Inscription'), (6,'CloudrestInscription-Regular')]:
            names.removeNames(nameID=code)
            names.setName(label, code, 3, 1, 1033)
        font.flavor = 'woff'
        file = root / 'src/assets/cloudrest-title.woff'
        font.save(file)
        print('brush', len(brush), file.stat().st_size, 'bytes')

    # These additional cuts are used only by the printing press. Do not
    # make the cover pay for characters in an optional book by the window.
    cuts = set(re.findall(r'[\u3400-\u9fff]', (root / 'src/data/window-leaves.ts').read_text(encoding='utf-8')))
    cuts.update('采薄言之经国周南书留云车前西窗')
    # These two are not part of Ma Shan Zheng. In the leaves the title
    # of the ancient poem is set in the Song type of the facing book.
    cuts.difference_update('芣苢')
    with TTFont(options.brush_source, recalcTimestamp=False) as font:
        missing = cuts - set(map(chr, font.getBestCmap()))
        if missing:
            raise ValueError('Missing window lettering: ' + ''.join(sorted(missing)))
        sub = subset.Subsetter()
        sub.populate(text=''.join(sorted(cuts)))
        sub.subset(font)
        names = font['name']
        for code, label in [(1,'Cloudrest Leaves'), (3,'Cloudrest Leaves 1.0'),
                (4,'Cloudrest Leaves'), (6,'CloudrestLeaves-Regular')]:
            names.removeNames(nameID=code)
            names.setName(label, code, 3, 1, 1033)
        font.flavor = 'woff2'
        file = root / 'scripts/cloudrest-leaves.woff2'
        font.save(file)
        print('west', len(cuts), file.stat().st_size, 'bytes')
