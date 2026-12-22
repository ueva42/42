# Cursor-Auftrag: Ein Design für Homepage, Trainingscenter und App (weniger KI-Look)

Stand: 22.12.2026. Gemessen mit Browser-Werkzeugen auf streetsoflogic.de, streetsoflogic.de/trainingscenter/ und der App (Testschülerin).

Bitte NUR Aussehen ändern, keine Logik. Startseite mit großem Rad bleibt vom Aufbau her so. Räder auf den Unterseiten bleiben.

---

## Teil A: Was heute unterschiedlich ist

| | Homepage | Trainingscenter | App |
|---|---|---|---|
| Überschrift | Barlow Condensed 800 kursiv, normale Schreibweise | Barlow Condensed 700 kursiv, normale Schreibweise | Barlow Condensed 700 kursiv, ALLES GROSS |
| Hauptknopf | Barlow Condensed 18px kursiv, gelb, Radius 10 | Barlow Condensed kursiv, gelb | mal Inter 16px normal GROSS ("JETZT DRAN"), mal Barlow kursiv unterstrichen ("TRAINING STARTEN"), mal gelber Balken über die ganze Breite (Hausaufgaben) |
| Kicker (gelbes Etikett) | Inter 12px/700, Abstand 1,68px | Inter 12px/700, Abstand 1,44px | Inter 12px/700, Abstand 1,44px, aber auf fast jeder Karte |
| Glasfläche | rgba(14,17,30,.42), Radius 16 | rgba(22,26,44,.46–.5), Radius 18 | rgba(22,26,44,.46), Radius 18 (Lernstand). Hausaufgaben und Mein Tag haben eigene, dunklere Flächen |
| Fließtext | Inter 18,5px | Inter 17px, fast weiß | Inter 16px, grau (185,193,211) |
| Kleinster Text | 12px | 11px (nur Status) | 9px (Logout, Level), auf Mein Tag 14 von 37 Texten nur 11px |
| Schriftgrößen auf einer Seite | ca. 5 | ca. 5 | Mein Tag: 12 verschiedene |

Warum die App nach KI aussieht:
1. Fast alles in GROSSBUCHSTABEN (Mein Tag: 14 von 37 Texten).
2. Jede Karte hat ein gelbes Etikett, oft dazu Warnstreifen. Gelb ist dadurch keine Aktionsfarbe mehr.
3. Riesige Zahlen als Deko ("1 / 5 Missionen", "0 von 15 Stufen sicher").
4. Gleiche runde Icon-Kreise auf jeder Kachel.
5. Zu viele Schriftgrößen und zu kleiner Text.
6. Knöpfe sehen auf jeder Seite anders aus.
7. Doppelte Bedienelemente ("Zielnote setzen" steht als Text UND als Knopf nebeneinander).

---

## Teil B: Ein gemeinsamer Satz Design-Werte (für alle drei)

Lege in der App EINE Datei `design-tokens.css` an und nutze nur noch diese Werte. Dieselben Werte bekommt später auch die Homepage.

```css
:root{
  /* Schrift */
  --font-display: "Barlow Condensed", system-ui, sans-serif; /* 700 italic */
  --font-text: "Inter", system-ui, sans-serif;
  --font-math: "IBM Plex Sans", system-ui, sans-serif;

  /* Größen: nur diese 6 */
  --fs-xs: 12px;   /* Kicker, Status, Zeitangaben */
  --fs-sm: 14px;   /* Nebentext, Chips */
  --fs-md: 17px;   /* Fließtext */
  --fs-lg: 22px;   /* Kartentitel */
  --fs-xl: 34px;   /* Seitentitel Handy */
  --fs-2xl: 46px;  /* Seitentitel ab Tablet */

  /* Farben */
  --text: rgb(242,244,250);
  --text-muted: rgba(242,244,250,.72);
  --yellow: #f2c400;           /* NUR Hauptaktion und ein Kicker pro Ansicht */
  --rookie: #f2b705; --operator: #f07a1a; --legend: #e0368a; /* nur Linien, Ringe, Balken */
  --ok: rgb(127,227,169);

  /* Glas */
  --glass-bg: rgba(22,26,44,.48);
  --glass-border: 1px solid rgba(255,255,255,.16);
  --glass-blur: blur(22px) saturate(1.6);
  --radius-card: 18px;
  --radius-btn: 10px;
  --radius-chip: 999px;
  --gap: 16px;
}
```

Regeln:
- Kein `font-size` mehr direkt im Code, nur die 6 Größen. Nichts unter 12px.
- Fließtext immer `--fs-md` und `--text` (nicht grau). Grau (`--text-muted`) nur für Nebentext.
- Alle Glasflächen (Karten, Leisten, Dialoge) nutzen dieselben drei Glas-Werte. Keine eigenen Navy- oder Schwarzflächen.

---

## Teil C: Schrift-Regeln

1. **Überschriften in normaler Schreibweise**, nicht in Großbuchstaben: "Satz des Pythagoras", "Was übst du heute?", "Dein Tagesziel". `text-transform: uppercase` überall entfernen außer bei Kicker und Hauptknopf.
2. Display-Schrift (Barlow Condensed 700 kursiv) nur für: Seitentitel, Kartentitel, Hauptknopf, große Zahl in Fortschrittsringen. Alles andere Inter.
3. Fachnamen in Karten (PHYSIK, MATHE) normal schreiben: "Physik", "Mathe".
4. Keine unterstrichenen Knopftexte.
5. Ich-kann-Sätze und Tagesziele in Inter 17px, nicht kursiv-fett (lesbarer).

---

## Teil D: Knöpfe (nur drei Sorten)

| Sorte | Aussehen | Wofür |
|---|---|---|
| Hauptknopf | gelb, dunkle Schrift, Barlow Condensed 18px 700 kursiv GROSS, Radius 10, Höhe 48px, Breite nach Inhalt | genau EINER pro Ansicht: "Training starten", "Los geht's", "Jetzt dran" |
| Glasknopf | `--glass-bg`, heller Rand, Inter 15px 600, Radius 10 | alles andere: "Tagesabschluss", "Später", "Route ansehen" |
| Textlink | Inter 15px, Pfeil →, kein Rahmen | "Pensum ansehen →" |

- Kein gelber Balken über die ganze Breite (Hausaufgaben "Hausaufgabe setzen" → normaler Hauptknopf links).
- Chips (Mathe, Satz des Pythagoras) alle gleich: Glas, Radius 999, Inter 14px 600. Ausgegraute Chips nur, wenn wirklich gesperrt, dann mit Schloss.
- "Zielnote setzen" nur einmal als Chip, den grauen Text daneben löschen.

---

## Teil E: Weniger Deko

1. **Gelbes Kicker-Etikett: höchstens eins pro Ansicht** (oben im Kopf, z. B. "Mein Lernstand · Mathe"). Auf den Karten darunter steht der Name als normaler Kartentitel (Inter 14px 600, `--text-muted`) ohne gelben Kasten.
2. **Warnstreifen nur auf der einen Karte, die jetzt dran ist** ("Jetzt dran"). Sonst nirgends.
3. Große Deko-Zahlen kleiner: "1 / 5 Missionen" als normaler Kartentitel plus schmaler Balken in Stufenfarbe. Keine 60px-Zahlen.
4. Icon-Kreise auf Kacheln weglassen, wenn schon ein Foto dahinter ist. Wo Icons bleiben: eine Linien-Icon-Familie (Lucide), 20px, ohne Kreis.
5. Keine Glow-Schatten, keine farbigen Leuchtränder. Nur der feine helle Glasrand.
6. Fotos in Karten: nur in der Kopfkarte der Seite. Kacheln darunter ohne Foto (sonst wirkt es überladen).

---

## Teil F: Konkrete Stellen

1. **Lernstand-Übersicht:** Titel "Satz des Pythagoras" normal geschrieben. 4 Karten: nur "Jetzt dran" mit Streifen. Kicker auf Route/Pensum/Logbuch weg.
2. **Mein Tag:**
   - Physik-Karte wird so hoch gezogen wie die Mathe-Karte plus Arbeitskarte (leerer Riesenkasten). Karten in einer Spalte untereinander oder `align-items: start`.
   - Noch kein Spielfeld (keine Räder unten). Siehe Cursor-Prompt-Eastport-Karte-und-Spielfeld-Reste.md, Prompt 2.
   - "Training starten" ohne Unterstrich, normaler Hauptknopf.
3. **Tagesziel, Schritt "Wie sicher bist du?"** ist gut. Aber in der Zusammenfassung sind die Zahlen 1 bis 5 dünne, hohe Pillen über die ganze Breite. Bitte als kleine Reihe runder Punkte (32px) oder ganz weglassen, weil schon gewählt.
4. **Hausaufgaben:** eigene dunkle Flächen, kein Spielfeld, gelber Vollbalken. Auf Glas-Werte und Spielfeld umstellen.
5. **Kopfleiste:** "Logout" und Level-Text sind 9px. Auf 12px.
6. **Hub:** Erinnerungs-Banner ("An Lern-Checks erinnern lassen?") schiebt beim Laden alles nach unten. Als kleine Glaskarte unten links einblenden, nicht oben.

---

## Teil G: Zwei Fehler aus dem Nachtest (Logik, bitte mit erledigen)

1. **Startseite zählt das Tagesziel nicht:** Nach dem Setzen des Tagesziels steht auf dem Hub weiter "0 von 2 Schritten erledigt" und darüber "3 Schritte fehlen noch für heute". Beide Zahlen aus derselben Quelle holen, und ein gesetztes Tagesziel zählt als erledigter Schritt.
2. **Plan B "–":** Wer im Tagesziel keinen Plan B wählt, sieht auf der Arbeitskarte "Plan B: –". Entweder die Zeile ausblenden oder einen Standard anzeigen: "Plan B: Ich frage meine Lernpartnerin oder meinen Lernpartner." Besser noch: Plan B im Schritt "Wie sicher bist du?" als Pflicht mit 3 kurzen Auswahlknöpfen (Beispiel ansehen, Lernpartner fragen, Hilfekarte öffnen).

---

## Teil H: Prüfen

- Screenshots von Hub, Lernstand, Mein Tag, Tagesziel (alle Schritte), Hausaufgaben vorher/nachher.
- Pro Seite zählen: höchstens 1 gelber Hauptknopf, höchstens 1 gelbes Etikett, höchstens 6 Schriftgrößen, nichts unter 12px.
- iPad quer und hoch, Handy.
