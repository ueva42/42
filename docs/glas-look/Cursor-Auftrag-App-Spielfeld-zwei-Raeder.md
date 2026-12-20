# Cursor-Auftrag: Unterseiten als Spielfeld mit zwei Rädern

Stand: 20.12.2026 · **Ersetzt** `Cursor-Auftrag-App-Rad-Knopf-Unterseiten.md` (den bitte nicht mehr umsetzen). Baut auf der fertigen Startseite mit Menürad auf. Erklär mir am Ende in einfachem Deutsch, was du geändert hast.

## Idee
Heute ist z. B. der Lernstand eine sehr lange Seite: Route, Jetzt dran, Pensum, Missionen, Logbuch, Levelchecks und Code einlösen stehen alle untereinander. Das soll aufgeteilt werden. Glas-Look und Inhalte bleiben, nur die Aufteilung ändert sich.

Jede Schüler-Unterseite ist wie ein Spielbildschirm:
- **In der Mitte** steht immer nur **eine Ansicht**. Beim Öffnen ist das eine kurze **Übersicht** der Seite.
- **Links unten** ein kleines Rad für das **Hauptmenü** (die anderen Bereiche).
- **Rechts unten** ein kleines Rad für die **Teile dieser Seite** (z. B. Lernstand: Übersicht, Route, Jetzt dran, Pensum, Missionen, Logbuch).
- Beide Räder gehen **klein** auf, als Fächer aus ihrer Ecke, nicht als großes Rad in der Mitte.

Vorlage zum genauen Nachbauen: `menuerad-entwurf/spielfeld.html` (im Browser öffnen, beide Knöpfe ausprobieren). Screenshots: `Spielfeld-iPad-quer-1-uebersicht.png`, `-2-menue.png`, `-3-ansicht.png`, `-4-route.png`, `Spielfeld-iPad-hoch-1-uebersicht.png`, `Spielfeld-Handy-1-uebersicht.png`, `Spielfeld-Handy-2-menue.png`.

## Regeln
- [ ] **Die Startseite (/student/hub) mit dem großen Menürad bleibt genau so, wie sie jetzt ist. Nicht anfassen.** Dieser Auftrag gilt nur für die Unterseiten.
- [ ] Nur Darstellung und Navigation. Keine API, keine Datenbank, keine neuen Funktionen. Die Inhalte der Ansichten sind die **bisherigen Abschnitte**, unverändert.
- [ ] Direkt bauen, ohne Commits, Branches oder Pausen.
- [ ] iPad hoch und quer sowie Handy prüfen. Nichts darf seitlich überstehen.
- [ ] Nur Schüler-Seiten. Lehrer-Seiten bleiben, wie sie sind.

## 1. Eine gemeinsame Komponente
- [ ] Baue **eine** Komponente (z. B. `PageShell` / `Spielfeld`), die jede Schüler-Unterseite benutzt. Sie bekommt: Titel, Kicker, Liste der Ansichten (Name, Symbol, Inhalt) und welche Hauptmenü-Kugel aktiv ist.
- [ ] Das Hauptmenü links unten zeigt **nur das Wichtigste, 7 Punkte in dieser Reihenfolge:** Dashboard (= Startseite /student/hub) · Mein Tag · Lernstand · Ziele · Checks · Hausaufgaben · Material(schrank). Name, Symbol und Link kommen aus derselben Liste wie das Rad auf der Startseite (eine Quelle, dort ein Merkmal `imSeitenmenue: true`). Alles andere (Üben zu Hause, Gruppenarbeit, Meine Woche, Taktik-Deck …) erreicht man über das Dashboard.

## 2. Kopf der Seite
- [ ] Eine Glas-Karte: Kicker (z. B. „MEIN LERNSTAND · MATHE“), großer Titel (Display-Schrift kursiv) und rechts in Gelb der Name der aktuellen Ansicht (z. B. „ÜBERSICHT“, „ROUTE“). Am Handy steht der Name unter dem Titel.
- [ ] Das Foto-Banner bleibt als Hintergrund dieser Karte, wenn es schon eins gibt.

## 3. Ansichten
- [ ] Es ist immer genau **eine** Ansicht sichtbar. Wechsel mit kurzer Einblendung (0,35 s von unten), bei `prefers-reduced-motion` ohne.
- [ ] Die aktuelle Ansicht steht in der Adresse als `#route`, `#logbuch` usw., damit Zurück-Knopf, Neuladen und Links funktionieren. Ohne `#` = Übersicht.
- [ ] Beim Wechsel nach oben scrollen.
- [ ] Beim Drucken alle Ansichten untereinander zeigen und die Räder ausblenden.

### Übersicht (neue Startansicht jeder Seite)
- [ ] 2 × 2 Glas-Kacheln (Handy: untereinander), je Kachel: gelber Kicker, **eine** Kennzahl oder ein Satz und ein Link „… ansehen →“, der die passende Ansicht öffnet. Nur **eine** Kachel hat einen gelben Hauptknopf (die mit der nächsten Aufgabe) und den Warnstreifen.
- [ ] Nur Daten anzeigen, die es schon gibt. Vorschlag (an die echten Daten anpassen, nichts erfinden):
  - **Lernstand:** Jetzt dran (Mission, Stufe, Knopf „Training starten“) · Route (Mission x von 6, KA in n Tagen) · Pensum (drei kleine Stufenfelder) · Logbuch (x von y Stufen sicher)
  - **Ziele:** Zielnote · Zielprofil (drei Prozentwerte) · Nächster Schritt (mit gelbem Knopf) · Lernziele (x von y sicher)
  - **Meine Woche:** Wochenfortschritt (x von y Zielen) · Heute · Ziele der Woche · Wochenreflexion (gelber Knopf)
  - **Meine Checks:** Nächster Check mit Countdown (gelb) · Kalender (Monat) · Kommende Checks (Anzahl) · Vergangene Checks (Anzahl)
  - **Mein Tag:** Nächste Stunde (gelber Knopf) · Tagesziel · Stunden heute · Reflexion
  - Seiten mit nur einem Abschnitt (z. B. Gruppenarbeit) bekommen **keine** Übersicht und **kein** rechtes Rad.

### Weitere Ansichten
- [ ] Je ein bisheriger Abschnitt als eigene Ansicht, z. B. **Lernstand: Route · Jetzt dran · Pensum · Missionen · Logbuch · Levelchecks** (mit „Code einlösen“ unten in der Ansicht Levelchecks). Die Filter-Chips (Mathe, Thema, Stadtkarte öffnen, Ziel: Note 3, ?) wandern in die Kopf-Karte und sind in jeder Ansicht sichtbar. Ziele: Zielnote · Zielprofil · Nächster Schritt · Lernziele. Meine Woche: Fortschritt · Wochentage · Ziele der Woche · Reflexion. Meine Checks: Kalender · Kommende · Vergangene.
- [ ] Höchstens 7 Ansichten pro Seite (inkl. Übersicht).

## 4. Die zwei Räder unten
- [ ] Beide Knöpfe `position: fixed`, 20 px vom Rand (plus `env(safe-area-inset-*)`), 66 px (Handy 58 px), dunkle Glas-Kugel mit dünnem gelbem Ring. Offen: Kugel gelb.
- [ ] **Links:** Symbol „vier Kästchen“, Etikett darüber „Menü“.
- [ ] **Rechts:** Symbol der aktuellen Ansicht, Etikett darüber „Ansicht: **Route**“ (Name gelb).
- [ ] Unten über die ganze Breite ein dezenter dunkler Verlauf (120 px), damit die Knöpfe auf jedem Hintergrund lesbar sind. Inhalt bekommt `padding-bottom: 150px`.
- [ ] **Aufgehen:** Die Punkte fliegen aus der Ecke in **zwei Bögen** (Viertelkreis nach oben und zur Seite):
  - links nach rechts oben, rechts nach links oben (gespiegelt),
  - innerer Bogen Radius 134 px (Handy 112), äußerer 240 px (Handy 200),
  - 3 Punkte innen und der Rest außen bei 5–8 Einträgen, sonst alle innen,
  - Winkel von 6° bis 84°, gleichmäßig verteilt, nacheinander 25 ms versetzt, 0,4 s,
  - Punkte 50 px (Handy 44), Glas-Kugel mit weißem Liniensymbol, Name klein darunter (11,5 px),
  - hinter dem Fächer ein runder dunkler Schatten aus der Ecke (`radial-gradient(closest-side, rgba(5,6,12,.85), rgba(5,6,12,.7) 75%, transparent)`, 660 px, Handy 560 px).
- [ ] Aktueller Eintrag (aktive Seite links bzw. aktive Ansicht rechts): gelber Rand, Name gelb. Hover/Fokus: Punkt gelb.
- [ ] Immer nur **ein** Rad offen. Schließen: Knopf erneut, Tipp daneben, Escape. Nach Auswahl schließt das Rad.
- [ ] Links: Tipp öffnet die Seite (bei der aktiven Seite: zurück zur Übersicht). Rechts: Tipp zeigt die Ansicht.
- [ ] Barrierefrei: Knöpfe mit `aria-label` und `aria-expanded`; geschlossene Punkte `tabindex="-1"`, offene erreichbar; Pfeiltasten wechseln die Punkte.
- [ ] Logic Coach o. Ä. unten rechts darf nicht verdeckt werden: dann über das rechte Rad setzen.
- [ ] Die Kopfleiste oben mit den Menüpunkten bleibt vorerst (als Sicherheit). Wenn alles läuft, besprechen wir, ob sie wegfällt.

## Zum Schluss
- [ ] Mit Kaddi/Lina: Lernstand, Ziele, Meine Woche, Meine Checks, Mein Tag durchklicken, jede Ansicht öffnen, Zurück-Knopf und Neuladen testen. iPad quer, iPad hoch, Handy.
- [ ] Erklär mir in einfachem Deutsch, wo ich die Ansichten einer Seite und die Kacheln der Übersicht ändere.
