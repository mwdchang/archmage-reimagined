import { allowedEffect as E } from "shared/src/common";
import type { Mage } from 'shared/src/mage';
import { getAllUniqueItems, getItemById, getSkillById, getSpellById } from "./base/references";
import type { EffectOrigin, Effect, PrebattleEffect, BattleEffect, UnitAttrEffect, UnitHealEffect, UnitDamageEffect, TemporaryUnitEffect, CastingCostEffect, ProductionEffect, ArmyUpkeepEffect, KingdomResistanceEffect, CastingEffect, PostbattleEffect, KingdomResourcesEffect, StealEffect, KingdomBuildingsEffect } from "shared/src/effects";
import { currentSpellLevel } from "./base/mage";
import { AllowedMagic } from 'shared/src/common';


export interface ActiveEffect {
  objId: string;
  objType: string;
  effects: Effect[];
  origin: EffectOrigin;
}

/**
 * Scans through enchantments, skills, and unique items
**/
export const getActiveEffects = (
  mage: Mage,
  effectType: E,
  targetId?: number
) => {
  const results: ActiveEffect[] = [];

  // Enchantments
  const enchantments = mage.enchantments;
  for (const enchantment of enchantments) {
    const spell = getSpellById(enchantment.spellId);
    const enchantEffects = spell.effects.filter(s => s.effectType === effectType);
    const origin: EffectOrigin = {
      id: enchantment.casterId,
      magic: enchantment.casterMagic,
      spellLevel: enchantment.spellLevel,
      targetId: targetId ? targetId : mage.id
    }
    results.push({
      objId: spell.id,
      objType: 'enchantment',
      origin: origin,
      effects: enchantEffects
    });
  }

  // UniqueItems
  const uniques = getAllUniqueItems();
  for (const itemKey of Object.keys(mage.items)) {
    const uniqueItem = uniques.find(d => d.id === itemKey);
    if (!uniqueItem) continue;

    const origin: EffectOrigin = {
      id: mage.id,
      magic: mage.magic,
      spellLevel: currentSpellLevel(mage),
      targetId: targetId ? targetId : mage.id
    }
    const itemEffects = uniqueItem.effects.filter(s => s.effectType === effectType);
    results.push({
      objId: uniqueItem.id,
      objType: 'item',
      origin: origin,
      effects: itemEffects
    });
  }

  // Skills
  for (const [skillId, level] of Object.entries(mage.skills)) {
    const skill = getSkillById(skillId);
    const origin: EffectOrigin = {
      id: mage.id,
      magic: mage.magic,
      spellLevel: currentSpellLevel(mage),
      targetId: targetId ? targetId : mage.id
    }

    const skillEffects = skill.effects.filter(s => s.effectType === effectType);
    results.push({
      objId: skill.id,
      objType: 'skill',
      origin: origin,
      effects: skillEffects.map(s => applySkillLevelToEffect(s, level))
    });
  }

  return results;
}


export const getActiveEffectsForBattle = (
  mage: Mage,
  effectType: E,
  spellId: string | null,
  itemId: string | null,
  targetId?: number
) => {
  const results = getActiveEffects(mage, effectType, targetId);

  if (spellId) {
    const spell = getSpellById(spellId);
    const spellEffects = spell.effects.filter(s => s.effectType === effectType);
    const origin: EffectOrigin = {
      id: mage.id,
      magic: mage.magic,
      spellLevel: currentSpellLevel(mage),
      targetId: targetId ? targetId : mage.id
    }
    results.push({
      objId: spell.id,
      objType: 'spell',
      origin: origin,
      effects: spellEffects
    });
  }
  if (itemId) {
    const item = getItemById(itemId);
    const origin: EffectOrigin = {
      id: mage.id,
      magic: mage.magic,
      spellLevel: currentSpellLevel(mage),
      targetId: targetId ? targetId : mage.id
    }
    const itemEffects = item.effects.filter(s => s.effectType === effectType);
    results.push({
      objId: item.id,
      objType: 'item',
      origin: origin,
      effects: itemEffects
    });
  }
  return results;
}


// FIXME: Accommodate for temporory units
const applySkillLevelToEffect = (effect: Effect, level: number) => {
  const effectClone = structuredClone(effect);
  if (effectClone.effectType === E.BattleEffect || effectClone.effectType === E.PrebattleEffect) {
    return applySkillLevelToBattleEffect(effectClone as any, level);
  }
  if (effectClone.effectType === E.PostbattleEffect) {
    return applySkillLevelToPostbattleEffect(effectClone as any, level);
  }

  if (effectClone.effectType === E.CastingCostEffect) {
    return applySkillLevelToCastingCostEffect(effectClone as any, level);
  }
  if (effectClone.effectType === E.ProductionEffect) {
    return applySkillLevelToProductionEffect(effectClone as any, level);
  }
  if (effectClone.effectType === E.ArmyUpkeepEffect) {
    return applySkillLevelToArmyUpkeepEffect(effectClone as any, level);
  }
  if (effectClone.effectType === E.KingdomResistanceEffect) {
    return applySkillLevelToKingdomResistanceEffect(effectClone as any, level);
  }
  if (effectClone.effectType === E.CastingEffect) {
    return applySkillLevelToCastingEffect(effectClone as any, level);
  }

  if (effectClone.effectType === E.TemporaryUnitEffect) {
    return applySkillLevelToTemporaryUnitEffect(effectClone as any, level);
  }

  throw new Error(`Skill boosting for : ${effect.effectType} not implemented`);
};


const applySkillLevelToBattleEffect = (battleEffect: BattleEffect | PrebattleEffect, level: number) => {
  battleEffect.effects.forEach(eff => {
    const type = eff.effectType;
    if (type === E.UnitAttrEffect) {
      const effect = eff as UnitAttrEffect;
      const attrValues = Object.values(effect.attributes);
      attrValues.forEach(attrValue => {
        for (const magic of Object.keys(attrValue.magic) as AllowedMagic[]) {
          // non numerics (eg. abilities) cannot be multiplied
          if (typeof attrValue.magic[magic].value === 'number') {
            attrValue.magic[magic].value *= level;
          }
        }
      })
    } else if (type === E.UnitHealEffect) {
      const effect = eff as UnitHealEffect;
      for (const magic of Object.keys(effect.magic) as AllowedMagic[]) {
        if (typeof effect.magic[magic].value === 'number') {
          effect.magic[magic].value *= level;
        }
      }
    } else if (type === E.UnitDamageEffect) {
      const effect = eff as UnitDamageEffect;
      for (const magic of Object.keys(effect.magic) as AllowedMagic[]) {
        effect.magic[magic].value.min *= level;
        effect.magic[magic].value.max *= level;
      }
    } else if (type === E.TemporaryUnitEffect) {
      const effect = eff as TemporaryUnitEffect;
      for (const magic of Object.keys(effect.magic) as AllowedMagic[]) {
        effect.magic[magic].value.min *= level;
        effect.magic[magic].value.max *= level;
      }
    } else {
      throw new Error(`Skill boosting for : ${type} not implemented`);
    }
  });
  return battleEffect;
}


const applySkillLevelToPostbattleEffect = (postBattleEffect: PostbattleEffect, level: number) => {
  for (let i = 0; i < postBattleEffect.effects.length; i++) {
    const effect = postBattleEffect.effects[i];
    const type = effect.effectType;

    if (type === E.KingdomResourcesEffect) {
      postBattleEffect.effects[i] = applySkillLevelToKingdomResourcesEffect(effect, level);
    } else if (type === E.StealEffect) {
      postBattleEffect.effects[i] = applySkillLevelToStealEffect(effect, level);
    } else if (type === E.KingdomBuildingsEffect) {
      postBattleEffect.effects[i] = applySkillLevelToKingdomBuildingsEffect(effect, level);
    } else {
      throw new Error(`Skill boosting for : ${type} not implemented`);
    }
  }
  return postBattleEffect;
}

const applySkillLevelToCastingCostEffect = (effect: CastingCostEffect, level: number) => {
  for (const magic of Object.keys(effect.magic) as AllowedMagic[]) {
    effect.magic[magic].value.innate *= level;
    effect.magic[magic].value.adjacent *= level;
    effect.magic[magic].value.opposite *= level;
  }
  return effect;
}

const applySkillLevelToProductionEffect = (effect: ProductionEffect, level: number) => {
  for (const magic of Object.keys(effect.magic) as AllowedMagic[]) {
    effect.magic[magic].value *= level;
  }
  return effect;
};

const applySkillLevelToArmyUpkeepEffect = (effect: ArmyUpkeepEffect, level: number) => {
  for (const magic of Object.keys(effect.magic) as AllowedMagic[]) {
    effect.magic[magic].value.geld *= level;
    effect.magic[magic].value.mana *= level;
    effect.magic[magic].value.population *= level;
  }
  return effect;
}

const applySkillLevelToKingdomResistanceEffect = (effect: KingdomResistanceEffect, level: number) => {
  for (const magic of Object.keys(effect.magic) as AllowedMagic[]) {
    effect.magic[magic].value *= level;
  }
  return effect;
}

const applySkillLevelToCastingEffect = (effect: CastingEffect, level: number) => {
  for (const magic of Object.keys(effect.magic) as AllowedMagic[]) {
    effect.magic[magic].value *= level;
  }
  return effect;
}


const applySkillLevelToKingdomResourcesEffect = (effect: KingdomResourcesEffect, level: number) => {
  for (const magic of Object.keys(effect.magic) as AllowedMagic[]) {
    effect.magic[magic].value.min *= level;
    effect.magic[magic].value.max *= level;
  }
  return effect;
}


const applySkillLevelToStealEffect = (effect: StealEffect, level: number) => {
  for (const magic of Object.keys(effect.magic) as AllowedMagic[]) {
    effect.magic[magic].value.min *= level;
    effect.magic[magic].value.max *= level;
  }
  return effect;
}

const applySkillLevelToKingdomBuildingsEffect = (effect: KingdomBuildingsEffect, level: number) => {
  for (const magic of Object.keys(effect.magic) as AllowedMagic[]) {
    effect.magic[magic].value.min *= level;
    effect.magic[magic].value.max *= level;
  }
  return effect;
}

const applySkillLevelToTemporaryUnitEffect = (effect: TemporaryUnitEffect, level: number) => {
  for (const magic of Object.keys(effect.magic) as AllowedMagic[]) {
    effect.magic[magic].value.min *= level;
    effect.magic[magic].value.max *= level;
  }
}
