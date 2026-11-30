# Gedeeld scorebord

Zonder server bewaart het spel de scores alleen op het eigen apparaat. Met een van de twee servers hieronder
ziet iedereen dezelfde lijst. Het spel haalt de lijst op bij het openen en na elk potje, en valt terug op de
lijst van het apparaat als de server niet bereikbaar is.

Scores worden door de browser ingestuurd en zijn dus niet tegen valsspelen beschermd; de server weigert alleen
onmogelijke waarden (boven 25.000 of niet positief).

## Op voorantonie.nl (gewone PHP-hosting)

1. Zet `index.html` uit de hoofdmap en `scores.php` uit deze map samen in de webmap van het domein.
2. Klaar: op een adres dat op `voorantonie.nl` eindigt gebruikt het spel vanzelf `scores.php` ernaast.
   De versie op GitHub Pages (`erikads77.github.io`) gebruikt hetzelfde scorebord via `https://voorantonie.nl/scores.php`.

`scores.php` werkt vanaf PHP 7.1 (de versie waar voorantonie.nl op draait).

De scores komen in `scores-data.php`, dat het script zelf aanmaakt; de map moet dus schrijfbaar zijn voor PHP.
Het bestand begint met een regel die PHP laat stoppen en is daardoor niet via het web te lezen.

Een score wissen kan alleen met een beheercode. Maak daarvoor naast `scores.php` een bestand `scores-key.php` met
`<?php return 'een-lange-zelfgekozen-code';` en stuur dan
`POST scores.php` met `{"del":"<id van de score>","key":"<de code>"}`. Zonder dat bestand kan niemand wissen.

## Op Cloudflare (alternatief)

`worker.js` doet hetzelfde als Worker met een KV-namespace, gebonden als `SCORES`, en een geheim `ADMIN_KEY`.
Zet daarna in `index.html` bij `SCORE_API` het volledige adres, bijvoorbeeld
`https://supertony-scores.voorbeeld.workers.dev/scores`.
