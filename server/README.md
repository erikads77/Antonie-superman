# Gedeeld scorebord

`worker.js` is een Cloudflare Worker die de scores van alle spelers bewaart. Zolang hij niet is uitgerold,
bewaart het spel de scores alleen op het eigen apparaat.

## Uitrollen

1. Maak in Cloudflare een KV-namespace, bijvoorbeeld `supertony-scores`.
2. Maak een Worker `supertony-scores` met de inhoud van `worker.js` (module-formaat).
3. Koppel de KV-namespace aan de Worker onder de naam `SCORES`.
4. Voeg een geheim `ADMIN_KEY` toe met een zelfgekozen lange code. Die is alleen nodig om scores te wissen.
5. Zet het `workers.dev`-adres van de Worker aan.
6. Zet dat adres in `index.html` bij `const SCORE_API=''`, zonder schuine streep aan het eind,
   bijvoorbeeld `const SCORE_API='https://supertony-scores.voorbeeld.workers.dev'`, en push.

## Gebruik

- `GET /scores` geeft de beste 50 scores.
- `POST /scores` met `{"n":"naam","s":12345,"m":"std"}` voegt een score toe.
- `DELETE /scores?id=<id>` met de header `x-admin-key: <ADMIN_KEY>` wist een score.

Het spel haalt de lijst op bij het openen en na elk potje, en valt terug op de lijst van het apparaat als de
server niet bereikbaar is. Scores worden door de browser ingestuurd en zijn dus niet tegen valsspelen beschermd;
de server weigert alleen onmogelijke waarden.
