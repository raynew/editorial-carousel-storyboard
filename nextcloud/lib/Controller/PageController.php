<?php

declare(strict_types=1);

namespace OCA\CarouselEditor\Controller;

use OCA\CarouselEditor\AppInfo\Application;
use OCA\CarouselEditor\Service\EditorPage;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\Attribute\NoCSRFRequired;
use OCP\AppFramework\Http\ContentSecurityPolicy;
use OCP\AppFramework\Http\DataDisplayResponse;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IRequest;
use OCP\IURLGenerator;
use OCP\IUserSession;
use OCP\Util;

class PageController extends Controller {
	/** Where carousels are saved in each user's files */
	public const FOLDER = '/Carousels';

	public function __construct(
		IRequest $request,
		private IURLGenerator $urlGenerator,
		private IUserSession $userSession,
		private EditorPage $editorPage,
	) {
		parent::__construct(Application::APP_ID, $request);
	}

	/**
	 * The app's page in Nextcloud: the header and app menu, with the editor in a frame below
	 */
	#[NoAdminRequired]
	#[NoCSRFRequired]
	#[FrontpageRoute(verb: 'GET', url: '/')]
	public function index(): TemplateResponse {
		Util::addStyle(Application::APP_ID, 'main');
		$response = new TemplateResponse(Application::APP_ID, 'main', [
			'editorUrl' => $this->urlGenerator->linkToRoute('carousel_editor.page.editor'),
		]);
		$csp = new ContentSecurityPolicy();
		$csp->addAllowedFrameDomain('\'self\'');
		$response->setContentSecurityPolicy($csp);
		return $response;
	}

	/**
	 * The editor itself, shown in the frame
	 */
	#[NoAdminRequired]
	#[NoCSRFRequired]
	#[FrontpageRoute(verb: 'GET', url: '/editor')]
	public function editor(): DataDisplayResponse {
		$user = $this->userSession->getUser();
		$uid = $user === null ? '' : $user->getUID();
		return $this->editorPage->render([
			'host' => 'nextcloud',
			'folder' => self::FOLDER,
			'dav' => $this->urlGenerator->linkTo('', 'remote.php') . '/dav/files/' . rawurlencode($uid),
			'shares' => $this->urlGenerator->linkTo('', 'ocs/v2.php') . '/apps/files_sharing/api/v1/shares',
			'sets-url' => $this->urlGenerator->linkToRoute('carousel_editor.sets.links'),
			// Nextcloud's own previews (core/preview?fileId=…), for set photos
			'preview-url' => $this->urlGenerator->linkTo('', 'index.php') . '/core/preview',
			'review-url' => $this->urlGenerator->linkToRouteAbsolute('carousel_editor.review.show', ['token' => '__TOKEN__']),
			// The editor prefers the token of the Nextcloud page around it, which Nextcloud keeps fresh
			'requesttoken' => Util::callRegister(),
		]);
	}
}
