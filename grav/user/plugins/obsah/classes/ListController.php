<?php
declare(strict_types=1);

namespace Grav\Plugin\Obsah;

use Grav\Plugin\Api\Controllers\AbstractApiController;
use Grav\Plugin\Api\Response\ApiResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Symfony\Component\Yaml\Yaml;

/**
 * GET /obsah/seznam?typ=aktuality|zavody – přehled aktualit a závodů pro stránku v administraci.
 */
class ListController extends AbstractApiController
{
    public function seznam(ServerRequestInterface $request): ResponseInterface
    {
        $this->requirePermission($request, 'api.pages.read');
        $typ = ($request->getQueryParams()['typ'] ?? '') === 'zavody' ? 'zavody' : 'aktuality';
        $file = $typ === 'zavody' ? 'zavod.md' : 'aktualita.md';
        $base = GRAV_ROOT . '/user/pages';
        $dir = glob($base . '/*' . $typ)[0] ?? null;
        $items = [];
        foreach ($dir ? (glob($dir . '/*/' . $file) ?: []) : [] as $md) {
            $c = @file_get_contents($md);
            if ($c === false || !preg_match('/^---\R(.*?)\R---/s', $c, $m)) {
                continue;
            }
            try {
                $h = Yaml::parse($m[1]);
            } catch (\Throwable) {
                continue;
            }
            if (!is_array($h)) {
                continue;
            }
            $slug = basename(dirname($md));
            $date = $h['date'] ?? '';
            $ts = is_int($date) ? $date : (int) strtotime((string) $date);
            $items[] = [
                'route' => '/' . $typ . '/' . $slug,
                'title' => (string) ($h['title'] ?? $slug),
                'date' => $ts ? date('Y-m-d H:i', $ts) : '',
                'ts' => $ts,
                'published' => !array_key_exists('published', $h) || (bool) $h['published'],
                'archiv' => !empty($h['archiv']),
                'perex' => (string) ($h['perex'] ?? ''),
            ];
        }
        usort($items, fn($a, $b) => $b['ts'] <=> $a['ts']);
        return ApiResponse::create(['typ' => $typ, 'items' => $items]);
    }
}
