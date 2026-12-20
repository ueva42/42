# Cursor-Auftrag: Startseite als Menürad, Ziele und Lernstand aus einem Guss

Stand: 20.12.2026 · Baut auf `Cursor-Auftrag-App-Glas-Look.md`, `Cursor-Nachtrag-Kachelbilder.md` und `Cursor-Auftrag-App-Glas-Feinschliff.md` auf. Erklär mir am Ende in einfachem Deutsch, was du geändert hast.

## Was mir noch nicht gefällt
1. **Startseite (Hub):** Oben sind vier Kästen (Hey Kaddi, Dein Charakter, Dein Tag mit zwei Prozent-Kreisen, Klassen-Dashboard mit vier Karten). Man weiß nicht, was das einem sagen soll. Darunter zehn Kacheln mit je einem Foto. Zusammen mit dem Hintergrundfoto sind das zu viele Bilder.
2. **Ziele und Lernstand:** Kopfbereich mit Foto und Hintergrund sind gut. Weiter unten mischt sich der alte Neon-Look (Cyan, Lila, Pink als Textfarben, farbige Ränder, Lila-Verläufe) mit dem neuen Glas-Look.

## Regeln
- [x] Nur Darstellung ändern: CSS, Markup, reine Anzeige-Komponenten. Keine API, keine Datenbank, keine Abläufe. Alle Links führen weiter auf dieselben Seiten wie bisher.
- [x] Direkt bauen, ohne Commits, Branches oder Pausen.
- [ ] Demo-Klasse 9a (Lehrkraft und Lina bzw. Kaddi) muss danach genauso funktionieren.
- [x] iPad hoch und quer sowie Handy prüfen. Nichts darf seitlich überstehen.

---

## Teil A: Stufenfarben wie im Trainingscenter (Grund für das „alt und neu gemischt“)

Das Trainingscenter im Glas-Look nutzt **warme** Stufenfarben. Die App nutzt noch die alten Neonfarben (Cyan, Lila, Pink). Deshalb wirkt alles unten gemischt.

- [x] Lege die Stufenfarben **an einer Stelle** neu fest und ersetze die alten Werte überall:

```css
:root{
  --rk:#f2b705;  /* Rookie (vorher #4fd8ec Cyan) */
  --op:#f07a1a;  /* Operator (vorher #a77bff Lila) */
  --sl:#e0368a;  /* Street Legend (vorher #f06bbd Pink) */
}
```

- [x] **Stufennamen sind nie farbiger Text.** „ROOKIE“, „OPERATOR“, „STREET LEGEND“ stehen in Weiß, `font: 700 italic 20–22px var(--f-display)`, Großbuchstaben.
- [x] Die Stufenfarbe zeigt sich **nur** als:
  - 3 px Linie **oben** an einer Stufen-Karte (`border-top: 3px solid var(--rk)` usw.), nicht links, nicht rundum,
  - Füllung von Fortschrittsbalken und Ringen,
  - kleiner Punkt (8 px) vor einem Stufenkürzel,
  - Linienabschnitte der Route im Lernstand.
- [x] Status als Glas-Pillen wie im Trainingscenter:
  - Offen: `background: rgba(255,255,255,.12); color:#e6e9f2`
  - In Arbeit: `background: rgba(242,196,0,.20); color:#ffe7a1`
  - Sicher: `background: rgba(24,160,88,.24); color:#c9f7dc`
  - „Für dein Ziel erforderlich“: `background: rgba(242,196,0,.20); color:#ffe7a1`
  - „Herausforderung“ / „Freiwillig“: `background: rgba(224,54,138,.20); color:#ffc2df`
- [x] Kein Leuchten (Glow), keine farbigen Schatten, keine Verläufe in Stufenfarben.
- [x] Alle Karten unter dem Kopfbereich sind Glas (`var(--g-glass)`, Rand `var(--g-line)`, Radius `var(--g-r)`), ohne Lila- oder Blau-Tönung. Kleine Karten in einer Karte: `rgba(255,255,255,.05)` mit Rand `var(--g-line)`, Radius 12 px.
- [x] Suche danach im ganzen Projekt nach den alten Werten `#4fd8ec`, `#a77bff`, `#f06bbd` und nach Tailwind-Klassen wie `text-cyan`, `text-violet`, `text-purple`, `text-pink`, `border-cyan`, `border-violet`, `from-purple`, `to-indigo`, `shadow-cyan`, `shadow-violet`. Ersetze sie nach den Regeln oben.

---

## Teil B: Startseite als Menürad

Vorbild ist das Glas-Kugel-Menü der neuen Homepage. Ein klickbarer Entwurf liegt bei: `menuerad-entwurf/hub.html` (Screenshots `Hub-Menuerad-iPad-quer.png`, `-iPad-hoch.png`, `-Handy.png`). Die CSS-Bausteine der Homepage-Kugeln stehen in `menuerad-entwurf/vorbild-homepage-kugeln.css`. Übernimm **Aufbau und Aussehen** aus `hub.html` und setze es in der App-Technik um.

### Aufbau (iPad quer und Desktop): zwei Spalten
**Links (max. 440 px breit):**
- [ ] **Eine** Karte „Heute“ mit Warnstreifen oben:
  - Kicker `HEUTE · <Wochentag>, <Datum>`
  - Titel `Hey <Name>!` (Display-Schrift, kursiv, groß)
  - ein kurzer Satz (z. B. „Ein Schritt fehlt noch für heute.“ bzw. „Alles erledigt für heute.“), aus den vorhandenen Daten
  - ein Kasten „Dein nächster Schritt“ mit **einer** Aufgabe (z. B. „Mathe: Tagesziel setzen“), dünner gelber Balken und „0 von 1 Tagesziel erledigt“
  - gelber Knopf für genau diesen Schritt (z. B. „TAGESZIEL SETZEN →“), daneben „Start-Briefing“ als Glas-Nebenknopf
- [ ] Darunter **eine schmale Glas-Zeile** für die Klasse: „Klasse **Wurzelwerk** · Klassen-Mission 3 von 29“ und rechts „Klasse →“. Ein Tipp öffnet die bisherigen Klassen-Infos (Crew, Klassenziel, Klassen-Mission, Glücks-Ziehung) in einer Glas-Schublade bzw. einem Dialog. Inhalt und Komponenten bleiben dieselben.
- [ ] Darunter eine **Vorschau-Karte**: Wenn man mit der Maus über eine Kugel fährt, steht hier Kicker „VORSCHAU“, Titel und Beschreibung des Bereichs (die Texte der bisherigen Kacheln) und „Öffnen →“. Nur auf Geräten mit Maus (`@media (hover:hover) and (pointer:fine)`); auf iPad und Handy ausblenden.

**Rechts: das Menürad**
- [ ] In der Mitte eine große Kugel mit dem **Avatar** des Charakters, darunter Name (z. B. „VEGA“) und „67 XP · Starter“. Um die Kugel ein gelber Ring als XP-Fortschritt (z. B. `conic-gradient`). Tipp darauf öffnet „Charakter ansehen“.
- [ ] Ringsherum die Bereiche als **Glas-Kugeln** auf einem dünnen Kreis (`1px solid rgba(255,255,255,.16)`), gleichmäßig verteilt, Mein Tag oben:
  Mein Tag · Üben zu Hause · Lernstand · Ziele · Hausaufgaben · Meine Checks · Materialschrank · Gruppenarbeit · Meine Woche · Taktik-Deck.
  Falls es weitere Kacheln gibt (z. B. „Empfohlen“, Logic Coach), lege sie in diese Liste. Mehr als 12 Kugeln nicht; dann lieber eine Kugel „Mehr“.
- [ ] Jede Kugel: weißes Liniensymbol (lucide), **Name immer sichtbar** darunter in einem kleinen dunklen Glas-Etikett (13 px, 600). Kein Foto in den Kugeln.
- [ ] Hover, Fokus und aktive Kugel: gelb mit dunklem Symbol, leicht vergrößert (`scale(1.12)`), gelber Schein-Ring `0 0 0 6px rgba(242,196,0,.18)`.
- [ ] Rote Zahl-Plakette oben rechts an der Kugel, wenn etwas offen ist (z. B. Hausaufgaben), nur wenn die Daten das schon hergeben.
- [ ] **Tippen öffnet direkt** den Bereich (keine Doppel-Tipp-Vorschau wie auf der Homepage, das ist für Schüler zu umständlich).
- [ ] Tastatur: Pfeiltasten springen von Kugel zu Kugel, Enter öffnet.
- [ ] Größe: `--S: min(74vh, 52vw, 660px)`, Radius `--R: calc(var(--S)*.38)`, Kugel `--b: calc(var(--S)*.15)`.
- [ ] Beim ersten Laden fliegen die Kugeln kurz aus der Mitte heraus (0,5 s, nacheinander versetzt). Bei `prefers-reduced-motion` ohne Animation.

### iPad hoch (≤ 900 px)
- [ ] Eine Spalte: Heute-Karte, Klassen-Zeile, darunter das Rad mit `--S: min(92vw, 560px)`. Vorschau-Karte ausgeblendet.

### Handy (≤ 520 px)
- [ ] **Kein Rad**, sondern die Kugeln als Raster mit 3 Spalten (64 px Kugeln, Name darunter, mittig). Reihenfolge: Heute-Karte, Kugel-Raster, Klassen-Zeile. Avatar-Kugel ausblenden (XP steht schon in der Kopfleiste).

### Was wegfällt
- [ ] Die zehn Foto-Kacheln „DEIN KONTROLLZENTRUM“ (Bilder aus dem Kachel-Nachtrag werden auf der Startseite nicht mehr gebraucht; die Banner der Unterseiten behalten ihre Fotos).
- [ ] Die Karte „DEIN TAG“ mit den beiden Prozent-Kreisen (Tages-Mission, Täglicher Fokus). Ihre Information steckt jetzt im Kasten „Dein nächster Schritt“.
- [ ] Die große Karte „DEIN CHARAKTER“ (steckt jetzt in der Mittel-Kugel).
- [ ] Das Klassen-Dashboard als Spalte (steckt jetzt hinter der Klassen-Zeile).
- [ ] Das Hintergrundfoto der Startseite bleibt (Straße bei Nacht).
- [ ] In der Kopfleiste einen Punkt „Start“ ergänzen, der zum Hub führt (aktiv = weiße Schrift mit gelbem Strich).

---

## Teil C: Ziele (/student/zielsetzung) unten aufräumen
Oben (Zielpfad, Zielnote, Fach-Wahl) bleibt so.

- [x] **Zielprofil (drei Ringe):** Ringe in den neuen Stufenfarben, Ring-Spur `rgba(255,255,255,.10)`, **kein Glow**. In der Mitte nur die Zahl (`100 %`, `80 %`, `frei`) in Display-Schrift weiß; das kleine Wort darüber weglassen. Darunter Stufenname weiß in Display-Schrift und die Vorgabe als Status-Pille („Für dein Ziel: 100 %“ gelb, „Freiwillig“ pink). Karten mit 3 px Linie oben in Stufenfarbe.
- [x] **„Dein nächster Schritt“ / „Du möchtest weitergehen?“:** Glas-Karten ohne Orange-Rand. „Für mein Ziel weiterarbeiten“ = gelber Hauptknopf, normale Breite. „Herausforderung ausprobieren“ = Glas-Nebenknopf.
- [x] **Lernziele (Liste der Missionen):** pro Mission **eine** Glas-Zeile statt Karte mit drei großen Unterkarten:
  - links Missionsname (weiß, 600) und darunter klein „Rookie → Operator → Street Legend“ weglassen (steht schon im Kopf der Liste),
  - rechts drei kompakte Stufen-Felder nebeneinander: Punkt in Stufenfarbe, Kürzel und Name („Rookie“), darunter Status-Pille („Offen“ / „In Arbeit“ / „Sicher“) und klein die Vorgabe („nötig“ gelb bzw. „freiwillig“ pink),
  - Zeilenhöhe ca. 72 px, damit alle sechs Missionen auf einen iPad-Bildschirm passen,
  - am Handy: Name oben, darunter die drei Felder in einer Reihe.
- [x] Zwischenüberschrift „LERNZIELE“ als gelber Kicker, Erklärsatz in `var(--g-muted)`.

---

## Teil D: Lernstand (/student/levelplan) aus einem Guss
Kopf mit Foto und Hintergrund bleiben.

- [x] **Fehler:** Im Kasten „DU BIST BEI MISSION 1/6“ ist der Kicker „DU BIST BEI“ gelb auf gelb und unlesbar. Kicker dunkle Schrift `#11131c` auf Gelb.
- [x] **Route über dem Luftbild:** Linienabschnitte in den **neuen** Stufenfarben (Gold, Orange, Pink) statt Cyan/Lila; noch nicht erreichte Abschnitte `rgba(255,255,255,.25)` gestrichelt. Kein Leuchten. Knoten: dunkle Glas-Kugel mit weißer Zahl; aktiver Knoten mit gelbem Ring. Die kleinen bunten Punkte an den Knoten („Training bereit“) gelb.
- [x] Legende unten an die neuen Farben anpassen.
- [x] Kennzahlen-Chips (ETAPPEN, PACE, KA IN, LEVELCHECK): Zahlen weiß in Display-Schrift; nur ein negativer Pace-Wert in `var(--g-bad)`.
- [x] **Jetzt dran:** Chip „Rookie“ nicht mehr Cyan, sondern Glas-Pille mit Gold-Punkt.
- [x] **Pensum Note 3:** „ROOKIE“, „OPERATOR“, „STREET LEGEND“ in Weiß (Display-Schrift), Balken-Füllung in Stufenfarbe, Spur `rgba(255,255,255,.12)`. Gleicher Aufbau wie die Pensum-Karte im Trainingscenter (drei kleine Karten nebeneinander mit 3 px Linie oben).
- [x] **Deine Missionen:** Kreise mit `○○○` werden drei kleine Punkte in Stufenfarbe (leer = nur Rand, sicher = gefüllt).
- [x] **Logbuch:** Die Stufen-Schalter „R · Offen“, „O · Offen“, „SL · Offen“: Punkt in Stufenfarbe, Text weiß, Hintergrund nach Status (Offen grau, In Arbeit gelblich, Sicher grün, wie in Teil A).
- [x] Alle Karten in diesem Bereich: dieselbe Glas-Fläche ohne Lila-/Blau-Tönung.

---

## Zum Schluss
- [ ] Startseite, Ziele, Lernstand, Meine Woche und Meine Checks mit Kaddi/Lina am iPad quer, iPad hoch und Handy ansehen.
- [ ] Gegencheck: Außer Stufenlinien, Balken, Ringen und Punkten gibt es kein Cyan, Lila oder Pink mehr. Stufennamen sind überall weiß.
- [ ] Erklär mir in einfachem Deutsch, welche Dateien du geändert hast, wo die Stufenfarben stehen und wo die Liste der Kugeln im Menürad steht (damit ich später eine Kugel ergänzen kann).
