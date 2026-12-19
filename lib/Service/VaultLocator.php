<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\AegisNC\Service;

use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;

/**
 * Finds the vault file the user chose (or a newer Aegis backup next to it).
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

	/** A JSON object with "version" and "db": checked without keeping a decoded copy around. */
	public static function looksLikeVault(string $content): bool {
		$data = json_decode($content, false, 64);
		return $data instanceof \stdClass && isset($data->version, $data->db);
	}

	public static function isVaultName(string $name): bool {
		return preg_match(self::NAME_PATTERN, $name) === 1;
	}

	/**
	 * Sort key of a vault file: the time stamp Aegis wrote into the name (the phone's clock,
	 * kept when files are copied around), else the modification time. Times more than a day in
	 * the future are not believed (they sort as oldest), so such a file cannot stay "newest" for ever.
	 */
	public static function sortKey(string $name, int $mtime, ?int $now = null): string {
		$limit = gmdate('YmdHis', ($now ?? time()) + 86400);
		$key = preg_match(self::STAMP_PATTERN, $name, $m) === 1 ? $m[1] . $m[2] : gmdate('YmdHis', $mtime);
		return $key <= $limit ? $key : '00000000000000';
	}

	/**
	 * @template T
	 * @param list<array{name: string, mtime: int, node: T}> $candidates
	 * @return T|null the node of the newest candidate
	 */
	public static function pickNewest(array $candidates, ?int $now = null): mixed {
		$best = null;
		foreach ($candidates as $c) {
			if (!self::isVaultName($c['name'])) {
				continue;
			}
			$key = [self::sortKey($c['name'], $c['mtime'], $now), min($c['mtime'], ($now ?? time()) + 86400), $c['name']];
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

	/** The file at a user-relative path, or null if it is missing or not a file. */
	public function file(string $userId, string $path): ?File {
		try {
			$node = $this->userFolder($userId)->get(self::normalisePath($path));
		} catch (NotFoundException|\InvalidArgumentException) {
			return null;
		}
		return $node instanceof File ? $node : null;
	}

	/**
	 * The vault file the user chose. Aegis writes every automatic backup under a new name, so with
	 * $follow a newer Aegis backup or export in the same folder replaces the chosen one; that only
	 * applies to files with Aegis' names. Without $follow, or for other names, it is exactly the chosen file.
	 * $name '' (settings of version 0.1.x, which stored only a folder) means the newest in the folder.
	 */
	public function chosen(string $userId, string $folderPath, string $name, bool $follow): ?File {
		$folder = $this->folder($userId, $folderPath);
		if ($folder === null) {
			return null;
		}
		if ($name !== '' && (!$follow || !self::isVaultName($name))) {
			try {
				$node = $folder->get($name);
			} catch (NotFoundException) {
				return null;
			}
			return $node instanceof File ? $node : null;
		}
		$candidates = [];
		foreach ($folder->getDirectoryListing() as $node) {
			if ($node instanceof File && self::isVaultName($node->getName())) {
				$candidates[] = ['name' => $node->getName(), 'mtime' => $node->getMTime(), 'node' => $node];
			}
		}
		return self::pickNewest($candidates);
	}

	/** User-relative path of a node. */
	public function relativePath(string $userId, File $file): string {
		return self::normalisePath($this->userFolder($userId)->getRelativePath($file->getPath()) ?? $file->getName());
	}
}
