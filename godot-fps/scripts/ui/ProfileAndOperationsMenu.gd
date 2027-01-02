extends CanvasLayer
class_name BlackTideProfileOperationsMenu
const ThemeHelper = preload("res://scripts/ui/ThemeHelper.gd")

var panel: PanelContainer
var body: VBoxContainer
var active_page := "profile"
var selected_card_rarity := "common"
var selected_bank_tab := "overview"

func _ready() -> void:
    layer = 95
    _build_shell()
    ThemeHelper.apply_to_screen(self)
    var clan_system := _clans()
    if clan_system:
        clan_system.clan_message_received.connect(_on_clan_message)
    visible = false

func open_page(page: String) -> void:
    active_page = page
    visible = true
    _refresh()

func _build_shell() -> void:
    var shade := ColorRect.new()
    shade.color = Color(0.005, 0.012, 0.022, 0.82)
    shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    add_child(shade)
    panel = PanelContainer.new()
    panel.anchor_left = 0.0
    panel.anchor_top = 0.0
    panel.anchor_right = 1.0
    panel.anchor_bottom = 1.0
    panel.offset_left = 0
    panel.offset_top = 0
    panel.offset_right = 0
    panel.offset_bottom = 0
    var style := StyleBoxFlat.new()
    style.bg_color = Color(0.025, 0.055, 0.085, 0.98)
    style.border_color = Color(0.12, 0.58, 0.74, 0.95)
    style.set_border_width_all(2)
    style.set_corner_radius_all(18)
    panel.add_theme_stylebox_override("panel", style)
    add_child(panel)
    var root := VBoxContainer.new()
    root.add_theme_constant_override("separation", 10)
    panel.add_child(root)
    var header := HBoxContainer.new()
    root.add_child(header)
    var title := Label.new()
    title.text = "BLACK TIDE  /  ЭКСКЛЮЗИВНЫЙ ОПЕРАТИВНЫЙ ЭКРАН"
    title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    title.add_theme_font_size_override("font_size", 22)
    header.add_child(title)
    var close := Button.new()
    close.pressed.connect(_play_tactical_ui_audio)
    close.text = "ЗАКРЫТЬ"
    close.pressed.connect(func(): visible = false)
    header.add_child(close)
    var tabs := GridContainer.new()
    tabs.columns = 4
    tabs.add_theme_constant_override("h_separation", 7)
    tabs.add_theme_constant_override("v_separation", 7)
    root.add_child(tabs)
    for entry in [["profile","ПРОФИЛЬ"],["stats","СТАТИСТИКА"],["rating","РЕЙТИНГ"],["contracts","КОНТРАКТЫ"],["events","СОБЫТИЯ"],["friends","ДРУЗЬЯ / КЛАНЫ"],["equipment","ЭКИПИРОВКА"],["store","БАНК / КЕЙСЫ"]]:
        var button := Button.new()
        button.text = entry[1]
        button.pressed.connect(_play_tactical_ui_audio)
        button.pressed.connect(open_page.bind(str(entry[0])))
        tabs.add_child(button)
    var scroll := ScrollContainer.new()
    scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
    scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    root.add_child(scroll)
    body = VBoxContainer.new()
    body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    body.add_theme_constant_override("separation", 9)
    scroll.add_child(body)
    _style_descendants(self)

func _refresh() -> void:
    if not is_instance_valid(body):
        return
    for child in body.get_children():
        child.queue_free()
    match active_page:
        "profile": _profile_page()
        "stats": _stats_page()
        "rating": _rating_page()
        "contracts": _contracts_page()
        "events": _events_page()
        "friends": _friends_page()
        "equipment": _equipment_page()
        "cards": _cards_page()
        "medals": _medals_page()
        "store": _store_page()
        _: _profile_page()
    _style_descendants(body)

func _style_descendants(parent: Node) -> void:
    for child in parent.get_children():
        if child is Button:
            var button := child as Button
            var normal := StyleBoxFlat.new()
            normal.bg_color = Color(0.025, 0.075, 0.11, 0.68)
            normal.border_color = Color(0.15, 0.72, 0.82, 0.72)
            normal.set_border_width_all(1)
            normal.set_corner_radius_all(17)
            normal.content_margin_left = 12
            normal.content_margin_right = 12
            normal.content_margin_top = 8
            normal.content_margin_bottom = 8
            var hover := normal.duplicate() as StyleBoxFlat
            hover.bg_color = Color(0.04, 0.19, 0.25, 0.94)
            hover.border_color = Color(0.25, 0.86, 0.92, 1.0)
            var pressed := normal.duplicate() as StyleBoxFlat
            pressed.bg_color = Color(0.08, 0.24, 0.29, 0.96)
            pressed.border_color = Color(0.96, 0.62, 0.25, 1.0)
            button.add_theme_stylebox_override("normal", normal)
            button.add_theme_stylebox_override("hover", hover)
            button.add_theme_stylebox_override("pressed", pressed)
            button.add_theme_color_override("font_color", Color("#edf5f7"))
            button.add_theme_color_override("font_hover_color", Color("#25c7d9"))
        if child.get_child_count() > 0:
            _style_descendants(child)

func _progression() -> Node:
    return get_node_or_null("/root/BlackTide/ProgressionSystem")

func _store() -> Node:
    return get_node_or_null("/root/BlackTide/StoreSystem")

func _clans() -> Node:
    return get_node_or_null("/root/BlackTide/ClanAndLeaderboardSystem")

func _label(value: String, size: int = 17) -> void:
    var label := Label.new()
    label.text = value
    label.add_theme_font_size_override("font_size", size)
    label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
    body.add_child(label)

func _section(value: String) -> void:
    _label(value, 20)

func _profile_page() -> void:
    var progression := _progression()
    var state := get_node_or_null("/root/BlackTide/StoreSystem")
    if progression == null:
        _label("Профиль прогресса пока недоступен.")
        return
    var stats: Dictionary = progression.stats
    var kills := int(stats.get("kills", 0))
    var deaths := int(stats.get("deaths", 0))
    var wins := int(stats.get("wins", 0))
    var losses := int(stats.get("losses", 0))
    var headshots := int(stats.get("headshots", 0))
    var assists := int(stats.get("assists", 0))
    var matches := wins + losses
    var kd := float(kills) / maxf(1.0, float(deaths))
    var wl := float(wins) / maxf(1.0, float(losses))
    var banner := PanelContainer.new()
    banner.name = "ProfileIdentityBanner"
    banner.custom_minimum_size = Vector2(0, 112)
    var banner_style := StyleBoxFlat.new()
    banner_style.bg_color = Color("#102b3b")
    banner_style.border_color = Color("#25c7d9")
    banner_style.set_border_width_all(2)
    banner_style.set_corner_radius_all(14)
    banner.add_theme_stylebox_override("panel", banner_style)
    body.add_child(banner)
    var identity := HBoxContainer.new()
    identity.add_theme_constant_override("separation", 18)
    banner.add_child(identity)
    var avatar := Label.new()
    avatar.text = "BT"
    avatar.custom_minimum_size = Vector2(92, 82)
    avatar.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    avatar.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
    avatar.add_theme_font_size_override("font_size", 34)
    avatar.add_theme_color_override("font_color", Color("#f3a544"))
    identity.add_child(avatar)
    var identity_text := VBoxContainer.new()
    identity_text.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    identity.add_child(identity_text)
    var nickname := Label.new()
    nickname.text = "ОПЕРАТОР  /  BLACK TIDE"
    nickname.add_theme_font_size_override("font_size", 23)
    identity_text.add_child(nickname)
    var id_label := Label.new()
    id_label.text = "PLAYER ID  " + _player_id() + "  •  ЛИГА РЕКРУТ"
    id_label.add_theme_font_size_override("font_size", 15)
    id_label.add_theme_color_override("font_color", Color("#25c7d9"))
    identity_text.add_child(id_label)
    var level_label := Label.new()
    level_label.text = "УРОВЕНЬ %d  •  XP %d  •  ВИТРИНА ОРУЖИЯ: BT-AR01" % [int(progression.level), int(progression.xp)]
    level_label.add_theme_font_size_override("font_size", 15)
    identity_text.add_child(level_label)
    var ratios := HBoxContainer.new()
    ratios.add_theme_constant_override("separation", 12)
    body.add_child(ratios)
    _profile_metric(ratios, "K/D", "%.2f" % kd, "УСТРАНЕНИЯ / ПОТЕРИ")
    _profile_metric(ratios, "W/L", "%.2f" % wl, "ПОБЕДЫ / ПОРАЖЕНИЯ")
    var stats_title := Label.new()
    stats_title.text = "БОЕВАЯ СТАТИСТИКА"
    stats_title.add_theme_font_size_override("font_size", 20)
    stats_title.add_theme_color_override("font_color", Color("#25c7d9"))
    body.add_child(stats_title)
    var grid := GridContainer.new()
    grid.columns = 4
    grid.add_theme_constant_override("h_separation", 10)
    grid.add_theme_constant_override("v_separation", 10)
    body.add_child(grid)
    for metric in [["ВСЕГО БОЁВ",str(matches)],["ПОБЕДЫ",str(wins)],["ПОРАЖЕНИЯ",str(losses)],["УБИЙСТВА",str(kills)],["В ГОЛОВУ",str(headshots)],["АССИСТЫ",str(assists)],["ЛУЧШИЙ СЧЁТ",str(int(stats.get("best_score",0)))],["МАКС. УБИЙСТВ",str(int(stats.get("max_kills",0)))]]:
        _profile_metric(grid, str(metric[0]), str(metric[1]), "BLACK TIDE")
    var actions := HBoxContainer.new()
    actions.add_theme_constant_override("separation", 12)
    body.add_child(actions)
    var medals := Button.new()
    medals.text = "ОРДЕНА"
    medals.custom_minimum_size = Vector2(180, 52)
    medals.pressed.connect(func(): open_page("medals"))
    actions.add_child(medals)
    var achievements := Button.new()
    achievements.text = "ДОСТИЖЕНИЯ"
    achievements.custom_minimum_size = Vector2(210, 52)
    achievements.pressed.connect(func(): open_page("events"))
    actions.add_child(achievements)
    var business_card_button := Button.new()
    business_card_button.text = "ВИЗИТКА"
    business_card_button.custom_minimum_size = Vector2(180, 52)
    business_card_button.pressed.connect(func(): open_page("cards"))
    actions.add_child(business_card_button)
    if state:
        _label("CREDITS %d  •  GOLD %d" % [int(state.credits), int(state.gold)], 15)

func _stats_page() -> void:
    var progression := _progression()
    if progression == null:
        _label("Боевая аналитика пока недоступна.")
        return
    var stats: Dictionary = progression.get("stats")
    var header := Label.new()
    header.name = "StatisticsPageHeader"
    header.text = "БОЕВАЯ АНАЛИТИКА  /  BLACK TIDE"
    header.add_theme_font_size_override("font_size", 23)
    header.add_theme_color_override("font_color", Color("#25c7d9"))
    body.add_child(header)
    var kills := int(stats.get("kills", 0))
    var deaths := int(stats.get("deaths", 0))
    var wins := int(stats.get("wins", 0))
    var losses := int(stats.get("losses", 0))
    var matches := int(stats.get("matches_played", wins + losses))
    var grid := GridContainer.new()
    grid.name = "StatisticsMetricGrid"
    grid.columns = 3
    grid.add_theme_constant_override("h_separation", 10)
    grid.add_theme_constant_override("v_separation", 10)
    body.add_child(grid)
    _profile_metric(grid, "УБИЙСТВА", str(kills), "Всего устранений")
    _profile_metric(grid, "СМЕРТИ", str(deaths), "Потери оператора")
    _profile_metric(grid, "K/D", "%.2f" % (float(kills) / maxf(1.0, float(deaths))), "Соотношение")
    _profile_metric(grid, "ПОБЕДЫ", str(wins), "Завершённые матчи")
    _profile_metric(grid, "ПОРАЖЕНИЯ", str(losses), "Завершённые матчи")
    _profile_metric(grid, "ВИНРЕЙТ", "%.1f%%" % (100.0 * float(wins) / maxf(1.0, float(matches))), "Доля побед")
    _profile_metric(grid, "ХЕДШОТЫ", str(stats.get("headshots", 0)), "Попадания в голову")
    _profile_metric(grid, "АССИСТЫ", str(stats.get("assists", 0)), "Помощь отряду")
    _profile_metric(grid, "ДОМИНАЦИИ", str(stats.get("dominations", 0)), "Серии превосходства")
    _profile_metric(grid, "САМОУБИЙСТВА", str(stats.get("suicides", 0)), "Учтённые случаи")
    _profile_metric(grid, "ЛУЧШИЙ СЧЁТ", str(stats.get("best_score", 0)), "Личный рекорд")
    _profile_metric(grid, "МАКС. УБИЙСТВ", str(stats.get("max_kills", 0)), "За один матч")
    var played := int(stats.get("play_time_seconds", 0))
    _section("ВРЕМЯ В ИГРЕ  •  %d ч %02d мин" % [played / 3600, (played % 3600) / 60])
    _section("УБИЙСТВА ПО КЛАССАМ ОРУЖИЯ")
    var weapon_kills: Dictionary = stats.get("weapon_kills", {})
    if weapon_kills.is_empty():
        _label("Данные появятся после первых подтверждённых устранений.")
    else:
        var weapon_keys: Array = weapon_kills.keys()
        weapon_keys.sort()
        for weapon_key in weapon_keys:
            _label("%s  •  %d" % [str(weapon_key).to_upper(), int(weapon_kills[weapon_key])], 15)
    _section("ЛЮБИМЫЕ КАРТЫ")
    var favorite_maps: Dictionary = stats.get("favorite_maps", {})
    if favorite_maps.is_empty():
        _label("Пока нет завершённых матчей.")
    else:
        var map_keys: Array = favorite_maps.keys()
        map_keys.sort_custom(func(a, b): return int(favorite_maps[a]) > int(favorite_maps[b]))
        for map_key in map_keys:
            _label("%s  •  %d матч(ей)" % [str(map_key).to_upper(), int(favorite_maps[map_key])], 15)
    _section("ИСТОРИЯ ПОСЛЕДНИХ МАТЧЕЙ")
    var history: Array = stats.get("match_history", [])
    if history.is_empty():
        _label("История будет заполняться после завершения матчей.")
    else:
        for entry in history.slice(0, 12):
            _label("%s  •  %s  •  %d убийств  •  счёт %d" % [str(entry.get("result", "—")), str(entry.get("map", "—")).to_upper(), int(entry.get("kills", 0)), int(entry.get("score", 0))], 14)

func _profile_metric(parent: Control, heading: String, value: String, note: String) -> void:
    var card := PanelContainer.new()
    card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
    var style := StyleBoxFlat.new()
    style.bg_color = Color("#0d2231")
    style.border_color = Color("#28596b")
    style.set_border_width_all(1)
    style.set_corner_radius_all(10)
    if heading in ["K/D", "W/L"]:
        card.custom_minimum_size = Vector2(0, 126)
        style.set_corner_radius_all(64)
    card.add_theme_stylebox_override("panel", style)
    parent.add_child(card)
    var content := VBoxContainer.new()
    if heading in ["K/D", "W/L"]:
        content.alignment = BoxContainer.ALIGNMENT_CENTER
    content.add_theme_constant_override("separation", 3)
    card.add_child(content)
    var title := Label.new()
    title.text = heading
    title.add_theme_font_size_override("font_size", 13)
    title.add_theme_color_override("font_color", Color("#25c7d9"))
    content.add_child(title)
    var number := Label.new()
    number.text = value
    number.add_theme_font_size_override("font_size", 25)
    number.add_theme_color_override("font_color", Color("#edf5f7"))
    content.add_child(number)
    var detail := Label.new()
    detail.text = note
    detail.add_theme_font_size_override("font_size", 10)
    detail.add_theme_color_override("font_color", Color("#9bb0bd"))
    content.add_child(detail)

func _rating_page() -> void:
    _section("ГЛОБАЛЬНЫЙ РЕЙТИНГ • TOP 100")
    var clans := _clans()
    if clans == null:
        _label("Облачный рейтинг недоступен. Показаны сохранённые локальные данные.")
        return
    var refresh := Button.new()
    refresh.text = "ОБНОВИТЬ РЕЙТИНГ"
    refresh.pressed.connect(func():
        await clans.fetch_top100()
        _refresh()
    )
    body.add_child(refresh)
    if clans.leaderboard.is_empty():
        _label("Пока нет опубликованных результатов. Локальная таблица появится после первых матчей.")
    else:
        var rank := 1
        for row in clans.leaderboard:
            if rank > 100:
                break
            var player_name := str(row.get("display_name",row.get("player_id","ОПЕРАТОР")))
            _label("%03d  %s  •  %d кубков  •  побед %d  •  убийств %d" % [rank,player_name,int(row.get("cups",0)),int(row.get("wins",0)),int(row.get("kills",0))],15)
            rank += 1
    var progression := _progression()
    var wins := int(progression.stats.get("wins",0)) if progression else 0
    _label("Локальная статистика: %d побед • предварительная лига Рекрут" % wins,13)

func _contracts_page() -> void:
    _section("АКТИВНЫЕ КОНТРАКТЫ")
    var progression := _progression()
    if progression == null:
        _label("Система контрактов недоступна.")
        return
    for contract in progression.get_contracts():
        var row := VBoxContainer.new()
        body.add_child(row)
        var title := Label.new()
        title.text = str(contract.title)
        row.add_child(title)
        var progress := ProgressBar.new()
        progress.max_value = int(contract.target)
        progress.value = int(contract.progress)
        row.add_child(progress)
        var action := Button.new()
        action.text = "ПОЛУЧЕНО" if bool(contract.claimed) else ("ЗАБРАТЬ " + str(contract.reward) + " CREDITS" if int(contract.progress) >= int(contract.target) else "%d / %d" % [int(contract.progress), int(contract.target)])
        action.disabled = bool(contract.claimed) or int(contract.progress) < int(contract.target)
        action.pressed.connect(_claim_contract.bind(progression, str(contract.id)))
        row.add_child(action)

func _events_page() -> void:
    _section("СЕЗОН 01 • ЕЖЕДНЕВНЫЕ И НЕДЕЛЬНЫЕ ЗАДАНИЯ")
    var season := get_node_or_null("/root/BlackTide/SeasonEventManager")
    if season == null:
        _label("Сезонные задания недоступны.")
        return
    _label("Уровень сезона %d • XP %d" % [season.get_season_level(),int(season.season_xp)],16)
    for task in season.get_tasks():
        var row := VBoxContainer.new()
        body.add_child(row)
        var label := Label.new()
        label.text = "%s • %s • %d / %d" % [str(task.period).to_upper(),str(task.title),int(task.progress),int(task.target)]
        row.add_child(label)
        var progress := ProgressBar.new()
        progress.max_value = int(task.target)
        progress.value = int(task.progress)
        row.add_child(progress)
        var claim := Button.new()
        claim.text = "ПОЛУЧЕНО" if bool(task.claimed) else ("ЗАБРАТЬ %d CREDITS + %d ЖЕТОН(А)" % [int(task.credits),int(task.tokens)])
        claim.disabled = bool(task.claimed) or int(task.progress) < int(task.target)
        claim.pressed.connect(_claim_season_task.bind(season,str(task.id)))
        row.add_child(claim)
    _section("ЭКСКЛЮЗИВНЫЕ НАГРАДЫ СЕЗОНА")
    for reward in season.get_season_rewards():
        var button := Button.new()
        button.text = "УРОВЕНЬ %d • %s" % [int(reward.level),str(reward.item)]
        button.disabled = season.season_claimed.has(str(reward.id)) or season.get_season_level() < int(reward.level)
        button.pressed.connect(func():
            season.claim_season_reward(str(reward.id))
            _refresh()
        )
        body.add_child(button)

func _friends_page() -> void:
    _section("КЛАНЫ • ДРУЗЬЯ • ОТРЯД")
    var clans := _clans()
    if clans == null:
        _label("Клановая система недоступна.")
        return
    if clans.clan.is_empty():
        _label("Вы пока не состоите в клане.")
        var clan_name_input := LineEdit.new()
        clan_name_input.placeholder_text = "Название клана (3–32 символа)"
        body.add_child(clan_name_input)
        var clan_tag_input := LineEdit.new()
        clan_tag_input.placeholder_text = "Тег 2–5 символов A–Z / 0–9"
        body.add_child(clan_tag_input)
        var clan_emblem_input := LineEdit.new()
        clan_emblem_input.text = "shield"
        clan_emblem_input.placeholder_text = "ID эмблемы"
        body.add_child(clan_emblem_input)
        var create := Button.new()
        create.text = "СОЗДАТЬ КЛАН"
        create.pressed.connect(func(): _create_clan(clans,clan_name_input.text,clan_tag_input.text,clan_emblem_input.text))
        body.add_child(create)
    else:
        _label("Клан [%s]  •  %s  •  %d кубков" % [str(clans.clan.get("tag","BT")),str(clans.clan.get("name","BLACK TIDE")),int(clans.clan.get("cups",0))])
        var chat_input := LineEdit.new()
        chat_input.placeholder_text = "Сообщение в клановый чат"
        body.add_child(chat_input)
        var send := Button.new()
        send.text = "ОТПРАВИТЬ В КЛАНОВЫЙ ЧАТ"
        send.pressed.connect(func(): _send_clan_chat(clans,chat_input))
        body.add_child(send)
        var history := Button.new()
        history.text = "ПОКАЗАТЬ ИСТОРИЮ ЧАТА"
        history.pressed.connect(func(): _load_clan_history(clans))
        body.add_child(history)
    _section("ПОИСК КЛАНА")
    var search_input := LineEdit.new()
    search_input.placeholder_text = "Название или тег клана"
    body.add_child(search_input)
    var search_button := Button.new()
    search_button.text = "НАЙТИ КЛАНЫ"
    search_button.pressed.connect(func(): _search_clans(clans,search_input.text))
    body.add_child(search_button)
    _section("ДОБАВИТЬ ДРУГА ПО PLAYER ID")
    var friend_input := LineEdit.new()
    friend_input.placeholder_text = "PLAYER ID"
    body.add_child(friend_input)
    var friend_button := Button.new()
    friend_button.text = "ОТПРАВИТЬ ЗАПРОС В ДРУЗЬЯ"
    friend_button.pressed.connect(func(): _add_friend(clans,friend_input.text,friend_button))
    body.add_child(friend_button)
    var invite_button := Button.new()
    invite_button.text = "ПРИГЛАСИТЬ ДРУГА В ТЕКУЩУЮ КОМНАТУ"
    invite_button.pressed.connect(func(): _invite_friend(clans,friend_input.text,invite_button))
    body.add_child(invite_button)
    var squad_battle := Button.new()
    squad_battle.name = "ClanSquadBattle5v5"
    squad_battle.text = "БОЙ ОТРЯДОМ  /  СОЗДАТЬ ЛОББИ 5×5"
    squad_battle.pressed.connect(func(): _create_squad_battle(clans, squad_battle))
    body.add_child(squad_battle)
    _section("КЛАНОВЫЕ ЧЕРТЕЖИ")
    if clans.clan.is_empty():
        _label("Вступите в клан, чтобы создавать запросы и жертвовать чертежи.", 13)
    else:
        _label("НУЖНЫ ЧЕРТЕЖИ!  •  ЧЕРТЁЖ СЕЗОНА 01", 16)
        var blueprint_quantity := SpinBox.new()
        blueprint_quantity.min_value = 1
        blueprint_quantity.max_value = 10
        blueprint_quantity.value = 1
        body.add_child(blueprint_quantity)
        var request_blueprint := Button.new()
        request_blueprint.text = "НУЖНЫ ЧЕРТЕЖИ!"
        request_blueprint.pressed.connect(func(): _request_clan_blueprint(clans, int(blueprint_quantity.value)))
        body.add_child(request_blueprint)
        var refresh_blueprints := Button.new()
        refresh_blueprints.text = "ОБНОВИТЬ ЗАПРОСЫ И СВОЙ ЗАПАС"
        refresh_blueprints.pressed.connect(func(): _load_clan_blueprints(clans))
        body.add_child(refresh_blueprints)
    var inbox_button := Button.new()
    inbox_button.text = "ОБНОВИТЬ ЗАПРОСЫ И ПРИГЛАШЕНИЯ"
    inbox_button.pressed.connect(func(): _load_friend_inbox(clans))
    body.add_child(inbox_button)
    _label("Дружба и приглашения сохраняются в Supabase; доступ к отряду проверяется по принятой дружбе.",13)

func _request_clan_blueprint(clans: Node, quantity: int) -> void:
    var ok: bool = await clans.request_clan_blueprint_cloud("bt_blueprint_season01", quantity)
    if not ok:
        _label("Запрос не создан: нужен активный клан и подключение к серверу.", 13)
        return
    await _load_clan_blueprints(clans)

func _load_clan_blueprints(clans: Node) -> void:
    var snapshot: Dictionary = await clans.fetch_clan_blueprint_snapshot()
    if not bool(snapshot.get("ok", false)):
        _label("Не удалось загрузить склад чертежей.", 13)
        return
    _refresh()
    _section("НУЖНЫ ЧЕРТЕЖИ!  /  СКЛАД КЛАНА")
    var inventory: Array = snapshot.get("inventory", [])
    var owned_quantity := 0
    for item in inventory:
        if item is Dictionary and str(item.get("blueprint_id", "")) == "bt_blueprint_season01":
            owned_quantity = int(item.get("quantity", 0))
    _label("ЧЕРТЁЖЕЙ СЕЗОНА 01 НА ВАШЕМ СЧЁТУ: %d" % owned_quantity, 14)
    var requests: Array = snapshot.get("requests", [])
    if requests.is_empty():
        _label("Открытых запросов пока нет.", 13)
        return
    for request in requests:
        if not request is Dictionary:
            continue
        var remaining := maxi(0, int(request.get("quantity_requested", 0)) - int(request.get("quantity_fulfilled", 0)))
        var requester := str(request.get("requester_id", "ОПЕРАТОР"))
        var own_request := requester == str(clans.get("cloud_user_id"))
        var donate := Button.new()
        donate.text = "ЗАПРОС  •  %s  •  ОСТАЛОСЬ %d  •  ПОЖЕРТВОВАТЬ 1" % [requester.left(8), remaining]
        donate.disabled = own_request or owned_quantity <= 0 or remaining <= 0
        donate.pressed.connect(_donate_clan_blueprint.bind(clans, str(request.get("id", "")), 1))
        body.add_child(donate)

func _donate_clan_blueprint(clans: Node, request_id: String, quantity: int) -> void:
    var ok: bool = await clans.donate_clan_blueprint_cloud(request_id, quantity)
    if not ok:
        _label("Пожертвование не выполнено: проверьте запас чертежей и доступность запроса.", 13)
        return
    await _load_clan_blueprints(clans)

func _create_clan(clans: Node, clan_name: String, clan_tag: String, emblem_id: String) -> void:
    var ok: bool = await clans.create_clan_cloud(clan_name.strip_edges(),clan_tag.strip_edges(),emblem_id.strip_edges())
    if not ok:
        _label("Не удалось создать клан: проверьте авторизацию или подключение.")
    _refresh()

func _search_clans(clans: Node, query: String) -> void:
    var rows: Array[Dictionary] = await clans.search_clans_cloud(query)
    _refresh()
    _section("РЕЗУЛЬТАТЫ ПОИСКА")
    for item in rows:
        var join := Button.new()
        join.text = "[%s] %s • %d кубков • ВСТУПИТЬ" % [str(item.get("tag","")),str(item.get("name","")),int(item.get("cups",0))]
        join.pressed.connect(func(): _join_clan(clans,str(item.get("id",""))))
        body.add_child(join)
    if rows.is_empty():
        _label("Совпадений нет.")

func _join_clan(clans: Node, clan_id: String) -> void:
    await clans.join_clan_cloud(clan_id)
    _refresh()

func _add_friend(clans: Node, player_id_value: String, button: Button) -> void:
    var ok: bool = await clans.add_friend_cloud(player_id_value.strip_edges())
    button.text = "ЗАПРОС ОТПРАВЛЕН" if ok else "PLAYER ID НЕ НАЙДЕН / ОШИБКА"
    button.disabled = ok

func _send_clan_chat(clans: Node, input: LineEdit) -> void:
    if await clans.send_clan_message(input.text):
        input.clear()
    else:
        _label("Сообщение не отправлено. Проверьте членство в клане и сеть.")

func _open_gear_inspection_studio() -> void:
    var studio_script = preload("res://scripts/ui/GearInspectionStudio3D.gd")
    var studio := studio_script.new()
    studio.name = "GearInspectionStudio3D"
    add_child(studio)

func _equipment_page() -> void:
    _section("ЭКИПИРОВКА ОПЕРАТОРА")
    var studio_button := Button.new()
    studio_button.name = "OpenGearInspectionStudio"
    studio_button.text = "ОТКРЫТЬ 3D-СТУДИЮ СНАРЯЖЕНИЯ"
    studio_button.custom_minimum_size = Vector2(0, 58)
    studio_button.pressed.connect(_open_gear_inspection_studio)
    body.add_child(studio_button)
    var store := _store()
    if store == null:
        _label("Инвентарь недоступен.")
        return
    var items: Array = store.owned
    _label("Предметов в локальном инвентаре: %d" % items.size())
    for item in items:
        _label("   " + str(item), 13)
    _label("Выбор визуальной экипировки доступен в 3D-лобби. Серверная синхронизация инвентаря не подключена.", 13)

func _cards_page() -> void:
    _section("ОПЕРАТИВНАЯ ВИЗИТКА")
    var state := get_node_or_null("/root/BlackTideGameState")
    var selected_id := str(state.equipped_loadout.get("business_card", "bt_card_recruit")) if is_instance_valid(state) else "bt_card_recruit"
    var rarity_tabs := HBoxContainer.new()
    rarity_tabs.add_theme_constant_override("separation", 8)
    body.add_child(rarity_tabs)
    var rarities := [
        ["common", "ОБЫЧНЫЕ"],
        ["rare", "РЕДКИЕ"],
        ["epic", "ЭПИЧЕСКИЕ"],
        ["legendary", "ЛЕГЕНДАРНЫЕ"]
    ]
    for rarity in rarities:
        var tab := Button.new()
        tab.name = "BusinessCardRarity_" + str(rarity[0])
        tab.text = str(rarity[1])
        tab.toggle_mode = true
        tab.button_pressed = selected_card_rarity == str(rarity[0])
        tab.pressed.connect(_select_card_rarity.bind(str(rarity[0])))
        rarity_tabs.add_child(tab)
    var catalog := {
        "common": [
            {"id":"bt_card_recruit","name":"РЕКРУТ","description":"Стандартная карточка оперативника"},
            {"id":"bt_card_patrol","name":"ПАТРУЛЬ","description":"Сдержанный полевой профиль"}
        ],
        "rare": [
            {"id":"bt_card_vanguard","name":"АВАНГАРД","description":"Отличительный знак передовой группы"},
            {"id":"bt_card_sentinel","name":"ЧАСОВОЙ","description":"Профиль защитника сектора"}
        ],
        "epic": [
            {"id":"bt_card_phantom","name":"ФАНТОМ","description":"Элитная карточка скрытного бойца"},
            {"id":"bt_card_warden","name":"СТРАЖ","description":"Знак ветерана обороны"}
        ],
        "legendary": [
            {"id":"bt_card_icebreaker","name":"ЛЕДОКОЛ","description":"Сезонная карточка BLACK TIDE"},
            {"id":"bt_card_blacktide","name":"BLACK TIDE","description":"Легендарная эмблема оперативного корпуса"}
        ]
    }
    for card_data in catalog.get(selected_card_rarity, []):
        var card := PanelContainer.new()
        card.custom_minimum_size = Vector2(0, 94)
        var card_body := VBoxContainer.new()
        card.add_child(card_body)
        var name_label := Label.new()
        name_label.text = str(card_data.name) + ("  •  ЭКИПИРОВАНА" if selected_id == str(card_data.id) else "")
        name_label.add_theme_font_size_override("font_size", 18)
        card_body.add_child(name_label)
        card_body.add_child(_make_card_description(str(card_data.description)))
        var equip := Button.new()
        equip.text = "ВЫБРАТЬ ВИЗИТКУ" if selected_id != str(card_data.id) else "АКТИВНАЯ ВИЗИТКА"
        equip.disabled = selected_id == str(card_data.id)
        equip.pressed.connect(_equip_business_card.bind(state, str(card_data.id)))
        card_body.add_child(equip)
        body.add_child(card)

func _make_card_description(value: String) -> Label:
    var label := Label.new()
    label.text = value
    label.add_theme_color_override("font_color", Color("#9bb0bd"))
    return label

func _select_card_rarity(rarity: String) -> void:
    selected_card_rarity = rarity
    _refresh()

func _equip_business_card(state: Node, card_id: String) -> void:
    if is_instance_valid(state):
        state.call("set_equipped_item", "business_card", card_id)
    _refresh()

func _medals_page() -> void:
    _section("ОРДЕНА И МЕДАЛИ  /  СЛОТ 1 И СЛОТ 2")
    var progression := _progression()
    var state := get_node_or_null("/root/BlackTideGameState")
    if progression == null or not is_instance_valid(state):
        _label("Система наград пока недоступна.")
        return
    var stats: Dictionary = progression.stats
    var earned: Array[Dictionary] = []
    var candidates := [
        {"id":"first_blood","name":"ПЕРВАЯ КРОВЬ","requirement":"1 устранение","unlocked":int(stats.get("kills",0)) >= 1},
        {"id":"headhunter","name":"ОХОТНИК ЗА ГОЛОВАМИ","requirement":"10 попаданий в голову","unlocked":int(stats.get("headshots",0)) >= 10},
        {"id":"squad_support","name":"ПОДДЕРЖКА ОТРЯДА","requirement":"5 ассистов","unlocked":int(stats.get("assists",0)) >= 5},
        {"id":"dominator","name":"ДОМИНАТОР","requirement":"1 доминация","unlocked":int(stats.get("dominations",0)) >= 1},
        {"id":"veteran","name":"ВЕТЕРАН","requirement":"10 завершённых матчей","unlocked":int(stats.get("matches_played",0)) >= 10},
        {"id":"champion","name":"ЧЕМПИОН","requirement":"5 побед","unlocked":int(stats.get("wins",0)) >= 5}
    ]
    for medal in candidates:
        if bool(medal.unlocked):
            earned.append(medal)
    if earned.is_empty():
        _label("Медали открываются за боевые достижения. Начните с первой подтверждённой ликвидации.", 14)
    for slot_index in range(2):
        var slot_key := "medal_slot_" + str(slot_index + 1)
        var row := VBoxContainer.new()
        body.add_child(row)
        _label("СЛОТ " + str(slot_index + 1), 18)
        var selector := OptionButton.new()
        selector.name = "MedalSlot_" + str(slot_index + 1)
        selector.add_item("БЕЗ МЕДАЛИ")
        selector.set_item_metadata(0, "")
        for medal_index in range(earned.size()):
            selector.add_item(str(earned[medal_index].name))
            selector.set_item_metadata(medal_index + 1, str(earned[medal_index].id))
        var equipped_id := str(state.equipped_loadout.get(slot_key, ""))
        for option_index in range(selector.item_count):
            if str(selector.get_item_metadata(option_index)) == equipped_id:
                selector.select(option_index)
                break
        selector.item_selected.connect(func(option_index: int):
            state.call("set_equipped_item", slot_key, str(selector.get_item_metadata(option_index)))
        )
        row.add_child(selector)
    _label("Выбранные медали сохраняются в профиле и отображаются в оперативной визитке.", 13)

func _load_wallet_history() -> void:
    var clans := get_node_or_null("/root/BlackTide/ClanAndLeaderboardSystem")
    if not is_instance_valid(clans):
        _label("Серверный журнал недоступен.", 13)
        return
    var rows: Array[Dictionary] = await clans.fetch_wallet_transactions_cloud()
    _section("ПОДТВЕРЖДЁННЫЙ СЕРВЕРНЫЙ ЖУРНАЛ")
    if rows.is_empty():
        _label("Подтверждённых транзакций пока нет.", 13)
        return
    for entry in rows:
        var credits_delta := int(entry.get("delta_credits",0))
        var gold_delta := int(entry.get("delta_gold",0))
        _label("%s  •  %s  •  CREDITS %s%d  •  GOLD %s%d" % [
            str(entry.get("created_at","")),
            str(entry.get("kind","")).to_upper(),
            "+" if credits_delta > 0 else "",
            credits_delta,
            "+" if gold_delta > 0 else "",
            gold_delta
        ], 12)

func _bank_select_tab(tab_id: String) -> void:
    selected_bank_tab = tab_id
    _refresh()

func _store_page() -> void:
    _section("БАНК BLACK TIDE")
    var store := _store()
    if store == null:
        _label("Банк недоступен.")
        return
    var progression := _progression()
    var wallet: Dictionary = progression.wallet if progression else {}
    var tabs := GridContainer.new()
    tabs.columns = 3
    tabs.add_theme_constant_override("h_separation", 7)
    tabs.add_theme_constant_override("v_separation", 7)
    body.add_child(tabs)
    for tab in [["overview","ОБЗОР"],["credits","CREDITS"],["gold","GOLD"],["keys","КЛЮЧИ"],["tokens","ЖЕТОНЫ"],["history","ИСТОРИЯ"]]:
        var button := Button.new()
        button.name = "BankTab_" + str(tab[0])
        button.text = str(tab[1])
        button.toggle_mode = true
        button.button_pressed = selected_bank_tab == str(tab[0])
        button.pressed.connect(_bank_select_tab.bind(str(tab[0])))
        tabs.add_child(button)
    match selected_bank_tab:
        "overview":
            _label("CREDITS  %d     GOLD  %d" % [int(store.credits), int(store.gold)], 22)
            _label("КЛЮЧИ  %d     ЖЕТОНЫ СОБЫТИЙ  %d" % [int(wallet.get("case_keys", 0)), int(wallet.get("event_tokens", 0))], 16)
            _label("Единый кошелёк оперативника. Все списания проходят через очередь подтверждения сервера.", 13)
            var card_id := str(get_node_or_null("/root/BlackTideGameState").equipped_loadout.get("business_card", "bt_card_recruit")) if is_instance_valid(get_node_or_null("/root/BlackTideGameState")) else "bt_card_recruit"
            _label("АКТИВНАЯ ВИЗИТКА  •  " + card_id.to_upper(), 13)
        "credits":
            _section("БАЛАНС CREDITS  •  %d" % int(store.credits))
            _label("Credits используются для покупки кейсов и предметов каталога.", 14)
            _build_bank_cases(store)
        "gold":
            _section("БАЛАНС GOLD  •  %d" % int(store.gold))
            for pack in [["gold_100","100 GOLD"],["gold_550","550 GOLD"],["gold_1200","1200 GOLD"],["gold_3000","3000 GOLD"]]:
                var gold_button := Button.new()
                gold_button.text = "ПОПОЛНИТЬ  "+str(pack[1])+" • "+str(pack[0])
                gold_button.pressed.connect(func(): _buy_gold(store,str(pack[0]),gold_button))
                body.add_child(gold_button)
        "keys":
            _section("КЛЮЧИ КЕЙСОВ  •  %d" % int(wallet.get("case_keys", 0)))
            var key_state := get_node_or_null("/root/BlackTideGameState")
            var blueprint_items: Array = key_state.inventory.get("blueprints", []) if is_instance_valid(key_state) else []
            var blueprint_count := 0
            for blueprint in blueprint_items:
                if blueprint is Dictionary and str(blueprint.get("id","")) == "bt_blueprint_season01":
                    blueprint_count += int(blueprint.get("quantity",1))
            _label("ЧЕРТЕЖИ СЕЗОНА 01  •  %d" % blueprint_count, 14)
            _label("Ключи выдаются за сезонные задачи и награды. Открытие кейсов за Credits доступно ниже.", 13)
            _build_bank_cases(store)
        "tokens":
            _section("ЖЕТОНЫ СОБЫТИЙ  •  %d" % int(wallet.get("event_tokens", 0)))
            _label("Зимний штурм / Ледяной штурм: сезонные жетоны используются для получения тематических наград.", 14)
            var event_button := Button.new()
            event_button.text = "ОТКРЫТЬ СОБЫТИЯ И ПРОПУСК"
            event_button.pressed.connect(func(): open_page("events"))
            body.add_child(event_button)
        "history":
            _section("ПОСЛЕДНИЕ ОПЕРАЦИИ")
            var history_state := get_node_or_null("/root/BlackTideGameState")
            var history: Array = history_state.get("wallet_history") if is_instance_valid(history_state) else []
            if history.is_empty():
                _label("Локальных операций пока нет.", 13)
            else:
                for index in range(history.size() - 1, maxi(-1, history.size() - 21), -1):
                    var entry: Dictionary = history[index]
                    _label("%s  •  %s  •  %s %d  •  %s" % [str(entry.get("created_at","")),str(entry.get("currency","")).to_upper(), "+" if int(entry.get("amount",0)) > 0 else "", int(entry.get("amount",0)),str(entry.get("reason",""))], 12)
            var server_history_button := Button.new()
            server_history_button.text = "ЗАГРУЗИТЬ ПОДТВЕРЖДЁННУЮ ИСТОРИЮ С СЕРВЕРА"
            server_history_button.pressed.connect(_load_wallet_history)
            body.add_child(server_history_button)
        _:
            selected_bank_tab = "overview"
            _refresh()

func _build_bank_cases(store: Node) -> void:
    var case_rarities := ["Обычное","Редкое","Эпическое","Легендарное","Мифическое"]
    var cases := [["ПОЛЕВОЙ",250],["ТАКТИЧЕСКИЙ",500],["ЭЛИТНЫЙ",900],["ОПЕРАТИВНИК",1500],["ЛЕГЕНДАРНЫЙ",2500]]
    for case_index in range(cases.size()):
        var item: Array = cases[case_index]
        var case_button := Button.new()
        ThemeHelper.apply_rarity_card(case_button, case_rarities[case_index])
        case_button.text = "%s  •  %d CREDITS" % [str(item[0]), int(item[1])]
        case_button.pressed.connect(_open_case.bind(store, int(item[1]), case_button, str(item[0])))
        body.add_child(case_button)

func _open_case(store: Node, cost: int, button: Button, case_name: String) -> void:
    var result: Dictionary = store.open_case(cost)
    if not bool(result.get("ok", false)):
        button.text = case_name + "  •  НЕДОСТАТОЧНО CREDITS"
        return
    var reward: Dictionary = result.get("reward", {})
    var reward_rarity: String = str(reward.get("rarity", "—")).to_upper()
    var roulette := PanelContainer.new()
    roulette.custom_minimum_size = Vector2(0, 94)
    var roulette_style := StyleBoxFlat.new()
    roulette_style.bg_color = Color("#071827")
    roulette_style.border_color = Color("#25c7d9")
    roulette_style.set_border_width_all(2)
    roulette_style.set_corner_radius_all(12)
    roulette.add_theme_stylebox_override("panel", roulette_style)
    body.add_child(roulette)
    var roulette_label := Label.new()
    roulette_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
    roulette_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
    roulette_label.add_theme_font_size_override("font_size", 22)
    roulette_label.text = "BLACK TIDE CASE ROULETTE  /  " + case_name
    roulette.add_child(roulette_label)
    var rarity_steps: Array[String] = ["ОБЫЧНОЕ", "РЕДКОЕ", "ЭПИЧЕСКОЕ", "ЛЕГЕНДАРНОЕ", "МИФИЧЕСКОЕ"]
    var roulette_tween := create_tween()
    roulette_tween.tween_method(func(progress: float) -> void:
        var step_index: int = int(floor(progress * 24.0)) % rarity_steps.size()
        roulette_label.text = "◀  " + rarity_steps[step_index] + "  ▶"
    , 0.0, 1.0, 2.0)
    roulette_tween.tween_callback(func() -> void:
        roulette_label.text = "★ " + reward_rarity + " ★  /  " + str(reward.get("item", "НАГРАДА"))
        button.text = "%s  →  %s  +%d CREDITS  +%d GOLD" % [case_name, reward_rarity, int(reward.get("credits", 0)), int(reward.get("gold", 0))]
    )


func _claim_season_task(season: Node, task_id: String) -> void:
    await season.call("claim_task",task_id)
    _refresh()

func _claim_contract(progression: Node, contract_id: String) -> void:
    progression.claim_contract(contract_id)
    _refresh()

func _player_id() -> String:
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if multiplayer_node:
        var cloud_id := str(multiplayer_node.get("player_id"))
        if not cloud_id.is_empty():
            return cloud_id
    var config := ConfigFile.new()
    var path := "user://black_tide_player.cfg"
    if config.load(path) == OK:
        var saved := str(config.get_value("profile", "id", ""))
        if not saved.is_empty():
            return saved
    var rng := RandomNumberGenerator.new()
    rng.randomize()
    var generated := "BT-%08d" % rng.randi_range(10000000, 99999999)
    config.set_value("profile", "id", generated)
    config.save(path)
    return generated

func _invite_friend(clans: Node, player_id_value: String, button: Button) -> void:
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    var room_code_value := str(multiplayer_node.get("room_code")) if multiplayer_node else ""
    var ok: bool = await clans.invite_to_squad_cloud(player_id_value.strip_edges(),room_code_value)
    button.text = "ПРИГЛАШЕНИЕ ОТПРАВЛЕНО" if ok else "НУЖНА ПРИНЯТАЯ ДРУЖБА И АКТИВНАЯ КОМНАТА"

func _create_squad_battle(clans: Node, button: Button) -> void:
    var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
    if not is_instance_valid(multiplayer_node) or not clans.has_method("fetch_friends_cloud"):
        button.text = "ОТРЯД НЕДОСТУПЕН: НЕТ СЕТЕВОЙ СЕССИИ"
        return
    var room_code_value := "BT" + str(Time.get_ticks_usec()).right(6)
    button.disabled = true
    button.text = "СОЗДАНИЕ ЛОББИ 5×5…"
    await multiplayer_node.call("create_5v5", room_code_value, "shlyuz", "team_deathmatch")
    if str(multiplayer_node.get("match_uuid")).is_empty():
        button.disabled = false
        button.text = "НЕ УДАЛОСЬ СОЗДАТЬ ЛОББИ"
        return
    var friends: Array[Dictionary] = await clans.fetch_friends_cloud()
    var own_id := str(clans.get("cloud_user_id"))
    var invited := 0
    for friend in friends:
        if str(friend.get("status", "")) != "accepted":
            continue
        var friend_id := str(friend.get("requester_id", "")) if str(friend.get("addressee_id", "")) == own_id else str(friend.get("addressee_id", ""))
        if friend_id.is_empty() or friend_id == own_id:
            continue
        if await clans.invite_to_squad_cloud(friend_id, room_code_value):
            invited += 1
        if invited >= 4:
            break
    button.disabled = false
    button.text = "ЛОББИ 5×5  •  %s  •  ПРИГЛАШЕНО %d/4" % [room_code_value, invited]

func _load_friend_inbox(clans: Node) -> void:
    var friends: Array[Dictionary] = await clans.fetch_friends_cloud()
    var invites: Array[Dictionary] = await clans.fetch_squad_invites_cloud()
    _refresh()
    _section("ЗАПРОСЫ В ДРУЗЬЯ")
    var own_id := str(clans.get("cloud_user_id"))
    var pending_count := 0
    for friend in friends:
        if str(friend.get("status","")) == "pending" and str(friend.get("addressee_id","")) == own_id:
            pending_count += 1
            var accept := Button.new()
            accept.text = "ПРИНЯТЬ ДРУГА "+str(friend.get("requester_id","")).left(12)
            accept.pressed.connect(func():
                await clans.respond_friend_cloud(str(friend.get("requester_id","")),true)
                _load_friend_inbox(clans)
            )
            body.add_child(accept)
    if pending_count == 0:
        _label("Новых запросов в друзья нет.",13)
    _section("ПРИГЛАШЕНИЯ В ОТРЯД")
    for invite in invites:
        var row := HBoxContainer.new()
        body.add_child(row)
        var accept_invite := Button.new()
        accept_invite.text = "ПРИНЯТЬ ОТРЯД • "+str(invite.get("room_code",""))
        accept_invite.pressed.connect(func():
            var ok: bool = await clans.respond_squad_invite_cloud(str(invite.get("id","")),true)
            if ok:
                var multiplayer_node := get_node_or_null("/root/BlackTide/MultiplayerMatchManager")
                if multiplayer_node:
                    multiplayer_node.call("join_5v5",str(invite.get("room_code","")))
        )
        row.add_child(accept_invite)
        var decline := Button.new()
        decline.text = "ОТКЛОНИТЬ"
        decline.pressed.connect(func():
            await clans.respond_squad_invite_cloud(str(invite.get("id","")),false)
            _load_friend_inbox(clans)
        )
        row.add_child(decline)
    if invites.is_empty():
        _label("Новых приглашений нет.",13)

func _load_clan_history(clans: Node) -> void:
    var messages: Array[Dictionary] = await clans.fetch_clan_messages()
    _refresh()
    _section("ИСТОРИЯ КЛАНОВОГО ЧАТА")
    for message in messages:
        _label("%s: %s" % [str(message.get("user_id","")).left(8),str(message.get("body",""))],14)
    if messages.is_empty():
        _label("Сообщений пока нет.")

func _on_clan_message(message: Dictionary) -> void:
    if visible and active_page == "friends" and is_instance_valid(body):
        _label("%s: %s" % [str(message.get("user_id","")).left(8),str(message.get("body",""))],14)

func _buy_gold(store: Node, sku: String, button: Button) -> void:
    button.disabled = true
    button.text = "ОБРАБОТКА ПОКУПКИ…"
    var result: Dictionary = await store.buy_gold_demo(sku)
    if bool(result.get("ok",false)) and bool(result.get("verified",false)):
        button.text = "ЗАЧИСЛЕНО: "+str(result.get("gold",0))+" GOLD"
    else:
        button.text = "НЕ ЗАЧИСЛЕНО • "+str(result.get("reason","ПРОВЕРКА НЕ ПРОЙДЕНА"))
        button.disabled = false

func _play_tactical_ui_audio() -> void:
    var audio := get_node_or_null("/root/BlackTide/AudioManager")
    if is_instance_valid(audio):
        audio.call("play_ui_tone", 470.0, 0.07)
