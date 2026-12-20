# Cursor-Nachtrag: Kachelbilder im Glas-Look

Stand: 20.12.2026 · Gehört zum Auftrag `Cursor-Auftrag-App-Glas-Look.md`. Erklär mir am Ende in einfachem Deutsch, was du geändert hast.

## Ziel
Die Neon-Symbolbilder (leuchtende Hologramme in Blau, Lila und Orange) passen nicht zum neuen Glas-Look. Jede Kachel bekommt stattdessen ein **Foto-Hintergrundbild** wie die Missionsbilder im Trainingscenter. Nur das Aussehen ändert sich, keine Logik.

## Regeln
- [x] Nur Darstellung ändern (CSS, Bilder, Markup der Kacheln). Links, Texte und Funktionen bleiben.
- [x] Direkt bauen, ohne Commits oder Pausen.
- [x] iPad hoch/quer und Handy prüfen, nichts darf seitlich überstehen.

## Bilder
- Eigene Kachelbilder liegen (wenn vorhanden) in `docs/glas-look/kacheln/` mit diesen Namen: `app-mein-tag`, `app-ueben-zu-hause`, `app-lernstand`, `app-zielsetzung`, `app-hausaufgaben`, `app-checks`, `app-materialschrank`, `app-gruppenarbeit`, `app-meine-woche`, `app-taktik-deck`, `app-logic-coach`, `app-banner-tag`, `app-fach-mathe`, `app-fach-physik`, `app-fach-englisch` (PNG).
- [x] Wandle sie in WebP um (max. 1600 px breit, Qualität ca. 70) und lege sie zu den statischen Dateien der App.
- [x] **Ersatz, solange ein Bild fehlt** (aus `docs/glas-look/bilder/`):
  Mein Tag → `schichtwechsel` · Üben zu Hause → `kueste` · Mein Lernstand → `westkreuz` · Zielsetzung → `strasse` · Hausaufgaben → `store` · Meine Checks → `hafen` · Materialschrank → `werkstatt` · Gruppenarbeit → `industrie` · Meine Woche → `nordbogen` · Taktik-Deck → `werkhafen` · Logic Coach → `store` · Banner Mein Tag → `schichtwechsel` · Fächer → `strasse`.
- [x] Lege die Zuordnung an **einer** Stelle an (z. B. eine kleine Liste/Map), damit ich später nur den Dateinamen tauschen muss.

## Kachel-Aufbau
- [x] Die großen Neon-Grafiken rechts in den Kacheln entfernen.
- [x] Hintergrund der Kachel: das Foto mit `background-size: cover; background-position: right center;`, darüber ein Verlauf von links dunkel nach rechts klar:
  `linear-gradient(90deg, rgba(10,12,22,.92) 0%, rgba(10,12,22,.75) 40%, rgba(10,12,22,.15) 100%)`.
- [x] Glas-Rand und Schatten wie bisher (`1px solid var(--g-line)`, Radius `var(--g-r)`), Glanzlicht `var(--g-shine)` darüber.
- [x] Beim Drüberfahren: Bild zoomt leicht (`transform: scale(1.04)`, 0,4 s), Kachel hebt sich 3 px.
- [x] Das kleine Symbol oben links wird ein **schlichtes weißes Linien-Symbol** (z. B. aus lucide-react oder den vorhandenen Icons), 28–32 px, ohne Farbverlauf oder Leuchten. In einem runden Glas-Kreis (44 px, `rgba(255,255,255,.08)`, Rand `var(--g-line2)`).
- [x] Titel, Text und gelber Knopf bleiben links.
- [x] Gleiches Prinzip für das Banner auf „Mein Tag“ und die Fach-Kacheln unter „Deine Stunden“ (Mathe usw.).

## Kleine Reste im alten Look
- [x] Knopf „Erinnerungen aktivieren“: kein Cyan-Lila-Verlauf mehr, sondern gelber Hauptknopf (`var(--g-y)`, dunkle Schrift, kursiver Display-Font, Großbuchstaben). Nicht über die ganze Breite, sondern normale Knopfbreite.
- [x] „Später“ als Glas-Nebenknopf.
- [x] Links wie „Charakter ansehen →“: nicht cyan, sondern weiß mit gelbem Pfeil bzw. gelb (`var(--g-y)`).
- [x] XP-Balken: statt Lila-Orange-Verlauf gelb (`var(--g-y)`) auf dunklem Glas.
- [x] Suche in allen Seiten nach übrigen Cyan-/Lila-Verläufen bei Knöpfen und ersetze sie nach denselben Regeln. Die Stufenfarben Rookie/Operator/Street Legend bleiben.

## Zum Schluss
- [ ] Hub, Mein Tag, Lernstand, Ziele, Materialschrank und Lehrer-Dashboard am iPad und Handy ansehen.
- [x] Erklär mir in einfachem Deutsch, wo die Bild-Zuordnung steht und wie ich ein Bild austausche.
