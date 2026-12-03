<?php

declare(strict_types=1);

namespace OCA\CarouselEditor\Controller;

use OCA\CarouselEditor\AppInfo\Application;
use OCA\CarouselEditor\Service\EditorPage;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\AnonRateLimit;
use OCP\AppFramework\Http\Attribute\BruteForceProtection;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\Attribute\PublicPage;
use OCP\AppFramework\Http\DataDisplayResponse;
use OCP\AppFramework\Http\Response;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\Constants;
use OCP\Files\File;
use OCP\IRequest;
use OCP\IURLGenerator;
use OCP\Share\Exceptions\ShareNotFound;
use OCP\Share\IManager;
use OCP\Share\IShare;

/**
 * Review links: anyone with the link sees the carousel read-only, without signing in.
 * A review link is built on an ordinary Nextcloud public link share of the project file, so expiry dates and
 * deleting the share in Files work as usual. Password-protected links aren't supported yet and are refused.
 */
class ReviewController extends Controller {
	public function __construct(
		IRequest $request,
		private IManager $shareManager,
		private IURLGenerator $urlGenerator,
		private EditorPage $editorPage,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	#[PublicPage]
	#[NoCSRFRequired]
	#[BruteForceProtection(action: 'carousel_editor_review')]
	#[AnonRateLimit(limit: 60, period: 60)]
	#[FrontpageRoute(verb: 'GET', url: '/s/{token}')]
	public function show(string $token): Response {
		$file = $this->findFile($token);
		if (is_string($file)) {
			return $this->unavailable($file);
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
		$file = $this->findFile($token);
		if (is_string($file)) {
			return $this->unavailable($file);
		}
		return new DataDisplayResponse($file->getContent(), Http::STATUS_OK, [
			'Content-Type' => 'application/json; charset=utf-8',
			'Cache-Control' => 'no-store',
		]);
	}

	/**
	 * The shared project file, or why it can't be shown
	 */
	private function findFile(string $token): File|string {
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
		if (!$node instanceof File || !str_ends_with(strtolower($node->getName()), '.json')) {
			return 'This link isn\'t for a carousel project.';
		}
		return $node;
	}

	private function unavailable(string $message): TemplateResponse {
		$response = new TemplateResponse(Application::APP_ID, 'unavailable', ['message' => $message], TemplateResponse::RENDER_AS_GUEST, Http::STATUS_NOT_FOUND);
		$response->throttle();
		return $response;
	}
}
