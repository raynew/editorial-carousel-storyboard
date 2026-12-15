<?php
/** @var array{message: string, heading?: string} $_ */
?>
<div class="guest-box">
	<h2><?php p($_['heading'] ?? 'This review link isn\'t available'); ?></h2>
	<p><?php p($_['message']); ?></p>
</div>
