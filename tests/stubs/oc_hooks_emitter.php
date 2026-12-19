<?php

declare(strict_types=1);

// SPDX-License-Identifier: AGPL-3.0-or-later
// For Psalm and the unit tests: nextcloud/ocp refers to this server class without shipping it.

namespace OC\Hooks;

interface Emitter {
	public function listen($scope, $method, callable $callback);

	public function removeListener($scope = null, $method = null, ?callable $callback = null);
}
