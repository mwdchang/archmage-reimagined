import type { Unit } from "shared/src/unit";
import type { BattleStack } from 'shared/src/battle';
import { isFlying, isRanged } from "../base/unit";
import { createLogger } from "../logger";

const log = createLogger('War');

// Check if a can attack b
const canAttackPrimary = (a: Unit, b: Unit) => {
  if (isRanged(a) || isFlying(a)) return true;
  if (isFlying(b)) return false;
  return true;
}
const canAttackSecondary = (a: Unit, b: Unit) => {
  const isSecondaryRanged = a.secondaryAttackType.includes('ranged');
  if (isSecondaryRanged || isFlying(a)) return true;
  if (isFlying(b)) return false;
  return true;
}

export const calcPairings = (a: BattleStack[], b: BattleStack[]) => {
  log('');
  log('=== Calculate parings ===');

  // 1. Fnd viable targets with similar net power
  for (let aIdx = 0; aIdx < a.length; aIdx++) {
    const aStack = a[aIdx];
    log(`calculating by power`, aStack.unit.name);
    for (let bIdx = 0; bIdx < b.length; bIdx++) {
      if (aStack.targetIdx > -1) break;

      const bStack = b[bIdx];
      log('\tchecking target', bStack.unit.name);
      const ratio = bStack.netPower / aStack.netPower;
      if ((ratio > 0.02 && ratio <= 4.0) || aIdx === 0) {
        const canAttack = canAttackPrimary(aStack.unit, bStack.unit);
        log('\tCan attack', canAttack);
        if (canAttack && bStack.isTarget === false) {
          log('\tsetting to', bIdx);
          aStack.targetIdx = bIdx;
          bStack.isTarget = true;
          break;
        }
      }
    }
  }

  // 2. Match remaining units
  for (let aIdx = 0; aIdx < a.length; aIdx++) {
    const aStack = a[aIdx];
    if (aStack.targetIdx > -1) continue;
    log(`calculating by availability`, aStack.unit.name);
    for (let bIdx = 0; bIdx < b.length; bIdx++) {
      if (aStack.targetIdx > -1) break;

      const bStack = b[bIdx];
      log('\tchecking target', bStack.unit.name);
      const canAttack = canAttackPrimary(aStack.unit, bStack.unit);
      log('\tCan attack', canAttack);
      if (canAttack) {
        log('\tsetting to', bIdx);
        aStack.targetIdx = bIdx;
        bStack.isTarget = true;
        break;
      }
    }
  }

  // 3. Match possible targets for secondary-only attacks
  for (let aIdx = 0; aIdx < a.length; aIdx++) {
    const aStack = a[aIdx];
    if (aStack.targetIdx > -1) continue;
    log(`calculating by availability`, aStack.unit.name);
    for (let bIdx = 0; bIdx < b.length; bIdx++) {
      if (aStack.targetIdx > -1) break;

      const bStack = b[bIdx];
      log('\tchecking target', bStack.unit.name);
      const canAttack = canAttackSecondary(aStack.unit, bStack.unit);
      log('\tCan attack', canAttack);
      if (canAttack) {
        log('\tsetting to', bIdx);
        aStack.targetIdx = bIdx;
        bStack.isTarget = true;
        break;
      }
    }
  }
}

