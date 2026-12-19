<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\AegisNC\Service;

use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;

/**
 * Finds the newest Aegis vault file (automatic backup or manual export) in a user's folder.
 * The file is never decrypted here: that happens in the browser.
 */
class VaultLocator {
	/** Aegis names its files aegis-backup-YYYYMMDD-HHMMSS.json and aegis-export[-plain]-YYYYMMDD-HHMMSS.json. */
	private const NAME_PATTERN = '/^aegis-(backup|export)-.*\.json$/i';
	private const STAMP_PATTERN = '/(\d{8})-(\d{6})/';
	public const MAX_SIZE = 20 * 1024 * 1024;

	public function __construct(
		private IRootFolder $rootFolder,
	) {
	}

	public static function isVaultName(string $name): bool {
		return preg_match(self::NAME_PATTERN, $name) === 1;
	}

	/**
	 * Sort key of a vault file: the time stamp Aegis wrote into the name (the phone's clock,
	 * kept when files are copied around), else the modification time.
	 */
	public static function sortKey(string $name, int $mtime): string {
		if (preg_match(self::STAMP_PATTERN, $name, $m) === 1) {
			return $m[1] . $m[2];
		}
		return gmdate('YmdHis', $mtime);
	}

	/**
	 * @template T
	 * @param list<array{name: string, mtime: int, node: T}> $candidates
	 * @return T|null the node of the newest candidate
	 */
	public static function pickNewest(array $candidates): mixed {
		$best = null;
		foreach ($candidates as $c) {
			if (!self::isVaultName($c['name'])) {
				continue;
			}
			$key = [self::sortKey($c['name'], $c['mtime']), $c['mtime'], $c['name']];
			if ($best === null || $key > $best[0]) {
				$best = [$key, $c['node']];
			}
		}
		return $best[1] ?? null;
	}

	/** Normalises a user-relative folder path ('', 'a/b', '/a/b/') to '/a/b' ('/' for the root). */
	public static function normalisePath(string $path): string {
		$parts = array_filter(explode('/', str_replace('\\', '/', $path)), static fn ($p) => $p !== '' && $p !== '.');
		if (in_array('..', $parts, true)) {
			throw new \InvalidArgumentException('Invalid folder');
		}
		return '/' . implode('/', $parts);
	}

	public function userFolder(string $userId): Folder {
		return $this->rootFolder->getUserFolder($userId);
	}

	/** The folder at a user-relative path, or null if it is missing or not a folder. */
	public function folder(string $userId, string $path): ?Folder {
		try {
			$node = $this->userFolder($userId)->get(self::normalisePath($path));
		} catch (NotFoundException|\InvalidArgumentException) {
			return null;
		}
		return $node instanceof Folder ? $node : null;
	}

	/** The newest vault file directly in the folder (not in sub-folders). */
	public function newest(string $userId, string $path): ?File {
		$folder = $this->folder($userId, $path);
		if ($folder === null) {
			return null;
		}
		$candidates = [];
		foreach ($folder->getDirectoryListing() as $node) {
			if ($node instanceof File) {
				$candidates[] = ['name' => $node->getName(), 'mtime' => $node->getMTime(), 'node' => $node];
			}
		}
		return self::pickNewest($candidates);
	}

	/** Searches all of the user's files for vault files and returns the folder of the newest, or null. */
	public function detectFolder(string $userId): ?string {
		$userFolder = $this->userFolder($userId);
		$candidates = [];
		foreach ($userFolder->search('aegis-') as $node) {
			if ($node instanceof File) {
				$candidates[] = ['name' => $node->getName(), 'mtime' => $node->getMTime(), 'node' => $node];
			}
		}
		$file = self::pickNewest($candidates);
		if ($file === null) {
			return null;
		}
		return self::normalisePath($userFolder->getRelativePath($file->getParent()->getPath()) ?? '/');
	}

	/** User-relative path of a node. */
	public function relativePath(string $userId, File $file): string {
		return self::normalisePath($this->userFolder($userId)->getRelativePath($file->getPath()) ?? $file->getName());
	}
}
