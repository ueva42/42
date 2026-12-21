# Cursor-Auftrag: Lehrkraft-Bereich aufräumen (Durchsicht 21.12.2026)

Angeschaut: Cockpit, Klasse, Schüler:innen, Heute, Werkzeuge, Beamer (Klasse 10b ausgewählt, Laptop 1460 × 812).
Erst nach den Schüler-Aufträgen (Testlauf, Lernlogik) bearbeiten. Direkt bauen, ohne Commits.
Erklär mir am Ende in einfachem Deutsch, was du geändert hast und was offen ist.

Nachtrag zur Navigation (gleiche Durchsicht, nach dem ersten Lehrkraft-Upload):
- Startseite Lehrkraft als Menürad (gleiche Komponente wie Schüler-Hub): Mitte = Klasse, Kugeln Cockpit, Klasse, Schüler:innen, Werkzeuge, Beamer, Gemeinsamer Einstieg. Hover/erster Tipp = kurze Vorschau.
- Unterseiten als Spielfeld mit derselben PageShell: linkes Menürad 6 Punkte, rechtes Ansichtsrad. Kopf nur Logo, Klassenwahl, Abmelden.
- Beamer: keine Räder.
- Werkzeuge bleibt eine Seite, vier Gruppen, keine Räder.

## A. Fehler und falsche Daten (zuerst)
- [x] **Beamer zeigt die falsche Klasse:** Oben ist 10b gewählt, `/teacher/beamer` zeigt aber 9a (Quadratische Gleichungen, Wurzel-Hexe). Beamer, Autopilot und Einstieg immer mit der oben gewählten Klasse öffnen (Klasse in der Adresse mitgeben, z. B. `?klasse=10b`).
- [x] **Abgelaufene Termine werden weiter gezeigt:** Im Cockpit 10b stehen „Levelcheck Do 19.11.“ auf der Karte, Boss-Fight „19.11.“ und Klassen-Mission „bis Do., 19.11.“. Gleichzeitig steht unten „Für diese Einheit ist noch kein Levelcheck eingetragen“ und oben „Tage bis KA: – kein Termin“. Eine Quelle für Termine verwenden. Abgelaufene Boss-Fights/Klassen-Missionen als „abgelaufen“ markieren mit Knopf „Neu planen“.
- [x] **Klassen-Mission passt nicht zur Einheit:** „Alle Mission 6–9 auf Rookie sicher“, die Einheit Binomische Formeln hat aber nur Mission 1–5. Beim Wechsel der Einheit Klassen-Mission prüfen bzw. zurücksetzen.
- [x] **Testkonten zählen mit:** „34 Schüler:innen“ enthält Test, Test17, S1, S2 und das Lehrerkonto „Steffen“. Lehrkraft- und Testkonten aus allen Zählungen, Listen („Gespräch lohnt sich“, „Noch kein Tagesziel“) und dem Klassenziel herausnehmen (Kennzeichen `istTestkonto`), in „Wer ist dabei?“ höchstens grau am Ende.
- [x] **Schüler-Detail, „Arbeitsweise“:** zeigt nur die Legende „P = Tagesziel, R = Reflexion“ ohne Daten. Entweder die Daten (z. B. kleine Wochenleiste P/R) oder den Block weglassen. „Hilfe holen: H3“ ist ohne Erklärung unverständlich; in Klartext schreiben („fragt erst nach langem Stillstand“).
- [x] **Keine Note aus fehlenden Daten:** Im Profil steht „Zielnote 2 · 0 bewertete Levelchecks · Noch nicht einschätzbar · Stand Note 6“. Ohne Nachweise nie eine Note anzeigen. Stattdessen: Zielnote · Bestätigter Stand „noch nicht bestimmbar“ · bewertete Levelchecks 0 · Selbsteinschätzung (z. B. „1 Rookie-Unterthema sicher“) · Nächster Schritt „ersten Levelcheck machen“. Fehlende Daten und fehlendes Können immer trennen.
- [x] **Stillstand falsch gemessen:** „Längster messbarer Stillstand: 514 Minuten“. Stillstand nur innerhalb der Unterrichtsstunden aus dem Stundenplan messen, höchstens bis Stundenende. Vorsichtig formulieren („ohne Eintrag in der App“), weil viele auf Papier arbeiten.
- [x] **Grammatik:** „1 Hinweise“ → „1 Hinweis“.
- [x] **Ziele-Kachel (Klasse):** „Tagesziele erfasst 486 · geschafft 86 von 137 · reflektiert 137 von 486“ ist nicht zu verstehen (warum 137?). Drei klare Zahlen für den gewählten Zeitraum: „Tagesziel gesetzt an X % der Lerntage · davon geschafft Y % · davon reflektiert Z %“.

## B. Doppelte Seiten zusammenlegen
- [x] **„Heute“ und das Cockpit zeigen dasselbe** („Wer braucht mich?“, Hilfe angefragt, Mal vorbeischauen, Noch kein Tagesziel, Läuft). „Heute“ aus der Kopfleiste nehmen; die Spalten-Ansicht als Ansicht im Cockpit behalten.
- [x] **Kopfleiste Lehrkraft:** nur Logo, Klassenwahl, Abmelden. Die Bereiche liegen auf dem Menürad der Startseite und im linken Rad der Unterseiten.

## C. Cockpit kürzer machen (3000 px lang)
Das Cockpit ist eine sehr lange Seite: Steuerleiste, 4 Zahlen, Wer braucht mich, Missionen, Trainingscenter, Karte, Boss-Fight, Wer ist dabei, Klassen-Spiel (6 Kacheln), Puls, Termine, letzte Stunden. Zwischen „Wer braucht mich?“ und der Karte ist eine große leere Fläche.
- [x] Wie bei den Schülerseiten in **Ansichten** teilen (gleiche Spielfeld-Technik, Rad rechts unten):
  - **Jetzt** (Standard): 4 Zahlen, Wer braucht mich?, Wer ist an welcher Mission?
  - **Route**: Karte + Boss-Fight + Trainingscenter-Stand
  - **Klassen-Spiel**: Klassenziel, Klassen-Mission, Glücks-Ziehung, Team des Tages, Side Quest, Crews
  - **Verlauf**: Puls heute, Termine, letzte Stunden
- [x] Die Steuerleiste (Beamer-Ansicht, Vollbild, Namen an, Pause, Ton, Mission/Klasse/Belohnung, Sieg geben) bleibt oben fest. „Sieg geben“ (orange) als einziger Farbknopf ist gut; „Namen an“ gelb ist ein Zustand, kein Hauptknopf: als Glas-Schalter mit gelbem Punkt.
- [x] „Wer braucht mich?“: Personen nur nach Dringlichkeit sortieren; „Mal vorbeischauen“-Kacheln kompakter (Name + ein Grund), damit 8 Personen ohne Scrollen sichtbar sind.

## D. Schüler-Detail: Lernstand fehlt
- [x] Auf der Detailseite fehlt das Wichtigste fürs Bilanzgespräch: **Zielnote und Stand je Stufe**. Oben unter dem Namen dieselben drei Balken wie bei den Schülern („Weg zur Note 1: Rookie 4/5 · Operator 2/5 · Street Legend 1/5“) und die Unterthemen-Liste mit sicher/teilweise/noch nicht und Levelcheck-Ergebnis.
- [x] Liste Schüler:innen: neben dem Namen Zielnote und ein kleiner Stand-Balken, damit man die Liste überfliegen kann. Filter „nur mit Hinweis“.

- [x] **Heutiger Plan oben auf der Detailseite** (das braucht man im Unterricht am meisten): Heutige Mission (Unterthema + Stufe) · Ich-kann-Satz · gewählte Strategie und Arbeitsweise · Plan B · Selbsteinschätzung (fünf Punkte) · Tagesabschluss ja/nein. Dazu ein **Gesprächsimpuls** passend zur Strategie (z. B. bei „Lösung erklären“: „Zeig mir, wie du die Steigung bestimmt hast. Woran erkennst du, ob es stimmt?“). Dieselbe Karte öffnet sich beim Antippen eines Namens im Cockpit.

## D2. Cockpit „Jetzt“: Entscheidungen statt Listen
- [x] Oben vier Zahlen: Hilfe · Beobachten · Arbeitet · Noch offen (statt Gestartet/Abschluss/Boss-Energie/Tage bis KA; die wandern in „Route“).
- [x] „Meine nächsten Gespräche“: Tabelle Name · Anlass · Vorschlag (z. B. „Hilfe angefragt → direkt hingehen“, „Selbsteinschätzung weicht ab → kurze Kontrollaufgabe“, „Strategie zweimal ohne Erfolg → andere anbieten“).
- [x] „Wo hakt es fachlich?“: Unterthemen der Einheit mit Anteil „sicher“ in der Klasse, darunter ein Satz wie „Kurzer Input zu Funktionsgleichung bestimmen könnte 9 Personen helfen.“ (Regel: ab 3 Personen unter „teilweise“.)

## E. Werkzeuge ordnen
17 gleich große Kacheln, „Ersteinrichtung“ steht ganz unten, „Levelplan importieren“ und „Levelplan bearbeiten“ getrennt.
- [x] In vier Gruppen mit Zwischenüberschrift:
  - **Einrichten**: Ersteinrichtung, Schüler:innen anlegen, Stundenplan, App-Module
  - **Inhalte**: Levelplan (Import und Bearbeiten auf einer Seite), Was-Ziele, Wie-Ziele, Materialschrank
  - **Unterricht**: Gemeinsamer Einstieg, Beamer, Autopilot, Gruppenmodus
  - **Auswertung**: Termine, Levelchecks, Wochenübersicht
- [x] „Weiteres Konto“ nicht als Werkzeug, sondern im Menü beim Abmelden.
- [x] Begriffe „Was-Ziele/Wie-Ziele“ für Lehrkräfte ok, aber kurze Erklärung im Untertitel („Was-Ziele = Ich-kann-Sätze je Unterthema“).

## F. Design
- [ ] **Beamer/Cockpit-Karte „Oststadt“** ist noch die alte Neon-Stadtkarte (blau, gelbe Route). Im Trainingscenter heißt der Stadtteil jetzt „Eastport“ und hat ein Luftbild im Glas-Look. Wie im Trainingscenter: Luftbild als Hintergrund, Missionen als Glas-Punkte mit Stufenring, Name „Eastport“. Beamer-Titel „Season Eastport“. (Größerer Schritt, eigener Auftrag möglich.)
  Der Name steht jetzt auf Eastport. Das Luftbild fehlt in diesem Repo; die alte Neon-Karte bleibt deshalb vorerst.
- [x] **Beamer-Ansicht für den Klassenraum:** Lehrkraft-Navigation ganz ausblenden; Schrift mindestens doppelt so groß; Missionsnamen nicht abschneiden (umbrechen); Boss-Bereich nur zeigen, wenn ein Boss aktiv ist; Bedienleiste nur bei Mausbewegung einblenden. Oben Klasse + Thema + „noch X Minuten Arbeitszeit“ (aus Stundenplan), drei große Zahlen (Gestartet · Zwischencheck · Abgeschlossen), Klassen-Mission mit Balken, Respekt-Sterne. Nur Zahlen, keine Namen, außer „Namen an“ ist bewusst eingeschaltet.
- [x] Insgesamt ruhiger als die Schülerseiten: gleiche Glas-Sprache, aber weniger Etiketten/Warnstreifen und keine Spiel-Effekte außerhalb von Beamer und Klassen-Spiel.
- [x] Boss-Fight-Titel mit pinkem Leuchten → weiße kursive Display-Schrift wie überall; Schwachstelle als Glas-Etikett mit Street-Legend-Linie statt rosa Fläche.
- [x] Logic-Coach-Figur unten rechts hat im Lehrkraft-Bereich keine Funktion → ausblenden.
- [x] Alle Lehrkraft-Seiten dieselbe Breite (`max-width: 1200px`), Cockpit volle Breite nur in der Beamer-Ansicht.

## G. Verknüpfung mit den Wie-Zielen
- [x] Im Lehrkraft-Bereich sind 13 eigene Lernstrategien (Wie-Ziele) für Mathe hinterlegt, z. B. „Ich mache eine Probe oder kontrolliere rückwärts“. Beim Tagesziel der Schüler werden sie nicht angeboten. Genau diese Wie-Ziele im Tagesziel-Schritt „Wie erreiche ich das?“ zeigen (siehe Lernlogik-Auftrag, Punkt 5), allgemeine Karten nur als Ergänzung.

## Navigation (Nachtrag)
- [x] Startseite `/teacher` als Menürad: Mitte Klasse, Kugeln Cockpit · Klasse · Schüler:innen · Werkzeuge · Beamer · Gemeinsamer Einstieg. Hover bzw. erster Tipp zeigt eine kurze Vorschau.
- [x] Unterseiten als Spielfeld: links Menürad mit 6 Punkten, rechts Ansichtsrad. Kopf nur Logo, Klasse, Abmelden.
- [x] Beamer ohne Räder. Werkzeuge eine Seite, vier Gruppen, ohne Räder.

## Zum Schluss
- [ ] Mit 10b und 9a durchklicken: Klasse oben wechseln → Cockpit, Klasse, Schüler:innen, Beamer zeigen dieselbe Klasse. Zahlen ohne Testkonten prüfen.
  Lokal fehlte die Datenbank, deshalb konnte der Durchlauf mit 10b und 9a hier nicht stattfinden. Nach dem nächsten Start bitte einmal durchklicken.
