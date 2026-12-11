<?php
declare(strict_types=1);

namespace Grav\Plugin\Obsah;

use Grav\Common\Cache;
use Grav\Plugin\Api\Controllers\AbstractApiController;
use Grav\Plugin\Api\Response\ApiResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/** POST /obsah/mezipamet – vymaže mezipaměť Gravu (stránky, šablony, obrázky). */
class MezipametController extends AbstractApiController
{
    public function vymazat(ServerRequestInterface $request): ResponseInterface
    {
        $this->requirePermission($request, 'api.pages.write');
        Cache::clearCache('standard');
        if (function_exists('opcache_reset')) {
            @opcache_reset();
        }
        return ApiResponse::create(['ok' => true]);
    }
}
