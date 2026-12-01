# Gitarrpasset – 20 minuter om dagen

En webbapp på svenska för strukturerad gitarrövning: stämning, Chord Perfect, One Minute Changes, rytm och massor av musik. Ren HTML/CSS/JavaScript (ES-moduler), inget byggsteg, inga externa beroenden. All data sparas lokalt i webbläsaren (`localStorage`) och kan exporteras/importeras som JSON.

## Publicera på GitHub Pages

Appen måste köras över **https** – det krävs för mikrofonen (stämapparaten), för service workern (offline) och för att YouTube ska få en riktig Referer-header (annars får du fel 153). Att öppna `index.html` direkt som fil fungerar alltså inte fullt ut.

1. Skapa ett nytt repo på GitHub, t.ex. `gitarrpasset`.
2. Lägg upp filerna (allt i den här mappen ska ligga i repots rot):
   ```bash
   git remote add origin https://github.com/<ditt-användarnamn>/gitarrpasset.git
   ```
   ```bash
   git push -u origin main
   ```
3. På GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, välj `main` och `/ (root)`, spara.
4. Efter en minut finns appen på `https://<ditt-användarnamn>.github.io/gitarrpasset/`.

Alla sökvägar är relativa, så appen fungerar i en undermapp. När du ändrar något: höj `VERSION` i `sw.js` så att telefonerna hämtar den nya versionen.

## Testa på iPhone/iPad

1. Öppna adressen ovan i **Safari**.
2. Tryck på **Dela → Lägg till på hemskärmen**. Starta sedan appen från ikonen – den öppnas i helskärm och fungerar offline (utom YouTube-läget).
3. **Hörs inget ljud?**
   - Appen ber iOS att spela ljud även i ljudlöst läge (`navigator.audioSession`), men det stöds inte i alla iOS-versioner. Slå i så fall av ljudlöst-läget med knappen/reglaget på sidan av telefonen och höj volymen.
   - Ljudet startar först när du trycker på en knapp (t.ex. "Starta dagens pass") – det är ett krav i Safari.
   - Om ett samtal, en larmsignal eller låsskärmen pausar ljudet visar appen **"Tryck för att fortsätta"**.
4. **Stämapparaten** kräver mikrofonbehörighet. Safari frågar första gången. Har du nekat: *Inställningar → Safari → Mikrofon*, eller tryck på **aA** i adressfältet → Webbplatsinställningar → Mikrofon → Tillåt. Utan mikrofon kan du stämma med referenstonerna.
5. Skärmen hålls tänd under ett pass (Screen Wake Lock, iOS 16.4+).

## Funktioner

- **Dagens pass (20 min)** och **snabbpass (10 min)**: Stäm → Chord Perfect → One Minute Changes → Rytm → Spela musik, med nedräkning, 3-2-1-övergångar, Paus, Hoppa över och +30 s. Tiderna går att ändra under Inställningar.
- **Val av övningar**: svaga ackordpar väljs oftast, nya par ofta och par i underhåll (≥ 60 byten tre pass i rad) sällan. Passen varieras mellan dagarna (interleaving). Lätt/lagom/svårt efter passet påverkar morgondagens tempo och val.
- **Nivåer**: nytt ackord låses upp när alla par på din nivå når 30 byten/minut (går också att låsa upp manuellt på ackordsidan).
- **Spela utan musik**: metronom (40–200 BPM, tap tempo, 4/4, 3/4, 6/8, betonad etta, fyra klickljud, visuell puls) och ackordföljdsspelare med aktuellt/nästa ackord, nedräkningsstapel och slagmönster.
- **Spela med musik A**: syntetiserat komp (trummor, bas, ackord) i stilarna Rock/pop, Ballad, Shuffle/blues, Vals 3/4 och Folk/visa. Instrumenten kan stängas av var för sig. Byten-spår mellan två valfria ackord.
- **Spela med musik B**: YouTube-låtar med dina egna ackordblad, hastighet 0.5/0.75/1×, A–B-loop eller sektionsloop, tap-synk och finjustering.
- **Stämapparat**: egen YIN-implementation, nål ±50 cent, grönt inom ±5 cent, referenstoner (Karplus–Strong).
- **Statistik**: streak, minuter, kalender, graf per ackordpar och högsta rena tempo per slagmönster.

### Ackordsyntax för låtar

```
bpm: 96
start: 4.2        # sekunder till första slaget
takt: 4/4
[Vers] G . . . | D . . . | Em . . . | C . . .
[Refräng] C . D . | G . Em . | C . D . | G . . .
[Vers]            # ensam etikett = upprepa sektionen
```

Ett ackord eller en punkt = ett slag, `|` = taktstreck, `%` = upprepa förra takten, `x2` sist på raden = upprepa raden, `N.C.` = inget ackord, `#` = kommentar. En rad utan punkter och taktstreck (`G D Em C`) tolkas som en takt per ackord. Appen innehåller inga låttexter eller ackordblad – du fyller i allt själv.

## Tester

Kör enhetstesterna i node:

```bash
node tests/run-node.mjs
```

eller öppna `tests/index.html` i webbläsaren (via en server). Testerna täcker tonhöjdsdetektionen (syntetiska sinus-, sågtands- och övertonsrika signaler på 82,41 / 110 / 146,83 / 196 / 246,94 / 329,63 Hz), ackordparsern, schemaläggaren, passlogiken, statistiken och att service workern cachar alla filer.

`tests/drift.html` kör metronomen i 120 BPM i 5 minuter med riktigt ljud och mäter med en AudioWorklet i vilket sampel varje klick faktiskt börjar, jämfört med det ideala rutnätet.

Lokal server för utveckling:

```bash
python3 -m http.server 8080
```

Öppna sedan `http://localhost:8080/` (localhost räknas som säker, så mikrofon och service worker fungerar).

## Teknik i korthet

- `js/audio/engine.js` – AudioContext som skapas/återupptas vid användartryck, `audioSession.type` (`playback`, och `play-and-record` medan stämapparaten lyssnar), återupptagning efter `visibilitychange`/`onstatechange`.
- `js/audio/scheduler.js` – look-ahead-schemaläggare ("A tale of two clocks"): `setInterval` 25 ms som lägger ut toner 100 ms framåt på `audioContext.currentTime`. Visuella cues läser positionen från ljudklockan i `requestAnimationFrame`.
- `js/audio/backing.js` – trummor, bas och ackord med oscillatorer och brus.
- `js/audio/tuner.js` – mikrofon (utan ekoreducering, brusreducering och automatisk förstärkning) + YIN.
- `js/session.js` – val av övningar, upplåsning och blockmotor; `js/chordsheet.js` – parser; `js/youtube.js` – IFrame API och synk.

Upplägget bygger på idéer från JustinGuitars nybörjarkurs och forskning om motorisk inlärning. Appen är fristående och inte kopplad till JustinGuitar.
