# Kohli Lesetagebuch 📖

Eine kleine Webseite für GitHub Pages: Jeden Tag gibt es eine spannende Geschichte (ca. 2 A4-Seiten, rund 1.000 Wörter). Am Ende wartet ein Quiz mit 5 Fragen. Wer genug Fragen richtig beantwortet, bekommt einen Stern im Kalender.

## Funktionen

- **Kalender**: Monatsansicht mit ⭐ für geschaffte Tage, 📖 für offene Geschichten und 🔒 für Geschichten, die noch nicht dran sind
- **Geschichte**: gut lesbare Schrift, Schriftgröße mit A−/A+ einstellbar, Hell- und Dunkelmodus
- **Quiz**: wird erst nach einer Mindest-Lesezeit freigeschaltet (Standard: 4 Minuten). Falsche Antworten werden markiert, ohne die richtige Lösung zu verraten.
- **Fortschritt**: Serie (🔥 Tage in Folge) und Anzahl geschaffter Geschichten

## Auf GitHub Pages veröffentlichen

Die Veröffentlichung läuft automatisch über den Workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml):

1. Einmalig auf GitHub: **Settings → Pages → Build and deployment → Source: *GitHub Actions***
2. Bei jedem Push auf `main` prüft der Workflow die Geschichten-Dateien (fehlende Dateien, falsches Datum, ungültige Antwort-Nummer) und veröffentlicht die Seite. Ist etwas falsch, bricht er ab und die alte Version bleibt online.
3. Manuell starten: **Actions → Seite veröffentlichen → Run workflow**
4. Die Seite ist unter [https://mckoh.github.io/jakobs-reading-diary/[(https://mckoh.github.io/jakobs-reading-diary/) erreichbar.

## Eine neue Geschichte hinzufügen

1. Datei `stories/JJJJ-MM-TT.json` anlegen (z. B. `stories/2026-11-27.json`):

   ```json
   {
     "date": "2026-11-27",
     "title": "Titel der Geschichte",
     "genre": "Abenteuer",
     "paragraphs": [
       "Erster Absatz …",
       "Zweiter Absatz …"
     ],
     "quiz": [
       {
         "question": "Frage?",
         "options": ["Antwort A", "Antwort B", "Antwort C", "Antwort D"],
         "answer": 1
       }
     ]
   }
   ```

   `answer` ist die Position der richtigen Antwort, **beginnend bei 0** (0 = erste Antwort, 1 = zweite …). Die Seite zeigt die Antworten gemischt an, die Reihenfolge in der Datei ist also egal.

   Bei einer mehrteiligen Geschichte kann man `"continued": true` ergänzen. Dann steht am Ende „Fortsetzung folgt morgen …“ statt „– Ende –“.

2. Die Geschichte in `stories/index.json` eintragen:

   ```json
   { "date": "2026-11-27", "title": "Titel der Geschichte", "genre": "Abenteuer" }
   ```

3. Committen und pushen. Fertig.

Man kann ruhig viele Geschichten im Voraus anlegen: Zukünftige Tage bleiben gesperrt, bis das Datum erreicht ist.

### Vorlage für neue Geschichten mit Claude

> Schreibe eine spannende Geschichte für einen 12-jährigen Jungen auf Deutsch, ca. 1.000 Wörter. Genre: …  Danach 5 Quizfragen mit je 4 Antwortmöglichkeiten, die zeigen, dass die Geschichte wirklich gelesen wurde (Fragen zu Details aus verschiedenen Teilen der Geschichte, die richtige Antwort an wechselnden Positionen). Gib das Ergebnis als JSON im Format von `stories/2026-11-24.json` aus, Datum: JJJJ-MM-TT.

## Einstellungen

Oben in `app.js` im Block `CONFIG`:

| Einstellung | Standard | Bedeutung |
|---|---|---|
| `passRatio` | `0.8` | Anteil richtiger Antworten zum Bestehen (0.8 = 4 von 5) |
| `minReadSeconds` | `240` | Sekunden, bevor das Quiz geöffnet werden kann (0 = sofort) |
| `allowPastDays` | `true` | Verpasste Geschichten dürfen nachgeholt werden |

## Gut zu wissen

- Der Fortschritt wird im **Browser des Geräts** gespeichert (localStorage). Auf einem anderen Gerät oder nach dem Löschen der Browserdaten beginnt der Kalender wieder leer.
- Weil die Seite statisch ist, stehen die Lösungen in den JSON-Dateien. Wer gezielt im Quelltext sucht, findet sie also. Für den Alltag reicht das völlig.

## Lokal ausprobieren

Die Seite lädt die Geschichten per `fetch`, daher braucht man einen kleinen Webserver (direktes Öffnen der `index.html` funktioniert nicht):

```powershell
python -m http.server 8000
```

Dann <http://localhost:8000> öffnen.
