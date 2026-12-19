<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\AegisNC\Service;

use OCA\AegisNC\AppInfo\Application;
use OCP\Config\IUserConfig;

/** Per-user preferences. Nothing secret is stored: no password, no key, no vault content. */
class UserSettings {
	public const DEFAULT_AUTOLOCK = 5;
	public const MAX_AUTOLOCK = 240;
	public const SORTS = ['aegis', 'name'];

	public function __construct(
		private IUserConfig $config,
	) {
	}

	/** @return array{folder: string, file: string, follow: bool, autolock: int, reveal: bool, clearClipboard: bool, sort: string, compact: bool} */
	public function get(string $userId): array {
		return [
			'folder' => $this->config->getValueString($userId, Application::APP_ID, 'folder', ''),
			'file' => $this->config->getValueString($userId, Application::APP_ID, 'file', ''),
			'follow' => $this->config->getValueBool($userId, Application::APP_ID, 'follow', true),
			'autolock' => $this->config->getValueInt($userId, Application::APP_ID, 'autolock', self::DEFAULT_AUTOLOCK),
			'reveal' => $this->config->getValueBool($userId, Application::APP_ID, 'reveal', false),
			'clearClipboard' => $this->config->getValueBool($userId, Application::APP_ID, 'clear_clipboard', true),
			'sort' => self::normaliseSort($this->config->getValueString($userId, Application::APP_ID, 'sort', 'aegis')),
			'compact' => $this->config->getValueBool($userId, Application::APP_ID, 'compact', false),
		];
	}

	/** The chosen vault file: its folder and its name. */
	public function setVault(string $userId, string $folder, string $file): void {
		$this->config->setValueString($userId, Application::APP_ID, 'folder', $folder);
		$this->config->setValueString($userId, Application::APP_ID, 'file', $file);
	}

	/** Use newer Aegis backups that appear next to the chosen file. */
	public function setFollow(string $userId, bool $follow): void {
		$this->config->setValueBool($userId, Application::APP_ID, 'follow', $follow);
	}

	/** Minutes without activity before the vault locks again; 0 = never. */
	public static function clampAutolock(int $minutes): int {
		return max(0, min(self::MAX_AUTOLOCK, $minutes));
	}

	public function setAutolock(string $userId, int $minutes): void {
		$this->config->setValueInt($userId, Application::APP_ID, 'autolock', self::clampAutolock($minutes));
	}

	/** Hide codes until they are clicked (for screens others can see). */
	public function setReveal(string $userId, bool $reveal): void {
		$this->config->setValueBool($userId, Application::APP_ID, 'reveal', $reveal);
	}

	/** Empty the clipboard about 30 seconds after a code was copied. */
	public function setClearClipboard(string $userId, bool $clear): void {
		$this->config->setValueBool($userId, Application::APP_ID, 'clear_clipboard', $clear);
	}

	/** 'aegis' = order of the Aegis app, 'name' = A–Z by issuer and name; favourites first in both. */
	public static function normaliseSort(string $sort): string {
		return in_array($sort, self::SORTS, true) ? $sort : 'aegis';
	}

	public function setSort(string $userId, string $sort): void {
		$this->config->setValueString($userId, Application::APP_ID, 'sort', self::normaliseSort($sort));
	}

	/** One line per entry instead of cards. */
	public function setCompact(string $userId, bool $compact): void {
		$this->config->setValueBool($userId, Application::APP_ID, 'compact', $compact);
	}
}
