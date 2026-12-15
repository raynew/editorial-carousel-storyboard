<?php

declare(strict_types=1);

namespace OCA\CarouselEditor\Service;

use OCA\CarouselEditor\AppInfo\Application;
use OCP\Config\IUserConfig;
use OCP\Files\File;
use OCP\Files\Folder;
use OCP\Files\IRootFolder;
use OCP\Files\NotFoundException;

/**
 * Shoot sets: the Nextcloud folders (one per set in a shoot) a carousel takes its photos from, and the favourites
 * models pick from them through a picks link.
 *
 * The folders are kept in a small file next to the carousel, /Carousels/<name>.sets.json, which only its owner
 * writes (from the editor, over WebDAV): {"sets": [{"path": "/Photos/Shoot/Set 1"}, ...]}. A picks link is a
 * read-only public link share of that file, so a model can't change which folders it shows. Each link's picks are
 * stored in the owner's app settings under picks_<share id>, as a list of file ids.
 */
class ShootSets {
	public const EXTENSION = '.sets.json';
	private const PICKS_PREFIX = 'picks_';

	public function __construct(
		private IRootFolder $rootFolder,
		private IUserConfig $userConfig,
	) {
	}

	/**
	 * The sets file next to a carousel file, if it has one
	 */
	public static function setsFileFor(File $carousel): ?File {
		$name = preg_replace('/(\.carousel)?\.json$/i', '', $carousel->getName()) . self::EXTENSION;
		try {
			$node = $carousel->getParent()->get($name);
		} catch (NotFoundException) {
			return null;
		}
		return $node instanceof File ? $node : null;
	}

	public static function isSetsFile(string $name): bool {
		return str_ends_with(strtolower($name), self::EXTENSION);
	}

	/**
	 * The carousel's name, from its sets file's name
	 */
	public static function carouselName(string $fileName): string {
		return self::isSetsFile($fileName) ? substr($fileName, 0, -strlen(self::EXTENSION)) : $fileName;
	}

	/**
	 * The set folders the file lists, as paths in the owner's files
	 *
	 * @return list<string>
	 */
	public function folderPaths(File $setsFile): array {
		$data = json_decode($setsFile->getContent(), true);
		$paths = [];
		foreach (is_array($data) && is_array($data['sets'] ?? null) ? $data['sets'] : [] as $set) {
			if (is_array($set) && is_string($set['path'] ?? null) && $set['path'] !== '') {
				$paths[] = $set['path'];
			}
		}
		return array_values(array_unique($paths));
	}

	/**
	 * Every set with its photos (images directly in the folder, in file name order). A folder that has been moved
	 * or deleted comes back with missing set and no photos.
	 *
	 * @return list<array{path: string, name: string, missing: bool, photos: list<array{id: int, name: string}>}>
	 */
	public function listSets(string $owner, File $setsFile): array {
		$userFolder = $this->rootFolder->getUserFolder($owner);
		$sets = [];
		foreach ($this->folderPaths($setsFile) as $path) {
			$name = basename($path);
			try {
				$folder = $userFolder->get($path);
			} catch (NotFoundException) {
				$sets[] = ['path' => $path, 'name' => $name, 'missing' => true, 'photos' => []];
				continue;
			}
			if (!$folder instanceof Folder) {
				$sets[] = ['path' => $path, 'name' => $name, 'missing' => true, 'photos' => []];
				continue;
			}
			$photos = [];
			foreach ($folder->getDirectoryListing() as $node) {
				if ($node instanceof File && str_starts_with($node->getMimetype(), 'image/')) {
					$photos[] = ['id' => (int)$node->getId(), 'name' => $node->getName()];
				}
			}
			usort($photos, static fn (array $a, array $b): int => strnatcasecmp($a['name'], $b['name']));
			$sets[] = ['path' => $path, 'name' => $name, 'missing' => false, 'photos' => $photos];
		}
		return $sets;
	}

	/**
	 * A photo by its file id, only if it is directly in one of the set folders
	 */
	public function findPhoto(string $owner, File $setsFile, int $fileId): ?File {
		$userFolder = $this->rootFolder->getUserFolder($owner);
		foreach ($this->folderPaths($setsFile) as $path) {
			try {
				$folder = $userFolder->get($path);
			} catch (NotFoundException) {
				continue;
			}
			if (!$folder instanceof Folder) {
				continue;
			}
			$node = $folder->getFirstNodeById($fileId);
			if ($node instanceof File && $node->getParent()->getId() === $folder->getId() && str_starts_with($node->getMimetype(), 'image/')) {
				return $node;
			}
		}
		return null;
	}

	/**
	 * @return list<int> The file ids picked through one link
	 */
	public function getPicks(string $owner, string $shareId): array {
		$value = json_decode($this->userConfig->getValueString($owner, Application::APP_ID, self::PICKS_PREFIX . $shareId, '[]', true), true);
		return is_array($value) ? array_values(array_unique(array_map('intval', array_filter($value, 'is_numeric')))) : [];
	}

	public function setPicked(string $owner, string $shareId, int $fileId, bool $picked): void {
		$picks = array_values(array_filter($this->getPicks($owner, $shareId), static fn (int $id): bool => $id !== $fileId));
		if ($picked) {
			$picks[] = $fileId;
		}
		$this->userConfig->setValueString($owner, Application::APP_ID, self::PICKS_PREFIX . $shareId, (string)json_encode($picks), true);
	}

	/**
	 * Forgets the picks of links that no longer exist
	 *
	 * @param list<string> $liveShareIds Every picks link the owner still has
	 */
	public function forgetOtherPicks(string $owner, array $liveShareIds): void {
		foreach ($this->userConfig->getKeys($owner, Application::APP_ID) as $key) {
			if (str_starts_with($key, self::PICKS_PREFIX) && !in_array(substr($key, strlen(self::PICKS_PREFIX)), $liveShareIds, true)) {
				$this->userConfig->deleteUserConfig($owner, Application::APP_ID, $key);
			}
		}
	}
}
