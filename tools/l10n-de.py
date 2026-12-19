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
    'All entries': 'Alle Einträge',
    'A new backup arrived that was encrypted differently. Unlock it with its password.': (
        'Ein neues Backup ist anders verschlüsselt. Entsperre es mit seinem Passwort.',
        'Ein neues Backup ist anders verschlüsselt. Entsperren Sie es mit seinem Passwort.'),
    'Backup of {date}': 'Backup vom {date}',
    'Choose {name}': '{name} wählen',
    'Click to copy the code': 'Klicken, um den Code zu kopieren',
    'Click to show and copy the code': 'Klicken, um den Code anzuzeigen und zu kopieren',
    'Code for {name} copied': 'Code für {name} kopiert',
    'Could not copy the code': 'Der Code konnte nicht kopiert werden',
    'Could not load the vault': 'Der Tresor konnte nicht geladen werden',
    'Favourites': 'Favoriten',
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
    'No Aegis vault found': 'Kein Aegis-Tresor gefunden',
    'No entries': 'Keine Einträge',
    'No matches': 'Keine Treffer',
    '{n} seconds left': 'Noch {n} Sekunden',
    'Changes every {n} seconds': 'Wechselt alle {n} Sekunden',
    'Codes change every {n} seconds': 'Die Codes wechseln alle {n} Sekunden',
    'Search': 'Suchen',
    'Security': 'Sicherheit',
    'Settings': 'Einstellungen',
    'The vault is decrypted in your browser. Your password and your secrets are never sent to the server and never stored.': (
        'Der Tresor wird in deinem Browser entschlüsselt. Dein Passwort und deine Geheimnisse werden nie an den Server geschickt und nie gespeichert.',
        'Der Tresor wird in Ihrem Browser entschlüsselt. Ihr Passwort und Ihre Geheimnisse werden nie an den Server geschickt und nie gespeichert.'),
    'This export is not encrypted. Anyone with access to your files can read your secrets: use encrypted backups.': (
        'Dieser Export ist nicht verschlüsselt. Wer Zugriff auf deine Dateien hat, kann deine Geheimnisse lesen: Verwende verschlüsselte Backups.',
        'Dieser Export ist nicht verschlüsselt. Wer Zugriff auf Ihre Dateien hat, kann Ihre Geheimnisse lesen: Verwenden Sie verschlüsselte Backups.'),
    'Try again': 'Erneut versuchen',
    '{type} codes are not supported': '{type}-Codes werden nicht unterstützt',
    'Unlock': 'Entsperren',
    'Unlocking …': 'Entsperren …',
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
    'Aegis saves every backup under a new name. With this on, the newest backup next to the chosen file is used; with it off, always exactly the chosen file.': (
        'Aegis speichert jedes Backup unter einem neuen Namen. Ist dies eingeschaltet, wird das neueste Backup neben der gewählten Datei verwendet; sonst immer genau die gewählte Datei.',
        'Aegis speichert jedes Backup unter einem neuen Namen. Ist dies eingeschaltet, wird das neueste Backup neben der gewählten Datei verwendet; sonst immer genau die gewählte Datei.'),
    'Choose vault file': 'Tresor-Datei wählen',
    'Choose your Aegis vault file: a backup (aegis-backup-….json) or export that your phone saves into Nextcloud.': (
        'Wähle deine Aegis-Tresor-Datei: ein Backup (aegis-backup-….json) oder einen Export, den dein Telefon in Nextcloud speichert.',
        'Wählen Sie Ihre Aegis-Tresor-Datei: ein Backup (aegis-backup-….json) oder einen Export, den Ihr Telefon in Nextcloud speichert.'),
    'Let Aegis back up automatically into a folder that syncs to Nextcloud, and choose one of its backup files here. Newer backups in that folder are then used automatically, unless you turn that off below.': (
        'Lass Aegis automatisch in einen Ordner sichern, der mit Nextcloud synchronisiert wird, und wähle hier eine der Backup-Dateien. Neuere Backups in diesem Ordner werden dann automatisch verwendet, ausser du schaltest das unten aus.',
        'Lassen Sie Aegis automatisch in einen Ordner sichern, der mit Nextcloud synchronisiert wird, und wählen Sie hier eine der Backup-Dateien. Neuere Backups in diesem Ordner werden dann automatisch verwendet, ausser Sie schalten das unten aus.'),
    'Newer backup in use: {name} ({date})': 'Neueres Backup in Verwendung: {name} ({date})',
    'No vault file chosen': 'Keine Tresor-Datei gewählt',
    'The file is not there any more.': 'Die Datei ist nicht mehr vorhanden.',
    'The vault file {path} is not there any more. Choose it again.': (
        'Die Tresor-Datei {path} ist nicht mehr vorhanden. Wähle sie erneut.',
        'Die Tresor-Datei {path} ist nicht mehr vorhanden. Wählen Sie sie erneut.'),
    'Use newer Aegis backups in the same folder': 'Neuere Aegis-Backups im selben Ordner verwenden',
    'Your Aegis vault file': ('Deine Aegis-Tresor-Datei', 'Ihre Aegis-Tresor-Datei'),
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
