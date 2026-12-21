# Cursor-Auftrag: Lernlogik der App (Daten, Empfehlung, Tagesziel)

Grundlage: Testlauf als Kaddi (21.12.) und eine zweite Rückmeldung (als Lehrkraft und als Demo-Schülerin Lina).
Erst **nach** dem Auftrag „Testlauf-Verbesserungen“ bearbeiten. Direkt bauen, ohne Commits.
Das Aussehen (Glas, Startseite mit Rad, Spielfeld-Räder) **nicht** ändern. Hier geht es nur um Inhalt und Logik.
Erklär mir am Ende in einfachem Deutsch, was du geändert hast und was offen ist.

## 1. Daten-Fehler (zuerst)
- [x] **Tagesziel wird nicht erkannt:** Physik-Tagesziel gespeichert (+2 XP), nach dem Neuladen steht trotzdem wieder „Tagesziel setzen“. Prüfen, ob das Datum/Fach beim Laden richtig abgefragt wird (Zeitzone Europe/Berlin!). Für jedes Fach testen.
- [x] **„Heute“ springt auf einen anderen Tag** (z. B. Dienstag). Überall dasselbe heutige Datum in Europe/Berlin verwenden.
- [x] **Start-Briefing kommt immer wieder.** Nach einmal „Verstanden“ pro Schüler speichern und nicht mehr zeigen.
- [x] **Sackgasse Deutsch:** Die App empfiehlt Deutsch, dort gibt es aber keine Lernziele. Fächer ohne Lernziele nie empfehlen; wenn man sie öffnet: „Für dieses Fach sind noch keine Ziele angelegt.“ und Knopf zurück.
- [x] **Physik-Gruppe:** Die Schülerin ist schon in einer Gruppe, wird aber aufgefordert, eine Gruppe zu bilden. Vorhandene Gruppe anzeigen statt Aufforderung.
- [x] **Satzbau:** „Heute übe ich Potenzen, indem ich starte mit Rookie-Aufgaben“ → „Heute übe ich Potenzen. Ich starte mit Rookie-Aufgaben.“ Alle zusammengesetzten Sätze im Tagesziel prüfen.

## 2. Eine gemeinsame Empfehlung
Tagesziel, Lernstand und Zielnote widersprechen sich zurzeit (z. B. Operator gewählt, aber Rookie empfohlen, ohne Grund).
- [x] Eine Funktion `naechsterSchritt(schueler, thema)` bauen, die alle Seiten nutzen. Regel:
  1. Aktuelles Thema der Klasse (nicht alte Klassenarbeiten).
  2. Zielnote → Vorgabe je Stufe (Tabelle wie bisher, z. B. Note 3 = Rookie 100 %, Operator 80 %).
  3. Erstes Unterthema der niedrigsten Stufe, deren Vorgabe noch nicht erreicht ist.
- [x] Immer mit Begründung in einem Satz: „Empfohlen, weil du für Note 3 alle Rookie-Aufgaben sicher brauchst und bei Binomische Formeln noch nicht sicher bist.“
- [x] Wählt der Schüler bewusst etwas anderes, ist das erlaubt (kein Fehler, kein Warnton), nur ein kurzer Hinweis.

## 3. Unterthema wählen ohne 24 Kacheln
- [x] Schritt 1 im Tagesziel zeigt zuerst nur drei Wege:
  - **Empfohlen** (aus `naechsterSchritt`, mit Begründung),
  - **Weitermachen** (zuletzt bearbeitetes Unterthema),
  - **Selbst auswählen** (klappt die Liste auf, nach Stufe gruppiert).
- [x] Vergangene Klassenarbeiten nicht mehr als Tagesziel anbieten. Bei „Selbst auswählen“ gibt es drei Gruppen: Aktuelles Thema · Vorbereitung Klassenarbeit · Wiederholung.

## 4. Tagesziel in drei Schritten
Für Klasse 7 sind sechs Schritte zu viele. Neu:
1. **Was möchte ich heute können?** (Unterthema + Ich-kann-Satz, mit Empfehlung)
2. **Wie erreiche ich das?** (eine Lernstrategie + eine Arbeitsweise, z. B. „Kein Handy“; Plan B als freiwillige Zusatzfrage)
3. **Wie sicher bin ich gerade?** (Skala mit fünf Punkten)
- [x] Bisherige Daten bleiben gültig; die Felder werden nur anders gruppiert.

## 5. Fachliche Lernstrategien
- [x] Die Strategie-Karten trennen: **Arbeitsweise** (Kein Handy, konzentriert, Pause …) und **Lernstrategie fürs Thema** (z. B. bei linearen Funktionen „Steigungsdreieck einzeichnen“, bei quadratischen Gleichungen „Probe durch Einsetzen“).
- [x] Lernstrategien kommen aus den Lernzielen des Themas (neues Feld `strategien` am Unterthema, Lehrkraft kann sie pflegen). Fehlen sie, nur allgemeine Strategien zeigen.

## 6. Arbeitsphase zwischen Ziel und Abschluss
Nach dem Speichern des Tagesziels springt die App direkt zum Tagesabschluss.
- [x] Mein Tag zeigt nach dem Speichern eine **Arbeitskarte**: Ziel, gewählte Strategie, gelber Knopf „Training starten“ (Link in die passende Mission im Trainingscenter `https://streetsoflogic.de/trainingscenter/...`), darunter „Fertig für heute? Tagesabschluss“ als Nebenknopf.

## 7. Zielnote als Plan
- [x] Unter der Zielnote: „Dein Weg zur Note 3“ mit drei Balken (Rookie 4 von 6 sicher, Ziel 6 · Operator 1 von 5, Ziel 4 · Street Legend freiwillig) und dem nächsten Schritt aus `naechsterSchritt`.

## 8. XP für Lernen, nicht fürs Klicken
- [ ] XP-Vorschlag (bitte mit mir abstimmen, bevor du es umstellst):
  Tagesziel setzen 2 · Tagesabschluss mit Reflexion 3 · Unterthema im Lernstand „sicher“ 5 · Levelcheck bestanden 10 · Ziel der Zielnote erreicht 15.
  Noch nicht umgestellt. Aktuell: Tagesziel 2, Zwischen-Check 3, Tagesabschluss 3, Levelcheck je Stufe 5/8/12.
- [x] Keine XP für bloßes Öffnen von Seiten.

## Zum Schluss
- [ ] Mit Kaddi und Lina testen: Tagesziel setzen → Neuladen (Tagesziel bleibt) → Arbeitskarte → Tagesabschluss. Empfehlung auf Mein Tag, Lernstand und Ziele vergleichen: Sie muss überall gleich sein.
  Lokal fehlte die Datenbank, deshalb konnte der Durchlauf mit Kaddi und Lina hier nicht stattfinden. Nach dem nächsten Start bitte einmal durchklicken.
