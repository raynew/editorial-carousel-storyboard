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
use OCP\AppFramework\Http\DataDisplayResponse;
use OCP\AppFramework\Http\FileDisplayResponse;
use OCP\AppFramework\Http\JSONResponse;
use OCP\AppFramework\Http\Response;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\Constants;
use OCP\Files\File;
use OCP\IPreview;
use OCP\IRequest;
use OCP\IURLGenerator;
use OCP\Util;
use OCP\Share\Exceptions\ShareNotFound;
use OCP\Share\IManager;
use OCP\Share\IShare;

/**
 * Review links: anyone with the link sees the carousel read-only, without signing in. Edit links (a link share
 * that also allows editing) open the editor instead, and save back into the shared file.
 * A review link is built on an ordinary Nextcloud public link share of the project file, so expiry dates and
 * deleting the share in Files work as usual. Password-protected links aren't supported yet and are refused.
 */
class ReviewController extends Controller {
	public function __construct(
		IRequest $request,
		private IManager $shareManager,
		private IURLGenerator $urlGenerator,
		private EditorPage $editorPage,
		private ShootSets $shootSets,
		private IPreview $preview,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	#[PublicPage]
	#[NoCSRFRequired]
	#[BruteForceProtection(action: 'carousel_editor_review')]
	#[AnonRateLimit(limit: 60, period: 60)]
	#[FrontpageRoute(verb: 'GET', url: '/s/{token}')]
	public function show(string $token): Response {
		$share = $this->findShare($token);
		if (is_string($share)) {
			return $this->unavailable($share);
		}
		/** @var File $file */
		$file = $share->getNode();
		if ($this->canEdit($share)) {
			return $this->editorPage->render([
				'host' => 'nextcloud-guest',
				'project-url' => $this->urlGenerator->linkToRoute('carousel_editor.review.project', ['token' => $token]),
				'save-url' => $this->urlGenerator->linkToRoute('carousel_editor.review.save', ['token' => $token]),
				'project-name' => $file->getName(),
				// The name the owner gave the link, e.g. "Jane"
				'guest-name' => $share->getLabel(),
				// The carousel's shoot sets, for the Photo bucket
				'sets-url' => $this->urlGenerator->linkToRoute('carousel_editor.review.sets', ['token' => $token]),
				'requesttoken' => Util::callRegister(),
			]);
		}
		return $this->editorPage->render([
			'host' => 'nextcloud-review',
			'project-url' => $this->urlGenerator->linkToRoute('carousel_editor.review.project', ['token' => $token]),
			'project-name' => $file->getName(),
		]);
	}

	#[PublicPage]
	#[NoCSRFRequired]
	#[BruteForceProtection(action: 'carousel_editor_review')]
	#[AnonRateLimit(limit: 60, period: 60)]
	#[FrontpageRoute(verb: 'GET', url: '/s/{token}/project')]
	public function project(string $token): Response {
		$share = $this->findShare($token);
		if (is_string($share)) {
			return $this->unavailable($share);
		}
		/** @var File $file */
		$file = $share->getNode();
		return new DataDisplayResponse($file->getContent(), Http::STATUS_OK, [
			'Content-Type' => 'application/json; charset=utf-8',
			'Cache-Control' => 'no-store',
			'ETag' => '"' . $file->getEtag() . '"',
		]);
	}

	/**
	 * Saves the carousel through an edit link. The body is the project file. The editor sends the ETag of the
	 * version it opened as If-Match, so a save never silently replaces changes made since (by the owner or
	 * another guest): that answers 409 and the editor asks what to do.
	 */
	#[PublicPage]
	#[BruteForceProtection(action: 'carousel_editor_review')]
	#[AnonRateLimit(limit: 30, period: 60)]
	#[FrontpageRoute(verb: 'PUT', url: '/s/{token}/project')]
	public function save(string $token): Response {
		$share = $this->findShare($token);
		if (is_string($share)) {
			return $this->unavailable($share);
		}
		if (!$this->canEdit($share)) {
			return new JSONResponse(['message' => 'This link is for viewing only.'], Http::STATUS_FORBIDDEN);
		}
		/** @var File $file */
		$file = $share->getNode();

		$body = file_get_contents('php://input', false, null, 0, self::MAX_PROJECT_BYTES + 1);
		if ($body === false || $body === '') {
			return new JSONResponse(['message' => 'Nothing to save.'], Http::STATUS_BAD_REQUEST);
		}
		if (strlen($body) > self::MAX_PROJECT_BYTES) {
			return new JSONResponse(['message' => 'The carousel is too big to save (over 100 MB). Try smaller photos.'], Http::STATUS_REQUEST_ENTITY_TOO_LARGE);
		}
		$project = json_decode($body, true);
		if (!is_array($project) || $project === [] || !array_is_list($project)) {
			return new JSONResponse(['message' => 'That isn\'t a carousel project.'], Http::STATUS_BAD_REQUEST);
		}
		foreach ($project as $slide) {
			if (!is_array($slide) || array_is_list($slide)) {
				return new JSONResponse(['message' => 'That isn\'t a carousel project.'], Http::STATUS_BAD_REQUEST);
			}
		}

		// The web server's compression may have added -zstd, -gzip or -br to the ETag the editor received
		$expected = (string)preg_replace('/-(zstd|gzip|br|deflate)$/', '', trim($this->request->getHeader('If-Match'), " \t\"W/"));
		if ($expected !== '' && $expected !== '*' && $expected !== $file->getEtag()) {
			return new JSONResponse(['message' => 'The carousel was changed since you opened it.'], Http::STATUS_CONFLICT);
		}
		$file->putContent($body);
		return new JSONResponse(['etag' => $file->getEtag()], Http::STATUS_OK, ['ETag' => '"' . $file->getEtag() . '"']);
	}

	/**
	 * The carousel's shoot sets with their photos, and who picked which, for an edit link's Photo bucket
	 */
	#[PublicPage]
	#[NoCSRFRequired]
	#[BruteForceProtection(action: 'carousel_editor_review')]
	#[AnonRateLimit(limit: 60, period: 60)]
	#[FrontpageRoute(verb: 'GET', url: '/s/{token}/sets')]
	public function sets(string $token): Response {
		$share = $this->findShare($token);
		if (is_string($share)) {
			return $this->unavailable($share);
		}
		if (!$this->canEdit($share)) {
			return new JSONResponse(['message' => 'This link is for viewing only.'], Http::STATUS_FORBIDDEN);
		}
		/** @var File $file */
		$file = $share->getNode();
		$setsFile = ShootSets::setsFileFor($file);
		if ($setsFile === null) {
			return new JSONResponse(['sets' => [], 'picks' => new \stdClass()], Http::STATUS_OK, ['Cache-Control' => 'no-store']);
		}
		$owner = $share->getShareOwner();
		$picks = [];
		foreach ($this->shareManager->getSharesBy($owner, IShare::TYPE_LINK, $setsFile, false, -1) as $link) {
			foreach ($this->shootSets->getPicks($owner, $link->getId()) as $id) {
				$picks[$id][] = (string)$link->getLabel();
			}
		}
		$sets = array_values(array_filter($this->shootSets->listSets($owner, $setsFile), static fn (array $set): bool => !$set['missing']));
		return new JSONResponse(['sets' => $sets, 'picks' => $picks === [] ? new \stdClass() : $picks], Http::STATUS_OK, ['Cache-Control' => 'no-store']);
	}

	/**
	 * A preview of a set photo for an edit link: size is in pixels, at most 3200
	 */
	#[PublicPage]
	#[NoCSRFRequired]
	#[BruteForceProtection(action: 'carousel_editor_review')]
	// The bucket shows every photo of every set as a thumbnail
	#[AnonRateLimit(limit: 1500, period: 60)]
	#[FrontpageRoute(verb: 'GET', url: '/s/{token}/sets/photo/{fileId}/{size}')]
	public function setPhoto(string $token, int $fileId, int $size): Response {
		$share = $this->findShare($token);
		if (is_string($share)) {
			return $this->unavailable($share);
		}
		if (!$this->canEdit($share)) {
			return new JSONResponse(['message' => 'This link is for viewing only.'], Http::STATUS_FORBIDDEN);
		}
		/** @var File $file */
		$file = $share->getNode();
		$setsFile = ShootSets::setsFileFor($file);
		$photo = $setsFile === null ? null : $this->shootSets->findPhoto($share->getShareOwner(), $setsFile, $fileId);
		if ($photo === null) {
			return new JSONResponse(['message' => 'That photo isn\'t in this carousel\'s sets.'], Http::STATUS_NOT_FOUND);
		}
		$size = max(64, min(3200, $size));
		try {
			$preview = $this->preview->getPreview($photo, $size, $size);
		} catch (\Exception) {
			return new JSONResponse(['message' => 'Nextcloud couldn\'t make a preview of ' . $photo->getName() . '.'], Http::STATUS_NOT_FOUND);
		}
		return new FileDisplayResponse($preview, Http::STATUS_OK, [
			'Content-Type' => $preview->getMimeType(),
			'Cache-Control' => 'private, max-age=3600',
		]);
	}

	/** Embedded photos make project files large, but not this large */
	private const MAX_PROJECT_BYTES = 100 * 1024 * 1024;

	private function canEdit(IShare $share): bool {
		return ($share->getPermissions() & Constants::PERMISSION_UPDATE) !== 0;
	}

	/**
	 * The link share of a project file, or why it can't be used
	 */
	private function findShare(string $token): IShare|string {
		try {
			// Throws for unknown and expired tokens, and when link sharing is turned off
			$share = $this->shareManager->getShareByToken($token);
		} catch (ShareNotFound) {
			return 'The link may have expired or been removed. Ask whoever sent it for a new one.';
		}
		if ($share->getShareType() !== IShare::TYPE_LINK || ($share->getPermissions() & Constants::PERMISSION_READ) === 0) {
			return 'The link may have expired or been removed. Ask whoever sent it for a new one.';
		}
		if ($share->getPassword() !== null && $share->getPassword() !== '') {
			return 'This link has a password, and review links don\'t support passwords yet. Ask for a link without one.';
		}
		$node = $share->getNode();
		// A sets file is also JSON, but its links are picks links (PicksController)
		if (!$node instanceof File || !str_ends_with(strtolower($node->getName()), '.json') || ShootSets::isSetsFile($node->getName())) {
			return 'This link isn\'t for a carousel project.';
		}
		return $share;
	}

	private function unavailable(string $message): TemplateResponse {
		$response = new TemplateResponse(Application::APP_ID, 'unavailable', ['message' => $message], TemplateResponse::RENDER_AS_GUEST, Http::STATUS_NOT_FOUND);
		$response->throttle();
		return $response;
	}
}
