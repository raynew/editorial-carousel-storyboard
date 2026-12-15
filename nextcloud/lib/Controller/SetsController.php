<?php

declare(strict_types=1);

namespace OCA\CarouselEditor\Controller;

use OCA\CarouselEditor\AppInfo\Application;
use OCA\CarouselEditor\Service\ShootSets;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\JSONResponse;
use OCP\Constants;
use OCP\Files\File;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;
use OCP\HintException;
use OCP\IRequest;
use OCP\IURLGenerator;
use OCP\IUserSession;
use OCP\Share\IManager;
use OCP\Share\IShare;

/**
 * The owner's side of picks links: lists a carousel's picks links with what each model picked, and makes new ones.
 * Removing a link goes through Nextcloud's sharing API, as for review links.
 */
class SetsController extends Controller {
	public function __construct(
		IRequest $request,
		private IUserSession $userSession,
		private IRootFolder $rootFolder,
		private IManager $shareManager,
		private IURLGenerator $urlGenerator,
		private ShootSets $shootSets,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	/**
	 * The picks links of a sets file, newest first, each with its picks
	 */
	#[NoAdminRequired]
	#[NoCSRFRequired]
	#[FrontpageRoute(verb: 'GET', url: '/sets/links')]
	public function links(string $path): JSONResponse {
		$uid = $this->uid();
		$file = $this->setsFile($uid, $path);
		if ($uid === null || $file === null) {
			return new JSONResponse(['links' => []]);
		}
		$allLinks = $this->shareManager->getSharesBy($uid, IShare::TYPE_LINK, null, false, -1);
		// Picks of links removed in Files or here are no longer needed
		$this->shootSets->forgetOtherPicks($uid, array_values(array_map(static fn (IShare $share): string => $share->getId(), $allLinks)));

		$links = [];
		foreach ($allLinks as $share) {
			if ($share->getNodeId() !== $file->getId()) {
				continue;
			}
			$expires = $share->getExpirationDate();
			$links[] = [
				'id' => $share->getId(),
				'label' => (string)$share->getLabel(),
				'url' => $this->linkFor($share),
				'created' => $share->getShareTime()->getTimestamp(),
				'expires' => $expires?->format('Y-m-d'),
				'password' => $share->getPassword() !== null && $share->getPassword() !== '',
				'picks' => $this->shootSets->getPicks($uid, $share->getId()),
			];
		}
		usort($links, static fn (array $a, array $b): int => $b['created'] <=> $a['created']);
		return new JSONResponse(['links' => $links]);
	}

	/**
	 * Makes a picks link for one model: a read-only link share of the sets file, with downloads hidden
	 */
	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'POST', url: '/sets/links')]
	public function create(string $path, string $label, string $expires = ''): JSONResponse {
		$uid = $this->uid();
		$file = $this->setsFile($uid, $path);
		if ($uid === null || $file === null) {
			return new JSONResponse(['message' => 'Save the sets first.'], Http::STATUS_NOT_FOUND);
		}
		$label = trim($label);
		if ($label === '') {
			return new JSONResponse(['message' => 'Type their name first.'], Http::STATUS_BAD_REQUEST);
		}
		$share = $this->shareManager->newShare();
		$share->setNode($file)
			->setShareType(IShare::TYPE_LINK)
			->setPermissions(Constants::PERMISSION_READ)
			->setSharedBy($uid)
			->setLabel(mb_substr($label, 0, 120))
			->setHideDownload(true);
		if ($expires !== '') {
			$date = \DateTime::createFromFormat('!Y-m-d', $expires);
			if ($date === false) {
				return new JSONResponse(['message' => 'That expiry date isn\'t a date.'], Http::STATUS_BAD_REQUEST);
			}
			$share->setExpirationDate($date);
		}
		try {
			$share = $this->shareManager->createShare($share);
		} catch (HintException $e) {
			return new JSONResponse(['message' => $e->getHint()], Http::STATUS_BAD_REQUEST);
		} catch (\Exception $e) {
			return new JSONResponse(['message' => $e->getMessage()], Http::STATUS_BAD_REQUEST);
		}
		return new JSONResponse(['id' => $share->getId(), 'label' => (string)$share->getLabel(), 'url' => $this->linkFor($share), 'picks' => []]);
	}

	private function uid(): ?string {
		return $this->userSession->getUser()?->getUID();
	}

	private function setsFile(?string $uid, string $path): ?File {
		if ($uid === null || !ShootSets::isSetsFile($path)) {
			return null;
		}
		try {
			$node = $this->rootFolder->getUserFolder($uid)->get($path);
		} catch (NotFoundException) {
			return null;
		}
		return $node instanceof File ? $node : null;
	}

	private function linkFor(IShare $share): string {
		return $this->urlGenerator->linkToRouteAbsolute('carousel_editor.picks.show', ['token' => $share->getToken()]);
	}
}
