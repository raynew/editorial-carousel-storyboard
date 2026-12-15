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
 *
 * Nextcloud's security policy forbids <base> and only runs <script> tags that carry its per-request nonce, so the
 * page's relative asset links are rewritten to the app's web path and its scripts are given the nonce.
 */
class EditorPage {
	public function __construct(
		private IAppManager $appManager,
	) {
	}

	/**
	 * @param array<string, string> $data Becomes data-<key>="<value>" on <html>
	 * @param string $page The page, in the app folder: the editor, or picks/picks.html for a picks link
	 */
	public function render(array $data, string $page = 'editor/carousel.html'): DataDisplayResponse {
		$pageFolder = dirname($page);
		$editorDir = $this->appManager->getAppPath(Application::APP_ID) . '/' . $pageFolder;
		$path = $editorDir . '/' . basename($page);
		$html = file_get_contents($path);
		if ($html === false) {
			throw new \RuntimeException('The page is missing from the app: ' . $path);
		}

		$attributes = '';
		foreach ($data as $key => $value) {
			$attributes .= ' data-' . $key . '="' . htmlspecialchars($value, ENT_QUOTES | ENT_HTML5) . '"';
		}
		// The page's scripts, styles and fonts are static files in the app folder, which has its own web path
		$base = $this->appManager->getAppWebPath(Application::APP_ID) . '/' . $pageFolder . '/';
		$version = 'v' . $this->appManager->getAppVersion(Application::APP_ID);

		$html = $this->replaceOnce('<html lang="en">', '<html lang="en"' . $attributes . '>', $html);
		// Relative href/src on <link> and <script> (not data:, https:, / or #) point into the app folder. Nextcloud
		// lets browsers cache app files for a long time, so each link carries the file's change time: a new
		// version of the app is picked up on the next page load.
		$html = (string)preg_replace_callback(
			'/(<(?:link|script)\b[^>]*?\s(?:href|src)=")(?![a-z][a-z0-9+.-]*:|\/|#)([^"?]+)"/i',
			static function (array $m) use ($base, $editorDir): string {
				$changed = @filemtime($editorDir . '/' . $m[2]);
				$url = $base . $m[2] . ($changed === false ? '' : '?v=' . $changed);
				return $m[1] . htmlspecialchars($url, ENT_QUOTES | ENT_HTML5) . '"';
			},
			$html,
		);
		$nonce = $this->scriptNonce();
		if ($nonce !== '') {
			$html = str_replace('<script ', '<script nonce="' . htmlspecialchars($nonce, ENT_QUOTES | ENT_HTML5) . '" ', $html);
		}
		if ($page === 'editor/carousel.html') {
			$html = $this->replaceOnce('__APP_VERSION__', htmlspecialchars($version, ENT_QUOTES | ENT_HTML5), $html);
			$html = $this->replaceOnce('__APP_BUILD__', 'Nextcloud app', $html);
		}

		$response = new DataDisplayResponse($html, 200, ['Content-Type' => 'text/html; charset=utf-8']);
		// Nextcloud's default policy fits: scripts, styles and fonts from this site, images also from data: and blob:
		$response->setContentSecurityPolicy(new ContentSecurityPolicy());
		return $response;
	}

	/**
	 * The nonce Nextcloud puts in this response's security policy. Nextcloud has no public API for it; its own
	 * app_api app reads it the same way. Without it the browser blocks the editor's script, so if a future
	 * Nextcloud moves the class, the editor shows but does nothing, and this is the place to fix.
	 */
	private function scriptNonce(): string {
		$class = 'OC\\Security\\CSP\\ContentSecurityPolicyNonceManager';
		if (!class_exists($class)) {
			return '';
		}
		$manager = \OCP\Server::get($class);
		return method_exists($manager, 'getNonce') ? (string)$manager->getNonce() : '';
	}

	private function replaceOnce(string $search, string $replace, string $subject): string {
		$at = strpos($subject, $search);
		if ($at === false) {
			throw new \RuntimeException('The editor page has changed: "' . $search . '" not found');
		}
		return substr_replace($subject, $replace, $at, strlen($search));
	}
}
