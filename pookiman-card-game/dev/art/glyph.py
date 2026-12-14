import glob, sys, json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
fonts=[TTFont(f) for f in glob.glob('/tmp/fnt/package/files/jua-*-400-normal.woff')]
def find(ch):
    for f in fonts:
        cm=f.getBestCmap()
        if ord(ch) in cm: return f, cm[ord(ch)]
    return None,None
def text_paths(s, size=100, track=0):
    out=[]; x=0
    for ch in s:
        if ch==' ':
            x+=size*0.3; continue
        f,g=find(ch)
        if not f: print('missing',ch,file=sys.stderr); continue
        upm=f['head'].unitsPerEm; sc=size/upm
        gs=f.getGlyphSet(); pen=SVGPathPen(gs)
        asc=f['hhea'].ascent
        tp=TransformPen(pen,(sc,0,0,-sc,x,asc*sc*0.88))
        gs[g].draw(tp)
        import re
        roundd=lambda d: re.sub(r'-?\d+\.\d+', lambda m: ('%.1f' % float(m.group())).rstrip('0').rstrip('.'), d)
        out.append({'ch':ch,'d':roundd(pen.getCommands()),'x':x,'w':gs[g].width*sc})
        x+=gs[g].width*sc+track
    return out,x
if __name__=='__main__':
    res={}
    for s in sys.argv[1:]:
        p,w=text_paths(s)
        res[s]={'glyphs':p,'w':w}
    json.dump(res,open('glyphs.json','w'),ensure_ascii=False)
    for s in res: print(s, round(res[s]['w'],1), [ (g['ch'],round(g['x']),round(g['w'])) for g in res[s]['glyphs']])
