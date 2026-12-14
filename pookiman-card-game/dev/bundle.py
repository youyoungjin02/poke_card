import os
B = os.path.dirname(os.path.abspath(__file__))
r = lambda p: open(os.path.join(B, 'src', p), encoding='utf-8').read()
core = r('core.js').split("if (typeof module !== 'undefined')")[0]
import json, urllib.parse
logo = r('logo.svg').strip()
fav = urllib.parse.quote(r('favicon.svg').strip())
js = "const LOGO_SVG = (document.querySelector('.lb-boot .lb-logo') || {}).innerHTML || '';\n" + core + r('ai.js') + r('app1.js') + r('app2.js') + r('app3.js') + r('app5.js') + r('app6.js') + r('app7.js') + r('app8.js') + r('app4.js')
html = f'''<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>푸키맨 카드 게임</title>
<link rel="icon" href="data:image/svg+xml,{fav}">
<meta name="claude:search" content="푸키맨 카드 게임: 비공식 팬 프로젝트(공식과 무관). 포켓몬 카드 게임 스탠다드(H·I·J) 카드로 덱을 짜고 혼자 또는 친구와 1:1로 연습하는 웹 카드 게임 시뮬레이터. 플레이매트 위에서 카드를 끌어 놓고 기본 룰과 카드 효과가 자동으로 처리된다. 슬리브·덱 케이스·코인·플레이 매트 스킨, 등급별 카드 선택 덱 빌더, AI 대전, P2P 온라인 대전을 갖춘 PTCG 대전 테이블.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Do+Hyeon&family=Jua&family=Noto+Sans+KR:wght@400;500;700&display=swap" rel="stylesheet">
<style>
{r('style.css')}
</style>
</head>
<body>
{r('body.html').replace('%%LOGO%%', logo)}
<script src="cards.js"></script>
<script>
{{
{js}
}}
</script>
</body>
</html>
'''
open(os.path.join(B, 'index.html'), 'w', encoding='utf-8').write(html)
print('index.html', len(html.encode()), 'bytes')
