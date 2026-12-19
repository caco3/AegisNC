<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\AegisNC\Migration;

use OCA\AegisNC\AppInfo\Application;
use OCP\Config\IUserConfig;
use OCP\Migration\IOutput;
use OCP\Migration\IRepairStep;

/**
 * Removes the per-user settings (folder, idle minutes, "hide codes") when the app is uninstalled.
 * AegisNC stores nothing else: the vault files in the users' folders are never touched.
 */
class Uninstall implements IRepairStep {
	public function __construct(
		private IUserConfig $userConfig,
	) {
	}

	#[\Override]
	public function getName(): string {
		return 'Delete the settings AegisNC stored';
	}

	#[\Override]
	public function run(IOutput $output): void {
		$this->userConfig->deleteApp(Application::APP_ID);
	}
}
