# SuperTony

Een browserspel over SuperTony, de held op wielen van Deventer, met ooglapje, bril en oranje cape.
Vanuit zijn tempel, de Zwarte Silo, houdt hij de Welle aan de IJssel toegankelijk, schoon en groen,
afwisselend in een rolstoel, op een scootmobiel en achter een rollator.

Open `index.html` in een browser. Er is geen installatie of build nodig.

## Spelen

| Actie | Toetsenbord | Scherm |
| --- | --- | --- |
| Rijden | pijltjes of A/D | ◀ ▶ |
| Vliegen (alleen rolstoel) | omhoog, W of spatie | Vlieg |
| Wisselen van voertuig | X of Shift | Wissel |
| Boom planten, oprit leggen | E of Enter | Actie |

- **Rolstoel**: wendbaar en kan met de cape vliegen. Nodig voor trappen en katten in bomen.
- **Scootmobiel**: snel. Ramt deelscooters van de stoep en vervoert pakketten in het mandje.
- **Rollator**: traag en blijft aan de grond, maar mept een fatbike zo de IJssel in (200 punten). Dat lukt alleen als hij de fatbike aankijkt, en na elke mep hijgt hij vier tellen uit; in die tijd, of van achteren, kost een fatbike een hartje. Wie met de rollator loopt, krijgt fatbikes vaker en van beide kanten. Deelscooters mept hij het parkeervak in en een trap neemt hij met een radslag.

Met Wissel ga je van rolstoel naar scootmobiel naar rollator en weer terug.

Er zijn 20 taken: afval oprapen, bomen planten, deelscooters opruimen, katten redden,
opritten leggen en pakketten bezorgen. Hoe meer er klaar is, hoe kleuriger Deventer wordt.
Onderweg liggen 12 plakken Deventer koek die de cape opladen.

## Bediening kiezen

Op het titelscherm kies je uit drie bedieningen. De keuze wordt onthouden.

- **Standaard**: knoppen ingedrukt houden, zoals in de tabel hierboven.
- **Rustig**: elke tik is een schakelaar, je hoeft niets vast te houden en nooit twee knoppen tegelijk te gebruiken.
  Eén tik op een pijl en SuperTony blijft rijden, nog een tik en hij stopt. Eén tik op Vlieg en hij zweeft omhoog en
  blijft hangen. Tikken links of rechts in het beeld werkt ook. Planten en opritten leggen gaat vanzelf, de knoppen
  zijn groot, het tempo ligt lager en je hebt vijf hartjes.
- **Eén knop**: één grote knop. SuperTony blijft zelf rijden en elke tik keert hem om; tikken kan ook ergens in het
  beeld of met een toets. Vliegen en wisselen hebben een eigen, kleinere knop (omhoog en X op het toetsenbord).
  Planten en opritten leggen gaat vanzelf, het tempo ligt lager en je hebt vijf hartjes.

## Spraak

Bij "Rustig" en "Eén knop" kun je op het titelscherm ook **Spraak** aanzetten. De browser vraagt dan om de microfoon.

- Rustig: zeg "rechts", "links", "stop", "vlieg", "land" of "wissel". Zeg "start" om te beginnen.
- Eén knop: zeg "keer" om om te keren, en "vlieg", "land" of "wissel".

Zodra spraak aan staat, toont het titelscherm een kaart met alle woorden. Zeg tijdens het spel "help" om ze nog eens te zien.
Tikken blijft altijd werken. Met spraak aan ligt het tempo nog wat lager en worden fatbikes en meeuwen eerder
aangekondigd, omdat herkennen ongeveer een seconde duurt. Woorden herkennen gebruikt de spraakherkenning van de
browser en werkt in Chrome op Android en computer, in Edge, en op iPhone alleen in Safari met Dicteren aan.

In andere browsers (Chrome op iPhone, Firefox) legt het spel uit dat spraak daar niet kan.

## Level 2: de Zombienacht

Level 2 komt vrij zodra level 1 is uitgespeeld. Na de vrede op aarde ruikt een leger zombies de Deventer koek.
Vanaf de Pleiaden ziet SuperTony Deventer groen kleuren en hij duikt terug naar het pontje, in het donker.

Het is een tocht van rechts naar links, terug naar de tempel:

- **Vijf delen.** In elk deel staan zombies om een paar Deventenaren heen. Pas als dat deel zombievrij is, zijn
  de mensen gered en lost de muur van zombieslijm op die de weg verspert. Bij de tempel wacht de Koekhapper,
  een reuzenbakker die oudbakken koek gooit.
- **Aanvallen.** Rolstoel: vlieg omhoog en plof boven op een zombie. Scootmobiel: ram ze op snelheid, al remt
  elke klap je af. Rollator: één zwaai mept alles wat vlak voor je staat de IJssel in.
- **Vier soorten.** Hoge hoed: twee keer raken. Dik: te zwaar om te rammen. Paraplu: niet van boven te raken.
  Deur: alleen van boven te raken. Je moet dus wisselen.
- **Lokkoek.** De Actie-knop gooit een plak koek. Zombies lopen ernaartoe en smullen, en bijten dan niet.
- **Het carillon.** Vlieg naar de gouden bel bij de Lebuinustoren en alle zombies verstijven even.
- Snel achter elkaar raken geeft een combo tot drie keer de punten, elke geredde Deventenaar is 400 punten en
  met elk deel wordt het lichter, tot de zon opkomt.

Level 2 heeft een eigen scorelijst.

## Punten en hartjes

Elke klus levert 500 punten op, elke plak koek 150. Wie alles afmaakt krijgt een tijdbonus (20 punten per seconde
onder de vier minuten) en een hartjesbonus van 1.500 punten bij volle hartjes, in elke bediening even veel.
Alleen de eerste acht fatbikes leveren punten op, en na vier minuten wordt het drukker op de kade. Je begint met drie hartjes: fatbikes op de kade en meeuwen in de lucht kosten er elk een.
Vlieg over een fatbike heen, ram hem op snelheid met de scootmobiel (300 punten) of mep hem met de rollator het water in (200 punten). Zonder hartjes is het spel voorbij.

Na afloop vul je je naam in voor het scorebord. Dat wordt op het eigen apparaat bewaard. Op voorantonie.nl en op GitHub Pages delen alle spelers één scorebord via `server/scores.php` op voorantonie.nl; zie `server/README.md`. Met het kruisje achter een score wis je die: eerste tik vraagt om bevestiging, tweede tik wist. Met "Daag iemand uit"
stuur je een link met je naam en score mee; de ontvanger ziet die als doel op het titelscherm.

Er zitten zes geheimen in het spel verstopt. De geheimen die je op een toetsenbord typt, kun je met spraak aan ook uitspreken. Zonder toetsenbord of spraak vind je ze door vijf keer snel op de juiste plek in de balk bovenin te tikken.
Op een telefoon opent het toetsenbordknopje in de balk bovenin een invoerveld om een geheim woord te typen; het spel staat dan even stil.

Is alles gedaan, dan vliegt SuperTony naar de Pleiaden, waar hij met zijn cavia toekijkt op de vrede op aarde.

## Zeist Rush

In de map `zeist/` staat een tweede, losstaand spel: **Zeist Rush**. Open `zeist/index.html`, of via GitHub Pages `/zeist/`.

- **Bankmodus**: je vliegt met een drone over een 3D-kaart van Zeist. Elke dag ligt er één route van acht drops op
  bekende plekken, voor iedereen dezelfde. Sleep om te sturen, houd BOOST vast, pak de gele orbs voor een combo en
  blijf de Slotgeest voor. De tijd loopt af; elke drop geeft tijd erbij.
- **Straatmodus**: loop of fiets met GPS naar een plek en claim hem binnen 60 meter. Een geclaimde plek telt daarna
  dubbel in Bankmodus.
- **Delen**: na een run deel je een link met je score. Wie hem opent, ziet wie hem uitdaagt.

De kaart komt van OpenStreetMap via OpenFreeMap en wordt getekend met MapLibre GL. Er is geen server en geen account;
scores en geclaimde plekken staan alleen in de eigen browser. GPS werkt alleen via https.
