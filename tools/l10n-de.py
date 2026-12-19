#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Writes l10n/de.{js,json} (informal "du"), l10n/de_DE.{js,json} (formal "Sie") and an empty
l10n/en_GB.{js,json} in the format
Nextcloud loads for apps. Swiss spelling: "ss", never the sharp s. Run after changing UI texts."""
import json
import os

ROOT = os.path.join(os.path.dirname(__file__), '..')
PLURAL = 'nplurals=2; plural=(n != 1);'

# English: (du, Sie); a plain string is the same for both.
T = {
    'AegisNC settings': 'AegisNC-Einstellungen',
    'AegisNC uses the newest Aegis backup or export (aegis-backup-….json, aegis-export-….json) in this folder. Let Aegis back up automatically into a folder that syncs to Nextcloud, and new backups show up here by themselves.': (
        'AegisNC verwendet das neueste Aegis-Backup oder den neuesten Export (aegis-backup-….json, aegis-export-….json) in diesem Ordner. Lass Aegis automatisch in einen Ordner sichern, der mit Nextcloud synchronisiert wird, dann erscheinen neue Backups hier von selbst.',
        'AegisNC verwendet das neueste Aegis-Backup oder den neuesten Export (aegis-backup-….json, aegis-export-….json) in diesem Ordner. Lassen Sie Aegis automatisch in einen Ordner sichern, der mit Nextcloud synchronisiert wird, dann erscheinen neue Backups hier von selbst.'),
    'All entries': 'Alle Einträge',
    'A new backup arrived that was encrypted differently. Unlock it with its password.': (
        'Ein neues Backup ist anders verschlüsselt. Entsperre es mit seinem Passwort.',
        'Ein neues Backup ist anders verschlüsselt. Entsperren Sie es mit seinem Passwort.'),
    'Backup of {date}': 'Backup vom {date}',
    'Choose folder': 'Ordner wählen',
    'Choose {name}': '{name} wählen',
    'Choose the folder your phone saves the Aegis backups to, or let AegisNC search your files for them.': (
        'Wähle den Ordner, in den dein Telefon die Aegis-Backups speichert, oder lass AegisNC deine Dateien danach durchsuchen.',
        'Wählen Sie den Ordner, in den Ihr Telefon die Aegis-Backups speichert, oder lassen Sie AegisNC Ihre Dateien danach durchsuchen.'),
    'Choose this folder': 'Diesen Ordner wählen',
    'Click to copy the code': 'Klicken, um den Code zu kopieren',
    'Click to show and copy the code': 'Klicken, um den Code anzuzeigen und zu kopieren',
    'Code for {name} copied': 'Code für {name} kopiert',
    'Could not copy the code': 'Der Code konnte nicht kopiert werden',
    'Could not load the vault': 'Der Tresor konnte nicht geladen werden',
    'Favourites': 'Favoriten',
    'Folder with the Aegis backups': 'Ordner mit den Aegis-Backups',
    'Found Aegis backups in {folder}': 'Aegis-Backups in {folder} gefunden',
    'Groups': 'Gruppen',
    'Hide codes until they are clicked': 'Codes erst nach einem Klick anzeigen',
    'HOTP counter; the code changes when it is used in the Aegis app': 'HOTP-Zähler; der Code ändert sich, wenn er in der Aegis-App verwendet wird',
    'If you set a separate backup password in Aegis, use that one.': (
        'Wenn du in Aegis ein eigenes Backup-Passwort gesetzt hast, verwende dieses.',
        'Wenn Sie in Aegis ein eigenes Backup-Passwort gesetzt haben, verwenden Sie dieses.'),
    'Invalid secret': 'Ungültiges Geheimnis',
    'Lock': 'Sperren',
    'Lock after this many idle minutes (0 = only manually)': 'Nach so vielen Minuten ohne Aktivität sperren (0 = nur von Hand)',
    'Locked after {n} idle minutes.': 'Nach {n} Minuten ohne Aktivität gesperrt.',
    'Newest file: {name} ({date})': 'Neueste Datei: {name} ({date})',
    'No Aegis vault found': 'Kein Aegis-Tresor gefunden',
    'No entries': 'Keine Einträge',
    'No folder chosen': 'Kein Ordner gewählt',
    'No matches': 'Keine Treffer',
    '{n} seconds left': 'Noch {n} Sekunden',
    'Search': 'Suchen',
    'Search my files': (
        'Meine Dateien durchsuchen',
        'Meine Dateien durchsuchen'),
    'Security': 'Sicherheit',
    'Settings': 'Einstellungen',
    'The folder does not exist any more.': 'Der Ordner existiert nicht mehr.',
    'The folder {folder} does not exist any more.': 'Der Ordner {folder} existiert nicht mehr.',
    'There is no Aegis backup (aegis-backup-….json) or export in {folder}.': 'In {folder} gibt es kein Aegis-Backup (aegis-backup-….json) und keinen Export.',
    'There is no Aegis backup in this folder.': 'In diesem Ordner gibt es kein Aegis-Backup.',
    'The vault is decrypted in your browser. Your password and your secrets are never sent to the server and never stored.': (
        'Der Tresor wird in deinem Browser entschlüsselt. Dein Passwort und deine Geheimnisse werden nie an den Server geschickt und nie gespeichert.',
        'Der Tresor wird in Ihrem Browser entschlüsselt. Ihr Passwort und Ihre Geheimnisse werden nie an den Server geschickt und nie gespeichert.'),
    'This export is not encrypted. Anyone with access to your files can read your secrets: use encrypted backups.': (
        'Dieser Export ist nicht verschlüsselt. Wer Zugriff auf deine Dateien hat, kann deine Geheimnisse lesen: Verwende verschlüsselte Backups.',
        'Dieser Export ist nicht verschlüsselt. Wer Zugriff auf Ihre Dateien hat, kann Ihre Geheimnisse lesen: Verwenden Sie verschlüsselte Backups.'),
    'Try again': 'Erneut versuchen',
    '{type} codes are not supported': '{type}-Codes werden nicht unterstützt',
    'Unlock': 'Entsperren',
    'Unlocking …': 'Entsperren …',
    'Unlock your Aegis vault': (
        'Aegis-Tresor entsperren',
        'Aegis-Tresor entsperren'),
    'Updated to the backup of {date}.': 'Auf das Backup vom {date} aktualisiert.',
    'Vault': 'Tresor',
    'The newest backup is not encrypted. Unlock it again if you trust it.': (
        'Das neueste Backup ist nicht verschlüsselt. Entsperre es erneut, wenn du ihm vertraust.',
        'Das neueste Backup ist nicht verschlüsselt. Entsperren Sie es erneut, wenn Sie ihm vertrauen.'),
    'Your browser decrypts only on secure pages: open Nextcloud via https://.': (
        'Dein Browser entschlüsselt nur auf sicheren Seiten: Öffne Nextcloud über https://.',
        'Ihr Browser entschlüsselt nur auf sicheren Seiten: Öffnen Sie Nextcloud über https://.'),
    'Vault password': 'Tresor-Passwort',
    'Wrong password': 'Falsches Passwort',
    'Browsers allow this only while AegisNC is the active window; otherwise the clipboard is cleared when you come back.': (
        'Browser erlauben das nur, solange AegisNC das aktive Fenster ist; sonst wird die Zwischenablage geleert, sobald du zurückkommst.',
        'Browser erlauben das nur, solange AegisNC das aktive Fenster ist; sonst wird die Zwischenablage geleert, sobald Sie zurückkommen.'),
    'Clear the clipboard 30 seconds after copying a code': 'Zwischenablage 30 Sekunden nach dem Kopieren eines Codes leeren',
    'Compact list': 'Kompakte Liste',
    'Sorted A–Z; sort like the Aegis app': 'Sortiert A–Z; wie in der Aegis-App sortieren',
    'Sorted like the Aegis app; sort A–Z': 'Sortiert wie in der Aegis-App; A–Z sortieren',
}

for lang, idx in (('de', 0), ('de_DE', 1)):
    tr = {k: (v if isinstance(v, str) else v[idx]) for k, v in T.items()}
    assert not any('ß' in s for s in tr.values()), 'use ss'
    with open(os.path.join(ROOT, 'l10n', lang + '.json'), 'w', encoding='utf-8') as f:
        json.dump({'translations': tr, 'pluralForm': PLURAL}, f, ensure_ascii=False, indent=4)
        f.write('\n')
    with open(os.path.join(ROOT, 'l10n', lang + '.js'), 'w', encoding='utf-8') as f:
        f.write('OC.L10N.register(\n    "aegisnc",\n    ')
        json.dump(tr, f, ensure_ascii=False, indent=4)
        f.write(',\n    "' + PLURAL + '"\n);\n')
# British English is Nextcloud's "en_GB"; without a file for it Nextcloud falls back to the
# browser's language, so English users with a German browser would see German.
for lang in ('en_GB',):
    with open(os.path.join(ROOT, 'l10n', lang + '.json'), 'w', encoding='utf-8') as f:
        json.dump({'translations': {}, 'pluralForm': PLURAL}, f, indent=4)
        f.write('\n')
    with open(os.path.join(ROOT, 'l10n', lang + '.js'), 'w', encoding='utf-8') as f:
        f.write('OC.L10N.register(\n    "aegisnc",\n    {},\n    "' + PLURAL + '"\n);\n')
print('written', len(T), 'strings')
