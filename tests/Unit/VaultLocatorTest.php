<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\AegisNC\Tests\Unit;

use OCA\AegisNC\Service\UserSettings;
use OCA\AegisNC\Service\VaultLocator;
use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;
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

	/** A locator whose user has the folder /Vaults with these files (name => mtime). */
	private function locatorWith(array $files): VaultLocator {
		$nodes = [];
		foreach ($files as $name => $mtime) {
			$file = $this->createMock(File::class);
			$file->method('getName')->willReturn($name);
			$file->method('getMTime')->willReturn($mtime);
			$nodes[$name] = $file;
		}
		$folder = $this->createMock(Folder::class);
		$folder->method('getDirectoryListing')->willReturn(array_values($nodes));
		$folder->method('get')->willReturnCallback(static fn (string $name) => $nodes[$name] ?? throw new NotFoundException($name));
		$userFolder = $this->createMock(Folder::class);
		$userFolder->method('get')->willReturnCallback(static fn (string $path) => $path === '/Vaults' ? $folder : throw new NotFoundException($path));
		$root = $this->createMock(IRootFolder::class);
		$root->method('getUserFolder')->willReturn($userFolder);
		return new VaultLocator($root);
	}

	private const FILES = [
		'aegis-backup-20260101-080000.json' => 1767254400,
		'aegis-backup-20260301-080000.json' => 1772352000,
		'my-vault.json' => 1780000000,
	];

	public function testFollowsNewerBackupsNextToTheChosenFile(): void {
		$file = $this->locatorWith(self::FILES)->chosen('alice', '/Vaults', 'aegis-backup-20260101-080000.json', true);
		$this->assertSame('aegis-backup-20260301-080000.json', $file?->getName());
	}

	public function testKeepsExactlyTheChosenFileWithoutFollowing(): void {
		$file = $this->locatorWith(self::FILES)->chosen('alice', '/Vaults', 'aegis-backup-20260101-080000.json', false);
		$this->assertSame('aegis-backup-20260101-080000.json', $file?->getName());
	}

	public function testAFileWithAnotherNameIsNeverReplaced(): void {
		$file = $this->locatorWith(self::FILES)->chosen('alice', '/Vaults', 'my-vault.json', true);
		$this->assertSame('my-vault.json', $file?->getName());
	}

	public function testMissingFilesAndFolders(): void {
		$locator = $this->locatorWith(self::FILES);
		$this->assertNull($locator->chosen('alice', '/Vaults', 'gone.json', false));
		$this->assertNull($locator->chosen('alice', '/Elsewhere', 'aegis-backup-20260101-080000.json', true));
		// Chosen backup deleted by Aegis' rotation: a newer one in the folder still counts.
		$this->assertSame('aegis-backup-20260301-080000.json', $locator->chosen('alice', '/Vaults', 'aegis-backup-20250101-080000.json', true)?->getName());
	}

	public function testSettingsOfOlderVersionsUseTheNewestInTheFolder(): void {
		$this->assertSame('aegis-backup-20260301-080000.json', $this->locatorWith(self::FILES)->chosen('alice', '/Vaults', '', true)?->getName());
	}
}
