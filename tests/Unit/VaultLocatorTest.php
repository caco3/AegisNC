<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\AegisNC\Tests\Unit;

use OCA\AegisNC\Service\UserSettings;
use OCA\AegisNC\Service\VaultLocator;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class VaultLocatorTest extends TestCase {
	public static function names(): array {
		return [
			['aegis-backup-20260801-112714.json', true],
			['aegis-export-20260801-112714.json', true],
			['aegis-export-plain-20260801-112714.json', true],
			['AEGIS-BACKUP-20260801-112714.JSON', true],
			['aegis-backup-20260801-112714.json.part', false],
			['aegis.json', false],
			['notes-aegis-backup-1.json', false],
			['aegis-backup-20260801-112714.txt', false],
		];
	}

	#[DataProvider('names')]
	public function testIsVaultName(string $name, bool $expected): void {
		$this->assertSame($expected, VaultLocator::isVaultName($name));
	}

	public function testPicksTheNewestByTheTimeStampInTheName(): void {
		$picked = VaultLocator::pickNewest([
			// Copied later (newer mtime) but older backup.
			['name' => 'aegis-backup-20250101-090000.json', 'mtime' => 1_900_000_000, 'node' => 'old'],
			['name' => 'aegis-backup-20261218-120000.json', 'mtime' => 1_700_000_000, 'node' => 'new'],
			['name' => 'aegis-export-20261001-080000.json', 'mtime' => 1_800_000_000, 'node' => 'export'],
			['name' => 'readme.txt', 'mtime' => 2_000_000_000, 'node' => 'other'],
		]);
		$this->assertSame('new', $picked);
	}

	public function testFallsBackToTheModificationTime(): void {
		$picked = VaultLocator::pickNewest([
			['name' => 'aegis-backup-a.json', 'mtime' => 100, 'node' => 'a'],
			['name' => 'aegis-backup-b.json', 'mtime' => 200, 'node' => 'b'],
		]);
		$this->assertSame('b', $picked);
		$this->assertNull(VaultLocator::pickNewest([['name' => 'x.json', 'mtime' => 1, 'node' => 'x']]));
		$this->assertNull(VaultLocator::pickNewest([]));
	}

	public function testIgnoresTimeStampsInTheFuture(): void {
		$now = 1_797_638_400; // 2026-12-19
		$picked = VaultLocator::pickNewest([
			['name' => 'aegis-backup-99991231-235959.json', 'mtime' => $now - 7200, 'node' => 'planted'],
			['name' => 'aegis-backup-20261218-120000.json', 'mtime' => $now - 3600, 'node' => 'real'],
		], $now);
		$this->assertSame('real', $picked);
		// A modification time far in the future does not win either.
		$this->assertSame('real', VaultLocator::pickNewest([
			['name' => 'aegis-backup-x.json', 'mtime' => $now + 999_999_999, 'node' => 'planted'],
			['name' => 'aegis-backup-20261218-120000.json', 'mtime' => $now, 'node' => 'real'],
		], $now));
	}

	public function testRecognisesVaultContent(): void {
		$this->assertTrue(VaultLocator::looksLikeVault('{"version":1,"header":{},"db":"abc"}'));
		$this->assertTrue(VaultLocator::looksLikeVault('{"version":1,"header":{"slots":null,"params":null},"db":{"entries":[]}}'));
		$this->assertFalse(VaultLocator::looksLikeVault('[1,2]'));
		$this->assertFalse(VaultLocator::looksLikeVault('{"db":"x"}'));
		$this->assertFalse(VaultLocator::looksLikeVault('not json'));
	}

	public function testNormalisesPaths(): void {
		$this->assertSame('/', VaultLocator::normalisePath(''));
		$this->assertSame('/', VaultLocator::normalisePath('/'));
		$this->assertSame('/Vaults/Aegis', VaultLocator::normalisePath('Vaults//Aegis/'));
		$this->assertSame('/Vaults/Aegis', VaultLocator::normalisePath('/./Vaults/Aegis'));
	}

	public function testRejectsParentFolders(): void {
		$this->expectException(\InvalidArgumentException::class);
		VaultLocator::normalisePath('/Vaults/../../etc');
	}

	public function testValidatesTheSettings(): void {
		$this->assertSame(0, UserSettings::clampAutolock(-5));
		$this->assertSame(5, UserSettings::clampAutolock(5));
		$this->assertSame(UserSettings::MAX_AUTOLOCK, UserSettings::clampAutolock(100000));
		$this->assertSame('name', UserSettings::normaliseSort('name'));
		$this->assertSame('aegis', UserSettings::normaliseSort('aegis'));
		$this->assertSame('aegis', UserSettings::normaliseSort('random'));
	}
}
