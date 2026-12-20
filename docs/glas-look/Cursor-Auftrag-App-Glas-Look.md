# Cursor-Auftrag: Streets of Logic im Glas-Look (passend zum Trainingscenter)

Stand: 20.12.2026 · Erklär mir am Ende in einfachem Deutsch, was du geändert hast.

## Ziel
Die App soll optisch zum neuen Trainingscenter und zur neuen Homepage passen: dunkle, milchige Glasflächen über einem Straßenbild bei Nacht, gelbe Hauptknöpfe und kursive, schmale Titel.
**Es geht nur um das Aussehen.** Kein Ablauf, keine Daten und keine Funktion ändern sich.

## Regeln
- [x] Nur CSS, Schriften, Bilder und reine Darstellungs-Klassen ändern. Keine Logik, keine API, keine Datenbank.
- [x] Die Demo-Klasse 9a und die Schülerin „Lina“ müssen danach genauso funktionieren wie vorher (die Jury nutzt den Demo-Zugang).
- [x] Direkt bauen, ohne Commits, Branches oder Pausen dazwischen. Zurück geht es notfalls über das vorherige Railway-Deployment.
- [x] Die Stufenfarben bleiben vorerst: Rookie `#4fd8ec`, Operator `#a77bff`, Street Legend `#f06bbd`.
- [x] Wörter bleiben: „Mission“, „Charakter“/„Avatar“, keine Ranglisten.
- [x] Alles muss am iPad hoch und quer sowie am Handy funktionieren. Nichts darf seitlich überstehen.

## Design-Bausteine (aus dem Trainingscenter übernehmen)
Lege diese Werte zentral an (z. B. als CSS-Variablen in der globalen CSS-Datei bzw. im Tailwind-Theme):

```css
:root{
  --g-glass: rgba(22,26,44,.46);      /* Glasfläche */
  --g-glass2: rgba(14,17,30,.62);     /* dunklere Glasfläche, z. B. Leisten */
  --g-line: rgba(255,255,255,.16);    /* heller Rand */
  --g-line2: rgba(255,255,255,.30);
  --g-ink: #f2f4fa; --g-muted: #b9c1d3; --g-dim: #8e97ad;
  --g-y: #f2c400; --g-y2: #ffd21a;    /* Gelb NUR für Hauptaktionen */
  --g-ok: #3ddc84; --g-bad: #ff6b8b;
  --g-blur: blur(22px) saturate(160%);
  --g-r: 18px;
  --g-stripe: repeating-linear-gradient(-45deg,#f2c400 0 10px,#11131c 10px 20px);
  --g-shine: linear-gradient(135deg,rgba(255,255,255,.16) 0,rgba(255,255,255,.04) 30%,rgba(255,255,255,0) 48%);
  --f-body: 'Inter', system-ui, sans-serif;
  --f-display: 'Barlow Condensed', 'Arial Narrow', sans-serif; /* immer kursiv, 700 */
}
```

Schriften selbst hosten (keine Google-Fonts-Verbindung): `npm i @fontsource/inter @fontsource/barlow-condensed`, eingebunden werden Inter 400/500/600/700 und Barlow Condensed 700 italic.

## Schritte
- [x] 1. Finde die globale CSS-Datei bzw. das Theme und lege die Bausteine oben an.
- [x] 2. **Hintergrund:** ganze Seite mit Straßenbild, fixiert, darüber ein dunkler Verlauf, damit Text lesbar bleibt. Bilder aus dem Ordner `bilder/` dieses Auftrags (z. B. `strasse.webp` für Schüler-Hub, `westkreuz.webp` für Lernstand, `nordbogen.webp` fürs Cockpit). Verlauf: `linear-gradient(180deg, rgba(6,7,13,.55), rgba(6,7,13,.80))`.
- [x] 3. **Karten/Kacheln/Panels** → Glas: `background: var(--g-glass); backdrop-filter: var(--g-blur); -webkit-backdrop-filter: var(--g-blur); border: 1px solid var(--g-line); border-radius: var(--g-r); box-shadow: inset 0 1px 0 rgba(255,255,255,.16), 0 22px 54px rgba(0,0,0,.38);` plus Glanzlicht `var(--g-shine)` als `::after`. Keine Neon-Glows und keine schräg gedrehten Karten mehr.
- [x] 4. **Wichtige Karten** (z. B. „Jetzt dran“, Tagesziel) bekommen oben einen 6 px hohen Warnstreifen `var(--g-stripe)`.
- [x] 5. **Hauptknöpfe** (Weiter, Speichern, Starten): Hintergrund `var(--g-y)`, Schrift `#11131c`, `font: 700 italic 20px var(--f-display)`, Großbuchstaben, Radius 8–10 px. **Keine blauen oder cyanfarbenen Knöpfe.**
- [x] 6. **Nebenknöpfe:** Glas (`rgba(255,255,255,.08)`, Rand `var(--g-line2)`, weiße Schrift).
- [x] 7. **Titel** (Seitentitel, Kartentitel): `var(--f-display)`, kursiv, 700, weiß, ohne Neon-Schatten.
- [x] 8. **Kleine Überschriften/Labels** („Kicker“): gelbes Etikett, `font: 700 12px var(--f-body)`, Großbuchstaben, `letter-spacing: .12em`, Schrift `#11131c`, Hintergrund `var(--g-y)`, Radius 3 px.
- [x] 9. **Kopfleiste:** `background: rgba(8,10,18,.6)` mit Blur, unten 1 px Rand `var(--g-line)`. Links das Logo-Zeichen (zwei schräge Balken Pink `#ff3fbf` und Cyan `#19d6e2`) + „STREETS OF LOGIC“ in `var(--f-display)` kursiv.
- [x] 10. **Fließtext** in Inter, Farbe `var(--g-ink)`, Nebentexte `var(--g-muted)`.
- [ ] 11. Prüfe danach alle Seiten: Login, Hub, Zielsetzung, Mein Tag, Mein Lernstand, Üben zu Hause, Taktik-Deck, Logic Coach, Lehrer-Dashboard (Heute / Klassen / Lernbegleitung / Verlauf), Einrichtungsassistent, Cockpit.
- [x] 12. Kontrast: Text auf Glas muss gut lesbar sein. Wo es zu hell ist, Glas dunkler machen (`var(--g-glass2)`).
- [ ] 13. Teste mit der Demo-Klasse 9a (Admin und Lina) am iPad hoch und quer sowie am Handy.
- [x] 14. Erklär mir in einfachem Deutsch, welche Dateien du geändert hast und wo ich das Aussehen später anpassen kann.

## Nicht in diesem Auftrag
- Stufenfarben von App und Trainingscenter angleichen (eigener Schritt später).
- Neue Funktionen oder geänderte Texte.

## Hinweise zur Prüfung
Schritt 11 und 13: Login, Erst-Login und der Schüler-Hub (ohne echte Daten) wurden lokal am Handy und am iPad hoch/quer angesehen. Die echte Demo-Klasse 9a mit Lina konnte hier nicht eingeloggt werden, weil keine Datenbank lief. Nach dem nächsten Start mit Datenbank bitte einmal mit dem Demo-Zugang durchklicken.
