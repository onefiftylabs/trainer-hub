// Builds a Universal Pokémon Randomizer ZX v4.6.1 settings file (.rnqs) from simple options.
// Byte layout mirrors Settings.toString() in the randomizer's source (version 322).
const { crc32 } = require('zlib');

const VERSION = 322;

// Defaults = "everything unchanged", same as a fresh randomizer.
const DEFAULTS = {
  // general
  changeImpossibleEvolutions: false, makeEvolutionsEasier: false, removeTimeBasedEvolutions: false,
  randomizeTrainerNames: false, randomizeTrainerClassNames: false,
  // base stats / types / abilities
  baseStats: 'UNCHANGED', baseStatsFollowEvolutions: true, standardizeEXPCurves: false,
  types: 'UNCHANGED', dualTypeOnly: false,
  abilities: 'UNCHANGED', allowWonderGuard: false, abilitiesFollowEvolutions: true,
  banTrappingAbilities: true, banNegativeAbilities: true, banBadAbilities: true,
  // starters
  starters: 'UNCHANGED', randomizeStartersHeldItems: false,
  // evolutions
  evolutions: 'UNCHANGED', evosSimilarStrength: false, evosSameTyping: false, evosMaxThreeStages: false, evosForceChange: false,
  // movesets
  movesets: 'UNCHANGED', startWithGuaranteedMoves: false, reorderDamagingMoves: false, movesetsGoodDamagingPercent: 0,
  // trainers
  trainers: 'UNCHANGED', trainersUsePokemonOfSimilarStrength: false, rivalCarriesStarterThroughout: false,
  trainersBlockLegendaries: true, trainersBlockEarlyWonderGuard: true, trainersForceFullyEvolved: false, trainersForceFullyEvolvedLevel: 30,
  trainersLevelModifier: 0, betterTrainerMovesets: false,
  // wild
  wild: 'UNCHANGED', wildRestriction: 'NONE', blockWildLegendaries: true, useMinimumCatchRate: false, minimumCatchRateLevel: 1,
  wildLevelModifier: 0, randomizeWildPokemonHeldItems: false, useTimeBasedEncounters: false,
  // statics
  statics: 'UNCHANGED', limitMainGameLegendaries: false,
  // TMs & tutors
  tms: 'UNCHANGED', tmsCompat: 'UNCHANGED', keepFieldMoveTMs: true, tutors: 'UNCHANGED', tutorsCompat: 'UNCHANGED', keepFieldMoveTutors: true,
  // moves data
  randomizeMovePowers: false, randomizeMoveAccuracies: false, randomizeMovePPs: false, randomizeMoveTypes: false, randomizeMoveCategory: false,
  // trades & items
  trades: 'UNCHANGED', fieldItems: 'UNCHANGED', banBadRandomFieldItems: true, shopItems: 'UNCHANGED', banBadRandomShopItems: true, guaranteeEvolutionItems: true,
  pickupItems: 'UNCHANGED',
  // misc tweaks (bit flags)
  tweaks: [],
};

const TWEAKS = {
  bwExpPatch: 1, nerfXAccuracy: 1 << 1, fixCritRate: 1 << 2, fastestText: 1 << 3, runningShoesIndoors: 1 << 4,
  randomizePcPotion: 1 << 5, nationalDexAtStart: 1 << 7, updateTypeEffectiveness: 1 << 8,
  lowerCaseNames: 1 << 10, randomizeCatchingTutorial: 1 << 11, banLuckyEgg: 1 << 12, balanceStaticLevels: 1 << 16,
  runWithoutRunningShoes: 1 << 18, fasterHpAndExpBars: 1 << 19,
};

const bits = (...b) => b.reduce((acc, v, i) => acc | (v ? 1 << i : 0), 0);
const lvl = (mod) => (mod ? 0x80 : 0) | ((mod | 0) + 50);
const clampPct = (n) => Math.max(-50, Math.min(50, n | 0));

function build(userOpts = {}) {
  const o = { ...DEFAULTS, ...userOpts };
  o.trainersLevelModifier = clampPct(o.trainersLevelModifier);
  o.wildLevelModifier = clampPct(o.wildLevelModifier);
  const tweakMask = (o.tweaks || []).reduce((m, t) => m | (TWEAKS[t] || 0), 0);

  const b = [];
  const int32 = (v) => { b.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); };

  b[0] = bits(o.changeImpossibleEvolutions, false, false, o.randomizeTrainerNames, o.randomizeTrainerClassNames, o.makeEvolutionsEasier, o.removeTimeBasedEvolutions);
  b[1] = bits(o.baseStatsFollowEvolutions, o.baseStats === 'RANDOM', o.baseStats === 'SHUFFLE', o.baseStats === 'UNCHANGED', o.standardizeEXPCurves, false, false, false);
  b[2] = bits(o.types === 'RANDOM_FOLLOW_EVOLUTIONS', o.types === 'COMPLETELY_RANDOM', o.types === 'UNCHANGED', false, false, false, false, o.dualTypeOnly);
  b[3] = bits(o.abilities === 'UNCHANGED', o.abilities === 'RANDOMIZE', o.allowWonderGuard, o.abilitiesFollowEvolutions, o.banTrappingAbilities, o.banNegativeAbilities, o.banBadAbilities, false);
  b[4] = bits(false, o.starters === 'COMPLETELY_RANDOM', o.starters === 'UNCHANGED', o.starters === 'RANDOM_WITH_TWO_EVOLUTIONS', o.randomizeStartersHeldItems, true, false);
  // 5-10: custom starters (unused unless CUSTOM) — Bulbasaur/Charmander/Squirtle indexes
  for (const s of [1, 4, 7]) { b.push((s - 1) & 255, ((s - 1) >> 8) & 255); }
  b[11] = bits(o.movesets === 'COMPLETELY_RANDOM', o.movesets === 'RANDOM_PREFER_SAME_TYPE', o.movesets === 'UNCHANGED', o.movesets === 'METRONOME_ONLY', o.startWithGuaranteedMoves, o.reorderDamagingMoves) | (0 << 6);
  b[12] = (o.movesetsGoodDamagingPercent > 0 ? 0x80 : 0) | (o.movesetsGoodDamagingPercent | 0);
  b[13] = bits(o.trainers === 'UNCHANGED', o.trainers === 'RANDOM', o.trainers === 'DISTRIBUTED', o.trainers === 'MAINPLAYTHROUGH', o.trainers === 'TYPE_THEMED', o.trainers === 'TYPE_THEMED_ELITE4_GYMS');
  b[14] = (o.trainersForceFullyEvolved ? 0x80 : 0) | (o.trainersForceFullyEvolvedLevel | 0);
  b[15] = bits(o.wildRestriction === 'CATCH_EM_ALL', o.wild === 'AREA_MAPPING', o.wildRestriction === 'NONE', o.wildRestriction === 'TYPE_THEME_AREAS', o.wild === 'GLOBAL_MAPPING', o.wild === 'RANDOM', o.wild === 'UNCHANGED', o.useTimeBasedEncounters);
  b[16] = bits(o.useMinimumCatchRate, o.blockWildLegendaries, o.wildRestriction === 'SIMILAR_STRENGTH', o.randomizeWildPokemonHeldItems, true, false, false, false);
  b[17] = bits(o.statics === 'UNCHANGED', o.statics === 'RANDOM_MATCHING', o.statics === 'COMPLETELY_RANDOM', o.statics === 'SIMILAR_STRENGTH', o.limitMainGameLegendaries, false, false, false);
  b[18] = bits(o.tmsCompat === 'COMPLETELY_RANDOM', o.tmsCompat === 'RANDOM_PREFER_TYPE', o.tmsCompat === 'UNCHANGED', o.tms === 'RANDOM', o.tms === 'UNCHANGED', false, o.keepFieldMoveTMs, o.tmsCompat === 'FULL');
  b[19] = bits(false, false, false);
  b[20] = 0;
  b[21] = bits(o.tutorsCompat === 'COMPLETELY_RANDOM', o.tutorsCompat === 'RANDOM_PREFER_TYPE', o.tutorsCompat === 'UNCHANGED', o.tutors === 'RANDOM', o.tutors === 'UNCHANGED', false, o.keepFieldMoveTutors, o.tutorsCompat === 'FULL');
  b[22] = 0;
  b[23] = bits(o.trades === 'RANDOMIZE_GIVEN_AND_REQUESTED', o.trades === 'RANDOMIZE_GIVEN', false, false, false, false, o.trades === 'UNCHANGED');
  b[24] = bits(o.fieldItems === 'RANDOM', o.fieldItems === 'SHUFFLE', o.fieldItems === 'UNCHANGED', o.banBadRandomFieldItems, o.fieldItems === 'RANDOM_EVEN');
  b[25] = bits(o.randomizeMovePowers, o.randomizeMoveAccuracies, o.randomizeMovePPs, o.randomizeMoveTypes, o.randomizeMoveCategory, false);
  b[26] = bits(o.evolutions === 'UNCHANGED', o.evolutions === 'RANDOM', o.evosSimilarStrength, o.evosSameTyping, o.evosMaxThreeStages, o.evosForceChange, false, o.evolutions === 'RANDOM_EVERY_LEVEL');
  b[27] = bits(o.trainersUsePokemonOfSimilarStrength, o.rivalCarriesStarterThroughout, false, o.trainersBlockLegendaries, o.trainersBlockEarlyWonderGuard, false, false, o.betterTrainerMovesets);
  int32(0);          // 28-31 pokemon restrictions: none
  int32(tweakMask);  // 32-35 misc tweaks
  b.push(lvl(o.trainersLevelModifier)); // 36
  b.push(bits(o.shopItems === 'RANDOM', o.shopItems === 'SHUFFLE', o.shopItems === 'UNCHANGED', o.banBadRandomShopItems, false, false, false, o.guaranteeEvolutionItems)); // 37
  b.push(lvl(o.wildLevelModifier)); // 38
  b.push(bits(true, false, false, false, false, false, false, false)); // 39 exp curve mod = legendaries
  b.push(0); // 40 doubles / extra trainer mons
  b.push(0x08); // 41 aura unchanged
  b.push(bits(true, false, false, true, false, false, false, false)); // 42 totem & ally unchanged
  b.push(lvl(0)); // 43 totem level
  b.push(0, 0);   // 44-45 update stats/moves to gen
  b.push(0);      // 46 EXP curve: medium fast
  b.push(lvl(0)); // 47 static level
  b.push(0);      // 48 trainer held items
  b.push(bits(o.pickupItems === 'RANDOM', o.pickupItems === 'UNCHANGED', true, false)); // 49
  b.push(0 | (((o.minimumCatchRateLevel | 0 || 1) - 1) << 3)); // 50
  b.push(0); // rom name length (randomizer fills it in)

  if (b.length !== 52 || b.some(v => v === undefined)) throw new Error('settings layout error');
  const body = Buffer.from(b);
  const tail = Buffer.alloc(8);
  tail.writeUInt32BE(crc32(body) >>> 0, 0); // checksum
  tail.writeUInt32BE(0, 4);                 // custom names checksum (not checked by CLI)
  const str = Buffer.from(Buffer.concat([body, tail]).toString('base64'), 'utf8');

  const head = Buffer.alloc(8);
  head.writeInt32BE(VERSION, 0);
  head.writeInt32BE(str.length, 4);
  return Buffer.concat([head, str]);
}

module.exports = { build, DEFAULTS, TWEAKS };
