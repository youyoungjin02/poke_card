# 푸키맨 카드 게임 로고 / 마스코트 / 파비콘 (오리지널 아트, Jua 글꼴 윤곽선 사용 — SIL OFL)
import json, sys, math
sys.path.insert(0, '/tmp/fnt')
from glyph import text_paths
PLUM = '#35184f'; CREAM = '#fff6e6'; PEACH = '#ffc39e'; PINK = '#ff6f9f'; PINKD = '#d9457a'; MINT = '#63e0c1'; MINTD = '#2fae8f'

def mascot(cx, cy, r, ink=PLUM, stroke=5, hold_card=True, idp='m'):
    """푸키: 구름처럼 몽실몽실한 몸, 새싹 두 잎, 큰 눈. (오리지널 캐릭터)"""
    # 몸: 가장자리 동글동글 (원 여러 개 합성 → 외곽선은 뒤에 두꺼운 같은 모양으로)
    bumps = []
    n = 9
    for i in range(n):
        a = -math.pi / 2 + i * 2 * math.pi / n
        bumps.append((cx + math.cos(a) * r * 0.78, cy + math.sin(a) * r * 0.74, r * 0.36))
    body = ''.join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{rr:.1f}"/>' for x, y, rr in bumps) + f'<ellipse cx="{cx}" cy="{cy}" rx="{r*0.86:.1f}" ry="{r*0.8:.1f}"/>'
    sx = r / 60
    sprout = f'''<g transform="translate({cx},{cy - r*1.02}) scale({sx:.3f})">
      <path d="M0 8 C 0 -4 -1 -10 0 -16" fill="none" stroke="{ink}" stroke-width="{stroke/sx*0.9:.1f}" stroke-linecap="round"/>
      <path d="M0 -14 C -8 -30 -30 -30 -34 -20 C -28 -8 -10 -6 0 -14 Z" fill="{MINT}" stroke="{ink}" stroke-width="{stroke/sx*0.9:.1f}" stroke-linejoin="round"/>
      <path d="M0 -14 C 6 -34 26 -38 32 -28 C 28 -14 12 -8 0 -14 Z" fill="{MINT}" stroke="{ink}" stroke-width="{stroke/sx*0.9:.1f}" stroke-linejoin="round"/>
      <path d="M-26 -21 C -18 -19 -10 -17 -3 -15 M25 -28 C 18 -24 10 -19 3 -15" stroke="{MINTD}" stroke-width="{2.4/sx*sx*1.6:.1f}" fill="none" stroke-linecap="round" opacity=".7"/>
    </g>'''
    ey = cy - r * 0.08; ex = r * 0.32
    eyes = ''.join(f'''<ellipse cx="{cx+s*ex:.1f}" cy="{ey:.1f}" rx="{r*0.13:.1f}" ry="{r*0.17:.1f}" fill="{ink}"/>
      <ellipse cx="{cx+s*ex - r*0.035:.1f}" cy="{ey - r*0.06:.1f}" rx="{r*0.055:.1f}" ry="{r*0.065:.1f}" fill="#fff"/>
      <circle cx="{cx+s*ex + r*0.05:.1f}" cy="{ey + r*0.07:.1f}" r="{r*0.025:.1f}" fill="#fff"/>''' for s in (-1, 1))
    blush = ''.join(f'<ellipse cx="{cx+s*r*0.55:.1f}" cy="{cy + r*0.16:.1f}" rx="{r*0.14:.1f}" ry="{r*0.08:.1f}" fill="{PINK}" opacity=".55"/>' for s in (-1, 1))
    mw = r * 0.09
    mouth = f'<path d="M{cx-mw*1.6:.1f} {cy+r*0.12:.1f} q {mw*0.8:.1f} {mw*1.1:.1f} {mw*1.6:.1f} 0 q {mw*0.8:.1f} {mw*1.1:.1f} {mw*1.6:.1f} 0" fill="none" stroke="{ink}" stroke-width="{stroke*0.7:.1f}" stroke-linecap="round" stroke-linejoin="round"/>'
    card = ''
    if hold_card:
        cw, ch = r * 0.62, r * 0.84
        card = f'''<g transform="translate({cx + r*0.5:.1f},{cy + r*0.42:.1f}) rotate(14)">
          <rect x="{-cw/2:.1f}" y="{-ch/2:.1f}" width="{cw:.1f}" height="{ch:.1f}" rx="{r*0.08:.1f}" fill="#7b5cff" stroke="{ink}" stroke-width="{stroke*0.8:.1f}"/>
          <rect x="{-cw/2+r*0.07:.1f}" y="{-ch/2+r*0.07:.1f}" width="{cw-r*0.14:.1f}" height="{ch-r*0.14:.1f}" rx="{r*0.05:.1f}" fill="none" stroke="#c9bbff" stroke-width="{stroke*0.45:.1f}"/>
          <path transform="scale({r/60*0.9:.3f})" d="M0 -12 L3.5 -3.8 L12 -3.7 L5.3 1.8 L7.6 10.3 L0 5.4 L-7.6 10.3 L-5.3 1.8 L-12 -3.7 L-3.5 -3.8 Z" fill="#ffe27a" stroke="{ink}" stroke-width="2.2" stroke-linejoin="round"/>
        </g>
        <ellipse cx="{cx + r*0.3:.1f}" cy="{cy + r*0.52:.1f}" rx="{r*0.15:.1f}" ry="{r*0.11:.1f}" fill="{CREAM}" stroke="{ink}" stroke-width="{stroke*0.8:.1f}"/>'''
    feet = ''.join(f'<ellipse cx="{cx+s*r*0.36:.1f}" cy="{cy + r*0.84:.1f}" rx="{r*0.2:.1f}" ry="{r*0.11:.1f}" fill="{CREAM}" stroke="{ink}" stroke-width="{stroke*0.8:.1f}"/>' for s in (-1, 1))
    return f'''<g class="pooky">
      {feet}
      <defs><g id="{idp}body">{body}</g></defs>
      <use href="#{idp}body" fill="{ink}" stroke="{ink}" stroke-width="{stroke*2:.1f}"/>
      <use href="#{idp}body" fill="url(#{idp}b)"/>
      <ellipse cx="{cx - r*0.25:.1f}" cy="{cy - r*0.48:.1f}" rx="{r*0.28:.1f}" ry="{r*0.13:.1f}" fill="#fff" opacity=".8" transform="rotate(-18 {cx - r*0.25:.1f} {cy - r*0.48:.1f})"/>
      {sprout}{eyes}{blush}{mouth}{card}
    </g>'''

import re
def shift_path(d, dx):
    # 글리프 x 위치는 이미 path 좌표에 들어 있음 (text_paths에서 TransformPen으로 이동) → 그대로 사용
    return d
def defs(idp='m'):
    return f'''<linearGradient id="{idp}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf8"/><stop offset=".62" stop-color="{CREAM}"/><stop offset="1" stop-color="#e8d9ff"/></linearGradient>
    <linearGradient id="{idp}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffef9"/><stop offset=".5" stop-color="{CREAM}"/><stop offset="1" stop-color="{PEACH}"/></linearGradient>
    <linearGradient id="{idp}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8fb5"/><stop offset="1" stop-color="{PINK}"/></linearGradient>'''

def star(x, y, s, fill='#ffe27a', rot=0):
    return f'<path transform="translate({x},{y}) rotate({rot}) scale({s})" d="M0 -10 C1.5 -3 3 -1.5 10 0 C3 1.5 1.5 3 0 10 C-1.5 3 -3 1.5 -10 0 C-3 -1.5 -1.5 -3 0 -10 Z" fill="{fill}" stroke="{PLUM}" stroke-width="{2.2/s:.2f}" stroke-linejoin="round"/>'

def logo(idp='lg'):
    size = 150
    g, w = text_paths('푸키맨', size)
    # 글자마다 통통 튀는 배치
    tilt = [-6, 4, -3]; lift = [6, -10, 4]
    ox, oy = 40, 70
    letters = []
    for k, gl in enumerate(g):
        cx = ox + gl['x'] + gl['w'] / 2; cy = oy + size * 0.5
        tr = f'translate({ox},{oy + lift[k]}) rotate({tilt[k]} {gl["x"] + gl["w"]/2:.1f} {size*0.5:.1f})'
        letters.append((tr, gl['d']))
    gdefs = ''.join(f'<path id="{idp}g{k}" d="{d}"/>' for k, (tr, d) in enumerate(letters))
    L = lambda extra, attrs: ''.join(f'<use href="#{idp}g{k}" transform="{tr}{extra}" {attrs}/>' for k, (tr, d) in enumerate(letters))
    ink = (L(' translate(0,12)', 'fill="#f3e9ff" stroke="#f3e9ff" stroke-width="40" stroke-linejoin="round"')
           + L('', 'fill="#f3e9ff" stroke="#f3e9ff" stroke-width="40" stroke-linejoin="round"')
           + L(' translate(0,12)', f'fill="{PLUM}" stroke="{PLUM}" stroke-width="26" stroke-linejoin="round"')
           + L('', f'fill="{PLUM}" stroke="{PLUM}" stroke-width="26" stroke-linejoin="round"')
           + L('', 'fill="#fff" stroke="#fff" stroke-width="9" stroke-linejoin="round"')
           + L('', f'fill="url(#{idp}t)"'))
    gloss = f'<clipPath id="{idp}c">' + L('', '') + '</clipPath>' + f'<rect x="0" y="0" width="420" height="{oy + size*0.36:.0f}" fill="#fff" opacity=".55" clip-path="url(#{idp}c)"/>'
    # 리본 "카드 게임"
    rg, rw = text_paths('카드 게임', 46)
    rx0 = ox + w / 2 - rw / 2; ry0 = oy + size + 6
    rtd = ''.join(f'M0 0' + '' for _ in [])  # placeholder
    rtd = ' '.join(shift_path(gl['d'], gl['x'] - rg[0]['x']) for gl in rg)
    RW = rw + 70; RX = ox + w / 2 - RW / 2; RY = ry0 - 6; RH = 58
    ribbon = f'''<g>
      <path d="M{RX-34:.1f} {RY+14} l34 -6 v{RH} l-34 6 l14 -{RH/2+3:.1f} z" fill="{PINKD}" stroke="{PLUM}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M{RX+RW+34:.1f} {RY+14} l-34 -6 v{RH} l34 6 l-14 -{RH/2+3:.1f} z" fill="{PINKD}" stroke="{PLUM}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M{RX:.1f} {RY} Q {RX+RW/2:.1f} {RY-12} {RX+RW:.1f} {RY} V {RY+RH} Q {RX+RW/2:.1f} {RY+RH-12} {RX:.1f} {RY+RH} Z" fill="url(#{idp}r)" stroke="{PLUM}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M{RX+8:.1f} {RY+8} Q {RX+RW/2:.1f} {RY-3} {RX+RW-8:.1f} {RY+8}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>
      <use href="#{idp}rt" transform="translate({rx0:.1f},{ry0+2:.1f})" fill="{PLUM}" stroke="{PLUM}" stroke-width="7" stroke-linejoin="round" opacity=".55"/>
      <use href="#{idp}rt" transform="translate({rx0:.1f},{ry0-1:.1f})" fill="#fff"/>
    </g>'''
    m = mascot(ox + w + 78, oy + 42, 56, idp=idp + 'm')
    deco = star(26, 64, 1.5, rot=-12) + star(ox + w - 10, 26, 1.0, fill=MINT, rot=10) + star(ox + w + 128, oy + 140, 1.15, fill='#ffb2cb', rot=18)
    W = ox + w + 160; H = RY + RH + 26
    return f'''<svg class="logo" viewBox="0 0 {W:.0f} {H:.0f}" role="img" aria-label="푸키맨 카드 게임" xmlns="http://www.w3.org/2000/svg">
  <defs>{defs(idp)}{defs(idp+'m')}{gdefs}<path id="{idp}rt" d="{rtd}"/></defs>
  {m}{ink}{gloss}{ribbon}{deco}
</svg>'''

def favicon():
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs>{defs('f')}</defs><rect width="128" height="128" rx="30" fill="#4a2a86"/>{mascot(64, 72, 40, stroke=4.5, hold_card=False, idp='f')}</svg>'''

def mascot_svg(idp='ms'):
    return f'''<svg class="pooky-art" viewBox="0 0 220 230" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>{defs(idp)}</defs>{mascot(110, 122, 80, stroke=6, idp=idp)}</svg>'''

if __name__ == '__main__':
    import os
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src')
    open(os.path.join(out, 'logo.svg'), 'w', encoding='utf-8').write(logo())
    open(os.path.join(out, 'favicon.svg'), 'w', encoding='utf-8').write(favicon())
    open(os.path.join(out, 'mascot.svg'), 'w', encoding='utf-8').write(mascot_svg())
    print('ok')
