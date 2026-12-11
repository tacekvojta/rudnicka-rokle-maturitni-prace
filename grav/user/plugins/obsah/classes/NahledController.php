<?php
declare(strict_types=1);

namespace Grav\Plugin\Obsah;

use Grav\Common\Grav;
use Grav\Plugin\Api\Controllers\AbstractApiController;
use Grav\Plugin\Api\Response\ApiResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Symfony\Component\Yaml\Yaml;

/**
 * Živý náhled v administraci (neuložené změny).
 *
 * GET  /obsah/nahled-pole?template=aktualita – pole formuláře z blueprintu šablony (název, popisek, typ, možnosti),
 *      podle kterých panel náhledu čte rozepsaný formulář.
 * POST /obsah/nahled-zive {route, header, content} – uloží rozepsanou verzi jako dočasný koncept
 *      (user/data/obsah/nahled, mimo web, maže se po 6 hodinách) a vrátí jeho id.
 *      Web pak s ?_nahled=<klíč>&_navrh=<id> vykreslí stránku z konceptu místo uložené verze (ObsahPlugin::navrh).
 */
class NahledController extends AbstractApiController
{
    public const PLATNOST = 6 * 3600;

    public static function dir(): string
    {
        return GRAV_ROOT . '/user/data/obsah/nahled';
    }

    /** Cesta ke konceptu podle id; null, když id nemá správný tvar. */
    public static function soubor(string $id): ?string
    {
        return preg_match('/^[a-f0-9]{24}$/', $id) ? self::dir() . '/' . $id . '.json' : null;
    }

    public function pole(ServerRequestInterface $request): ResponseInterface
    {
        $this->requirePermission($request, 'api.pages.read');
        $template = (string) ($request->getQueryParams()['template'] ?? '');
        if (!preg_match('/^[a-z0-9_-]+$/i', $template)) {
            return ApiResponse::create(['pole' => []]);
        }
        $file = Grav::instance()['locator']->findResource('theme://blueprints/' . $template . '.yaml');
        if (!$file || !is_file($file)) {
            return ApiResponse::create(['pole' => []]);
        }
        try {
            $bp = Yaml::parse((string) file_get_contents($file));
        } catch (\Throwable) {
            return ApiResponse::create(['pole' => []]);
        }
        $out = [];
        $walk = static function (array $fields) use (&$walk, &$out): void {
            foreach ($fields as $key => $f) {
                if (!is_array($f)) {
                    continue;
                }
                $name = (string) ($f['name'] ?? $key);
                $type = (string) ($f['type'] ?? 'text');
                if (in_array($type, ['tabs', 'tab', 'section', 'fieldset', 'columns', 'column'], true)) {
                    $walk((array) ($f['fields'] ?? []));
                    continue;
                }
                if ($name !== 'content' && !str_starts_with($name, 'header.')) {
                    continue;
                }
                $p = [
                    'name' => $name === 'content' ? 'content' : substr($name, 7),
                    'label' => (string) ($f['label'] ?? ''),
                    'type' => $type,
                ];
                if (isset($f['options']) && is_array($f['options'])) {
                    $p['options'] = array_map(static fn($k, $v) => ['value' => (string) $k, 'label' => (string) $v], array_keys($f['options']), $f['options']);
                }
                if (array_key_exists('default', $f)) {
                    $p['default'] = $f['default'];
                }
                if (($f['validate']['type'] ?? '') === 'bool') {
                    $p['bool'] = true;
                }
                if ($type === 'list' && isset($f['fields']) && is_array($f['fields'])) {
                    $p['sub'] = [];
                    foreach ($f['fields'] as $sk => $sf) {
                        $p['sub'][] = ltrim((string) (is_array($sf) && isset($sf['name']) ? $sf['name'] : $sk), '.');
                    }
                }
                if ($p['label'] !== '') {
                    $out[] = $p;
                }
            }
        };
        $walk((array) ($bp['form']['fields'] ?? []));
        return ApiResponse::create(['pole' => $out]);
    }

    public function ulozit(ServerRequestInterface $request): ResponseInterface
    {
        $this->requirePermission($request, 'api.pages.read');
        $body = $this->getRequestBody($request);
        $route = '/' . trim((string) ($body['route'] ?? ''), '/');
        $header = $body['header'] ?? [];
        $content = $body['content'] ?? null;
        if (!is_array($header) || (!is_string($content) && $content !== null) || strlen((string) json_encode($body)) > 2_000_000) {
            return ApiResponse::create(['error' => 'neplatná data'], 400);
        }
        $user = (string) $this->getUser($request)->username;
        $id = substr(hash_hmac('sha256', 'navrh|' . $user . '|' . $route, \Grav\Common\Security::getNonceKey()), 0, 24);

        $dir = self::dir();
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
            @file_put_contents($dir . '/.htaccess', "Require all denied\n");
        }
        foreach (glob($dir . '/*.json') ?: [] as $old) {
            if (@filemtime($old) < time() - self::PLATNOST) {
                @unlink($old);
            }
        }
        $ok = @file_put_contents(self::soubor($id), json_encode(
            ['route' => $route, 'header' => $header, 'content' => $content, 'user' => $user, 't' => time()],
            JSON_UNESCAPED_UNICODE
        ));
        if ($ok === false) {
            return ApiResponse::create(['error' => 'koncept se nepodařilo uložit'], 500);
        }
        return ApiResponse::create(['id' => $id, 'klic' => UdrzbaController::klic(time() + 2 * 3600)]);
    }
}
