# SteMPeeCee: vejledning til Claude Code

SteMPeeCee er en sampler og et lille musikprogram i browseren: man henter stems (fx fra Suno), chopper dem på 16 pads, bygger blokke, sætter dem sammen til en sang og lægger trommer, bas og effekter på.

Ejeren er ikke programmør. Svar på dansk, kort og i almindelige ord. Forklar, hvad en ændring gør for musikken, ikke hvordan koden ser ud.

## Vigtigst

1. **Gemte projekter må aldrig gå tabt.** De ligger i IndexedDB (`stempeecee`, version 1, store `s`) og localStorage (`stempeecee-…`). Omdøb eller ryd aldrig noget af det. Nye felter skal have en standardværdi i `fresh()`, og gamle projekter skal kunne åbnes via `upgrade()`.
2. **`main` er den rigtige udgave.** Et push til `main` opdaterer hjemmesiden efter et par minutter, og Windows-programmet henter den ved næste start. Kør altid testen først. Ejeren har sagt, at ændringer lavet i Claude-chatten skal på `main` med det samme uden at spørge, medmindre han klart siger noget andet. I Claude Code: arbejd på en gren, og spørg først.
3. **Kør `node tools/stamp.mjs` før hver udgivelse.** Den sætter ny versionsdato. Uden den henter Windows-programmet ikke den nye udgave.
4. **Repoet er offentligt.** Læg aldrig sange, stems, projektfiler eller nøgler i det.

## Filerne

- `index.html`: hele appen, både udseende og kode. Den redigeres direkte. Der er intet byggetrin.
- `sw.js`, `manifest.webmanifest`, ikoner: gør at siden virker uden net og fra hjemmeskærmen.
- `jszip.min.js`, `lame.js`, `font.woff2`: færdige dele, rør dem ikke. Appen skal kunne køre helt uden net, så hent intet fra andre sider.
- `split.js`: deler én lydfil i stems (kører i en Web Worker). `scnet-large.onnx` er AI-modellen, og `ort.js`, `ort-wasm.js` og `ort-wasm.wasm` får den til at køre. Rør ikke de fire sidste. Licenserne står i `split-license.txt` og skal følge med.
- `windows/`: Windows-programmet (Electron). `main.js` viser den samme `index.html` i et vindue.
- `tests/smoke.mjs`: hurtig prøve med det indbyggede test-beat.

## Kommandoer

    npx serve .                          prøv siden lokalt
    cd tests && npm install && npx playwright install chromium && npm test
    cd windows && npm install && npm start    prøv Windows-programmet
    cd windows && npm run build          byg windows/dist/SteMPeeCee-Setup.exe

`npm run build` kræver NSIS (`winget install NSIS.NSIS`). Ændringer i `index.html` kræver ikke en ny installationsfil, kun ændringer i `windows/` gør. Hæv så versionen i både `package.json` og `setup.nsi`. Mappen, `appId`, `app://stempeecee` og programnavnet må ikke ændres, for så finder programmet ikke de gemte projekter.

`npm start` åbner også en nyere udgave fra hjemmesiden, hvis den findes. Kør `node tools/stamp.mjs` først, når du vil se dine lokale ændringer.

## Sådan hænger `index.html` sammen

- `S` er hele projektet. Alle ændringer går gennem `edit(()=>…)`, som også giver Fortryd. `mark()` og `save()` bruges, når noget trækkes eller drejes.
- `plan()` regner sangen ud (blokke, trommer, bas, længde) og huskes, til noget ændres. `cur()` er den valgte blok, `trk` det valgte spor, `tab` siden (`chop`, `seq`, `song`, `live`), og `show(t)` skifter side.
- Afspilning: `startRun`, `tickRun`, `fire`, `startVoice`. Trommer: `drumHit`. Bas: `bassAt`.
- Song spiller effekterne direkte. Live bruger en færdigregnet udgave (`prep`), og eksport går gennem `liveBuf`. **En effekt skal lyde ens alle tre steder.**
- Tegning: `seqDraw`, `songDraw`, `liveDraw`. Foldbare sektioner laves med `fold(...)`.
- PC-layoutet: `layout()` flytter de samme dele ind i `#dtw` og sætter klassen `dt` på `body`. Telefonens layout er det normale. Alt nyt skal prøves begge steder.
- MIDI: `midiIn`, `midiCC`, `padDown`, `padUp`. Indstillingerne ligger i `stempeecee-midi`.

- Piano roll til bassen: `rOpen`, `rDraw`, dialogen `#rdlg`. Egne noder ligger i `S.bs.sp.add`, rettelser i `S.bs.sp.e` (tid, tone, længde, anslag). `S.bs.src` slår sangens egne noder fra.
- Effekter følger den blok i første spor, de starter i: `fxFollow`. Alt, der flytter, sletter eller ændrer længden på blokke, skal gå gennem `reord` eller kalde `fxFollow`.
- `S.live.pads`: de første 48 er pads i Live. Derefter ligger skjulte pads med ældre effekter (`FX.k.old`), som en sang stadig bruger. En effekt, der tages af brug, flyttes derhen i `fixPads`, så den aldrig optager et pad.
- Lydspor: op til otte (`AKS`: `au`, `au2` …). Et klip hører til sporet i `c.tk`. `auOpt(k)` (`S.auo` og `S.auos`) bestemmer, om Live-effekter og sample-effekter rammer sporet. Song, Live og eksport skal give det samme.
- Streaming level (`lvl` i `S.sfx`): måler hele den færdige sang efter ITU-R BS.1770 (`lvMeas`) og skruer på `outG` efter alt andet, aldrig over −1 dB true peak. Eksport måler altid igen (`lvOut`). Stems bliver ikke rørt.
- Når effekter rettes, mens Song spiller, retter `songFix` det, der allerede lyder (`run.fg` sættes i `save()`). Effekter, der lægger slag efter deres længde (`FXLEN`), startes igen det samme sted. En effekts `on(at, skip, info)` skal kunne begynde midt i.
- `stopVoice` må ikke annullere et chops egen udtoning, når det alligevel slutter. Ellers klikker det ved hvert chop-skift. `fxFill` holder pauser, mens sangen spiller, så lyden ikke hakker.
- Lyt i Chop: `audGo`, `audStop`, `audR` (hvilket stykke: hele sangen, et pad eller 2, 4 eller 8 takter). Rettelser i Fine-tune går gennem `tune`, så lyden fortsætter, mens man retter. Trinene i ms ligger i `MS` og `ftS`.
- Status under eksport: panelet `#xpb` nederst på skærmen. `exporting(f, navn)` åbner det, og `say(…)` skriver i det, så længe der eksporteres. Procent og "track 3 of 10" i teksten bliver til bjælken.
- Split af én fil: `spAsk`, `spSplit`, `spFiles`. Kun på computer, for browseren på telefonen har ikke hukommelse nok. Filerne hentes første gang og gemmes i deres egen database (`stempeecee-split`), aldrig i projekternes. Hæv `SPLV`, når en af splitterens filer ændres. Grafikkortet bruges, hvis det regner rigtigt, ellers processoren. `sw.js` og `windows/main.js` sender to COOP/COEP-linjer, så splitteren må bruge flere kerner.
- Egne samples på pads: `fillPads` lægger lyde på det valgte pad, så på tomme pads og til sidst i nye banks. Fyldte pads røres ikke. Filer og zip kommer gennem `loadPads`, Dropbox (`lib`) gemmer dem også i My sounds.
- Dropbox: `dbOpen`, `dbApi`. Kun læseadgang, login med kode (PKCE). App key er ikke hemmelig og kan stå i `DBK`. App secret må aldrig bruges eller gemmes.

## Faldgruber

- iPhone lukker siden, hvis den bruger for meget hukommelse. Frigiv lyd, der ikke bruges, og byg effekter først, når de skal spilles.
- iPhone tillader kun lyd efter et tryk. Derfor findes `wake`.
- Kick og effekter med dyb bas kan æde hinandens bund. Lyt til eller mål bunden, når de rammer samtidig.
- Der må ikke komme dobbelte kicks eller hi-hats, når trommerne lægges oven på originalen.
- Et pad i Live, der får en ny effekt, må ikke ændre gamle sange. Gamle effekter skal stadig kunne spilles.

## Smag og stil

- Al tekst i appen er på engelsk, og navnet skrives **SteMPeeCee**.
- Standard i nye sange: chop i 1/2 bar, nye blokke på 4 bars. Første blok får første farve, og hver ny blok får farven efter den senest lavede bloks. Gemte projekter beholder deres egne valg.
- Enkelt og rent, inspireret af Teenage Engineering: mørkegrå, terrakotta, sennepsgul og off-white.
- Lyden er klassisk boom bap: DJ Premier, Dr. Dre, The Alchemist, No ID. Når trommerne spiller, ligger der en snare på 2 og 4.
- Live-effekter skal være diskrete og passe til old school hip hop: variation, breaks, opbygning mod et slag og små finurligheder.
- I Sequence ligger gitteret nederst på telefonen. I Song ligger Sounds lige under playlisten.
- Fjern ikke funktioner uden at spørge.
