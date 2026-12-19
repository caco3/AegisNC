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

	private function chosenFile(string $uid): ?File {
		$s = $this->settings->get($uid);
		return $s['folder'] !== '' ? $this->locator->chosen($uid, $s['folder'], $s['file'], $s['follow']) : null;
	}

	/** Settings and the vault file (without its content); polled to notice new backups. */
	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'GET', url: '/api/status')]
	public function status(): JSONResponse {
		$uid = $this->uid();
		$settings = $this->settings->get($uid);
		$file = $this->chosenFile($uid);
		return self::noStore(new JSONResponse([
			'settings' => $settings,
			'file' => $file ? $this->describe($uid, $file) : null,
		]));
	}

	/**
	 * The vault file itself, byte for byte as stored (still encrypted). Its etag is sent in
	 * X-AegisNC-Etag so the browser knows which file it got.
	 */
	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'GET', url: '/api/vault')]
	public function vault(): Response {
		$file = $this->chosenFile($this->uid());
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

	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'POST', url: '/api/settings')]
	public function saveSettings(?string $vault = null, ?bool $follow = null, ?int $autolock = null, ?bool $reveal = null,
		?bool $clearClipboard = null, ?string $sort = null, ?bool $compact = null): JSONResponse {
		$uid = $this->uid();
		if ($vault === '') {
			$this->settings->setVault($uid, '', '');
		} elseif ($vault !== null) {
			try {
				$path = VaultLocator::normalisePath($vault);
			} catch (\InvalidArgumentException) {
				return new JSONResponse(['error' => 'Invalid path'], Http::STATUS_BAD_REQUEST);
			}
			$file = $this->locator->file($uid, $path);
			if ($file === null) {
				return new JSONResponse(['error' => 'File not found: ' . $path], Http::STATUS_NOT_FOUND);
			}
			if ($file->getSize() > VaultLocator::MAX_SIZE || !VaultLocator::looksLikeVault($file->getContent())) {
				return new JSONResponse(['error' => 'This is not an Aegis vault: ' . $file->getName()], Http::STATUS_UNPROCESSABLE_ENTITY);
			}
			$this->settings->setVault($uid, VaultLocator::normalisePath(dirname($path)), $file->getName());
		}
		if ($follow !== null) {
			$this->settings->setFollow($uid, $follow);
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
