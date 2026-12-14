Program: steps joined by ';'. Step: `op arg...` (args space-separated, '_' = space inside a name).
Prefix `?COND:` = run step only if COND.  Ability/stadium/tool/energy trigger prefix as first step:
  @once (activated, once per turn per Pokémon/stadium)  @evo (when played from hand to evolve)  @bench (when played from hand to bench)
  @hp+N (tool: +N max HP)  @prov:XY (special energy provides types)  — everything else passive → M
Whole-program `M` = manual (text shown, no automation).

Targets: D opp active | A this Pokémon | MA my active | OA = D | OB opp bench (choose) | O any opp (choose) | M my any (choose)
  MB my bench (choose) | add count: OB2 (choose up to 2) | * = each: OB* O* M* MB* | filter: MB[basic+type:W]
Filters: any pk basic evo st1 st2 ex mega tera noRule E bE bE:R sE T sup item tool stad type:R name:X_Y namehas:X hp<=N from:X  ('/' or, '+' and)
Zones: deck discard hand topN(e.g. top7) | odiscard ohand(opp)
Ops:
 draw N | draw to:N | odraw N | shuf | oshuf | hand deck|bottom|discard | ohand deck|bottom
 get FROM FILTER MIN MAX DEST [shuf] [rest:bottom|deck|discard|top] [as:x] [rev]   DEST: hand bench discard deckTop deckBottom deck lost attach:TGT
 oget ... (opponent chooses)
 dmg N TGT (W/R only if TGT is D) | cnt N TGT (damage counters) | heal N|all TGT | cond psn|brn|slp|par|cnf TGT | cure TGT
 gust | oswitch | switch | swapA | discE N|all TGT [FILTER] | moveE N FROM TO [FILTER] | coin N | coin until | mill N | omill N
 base EXPR | plus EXPR | minus EXPR | nowr | stop | self N
 shield N A | immune A | weaken N D | lockA | noretD | noatkD | once | req COND | endturn | note
EXPR: N | N*COUNT ; COUNT: h eA eA:R eD cA cD mybench obench oprzT mprzT x discard:F inplay:F oinplay:F hand ohand eAll:R
COND: h t Dex Dmega Devo Dbasic Ddmg Dpsn Dcond stad oprz<=N mprz<=N koLast eA>=N hand<=N hand>=N x>=N deck>=N obench>=N bench>=N disc:F>=N Atool Abench Aactive turn1
