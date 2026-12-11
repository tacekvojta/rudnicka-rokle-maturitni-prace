<?php
declare(strict_types=1);

namespace Grav\Plugin\Obsah;

use Grav\Plugin\Api\Controllers\AbstractApiController;
use Grav\Plugin\Api\Response\ApiResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * GET  /obsah/udrzba            – je web právě vypnutý (údržba)?
 * POST /obsah/udrzba {"on":bool} – vypnout / zapnout web pro návštěvníky.
 * Stav je soubor user/data/obsah/udrzba (mimo git).
 */
class UdrzbaController extends AbstractApiController
{
    public static function file(): string
    {
        return GRAV_ROOT . '/user/data/obsah/udrzba';
    }

    /** Podepsaný klíč pro náhled v administraci: „expirace.podpis“ (podpis tajným klíčem webu). */
    public static function klic(int $exp): string
    {
        return $exp . '.' . substr(hash_hmac('sha256', 'nahled|' . $exp, \Grav\Common\Security::getNonceKey()), 0, 32);
    }

    /** Ověří klíč z adresy ?_nahled=… (musí být platný a nevypršelý). */
    public static function platnyKlic(string $k): bool
    {
        $exp = (int) strtok($k, '.');
        return $exp > time() && $exp < time() + 3 * 3600 && hash_equals(self::klic($exp), $k);
    }

    /** GET /obsah/nahled – vydá klíč k náhledu webu i během údržby (jen přihlášenému, platí 2 hodiny). */
    public function nahled(ServerRequestInterface $request): ResponseInterface
    {
        $this->requirePermission($request, 'api.pages.read');
        return ApiResponse::create(['klic' => self::klic(time() + 2 * 3600)]);
    }

    public function stav(ServerRequestInterface $request): ResponseInterface
    {
        $this->requirePermission($request, 'api.pages.read');
        return ApiResponse::create(['on' => is_file(self::file()), 'since' => is_file(self::file()) ? (int) @filemtime(self::file()) : null]);
    }

    public function nastavit(ServerRequestInterface $request): ResponseInterface
    {
        $this->requirePermission($request, 'api.pages.write');
        $on = !empty($this->getRequestBody($request)['on']);
        $f = self::file();
        if ($on) {
            if (!is_dir(dirname($f))) {
                @mkdir(dirname($f), 0775, true);
            }
            @file_put_contents($f, date('c'));
        } elseif (is_file($f)) {
            @unlink($f);
        }
        return ApiResponse::create(['on' => is_file($f)]);
    }
}
