# Equipment Assets

Central library for wearable and combat equipment. Weapons and armor remain in their dedicated top-level directories; this folder stores shared equipment definitions, progression metadata, icons, and visual sets that span both.

## Progression dimensions
- Rarity: Common, Uncommon, Rare, Epic, Legendary, Mythic, Relic.
- Required level: numeric requirement, never inferred from rarity alone.
- Upgrade tier: enhancement stage of an individual item.
- Acquisition: crafting, drops, quests, vendors, events, or territory rewards.

## Rules
Rarity controls identity and presentation, not an automatic level requirement. Keep item power, required level, upgrade level, and rarity as separate fields. Avoid hard-coded balance values inside asset filenames.

## Naming
Use `AST_EQUIP_<TYPE>_<NAME>_<RARITY>_v001.<ext>`.
