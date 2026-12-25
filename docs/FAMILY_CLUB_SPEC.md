# Спецификация семейного клуба «Умный мозг»

Статус: проектирование + первая UI-оболочка. Не считать online multiplayer готовым.
Основной экран: вкладка «Семья» и CTA на главной вместо марафонского баннера.

## Продуктовое обещание
Семья может выбрать короткую партию, понять правила за минуту, играть вместе на одном устройстве без сети либо приглашать друг друга по сети после завершения серверной реализации. В интерфейсе различать: «Играется локально», «Онлайн скоро», «В разработке». Не показывать фальшивую кнопку «Создать онлайн-комнату».

## Типы игровых сессий
1. Hot-seat/pass-and-play: одно устройство, последовательные ходы; приватная рука карт скрывается экраном передачи устройства.
2. Локальный AI: один игрок против бота, уровни сложности, доступные подсказки.
3. Online turn-based: приватная комната, короткий код, приглашения, seats, spectator, server-authoritative moves, reconnect/resume, история ходов.
4. Семейный турнир: локальная круговая таблица, команды, несколько игр, очки за раунды; онлайн-турнир — после проверки online core.
5. Кооператив: общая цель, общие подсказки, таймер по желанию, режим без проигравшего.

## Каталог
### Уже присутствуют в проекте — только локальные entry points
- Крестики-нолики (tictactoe)
- Морской бой (sea)
- Шахматы (chess)
- Шашки (checkers)
- Нарды (backgammon)

Портал запускает текущие реализации через общий Play.startFree. До аудита правил нельзя ставить «проверено/идеально». Пасьянс (solitaire) остаётся одиночной карточной игрой и не включается в multiplayer список.

### Первая локальная игра реализована
**Четыре в ряд** — первый локальный pass-and-play модуль: чистый rules engine, legal move validation, горизонтальная/вертикальная победа, новая партия и standalone bundling. Подробный аудит: `docs/game-audits/connect-four.md`. Диагонали, ничья, браузерный e2e и физические устройства ещё требуют приёмки.

### Следующая очередь
**Приоритет P1:** Домино, Лудо, Реверси, Гомоку, Точки и квадраты, Мемори, Змеи и лестницы, Манкала.

**Приоритет P2 — карточные:** Восьмёрки (Crazy Eights), Рыбалка (Go Fish), Старая дева (Old Maid), Дурак (зафиксировать вариант), Червы (Hearts), Рамми.

**Приоритет P3 — компания:** Шарады, Ассоциации, Кто я?, Рисуй и угадывай, командная викторина, кооперативные загадки, словесные цепочки.

**P4 — длинные стратегии:** Rummikub-подобная оригинальная игра, китайские шашки, Го, оригинальные семейные игры с ресурсами и торговлей. Требуют отдельного rulebook, AI и длительного playtest.

## Контракт игрового модуля
Каждая игра экспортирует:
- metadata: id, title, minPlayers, maxPlayers, recommendedAge, estimatedDuration, tags, ruleSetVersion;
- createInitialState(config, seed);
- getLegalMoves(state, playerId);
- applyMove(state, move, playerId) — чистая функция, валидирует ход;
- getCurrentPlayer(state);
- getOutcome(state) — win/loss/draw/ongoing;
- getScore(state);
- serialize/deserialize with schemaVersion;
- fixtures and deterministic tests.

UI отдельно отображает доску/руку, очередь, доступные ходы, подсказки, историю, паузу/выход. AI использует тот же rules engine и никогда не обходит getLegalMoves.

## Online protocol (будущий серверный этап)
- Room: id, inviteCode, gameId, rulesVersion, status, seats, spectators, createdAt, expiresAt.
- Match: matchId, revision, currentPlayerId, publicState, privateStateBySeat, moveLog, result.
- Move request: roomId, matchId, expectedRevision, moveId (UUID), playerId из auth session, payload.
- Сервер проверяет аутентификацию, членство в seat, очередь, revision, legal move, лимиты и завершённость игры; только затем атомарно увеличивает revision и рассылает публичные данные.
- Повтор moveId идемпотентен; старый expectedRevision отклоняется с актуальным state.
- Скрытая информация никогда не попадает в чужой client payload.
- Reconnect восстанавливает подтверждённое состояние; offline очередь ходов не считается принятой сервером до replay/validation.
- Supabase service role и секреты никогда не включать в HTML; RLS + Edge/server-side logic.

## Acceptance criteria
- Offline работает после полной загрузки приложения при выключенной сети.
- Перезагрузка не теряет сохранённую локальную партию.
- Каждый illegal move отклоняется без изменения состояния.
- Undo разрешён только в локальном режиме и по настройке; в online undo — отдельное согласие/правило.
- Reconnect не дублирует ходы и не откатывает подтверждённую ревизию.
- На мобильном все клетки/карты доступны пальцем, board не обрезается.
- Reduced-motion и доступность; контраст/цвет не единственный способ передать состояние.
- Online нельзя помечать ready без e2e теста двух независимых клиентов и server validation.


## Исследовательские источники по локальному и сетевому режиму
- [boardgame.io — Multiplayer](https://boardgame.io/documentation/multiplayer): локальный master подходит для pass-and-play; remote master синхронизирует клиентов; правила игры должны выполняться единым master.
- [Asmodee — Rules Engine](https://doc.asmodee.net/rules-engine): правила отделяются от UI/рендера, чтобы один rules engine поддерживал solo, pass-and-play и online.
- [Asmodee — Online Gaming](https://doc.asmodee.net/online-gaming): для асинхронных ходов нужны список активных партий, приглашения и уведомления; таймеры должны учитывать продолжительность партий и не бросать игроков в незавершённых матчах.
- [Unity — Turn-based Quickstart](https://docs.unity.com/en-us/multiplayer/quickstarts/turn-based-quickstart): серверная проверка каждого хода, authenticated player ID и передача обновления другим участникам.
- [Nakama — Authoritative Multiplayer](https://heroiclabs.com/docs/nakama/concepts/multiplayer/authoritative/): сервер authoritative для turn-based и real-time режимов, проверка и трансляция состояния.
- [Board Game Universe](https://boardgameuniverse.com/): ориентир по широте каталога, ботам на свободные места и запуску в браузере.
- [World of Card Games — Rules](https://worldofcardgames.com/rules): примеры карточных семейств и необходимость интерактивного обучения правилам.

## Вариант правил и интеллектуальная собственность
Названия классических игр используются как описания жанров. Для современных брендированных игр создаём оригинальные названия, правила/арт/звуки и интерфейс; не копируем тексты, код, визуальные элементы, бренд и уникальные карты/дизайн. Варианты с региональными отличиями (шашки, нарды, дурак, рамми) выбираются явно и описываются в настройках партии.
