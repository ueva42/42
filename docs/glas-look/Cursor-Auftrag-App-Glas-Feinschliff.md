# Cursor-Auftrag: Glas-Look Feinschliff (Reste von Lila, Cyan und Navy entfernen)

Stand: 20.12.2026 · Baut auf `Cursor-Auftrag-App-Glas-Look.md` und `Cursor-Nachtrag-Kachelbilder.md` auf. Die CSS-Variablen `--g-…` von dort gibt es schon und werden hier wiederverwendet. Erklär mir am Ende in einfachem Deutsch, was du geändert hast.

## Ausgangslage
Kopfleiste, gelbe Etiketten, Foto-Banner und die gelben Hauptknöpfe passen schon. Auf vielen Seiten stecken aber noch drei alte Farbwelten:
1. **Lila Verlaufsflächen** (Meine Woche, Lernstand-Plan, Dialog „Unterthema wählen“).
2. **Flaches Dunkelblau/Navy** statt Glas (Ziele, Meine Checks, Logbuch-Zeilen, Kacheln im Dialog).
3. **Cyan als Auswahl- und Hervorhebungsfarbe** (aktive Filter, „Heute“, Countdown, Fokus-Rahmen, Nummern-Badges, Links).

Ziel: Überall dieselbe Glas-Sprache wie im Trainingscenter. **Nur Aussehen, keine Logik, keine Texte.**

## Regeln
- [x] Nur CSS, Klassen und reines Markup für die Darstellung ändern. Keine API, keine Daten, keine Abläufe.
- [x] Direkt bauen, ohne Commits, Branches oder Pausen.
- [x] Die Stufenfarben bleiben, aber **nur** dort, wo es wirklich um eine Stufe geht: Rookie `#4fd8ec`, Operator `#a77bff`, Street Legend `#f06bbd` (Stufen-Chips, Stufen-Ringe, Fortschrittsbalken einer Stufe, Routenabschnitte, Legende).
- [x] Überall sonst gibt es **kein Cyan, kein Lila und kein Blau** mehr, auch nicht in Verläufen, Rändern, Leuchten oder Schatten.
- [x] iPad hoch und quer sowie Handy prüfen. Nichts darf seitlich überstehen.

## 1. Zentrale Bausteine ergänzen
Lege diese Klassen bzw. Tailwind-Komponenten **einmal** zentral an und verwende sie danach überall:

```css
:root{
  --g-sel-bg: rgba(242,196,0,.14);   /* ausgewählt */
  --g-sel-line: rgba(242,196,0,.75);
  --g-focus: 0 0 0 3px rgba(242,196,0,.35);
}
.g-panel{ background:var(--g-glass); backdrop-filter:var(--g-blur); -webkit-backdrop-filter:var(--g-blur);
  border:1px solid var(--g-line); border-radius:var(--g-r);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 22px 54px rgba(0,0,0,.38); position:relative; }
.g-panel::after{ content:""; position:absolute; inset:0; border-radius:inherit; background:var(--g-shine); pointer-events:none; }
.g-tile{ background:rgba(255,255,255,.05); border:1px solid var(--g-line); border-radius:12px; }  /* kleine Kacheln in einem Panel */
.g-chip{ background:rgba(255,255,255,.06); border:1px solid var(--g-line2); color:var(--g-ink); border-radius:999px; }
.g-chip[aria-pressed="true"], .g-chip.is-active{ background:var(--g-sel-bg); border-color:var(--g-sel-line); color:#fff; }
.g-btn-primary{ background:var(--g-y); color:#11131c; font:700 italic 20px var(--f-display); text-transform:uppercase; border-radius:10px; }
.g-btn-secondary{ background:rgba(255,255,255,.08); border:1px solid var(--g-line2); color:#fff; border-radius:10px; }
.g-kicker{ display:inline-block; background:var(--g-y); color:#11131c; font:700 12px var(--f-body); letter-spacing:.12em; text-transform:uppercase; border-radius:3px; padding:3px 8px; }
.g-h2{ font:700 italic 26px var(--f-display); color:#fff; text-transform:uppercase; }
.g-link{ color:#fff; text-decoration:none; } .g-link::after{ content:" →"; color:var(--g-y); }
input,select,textarea{ background:rgba(8,10,18,.55); border:1px solid var(--g-line2); color:#fff; border-radius:10px; }
input:focus,select:focus,textarea:focus,button:focus-visible{ outline:none; box-shadow:var(--g-focus); border-color:var(--g-y); }
```

- [x] **Suche danach im ganzen Projekt** nach alten Farbwerten und Verläufen (Tailwind z. B. `cyan-`, `sky-`, `teal-`, `blue-`, `indigo-`, `violet-`, `purple-`, `fuchsia-`, `from-purple`, `to-indigo`, `bg-slate-900`, `bg-[#0b…]`, `shadow-cyan`, Hex-Werte mit Blau/Lila-Ton). Ersetze sie nach den Regeln oben. Ausnahmen nur für Stufenfarben.
- [x] Hauptknöpfe sind am iPad und Desktop **nicht** über die ganze Breite, sondern normale Knopfbreite (rechts oder links ausgerichtet). Am Handy (< 640 px) dürfen sie die volle Breite haben.
- [x] Pro Karte **höchstens ein** gelber Hauptknopf. Alle weiteren Knöpfe sind `.g-btn-secondary`.

## 2. Kopfleiste
- [x] Der aktive Menüpunkt sieht zurzeit je Seite anders aus (weißer Kasten mit blauem Rand bei Lernstand/Ziele, lila Kasten bei „Mehr“, gelber Strich bei „Heute“). **Einheitlich:** weiße Schrift + 2 px gelber Strich unten (wie bei „Heute“). Kein Kasten, kein Lila, kein Blau.
- [x] Inaktive Punkte: `var(--g-muted)`, beim Drüberfahren weiß.

## 3. Überschriften und Kicker überall gleich
- [x] Kleine kursive Zwischenüberschriften wie „DEIN ZIELPROFIL“, „LERNZIELE“, „WOCHENTAGE“, „ZIELE DER WOCHE“, „KOMMENDE CHECKS“, „VERGANGENE CHECKS“, „FACH“, „ART“ werden zu `.g-kicker` (gelbes Etikett), mit 8 px Abstand zum Inhalt.
- [x] Wenn Kicker und Titel im Banner **gleich** lauten (z. B. „MEINE WOCHE / Meine Woche“, „MEIN LERNSTAND / Mein Lernstand“), den Kicker im Banner ausblenden. Text selbst nicht ändern.
- [x] Banner-Symbol (Kreis oben links) wie im Nachtrag: weißes Liniensymbol im Glas-Kreis.

## 4. Seite für Seite

### Heute: Dialog „Unterthema wählen“
- [x] Dialog-Hintergrund: kein Lila-Verlauf, sondern `.g-panel` mit `var(--g-glass2)` (dunkler, damit er sich vom Hintergrund abhebt). Abdunklung dahinter `rgba(4,5,10,.65)` mit leichtem Blur.
- [x] Schritt-Punkte oben: aktiver Punkt gelb, erledigte weiß, offene `rgba(255,255,255,.25)`. Kein Cyan.
- [x] Feld „Fach“ und Auswahl „Für welchen Nachweis …“: Eingabefelder wie oben (dunkles Glas, heller Rand, Fokus gelb). Kein blauer Rand.
- [x] Unterthema-Kacheln: `.g-tile` ohne bunte Verläufe. Das kleine Raute-Symbol einheitlich weiß in einem Glas-Kreis. Ausgewählte Kachel: `--g-sel-bg` + Rand `--g-sel-line`. Beim Drüberfahren Rand `var(--g-line2)` und 2 px anheben.
- [x] „Abbrechen“ = `.g-btn-secondary`, normale Breite, rechts unten. Der Weiter-Knopf (falls vorhanden) = gelb.

### Mein Lernstand (/student/levelplan)
- [x] Filterleiste („Mathe“, „Quadratische Gleichungen“, „Stadtkarte öffnen“, „Ziel: Note 3“, „?“): alle als `.g-chip`. Kein Grün, kein Cyan. Ausgewählte als aktiver Chip.
- [x] Großes Plan-Panel: kein Lila-Verlauf, sondern `.g-panel`. Die Kennzahlen „ETAPPEN / PACE / KA IN / LEVELCHECK“ als `.g-chip` mit weißer Zahl; nur ein negativer Pace-Wert darf `var(--g-bad)` sein.
- [x] Kasten „DU BIST BEI MISSION 1/6“: Glas mit gelbem Rand statt Cyan, „MISSION 1“ in `var(--f-display)` kursiv.
- [x] **Routenplan:** Die blauen Häuserblöcke und grünen Parks entfernen. Hintergrund des Plans stattdessen ein Luftbild (`bilder/nordbogen.webp` oder `industrie.webp`) mit `cover` und dunklem Verlauf `rgba(6,7,13,.70)`, darüber höchstens ein feines Straßenraster in `rgba(255,255,255,.06)`. Die Route selbst bleibt in den Stufenfarben. Missions-Knoten: dunkler Glas-Kreis mit weißer Zahl und weißem Rand; **aktiver Knoten** gelber Ring; erledigte Knoten mit `var(--g-ok)`. „DU BIST HIER“ und „PLAN“ als dunkle Glas-Etiketten mit gelbem Rand. Levelcheck-Klammern weiß statt grün. START-Punkt weiß, ZIEL-Flagge bleibt.
- [x] Legende unten: „Tippe auf eine Mission …“ weiß statt Cyan.
- [x] Karte „JETZT DRAN“: Warnstreifen bleibt. „TRAINING STARTEN“ bleibt gelb, **„ROOKIE ALS SICHER MELDEN“ wird `.g-btn-secondary`**.
- [x] Karte „PENSUM NOTE 3“: „Ziel ändern“ als `.g-link` (weiß, gelber Pfeil) statt Cyan-Unterstreichung. Balken-Spur `rgba(255,255,255,.10)`, Füllung in Stufenfarbe.
- [x] Liste „DEINE MISSIONEN“: aktive Zeile Rand gelb statt orange; Nummern-Badge der aktiven Zeile gelb mit dunkler Zahl, sonst Glas-Kreis. Die vielen „Trainieren →“ werden `.g-btn-secondary` (weiß, gelber Pfeil). Kennzeichen „DU“, „LC 2“, „PLAN“ als kleine weiße Glas-Chips, „DU“ gelb.
- [x] „LOGBUCH“: Zeilen als `.g-tile`, aktive Zeile Rand gelb (gleicher Gelbton, kein Orange). Nummern-Badge wie bei „Deine Missionen“.

### Ziele (/student/zielsetzung)
- [x] Alle Karten `.g-panel` statt Navy.
- [x] Ringe: Ring in Stufenfarbe ist ok, aber **kein Leuchten/Glow** dahinter. Ring-Spur `rgba(255,255,255,.10)`. Zahl weiß in `var(--f-display)`.
- [x] „DEIN NÄCHSTER SCHRITT“: „Für mein Ziel weiterarbeiten“ = gelber Hauptknopf, normale Breite. Kartenrand `var(--g-line)` statt Orange-Braun.
- [x] „DU MÖCHTEST WEITERGEHEN?“: „Herausforderung ausprobieren“ = `.g-btn-secondary`.
- [x] Lernziel-Karten (Rookie/Operator/Street Legend): `.g-tile` mit **4 px farbiger Leiste links** in Stufenfarbe statt rundum farbigem Rand. Stufenname bleibt in Stufenfarbe, „OFFEN“ und „Für dein Ziel erforderlich“ in `var(--g-muted)`.

### Meine Woche (/student/week)
- [x] Wochen-Leiste mit Pfeilen und Statistik-Panel: `.g-panel` statt Lila-Verlauf.
- [x] Die fünf Zahlenkacheln: `.g-tile`, Zahlen alle weiß in `var(--f-display)` kursiv; nur „ERREICHT“ darf `var(--g-ok)` sein.
- [x] Fortschrittsring: Spur `rgba(255,255,255,.10)`, Füllung gelb, kein Lila-Schimmer.
- [x] Balken „Ziele pro Tag“: gelb statt Lila, leere Tage `rgba(255,255,255,.15)`.
- [x] Tages-Filter (Alle, Mo … Fr): `.g-chip`, aktiv nach Regel; der Punkt bei „Mo“ gelb.
- [x] Ziel-Karte unten: `.g-panel`, Fach „MATHE“ als `.g-kicker`.
- [x] „WOCHENREFLEXION STARTEN“: gelb bleibt, aber normale Breite (rechts), nur am Handy volle Breite.

### Meine Checks (/student/checkpoint-plan)
- [x] Filter „FACH“ und „ART“: `.g-chip`, ausgewählter Chip gelb statt Cyan (Häkchen bleibt).
- [x] Kalender-Panel und „KOMMENDE CHECKS“: `.g-panel`.
- [x] Tageszellen: `.g-tile`; Tage außerhalb des Monats 40 % Deckkraft. **Heute:** Rand gelb, Wort „HEUTE“ gelb. Knopf „HEUTE“ oben = `.g-btn-secondary`.
- [x] Markierungen in den Zellen (PA, 1 Ziel, KA): weiße Schrift, kleiner Punkt; KA-Punkt gelb, Ziel-Punkt `var(--g-ok)`, Projektabgabe weiß.
- [x] Karte „Quadratische Gleichungen“: Fach „MATHE“ als `.g-kicker`, „KLASSENARBEIT“ als weißer Glas-Chip, Countdown-Kasten Glas mit gelbem Rand und „NOCH 1 TAG“ in `var(--f-display)` kursiv gelb.
- [x] „VERGANGENE CHECKS“: `.g-panel`, „8 Termine ▸“ als `.g-link`.

## 5. Alle übrigen Seiten
- [x] Dieselben Regeln auf alle anderen Schüler- und Lehrerseiten anwenden: Hub, Mein Tag, Materialschrank, Üben zu Hause, Taktik-Deck, Logic Coach, Hausaufgaben, Gruppenarbeit, Lehrer-Dashboard (Heute / Klassen / Lernbegleitung / Verlauf), Einrichtungsassistent, Cockpit, Login.
- [x] Dialoge, Toasts, Dropdowns und Tooltips nicht vergessen: alle dunkles Glas, Fokus gelb.

## Zum Schluss
- [ ] Mit Demo-Klasse 9a (Lehrkraft und Lina) alle oben genannten Seiten am iPad hoch, iPad quer und Handy ansehen.
- [x] Gegencheck: Auf keiner Seite darf außerhalb der Stufen-Anzeigen noch Cyan, Lila oder Blau zu sehen sein.
- [x] Erklär mir in einfachem Deutsch, welche Dateien du geändert hast und wo die zentralen Bausteine (`.g-panel`, `.g-chip` usw.) liegen.
