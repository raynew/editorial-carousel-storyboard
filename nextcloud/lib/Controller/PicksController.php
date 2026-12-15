<?php

declare(strict_types=1);

namespace OCA\CarouselEditor\Controller;

use OCA\CarouselEditor\AppInfo\Application;
use OCA\CarouselEditor\Service\EditorPage;
use OCA\CarouselEditor\Service\ShootSets;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\AnonRateLimit;
use OCP\AppFramework\Http\Attribute\BruteForceProtection;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\Attribute\PublicPage;
use OCP\AppFramework\Http\FileDisplayResponse;
use OCP\AppFramework\Http\JSONResponse;
use OCP\AppFramework\Http\Response;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\Constants;
use OCP\Files\File;
use OCP\Files\NotFoundException;
use OCP\IPreview;
use OCP\IRequest;
use OCP\IURLGenerator;
use OCP\Share\Exceptions\ShareNotFound;
use OCP\Share\IManager;
use OCP\Share\IShare;
use OCP\Util;

/**
 * Picks links: a model opens the photos of a shoot's sets, without signing in, and taps a heart on their favourites.
 * The link is a read-only public link share of the carousel's sets file (see ShootSets). Photos are only ever sent
 * as previews (at most 1600 px), never the original files, and the page discourages saving them.
 */
class PicksController extends Controller {
	private const THUMB_SIZE = 480;
	private const LARGE_SIZE = 1600;

	public function __construct(
		IRequest $request,
		private IManager $shareManager,
		private IURLGenerator $urlGenerator,
		private IPreview $preview,
		private EditorPage $editorPage,
		private ShootSets $shootSets,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	#[PublicPage]
	#[NoCSRFRequired]
	#[BruteForceProtection(action: 'carousel_editor_picks')]
	#[AnonRateLimit(limit: 60, period: 60)]
	#[FrontpageRoute(verb: 'GET', url: '/p/{token}')]
	public function show(string $token): Response {
		$share = $this->findShare($token);
		if (is_string($share)) {
			return $this->unavailable($share);
		}
		$base = $this->urlGenerator->linkToRoute('carousel_editor.picks.photos', ['token' => $token]);
		return $this->editorPage->render([
			'host' => 'nextcloud-picks',
			'photos-url' => $base,
			'title' => ShootSets::carouselName($share->getNode()->getName()),
			'model-name' => (string)$share->getLabel(),
			'requesttoken' => Util::callRegister(),
		], 'picks/picks.html');
	}

	/**
	 * The sets and their photos, and what this link has picked
	 */
	#[PublicPage]
	#[NoCSRFRequired]
	#[BruteForceProtection(action: 'carousel_editor_picks')]
	#[AnonRateLimit(limit: 60, period: 60)]
	#[FrontpageRoute(verb: 'GET', url: '/p/{token}/photos')]
	public function photos(string $token): Response {
		$share = $this->findShare($token);
		if (is_string($share)) {
			return $this->unavailable($share);
		}
		/** @var File $file */
		$file = $share->getNode();
		$owner = $share->getShareOwner();
		$sets = array_values(array_filter($this->shootSets->listSets($owner, $file), static fn (array $set): bool => !$set['missing']));
		return new JSONResponse([
			'sets' => array_map(static fn (array $set): array => ['name' => $set['name'], 'photos' => $set['photos']], $sets),
			'picks' => $this->shootSets->getPicks($owner, $share->getId()),
		], Http::STATUS_OK, ['Cache-Control' => 'no-store']);
	}

	/**
	 * One photo, as a preview: size is "thumb" or "large"
	 */
	#[PublicPage]
	#[NoCSRFRequired]
	#[BruteForceProtection(action: 'carousel_editor_picks')]
	// A set can have a few hundred photos, and each shows as a thumbnail
	#[AnonRateLimit(limit: 1500, period: 60)]
	#[FrontpageRoute(verb: 'GET', url: '/p/{token}/photo/{fileId}/{size}')]
	public function photo(string $token, int $fileId, string $size): Response {
		$share = $this->findShare($token);
		if (is_string($share)) {
			return $this->unavailable($share);
		}
		/** @var File $file */
		$file = $share->getNode();
		$photo = $this->shootSets->findPhoto($share->getShareOwner(), $file, $fileId);
		if ($photo === null) {
			return new JSONResponse(['message' => 'That photo isn\'t in these sets.'], Http::STATUS_NOT_FOUND);
		}
		$pixels = $size === 'large' ? self::LARGE_SIZE : self::THUMB_SIZE;
		try {
			$preview = $this->preview->getPreview($photo, $pixels, $pixels);
		} catch (NotFoundException) {
			return new JSONResponse(['message' => 'There\'s no preview of this photo.'], Http::STATUS_NOT_FOUND);
		}
		return new FileDisplayResponse($preview, Http::STATUS_OK, [
			'Content-Type' => $preview->getMimeType(),
			// Kept by this browser for the visit, never by shared caches
			'Cache-Control' => 'private, max-age=3600',
			'Content-Disposition' => 'inline',
		]);
	}

	/**
	 * Picks a photo (PUT) or takes the pick back (DELETE)
	 */
	#[PublicPage]
	#[BruteForceProtection(action: 'carousel_editor_picks')]
	#[AnonRateLimit(limit: 300, period: 60)]
	#[FrontpageRoute(verb: 'PUT', url: '/p/{token}/picks/{fileId}')]
	public function pick(string $token, int $fileId): Response {
		return $this->setPicked($token, $fileId, true);
	}

	#[PublicPage]
	#[BruteForceProtection(action: 'carousel_editor_picks')]
	#[AnonRateLimit(limit: 300, period: 60)]
	#[FrontpageRoute(verb: 'DELETE', url: '/p/{token}/picks/{fileId}')]
	public function unpick(string $token, int $fileId): Response {
		return $this->setPicked($token, $fileId, false);
	}

	private function setPicked(string $token, int $fileId, bool $picked): Response {
		$share = $this->findShare($token);
		if (is_string($share)) {
			return $this->unavailable($share);
		}
		/** @var File $file */
		$file = $share->getNode();
		$owner = $share->getShareOwner();
		if ($picked && $this->shootSets->findPhoto($owner, $file, $fileId) === null) {
			return new JSONResponse(['message' => 'That photo isn\'t in these sets any more.'], Http::STATUS_NOT_FOUND);
		}
		$this->shootSets->setPicked($owner, $share->getId(), $fileId, $picked);
		return new JSONResponse(['picks' => $this->shootSets->getPicks($owner, $share->getId())]);
	}

	/**
	 * The picks link share, or why it can't be used
	 */
	private function findShare(string $token): IShare|string {
		try {
			$share = $this->shareManager->getShareByToken($token);
		} catch (ShareNotFound) {
			return 'The link may have expired or been removed. Ask whoever sent it for a new one.';
		}
		if ($share->getShareType() !== IShare::TYPE_LINK || ($share->getPermissions() & Constants::PERMISSION_READ) === 0) {
			return 'The link may have expired or been removed. Ask whoever sent it for a new one.';
		}
		if ($share->getPassword() !== null && $share->getPassword() !== '') {
			return 'This link has a password, and picks links don\'t support passwords. Ask for a link without one.';
		}
		$node = $share->getNode();
		if (!$node instanceof File || !ShootSets::isSetsFile($node->getName())) {
			return 'This link isn\'t for picking photos.';
		}
		return $share;
	}

	private function unavailable(string $message): TemplateResponse {
		$response = new TemplateResponse(Application::APP_ID, 'unavailable', ['message' => $message, 'heading' => 'This picks link isn\'t available'], TemplateResponse::RENDER_AS_GUEST, Http::STATUS_NOT_FOUND);
		$response->throttle();
		return $response;
	}
}
