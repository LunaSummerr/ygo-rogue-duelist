"""Whether a randomized effect can ever happen as it is written: the moment it is used, its conditions and its actions
must agree on whose turn it is, on where this card is and on its battle position.

Every check reads the English card text, so a block needs no extra data. randomizer.py (_text_problem) asks clash()
before it keeps an effect. Found by reading and playing 10,000 randomized cards (Dec 26): "During your Standby Phase, if
it is your opponent's turn", "If this card is destroyed by battle and sent to the GY, if this card is in face-up Attack
Position", "switch control of that monster and this card, then Tribute this card".
"""

import re

THIS_CARD = r"\bthis (?:face-up |face-down |Set )?(?:(?:Attack|Defense) Position )?(?:card|monster)"

YOUR_TURN = re.compile(
    r"(?i)\byour (?:Draw|Standby|Main|Battle|End) Phase|\bit is your turn\b|\bduring your turn\b|"
    + THIS_CARD
    + r" (?:attacks|declares an attack)\b|\ba direct attack$|"
    r"\byou (?:Normal|Tribute|Flip) Summon\b"
)
OPPONENTS_TURN = re.compile(
    r"(?i)\byour opponent.s (?:turn|Draw|Standby|Main|Battle|End)\b|"
    r"\bopponent(?:.s monster)? (?:declares an attack|attacks|attacked)\b|"
    # not "Normal, Flip or Special Summons": a Special Summon can be on your turn
    r"\bopponent (?:Normal|Tribute|Flip)(?: or (?:Normal|Tribute|Flip))? Summons\b|"
    r"\bmonster your opponent controls declares an attack\b|\battacks? this\b|"
    + THIS_CARD
    + r" (?:is|was) attacked\b"
)
# This card left the field: it was destroyed, sent, banished ... or it is described as lying in the GY.
LEFT_FIELD = re.compile(
    r"(?i)"
    + THIS_CARD
    + r"(?: you control| you own)? (?:is|was) (?:destroyed|sent|banished|Tributed|returned|discarded|in your GY)\b|"
    r"\bthis (?:face-up )?card leaves the field\b"
)
# What only a card on the field can be. A card that left it has forgotten all of this.
ON_FIELD_STATE = re.compile(
    r"(?i)\bthis card (?:is in (?:face-up |face-down )?(?:Attack|Defense) Position|(?:was not|was Normal or Special) Summoned this turn|"
    r"is (?:not )?equipped|has (?:\d+|destroyed)|battled this turn)|\bequipped to this card\b|"
    r"\bwhile this card is (?:in )?face-up\b"
)
FROM_HAND = re.compile(
    r"(?i)\b(?:discard|reveal) this card\b|\bthis card from your hand\b"
)
ATTACK_POSITION = re.compile(r"(?i)\bthis card is in face-up Attack Position\b")
# A moment where this card is in Defense Position: "Change this card to Attack Position" is an action, not a moment.
IN_DEFENSE = re.compile(
    r"(?i)\bthis (?:face-down |face-up )?Defense Position (?:card|monster)\b|\bthis card is face-up in Defense Position\b|"
    r"\bthis card changes from (?:face-up )?Attack Position to\b|\bthis card was attacked while face-down\b"
)
SUMMONED_NOW = re.compile(r"(?i)\bthis card was Normal or Special Summoned this turn\b")
NOT_SUMMONED_NOW = re.compile(r"(?i)\bthis card was not Summoned this turn\b")
NAMED_PHASE = re.compile(
    r"(?i)^(?:(?!\bexcept\b).)*\b(?:Draw|Standby|End) Phase|\bend of your opponent.s turn"
)
PHASE_STATE = re.compile(r"(?i)^it is (?:not )?(?:a|the|your)\b.*\bPhase\b")
# What an action gives only for the rest of a turn, and what it leaves behind all the same: at the End Phase the first
# alone is over before it can matter ("During your End Phase: your monsters cannot be destroyed by battle this turn").
ENDS_WITH_TURN = re.compile(
    r"(?i)\bthis turn\b|\buntil the (?:End Phase|end of (?:this|the) turn)|\bEnd Phase of this turn\b"
)
STAYS = re.compile(
    r"(?i)\bSpecial Summon|\b(?:destroy|banish|draw|discard|inflict|look at|gain \d+ LP)\b|\bchange (?:its|their) battle position"
)
THIS_BATTLE_PHASE = re.compile(r"(?i)\bthis Battle Phase\b")
# An action after which this card is no longer yours to use, and one that still needs it.
SELF_AWAY = re.compile(
    r"(?i)\b(?:banish|destroy|send|return|shuffle|Tribute|place) this card\b(?! from (?:your |the )?(?:GY|hand))"
    r"(?![^;,.]*\b(?:during|after)\b)|\b(?:switch|give) control of [^;,.]*\bthis card\b"
)
SELF_NEEDED = re.compile(
    r"(?i)\b(?:banish|destroy|send|return|shuffle|Tribute|place) this card\b(?! from (?:your |the )?(?:GY|hand))|"
    r"\b(?:change|double) this card\b|\bthis card(?:.s (?:original )?(?:ATK|DEF|Attribute)|"
    r" (?:permanently )?(?:gains|loses|can (?:attack|make)))\b|\b(?:to|on) this card\b"
)
# A cost that takes this card off the field, and actions that then still need it there ("You can Tribute this card; this
# card's original ATK and DEF are switched").
SELF_PAID = re.compile(r"(?i)\b(?:Tribute|send|return|banish) this (?:face-up )?card\b")
SELF_NEEDED_AFTER_COST = re.compile(
    SELF_NEEDED.pattern
    + r"|\bSpecial Summon this card as a\b|\bor this card is destroyed\b"
)
# This card is not on the field: nothing before this step can change it there.
SELF_ELSEWHERE = re.compile(
    r"(?i)\bthis banished card\b|\bSpecial Summon this card from your (?:GY|hand)\b"
)
# "double its ATK until the End Phase, then destroy it": nothing but its own destruction when used in the End Phase
THEN_DESTROYED = re.compile(r"(?i)\buntil the End Phase, then destroy\b")

# A step that leaves no card in your hand, on your field or on the whole field, with what a later step can then no longer
# find ("Banish all other cards on your field and in your hand, then target 1 face-up Machine you control").
EMPTIES = (
    (
        re.compile(
            r"(?i)\ball other cards (?:on your field and )?in your hand\b|\bdiscard your (?:entire )?hand\b|"
            r"\ball cards in both players. hands\b|\bboth players send their hands\b"
        ),
        re.compile(r"(?i)\bfrom your hand\b(?! or\b| and/or\b)"),
    ),
    (
        re.compile(r"(?i)\ball other cards (?:in your hand and )?on your field\b"),
        re.compile(r"(?i)\byou control\b|\byour face-up\b"),
    ),
    (
        re.compile(
            r"(?i)\b(?:destroy|banish|send|shuffle|return) all (?:other )?(?:cards|monsters) on the field\b(?!,? except)"
        ),
        re.compile(
            r"(?i)\b(?:you control|your opponent controls|on the field)\b|\byour face-up\b"
        ),
    ),
)
# A condition that says a place is empty, with what the effect then cannot have ("if you have no cards in your hand, you
# can Special Summon this card from your hand": this card is in the hand).
EMPTY_FROM_THE_START = (
    (
        re.compile(r"(?i)\byou have no cards in your hand\b"),
        re.compile(
            r"(?i)\bdiscard (?:this|\d+) |\bfrom your hand\b(?! or\b| and/or\b)"
        ),
    ),
    (
        re.compile(r"(?i)\byou control no monsters\b"),
        re.compile(r"(?i)\bTribute \d+ |\bmonsters? you control\b"),
    ),
    (
        re.compile(r"(?i)\bthis is the only monster you control\b"),
        re.compile(
            r"(?i)\banother monster you control\b|\bother (?:face-up )?monsters? you control\b|\bTribute \d+ other\b"
        ),
    ),
)
MOST_LP = re.compile(r"\byour LP are (\d+) or less\b")
LP_PAID = re.compile(r"(?i)\bpay (\d+) LP\b")
REFILLS = re.compile(r"(?i)\b(?:draws?|adds?|Special Summons?|Set|excavate)\b")

# An always-on block's Lua either hands the effect's conditions on or builds its own effects and never looks at them
# ("While there are 2 or more monsters in your GY, if destroyed ...": it came back with an empty GY too). These rules
# (R.Rule) read them; these always-on blocks (R.Aura) do not. tests/python/test_randomizer_moments.py compares both
# lists with randomizer.lua.
RULES_READING_STATES = frozenset(
    {
        "archetype_destroyed_search",
        "archetype_no_standby_cost",
        "array_revealing_light",
        "avoid_battle_damage_sel",
        "declared_race_no_attack",
        "equip_destroy_after_turns",
        "equip_no_attack_no_position",
        "extreme_stat_unaffected_spells",
        "faceup_sel_targeted_dice_negate",
        "gilasaurus_ss_proc",
        "gy_cannot_be_banished",
        "gy_effects_locked",
        "must_ss_banish_sel",
        "must_ss_from_hand",
        "must_ss_tribute",
        "negate_destroy_type_targeting_self",
        "negate_sel_monster_effects",
        "negate_spells_field",
        "self_cannot_attack_unless_other_race",
        "self_stats_equal_card_target",
        "selfdes_unless_control_sel",
        "ss_proc_pay_lp",
        "ss_proc_tribute_sel",
        "ss_tribute_named_hand_if",
        "standby_damage",
        "summon_lock_except_named",
        "union_equip_atk",
        "union_equip_pierce",
        "union_equip_unaffected_opp_spells",
        "union_tribute_equipped_direct",
    }
)
AURAS_IGNORING_STATES = frozenset(
    {
        "agent_of_force_mars",
        "amazoness_trainee",
        "archfiend_required_summon",
        "balloon_lizard",
        "blade_knight",
        "brain_jacker",
        "butterfly_dagger",
        "chaos_command_negate_target",
        "dark_ruler_hades_fiend_battle_negate",
        "desrook_terorking_revive",
        "element_dragon_fire_wind",
        "element_soldier",
        "falling_down",
        "freed_matchless_general",
        "frontier_wiseman",
        "gearfried_equip_destroy",
        "gemini_imps",
        "gernia_revival",
        "gora_turtle_target_negate",
        "guardian_baou",
        "guardian_tryce",
        "harpies_hunting_ground",
        "jinzo_trap_lock",
        "life_absorbing_machine",
        "magical_marionette_counters",
        "malice_doll_revival",
        "masked_beast_des_gardius",
        "mokey_mokey_smackdown",
        "ms_judge",
        "mystical_beast_serket",
        "revival_jam_revive",
        "royal_magical_library_counters",
        "spell_canceller",
        "spell_counter_per_spell_activation",
        "talisman_sealing",
        "ultimate_insect_lv7",
        "unfriendly_amazon_upkeep",
        "unhappy_girl_battle_lock",
        "vampire_baby_revive",
        "vilepawn_archfiend_guard",
        "viser_des",
    }
)

# "a monster with 1500 or more ATK", and an action that only touches the Summoned monsters in its own range.
STAT_LIMIT = r"(\d+) or (more|less) (ATK|DEF)"
SUMMONED_LIMIT = re.compile(
    r"(?i)\b(?:that|those|Summoned) monsters?(?:\(s\))? with " + STAT_LIMIT
)


def ignores_states(key, lua_rules):
    """Whether the Lua of an always-on block (key) never looks at the conditions of its effect."""
    return key in AURAS_IGNORING_STATES or (
        key in lua_rules and key not in RULES_READING_STATES
    )


def _whose_turns(text):
    return {
        turn
        for turn, rx in (("yours", YOUR_TURN), ("opponent's", OPPONENTS_TURN))
        if rx.search(text)
    }


def _says_twice(moment, states):
    """The condition already said by the moment or by another condition, or None."""
    for i, state in enumerate(states):
        others = states[:i] + [moment]
        if state and any(state.lower() in other.lower() for other in others):
            return state
    return None


def _away_problem(moment, states, costs, actions):
    """A condition about this card on the field, while this card is in the GY or in the hand, or None."""
    left = LEFT_FIELD.search(" and ".join([moment, *states]))
    if left and any(ON_FIELD_STATE.search(text) for text in [moment, *states]):
        return "this card has left the field, but a condition needs it there"
    if FROM_HAND.search(" ".join([costs, actions])) and any(
        ON_FIELD_STATE.search(state) for state in states
    ):
        return "this card is in the hand, but a condition needs it on the field"
    return None


def _needs_unfilled(needs, steps):
    """Whether steps, which start with a place empty, need a card from it before a step fills it."""
    needed = needs.search(steps)
    if not needed:
        return False
    # the clause that needs the card does not fill the place first ("Special Summon 1 monster from your hand")
    between = re.split(r"; |, then ", steps[: needed.start()])[:-1]
    return not any(map(REFILLS.search, between))


def _emptied_before(steps, is_monster):
    """A step needs a card from a place an earlier step emptied, and nothing filled it again."""
    for empties, needs in EMPTIES:
        emptied = empties.search(steps)
        # "destroy all other monsters on the field": a monster is still there itself
        stays = is_monster and re.search(
            r"\bother\b.*\bfield\b", emptied[0] if emptied else ""
        )
        if not emptied or stays:
            continue
        if _needs_unfilled(needs, steps[emptied.end() :]):
            return True
    return False


def _condition_forbids(conditions, costs, steps):
    """A condition leaves nothing for what the effect needs: an empty hand to discard from, or too few LP to pay."""
    if any(
        empty.search(conditions) and _needs_unfilled(needs, steps)
        for empty, needs in EMPTY_FROM_THE_START
    ):
        return True
    most, paid = MOST_LP.search(conditions), LP_PAID.search(costs)
    # paying the last 1000 LP loses the Duel
    return bool(most and paid) and int(paid[1]) >= int(most[1])


def _no_summoned_monster_fits(moment, actions):
    """The timing only takes Summoned monsters that its action never touches: "Summons a monster with 1500 or more
    ATK: ... banish the Summoned monster(s) with 1000 or less ATK"."""
    asked = re.search(STAT_LIMIT, moment)
    touched = SUMMONED_LIMIT.search(actions)
    if not (asked and touched) or asked[3] != touched[3] or asked[2] == touched[2]:
        return False
    least, most = (asked, touched) if asked[2] == "more" else (touched, asked)
    return int(least[1]) > int(most[1])


def clash(moment, states, costs, actions, is_monster=False):
    """Why an effect can never happen (or says a thing twice), or None. moment: the text of its timing ("" for none);
    states: the text of each condition; costs, actions: the rest of the effect."""
    # "it is your Main Phase or your opponent's Battle Phase": one condition may allow both turns
    turns = [turn for turn in map(_whose_turns, [moment, *states]) if len(turn) == 1]
    if len(set().union(*turns)) > 1:
        return "it can only happen in two different turns at once"
    if _says_twice(moment, states):
        return "says the same condition twice"
    if any(map(SUMMONED_NOW.search, states)) and any(
        map(NOT_SUMMONED_NOW.search, states)
    ):
        return "this card was and was not Summoned this turn"
    if IN_DEFENSE.search(moment) and any(map(ATTACK_POSITION.search, states)):
        return "this card is in Defense Position, but a condition needs Attack Position"
    if NAMED_PHASE.search(moment) and any(map(PHASE_STATE.search, states)):
        return "names a phase on top of the phase it happens in"
    if NAMED_PHASE.search(moment) and THIS_BATTLE_PHASE.search(actions):
        return "is about this Battle Phase, but it is another phase"
    if (
        re.search(
            r"(?i)^(?:(?!\bexcept\b).)*(?:End Phase|end of your opponent)", moment
        )
        and ENDS_WITH_TURN.search(actions)
        and (THEN_DESTROYED.search(actions) or not STAYS.search(actions))
    ):
        return "is over at once: it lasts for a turn that is ending"
    steps = "; ".join([costs, actions])
    if _condition_forbids(" and ".join([moment, *states]), costs, steps):
        return "its condition leaves nothing for what it needs"
    if _emptied_before(steps, is_monster):
        return "needs a card from a place this effect has just emptied"
    if _no_summoned_monster_fits(moment, actions):
        return "its action never touches the monsters its timing asks for"
    away = SELF_AWAY.search(actions)
    if away and SELF_NEEDED.search(actions[away.end() :].split(".")[0]):
        return "an action on this card after another action moved it"
    if SELF_PAID.search(costs) and SELF_NEEDED_AFTER_COST.search(actions.split(".")[0]):
        return "an action on this card after its cost took it away"
    elsewhere = SELF_ELSEWHERE.search(actions)
    if elsewhere and SELF_NEEDED.search(actions[: elsewhere.start()]):
        return "an action on this card on the field, then one on it somewhere else"
    return _away_problem(moment, states, costs, actions)
