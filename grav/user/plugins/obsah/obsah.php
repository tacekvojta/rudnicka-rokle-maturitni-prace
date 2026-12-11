<?php
namespace Grav\Plugin;

use Grav\Common\Plugin;
use RocketTheme\Toolbox\Event\Event;
use Symfony\Component\Yaml\Yaml;

/**
 * Přímé odkazy v menu administrace: Aktuality, Závody, Tréninky.
 * Čte hlavičky stránek přímo ze složky user/pages, aby fungovalo i bez inicializace stránek.
 */
// Třída kontroleru se načte až při použití (cache tras Grav nevolá registraci tras znovu)
spl_autoload_register(static function (string $class): void {
    $prefix = 'Grav\\Plugin\\Obsah\\';
    if (str_starts_with($class, $prefix)) {
        $file = __DIR__ . '/classes/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
        if (is_file($file)) {
            require_once $file;
        }
    }
});

class ObsahPlugin extends Plugin
{
    public static function getSubscribedEvents(): array
    {
        return [
            'onApiSidebarItems' => ['onApiSidebarItems', 0],
            'onApiMenubarItems' => ['onApiMenubarItems', 0],
            'onApiContextPanels' => ['onApiContextPanels', 0],
            'onApiRegisterRoutes' => ['onApiRegisterRoutes', 0],
            'onApiBlueprintResolved' => ['onApiBlueprintResolved', 0],
            'onApiFloatingWidgets' => ['onApiFloatingWidgets', 0],
            'onApiDashboardWidgets' => ['onApiDashboardWidgets', 0],
            'onPluginsInitialized' => [['onPluginsInitialized', 0], ['udrzba', 1000], ['hlavicky', 1001]],
            'onTwigInitialized' => ['onTwigInitialized', 0],
            'onApiMediaUploaded' => ['zmensitNahrane', 0],
            'onPagesInitialized' => ['navrh', 1000],
        ];
    }

    /**
     * Živý náhled z administrace: s ?_nahled=<klíč>&_navrh=<id> se stránka vykreslí z rozepsané (neuložené) verze.
     * Koncept se dosadí přímo do stránky v seznamu stránek, takže se projeví i v kartách na Startu,
     * v Aktualitách a na Závodech. Nic se neukládá a cache se pro tento požadavek vypne.
     */
    public function navrh(): void
    {
        $id = (string) ($_GET['_navrh'] ?? '');
        if ($id === '' || PHP_SAPI === 'cli' || !\Grav\Plugin\Obsah\UdrzbaController::platnyKlic((string) ($_GET['_nahled'] ?? ''))) {
            return;
        }
        $file = \Grav\Plugin\Obsah\NahledController::soubor($id);
        if (!$file || !is_file($file) || @filemtime($file) < time() - \Grav\Plugin\Obsah\NahledController::PLATNOST) {
            return;
        }
        $d = json_decode((string) file_get_contents($file), true);
        if (!is_array($d) || !isset($d['route'])) {
            return;
        }
        $this->grav['cache']->setEnabled(false);
        if (!headers_sent()) {
            header('Cache-Control: no-store');
            header('X-Robots-Tag: noindex');
        }
        $page = $this->grav['pages']->find((string) $d['route'], true);
        if (!$page) {
            return;
        }
        if (is_array($d['header'] ?? null) && $d['header']) {
            // pole s tečkou (trat.zavreno) patří do vnořené části hlavičky; hodnota (i celý seznam) se nahradí
            $header = json_decode((string) json_encode($page->header()), true) ?: [];
            foreach ($d['header'] as $key => $val) {
                $parts = explode('.', (string) $key);
                $last = array_pop($parts);
                $ref = &$header;
                foreach ($parts as $part) {
                    if (!isset($ref[$part]) || !is_array($ref[$part])) {
                        $ref[$part] = [];
                    }
                    $ref = &$ref[$part];
                }
                $ref[$last] = $val;
                unset($ref);
            }
            $header['published'] = true; // náhled ukáže i koncept
            $page->header((object) $header);
        }
        if (is_string($d['content'] ?? null)) {
            $page->content($d['content']);
        }
        $page->published(true);
        $page->routable(true);
    }

    /**
     * Fotky nahrané v administraci (titulní fotka, plakáty, fotky v textu) se hned po nahrání zmenší
     * na nejvýš 2000 px a překomprimují; název i formát zůstanou, takže odkazy v obsahu dál fungují.
     * Velikosti pro mobil a PC z nich pak dělá šablona (funkce srcset).
     */
    public function zmensitNahrane(Event $event): void
    {
        $page = $event['page'] ?? null;
        $names = (array) ($event['filenames'] ?? []);
        if (!$page || !$names || !function_exists('imagecreatefromstring') || !method_exists($page, 'path')) {
            return;
        }
        foreach ($names as $name) {
            $file = $page->path() . '/' . basename((string) $name);
            if (is_file($file) && preg_match('/\.(jpe?g|png|webp)$/i', $file)) {
                try {
                    self::zmensit($file, 2000);
                } catch (\Throwable $e) {
                    $this->grav['log']->warning('obsah: fotku se nepodařilo zmenšit: ' . $file . ' – ' . $e->getMessage());
                }
            }
        }
    }

    public static function zmensit(string $file, int $max): void
    {
        $info = @getimagesize($file);
        if (!$info) {
            return;
        }
        [$w, $h] = $info;
        $size = filesize($file);
        $k = min(1, $max / max($w, $h));
        if ($k === 1 && $size < 1500000) {
            return; // už je dost malá
        }
        @ini_set('memory_limit', '512M');
        $im = @imagecreatefromstring(file_get_contents($file));
        if (!$im) {
            return;
        }
        // fotky z mobilu: otočení podle EXIF (při uložení by se informace ztratila)
        if ($info[2] === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
            $o = (int) (@exif_read_data($file)['Orientation'] ?? 1);
            $rot = [3 => 180, 6 => -90, 8 => 90][$o] ?? 0;
            if ($rot) {
                $im = imagerotate($im, $rot, 0);
                [$w, $h] = [imagesx($im), imagesy($im)];
            }
        }
        $nw = (int) round($w * $k);
        $nh = (int) round($h * $k);
        $out = imagecreatetruecolor($nw, $nh);
        imagealphablending($out, false);
        imagesavealpha($out, true);
        imagecopyresampled($out, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
        $tmp = $file . '.tmp';
        $ok = match ($info[2]) {
            IMAGETYPE_JPEG => imagejpeg($out, $tmp, 84),
            IMAGETYPE_PNG => imagepng($out, $tmp, 8),
            IMAGETYPE_WEBP => imagewebp($out, $tmp, 84),
            default => false,
        };
        clearstatcache();
        if ($ok && is_file($tmp) && (filesize($tmp) < $size || $k < 1)) {
            rename($tmp, $file);
        } elseif (is_file($tmp)) {
            unlink($tmp);
        }
    }

    /**
     * Administrace Grav si sama stahuje oznámení a reklamní pruhy z getgrav.org (mezipaměť platí ~30 minut).
     * Pro každý účet založíme prázdnou mezipaměť s platností do roku 2100, takže se nikdy nestahuje
     * a pruh „Grav Guard“ a podobné promo se na přehledu neukáže.
     */
    public function onPluginsInitialized(): void
    {
        if (!$this->config->get('plugins.obsah.enabled', true)) {
            return;
        }
        $user = GRAV_ROOT . '/user';
        $dir = $user . '/data/notifications';
        foreach (glob($user . '/accounts/*.yaml') ?: [] as $acc) {
            $name = basename($acc, '.yaml');
            $file = $dir . '/' . md5($name) . '_v2.yaml';
            if (is_file($file)) {
                $c = @file_get_contents($file);
                if ($c !== false && str_contains($c, 'last_checked: 4102444800')) {
                    continue;
                }
            }
            if (!is_dir($dir)) {
                @mkdir($dir, 0775, true);
            }
            $data = ['last_checked' => 4102444800, 'data' => ['top' => [], 'dashboard' => [], 'dashboard-banner' => [], 'dashboard-row' => [], 'feed' => []]];
            @file_put_contents($file, Yaml::dump($data, 4, 2));
        }
    }

    /**
     * Twig filtr |skryt_email: e-mail (i s „mailto:“) zapíše jako HTML entity.
     * Prohlížeč ho ukáže normálně, ale jednoduché roboty sbírající adresy pro spam ho nepřečtou.
     */
    public function onTwigInitialized(): void
    {
        $this->grav['twig']->twig()->addFilter(new \Twig\TwigFilter('skryt_email', static function ($s): string {
            $out = '';
            foreach (mb_str_split((string) $s) as $ch) {
                $out .= '&#' . mb_ord($ch) . ';';
            }
            return $out;
        }, ['is_safe' => ['html']]));

        // {{ srcset(medium, [480, 960, 1600]) }} → „url 480w, url 960w, …“ (WebP, nikdy se nezvětšuje)
        $this->grav['twig']->twig()->addFunction(new \Twig\TwigFunction('srcset', [self::class, 'srcset'], ['is_safe' => ['html']]));
        // {{ page.content|fotky(page) }} → fotky vložené do textu dostanou WebP velikosti pro mobil i PC
        $this->grav['twig']->twig()->addFilter(new \Twig\TwigFilter('fotky', [self::class, 'fotky'], ['is_safe' => ['html']]));
    }

    /**
     * Velikosti nahrané fotky pro atribut srcset. Grav je vyrobí při první návštěvě a uloží do /images,
     * dál se už jen posílají hotové. Šířky větší než originál se vynechají (místo nich jde originál zmenšený na WebP).
     */
    public static function srcset($medium, array $widths): string
    {
        if (!$medium instanceof \Grav\Common\Page\Medium\ImageMedium) {
            return '';
        }
        $orig = (int) $medium->get('width');
        sort($widths);
        $out = [];
        foreach ($widths as $w) {
            $w = (int) $w;
            if ($orig && $w >= $orig) {
                $out[$orig] = $medium->cropResize($orig, 10000)->format('webp')->url() . ' ' . $orig . 'w';
                break;
            }
            $out[$w] = $medium->cropResize($w, 10000)->format('webp')->url() . ' ' . $w . 'w';
        }
        return implode(', ', $out);
    }

    /**
     * Fotky v textu (aktuality, výsledky závodů): <img> s fotkou ze složky stránky dostane srcset
     * (480 / 960 / 1600 px WebP), sizes podle zvolené velikosti fotky (img-25 … img-100) a líné načítání.
     */
    public static function fotky($html, $page, string $sizes = '(max-width: 900px) calc(100vw - 40px), 760px'): string
    {
        $html = (string) $html;
        if (!$page || !str_contains($html, '<img')) {
            return $html;
        }
        $media = $page->media();
        return preg_replace_callback('/<img\b[^>]*>/i', static function (array $m) use ($media, $sizes): string {
            $tag = $m[0];
            if (stripos($tag, 'srcset=') !== false || !preg_match('/\ssrc="([^"]+)"/i', $tag, $s)) {
                return $tag;
            }
            $name = rawurldecode(basename(parse_url(html_entity_decode($s[1]), PHP_URL_PATH) ?? ''));
            $medium = $media->get($name);
            if (!$medium instanceof \Grav\Common\Page\Medium\ImageMedium || preg_match('/\.(svg|gif)$/i', $name)) {
                return $tag;
            }
            $srcset = self::srcset($medium, [480, 960, 1600]);
            $src = $medium->cropResize(min(960, (int) $medium->get('width') ?: 960), 10000)->format('webp')->url();
            $sz = $sizes;
            if (preg_match('/\bimg-(25|50|75)\b/', $tag, $c)) {
                $sz = '(max-width: 700px) calc(100vw - 40px), ' . round(760 * $c[1] / 100) . 'px';
            }
            $tag = str_replace($s[0], ' src="' . $src . '" srcset="' . $srcset . '" sizes="' . $sz . '"', $tag);
            if (stripos($tag, 'width=') === false && $medium->get('width')) {
                $tag = preg_replace('/<img\b/i', '<img width="' . $medium->get('width') . '" height="' . $medium->get('height') . '"', $tag, 1);
            }
            if (stripos($tag, 'loading=') === false) {
                $tag = preg_replace('/<img\b/i', '<img loading="lazy" decoding="async"', $tag, 1);
            }
            return $tag;
        }, $html);
    }

    /**
     * Bezpečnostní hlavičky pro veřejný web (administrace a API si řeší své).
     * CSP povoluje skripty jen z vlastního webu, mapy z OpenStreetMap a videa z YouTube.
     */
    public function hlavicky(): void
    {
        if (PHP_SAPI === 'cli' || headers_sent()) {
            return;
        }
        header_remove('X-Powered-By');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()');
        if (($_SERVER['HTTPS'] ?? '') === 'on' || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https') {
            header('Strict-Transport-Security: max-age=31536000');
        }
        $path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
        $base = rtrim((string) $this->grav['base_url_relative'], '/');
        foreach ([$this->config->get('plugins.api.route', '/api'), $this->config->get('plugins.admin2.route', '/admin')] as $r) {
            $r = $base . '/' . trim((string) $r, '/');
            if ($path === $r || str_starts_with($path, $r . '/')) {
                return;
            }
        }
        header('X-Frame-Options: SAMEORIGIN');
        header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            . "img-src 'self' data: https:; media-src 'self'; font-src 'self'; connect-src 'self'; "
            . 'frame-src https://www.openstreetmap.org https://www.youtube-nocookie.com https://www.youtube.com; '
            . "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");
    }

    /**
     * Režim údržby: když existuje soubor user/data/obsah/udrzba, návštěvníci webu dostanou stránku „Web je v údržbě“
     * (HTTP 503). Administrace, API a náhled v administraci (_nahled) zůstávají dostupné.
     */
    public function udrzba(): void
    {
        if (PHP_SAPI === 'cli' || !is_file(GRAV_ROOT . '/user/data/obsah/udrzba')) {
            return;
        }
        $path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
        $skip = [$this->config->get('plugins.api.route', '/api'), $this->config->get('plugins.admin2.route', '/admin')];
        $base = rtrim((string) $this->grav['base_url_relative'], '/');
        foreach ($skip as $r) {
            $r = $base . '/' . trim((string) $r, '/');
            if ($path === $r || str_starts_with($path, $r . '/')) {
                return;
            }
        }
        // náhled z administrace projde jen s platným podepsaným klíčem (vydává ho API /obsah/nahled)
        $nahled = isset($_GET['_nahled']) && \Grav\Plugin\Obsah\UdrzbaController::platnyKlic((string) $_GET['_nahled']);
        if ($nahled || preg_match('#\.(css|js|png|jpe?g|webp|svg|woff2?|ico|mp4|webm|pdf)$#i', $path)) {
            return;
        }
        http_response_code(503);
        header('Content-Type: text/html; charset=utf-8');
        header('Retry-After: 3600');
        header('Cache-Control: no-store');
        echo str_replace('{{BASE}}', $base, (string) file_get_contents(__DIR__ . '/udrzba.html'));
        exit;
    }

    /** Vlastní widget „Návštěvnost webu“ (graf s logem v pozadí) místo základního grafu Gravu. */
    public function onApiDashboardWidgets(Event $event): void
    {
        if (!$this->config->get('plugins.obsah.enabled', true)) {
            return;
        }
        $widgets = $event['widgets'] ?? [];
        $widgets[] = [
            'id' => 'obsah.navstevnost',
            'label' => 'Návštěvnost webu',
            'icon' => 'TrendingUp',
            'sizes' => ['lg', 'xl'],
            'defaultSize' => 'xl',
            'priority' => 95,
            'authorize' => 'api.system.read',
            'scriptUrl' => '/gpm/plugins/obsah/widget-script',
        ];
        $widgets[] = [
            'id' => 'obsah.kontakt',
            'label' => 'Kontakt na tvůrce webu',
            'icon' => 'LifeBuoy',
            'sizes' => ['sm', 'md', 'lg'],
            'defaultSize' => 'md',
            'priority' => 5,
            'scriptUrl' => '/gpm/plugins/obsah/widget-script',
        ];
        $widgets[] = [
            'id' => 'obsah.udrzba',
            'label' => 'Vypnout / zapnout web',
            'icon' => 'Power',
            'sizes' => ['sm', 'md', 'lg'],
            'defaultSize' => 'md',
            'priority' => 90,
            'authorize' => 'api.pages.write',
            'scriptUrl' => '/gpm/plugins/obsah/widget-script',
        ];
        $event['widgets'] = $widgets;
    }

    /**
     * Hlídač na pozadí jen pro editora (ne pro správce): nepustí ho na obecný seznam „Stránky“,
     * vrací ho na Aktuality / Závody. Bez plovoucího tlačítka.
     */
    public function onApiFloatingWidgets(Event $event): void
    {
        if (!$this->config->get('plugins.obsah.enabled', true)) {
            return;
        }
        $user = $event['user'] ?? null;
        if (!$user || $user->get('access.api.super') || $user->get('access.admin.super')) {
            return;
        }
        $widgets = $event['widgets'] ?? [];
        $widgets[] = [
            'id' => 'obsah-hlidac',
            'plugin' => 'obsah',
            'label' => 'Obsah',
            'icon' => 'eye',
            'priority' => 0,
            'autoLoad' => true,
            'showFab' => false,
        ];
        $event['widgets'] = $widgets;
    }

    /** Editor nevidí záložku „Zabezpečení“ (přístup ke stránce) – API ji přidává ke každé stránce. */
    public function onApiBlueprintResolved(Event $event): void
    {
        if (!$this->config->get('plugins.obsah.enabled', true) || ($event['context'] ?? '') !== 'page') {
            return;
        }
        $user = $event['user'] ?? null;
        if (!$user || $user->get('access.api.super') || $user->get('access.admin.super')) {
            return;
        }
        $strip = static function (array $fields) use (&$strip): array {
            $out = [];
            foreach ($fields as $k => $f) {
                if (is_array($f)) {
                    $n = (string) ($f['name'] ?? $k);
                    if (($f['type'] ?? '') === 'tab' && ($n === 'security' || str_ends_with($n, '.security'))) {
                        continue;
                    }
                    if (isset($f['fields']) && is_array($f['fields'])) {
                        $f['fields'] = $strip($f['fields']);
                    }
                }
                $out[$k] = $f;
            }
            return is_array($fields) && array_is_list($fields) ? array_values($out) : $out;
        };
        $event['fields'] = $strip($event['fields'] ?? []);
    }

    public function onApiSidebarItems(Event $event): void
    {
        if (!$this->config->get('plugins.obsah.enabled', true)) {
            return;
        }
        $items = $event['items'] ?? [];
        $base = GRAV_ROOT . '/user/pages';

        // Aktuality a Závody: jeden odkaz, otevře se seznam (vlastní stránka pluginu), klik na položku otevře úpravu
        $items[] = [
            'id' => 'rudnicka-aktuality',
            'plugin' => 'obsah',
            'label' => 'Aktuality',
            'icon' => 'fa-newspaper',
            'route' => '/plugin/obsah/aktuality',
            'priority' => 90,
            'authorize' => 'api.pages.read',
        ];
        $items[] = [
            'id' => 'rudnicka-zavody',
            'plugin' => 'obsah',
            'label' => 'Závody',
            'icon' => 'fa-flag-checkered',
            'route' => '/plugin/obsah/zavody',
            'priority' => 80,
            'authorize' => 'api.pages.read',
        ];
        $items[] = [
            'id' => 'rudnicka-treninky',
            'plugin' => 'obsah',
            'label' => 'Tréninky a SMX',
            'icon' => 'fa-calendar-days',
            'route' => '/pages/edit/treninky',
            'priority' => 70,
            'authorize' => 'api.pages.read',
        ];
        $items[] = [
            'id' => 'rudnicka-navod',
            'plugin' => 'obsah',
            'label' => 'Návod',
            'icon' => 'fa-circle-question',
            'route' => '/plugin/obsah/navod',
            'priority' => 60,
            'authorize' => 'api.pages.read',
        ];
        $event['items'] = $items;
    }

    public function onApiRegisterRoutes(Event $event): void
    {
        if (!$this->config->get('plugins.obsah.enabled', true)) {
            return;
        }
        $event['routes']->get('/obsah/seznam', [\Grav\Plugin\Obsah\ListController::class, 'seznam']);
        $event['routes']->get('/obsah/nahled', [\Grav\Plugin\Obsah\UdrzbaController::class, 'nahled']);
        $event['routes']->get('/obsah/nahled-pole', [\Grav\Plugin\Obsah\NahledController::class, 'pole']);
        $event['routes']->post('/obsah/nahled-zive', [\Grav\Plugin\Obsah\NahledController::class, 'ulozit']);
        $event['routes']->get('/obsah/udrzba', [\Grav\Plugin\Obsah\UdrzbaController::class, 'stav']);
        $event['routes']->post('/obsah/udrzba', [\Grav\Plugin\Obsah\UdrzbaController::class, 'nastavit']);
        $event['routes']->post('/obsah/mezipamet', [\Grav\Plugin\Obsah\MezipametController::class, 'vymazat']);
    }

    /** Panel „Náhled“ vedle formuláře stránky. */
    public function onApiContextPanels(Event $event): void
    {
        if (!$this->config->get('plugins.obsah.enabled', true)) {
            return;
        }
        $panels = $event['panels'] ?? [];
        $panels[] = [
            'id' => 'nahled',
            'plugin' => 'obsah',
            'label' => 'Živý náhled',
            'icon' => 'eye',
            'contexts' => ['pages'],
            'priority' => 100,
            'width' => 920,
            'authorize' => 'api.pages.read',
        ];
        $event['panels'] = $panels;
    }

    public function onApiMenubarItems(Event $event): void
    {
        if (!$this->config->get('plugins.obsah.enabled', true)) {
            return;
        }
        $items = $event['items'] ?? [];
        foreach ([
            ['nova-aktualita', 'Nová aktualita', 'aktualita', 100],
            ['novy-zavod', 'Nový závod', 'zavod', 95],
        ] as [$id, $label, $kind, $prio]) {
            $items[] = [
                'id' => $id,
                'plugin' => 'obsah',
                'label' => $label,
                'icon' => 'fa-plus',
                'variant' => 'primary',
                'showLabel' => true,
                'size' => 'md',
                'placement' => 'start',
                'priority' => $prio,
                'authorize' => 'api.pages.write',
                'modal' => ['component' => 'nova', 'title' => $label, 'props' => ['kind' => $kind], 'size' => 'md'],
            ];
        }
        $event['items'] = $items;
    }

    /** @return list<array{route:string,title:string,date:int,archiv:bool,slug:string}> */
    private function read(string $parentGlob, string $file): array
    {
        $out = [];
        foreach (glob($parentGlob . '/*/' . $file) ?: [] as $md) {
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
            $date = isset($h['date']) ? (is_int($h['date']) ? $h['date'] : (int) strtotime((string) $h['date'])) : 0;
            $out[] = [
                'slug' => $slug,
                'title' => (string) ($h['title'] ?? $slug),
                'date' => $date,
                'archiv' => !empty($h['archiv']),
            ];
        }
        return $out;
    }

    private function aktuality(string $base): array
    {
        $dir = glob($base . '/*aktuality')[0] ?? null;
        $children = [];
        if (!$dir) {
            return $children;
        }
        $list = $this->read($dir, 'aktualita.md');
        usort($list, fn($a, $b) => $b['date'] <=> $a['date']);
        foreach (array_slice($list, 0, 5) as $i => $p) {
            $children[] = [
                'id' => 'a' . $i . '-' . substr(preg_replace('/[^A-Za-z0-9_-]/', '', $p['slug']), 0, 40),
                'label' => date('j. n.', $p['date']) . ' · ' . mb_strimwidth($p['title'], 0, 34, '…'),
                'route' => '/pages/edit/aktuality/' . $p['slug'],
                'default' => true,
            ];
        }
        return $children;
    }

    private function zavody(string $base): array
    {
        $dir = glob($base . '/*zavody')[0] ?? null;
        $children = [];
        if (!$dir) {
            return $children;
        }
        $list = $this->read($dir, 'zavod.md');
        $up = array_values(array_filter($list, fn($p) => !$p['archiv']));
        $arch = array_values(array_filter($list, fn($p) => $p['archiv']));
        usort($up, fn($a, $b) => $a['date'] <=> $b['date']);
        usort($arch, fn($a, $b) => $b['date'] <=> $a['date']);
        $make = function (array $p, string $prefix, string $tag): array {
            return [
                'id' => $prefix . '-' . substr(preg_replace('/[^A-Za-z0-9_-]/', '', $p['slug']), 0, 40),
                'label' => $tag . date('j. n. y', $p['date']) . ' · ' . mb_strimwidth($p['title'], 0, 20, '…'),
                'route' => '/pages/edit/zavody/' . $p['slug'],
                'default' => true,
            ];
        };
        foreach ($up as $p) {
            $children[] = $make($p, 'u', '▶ ');
        }
        foreach (array_slice($arch, 0, 3) as $p) {
            $children[] = $make($p, 'r', '');
        }
        return $children;
    }
}
