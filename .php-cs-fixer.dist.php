<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later

require_once './vendor/autoload.php';

use Nextcloud\CodingStandard\Config;

$config = new Config();
$config
	->getFinder()
	->ignoreVCSIgnored(true)
	->notPath('build')
	->notPath('node_modules')
	->notPath('vendor')
	->in(__DIR__ . '/lib')
	->in(__DIR__ . '/tests');
return $config;
