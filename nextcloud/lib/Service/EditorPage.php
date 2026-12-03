<?php

declare(strict_types=1);

namespace OCA\CarouselEditor\Service;

use OCA\CarouselEditor\AppInfo\Application;
use OCP\App\IAppManager;
use OCP\AppFramework\Http\ContentSecurityPolicy;
use OCP\AppFramework\Http\DataDisplayResponse;

/**
 * Serves the editor's own page (editor/carousel.html, copied in from carousel-editor/ when the app is built)
 * as a standalone document, outside Nextcloud's layout, so its styles can't clash with Nextcloud's.
 * The editor reads its Nextcloud settings from data- attributes on <html>.
 */
class EditorPage {
	public function __construct(
		private IAppManager $appManager,
	) {
	}

	/**
	 * @param array<string, string> $data Becomes data-<key>="<value>" on <html>
	 */
	public function render(array $data): DataDisplayResponse {
		$path = $this->appManager->getAppPath(Application::APP_ID) . '/editor/carousel.html';
		$html = file_get_contents($path);
		if ($html === false) {
			throw new \RuntimeException('The editor page is missing from the app: ' . $path);
		}

		$attributes = '';
		foreach ($data as $key => $value) {
			$attributes .= ' data-' . $key . '="' . htmlspecialchars($value, ENT_QUOTES | ENT_HTML5) . '"';
		}
		// The page's scripts, styles and fonts are static files in the app folder, which has its own web path
		$base = $this->appManager->getAppWebPath(Application::APP_ID) . '/editor/';
		$version = 'v' . $this->appManager->getAppVersion(Application::APP_ID);

		$html = $this->replaceOnce('<html lang="en">', '<html lang="en"' . $attributes . '>', $html);
		$html = $this->replaceOnce('<head>', "<head>\n<base href=\"" . htmlspecialchars($base, ENT_QUOTES | ENT_HTML5) . '">', $html);
		$html = $this->replaceOnce('__APP_VERSION__', htmlspecialchars($version, ENT_QUOTES | ENT_HTML5), $html);
		$html = $this->replaceOnce('__APP_BUILD__', 'Nextcloud app', $html);

		$response = new DataDisplayResponse($html, 200, ['Content-Type' => 'text/html; charset=utf-8']);
		// Nextcloud's default policy fits: scripts, styles and fonts from this site, images also from data: and blob:
		$response->setContentSecurityPolicy(new ContentSecurityPolicy());
		return $response;
	}

	private function replaceOnce(string $search, string $replace, string $subject): string {
		$at = strpos($subject, $search);
		if ($at === false) {
			throw new \RuntimeException('The editor page has changed: "' . $search . '" not found');
		}
		return substr_replace($subject, $replace, $at, strlen($search));
	}
}
