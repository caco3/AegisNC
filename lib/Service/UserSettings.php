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

	public function __construct(
		private IUserConfig $config,
	) {
	}

	/** @return array{folder: string, autolock: int, reveal: bool} */
	public function get(string $userId): array {
		return [
			'folder' => $this->config->getValueString($userId, Application::APP_ID, 'folder', ''),
			'autolock' => $this->config->getValueInt($userId, Application::APP_ID, 'autolock', self::DEFAULT_AUTOLOCK),
			'reveal' => $this->config->getValueBool($userId, Application::APP_ID, 'reveal', false),
		];
	}

	public function setFolder(string $userId, string $folder): void {
		$this->config->setValueString($userId, Application::APP_ID, 'folder', $folder);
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
}
