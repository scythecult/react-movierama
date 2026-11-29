# Архитектурные решения

ADR фиксирует, почему выбрано текущее устройство. Как повторить шаги в коде, написано в [инструкциях](../guides/adding-page.md). Следствия, которые каждый день мешают работе, собраны в [ограничениях](../architecture/limitations.md).

| ADR | Решение |
| --- | --- |
| [001](001-ssr-architecture.md) | Свой SSR на Express и Vite, без Next.js |
| [002](002-state-management.md) | React Query и Zustand вместе |
| [003](003-module-organization.md) | Слои FSD на клиенте и use case на API |
| [004](004-separate-servers.md) | SSR и API — разные процессы Express |
| [005](005-vite-build.md) | Три шага сборки: клиент, SSR-бандл, esbuild серверов |
| [006](006-e2e-workers.md) | E2E в один воркер |
| [007](007-session-management.md) | Сессия в cookie, два механизма для API и для моков |
| [008](008-public-and-server-env.md) | Публичные и серверные переменные окружения |
