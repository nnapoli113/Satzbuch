# Satzbuch

Persönliches Trainingstagebuch für Krafttraining als Web-App für den iPhone-Homescreen.

- Läuft ohne Server und nach dem ersten Öffnen auch ohne Internet.
- Trainingsdaten liegen nur auf dem Gerät (IndexedDB) und nie in diesem Repository.
- Schlägt bei besetztem Gerät Alternativen samt Gewicht und Wiederholungen vor.
- Importiert den CSV-Export von Jefit, sichert und lädt Backups als JSON.

Nach Änderungen die Versionsnummer in `sw.js` (`satzbuch-3`) und `?v=` in `index.html` erhöhen, damit alle Dateien gemeinsam erneuert werden.

Übungsliste: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense). Schrift: Barlow Condensed (SIL Open Font License, siehe `barlow-LICENSE.txt`). Richtwerte beim Gerätetausch: Vergleichswerte von StrengthLevel, teils geschätzt.
