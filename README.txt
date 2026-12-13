MEIN FORTSCHRITT – iPhone PWA (erste Version)

WAS ENTHALTEN IST
- Dashboard mit Gewicht, Trinken, Sport und Schritten
- Gewichtseinträge, Zielgewicht und Zwischenziele
- Trink-Schnelleingabe: 150 ml, 250 ml, 500 ml
- Individuelles Trinkziel
- Sporteinheiten inklusive Laufdistanz, Zeit und optional Puls
- Manuelle Schrittzahl
- Wochenübersicht (aus den erfassten Daten berechnet)
- JSON-Export und -Import für Backups
- Lokale Speicherung über IndexedDB im Browser
- PWA-Grundgerüst für Offline-Nutzung nach dem ersten Laden

WICHTIGE GRENZEN
- Apple Health / HealthKit ist in dieser Web-App nicht direkt verfügbar.
- iOS-Web-Push benötigt einen Push-Dienst/Server. Deshalb gibt es hier nur eine
  Verwaltung von Erinnerungszeiten, aber keine zuverlässigen Mitteilungen,
  wenn die App geschlossen ist.
- Daten bleiben lokal im Safari-Web-App-Speicher. Wenn Safari-Daten oder die
  Web-App-Daten gelöscht werden, können Einträge verloren gehen. Exportiere
  regelmäßig ein JSON-Backup.
- Für Installation als PWA muss die App über HTTPS bereitgestellt werden.
  Das Quellpaket selbst kann lokal bearbeitet werden; HTTPS-Hosting kann z. B.
  über einen kostenlosen statischen Hostingdienst erfolgen. Der Hostingdienst
  liefert nur App-Dateien aus; persönliche Einträge werden nicht dorthin gesendet.

INSTALLATION AUF DEM IPHONE
1. Stelle die Dateien über einen HTTPS-Host bereit (z. B. GitHub Pages).
2. Öffne die veröffentlichte HTTPS-Adresse in Safari auf dem iPhone.
3. Tippe auf Teilen > Zum Home-Bildschirm.
4. Aktiviere "Als Web-App öffnen", falls iOS diese Option anzeigt.
5. Tippe auf Hinzufügen.

ENTWICKLUNG AUF WINDOWS
- Dateien in einem Ordner entpacken.
- Mit einem Code-Editor wie Visual Studio Code bearbeiten.
- Für lokale Vorschau einen lokalen Webserver verwenden.
- Für iPhone-Installation ist eine HTTPS-Adresse erforderlich.

DATENSCHUTZ-HINWEIS
Die App sendet keine persönlichen Einträge an einen Server. Der Browser speichert
die Daten lokal auf dem Gerät. Bitte regelmäßig über "Daten exportieren" sichern.


VERSION 3 – ERWEITERTE GAMIFICATION
- Level-XP und Belohnungspunkte sind getrennt. Shop-Einlösungen reduzieren nur das Shop-Guthaben, niemals Level-XP.
- Inaktivitätsabzüge wirken ausschließlich auf Level-XP. Schwierigkeit: leicht, mittel oder schwer.
- Ruhetage können manuell markiert werden und zählen als aktive Tage.
- Belohnungsreiter mit 30-Tage-Serie, Zwischenziel-Belohnungen und eigenem Punkteshop.
- Berichte: Woche, Monat und Gesamtzeitraum.
- Trink-Schnellbuttons: 330 ml, 500 ml und 1.500 ml.
- Daten bleiben lokal im Browser/auf dem Gerät. Regelmäßig JSON-Backup exportieren.
- Nach dem Hochladen auf GitHub Pages die Seite auf iPhone/Samsung neu laden. Falls alte Version angezeigt wird, App vollständig schließen und erneut öffnen; Service-Worker-Cache wurde auf v3 aktualisiert.
