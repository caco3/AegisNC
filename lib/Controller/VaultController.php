<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

namespace OCA\AegisNC\Controller;

use OCA\AegisNC\AppInfo\Application;
use OCA\AegisNC\Service\UserSettings;
use OCA\AegisNC\Service\VaultLocator;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\DataDisplayResponse;
use OCP\AppFramework\Http\JSONResponse;
use OCP\AppFramework\Http\Response;
use OCP\Files\File;
use OCP\IRequest;
use OCP\IUserSession;

/**
 * Hands the encrypted vault file to the browser. The server never sees the vault password
 * and never decrypts anything.
 */
class VaultController extends Controller {
	public function __construct(
		IRequest $request,
		private IUserSession $userSession,
		private VaultLocator $locator,
		private UserSettings $settings,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	private function uid(): string {
		return $this->userSession->getUser()?->getUID() ?? '';
	}

	private static function noStore(JSONResponse $response): JSONResponse {
		$response->addHeader('Cache-Control', 'no-store');
		return $response;
	}

	/** @return array{name: string, path: string, mtime: int, etag: string, size: int} */
	private function describe(string $uid, File $file): array {
		return [
			'name' => $file->getName(),
			'path' => $this->locator->relativePath($uid, $file),
			'mtime' => $file->getMTime(),
			'etag' => $file->getEtag(),
			'size' => $file->getSize(),
		];
	}

	/** Settings and the newest vault file (without its content); polled to notice new backups. */
	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'GET', url: '/api/status')]
	public function status(): JSONResponse {
		$uid = $this->uid();
		$settings = $this->settings->get($uid);
		$folderOk = $settings['folder'] !== '' && $this->locator->folder($uid, $settings['folder']) !== null;
		$file = $folderOk ? $this->locator->newest($uid, $settings['folder']) : null;
		return self::noStore(new JSONResponse([
			'settings' => $settings,
			'folderExists' => $folderOk,
			'file' => $file ? $this->describe($uid, $file) : null,
		]));
	}

	/**
	 * The newest vault file itself, byte for byte as stored (still encrypted). Its etag is sent in
	 * X-AegisNC-Etag so the browser knows which file it got.
	 */
	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'GET', url: '/api/vault')]
	public function vault(): Response {
		$uid = $this->uid();
		$folder = $this->settings->get($uid)['folder'];
		$file = $folder !== '' ? $this->locator->newest($uid, $folder) : null;
		if ($file === null) {
			return self::noStore(new JSONResponse(['error' => 'No Aegis vault file found'], Http::STATUS_NOT_FOUND));
		}
		if ($file->getSize() > VaultLocator::MAX_SIZE) {
			return self::noStore(new JSONResponse(['error' => 'The vault file is too large'], Http::STATUS_REQUEST_ENTITY_TOO_LARGE));
		}
		$content = $file->getContent();
		if (!VaultLocator::looksLikeVault($content)) {
			return self::noStore(new JSONResponse(['error' => 'The file is not an Aegis vault: ' . $file->getName()], Http::STATUS_UNPROCESSABLE_ENTITY));
		}
		$response = new DataDisplayResponse($content, Http::STATUS_OK, ['Content-Type' => 'application/json; charset=utf-8']);
		$response->addHeader('Cache-Control', 'no-store');
		$response->addHeader('X-AegisNC-Etag', $file->getEtag());
		return $response;
	}

	/** Looks for vault files in all of the user's files and remembers the folder of the newest. */
	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'POST', url: '/api/detect')]
	public function detect(): JSONResponse {
		$uid = $this->uid();
		$folder = $this->locator->detectFolder($uid);
		if ($folder === null) {
			return self::noStore(new JSONResponse(['error' => 'No Aegis backup or export found in your files'], Http::STATUS_NOT_FOUND));
		}
		$this->settings->setFolder($uid, $folder);
		return $this->status();
	}

	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'POST', url: '/api/settings')]
	public function saveSettings(?string $folder = null, ?int $autolock = null, ?bool $reveal = null,
		?bool $clearClipboard = null, ?string $sort = null, ?bool $compact = null): JSONResponse {
		$uid = $this->uid();
		if ($folder !== null) {
			try {
				$path = VaultLocator::normalisePath($folder);
			} catch (\InvalidArgumentException) {
				return new JSONResponse(['error' => 'Invalid folder'], Http::STATUS_BAD_REQUEST);
			}
			if ($this->locator->folder($uid, $path) === null) {
				return new JSONResponse(['error' => 'Folder not found: ' . $path], Http::STATUS_NOT_FOUND);
			}
			$this->settings->setFolder($uid, $path);
		}
		if ($autolock !== null) {
			$this->settings->setAutolock($uid, $autolock);
		}
		if ($reveal !== null) {
			$this->settings->setReveal($uid, $reveal);
		}
		if ($clearClipboard !== null) {
			$this->settings->setClearClipboard($uid, $clearClipboard);
		}
		if ($sort !== null) {
			$this->settings->setSort($uid, $sort);
		}
		if ($compact !== null) {
			$this->settings->setCompact($uid, $compact);
		}
		return $this->status();
	}
}
