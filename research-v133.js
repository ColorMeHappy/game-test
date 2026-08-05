"use strict";

/*
 * BioCore Defense v133
 * Preserved every established route while making the remaining manual lanes
 * visibly curved at the real Research Lab zoom level.
 */
(() => {
  const VERSION = 136;
  const TREE_WIDTH = 7000;
  const TREE_HEIGHT = 4300;

  const branchMeta = {
    Platform: { title: "PLATFORM NETWORK", subtitle: "Fortification and construction", color: "#72d8b2", focusId: "platformCore", focusAlign: 0.5, labelAnchorId: "platformCore", labelSide: "below", labelDistance: 170 },
    Plasma: { title: "PLASMA TOWER", subtitle: "Adaptive energy projectiles", color: "#68c7ff", focusId: "plasmaCore", focusAlign: 0.32, labelAnchorId: "plasmaCore", labelSide: "below", labelDistance: 170, labelOffsetX: -70 },
    Frost: { title: "FROST TOWER", subtitle: "Control and frozen reactions", color: "#86e7ff", focusId: "cryoLattice", focusAlign: 0.68, labelAnchorId: "cryoLattice", labelSide: "below", labelDistance: 170 },
    Sniper: { title: "SNIPER RAIL", subtitle: "Priority kills and vulnerability", color: "#e0a6cf", focusId: "sniperRailUnlock", focusAlign: 0.68, labelAnchorId: "sniperRailUnlock", labelSide: "above", labelDistance: 175, labelOffsetX: 60 },
    Tesla: { title: "TESLA TOWER", subtitle: "Chains, charge and overload", color: "#a79cff", focusId: "teslaRelay", focusAlign: 0.32, labelAnchorId: "teslaRelay", labelSide: "above", labelDistance: 180 },
    Cannon: { title: "CANNON TOWER", subtitle: "Impact control and delayed blasts", color: "#f1b35f", focusId: "cannonFoundry", focusAlign: 0.32, labelAnchorId: "cannonFoundry", labelSide: "above", labelDistance: 175 },
    Factory: { title: "BIO FACTORY", subtitle: "Grid processing and material economy", color: "#8cdeb0", focusId: "factoryCore", focusAlign: 0.5, labelAnchorId: "factoryCore", labelSide: "above", labelDistance: 175, labelOffsetX: -20 },
    Reactor: { title: "REACTOR CORE", subtitle: "Integrity, defense and emergency systems", color: "#f0c878", focusId: "reactorCore", focusAlign: 0.5, labelAnchorId: "reactorCore", labelSide: "above", labelDistance: 175 },
    Ability: { title: "CORE ABILITIES", subtitle: "Laser, gravity, barrier and artillery protocols", color: "#ffb989", focusId: "abilityCore", focusAlign: 0.3, labelAnchorId: "abilityCore", labelSide: "above", labelDistance: 180 }
  };

  const apexProtocols = {
    plasma: {
      name: "Resonant Cascade",
      text: "Every fifth shot releases an extra plasma echo for 70% damage. If no second target exists, the primary target takes a 45% echo."
    },
    frost: {
      name: "Permafrost Lattice",
      text: "Ground slow becomes 4 percentage points stronger and every fifth pulse briefly freezes the leading ground enemy."
    },
    sniper: {
      name: "Perfect Firing Solution",
      text: "Every fourth shot is a guaranteed critical hit."
    },
    tesla: {
      name: "Infinite Conduction",
      text: "Chain lightning gains 2 additional jumps and 20% more jump distance."
    },
    cannon: {
      name: "Siege Shock",
      text: "Explosion radius increases by 20% and impact knockback becomes 35% stronger."
    }
  };

  function researchNode(
    id,
    name,
    branch,
    type,
    kind,
    cost,
    px,
    py,
    parents,
    text,
    options = {}
  ) {
    return {
      id,
      name,
      branch,
      type,
      researchKind: kind,
      cost,
      px,
      py,
      x: px / TREE_WIDTH * 100,
      y: py / TREE_HEIGHT * 100,
      parents,
      text,
      ...options
    };
  }

  const treeNodes = [
    researchNode("platformCore", "Platform Network", "Platform", "Starting System", "core", 0, 3000, 2100, [], "The central construction protocol. Platforms and Plasma are available from the start.", { unlocked: true }),
    researchNode("platformReinforced", "Reinforced Foundation", "Platform", "Platform Upgrade", "enhancement", 4, 2780, 1840, ["platformCore"], "Platform maximum HP +30%."),
    researchNode("platformEfficient", "Efficient Fabrication", "Platform", "Platform Upgrade", "stat", 4, 3220, 1840, ["platformCore"], "Paid Platforms cost 85 instead of 100 materials."),
    researchNode("platformAutoRepair", "Nano Repair Mesh", "Platform", "Platform Mechanic", "mechanic", 6, 2550, 1580, ["platformReinforced"], "Platforms repair 1.2% maximum HP each second while pressure is absent."),
    researchNode("platformShield", "Energy Shield", "Platform", "Platform Mechanic", "mechanic", 7, 2850, 1580, ["platformReinforced"], "Each Platform gains a rechargeable 220 point energy shield."),
    researchNode("platformPressure", "Pressure Diffuser", "Platform", "Platform Mechanic", "mechanic", 6, 3150, 1580, ["platformEfficient"], "Concentrated horde pressure deals 22% less damage."),
    researchNode("rangeOptics", "Command Lattice", "Platform", "Network Enhancement", "enhancement", 7, 3450, 1580, ["platformEfficient"], "All towers gain +8% range. Towers installed on Platforms also gain +8% damage."),
    researchNode("platformWaveRestore", "Wave Reconstruction", "Platform", "Platform Mechanic", "mechanic", 8, 2800, 1320, ["platformAutoRepair", "platformShield"], "Surviving Platforms restore 20% HP and fully recharge their shields after every wave."),
    researchNode("platformRuinProtocol", "Last Stand Relay", "Platform", "Platform Mechanic", "mechanic", 8, 3200, 1320, ["platformPressure", "rangeOptics"], "Ruins empower nearby surviving towers with +15% damage."),
    researchNode("platformExpansion", "Expanded Dual Deck", "Platform", "Platform Keystone", "mechanic", 11, 3000, 1060, ["platformWaveRestore", "platformRuinProtocol"], "Platforms expand to a 10x8 grid allocation and accept two full-size tower sockets."),
    researchNode("upgradeFoundry", "Platform Mastery", "Platform", "Branch Mastery", "mastery", 13, 3000, 800, ["platformExpansion"], "Platform branch complete. Tower level upgrades cost 8% less."),

    researchNode("plasmaCore", "Plasma Tower", "Plasma", "Starting Tower", "core", 0, 3650, 2100, ["platformCore"], "Flexible energy tower available from the beginning.", { unlocked: true }),
    researchNode("plasmaDamageI", "Plasma Compression", "Plasma", "Basic Statistic", "stat", 3, 3900, 1830, ["plasmaCore"], "Plasma damage +4."),
    researchNode("plasmaFocus", "Focused Lens", "Plasma", "Basic Statistic", "stat", 3, 3900, 2100, ["plasmaCore"], "Plasma range +8%."),
    researchNode("plasmaAlternator", "Fast Alternator", "Plasma", "Basic Statistic", "stat", 3, 3900, 2370, ["plasmaCore"], "Plasma attack interval -10%."),
    researchNode("plasmaBounce", "Plasma Bounce", "Plasma", "New Mechanic", "mechanic", 5, 4180, 1650, ["plasmaDamageI"], "A hit splits toward the nearest additional enemy for 68% damage."),
    researchNode("plasmaOvercharge", "Overcharged Core", "Plasma", "New Mechanic", "mechanic", 5, 4180, 1830, ["plasmaDamageI"], "Every sixth shot deals 85% additional damage."),
    researchNode("plasmaMelt", "Melting Core", "Plasma", "New Mechanic", "mechanic", 6, 4180, 2010, ["plasmaFocus"], "Hits permanently melt a small amount of enemy armor, up to 20%."),
    researchNode("plasmaTrail", "Plasma Trail", "Plasma", "New Mechanic", "mechanic", 6, 4180, 2190, ["plasmaFocus"], "Shots leave a short-lived damaging trail across the battlefield."),
    researchNode("plasmaCritCalibration", "Critical Calibration", "Plasma", "Basic Statistic", "stat", 4, 4180, 2370, ["plasmaAlternator"], "Plasma gains 10% critical chance."),
    researchNode("plasmaChainReaction", "Chain Reaction", "Plasma", "Mechanic Enhancement", "enhancement", 7, 4470, 1650, ["plasmaBounce"], "Plasma Bounce gains one more jump and every bounce keeps full damage."),
    researchNode("plasmaExplosion", "Plasma Explosion", "Plasma", "New Mechanic", "mechanic", 7, 4470, 1830, ["plasmaOvercharge"], "An enemy killed by Plasma releases a small energy explosion."),
    researchNode("plasmaMagneticPull", "Magnetic Pull", "Plasma", "New Mechanic", "mechanic", 7, 4470, 2010, ["plasmaMelt"], "Hits have a 22% chance to pull nearby enemies into a tighter group."),
    researchNode("plasmaPiercer", "Fusion Culverin Blueprint", "Plasma", "Evolution Unlock", "enhancement", 8, 4470, 2190, ["plasmaTrail"], "Unlocks Fusion Culverin and its heavy heat burst."),
    researchNode("plasmaCriticalSurge", "Critical Surge", "Plasma", "New Mechanic", "mechanic", 8, 4470, 2370, ["plasmaCritCalibration"], "A critical hit immediately releases a second 70% charge."),
    researchNode("plasmaOverdrive", "Repeater Matrix Blueprint", "Plasma", "Evolution Unlock", "enhancement", 8, 4470, 2550, ["plasmaAlternator"], "Unlocks Repeater Matrix and improves attack speed and cost scaling."),
    researchNode("plasmaMastery", "Harmonic Plasma Core", "Plasma", "Branch Mastery", "mastery", 13, 4800, 2100, ["plasmaChainReaction", "plasmaExplosion", "plasmaMagneticPull", "plasmaPiercer", "plasmaCriticalSurge", "plasmaOverdrive"], "Plasma branch complete. Level damage scaling improves and advanced synergies become available."),

    researchNode("cryoLattice", "Frost Tower Blueprint", "Frost", "Tower Unlock", "unlock", 4, 2350, 1750, ["platformCore"], "Unlocks Frost Tower for Campaign and No Rating Endless."),
    researchNode("frostRadius", "Wider Vapor", "Frost", "Basic Statistic", "stat", 4, 2080, 1480, ["cryoLattice"], "Frost radius +10%."),
    researchNode("frostDuration", "Long Chill", "Frost", "Basic Statistic", "stat", 4, 2080, 1750, ["cryoLattice"], "Slow duration +25%."),
    researchNode("frostDamageLab", "Cryogenic Pressure", "Frost", "Basic Statistic", "stat", 4, 2080, 2020, ["cryoLattice"], "Frost slow strength improves while respecting the control cap."),
    researchNode("frostDeepFreeze", "Deep Freeze", "Frost", "New Mechanic", "mechanic", 6, 1800, 1660, ["frostDuration"], "Continuous exposure fully freezes a ground enemy."),
    researchNode("frostBrittle", "Shatter Core Blueprint", "Frost", "Evolution Unlock", "enhancement", 6, 1800, 1480, ["frostRadius"], "Unlocks Shatter Core. Frozen enemies also receive 22% more damage."),
    researchNode("frostSnowstorm", "Snowstorm", "Frost", "New Mechanic", "mechanic", 6, 1800, 1300, ["frostRadius"], "Frost pulses leave slowing ice on the ground."),
    researchNode("frostCryogenicCore", "Cryogenic Core", "Frost", "Mechanic Enhancement", "enhancement", 6, 1800, 1840, ["frostDamageLab"], "The more enemies inside the aura, the stronger its slowing force."),
    researchNode("frostEfficiency", "Efficient Coolant", "Frost", "Tower Enhancement", "enhancement", 5, 1800, 2020, ["frostDamageLab"], "Frost construction cost -8%."),
    researchNode("frostIceExplosion", "Ice Explosion", "Frost", "New Mechanic", "mechanic", 7, 1510, 1660, ["frostDeepFreeze"], "A frozen enemy explodes into damaging ice when it dies."),
    researchNode("frostChain", "Frost Chain", "Frost", "New Mechanic", "mechanic", 7, 1510, 1480, ["frostBrittle"], "A full freeze spreads a short freeze to a nearby enemy."),
    researchNode("frostCrystalSpike", "Crystal Spike", "Frost", "New Mechanic", "mechanic", 7, 1510, 1300, ["frostSnowstorm"], "Periodic ice spikes damage and briefly pin a ground enemy."),
    researchNode("absoluteZero", "Cryo Field Blueprint", "Frost", "Evolution Unlock", "enhancement", 8, 1510, 1840, ["frostCryogenicCore"], "Unlocks Cryo Field. Heavily chilled enemies also lose Spitter and Shield Carrier abilities."),
    researchNode("frostFrozenDeath", "Frozen Death", "Frost", "New Mechanic", "mechanic", 8, 1510, 2020, ["frostEfficiency"], "A chilled enemy can leave a freezing cloud when it dies."),
    researchNode("frostMastery", "Zero Point Lattice", "Frost", "Branch Mastery", "mastery", 13, 1170, 1660, ["frostIceExplosion", "frostChain", "frostCrystalSpike", "absoluteZero", "frostFrozenDeath"], "Frost branch complete. Frozen reactions are stronger and advanced synergies become available."),

    researchNode("sniperRailUnlock", "Sniper Rail Blueprint", "Sniper", "Tower Unlock", "unlock", 6, 2350, 2680, ["platformCore"], "Unlocks Sniper Rail for Campaign and No Rating Endless."),
    researchNode("sniperCaliber", "Heavy Caliber", "Sniper", "Basic Statistic", "stat", 4, 2080, 2430, ["sniperRailUnlock"], "Sniper damage +18."),
    researchNode("sniperOptics", "Long Optics", "Sniper", "Basic Statistic", "stat", 4, 2080, 2630, ["sniperRailUnlock"], "Sniper range +10%."),
    researchNode("sniperReload", "Smooth Charging", "Sniper", "Basic Statistic", "stat", 4, 2080, 2830, ["sniperRailUnlock"], "Charge and reload time -14%."),
    researchNode("sniperCritCalibration", "Critical Optics", "Sniper", "Basic Statistic", "stat", 5, 2080, 3030, ["sniperRailUnlock"], "Sniper gains 16% critical chance."),
    researchNode("sniperHunter", "Hunter Protocol", "Sniper", "New Mechanic", "mechanic", 5, 1800, 2330, ["sniperCaliber"], "Bosses and large enemies receive stronger target priority and +20% damage."),
    researchNode("sniperBossHunter", "Execution Protocol Blueprint", "Sniper", "Evolution Unlock", "enhancement", 7, 1800, 2510, ["sniperCaliber"], "Unlocks Execution Protocol. Non-boss enemies below 20% HP are also executed."),
    researchNode("sniperStabilizer", "Penetrator Rail Blueprint", "Sniper", "Evolution Unlock", "enhancement", 6, 1800, 2690, ["sniperOptics"], "Unlocks Penetrator Rail. Shots also pierce one additional enemy."),
    researchNode("sniperWeakSpot", "Weak Spot", "Sniper", "New Mechanic", "mechanic", 6, 1800, 2870, ["sniperOptics"], "A hit makes its target take 14% more damage from every tower for 4 seconds."),
    researchNode("sniperRicochet", "Ricochet Bullet", "Sniper", "New Mechanic", "mechanic", 7, 1800, 3050, ["sniperReload"], "A killing shot jumps to the nearest enemy for 70% damage."),
    researchNode("sniperRailgun", "Railgun", "Sniper", "New Mechanic", "mechanic", 8, 1510, 2330, ["sniperHunter"], "Every sixth shot crosses the entire battlefield and damages every enemy on its line."),
    researchNode("sniperDoubleTap", "Double Tap", "Sniper", "New Mechanic", "mechanic", 8, 1510, 2510, ["sniperBossHunter"], "An 18% chance immediately fires a second 65% shot."),
    researchNode("sniperHyperVelocity", "Hyper Velocity", "Sniper", "New Mechanic", "mechanic", 8, 1510, 2690, ["sniperStabilizer"], "Sniper shots ignore armor."),
    researchNode("sniperChargeCoils", "Charge Coils", "Sniper", "Mechanic Enhancement", "enhancement", 7, 1510, 2870, ["sniperWeakSpot"], "Sniper charge and reload time -8% more."),
    researchNode("sniperMarkSpread", "Shared Telemetry", "Sniper", "Mechanic Enhancement", "enhancement", 8, 1510, 3050, ["sniperRicochet"], "Weak Spot lasts 2 seconds longer and ricochet range increases."),
    researchNode("sniperMastery", "Perfect Firing Solution", "Sniper", "Branch Mastery", "mastery", 13, 1170, 2680, ["sniperRailgun", "sniperHyperVelocity", "sniperChargeCoils", "sniperDoubleTap", "sniperMarkSpread"], "Sniper branch complete. Priority damage improves and advanced synergies become available."),

    researchNode("teslaRelay", "Tesla Tower Blueprint", "Tesla", "Tower Unlock", "unlock", 6, 3600, 1050, ["platformCore"], "Unlocks Tesla Tower for Campaign and No Rating Endless."),
    researchNode("teslaCore", "Charged Core", "Tesla", "Basic Statistic", "stat", 4, 3870, 700, ["teslaRelay"], "Tesla base damage +6."),
    researchNode("teslaRange", "Extended Induction", "Tesla", "Basic Statistic", "stat", 4, 3870, 1050, ["teslaRelay"], "Tesla range +10%."),
    researchNode("teslaChainCount", "Arc Multiplexer", "Tesla", "Basic Statistic", "stat", 4, 3870, 1400, ["teslaRelay"], "Tesla gains one additional chain target."),
    researchNode("teslaStaticCharge", "Static Charge", "Tesla", "New Mechanic", "mechanic", 6, 4140, 550, ["teslaCore"], "Continuous attacks against one primary target ramp up to 500% damage. Switching target resets it."),
    researchNode("teslaCapacitor", "Capacitor", "Tesla", "New Mechanic", "mechanic", 7, 4140, 730, ["teslaCore"], "Idle time charges the next discharge up to +150% damage."),
    researchNode("teslaStormField", "Storm Field", "Tesla", "New Mechanic", "mechanic", 7, 4140, 910, ["teslaRange"], "A discharge can leave a damaging electric field on the ground."),
    researchNode("teslaChargeSpeed", "Fast Induction", "Tesla", "Mechanic Enhancement", "enhancement", 5, 4140, 1090, ["teslaRange"], "Initial Tesla charge time -12%."),
    researchNode("teslaChain", "Arc Node Blueprint", "Tesla", "Evolution Unlock", "enhancement", 6, 4140, 1270, ["teslaChainCount"], "Unlocks Arc Node. Chain jump distance also increases by 35%."),
    researchNode("teslaSuperConductor", "Super Conductor", "Tesla", "New Mechanic", "mechanic", 6, 4140, 1450, ["teslaChainCount"], "Every new jump deals 14% more damage than the previous jump."),
    researchNode("teslaCoil", "Autonomous Tesla Coil", "Tesla", "New Mechanic", "mechanic", 8, 4430, 550, ["teslaStaticCharge"], "Every 5 seconds the tower fires a free lightning bolt without starting a charge cycle."),
    researchNode("teslaCooling", "Ceramic Heat Sinks", "Tesla", "Cooldown Reduction", "enhancement", 6, 4430, 730, ["teslaCapacitor"], "Reduces Tesla overheat recovery from 2.0 to 1.6 seconds."),
    researchNode("teslaOverload", "Overload", "Tesla", "New Mechanic", "mechanic", 8, 4430, 910, ["teslaStormField"], "A full three-second attack ends with a large electric shockwave."),
    researchNode("teslaInsulation", "Thermal Insulation", "Tesla", "Heat Capacity", "enhancement", 7, 4430, 1090, ["teslaChargeSpeed"], "Reduces heat buildup by 20%, extending continuous fire from 3.0 to 3.75 seconds before overheat."),
    researchNode("stormNetwork", "Storm Spire Blueprint", "Tesla", "Evolution Unlock", "enhancement", 8, 4430, 1270, ["teslaChain"], "Unlocks Storm Spire. Discharges can also call a powerful lightning strike from above."),
    researchNode("teslaDensity", "Dense Arc Logic", "Tesla", "Mechanic Enhancement", "enhancement", 7, 4430, 1450, ["teslaSuperConductor"], "Dense chains gain a further +10% discharge damage."),
    researchNode("teslaMastery", "Storm Network", "Tesla", "Branch Mastery", "mastery", 13, 5100, 1000, ["teslaCoil", "teslaCooling", "stormNetwork", "teslaDensity", "teslaOverload", "teslaInsulation"], "Tesla branch complete. Arc control improves and advanced synergies become available."),

    researchNode("cannonFoundry", "Cannon Tower Blueprint", "Cannon", "Tower Unlock", "unlock", 6, 3600, 3050, ["platformCore"], "Unlocks Cannon Tower. Its explosions push small ground enemies backward."),
    researchNode("cannonDamageI", "Heavy Propellant", "Cannon", "Basic Statistic", "stat", 4, 3870, 2800, ["cannonFoundry"], "Cannon damage +10."),
    researchNode("cannonRange", "Ballistic Computer", "Cannon", "Basic Statistic", "stat", 4, 3870, 3100, ["cannonFoundry"], "Cannon range +8%."),
    researchNode("cannonReload", "Hydraulic Loader", "Cannon", "Basic Statistic", "stat", 4, 3870, 3400, ["cannonFoundry"], "Cannon reload time -10%."),
    researchNode("cannonVelocity", "Accelerated Shell", "Cannon", "Basic Statistic", "stat", 4, 3870, 3700, ["cannonFoundry"], "Shell visual travel time -28% and impact knockback improves."),
    researchNode("cannonAftershock", "Aftershock", "Cannon", "New Mechanic", "mechanic", 6, 4140, 2700, ["cannonDamageI"], "After impact, a shell bounces forward and causes a second 55% explosion."),
    researchNode("cannonArmorBreaker", "Armor Breaker", "Cannon", "New Mechanic", "mechanic", 7, 4140, 2880, ["cannonDamageI"], "Explosion hits permanently remove up to 24% armor."),
    researchNode("cannonEarthquake", "Earthquake", "Cannon", "New Mechanic", "mechanic", 6, 4140, 3060, ["cannonRange"], "An impact leaves a slowing shockwave that repeatedly pushes small enemies."),
    researchNode("cannonBlast", "Cluster Shells Blueprint", "Cannon", "Evolution Unlock", "enhancement", 6, 4140, 3240, ["cannonRange"], "Unlocks Cluster Shells. Cannon impacts also release three small fragment blasts."),
    researchNode("cannonBurningGround", "Burning Ground", "Cannon", "New Mechanic", "mechanic", 7, 4140, 3420, ["cannonReload"], "An explosion leaves a damaging burning area."),
    researchNode("cannonTripleDetonation", "Triple Detonation", "Cannon", "Mechanic Enhancement", "enhancement", 7, 4430, 2700, ["cannonAftershock"], "Aftershock gains a third 38% explosion."),
    researchNode("cannonMeteor", "Meteor Strike", "Cannon", "New Mechanic", "mechanic", 9, 4430, 2880, ["cannonArmorBreaker"], "A 12% chance replaces the normal impact with a delayed high-damage strike from above."),
    researchNode("cannonShock", "Shock Lining", "Cannon", "Mechanic Enhancement", "enhancement", 7, 4430, 3060, ["cannonEarthquake"], "Concussion and earthquake slow affected enemies more strongly."),
    researchNode("cannonFracture", "Fracture Payload", "Cannon", "Mechanic Enhancement", "enhancement", 7, 4430, 3240, ["cannonBlast"], "Breach lasts longer and increases vulnerability by 4%."),
    researchNode("cannonGiantShell", "Giant Shell", "Cannon", "New Mechanic", "mechanic", 8, 4430, 3420, ["cannonBurningGround"], "Every fifth shot becomes a huge shell with +110% damage and a larger radius."),
    researchNode("cannonSiege", "Siege Chamber Blueprint", "Cannon", "Evolution Unlock", "enhancement", 8, 4720, 3240, ["cannonFracture"], "Unlocks Siege Chamber and improves direct Cannon impacts.", { requiredResearch: ["cannonGiantShell"] }),
    researchNode("cannonMastery", "Cataclysm Foundry", "Cannon", "Branch Mastery", "mastery", 13, 5400, 3150, ["cannonTripleDetonation", "cannonShock", "cannonGiantShell", "cannonMeteor", "cannonSiege"], "Cannon branch complete. Impact radius improves and advanced synergies become available."),

    researchNode("factoryCore", "Grid Bio Factory", "Factory", "Infrastructure Unlock", "unlock", 3, 3150, 3250, ["platformCore"], "Factories snap to the same 10 px construction grid as Platforms.", { requiredResearch: ["platformEfficient"] }),
    researchNode("refineryCatalyst", "Material Catalyst", "Factory", "Factory Statistic", "stat", 4, 2900, 3500, ["factoryCore"], "Biomass conversion produces 15% more materials."),
    researchNode("refineryFlow", "Faster Processing", "Factory", "Factory Statistic", "stat", 4, 3150, 3500, ["factoryCore"], "Biomass processing speed +25%."),
    researchNode("factoryDouble", "Double Conversion", "Factory", "New Mechanic", "mechanic", 6, 3400, 3500, ["factoryCore"], "Each processed biomass packet has a 20% chance to produce twice the materials."),
    researchNode("refineryPermit", "Expanded Capacity", "Factory", "Factory Enhancement", "enhancement", 6, 2900, 3750, ["refineryCatalyst"], "Allows one additional Bio Factory."),
    researchNode("factoryStorage", "Deep Storage", "Factory", "Factory Enhancement", "enhancement", 6, 3150, 3750, ["refineryFlow"], "Allows one more Bio Factory and improves processing stability."),
    researchNode("cityFunding", "Material Logistics", "Factory", "Economy Enhancement", "enhancement", 6, 3400, 3750, ["factoryDouble"], "Tower printing costs are reduced by 7%."),
    researchNode("bossSalvage", "Boss Salvage", "Factory", "Economy Mechanic", "mechanic", 7, 2900, 3990, ["refineryPermit"], "Boss kills extract additional Technology Cores."),
    researchNode("salvageProtocol", "Salvage Protocol", "Factory", "Economy Enhancement", "enhancement", 7, 3150, 3990, ["factoryStorage"], "Enemy biomass rewards +10%."),
    researchNode("startingCapital", "Reserve Materials", "Factory", "Economy Enhancement", "enhancement", 7, 3400, 3990, ["cityFunding"], "Start every run with +25 materials."),
    researchNode("factoryMastery", "Closed Material Loop", "Factory", "Branch Mastery", "mastery", 11, 3150, 4210, ["bossSalvage", "salvageProtocol", "startingCapital"], "Factory branch complete. Material yield gains another +10%."),

    researchNode("reactorCore", "Reactor Systems", "Reactor", "Infrastructure Unlock", "unlock", 3, 2150, 3330, ["platformCore"], "Unlocks permanent Reactor integrity and emergency systems.", { requiredResearch: ["platformReinforced"] }),
    researchNode("reactorIntegrity", "Reinforced Reactor", "Reactor", "Reactor Statistic", "stat", 5, 1850, 3580, ["reactorCore"], "Maximum Reactor integrity increases from 100 to 140."),
    researchNode("reactorRegen", "Core Regeneration", "Reactor", "New Mechanic", "mechanic", 6, 2150, 3580, ["reactorCore"], "After six seconds without damage, the Reactor regenerates 0.45 integrity per second."),
    researchNode("coreEfficiency", "Core Efficiency", "Reactor", "Reactor Enhancement", "enhancement", 5, 2450, 3580, ["reactorCore"], "All combat towers gain +3 base damage."),
    researchNode("reactorPulse", "Energy Impulse", "Reactor", "New Mechanic", "mechanic", 7, 1750, 3830, ["reactorIntegrity"], "Every 24 seconds, a Reactor pulse damages and pushes nearby enemies."),
    researchNode("reactorShield", "Emergency Shield", "Reactor", "New Mechanic", "mechanic", 8, 2050, 3830, ["reactorIntegrity", "reactorRegen"], "Once per run, lethal damage is blocked and 28 integrity is restored."),
    researchNode("reactorAura", "Defense Uplink", "Reactor", "New Mechanic", "mechanic", 7, 2350, 3830, ["coreEfficiency"], "Towers near the Reactor gain +12% damage and fire 8% faster."),
    researchNode("reactorCrisis", "Crisis Acceleration", "Reactor", "New Mechanic", "mechanic", 8, 2650, 3830, ["coreEfficiency"], "Taking Reactor damage accelerates active ability recovery by 25% for six seconds."),
    researchNode("reactorMastery", "Autonomous Bastion", "Reactor", "Branch Mastery", "mastery", 12, 2200, 4150, ["reactorPulse", "reactorShield", "reactorAura", "reactorCrisis"], "Reactor branch complete. Regeneration and emergency systems improve."),

    researchNode("abilityCore", "Core Ability Network", "Ability", "Independent Branch", "core", 4, 5250, 2100, [], "Opens the independent research network for active battlefield abilities.", { unlockAt: 1 }),
    researchNode("orbitalLaserFocus", "Orbital Laser Focus", "Ability", "Orbital Sub-branch", "enhancement", 7, 5550, 1550, ["abilityCore"], "Orbital Laser damage +18%.", { unlockAt: 2, requiredAbilityUnlock: "orbitalLaser" }),
    researchNode("gravityWellFocus", "Gravity Core Focus", "Ability", "Gravity Sub-branch", "enhancement", 7, 5550, 2650, ["abilityCore"], "Gravity Well pull strength +20%.", { unlockAt: 2, requiredAbilityUnlock: "gravityWell" }),
    researchNode("orbitalLaserDuration", "Sustained Beam", "Ability", "Ability Upgrade", "enhancement", 7, 5850, 1350, ["orbitalLaserFocus"], "Orbital Laser duration +0.8 seconds.", { requiredAbilityUnlock: "orbitalLaser" }),
    researchNode("orbitalLaserCooldown", "Fast Reposition", "Ability", "Ability Upgrade", "enhancement", 7, 5850, 1550, ["orbitalLaserFocus"], "Orbital Laser cooldown -15%.", { requiredAbilityUnlock: "orbitalLaser" }),
    researchNode("orbitalLaserRadius", "Wide Convergence", "Ability", "Ability Upgrade", "enhancement", 7, 5850, 1750, ["orbitalLaserFocus"], "Orbital Laser radius +12%.", { requiredAbilityUnlock: "orbitalLaser" }),
    researchNode("gravityWellRadius", "Event Horizon", "Ability", "Ability Upgrade", "enhancement", 7, 5850, 2450, ["gravityWellFocus"], "Gravity Well radius +15%.", { requiredAbilityUnlock: "gravityWell" }),
    researchNode("gravityWellDuration", "Stable Singularity", "Ability", "Ability Upgrade", "enhancement", 7, 5850, 2650, ["gravityWellFocus"], "Gravity Well duration +0.8 seconds.", { requiredAbilityUnlock: "gravityWell" }),
    researchNode("gravityWellCooldown", "Compressed Recovery", "Ability", "Ability Upgrade", "enhancement", 7, 5850, 2850, ["gravityWellFocus"], "Gravity Well cooldown -15%.", { requiredAbilityUnlock: "gravityWell" }),
    researchNode("orbitalLaserBurn", "Burn Trail", "Ability", "Ability Upgrade", "mechanic", 8, 6150, 1350, ["orbitalLaserDuration"], "The beam leaves a stronger burning trail.", { requiredAbilityUnlock: "orbitalLaser" }),
    researchNode("orbitalLaserSolar", "Overcharge Matrix", "Ability", "Laser Upgrade", "mechanic", 10, 6150, 1550, ["orbitalLaserCooldown"], "The original Orbital Laser gains +35% damage, +30% impact radius and a wider beam. This is a passive upgrade, not a separate ability.", { requiredAbilityUnlock: "orbitalLaser" }),
    researchNode("orbitalLaserSweep", "Guidance Extension", "Ability", "Laser Upgrade", "mechanic", 10, 6150, 1750, ["orbitalLaserRadius"], "The original Orbital Laser follows the cursor 65% faster and remains active 1.2 seconds longer. It stacks with Overcharge Matrix.", { requiredAbilityUnlock: "orbitalLaser" }),
    researchNode("plasmaWallCore", "Plasma Wall", "Ability", "Ability Protocol", "core", 7, 5550, 2100, ["abilityCore"], "Unlocks a two-point energy wall that redirects ground enemies around its collision field."),
    researchNode("plasmaWallDuration", "Sustained Barrier", "Ability", "Ability Upgrade", "enhancement", 8, 5850, 2000, ["plasmaWallCore"], "Plasma Wall duration +5 seconds and maximum length +25%.", { requiredAbilityUnlock: "plasmaWall" }),
    researchNode("plasmaWallRepulsion", "Repulsion Lattice", "Ability", "Ability Upgrade", "mechanic", 9, 5850, 2200, ["plasmaWallCore"], "Enemies near the wall are slowed and receive periodic plasma damage. Cooldown is reduced by 12%.", { requiredAbilityUnlock: "plasmaWall" }),
    researchNode("bombardmentCore", "Directional Bombardment", "Ability", "Ability Protocol", "core", 7, 5550, 3400, ["abilityCore"], "Unlocks a two-point directional artillery strike that advances through a selected corridor."),
    researchNode("bombardmentPayload", "Heavy Payload", "Ability", "Ability Upgrade", "enhancement", 8, 5850, 3300, ["bombardmentCore"], "Bombardment damage +30% and blast radius +15%.", { requiredAbilityUnlock: "bombardment" }),
    researchNode("bombardmentSalvo", "Saturation Salvo", "Ability", "Ability Upgrade", "mechanic", 9, 5850, 3500, ["bombardmentCore"], "Adds three shells, extends the selected corridor and reduces delay between impacts.", { requiredAbilityUnlock: "bombardment" }),
    researchNode("abilityMastery", "Battlefield Command", "Ability", "Branch Mastery", "mastery", 12, 6550, 2400, ["orbitalLaserBurn", "orbitalLaserSolar", "orbitalLaserSweep", "gravityWellRadius", "gravityWellDuration", "gravityWellCooldown", "plasmaWallDuration", "plasmaWallRepulsion", "bombardmentPayload", "bombardmentSalvo"], "All four active abilities gain another 10% cooldown reduction. Activating one ability shortens the remaining cooldowns of the other protocols.")
  ];

  const synergyDefinitions = [
    {
      id: "teslaFrost",
      name: "Supercooled Conduction",
      towers: ["tesla", "frost"],
      roots: ["teslaRelay", "cryoLattice"],
      masteries: ["teslaMastery", "frostMastery"],
      levelOne: "Frozen targets grant Tesla +2 chain jumps.",
      levelTwo: "Those bonus jumps deal +20% damage and briefly spread chill.",
      costs: [8, 12]
    },
    {
      id: "plasmaCannon",
      name: "Volatile Plasma Mark",
      towers: ["plasma", "cannon"],
      roots: ["plasmaCore", "cannonFoundry"],
      masteries: ["plasmaMastery", "cannonMastery"],
      levelOne: "Plasma marks targets. Cannon consumes the mark for a bonus explosion.",
      levelTwo: "The bonus explosion gains +45% radius and spreads the mark.",
      costs: [8, 12]
    },
    {
      id: "sniperCannon",
      name: "Explosive Weak Point",
      towers: ["sniper", "cannon"],
      roots: ["sniperRailUnlock", "cannonFoundry"],
      masteries: ["sniperMastery", "cannonMastery"],
      levelOne: "Cannon deals +20% damage to targets marked by Sniper.",
      levelTwo: "Explosion hits spread a shorter Weak Spot to nearby enemies.",
      costs: [8, 12]
    },
    {
      id: "frostPlasma",
      name: "Thermal Shatter",
      towers: ["frost", "plasma"],
      roots: ["cryoLattice", "plasmaCore"],
      masteries: ["frostMastery", "plasmaMastery"],
      levelOne: "Plasma shatters frozen enemies into damaging ice fragments.",
      levelTwo: "Plasma Trails also chill every enemy they touch.",
      costs: [8, 12]
    },
    {
      id: "teslaPlasma",
      name: "Ionized Plasma",
      towers: ["tesla", "plasma"],
      roots: ["teslaRelay", "plasmaCore"],
      masteries: ["teslaMastery", "plasmaMastery"],
      levelOne: "Plasma hitting an electrified enemy releases an extra discharge.",
      levelTwo: "The discharge jumps to one nearby electrified target.",
      costs: [8, 12]
    },
    {
      id: "cannonTesla",
      name: "Conductive Crater",
      towers: ["cannon", "tesla"],
      roots: ["cannonFoundry", "teslaRelay"],
      masteries: ["cannonMastery", "teslaMastery"],
      levelOne: "Cannon explosions leave a conducting zone that extends Tesla jumps.",
      levelTwo: "Conducting zones deal light electric damage and last longer.",
      costs: [8, 12]
    }
  ];

  profile.purchased = profile.purchased || {};

  const abilityUnlockSources = {
    orbitalLaser: { mapId: "orbitalHighway", mapName: "Orbital Highway" },
    gravityWell: { mapId: "biomassRefinery", mapName: "Biomass Refinery" }
  };

  function completedCampaignCount136() {
    const difficultyCounts = Object.values(profile.completedDifficultyMaps || {})
      .map(value => Number(value) || 0);
    return Math.max(Number(profile.completedMaps) || 0, 0, ...difficultyCounts);
  }

  function repairAbilityUnlocksFromProgress136() {
    profile.unlockedAbilities = {
      orbitalLaser: false,
      gravityWell: false,
      ...(profile.unlockedAbilities || {})
    };
    const completedCount = completedCampaignCount136();
    const repaired = [];
    Object.entries(abilityUnlockSources).forEach(([abilityId, source]) => {
      if (profile.unlockedAbilities[abilityId]) return;
      const mapIndex = mapDefinitions.findIndex(map => map.id === source.mapId);
      if (mapIndex < 0 || completedCount < mapIndex + 1) return;
      profile.unlockedAbilities[abilityId] = true;
      repaired.push(abilityId);
    });
    return repaired;
  }

  const repairedAbilityUnlocks136 = repairAbilityUnlocksFromProgress136();

  const legacyResearchAliases = {
    plasmaDamageII: "plasmaDamageI",
    rapidCapacitors: "plasmaAlternator"
  };

  Object.entries(legacyResearchAliases).forEach(([legacyId, currentId]) => {
    if (profile.purchased[legacyId]) profile.purchased[currentId] = true;
  });

  profile.purchased.platformCore = true;
  profile.purchased.plasmaCore = true;

  // Older layouts occasionally allowed a purchased descendant to survive
  // without its newly assigned parent. Repair that visual ownership chain.
  let repairedOwnership = true;
  while (repairedOwnership) {
    repairedOwnership = false;
    treeNodes.forEach(node => {
      if (!profile.purchased[node.id]) return;
      [...node.parents, ...(node.requiredResearch || [])].forEach(parentId => {
        if (profile.purchased[parentId]) return;
        profile.purchased[parentId] = true;
        repairedOwnership = true;
      });
    });
  }

  profile.researchTreeVersion = VERSION;
  arsenalDefinitions.splice(0, arsenalDefinitions.length, ...treeNodes);
  saveProfile();

  const masteryByTower = {
    plasma: "plasmaMastery",
    frost: "frostMastery",
    sniper: "sniperMastery",
    tesla: "teslaMastery",
    cannon: "cannonMastery"
  };

  function synergyLevel(definition) {
    if (hasUpgrade(`${definition.id}2`)) return 2;
    if (hasUpgrade(`${definition.id}1`)) return 1;
    return 0;
  }

  function synergyLevelById(id) {
    const definition = synergyDefinitions.find(item => item.id === id);
    return definition ? synergyLevel(definition) : 0;
  }

  function synergyEligibility(definition, nextLevel) {
    if (!definition.roots.every(hasUpgrade)) {
      return { unlocked: false, reason: "Unlock both required towers" };
    }
    const masteryCount = definition.masteries.filter(hasUpgrade).length;
    if (nextLevel === 1 && masteryCount < 1) {
      return { unlocked: false, reason: "Complete either tower branch" };
    }
    if (nextLevel === 2 && masteryCount < 2) {
      return { unlocked: false, reason: "Complete both tower branches" };
    }
    return { unlocked: true, reason: "" };
  }

  function buySynergy(definition) {
    const level = synergyLevel(definition);
    if (level >= 2) return;
    const nextLevel = level + 1;
    const eligibility = synergyEligibility(definition, nextLevel);
    const cost = definition.costs[level];
    if (!eligibility.unlocked || profile.medals < cost) return;
    profile.medals -= cost;
    profile.purchased[`${definition.id}${nextLevel}`] = true;
    saveProfile();
    buildArsenal();
  }

  function researchRequirementName136(id) {
    return arsenalDefinitions.find(candidate => candidate.id === id)?.name || id;
  }

  function missingResearchRequirements136(item) {
    if (hasUpgrade(item.id)) return [];
    const requirements = [];
    if (item.requiredAbilityUnlock && !profile.unlockedAbilities?.[item.requiredAbilityUnlock]) {
      const source = abilityUnlockSources[item.requiredAbilityUnlock];
      requirements.push({
        kind: "ability",
        short: source ? `COMPLETE ${source.mapName.toUpperCase()}` : "UNLOCK REQUIRED ABILITY",
        detail: source
          ? `Complete ${source.mapName} to unlock this ability protocol`
          : `Unlock ${item.requiredAbilityUnlock}`
      });
    }
    if (item.unlockAt && completedCampaignCount136() < item.unlockAt) {
      const remaining = item.unlockAt - completedCampaignCount136();
      requirements.push({
        kind: "campaign",
        short: remaining === 1 ? "COMPLETE 1 MISSION" : `COMPLETE ${remaining} MISSIONS`,
        detail: `Complete ${remaining} more Campaign ${remaining === 1 ? "mission" : "missions"}`
      });
    }
    [...(item.requiredResearch || []), ...item.parents].forEach(requirementId => {
      if (hasUpgrade(requirementId)) return;
      const name = researchRequirementName136(requirementId);
      if (requirements.some(requirement => requirement.kind === "research" && requirement.id === requirementId)) return;
      requirements.push({
        kind: "research",
        id: requirementId,
        short: `RESEARCH ${name.toUpperCase()}`,
        detail: `Research ${name}`
      });
    });
    return requirements;
  }

  function researchStatus136(item, purchased = hasUpgrade(item.id)) {
    if (purchased) return "RESEARCHED";
    const missing = missingResearchRequirements136(item);
    if (missing.length) return missing[0].short;
    return item.cost === 0 ? "AVAILABLE" : `${item.cost} CORES`;
  }

  const originalIsArsenalItemUnlocked124 = isArsenalItemUnlocked;
  isArsenalItemUnlocked = function isArsenalItemUnlockedV127(item) {
    if (hasUpgrade(item.id)) return true;
    if (item.unlocked || item.id === "plasmaCore" || item.id === "platformCore") return true;
    return missingResearchRequirements136(item).length === 0;
  };

  calculateArsenalLayout = function calculateArsenalLayoutV125() {
    const positions = new Map();
    arsenalDefinitions.forEach((item, index) => {
      positions.set(item.id, { x: item.px, y: item.py, order: index });
    });
    return { width: TREE_WIDTH, height: TREE_HEIGHT, positions };
  };

  function updateTechDetails(details, item, unlocked, purchased) {
    if (!details) return;
    const requirements = missingResearchRequirements136(item);
    details.innerHTML = `
      <small>${item.branch} / ${item.type}</small>
      <b>${item.name}</b>
      <p>${item.text}</p>
      <span>${purchased
        ? "RESEARCHED"
        : unlocked
          ? `${item.cost} TECHNOLOGY CORES`
          : `REQUIRES: ${requirements.map(requirement => requirement.detail).join(" + ")}`}</span>
    `;
  }

  function researchNodeHalfSize(item) {
    const mastery = item.researchKind === "mastery";
    const core = item.researchKind === "core" || item.researchKind === "unlock";
    const statistic = item.researchKind === "stat";
    return {
      x: mastery ? 112 : 99,
      y: mastery ? 66 : core ? 64 : statistic ? 51 : 58
    };
  }

  function researchConnectorAnchor(item, side, offset = 0) {
    const half = researchNodeHalfSize(item);
    const horizontalOffset = Math.max(-(half.x - 16), Math.min(half.x - 16, offset));
    const verticalOffset = Math.max(-(half.y - 14), Math.min(half.y - 14, offset));
    if (side === "left") return { x: item.px - half.x, y: item.py + verticalOffset };
    if (side === "right") return { x: item.px + half.x, y: item.py + verticalOffset };
    if (side === "top") return { x: item.px + horizontalOffset, y: item.py - half.y };
    return { x: item.px + horizontalOffset, y: item.py + half.y };
  }

  function researchCurveSign(key) {
    let hash = 0;
    for (let index = 0; index < key.length; index += 1) {
      hash = (hash * 31 + key.charCodeAt(index)) | 0;
    }
    return Math.abs(hash) % 2 === 0 ? 1 : -1;
  }

  function flowingAlignedResearchPath(start, end, key, amplitude = 18) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    if (length < 1) return `M ${start.x} ${start.y}`;
    const bend = Math.min(amplitude, length * 0.085);
    const normalX = -dy / length;
    const normalY = dx / length;
    const sign = researchCurveSign(key);
    const midpoint = {
      x: start.x + dx * 0.5 + normalX * bend * sign,
      y: start.y + dy * 0.5 + normalY * bend * sign
    };
    const handleX = dx * 0.19;
    const handleY = dy * 0.19;
    return [
      `M ${start.x} ${start.y}`,
      `C ${(start.x + handleX).toFixed(1)} ${(start.y + handleY).toFixed(1)}, ${(midpoint.x - handleX).toFixed(1)} ${(midpoint.y - handleY).toFixed(1)}, ${midpoint.x.toFixed(1)} ${midpoint.y.toFixed(1)}`,
      `C ${(midpoint.x + handleX).toFixed(1)} ${(midpoint.y + handleY).toFixed(1)}, ${(end.x - handleX).toFixed(1)} ${(end.y - handleY).toFixed(1)}, ${end.x} ${end.y}`
    ].join(" ");
  }

  function smoothDirectResearchPath(start, end, startSide, endSide, key) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    if (Math.abs(dx) < 12 || Math.abs(dy) < 12) {
      return flowingAlignedResearchPath(start, end, key);
    }
    const vertical = ["top", "bottom"].includes(startSide)
      || ["top", "bottom"].includes(endSide);
    if (vertical) {
      const middleY = start.y + dy * 0.5;
      return [
        `M ${start.x} ${start.y}`,
        `C ${start.x} ${middleY.toFixed(1)}, ${end.x} ${middleY.toFixed(1)}, ${end.x} ${end.y}`
      ].join(" ");
    }
    const middleX = start.x + dx * 0.5;
    return [
      `M ${start.x} ${start.y}`,
      `C ${middleX.toFixed(1)} ${start.y}, ${middleX.toFixed(1)} ${end.y}, ${end.x} ${end.y}`
    ].join(" ");
  }

  function roundedResearchPolyline(points, radius = 24) {
    if (points.length < 2) return "";
    if (points.length === 2) {
      return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
    }
    const commands = [`M ${points[0].x} ${points[0].y}`];
    for (let index = 1; index < points.length - 1; index += 1) {
      const previous = points[index - 1];
      const current = points[index];
      const next = points[index + 1];
      const incomingLength = Math.max(0.001, Math.hypot(current.x - previous.x, current.y - previous.y));
      const outgoingLength = Math.max(0.001, Math.hypot(next.x - current.x, next.y - current.y));
      const bend = Math.min(radius, incomingLength * 0.34, outgoingLength * 0.34);
      const entry = {
        x: current.x - (current.x - previous.x) / incomingLength * bend,
        y: current.y - (current.y - previous.y) / incomingLength * bend
      };
      const exit = {
        x: current.x + (next.x - current.x) / outgoingLength * bend,
        y: current.y + (next.y - current.y) / outgoingLength * bend
      };
      commands.push(
        `L ${entry.x.toFixed(1)} ${entry.y.toFixed(1)}`,
        `Q ${current.x} ${current.y} ${exit.x.toFixed(1)} ${exit.y.toFixed(1)}`
      );
    }
    const last = points[points.length - 1];
    commands.push(`L ${last.x} ${last.y}`);
    return commands.join(" ");
  }

  function appendFlowingRoutedSegment(
    commands,
    start,
    end,
    routeKey,
    segmentIndex,
    minimumLength = 78,
    amplitude = 84,
    flowSigns = null
  ) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    if (length < minimumLength) {
      commands.push(`L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`);
      return;
    }

    const normalX = -dy / length;
    const normalY = dx / length;
    const bend = Math.min(amplitude, Math.max(28, length * 0.22));
    const configuredSign = flowSigns?.[segmentIndex];
    const sign = configuredSign === 1 || configuredSign === -1
      ? configuredSign
      : researchCurveSign(`${routeKey}:${segmentIndex}`);
    const midpoint = {
      x: start.x + dx * 0.5 + normalX * bend * sign,
      y: start.y + dy * 0.5 + normalY * bend * sign
    };
    const handleX = dx * 0.23;
    const handleY = dy * 0.23;

    commands.push(
      `C ${(start.x + handleX).toFixed(1)} ${(start.y + handleY).toFixed(1)}, ${(midpoint.x - handleX).toFixed(1)} ${(midpoint.y - handleY).toFixed(1)}, ${midpoint.x.toFixed(1)} ${midpoint.y.toFixed(1)}`,
      `C ${(midpoint.x + handleX).toFixed(1)} ${(midpoint.y + handleY).toFixed(1)}, ${(end.x - handleX).toFixed(1)} ${(end.y - handleY).toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`
    );
  }

  function flowingRoutedResearchPolyline(
    points,
    routeKey,
    radius = 24,
    minimumLength = 78,
    amplitude = 84,
    flowSigns = null
  ) {
    if (points.length < 2) return "";
    if (points.length === 2) {
      const commands = [`M ${points[0].x} ${points[0].y}`];
      appendFlowingRoutedSegment(
        commands,
        points[0],
        points[1],
        routeKey,
        0,
        minimumLength,
        amplitude,
        flowSigns
      );
      return commands.join(" ");
    }

    const commands = [`M ${points[0].x} ${points[0].y}`];
    let segmentStart = points[0];
    let segmentIndex = 0;

    for (let index = 1; index < points.length - 1; index += 1) {
      const previous = points[index - 1];
      const current = points[index];
      const next = points[index + 1];
      const incomingLength = Math.max(
        0.001,
        Math.hypot(current.x - previous.x, current.y - previous.y)
      );
      const outgoingLength = Math.max(
        0.001,
        Math.hypot(next.x - current.x, next.y - current.y)
      );
      const bend = Math.min(radius, incomingLength * 0.34, outgoingLength * 0.34);
      const entry = {
        x: current.x - (current.x - previous.x) / incomingLength * bend,
        y: current.y - (current.y - previous.y) / incomingLength * bend
      };
      const exit = {
        x: current.x + (next.x - current.x) / outgoingLength * bend,
        y: current.y + (next.y - current.y) / outgoingLength * bend
      };

      appendFlowingRoutedSegment(
        commands,
        segmentStart,
        entry,
        routeKey,
        segmentIndex,
        minimumLength,
        amplitude,
        flowSigns
      );
      commands.push(
        `Q ${current.x} ${current.y} ${exit.x.toFixed(1)} ${exit.y.toFixed(1)}`
      );
      segmentStart = exit;
      segmentIndex += 1;
    }

    const last = points[points.length - 1];
    appendFlowingRoutedSegment(
      commands,
      segmentStart,
      last,
      routeKey,
      segmentIndex,
      minimumLength,
      amplitude,
      flowSigns
    );
    return commands.join(" ");
  }

  const routedResearchConnectors = {
    "platformCore>teslaRelay": {
      startSide: "right",
      endSide: "right",
      flowSigns: [1, -1, -1, 1],
      points: [
        { x: 3390, y: 1980 },
        { x: 3750, y: 1980 },
        { x: 3750, y: 1050 }
      ]
    },
    "platformCore>cannonFoundry": {
      startSide: "right",
      endSide: "left",
      flowSigns: [1, 1, -1],
      points: [
        { x: 3420, y: 2250 },
        { x: 3420, y: 3050 }
      ]
    },
    "platformCore>factoryCore": {
      startSide: "right",
      endSide: "right",
      points: [
        { x: 3350, y: 2100 },
        { x: 3350, y: 3250 }
      ]
    },
    "platformCore>reactorCore": {
      startSide: "left",
      endSide: "right",
      points: [
        { x: 2800, y: 2100 },
        { x: 2800, y: 3230 },
        { x: 2350, y: 3230 },
        { x: 2350, y: 3330 }
      ]
    },
    "reactorCore>reactorIntegrity": {
      startSide: "bottom",
      endSide: "top",
      startOffset: -58
    },
    "reactorCore>reactorRegen": {
      startSide: "bottom",
      endSide: "top"
    },
    "reactorCore>coreEfficiency": {
      startSide: "bottom",
      endSide: "top",
      startOffset: 58
    },
    "reactorIntegrity>reactorPulse": {
      startSide: "bottom",
      endSide: "top",
      startOffset: -30
    },
    "reactorIntegrity>reactorShield": {
      startSide: "bottom",
      endSide: "top",
      startOffset: 30,
      endOffset: -30
    },
    "reactorRegen>reactorShield": {
      startSide: "bottom",
      endSide: "top",
      startOffset: -24,
      endOffset: 30
    },
    "coreEfficiency>reactorAura": {
      startSide: "bottom",
      endSide: "top",
      startOffset: -30
    },
    "coreEfficiency>reactorCrisis": {
      startSide: "bottom",
      endSide: "top",
      startOffset: 30
    },
    "reactorPulse>reactorMastery": {
      startSide: "bottom",
      endSide: "top",
      endOffset: -72
    },
    "reactorShield>reactorMastery": {
      startSide: "bottom",
      endSide: "top",
      endOffset: -24
    },
    "reactorAura>reactorMastery": {
      startSide: "bottom",
      endSide: "top",
      endOffset: 24
    },
    "reactorCrisis>reactorMastery": {
      startSide: "bottom",
      endSide: "top",
      endOffset: 72
    },
    "plasmaAlternator>plasmaOverdrive": {
      startSide: "right",
      endSide: "left",
      points: [
        { x: 4050, y: 2450 },
        { x: 4050, y: 2550 }
      ]
    },
    "plasmaCore>plasmaAlternator": {
      startSide: "right",
      endSide: "left",
      flowSigns: [1, -1, 1],
      points: [
        { x: 3760, y: 2100 },
        { x: 3760, y: 2370 }
      ]
    },
    "cryoLattice>frostDamageLab": {
      startSide: "left",
      endSide: "right",
      points: [
        { x: 2205, y: 1750 },
        { x: 2205, y: 2020 }
      ]
    },
    "sniperRailUnlock>sniperCaliber": {
      startSide: "left",
      endSide: "right",
      flowAmplitude: 52,
      flowSigns: [1, -1, 1],
      points: [
        { x: 2245, y: 2680 },
        { x: 2245, y: 2430 }
      ]
    },
    "teslaRelay>teslaCore": {
      startSide: "right",
      endSide: "left",
      flowAmplitude: 68,
      flowSigns: [1, 1, -1],
      points: [
        { x: 3770, y: 1050 },
        { x: 3770, y: 700 }
      ]
    },
    "cannonFoundry>cannonDamageI": {
      startSide: "right",
      endSide: "left",
      points: [
        { x: 3770, y: 3050 },
        { x: 3770, y: 2800 }
      ]
    },
    "abilityCore>orbitalLaserFocus": {
      startSide: "right",
      endSide: "left",
      points: [
        { x: 5420, y: 2100 },
        { x: 5420, y: 1550 }
      ]
    }
  };

  function researchConnectorPath(parent, item) {
    const routeKey = `${parent.id}>${item.id}`;
    const routed = routedResearchConnectors[routeKey];
    if (routed) {
      const start = researchConnectorAnchor(parent, routed.startSide, routed.startOffset || 0);
      const end = researchConnectorAnchor(item, routed.endSide, routed.endOffset || 0);
      if (!(routed.points || []).length) {
        return smoothDirectResearchPath(start, end, routed.startSide, routed.endSide, routeKey);
      }
      return flowingRoutedResearchPolyline(
        [start, ...routed.points, end],
        routeKey,
        routed.radius || 24,
        routed.minimumFlowLength || 78,
        routed.flowAmplitude || 84,
        routed.flowSigns || null
      );
    }

    const dx = item.px - parent.px;
    const dy = item.py - parent.py;
    const horizontal = Math.abs(dx) > 90;
    if (horizontal) {
      const direction = Math.sign(dx || 1);
      const start = researchConnectorAnchor(parent, direction > 0 ? "right" : "left");
      const end = researchConnectorAnchor(item, direction > 0 ? "left" : "right");
      if (Math.min(Math.abs(end.x - start.x), Math.abs(end.y - start.y)) < 12) {
        return flowingAlignedResearchPath(start, end, routeKey);
      }
      const middleX = start.x + (end.x - start.x) * 0.5;
      return [
        `M ${start.x} ${start.y}`,
        `C ${middleX.toFixed(1)} ${start.y}, ${middleX.toFixed(1)} ${end.y}, ${end.x} ${end.y}`
      ].join(" ");
    }

    const direction = Math.sign(dy || 1);
    const start = researchConnectorAnchor(parent, direction > 0 ? "bottom" : "top");
    const end = researchConnectorAnchor(item, direction > 0 ? "top" : "bottom");
    if (Math.min(Math.abs(end.x - start.x), Math.abs(end.y - start.y)) < 12) {
      return flowingAlignedResearchPath(start, end, routeKey);
    }
    const middleY = start.y + (end.y - start.y) * 0.5;
    return [
      `M ${start.x} ${start.y}`,
      `C ${start.x} ${middleY.toFixed(1)}, ${end.x} ${middleY.toFixed(1)}, ${end.x} ${end.y}`
    ].join(" ");
  }

  function branchLabelPosition(meta) {
    const anchor = arsenalDefinitions.find(item => item.id === (meta.labelAnchorId || meta.focusId));
    const side = meta.labelSide === "below" ? "below" : "above";
    const direction = side === "below" ? 1 : -1;
    return {
      anchor,
      side,
      x: (anchor?.px || 0) + (meta.labelOffsetX || 0),
      y: (anchor?.py || 0) + direction * (meta.labelDistance || 170)
    };
  }

  function setActiveResearchBranchButton(branchName) {
    ui.arsenalGrid.querySelectorAll(".research-branch-nav button").forEach(button => {
      const active = button.dataset.branch === branchName;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    });
  }

  function researchCameraViewport() {
    const width = ui.arsenalGrid.clientWidth;
    const height = ui.arsenalGrid.clientHeight;
    const gridRect = ui.arsenalGrid.getBoundingClientRect();
    const compact = width <= 900;
    const navRect = ui.arsenalGrid.querySelector(".research-branch-nav")?.getBoundingClientRect();
    const synergyRect = ui.arsenalGrid.querySelector(".research-synergy-panel")?.getBoundingClientRect();
    const left = !compact && synergyRect
      ? Math.max(24, synergyRect.right - gridRect.left + 22)
      : 18;
    const right = width - 18;
    const top = navRect
      ? Math.max(18, navRect.bottom - gridRect.top + 16)
      : 18;
    const bottom = compact && synergyRect
      ? Math.min(height - 18, synergyRect.top - gridRect.top - 14)
      : height - 18;
    return {
      compact,
      left,
      right: Math.max(left + 80, right),
      top,
      bottom: Math.max(top + 60, bottom),
      width: Math.max(80, right - left),
      height: Math.max(60, bottom - top)
    };
  }

  function constrainResearchCamera(camera, content) {
    const viewport = researchCameraViewport();
    const scaledWidth = content.offsetWidth * camera.zoom;
    const scaledHeight = content.offsetHeight * camera.zoom;

    if (scaledWidth <= viewport.width) {
      camera.x = viewport.left + (viewport.width - scaledWidth) * 0.5;
    } else {
      camera.x = clamp(camera.x, viewport.right - scaledWidth, viewport.left);
    }

    if (scaledHeight <= viewport.height) {
      camera.y = viewport.top + (viewport.height - scaledHeight) * 0.5;
    } else {
      camera.y = clamp(camera.y, viewport.bottom - scaledHeight, viewport.top);
    }
    return viewport;
  }

  function focusResearchBranch(branchName) {
    const nodes = arsenalDefinitions.filter(item => item.branch === branchName);
    if (!nodes.length) return;
    const bounds = nodes.reduce((result, item) => ({
      minX: Math.min(result.minX, item.px - researchNodeHalfSize(item).x),
      maxX: Math.max(result.maxX, item.px + researchNodeHalfSize(item).x),
      minY: Math.min(result.minY, item.py - researchNodeHalfSize(item).y),
      maxY: Math.max(result.maxY, item.py + researchNodeHalfSize(item).y)
    }), {
      minX: Number.POSITIVE_INFINITY,
      maxX: Number.NEGATIVE_INFINITY,
      minY: Number.POSITIVE_INFINITY,
      maxY: Number.NEGATIVE_INFINITY
    });
    const boundsCenter = {
      x: (bounds.minX + bounds.maxX) * 0.5,
      y: (bounds.minY + bounds.maxY) * 0.5
    };
    const camera = state.arsenalCamera;
    const viewport = researchCameraViewport();
    const horizontalPadding = viewport.compact ? 90 : 180;
    const verticalPadding = viewport.compact ? 80 : 150;
    const fitWidth = bounds.maxX - bounds.minX + horizontalPadding * 2;
    const fitHeight = bounds.maxY - bounds.minY + verticalPadding * 2;
    const maximumZoom = viewport.compact ? 0.58 : 0.78;
    const minimumZoom = viewport.compact ? 0.2 : 0.38;
    camera.zoom = clamp(
      Math.min(viewport.width / fitWidth, viewport.height / fitHeight),
      minimumZoom,
      maximumZoom
    );
    camera.x = viewport.left + viewport.width * 0.5 - boundsCenter.x * camera.zoom;
    camera.y = viewport.top + viewport.height * 0.5 - boundsCenter.y * camera.zoom;
    camera.activeResearchBranch = branchName;
    setActiveResearchBranchButton(branchName);
    applyArsenalCamera();
  }

  buildArsenal = function buildArsenalV127() {
    ui.arsenalGrid.innerHTML = "";
    ui.arsenalGrid.classList.remove("research-v124-tree");
    ui.arsenalGrid.classList.remove("research-v125-tree");
    ui.arsenalGrid.classList.remove("research-v126-tree");
    ui.arsenalGrid.classList.add("research-v127-tree");

    const wallet = document.createElement("div");
    wallet.className = "tech-wallet research-wallet";
    wallet.innerHTML = `
      <b><i>◈</i> ${profile.medals} Technology Cores</b>
    `;
    ui.arsenalGrid.appendChild(wallet);

    const branchNav = document.createElement("nav");
    branchNav.className = "research-branch-nav";
    branchNav.setAttribute("aria-label", "Research branches");
    ["Platform", "Plasma", "Frost", "Sniper", "Tesla", "Cannon", "Factory", "Reactor", "Ability"].forEach(branchName => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.branch = branchName;
      button.setAttribute("aria-label", `Move camera to ${branchName} research`);
      button.innerHTML = `<i aria-hidden="true"></i><span>${branchName === "Ability" ? "Abilities" : branchName}</span>`;
      button.style.setProperty("--branch-accent", branchMeta[branchName].color);
      button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        focusResearchBranch(branchName);
      });
      branchNav.appendChild(button);
    });
    branchNav.addEventListener("pointerdown", event => event.stopPropagation());
    ui.arsenalGrid.appendChild(branchNav);

    const synergyPanel = document.createElement("aside");
    synergyPanel.className = "research-synergy-panel";
    synergyPanel.innerHTML = `
      <div class="synergy-panel-heading">
        <div class="synergy-heading-copy">
          <small>COMBINATION LAB</small>
          <b>Tower Synergies</b>
          <p>Each synergy has 2 levels. Level I needs either completed tower branch, Level II needs both. A second click confirms the Core cost.</p>
        </div>
        <div class="synergy-scroll-controls" aria-label="Vertical synergy navigation">
          <button type="button" data-synergy-scroll="-1" aria-label="Scroll synergies up">▲</button>
          <button type="button" data-synergy-scroll="1" aria-label="Scroll synergies down">▼</button>
        </div>
      </div>
      <div class="synergy-card-list"></div>
    `;
    synergyPanel.addEventListener("pointerdown", event => event.stopPropagation());
    const synergyList = synergyPanel.querySelector(".synergy-card-list");
    synergyDefinitions.forEach(definition => {
      const level = synergyLevel(definition);
      const nextLevel = Math.min(2, level + 1);
      const eligibility = synergyEligibility(definition, nextLevel);
      const nextEffect = level === 0
        ? definition.levelOne
        : level === 1
          ? definition.levelTwo
          : "Both synergy effects are active.";
      const romanLevel = ["0", "I", "II"];
      const card = document.createElement("article");
      card.className = `synergy-card synergy-level-${level} ${eligibility.unlocked ? "available" : "locked"}`;
      const masteryStatus = definition.masteries.map((id, index) =>
        `<i class="${hasUpgrade(id) ? "complete" : ""}">
          <span>${definition.towers[index].toUpperCase()}</span>
          <b>${hasUpgrade(id) ? "MASTERED" : "NEEDED"}</b>
        </i>`
      ).join("");
      card.innerHTML = `
        <div class="synergy-card-top">
          <span>${definition.towers[0].toUpperCase()} + ${definition.towers[1].toUpperCase()}</span>
          <div class="synergy-level-progress" aria-label="Synergy level ${level} of 2">
            <i class="${level >= 1 ? "complete" : ""}"></i>
            <i class="${level >= 2 ? "complete" : ""}"></i>
            <em>LEVEL ${level} OF 2</em>
          </div>
        </div>
        <b>${definition.name}</b>
        <small class="synergy-next-label">${level >= 2 ? "ACTIVE EFFECTS" : `NEXT: LEVEL ${romanLevel[nextLevel]}`}</small>
        <p>${nextEffect}</p>
        <div class="synergy-mastery">${masteryStatus}</div>
      `;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "synergy-purchase-button";
      button.disabled = level >= 2 || !eligibility.unlocked || profile.medals < definition.costs[level];
      const renderButton = confirming => {
        if (level >= 2) {
          button.innerHTML = "<span>SYNERGY COMPLETE</span>";
          return;
        }
        if (!eligibility.unlocked) {
          button.innerHTML = `<span>${eligibility.reason.toUpperCase()}</span>`;
          return;
        }
        if (profile.medals < definition.costs[level]) {
          button.innerHTML = `
            <span>NOT ENOUGH CORES</span>
            <strong>NEED ${definition.costs[level]} | HAVE ${profile.medals}</strong>
          `;
          return;
        }
        button.innerHTML = confirming
          ? `
            <span>CONFIRM LEVEL ${romanLevel[nextLevel]}</span>
            <strong>SPEND ${definition.costs[level]} CORES</strong>
          `
          : `
            <span>RESEARCH LEVEL ${romanLevel[nextLevel]}</span>
            <strong>COST: ${definition.costs[level]} CORES</strong>
          `;
      };
      renderButton(false);
      let confirmationTimer = null;
      button.addEventListener("click", () => {
        if (button.dataset.confirming !== "true") {
          button.dataset.confirming = "true";
          button.classList.add("confirming");
          renderButton(true);
          confirmationTimer = window.setTimeout(() => {
            button.dataset.confirming = "false";
            button.classList.remove("confirming");
            renderButton(false);
          }, 2600);
          return;
        }
        if (confirmationTimer !== null) window.clearTimeout(confirmationTimer);
        buySynergy(definition);
      });
      card.appendChild(button);
      synergyList.appendChild(card);
    });
    const updateSynergyScrollButtons = () => {
      const maximum = Math.max(0, synergyList.scrollHeight - synergyList.clientHeight);
      synergyPanel.querySelector('[data-synergy-scroll="-1"]').disabled = synergyList.scrollTop <= 2;
      synergyPanel.querySelector('[data-synergy-scroll="1"]').disabled = synergyList.scrollTop >= maximum - 2;
    };
    synergyPanel.querySelectorAll("[data-synergy-scroll]").forEach(button => {
      button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        const direction = Number(button.dataset.synergyScroll) || 0;
        const maximum = Math.max(0, synergyList.scrollHeight - synergyList.clientHeight);
        const step = Math.max(120, synergyList.clientHeight * 0.72);
        synergyList.scrollTop = clamp(synergyList.scrollTop + direction * step, 0, maximum);
        updateSynergyScrollButtons();
      });
    });
    synergyList.addEventListener("scroll", updateSynergyScrollButtons, { passive: true });
    ui.arsenalGrid.appendChild(synergyPanel);
    updateSynergyScrollButtons();
    requestAnimationFrame(() => requestAnimationFrame(updateSynergyScrollButtons));
    if (typeof ResizeObserver === "function") {
      const synergyResizeObserver = new ResizeObserver(updateSynergyScrollButtons);
      synergyResizeObserver.observe(synergyList);
    }

    const details = document.createElement("aside");
    details.className = "research-node-details";
    details.innerHTML = `
      <small>RESEARCH NODE</small>
      <b>Select a protocol</b>
      <p>Hover or focus a node to inspect its full effect and prerequisites.</p>
      <span>Drag to move / wheel or pinch to zoom</span>
    `;
    details.addEventListener("pointerdown", event => event.stopPropagation());
    ui.arsenalGrid.appendChild(details);

    const content = document.createElement("div");
    content.className = "tech-content research-tech-content";
    content.style.width = `${TREE_WIDTH}px`;
    content.style.height = `${TREE_HEIGHT}px`;
    ui.arsenalGrid.appendChild(content);

    Object.entries(branchMeta).forEach(([branch, meta]) => {
      const position = branchLabelPosition(meta);
      const label = document.createElement("div");
      label.className = `research-branch-label branch-label-${branch.toLowerCase()} label-${position.side}`;
      label.dataset.branch = branch;
      label.dataset.anchorId = position.anchor?.id || "";
      label.dataset.side = position.side;
      label.style.left = `${position.x}px`;
      label.style.top = `${position.y}px`;
      label.style.setProperty("--branch-accent", meta.color);
      label.innerHTML = `<b>${meta.title}</b><span>${meta.subtitle}</span>`;
      content.appendChild(label);
    });

    const lines = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    lines.classList.add("tech-lines", "research-tech-lines");
    lines.setAttribute("viewBox", `0 0 ${TREE_WIDTH} ${TREE_HEIGHT}`);
    lines.setAttribute("preserveAspectRatio", "none");
    arsenalDefinitions.forEach(item => {
      item.parents.forEach(parentId => {
        const parent = arsenalDefinitions.find(node => node.id === parentId);
        if (!parent) return;
        const routeKey = `${parent.id}>${item.id}`;
        const connector = document.createElementNS("http://www.w3.org/2000/svg", "path");
        connector.setAttribute("d", researchConnectorPath(parent, item));
        connector.classList.add(
          hasUpgrade(parent.id) && hasUpgrade(item.id)
            ? "owned"
            : isArsenalItemUnlocked(item)
              ? "available"
              : "locked"
        );
        if (routedResearchConnectors[routeKey]) connector.classList.add("routed");
        connector.dataset.parentId = parent.id;
        connector.dataset.nodeId = item.id;
        connector.dataset.routeKey = routeKey;
        connector.dataset.branch = item.branch.toLowerCase();
        lines.appendChild(connector);
      });
    });
    content.prepend(lines);

    arsenalDefinitions.forEach(item => {
      const unlocked = isArsenalItemUnlocked(item);
      const purchased = hasUpgrade(item.id);
      const card = document.createElement("button");
      card.type = "button";
      card.className = [
        "tech-node",
        "research-tech-node",
        `branch-${item.branch.toLowerCase()}`,
        `research-kind-${item.researchKind || "enhancement"}`,
        purchased ? "owned" : unlocked ? "available" : "locked"
      ].join(" ");
      card.style.left = `${item.px}px`;
      card.style.top = `${item.py}px`;
      card.dataset.nodeId = item.id;
      card.dataset.branch = item.branch;
      card.disabled = !purchased && (!unlocked || profile.medals < item.cost);
      if (purchased) card.setAttribute("aria-disabled", "true");
      const status = researchStatus136(item, purchased);
      card.innerHTML = `
        <small>${item.type}</small>
        <b>${item.name}</b>
        <p>${item.text}</p>
        <span>${status}</span>
      `;
      card.title = `${item.type}: ${item.text}`;
      card.addEventListener("mouseenter", () => updateTechDetails(details, item, unlocked, purchased));
      card.addEventListener("focus", () => updateTechDetails(details, item, unlocked, purchased));
      card.addEventListener("click", () => {
        if (!purchased) buyArsenalItem(item);
      });
      content.appendChild(card);
    });

    const researchViewportKey = `${ui.arsenalGrid.clientWidth}x${ui.arsenalGrid.clientHeight}`;
    if (
      !state.arsenalCamera.fitted
      || state.arsenalCamera.researchVersion !== VERSION
      || state.arsenalCamera.researchViewportKey !== researchViewportKey
    ) {
      fitArsenalCamera();
      state.arsenalCamera.fitted = true;
      state.arsenalCamera.researchVersion = VERSION;
      state.arsenalCamera.researchViewportKey = researchViewportKey;
    }
    bindArsenalCamera();
    applyArsenalCamera();
    setActiveResearchBranchButton(state.arsenalCamera.activeResearchBranch);
  };

  zoomArsenal = function zoomArsenalV127(factor, viewportX, viewportY) {
    const camera = state.arsenalCamera;
    const previousZoom = Math.max(0.01, camera.zoom);
    const minimumZoom = ui.arsenalGrid.clientWidth < 760 ? 0.09 : 0.12;
    const nextZoom = clamp(previousZoom * factor, minimumZoom, 1.75);
    const worldX = (viewportX - camera.x) / previousZoom;
    const worldY = (viewportY - camera.y) / previousZoom;
    camera.zoom = nextZoom;
    camera.x = viewportX - worldX * nextZoom;
    camera.y = viewportY - worldY * nextZoom;
  };

  applyArsenalCamera = function applyArsenalCameraV127() {
    const content = ui.arsenalGrid.querySelector(".tech-content");
    if (!content) return;
    const camera = state.arsenalCamera;
    constrainResearchCamera(camera, content);
    const snappedX = Math.round(camera.x * 2) / 2;
    const snappedY = Math.round(camera.y * 2) / 2;
    const snappedZoom = Math.round(camera.zoom * 1000) / 1000;
    content.style.transform = `translate3d(${snappedX}px, ${snappedY}px, 0) scale(${snappedZoom})`;
  };

  fitArsenalCamera = function fitArsenalCameraV127() {
    const content = ui.arsenalGrid.querySelector(".tech-content");
    if (!content) return;
    const camera = state.arsenalCamera;
    const viewport = researchCameraViewport();
    const fitX = viewport.width / content.offsetWidth;
    const fitY = viewport.height / content.offsetHeight;
    const minimumZoom = viewport.compact ? 0.09 : 0.12;
    camera.zoom = clamp(Math.min(fitX, fitY) * 0.96, minimumZoom, 0.84);
    camera.x = viewport.left + (viewport.width - content.offsetWidth * camera.zoom) * 0.5;
    camera.y = viewport.top + (viewport.height - content.offsetHeight * camera.zoom) * 0.5;
    constrainResearchCamera(camera, content);
  };

  globalThis.__bioCoreResearchTree133 = {
    version: VERSION,
    nodes: treeNodes,
    synergies: synergyDefinitions,
    branchMeta,
    apexProtocols,
    synergyLevel: synergyLevelById,
    missingRequirements: itemOrId => {
      const item = typeof itemOrId === "string"
        ? treeNodes.find(candidate => candidate.id === itemOrId)
        : itemOrId;
      return item ? missingResearchRequirements136(item).map(requirement => ({ ...requirement })) : [];
    },
    status: itemOrId => {
      const item = typeof itemOrId === "string"
        ? treeNodes.find(candidate => candidate.id === itemOrId)
        : itemOrId;
      return item ? researchStatus136(item) : "UNKNOWN RESEARCH";
    },
    abilityUnlockSources,
    repairedAbilityUnlocks: [...repairedAbilityUnlocks136],
    focusBranch: focusResearchBranch,
    cameraViewport: researchCameraViewport
  };
  globalThis.__bioCoreResearchTree136 = globalThis.__bioCoreResearchTree133;
  globalThis.__bioCoreResearchTree132 = globalThis.__bioCoreResearchTree133;
  globalThis.__bioCoreResearchTree131 = globalThis.__bioCoreResearchTree133;
  globalThis.__bioCoreResearchTree130 = globalThis.__bioCoreResearchTree133;
  globalThis.__bioCoreResearchTree129 = globalThis.__bioCoreResearchTree133;
  globalThis.__bioCoreResearchTree127 = globalThis.__bioCoreResearchTree133;
  globalThis.__bioCoreResearchTree126 = globalThis.__bioCoreResearchTree133;
})();

(() => {
  const VERSION = 136;
  const APEX_LEVEL = 10;
  const treeApi = globalThis.__bioCoreResearchTree133 || globalThis.__bioCoreResearchTree132 || globalThis.__bioCoreResearchTree131 || globalThis.__bioCoreResearchTree130 || globalThis.__bioCoreResearchTree129 || globalThis.__bioCoreResearchTree127;
  if (!treeApi) return;

  function apexProtocolForTower125(tower) {
    return treeApi.apexProtocols?.[tower?.id] || null;
  }

  function towerHasApex125(tower) {
    return Boolean(
      tower
      && (tower.level || 1) >= APEX_LEVEL
      && apexProtocolForTower125(tower)
    );
  }

  function createResearchRuntime() {
    return {
      fields: [],
      delayedExplosions: [],
      impacts: [],
      enemySerial: 1,
      reactorPulseTimer: 8,
      reactorDamageTimer: 999,
      reactorCrisisTimer: 0,
      emergencyShieldReady: hasUpgrade("reactorShield"),
      previousWaveRunning: false,
      factoryDoubleProcs: 0
    };
  }

  function researchRuntime() {
    if (!state.researchV124) state.researchV124 = createResearchRuntime();
    return state.researchV124;
  }

  function maximumIntegrity124() {
    return hasUpgrade("reactorIntegrity") ? 140 : 100;
  }

  function currentSiegeApi124() {
    return globalThis.__bioCoreSiege124 || globalThis.__bioCoreSiege123 || null;
  }

  function ensureEnemyResearchId(enemy) {
    if (!enemy.researchV124Id) {
      enemy.researchV124Id = `rv124-${researchRuntime().enemySerial++}`;
    }
    return enemy.researchV124Id;
  }

  function researchSynergyLevel(id) {
    return treeApi.synergyLevel(id);
  }

  function pointSegmentDistance(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared <= 0.001) return distance(point, start);
    const t = clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared, 0, 1);
    return Math.hypot(point.x - (start.x + dx * t), point.y - (start.y + dy * t));
  }

  function isSmallGroundEnemy(enemy) {
    return !enemy.flying && !enemy.boss && (enemy.radius || 10) <= 13 && enemy.type !== "van";
  }

  function pushEnemyFrom(enemy, origin, strength) {
    if (!enemy || !isSmallGroundEnemy(enemy)) return;
    if (enemy.__siege112) {
      const dx = enemy.pos.x - origin.x;
      const dy = enemy.pos.y - origin.y;
      const length = Math.hypot(dx, dy) || 1;
      enemy.pos.x += dx / length * strength;
      enemy.pos.y += dy / length * strength;
      enemy.siegeVelocityX = (enemy.siegeVelocityX || 0) + dx / length * strength * 1.4;
      enemy.siegeVelocityY = (enemy.siegeVelocityY || 0) + dy / length * strength * 1.4;
    } else {
      enemy.progress = Math.max(0, (enemy.progress || 0) - strength * 0.00075);
    }
  }

  function pullEnemyToward(enemy, origin, strength) {
    if (!enemy || enemy.boss) return;
    if (enemy.__siege112) {
      const dx = origin.x - enemy.pos.x;
      const dy = origin.y - enemy.pos.y;
      const length = Math.hypot(dx, dy) || 1;
      enemy.pos.x += dx / length * Math.min(strength, length * 0.3);
      enemy.pos.y += dy / length * Math.min(strength, length * 0.3);
    } else {
      const targetProgress = Number(origin.progress);
      if (Number.isFinite(targetProgress)) {
        enemy.progress += clamp(targetProgress - enemy.progress, -0.012, 0.012);
      }
    }
  }

  function addResearchImpact(kind, point, radius = 42, life = 0.45, color = "#ffffff") {
    researchRuntime().impacts.push({
      kind,
      x: point.x,
      y: point.y,
      radius,
      life,
      maxLife: life,
      color
    });
  }

  function activateTowerApex125(tower, announce = true) {
    if (!towerHasApex125(tower) || tower.apexProtocol125) return false;
    const protocol = apexProtocolForTower125(tower);
    tower.apexProtocol125 = true;
    tower.apexActivatedAt125 = performance.now();
    tower.cooldown = 0;
    tower.overheatTimer = 0;
    tower.chargeTimer = 0;
    tower.chargeProgress = 0;
    addResearchImpact("apex", tower, 68, 0.9, towerDefinitions[tower.id]?.projectileColor || "#ffe6a1");
    if (announce && typeof pushBattleLog === "function") {
      pushBattleLog(`${towerDefinitions[tower.id]?.name || tower.id} reached maximum level`, `${protocol.name.toUpperCase()} ONLINE`, "core");
    }
    return true;
  }

  const gainTowerExperienceBefore125 = gainTowerExperience;
  gainTowerExperience = function gainTowerExperienceV125(tower, amount) {
    const wasApex = towerHasApex125(tower);
    gainTowerExperienceBefore125(tower, amount);
    if (!wasApex && towerHasApex125(tower)) {
      activateTowerApex125(tower);
    }
  };

  function addResearchField(field) {
    const runtime = researchRuntime();
    const maxByKind = field.kind === "plasmaTrail" ? 28 : 18;
    const sameKind = runtime.fields.filter(item => item.kind === field.kind);
    if (sameKind.length >= maxByKind) {
      const oldest = sameKind.sort((a, b) => a.life - b.life)[0];
      const index = runtime.fields.indexOf(oldest);
      if (index >= 0) runtime.fields.splice(index, 1);
    }
    const runtimeField = {
      life: field.life,
      maxLife: field.life,
      tickTimer: 0,
      age: 0,
      ...field
    };
    if (field.kind === "plasmaTrail") {
      runtimeField.plasmaDamageTargets124 = new Set();
      runtimeField.plasmaDamageTargetLimit124 = Math.max(1, Math.round(field.damageTargetLimit || 20));
    }
    runtime.fields.push(runtimeField);
  }

  function emitResearchBolt(from, to, color = "#9fe8ff", effect = "arc") {
    state.projectiles.push({
      from: { x: from.x, y: from.y },
      to: { x: to.x, y: to.y },
      life: effect === "arc" ? 0.11 : 0.2,
      maxLife: effect === "arc" ? 0.11 : 0.2,
      color,
      effect,
      jitter: effect === "arc" ? 10 : 0,
      seed: Math.random() * 1000
    });
  }

  function dealResearchDamage(enemy, rawDamage, tower, options = {}) {
    if (!enemy || enemy.hp <= 0 || rawDamage <= 0) return 0;
    const previousArmorIgnore = tower?.researchArmorIgnore124;
    const previousScale = tower?.researchDamageScale124;
    if (tower && options.ignoreArmor) tower.researchArmorIgnore124 = true;
    if (tower && options.scale) tower.researchDamageScale124 = options.scale;
    const applied = rawDamage * enemyDamageMultiplier(enemy, tower);
    if (tower) {
      tower.researchArmorIgnore124 = previousArmorIgnore;
      tower.researchDamageScale124 = previousScale;
      markTowerHit(enemy, tower);
      if (tower.id === "plasma") {
        enemy.researchLastPlasmaDamageKind124 = options.damageKind || "direct";
      }
    }
    enemy.hp -= applied;
    return applied;
  }

  function spatialEnemyCandidates124(point, radius) {
    const spatial = globalThis.__bioCoreSiegeScale143 || globalThis.__bioCoreSiegeScale142;
    if (spatial?.enemiesNear && state.enemies.length >= 240) {
      return spatial.enemiesNear(point, Math.max(1, radius));
    }
    return state.enemies;
  }

  function lineEnemyCandidates124(from, to, width) {
    const center = {
      x: (from.x + to.x) * 0.5,
      y: (from.y + to.y) * 0.5
    };
    const radius = Math.hypot(to.x - from.x, to.y - from.y) * 0.5 + width + 28;
    return spatialEnemyCandidates124(center, radius);
  }

  function applyAreaDamage(point, radius, damageAmount, tower, options = {}) {
    const hits = [];
    spatialEnemyCandidates124(point, radius).forEach(enemy => {
      if (enemy.hp <= 0 || (options.groundOnly && enemy.flying)) return;
      const d = distance(point, enemy.pos);
      if (d > radius) return;
      if (!metroHasLineOfSight75(point, enemy.pos)) return;
      const falloff = options.noFalloff ? 1 : Math.max(0.4, 1 - d / Math.max(1, radius * 1.4));
      dealResearchDamage(enemy, damageAmount * falloff, tower, {
        ignoreArmor: options.ignoreArmor,
        damageKind: options.damageKind
      });
      if (options.armorBreak && enemy.armor) {
        enemy.researchOriginalArmor124 ??= enemy.armor;
        const minimumArmor = Math.max(0, enemy.researchOriginalArmor124 - options.armorBreak);
        enemy.armor = Math.max(minimumArmor, enemy.armor - options.armorBreak * 0.34);
      }
      if (options.push) pushEnemyFrom(enemy, point, options.push * falloff);
      if (options.slow) {
        enemy.slowMultiplier = Math.min(enemy.slowMultiplier || 1, options.slow);
        enemy.slowTimer = Math.max(enemy.slowTimer || 0, options.slowDuration || 1);
      }
      hits.push(enemy);
    });
    return hits;
  }

  const enemyDamageMultiplierBefore124 = enemyDamageMultiplier;
  enemyDamageMultiplier = function enemyDamageMultiplierV124(enemy, sourceTower = null) {
    let multiplier = enemyDamageMultiplierBefore124(enemy, sourceTower);

    if ((enemy.researchWeakSpotTimer124 || 0) > 0) {
      multiplier *= 1 + (enemy.researchWeakSpotBonus124 || 0.14);
    }
    if ((enemy.freezeTimer || 0) > 0 && hasUpgrade("frostBrittle")) {
      multiplier *= 1.22;
    }

    if (!sourceTower) return multiplier;

    if (
      sourceTower.researchArmorIgnore124
      || (sourceTower.id === "sniper" && hasUpgrade("sniperHyperVelocity"))
    ) {
      const armorReduction = typeof globalThis.__bioCoreEffectiveArmorReduction === "function"
        ? globalThis.__bioCoreEffectiveArmorReduction(enemy.armor || 0)
        : clamp(enemy.armor || 0, 0, 0.92);
      multiplier /= Math.max(0.0001, 1 - armorReduction);
    }
    if (sourceTower.researchCritActive124) {
      multiplier *= sourceTower.id === "sniper" ? 2 : 1.75;
    }
    if (sourceTower.researchDamageScale124) {
      multiplier *= sourceTower.researchDamageScale124;
    }
    if (sourceTower.id === "sniper" && hasUpgrade("sniperHunter") && (enemy.boss || isLargeEnemy(enemy))) {
      multiplier *= 1.2;
    }
    if (sourceTower.id === "cannon" && (enemy.researchWeakSpotTimer124 || 0) > 0) {
      const synergy = researchSynergyLevel("sniperCannon");
      if (synergy > 0) multiplier *= synergy >= 2 ? 1.28 : 1.2;
    }
    if (sourceTower.id === "tesla") {
      const arcIndex = sourceTower.arcTargets?.indexOf(enemy) ?? -1;
      if (arcIndex === 0 && hasUpgrade("teslaStaticCharge")) {
        multiplier *= sourceTower.researchStaticMultiplier124 || 1;
      }
      if (arcIndex >= 0 && hasUpgrade("teslaSuperConductor")) {
        multiplier *= 1 + arcIndex * 0.14;
      }
      if (sourceTower.arcActive && hasUpgrade("teslaCapacitor")) {
        multiplier *= sourceTower.researchCapacitorMultiplier124 || 1;
      }
      if ((enemy.freezeTimer || 0) > 0 && researchSynergyLevel("teslaFrost") >= 2) {
        multiplier *= 1.2;
      }
    }
    return multiplier;
  };

  const damageForTowerBefore124 = damageForTower;
  damageForTower = function damageForTowerV124(definition, tower) {
    let value = damageForTowerBefore124(definition, tower);
    if (definition.id === "cannon" && hasUpgrade("cannonDamageI")) value += 10;
    if (definition.id === "plasma" && hasUpgrade("plasmaMastery")) value *= 1.05;
    if (definition.id === "frost" && hasUpgrade("frostMastery")) value *= 1.08;
    if (definition.id === "sniper" && hasUpgrade("sniperMastery")) value *= 1.06;
    if (definition.id === "tesla" && hasUpgrade("teslaMastery")) value *= 1.05;
    if (definition.id === "cannon" && hasUpgrade("cannonMastery")) value *= 1.06;

    if (tower && hasUpgrade("rangeOptics") && tower.siegePlatformId) {
      value *= 1.08;
    }
    const siege = currentSiegeApi124();
    if (
      tower
      && hasUpgrade("platformRuinProtocol")
      && siege?.state?.rubble?.some(rubble => distance(tower, rubble) <= 160)
    ) {
      value *= 1.15;
    }
    if (tower && hasUpgrade("reactorAura") && distance(tower, activeBasePoint()) <= 260) {
      value *= 1.12;
    }
    return value;
  };

  const towerRangeBefore124 = towerRange;
  towerRange = function towerRangeV124(definition, tower = null) {
    let value = towerRangeBefore124(definition, tower);
    if (definition.id === "tesla" && hasUpgrade("teslaRange")) value *= 1.1;
    if (masteryByTower124(definition.id)) value *= 1.03;
    return value;
  };

  function masteryByTower124(towerId) {
    const masteryId = {
      plasma: "plasmaMastery",
      frost: "frostMastery",
      sniper: "sniperMastery",
      tesla: "teslaMastery",
      cannon: "cannonMastery"
    }[towerId];
    return masteryId ? hasUpgrade(masteryId) : false;
  }

  const fireIntervalForTowerBefore124 = fireIntervalForTower;
  fireIntervalForTower = function fireIntervalForTowerV124(definition, tower) {
    let value = fireIntervalForTowerBefore124(definition, tower);
    if (tower && hasUpgrade("reactorAura") && distance(tower, activeBasePoint()) <= 260) value *= 0.92;
    if (masteryByTower124(definition.id)) value *= 0.97;
    return value;
  };

  const refineryMaterialYieldBefore124 = refineryMaterialYield;
  refineryMaterialYield = function refineryMaterialYieldV124() {
    const mastery = hasUpgrade("factoryMastery") ? 1.1 : 1;
    return refineryMaterialYieldBefore124() * mastery;
  };

  const refineryConversionRateBefore124 = refineryConversionRatePerSecond;
  refineryConversionRatePerSecond = function refineryConversionRatePerSecondV124() {
    return refineryConversionRateBefore124() * (hasUpgrade("factoryStorage") ? 1.08 : 1);
  };

  const maxRefineryCountBefore124 = maxRefineryCount;
  maxRefineryCount = function maxRefineryCountV124() {
    return maxRefineryCountBefore124() + (hasUpgrade("factoryStorage") ? 1 : 0);
  };

  const updateRefineryBefore124 = updateRefinery;
  updateRefinery = function updateRefineryV124(dt) {
    const coinsBefore = state.coins;
    updateRefineryBefore124(dt);
    if (!hasUpgrade("factoryDouble")) return;
    const gained = Math.max(0, state.coins - coinsBefore);
    if (gained > 0 && Math.random() < 0.2) {
      state.coins += gained;
      researchRuntime().factoryDoubleProcs += 1;
    }
  };

  function pointInsideConductiveField(point) {
    return researchRuntime().fields.some(field =>
      field.kind === "conduct"
      && field.life > 0
      && distance(point, field) <= field.radius
    );
  }

  buildElectroArcTargets = function buildElectroArcTargetsV124(tower, definition, range) {
    let chainCount = definition.chains;
    if (hasUpgrade("teslaChain")) chainCount += 1;
    if (hasUpgrade("teslaChainCount")) chainCount += 1;
    if (tower.evolution === "arcNode") chainCount += 1;
    if (towerHasApex125(tower)) chainCount += 2;

    const pool = spatialEnemyCandidates124(tower, range)
      .filter(enemy =>
        enemy.hp > 0
        && distance(tower, enemy.pos) <= range
        && canTowerTargetEnemy(definition, enemy)
        && towerHasLineOfSight75(tower, enemy)
      )
      .sort((a, b) => b.progress - a.progress);
    if (!pool.length) return [];

    const targets = [pool.shift()];
    if ((targets[0].freezeTimer || 0) > 0 && researchSynergyLevel("teslaFrost") > 0) {
      chainCount += 2;
    }
    const baseJumpRange = 146
      * (hasUpgrade("teslaChain") ? 1.35 : 1)
      * (towerHasApex125(tower) ? 1.2 : 1);

    while (pool.length > 0 && targets.length < chainCount) {
      const previous = targets[targets.length - 1];
      const previousConductive = pointInsideConductiveField(previous.pos);
      const next = pool
        .map((enemy, index) => {
          const conductive = previousConductive || pointInsideConductiveField(enemy.pos);
          const maximumJump = baseJumpRange * (conductive ? 1.55 : 1);
          return {
            enemy,
            index,
            dist: distance(previous.pos, enemy.pos),
            maximumJump
          };
        })
        .filter(item =>
          item.dist <= item.maximumJump
          && metroHasLineOfSight75(previous.pos, item.enemy.pos)
        )
        .sort((a, b) => a.dist - b.dist)[0];
      if (!next) break;
      targets.push(pool.splice(next.index, 1)[0]);
    }
    return targets;
  };

  const frostSlowMultiplierBefore124 = frostSlowMultiplierForTower;
  frostSlowMultiplierForTower = function frostSlowMultiplierForTowerV124(tower, enemy) {
    let multiplier = frostSlowMultiplierBefore124(tower, enemy);
    if (enemy?.flying || !tower) return multiplier;
    if (hasUpgrade("frostCryogenicCore")) {
      const range = towerRange(towerDefinitions.frost, tower);
      const nearbyCount = spatialEnemyCandidates124(tower, range).filter(candidate =>
        !candidate.flying
        && candidate.hp > 0
        && distance(tower, candidate.pos) <= range
      ).length;
      multiplier -= Math.min(0.1, Math.max(0, nearbyCount - 3) * 0.008);
    }
    if (towerHasApex125(tower)) multiplier -= 0.04;
    return Math.max(towerHasApex125(tower) ? 0.5 : 0.52, multiplier);
  };

  const updateAuraTowerBefore124 = updateAuraTower;
  updateAuraTower = function updateAuraTowerV124(tower, definition, dt) {
    const emittedPulse = tower.cooldown <= 0;
    updateAuraTowerBefore124(tower, definition, dt);

    const range = towerRange(definition, tower);
    const targets = spatialEnemyCandidates124(tower, range)
      .filter(enemy =>
        enemy.hp > 0
        && !enemy.underground
        && distance(tower, enemy.pos) <= range
        && towerHasLineOfSight75(tower, enemy)
      )
      .sort((a, b) => b.progress - a.progress);

    if (emittedPulse && towerHasApex125(tower)) {
      tower.apexFrostPulse125 = (tower.apexFrostPulse125 || 0) + 1;
      if (tower.apexFrostPulse125 >= 5) {
        const apexTarget = targets.find(enemy => !enemy.flying && (enemy.freezeCooldown || 0) <= 0);
        if (apexTarget) {
          apexTarget.freezeTimer = Math.max(apexTarget.freezeTimer || 0, 0.48);
          apexTarget.freezeCooldown = Math.max(apexTarget.freezeCooldown || 0, 2.8);
          addResearchImpact("apexFreeze", apexTarget.pos, 44, 0.55, "#d5fbff");
          tower.apexFrostPulse125 = 0;
        } else {
          tower.apexFrostPulse125 = 4;
        }
      }
    }

    if (hasUpgrade("frostDeepFreeze")) {
      targets.forEach(enemy => {
        if (enemy.flying) return;
        enemy.researchFrostExposure124 = Math.min(4, (enemy.researchFrostExposure124 || 0) + dt);
        if (enemy.researchFrostExposure124 >= 2.8 && (enemy.freezeCooldown || 0) <= 0) {
          enemy.researchFrostExposure124 = 0;
          enemy.freezeTimer = Math.max(enemy.freezeTimer || 0, hasUpgrade("frostMastery") ? 1.05 : 0.85);
          enemy.freezeCooldown = 3.6;
          addResearchImpact("freeze", enemy.pos, 36, 0.42, "#a9efff");

          if (hasUpgrade("frostChain")) {
            const chained = spatialEnemyCandidates124(enemy.pos, 88)
              .filter(candidate =>
                candidate !== enemy
                && !candidate.flying
                && candidate.hp > 0
                && distance(enemy.pos, candidate.pos) <= 88
              )
              .sort((a, b) => distance(enemy.pos, a.pos) - distance(enemy.pos, b.pos))[0];
            if (chained) {
              chained.freezeTimer = Math.max(chained.freezeTimer || 0, 0.46);
              chained.freezeCooldown = Math.max(chained.freezeCooldown || 0, 2.2);
              emitResearchBolt(enemy.pos, chained.pos, "#b7f3ff", "direct");
            }
          }
        }
      });
    }

    tower.researchSnowstormCooldown124 = Math.max(0, (tower.researchSnowstormCooldown124 || 0) - dt);
    if (
      emittedPulse
      && hasUpgrade("frostSnowstorm")
      && targets.length
      && tower.researchSnowstormCooldown124 <= 0
    ) {
      const focus = targets[Math.min(targets.length - 1, Math.floor(targets.length * 0.42))];
      addResearchField({
        kind: "snowstorm",
        x: focus.pos.x,
        y: focus.pos.y,
        radius: 64,
        life: hasUpgrade("frostMastery") ? 5.2 : 4.2,
        owner: tower,
        slow: 0.78,
        color: "#91e9ff"
      });
      tower.researchSnowstormCooldown124 = 2.7;
    }

    tower.researchSpikeTimer124 = Math.max(0, (tower.researchSpikeTimer124 || 0) - dt);
    if (hasUpgrade("frostCrystalSpike") && targets.length && tower.researchSpikeTimer124 <= 0) {
      const target = targets[0];
      dealResearchDamage(target, 18 + (tower.level || 1) * 3, tower, { ignoreArmor: true });
      target.freezeTimer = Math.max(target.freezeTimer || 0, 0.28);
      target.freezeCooldown = Math.max(target.freezeCooldown || 0, 1.4);
      addResearchImpact("spike", target.pos, 32, 0.5, "#d1f8ff");
      tower.researchSpikeTimer124 = 4.2;
    }
  };

  function scheduleResearchExplosion(explosion) {
    researchRuntime().delayedExplosions.push({
      timer: explosion.timer,
      ...explosion
    });
  }

  function nearestBounceTarget(originEnemy, excluded, maximumDistance = 160) {
    return spatialEnemyCandidates124(originEnemy.pos, maximumDistance)
      .filter(enemy =>
        enemy.hp > 0
        && !excluded.has(enemy)
        && distance(originEnemy.pos, enemy.pos) <= maximumDistance
        && metroHasLineOfSight75(originEnemy.pos, enemy.pos)
      )
      .sort((a, b) => distance(originEnemy.pos, a.pos) - distance(originEnemy.pos, b.pos))[0] || null;
  }

  function applyPlasmaMechanics124(tower, definition, target, shotNumber, muzzle, projectile, critical) {
    if (projectile?.missed) return;
    const baseDamage = damageForTower(definition, tower);
    const impacted = new Set([target]);

    if (hasUpgrade("plasmaMelt") && target.armor) {
      target.researchOriginalArmor124 ??= target.armor;
      target.armor = Math.max(
        Math.max(0, target.researchOriginalArmor124 - 0.2),
        target.armor - 0.025
      );
    }

    if (hasUpgrade("plasmaBounce")) {
      const jumps = hasUpgrade("plasmaChainReaction") ? 2 : 1;
      let previous = target;
      for (let index = 0; index < jumps; index += 1) {
        const next = nearestBounceTarget(previous, impacted, hasUpgrade("plasmaChainReaction") ? 190 : 150);
        if (!next) break;
        impacted.add(next);
        const scale = hasUpgrade("plasmaChainReaction") ? 1 : Math.pow(0.68, index + 1);
        dealResearchDamage(next, baseDamage * scale, tower);
        emitResearchBolt(previous.pos, next.pos, definition.projectileColor, "direct");
        if (hasUpgrade("plasmaMelt") && next.armor) {
          next.researchOriginalArmor124 ??= next.armor;
          next.armor = Math.max(Math.max(0, next.researchOriginalArmor124 - 0.2), next.armor - 0.02);
        }
        previous = next;
      }
    }

    if (towerHasApex125(tower) && shotNumber % 5 === 0) {
      const echoTarget = nearestBounceTarget(target, impacted, 220);
      if (echoTarget) {
        dealResearchDamage(echoTarget, baseDamage * 0.7, tower);
        emitResearchBolt(target.pos, echoTarget.pos, "#d0f7ff", "direct");
        addResearchImpact("apexEcho", echoTarget.pos, 42, 0.45, "#9be8ff");
      } else if (target.hp > 0) {
        dealResearchDamage(target, baseDamage * 0.45, tower);
        emitResearchBolt(muzzle, target.pos, "#d0f7ff", "direct");
        addResearchImpact("apexEcho", target.pos, 42, 0.45, "#9be8ff");
      }
    }

    if (hasUpgrade("plasmaOvercharge") && shotNumber % 6 === 0 && target.hp > 0) {
      dealResearchDamage(target, baseDamage * 0.85, tower);
      addResearchImpact("overcharge", target.pos, 54, 0.5, "#79dcff");
    }

    if (hasUpgrade("plasmaTrail")) {
      addResearchField({
        kind: "plasmaTrail",
        from: { x: muzzle.x, y: muzzle.y },
        to: { x: target.pos.x, y: target.pos.y },
        width: 16,
        life: hasUpgrade("plasmaMastery") ? 3.4 : 2.7,
        revealDuration: Math.max(0.12, projectile?.maxLife || 0.22),
        dps: baseDamage * 0.34,
        damageTargetLimit: hasUpgrade("plasmaMastery") ? 28 : 20,
        owner: tower,
        color: "#58bfff"
      });
    }

    if (hasUpgrade("plasmaMagneticPull") && Math.random() < 0.22) {
      spatialEnemyCandidates124(target.pos, 112).forEach(enemy => {
        if (enemy !== target && enemy.hp > 0 && distance(target.pos, enemy.pos) <= 112) {
          pullEnemyToward(enemy, { ...target.pos, progress: target.progress }, 10);
        }
      });
      addResearchImpact("magnetic", target.pos, 112, 0.55, "#8dbfff");
    }

    if (critical && hasUpgrade("plasmaCriticalSurge") && target.hp > 0) {
      dealResearchDamage(target, baseDamage * 0.7, tower);
      emitResearchBolt(muzzle, target.pos, "#c9f4ff", "direct");
    }

    const plasmaCannonLevel = researchSynergyLevel("plasmaCannon");
    if (plasmaCannonLevel > 0) {
      impacted.forEach(enemy => {
        enemy.researchPlasmaMarkTimer124 = Math.max(enemy.researchPlasmaMarkTimer124 || 0, plasmaCannonLevel >= 2 ? 7 : 5);
        enemy.researchPlasmaMarkLevel124 = plasmaCannonLevel;
      });
    }

    const frostPlasmaLevel = researchSynergyLevel("frostPlasma");
    if (frostPlasmaLevel > 0 && (target.freezeTimer || 0) > 0) {
      const radius = frostPlasmaLevel >= 2 ? 76 : 58;
      applyAreaDamage(target.pos, radius, baseDamage * (frostPlasmaLevel >= 2 ? 0.58 : 0.42), tower, { ignoreArmor: true });
      addResearchImpact("iceShatter", target.pos, radius, 0.5, "#c4f5ff");
    }

    const teslaPlasmaLevel = researchSynergyLevel("teslaPlasma");
    if (teslaPlasmaLevel > 0 && (target.arcMarkTimer || 0) > 0) {
      dealResearchDamage(target, baseDamage * 0.42, tower, { ignoreArmor: true });
      const extra = teslaPlasmaLevel >= 2
        ? spatialEnemyCandidates124(target.pos, 125)
            .filter(enemy => enemy !== target && enemy.hp > 0 && (enemy.arcMarkTimer || 0) > 0 && distance(target.pos, enemy.pos) <= 125)
            .sort((a, b) => distance(target.pos, a.pos) - distance(target.pos, b.pos))[0]
        : null;
      if (extra) {
        dealResearchDamage(extra, baseDamage * 0.3, tower, { ignoreArmor: true });
        emitResearchBolt(target.pos, extra.pos, "#81e9ff", "arc");
      } else {
        emitResearchBolt(muzzle, target.pos, "#81e9ff", "arc");
      }
    }
  }

  function cannonImpactRadius124(definition, tower) {
    let radius = (definition.splashRadius || 48)
      * (tower.evolution === "clusterShells" ? 1.42 : 1)
      * (hasUpgrade("cannonBlast") ? 1.12 : 1)
      * state.modifiers.cannonRadius;
    if (hasUpgrade("cannonMastery")) radius *= 1.08;
    if (towerHasApex125(tower)) radius *= 1.2;
    return radius;
  }

  function applyCannonMechanics124(tower, definition, target, shotNumber, projectile, giantShot, meteorShot) {
    const baseDamage = damageForTower(definition, tower);
    const radius = cannonImpactRadius124(definition, tower) * (giantShot ? 1.38 : 1);
    const targetPoint = { x: target.pos.x, y: target.pos.y };

    spatialEnemyCandidates124(targetPoint, radius).forEach(enemy => {
      if (!enemy.flying && enemy.hp > 0 && distance(targetPoint, enemy.pos) <= radius) {
        const apexPush = towerHasApex125(tower) ? 1.35 : 1;
        pushEnemyFrom(enemy, targetPoint, (hasUpgrade("cannonVelocity") ? 13 : 9) * apexPush);
        if (hasUpgrade("cannonArmorBreaker") && enemy.armor) {
          enemy.researchOriginalArmor124 ??= enemy.armor;
          enemy.armor = Math.max(Math.max(0, enemy.researchOriginalArmor124 - 0.24), enemy.armor - 0.035);
        }
      }
    });

    if (projectile && hasUpgrade("cannonVelocity")) {
      projectile.life *= 0.72;
      projectile.maxLife *= 0.72;
    }
    if (projectile && giantShot) {
      projectile.impactRadius = radius;
      projectile.color = "#ffd27a";
    }

    if (giantShot) {
      applyAreaDamage(targetPoint, radius, baseDamage * 0.32, tower, { groundOnly: true, push: 8 });
      addResearchImpact("giant", targetPoint, radius, 0.65, "#ffc36d");
    }

    if (hasUpgrade("cannonAftershock")) {
      const direction = {
        x: Math.cos(tower.angle || 0),
        y: Math.sin(tower.angle || 0)
      };
      scheduleResearchExplosion({
        kind: "aftershock",
        timer: 0.34,
        x: targetPoint.x + direction.x * 38,
        y: targetPoint.y + direction.y * 38,
        radius: radius * 0.82,
        damage: baseDamage * 0.55,
        tower,
        color: "#f0aa4d"
      });
      if (hasUpgrade("cannonTripleDetonation")) {
        scheduleResearchExplosion({
          kind: "aftershock",
          timer: 0.68,
          x: targetPoint.x + direction.x * 74,
          y: targetPoint.y + direction.y * 74,
          radius: radius * 0.72,
          damage: baseDamage * 0.38,
          tower,
          color: "#ffd077"
        });
      }
    }

    if (hasUpgrade("cannonBlast")) {
      [0, Math.PI * 2 / 3, Math.PI * 4 / 3].forEach((angle, index) => {
        scheduleResearchExplosion({
          kind: "cluster",
          timer: 0.16 + index * 0.045,
          x: targetPoint.x + Math.cos(angle + tower.angle) * 34,
          y: targetPoint.y + Math.sin(angle + tower.angle) * 34,
          radius: radius * 0.42,
          damage: baseDamage * 0.24,
          tower,
          color: "#f8bd62"
        });
      });
    }

    if (hasUpgrade("cannonEarthquake")) {
      addResearchField({
        kind: "earthquake",
        x: targetPoint.x,
        y: targetPoint.y,
        radius: radius * 1.12,
        life: 3.1,
        dps: baseDamage * 0.08,
        owner: tower,
        slow: hasUpgrade("cannonShock") ? 0.72 : 0.8,
        color: "#c79058"
      });
    }

    if (hasUpgrade("cannonBurningGround")) {
      addResearchField({
        kind: "burning",
        x: targetPoint.x,
        y: targetPoint.y,
        radius: radius * 0.86,
        life: 4.4,
        dps: baseDamage * 0.22,
        owner: tower,
        color: "#f47e46"
      });
    }

    if (meteorShot) {
      scheduleResearchExplosion({
        kind: "meteor",
        timer: 0.58,
        x: targetPoint.x,
        y: targetPoint.y,
        radius: radius * 1.25,
        damage: baseDamage * 2.45,
        tower,
        color: "#fff0a8",
        armorBreak: 0.18
      });
    }

    const plasmaCannonLevel = researchSynergyLevel("plasmaCannon");
    if (plasmaCannonLevel > 0 && (target.researchPlasmaMarkTimer124 || 0) > 0) {
      target.researchPlasmaMarkTimer124 = 0;
      const markRadius = radius * (plasmaCannonLevel >= 2 ? 1.45 : 1);
      const hits = applyAreaDamage(targetPoint, markRadius, baseDamage * (plasmaCannonLevel >= 2 ? 0.75 : 0.55), tower, { groundOnly: true });
      if (plasmaCannonLevel >= 2) {
        hits.forEach(enemy => {
          if (enemy !== target) {
            enemy.researchPlasmaMarkTimer124 = Math.max(enemy.researchPlasmaMarkTimer124 || 0, 3.2);
            enemy.researchPlasmaMarkLevel124 = 1;
          }
        });
      }
      addResearchImpact("plasmaDetonation", targetPoint, markRadius, 0.62, "#78d6ff");
    }

    const sniperCannonLevel = researchSynergyLevel("sniperCannon");
    if (sniperCannonLevel >= 2 && (target.researchWeakSpotTimer124 || 0) > 0) {
      spatialEnemyCandidates124(targetPoint, radius).forEach(enemy => {
        if (enemy !== target && enemy.hp > 0 && distance(targetPoint, enemy.pos) <= radius) {
          enemy.researchWeakSpotTimer124 = Math.max(enemy.researchWeakSpotTimer124 || 0, 2.4);
          enemy.researchWeakSpotBonus124 = Math.max(enemy.researchWeakSpotBonus124 || 0, 0.08);
        }
      });
    }

    const cannonTeslaLevel = researchSynergyLevel("cannonTesla");
    if (cannonTeslaLevel > 0) {
      addResearchField({
        kind: "conduct",
        x: targetPoint.x,
        y: targetPoint.y,
        radius: radius * 0.92,
        life: cannonTeslaLevel >= 2 ? 6.2 : 4.4,
        dps: cannonTeslaLevel >= 2 ? baseDamage * 0.08 : 0,
        owner: tower,
        color: "#78d7e8"
      });
    }
  }

  function lineTargets124(muzzle, target, maximumDistance, width, excluded = new Set()) {
    const dx = target.pos.x - muzzle.x;
    const dy = target.pos.y - muzzle.y;
    const length = Math.hypot(dx, dy) || 1;
    const dirX = dx / length;
    const dirY = dy / length;
    const end = {
      x: muzzle.x + dirX * maximumDistance,
      y: muzzle.y + dirY * maximumDistance
    };
    return lineEnemyCandidates124(muzzle, end, width)
      .map(enemy => {
        const vx = enemy.pos.x - muzzle.x;
        const vy = enemy.pos.y - muzzle.y;
        return {
          enemy,
          along: vx * dirX + vy * dirY,
          perpendicular: Math.abs(vx * dirY - vy * dirX)
        };
      })
      .filter(item =>
        item.enemy.hp > 0
        && !excluded.has(item.enemy)
        && item.along >= 0
        && item.along <= maximumDistance
        && item.perpendicular <= (item.enemy.radius || 10) + width
        && metroHasLineOfSight75(muzzle, item.enemy.pos)
      )
      .sort((a, b) => a.along - b.along);
  }

  function applySniperMechanics124(tower, definition, target, shotNumber, muzzle, critical) {
    const baseDamage = damageForTower(definition, tower);

    if (hasUpgrade("sniperWeakSpot") && target.hp > 0) {
      target.researchWeakSpotTimer124 = Math.max(
        target.researchWeakSpotTimer124 || 0,
        hasUpgrade("sniperMarkSpread") ? 6 : 4
      );
      target.researchWeakSpotBonus124 = Math.max(target.researchWeakSpotBonus124 || 0, 0.14);
      addResearchImpact("weakSpot", target.pos, 28, 0.5, "#e9acd6");
    }

    if (hasUpgrade("sniperBossHunter") && !target.boss && target.hp > 0 && target.hp <= target.maxHp * 0.2) {
      markTowerHit(target, tower);
      target.hp = 0;
      addResearchImpact("execution", target.pos, 42, 0.45, "#ffd8ec");
    }

    if (hasUpgrade("sniperStabilizer") && tower.evolution !== "penetrator") {
      const pierceTarget = lineTargets124(
        muzzle,
        target,
        towerRange(definition, tower) + 90,
        9,
        new Set([target])
      )[0]?.enemy;
      if (pierceTarget) {
        dealResearchDamage(pierceTarget, baseDamage * 0.72, tower, { ignoreArmor: hasUpgrade("sniperHyperVelocity") });
        emitResearchBolt(target.pos, pierceTarget.pos, "#edc4df", "direct");
      }
    }

    if (hasUpgrade("sniperRailgun") && shotNumber % 6 === 0) {
      const end = {
        x: muzzle.x + Math.cos(tower.angle) * 1700,
        y: muzzle.y + Math.sin(tower.angle) * 1700
      };
      lineTargets124(muzzle, target, 1700, 14, new Set([target])).forEach((item, index) => {
        dealResearchDamage(item.enemy, baseDamage * Math.max(0.42, 0.78 - index * 0.08), tower, { ignoreArmor: true });
      });
      emitResearchBolt(muzzle, end, "#fff0fa", "pierce");
      addResearchImpact("railgun", target.pos, 58, 0.5, "#f5cbe7");
    }

    if (hasUpgrade("sniperDoubleTap") && target.hp > 0 && Math.random() < 0.18) {
      dealResearchDamage(target, baseDamage * 0.65, tower, { ignoreArmor: hasUpgrade("sniperHyperVelocity") });
      emitResearchBolt(muzzle, target.pos, critical ? "#fff4fb" : "#e7b9d5", "direct");
    }
  }

  const fireTowerBefore124 = fireTower;
  fireTower = function fireTowerV124(tower, definition, target) {
    const shotNumber = (tower.shotsFired || 0) + 1;
    const barrelCount = Math.max(1, definition.barrels.length);
    const barrelIndex = (tower.barrelIndex || 0) % barrelCount;
    const muzzle = definition.barrels.length
      ? getMuzzlePosition(tower, definition, barrelIndex, 1)
      : { x: tower.x, y: tower.y };
    const projectileStart = state.projectiles.length;
    const criticalChance = definition.id === "plasma" && hasUpgrade("plasmaCritCalibration")
      ? 0.1
      : definition.id === "sniper" && hasUpgrade("sniperCritCalibration")
        ? 0.16
        : 0;
    const apexCritical = definition.id === "sniper"
      && towerHasApex125(tower)
      && shotNumber % 4 === 0;
    const critical = apexCritical || (criticalChance > 0 && Math.random() < criticalChance);
    const giantShot = definition.id === "cannon" && hasUpgrade("cannonGiantShell") && shotNumber % 5 === 0;
    const meteorShot = definition.id === "cannon" && hasUpgrade("cannonMeteor") && Math.random() < 0.12;
    const originalSplashRadius = definition.splashRadius;

    tower.researchCritActive124 = critical;
    tower.researchDamageScale124 = giantShot ? 2.1 : meteorShot ? 0.15 : 1;
    tower.researchArmorIgnore124 = definition.id === "sniper" && hasUpgrade("sniperHyperVelocity");
    if (definition.id === "cannon" && towerHasApex125(tower) && Number.isFinite(originalSplashRadius)) {
      definition.splashRadius = originalSplashRadius * 1.2;
    }
    try {
      fireTowerBefore124(tower, definition, target);
    } finally {
      if (Number.isFinite(originalSplashRadius)) definition.splashRadius = originalSplashRadius;
      tower.researchCritActive124 = false;
      tower.researchDamageScale124 = 1;
      tower.researchArmorIgnore124 = false;
    }

    const projectile = state.projectiles.slice(projectileStart).find(item =>
      item.effect !== "arc"
    ) || state.projectiles[state.projectiles.length - 1];
    if (projectile?.missed) return;

    if (critical) {
      target.sniperCritFlash = Math.max(target.sniperCritFlash || 0, 0.24);
      addResearchImpact("critical", target.pos, 36, 0.35, definition.projectileColor || "#ffffff");
    }

    if (definition.id === "plasma") {
      applyPlasmaMechanics124(tower, definition, target, shotNumber, muzzle, projectile, critical);
    } else if (definition.id === "cannon") {
      applyCannonMechanics124(tower, definition, target, shotNumber, projectile, giantShot, meteorShot);
    } else if (definition.id === "sniper") {
      applySniperMechanics124(tower, definition, target, shotNumber, muzzle, critical);
    }
  };

  const updateTowersBefore124 = updateTowers;
  updateTowers = function updateTowersV124(dt) {
    for (let towerIndex = 0; towerIndex < state.towers.length; towerIndex += 1) {
      const tower = state.towers[towerIndex];
      if (towerHasApex125(tower)) activateTowerApex125(tower, false);
      if (tower.id !== "tesla") continue;
      tower.researchPreviousArcActive124 = Boolean(tower.arcActive);
      tower.researchPreviousArcTime124 = tower.arcFireTimer || 0;
      tower.researchPreviousArcTarget124 = tower.arcTargets?.[0] || null;
      tower.researchPreviousIdle124 = tower.researchIdleCharge124 || 0;
      if (!tower.arcActive) {
        tower.researchIdleCharge124 = Math.min(14, (tower.researchIdleCharge124 || 0) + dt);
      }
    }

    updateTowersBefore124(dt);

    for (let towerIndex = 0; towerIndex < state.towers.length; towerIndex += 1) {
      const tower = state.towers[towerIndex];
      if (tower.id !== "tesla") continue;
      const definition = towerDefinitions.tesla;
      const previousArcActive = Boolean(tower.researchPreviousArcActive124);
      const previousArcTime = tower.researchPreviousArcTime124 || 0;
      const previousTarget = tower.researchPreviousArcTarget124 || null;
      const previousIdle = tower.researchPreviousIdle124 || 0;
      const firstTarget = tower.arcTargets?.[0] || null;

      if (!previousArcActive && tower.arcActive) {
        tower.researchCapacitorMultiplier124 = hasUpgrade("teslaCapacitor")
          ? 1 + Math.min(1.5, previousIdle * 0.12)
          : 1;
        tower.researchIdleCharge124 = 0;

        if (hasUpgrade("teslaStormField") && firstTarget && Math.random() < 0.36) {
          addResearchField({
            kind: "storm",
            x: firstTarget.pos.x,
            y: firstTarget.pos.y,
            radius: 72,
            life: 4.2,
            dps: damageForTower(definition, tower) * 0.2,
            owner: tower,
            color: "#6ae6ff"
          });
        }

        if (hasUpgrade("stormNetwork") && firstTarget && Math.random() < 0.18) {
          scheduleResearchExplosion({
            kind: "thunder",
            timer: 0.42,
            x: firstTarget.pos.x,
            y: firstTarget.pos.y,
            radius: 82,
            damage: damageForTower(definition, tower) * 2.2,
            tower,
            color: "#e6fbff",
            ignoreArmor: true
          });
        }
      }

      if (tower.arcActive && firstTarget) {
        const targetId = ensureEnemyResearchId(firstTarget);
        if (tower.researchStaticTarget124 !== targetId) {
          tower.researchStaticTarget124 = targetId;
          tower.researchStaticTime124 = 0;
          tower.researchStaticMultiplier124 = 1;
        } else {
          tower.researchStaticTime124 = Math.min(5.2, (tower.researchStaticTime124 || 0) + dt);
          tower.researchStaticMultiplier124 = hasUpgrade("teslaStaticCharge")
            ? 1 + Math.min(4, tower.researchStaticTime124 * 0.8)
            : 1;
        }

        if (
          researchSynergyLevel("teslaFrost") >= 2
          && (firstTarget.freezeTimer || 0) > 0
          && tower.arcTargets.length > 1
        ) {
          tower.arcTargets.slice(-2).forEach(enemy => {
            enemy.slowMultiplier = Math.min(enemy.slowMultiplier || 1, 0.82);
            enemy.slowTimer = Math.max(enemy.slowTimer || 0, 0.8);
          });
        }
      } else if (previousArcActive && !tower.arcActive) {
        tower.researchStaticTarget124 = null;
        tower.researchStaticTime124 = 0;
        tower.researchStaticMultiplier124 = 1;
        tower.researchCapacitorMultiplier124 = 1;

        if (hasUpgrade("teslaOverload") && previousArcTime >= 2.75) {
          const point = previousTarget?.pos || { x: tower.x, y: tower.y };
          applyAreaDamage(point, 118, damageForTower(definition, tower) * 1.65, tower, {
            ignoreArmor: true,
            push: 8
          });
          addResearchImpact("overload", point, 118, 0.7, "#a4f4ff");
        }
      }

      tower.researchCoilTimer124 = Math.max(0, (tower.researchCoilTimer124 ?? 5) - dt);
      if (hasUpgrade("teslaCoil") && tower.researchCoilTimer124 <= 0) {
        const range = towerRange(definition, tower);
        const target = spatialEnemyCandidates124(tower, range)
          .filter(enemy =>
            enemy.hp > 0
            && canTowerTargetEnemy(definition, enemy)
            && distance(tower, enemy.pos) <= range
            && towerHasLineOfSight75(tower, enemy)
          )
          .sort((a, b) => b.progress - a.progress)[0];
        if (target) {
          dealResearchDamage(target, damageForTower(definition, tower) * 0.82, tower, { ignoreArmor: true });
          emitResearchBolt(getElectroEmitterPosition(tower), target.pos, "#b5f5ff", "arc");
          target.arcMarkTimer = Math.max(target.arcMarkTimer || 0, 1.6);
          tower.researchCoilTimer124 = 5;
        } else {
          tower.researchCoilTimer124 = 0.6;
        }
      }
    }
  };

  const buildTowerInspectorBeforeApex127 = buildTowerInspector;
  buildTowerInspector = function buildTowerInspectorWithApex127() {
    document.getElementById("towerApexProtocolOverlay")?.remove();
    const tower = state.selectedPlacedTower;
    if (towerHasApex125(tower)) activateTowerApex125(tower, false);
    buildTowerInspectorBeforeApex127();
    if (!ui.towerInspector) return;
    const hasApex = towerHasApex125(tower) && !ui.towerInspector.classList.contains("hidden");
    ui.towerInspector.classList.toggle("apex-active", hasApex);
    if (!hasApex) return;
    const protocol = apexProtocolForTower125(tower);
    if (!protocol) return;
    const banner = document.createElement("section");
    banner.id = "towerApexProtocolOverlay";
    banner.className = `tower-apex-protocol apex-${tower.id}`;
    banner.setAttribute("aria-label", `Apex Protocol: ${protocol.name}. ${protocol.text}`);
    banner.innerHTML = `
      <div>
        <small>APEX PROTOCOL</small>
        <b>${protocol.name}</b>
      </div>
      <p>${protocol.text}</p>
    `;
    const hud = ui.towerInspector.parentElement;
    if (!hud) return;
    hud.appendChild(banner);
    const hudRect = hud.getBoundingClientRect();
    const inspectorRect = ui.towerInspector.getBoundingClientRect();
    const scaleX = hud.offsetWidth > 0 ? hudRect.width / hud.offsetWidth : 1;
    const scaleY = hud.offsetHeight > 0 ? hudRect.height / hud.offsetHeight : 1;
    banner.style.setProperty("left", `${(inspectorRect.left - hudRect.left) / scaleX}px`, "important");
    banner.style.setProperty("top", `${(inspectorRect.top - hudRect.top - 8) / scaleY}px`, "important");
    banner.style.setProperty("width", `${inspectorRect.width / scaleX}px`, "important");
  };

  function handleResearchEnemyDeath124(snapshot) {
    const { enemy, point, frozen, chilled, killingTower, slowTower } = snapshot;
    if (!enemy || !point) return;

    if (
      killingTower?.id === "plasma"
      && hasUpgrade("plasmaExplosion")
      && enemy.researchLastPlasmaDamageKind124 !== "plasmaDeathSecondary"
    ) {
      const damageAmount = damageForTower(towerDefinitions.plasma, killingTower) * 0.72;
      applyAreaDamage(point, 54, damageAmount, killingTower, {
        damageKind: "plasmaDeathSecondary"
      });
      addResearchImpact("plasmaDeath", point, 54, 0.48, "#6bc9ff");
    }

    if (killingTower?.id === "sniper" && hasUpgrade("sniperRicochet")) {
      const maximumRange = hasUpgrade("sniperMarkSpread") ? 300 : 220;
      const next = spatialEnemyCandidates124(point, maximumRange)
        .filter(candidate => candidate.hp > 0 && distance(point, candidate.pos) <= maximumRange)
        .sort((a, b) => distance(point, a.pos) - distance(point, b.pos))[0];
      if (next) {
        dealResearchDamage(next, damageForTower(towerDefinitions.sniper, killingTower) * 0.7, killingTower, {
          ignoreArmor: hasUpgrade("sniperHyperVelocity")
        });
        emitResearchBolt(point, next.pos, "#f2c9e3", "direct");
      }
    }

    if (frozen && hasUpgrade("frostIceExplosion")) {
      const owner = slowTower || killingTower;
      applyAreaDamage(point, 62, 26 + (owner?.level || 1) * 4, owner, { ignoreArmor: true });
      spatialEnemyCandidates124(point, 62).forEach(candidate => {
        if (!candidate.flying && candidate.hp > 0 && distance(point, candidate.pos) <= 62) {
          candidate.slowMultiplier = Math.min(candidate.slowMultiplier || 1, 0.74);
          candidate.slowTimer = Math.max(candidate.slowTimer || 0, 1.4);
        }
      });
      addResearchImpact("iceDeath", point, 62, 0.55, "#c8f6ff");
    }

    if (chilled && hasUpgrade("frostFrozenDeath") && Math.random() < 0.38) {
      addResearchField({
        kind: "frostCloud",
        x: point.x,
        y: point.y,
        radius: 68,
        life: hasUpgrade("frostMastery") ? 5.4 : 4.5,
        dps: 0,
        owner: slowTower || killingTower,
        slow: 0.7,
        color: "#a6edf8"
      });
    }
  }

  const updateEnemiesBefore124 = updateEnemies;
  let researchDeathFrame124 = 1;
  globalThis.__bioCoreEnemyLifecycle144?.addDeathListener?.(enemy => {
    if (!globalThis.__bioCoreSiege124?.enabled?.()) return;
    handleResearchEnemyDeath124({
      enemy,
      point: { x: enemy.pos.x, y: enemy.pos.y },
      frozen: (enemy.freezeTimer || 0) > 0,
      chilled: (enemy.slowTimer || 0) > 0 || (enemy.freezeTimer || 0) > 0,
      killingTower: enemy.lastHitTower,
      slowTower: enemy.lastSlowTower
    });
  });
  updateEnemies = function updateEnemiesV124(dt) {
    if (globalThis.__bioCoreSiege124?.enabled?.()) {
      return updateEnemiesBefore124(dt);
    }
    const before = state.enemies.slice();
    before.forEach(enemy => {
      enemy.researchDeathX124 = enemy.pos.x;
      enemy.researchDeathY124 = enemy.pos.y;
      enemy.researchDeathFrozen124 = (enemy.freezeTimer || 0) > 0;
      enemy.researchDeathChilled124 = (enemy.slowTimer || 0) > 0 || (enemy.freezeTimer || 0) > 0;
      enemy.researchDeathKillingTower124 = enemy.lastHitTower;
      enemy.researchDeathSlowTower124 = enemy.lastSlowTower;
    });
    updateEnemiesBefore124(dt);
    researchDeathFrame124 += 1;
    if (researchDeathFrame124 >= 2147483000) researchDeathFrame124 = 1;
    state.enemies.forEach(enemy => {
      enemy.researchSurvivorFrame124 = researchDeathFrame124;
    });
    before.forEach(enemy => {
      if (enemy.researchSurvivorFrame124 === researchDeathFrame124 || enemy.hp > 0) return;
      handleResearchEnemyDeath124({
        enemy,
        point: { x: enemy.researchDeathX124, y: enemy.researchDeathY124 },
        frozen: enemy.researchDeathFrozen124,
        chilled: enemy.researchDeathChilled124,
        killingTower: enemy.researchDeathKillingTower124,
        slowTower: enemy.researchDeathSlowTower124
      });
    });
  };

  function processResearchDelayedExplosions124(dt) {
    const runtime = researchRuntime();
    runtime.delayedExplosions.forEach(explosion => {
      explosion.timer -= dt;
      if (explosion.timer > 0 || explosion.resolved) return;
      explosion.resolved = true;
      const hits = applyAreaDamage(
        explosion,
        explosion.radius,
        explosion.damage,
        explosion.tower,
        {
          groundOnly: explosion.kind !== "thunder",
          ignoreArmor: Boolean(explosion.ignoreArmor),
          armorBreak: explosion.armorBreak || 0,
          push: explosion.kind === "meteor" ? 16 : explosion.kind === "aftershock" ? 8 : 3
        }
      );
      if (explosion.kind === "aftershock") {
        hits.forEach(enemy => {
          enemy.breachTimer = Math.max(enemy.breachTimer || 0, 0.9);
          enemy.breachFactor = Math.max(enemy.breachFactor || 1, 1.1);
        });
      }
      addResearchImpact(explosion.kind, explosion, explosion.radius, explosion.kind === "meteor" ? 0.8 : 0.48, explosion.color);
    });
    runtime.delayedExplosions = runtime.delayedExplosions.filter(explosion => !explosion.resolved);
  }

  function processResearchFields124(dt) {
    const runtime = researchRuntime();
    runtime.fields.forEach(field => {
      field.life -= dt;
      field.tickTimer -= dt;
      field.age = (field.age || 0) + dt;
      if (field.life <= 0) return;

      const visibleEnd = field.kind === "plasmaTrail"
        ? {
            x: lerp(field.from.x, field.to.x, clamp(field.age / Math.max(0.01, field.revealDuration || 0.22), 0, 1)),
            y: lerp(field.from.y, field.to.y, clamp(field.age / Math.max(0.01, field.revealDuration || 0.22), 0, 1))
          }
        : field.to;

      const candidates = field.kind === "plasmaTrail"
        ? lineEnemyCandidates124(field.from, visibleEnd, field.width || 0)
        : spatialEnemyCandidates124(field, field.radius || 0);
      candidates.forEach(enemy => {
        if (enemy.hp <= 0) return;
        const inside = field.kind === "plasmaTrail"
          ? pointSegmentDistance(enemy.pos, field.from, visibleEnd) <= field.width + (enemy.radius || 10)
          : distance(field, enemy.pos) <= field.radius;
        if (!inside) return;

        if (field.kind === "plasmaTrail") {
          field.plasmaDamageTargets124 ||= new Set();
          field.plasmaDamageTargetLimit124 ||= 20;
          if (!field.plasmaDamageTargets124.has(enemy)) {
            if (field.plasmaDamageTargets124.size >= field.plasmaDamageTargetLimit124) return;
            field.plasmaDamageTargets124.add(enemy);
          }
        }

        if (field.dps > 0) {
          dealResearchDamage(enemy, field.dps * dt, field.owner, {
            ignoreArmor: field.kind === "storm" || field.kind === "conduct",
            damageKind: field.kind === "plasmaTrail" ? "plasmaTrail" : undefined
          });
        }
        if (field.kind === "snowstorm" || field.kind === "frostCloud") {
          enemy.slowMultiplier = Math.min(enemy.slowMultiplier || 1, field.slow || 0.78);
          enemy.slowTimer = Math.max(enemy.slowTimer || 0, 0.34);
          enemy.lastSlowTower = field.owner || enemy.lastSlowTower;
        }
        if (field.kind === "earthquake" && !enemy.flying) {
          enemy.slowMultiplier = Math.min(enemy.slowMultiplier || 1, field.slow || 0.8);
          enemy.slowTimer = Math.max(enemy.slowTimer || 0, 0.32);
          pushEnemyFrom(enemy, field, 7 * dt);
        }
        if (
          field.kind === "plasmaTrail"
          && researchSynergyLevel("frostPlasma") >= 2
          && !enemy.flying
        ) {
          enemy.slowMultiplier = Math.min(enemy.slowMultiplier || 1, 0.84);
          enemy.slowTimer = Math.max(enemy.slowTimer || 0, 0.42);
        }
      });
    });
    runtime.fields = runtime.fields.filter(field => field.life > 0);
    runtime.impacts.forEach(impact => { impact.life -= dt; });
    runtime.impacts = runtime.impacts.filter(impact => impact.life > 0);
  }

  function updateEnemyResearchTimers124(dt) {
    const absoluteZeroActive = hasUpgrade("absoluteZero");
    const siegeState = globalThis.__bioCoreSiege124?.enabled?.()
      ? globalThis.__bioCoreSiege124.state
      : null;
    const slices = Math.max(1, siegeState?.motionSlices || 1);
    const phase = siegeState?.motionPhase || 0;
    const timerDt = dt * slices;
    state.enemies.forEach(enemy => {
      if (siegeState && ((enemy.siegeSerial || 0) % slices) !== phase) return;
      ensureEnemyResearchId(enemy);
      enemy.researchWeakSpotTimer124 = Math.max(0, (enemy.researchWeakSpotTimer124 || 0) - timerDt);
      enemy.researchPlasmaMarkTimer124 = Math.max(0, (enemy.researchPlasmaMarkTimer124 || 0) - timerDt);
      if ((enemy.slowTimer || 0) <= 0 && (enemy.freezeTimer || 0) <= 0) {
        enemy.researchFrostExposure124 = Math.max(0, (enemy.researchFrostExposure124 || 0) - timerDt * 0.7);
      }

      if (enemy.researchBaseWeakensTowers124 === undefined && enemy.weakensTowers !== undefined) {
        enemy.researchBaseWeakensTowers124 = enemy.weakensTowers;
      }
      if (enemy.researchBaseShieldAura124 === undefined && enemy.shieldAura !== undefined) {
        enemy.researchBaseShieldAura124 = enemy.shieldAura;
      }
      const disabled = absoluteZeroActive
        && ((enemy.freezeTimer || 0) > 0 || ((enemy.slowTimer || 0) > 0 && (enemy.slowMultiplier || 1) <= 0.72));
      enemy.researchAbilityDisabled124 = disabled;
      if (enemy.researchBaseWeakensTowers124 !== undefined) {
        enemy.weakensTowers = disabled ? false : enemy.researchBaseWeakensTowers124;
      }
      if (enemy.researchBaseShieldAura124 !== undefined) {
        enemy.shieldAura = disabled ? 0 : enemy.researchBaseShieldAura124;
      }
    });
  }

  function fireReactorPulse124() {
    const base = activeBasePoint();
    const hits = applyAreaDamage(base, 220, 34, null, {
      ignoreArmor: true,
      push: 18
    });
    hits.forEach(enemy => {
      enemy.slowMultiplier = Math.min(enemy.slowMultiplier || 1, 0.72);
      enemy.slowTimer = Math.max(enemy.slowTimer || 0, 1.1);
    });
    addResearchImpact("reactorPulse", base, 220, 0.9, "#8debd2");
    if (typeof pushBattleLog === "function") pushBattleLog("Reactor impulse", `${hits.length} TARGETS`, "core");
  }

  const completeWaveBefore124 = completeWave;
  completeWave = function completeWaveV124(...args) {
    completeWaveBefore124(...args);
    if (!hasUpgrade("platformWaveRestore")) return;
    const siege = currentSiegeApi124();
    siege?.state?.platforms?.forEach(platform => {
      platform.hp = Math.min(platform.maxHp, platform.hp + platform.maxHp * 0.2);
      if (platform.maxShield) platform.shield = platform.maxShield;
    });
  };

  const completeRunBefore124 = completeRun;
  completeRun = function completeRunV124(victory, ...args) {
    const runtime = researchRuntime();
    if (
      !victory
      && hasUpgrade("reactorShield")
      && runtime.emergencyShieldReady
      && state.stability <= 0
    ) {
      runtime.emergencyShieldReady = false;
      state.stability = 28;
      state.runEnded = false;
      state.baseHitPulse = 1.4;
      addResearchImpact("emergencyShield", activeBasePoint(), 180, 1.2, "#f2d281");
      if (typeof pushBattleLog === "function") pushBattleLog("Emergency shield", "LETHAL DAMAGE BLOCKED", "core");
      return;
    }
    completeRunBefore124(victory, ...args);
  };

  const resetRunBefore124 = resetRun;
  resetRun = function resetRunV124() {
    resetRunBefore124();
    state.researchV124 = createResearchRuntime();
    state.maxStability = maximumIntegrity124();
    state.stability = state.maxStability;
  };

  const syncUIBefore124 = syncUI;
  syncUI = function syncUIV124() {
    syncUIBefore124();
    ensureHudRefs();
    const maximum = maximumIntegrity124();
    state.maxStability = maximum;
    if (state.stability > maximum) state.stability = maximum;
    const ratio = clamp(state.stability / maximum, 0, 1);
    if (ui.stability) ui.stability.textContent = `${Math.round(state.stability)} / ${maximum}`;
    if (ui.integrityFill) ui.integrityFill.style.width = `${ratio * 100}%`;
  };

  const updateBefore124 = update;
  update = function updateV124(delta) {
    const dt = delta * Math.max(1, state.speed || 1);
    const active = state.screen === "game" && !state.runEnded && !state.paused && !isDraftOpen();
    const stabilityBefore = state.stability;
    if (active) {
      updateEnemyResearchTimers124(dt);
      processResearchDelayedExplosions124(dt);
      processResearchFields124(dt);
    }

    updateBefore124(delta);

    if (!active || state.runEnded) return;
    const runtime = researchRuntime();
    if (state.stability < stabilityBefore) {
      runtime.reactorDamageTimer = 0;
      runtime.reactorCrisisTimer = hasUpgrade("reactorCrisis") ? 6 : 0;
    } else {
      runtime.reactorDamageTimer += dt;
    }

    if (
      hasUpgrade("reactorRegen")
      && runtime.reactorDamageTimer >= 6
      && state.stability < maximumIntegrity124()
    ) {
      const masteryBonus = hasUpgrade("reactorMastery") ? 1.35 : 1;
      state.stability = Math.min(maximumIntegrity124(), state.stability + 0.45 * masteryBonus * dt);
    }

    if (hasUpgrade("reactorPulse")) {
      runtime.reactorPulseTimer -= dt;
      if (runtime.reactorPulseTimer <= 0) {
        fireReactorPulse124();
        runtime.reactorPulseTimer = hasUpgrade("reactorMastery") ? 20 : 24;
      }
    }

    if (runtime.reactorCrisisTimer > 0) {
      runtime.reactorCrisisTimer = Math.max(0, runtime.reactorCrisisTimer - dt);
      if (state.runAbilities) {
        Object.values(state.runAbilities).forEach(ability => {
          if (Number.isFinite(ability?.cooldownRemaining)) {
            ability.cooldownRemaining = Math.max(0, ability.cooldownRemaining - dt * 0.25);
          }
        });
      }
    }
    syncUI();
  };

  function researchFieldStyle124(field) {
    if (field.kind === "burning") return { fill: "rgba(244,105,60,0.12)", stroke: "rgba(255,142,74,0.48)" };
    if (field.kind === "earthquake") return { fill: "rgba(178,130,76,0.08)", stroke: "rgba(214,166,101,0.42)" };
    if (field.kind === "storm") return { fill: "rgba(73,207,239,0.09)", stroke: "rgba(108,231,255,0.46)" };
    if (field.kind === "conduct") return { fill: "rgba(65,187,203,0.07)", stroke: "rgba(102,222,232,0.38)" };
    return { fill: "rgba(137,225,246,0.08)", stroke: "rgba(174,239,251,0.42)" };
  }

  function drawResearchFields124() {
    const runtime = researchRuntime();
    const now = performance.now() * 0.004;
    runtime.fields.forEach(field => {
      const alpha = clamp(field.life / Math.max(0.001, field.maxLife), 0, 1);
      context.save();
      context.globalAlpha = Math.min(1, alpha * 1.15);
      if (field.kind === "plasmaTrail") {
        const reveal = clamp((field.age || 0) / Math.max(0.01, field.revealDuration || 0.22), 0, 1);
        if (reveal <= 0.01) {
          context.restore();
          return;
        }
        const visibleEnd = {
          x: lerp(field.from.x, field.to.x, reveal),
          y: lerp(field.from.y, field.to.y, reveal)
        };
        const gradient = context.createLinearGradient(field.from.x, field.from.y, visibleEnd.x, visibleEnd.y);
        gradient.addColorStop(0, "rgba(58,156,255,0.08)");
        gradient.addColorStop(0.5, "rgba(100,216,255,0.48)");
        gradient.addColorStop(1, reveal < 1 ? "rgba(202,249,255,0.72)" : "rgba(114,177,255,0.08)");
        context.strokeStyle = gradient;
        context.lineWidth = field.width * 2;
        context.lineCap = "round";
        context.beginPath();
        context.moveTo(field.from.x, field.from.y);
        context.lineTo(visibleEnd.x, visibleEnd.y);
        context.stroke();
        context.strokeStyle = "rgba(209,247,255,0.45)";
        context.lineWidth = 2;
        context.stroke();
      } else {
        const style = researchFieldStyle124(field);
        const pulse = 0.94 + Math.sin(now + field.x * 0.01) * 0.04;
        context.fillStyle = style.fill;
        context.strokeStyle = style.stroke;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(field.x, field.y, field.radius * pulse, 0, Math.PI * 2);
        context.fill();
        context.stroke();
        context.setLineDash([7, 9]);
        context.globalAlpha *= 0.62;
        context.beginPath();
        context.arc(field.x, field.y, field.radius * 0.68, now, now + Math.PI * 1.55);
        context.stroke();
        context.setLineDash([]);
      }
      context.restore();
    });
  }

  function drawResearchDelayed124() {
    researchRuntime().delayedExplosions.forEach(explosion => {
      const total = explosion.kind === "meteor" ? 0.58 : explosion.kind === "thunder" ? 0.42 : 0.68;
      const ratio = clamp(explosion.timer / total, 0, 1);
      context.save();
      context.strokeStyle = explosion.kind === "meteor"
        ? "rgba(255,224,144,0.78)"
        : explosion.kind === "thunder"
          ? "rgba(190,247,255,0.72)"
          : "rgba(242,177,91,0.56)";
      context.fillStyle = explosion.kind === "meteor"
        ? "rgba(255,178,74,0.08)"
        : "rgba(103,212,238,0.05)";
      context.lineWidth = 2.4;
      context.setLineDash([7, 6]);
      context.beginPath();
      context.arc(explosion.x, explosion.y, explosion.radius * (0.72 + ratio * 0.28), 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.setLineDash([]);
      if (explosion.kind === "meteor" || explosion.kind === "thunder") {
        context.strokeStyle = explosion.kind === "meteor"
          ? "rgba(255,242,190,0.55)"
          : "rgba(213,251,255,0.65)";
        context.lineWidth = explosion.kind === "meteor" ? 7 : 4;
        context.beginPath();
        context.moveTo(explosion.x + 28, explosion.y - 190);
        context.lineTo(explosion.x, explosion.y - 8);
        context.stroke();
      }
      context.restore();
    });
  }

  function drawResearchImpacts124() {
    researchRuntime().impacts.forEach(impact => {
      const progress = 1 - clamp(impact.life / impact.maxLife, 0, 1);
      context.save();
      context.globalAlpha = 1 - progress;
      context.strokeStyle = impact.color;
      context.lineWidth = impact.kind === "overload" || impact.kind === "reactorPulse" ? 4 : 2.6;
      context.beginPath();
      context.arc(impact.x, impact.y, impact.radius * (0.25 + progress * 0.75), 0, Math.PI * 2);
      context.stroke();
      if (
        impact.kind === "iceShatter"
        || impact.kind === "iceDeath"
        || impact.kind === "spike"
      ) {
        for (let index = 0; index < 8; index += 1) {
          const angle = index / 8 * Math.PI * 2;
          context.beginPath();
          context.moveTo(impact.x + Math.cos(angle) * impact.radius * 0.2, impact.y + Math.sin(angle) * impact.radius * 0.2);
          context.lineTo(impact.x + Math.cos(angle) * impact.radius * (0.45 + progress * 0.45), impact.y + Math.sin(angle) * impact.radius * (0.45 + progress * 0.45));
          context.stroke();
        }
      }
      context.restore();
    });
  }

  function drawReactorResearchStatus124() {
    if (state.screen !== "game" || state.runEnded) return;
    const runtime = researchRuntime();
    const base = activeBasePoint();
    context.save();
    if (hasUpgrade("reactorShield") && runtime.emergencyShieldReady) {
      const pulse = 0.5 + Math.sin(performance.now() * 0.004) * 0.08;
      context.strokeStyle = `rgba(245,213,135,${0.28 + pulse * 0.18})`;
      context.lineWidth = 2;
      context.setLineDash([9, 8]);
      context.beginPath();
      context.arc(base.x, base.y, 78, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
    if (hasUpgrade("reactorPulse")) {
      const ratio = clamp(runtime.reactorPulseTimer / (hasUpgrade("reactorMastery") ? 20 : 24), 0, 1);
      context.strokeStyle = "rgba(104,225,190,0.26)";
      context.lineWidth = 3;
      context.beginPath();
      context.arc(base.x, base.y, 66, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - ratio));
      context.stroke();
    }
    context.restore();
  }

  function drawTowerApexProtocols125() {
    const colors = {
      plasma: "#8de8ff",
      frost: "#d6fbff",
      sniper: "#ffd6ed",
      tesla: "#b9afff",
      cannon: "#ffd182"
    };
    const rotation = performance.now() * 0.0012;
    state.towers.forEach(tower => {
      if (!towerHasApex125(tower)) return;
      const color = colors[tower.id] || "#ffe6a1";
      const pulse = 0.5 + Math.sin(rotation * 3 + tower.x * 0.02) * 0.5;
      context.save();
      context.translate(tower.x, tower.y);
      context.rotate(rotation);
      context.strokeStyle = color;
      context.globalAlpha = 0.34 + pulse * 0.16;
      context.lineWidth = 2;
      context.setLineDash([12, 9]);
      context.beginPath();
      context.arc(0, 0, 36 + pulse * 2, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      context.globalAlpha = 0.15 + pulse * 0.08;
      context.fillStyle = color;
      context.beginPath();
      context.arc(0, 0, 31, 0, Math.PI * 2);
      context.fill();
      context.restore();
    });
  }

  const drawBefore124 = draw;
  draw = function drawV124() {
    drawBefore124();
    if (state.screen !== "game") return;
    context.save();
    context.setTransform(canvas.width / WORLD.width, 0, 0, canvas.height / WORLD.height, 0, 0);
    applyBattleCameraTransform();
    drawTowerApexProtocols125();
    drawResearchFields124();
    drawResearchDelayed124();
    drawResearchImpacts124();
    drawReactorResearchStatus124();
    context.restore();
  };

  if (state.screen === "arsenal") {
    state.arsenalCamera.fitted = false;
    buildArsenal();
  }

  globalThis.__bioCoreResearch133 = {
    version: VERSION,
    runtime: researchRuntime,
    maximumIntegrity: maximumIntegrity124,
    applyAreaDamage,
    addField: addResearchField,
    scheduleExplosion: scheduleResearchExplosion,
    synergyLevel: researchSynergyLevel,
    apexForTower: towerId => treeApi.apexProtocols?.[towerId] || null,
    activateApex: activateTowerApex125,
    validate() {
      const ids = new Set();
      const duplicateIds = [];
      arsenalDefinitions.forEach(node => {
        if (ids.has(node.id)) duplicateIds.push(node.id);
        ids.add(node.id);
      });
      const missingParents = arsenalDefinitions.flatMap(node =>
        node.parents.filter(parent => !ids.has(parent)).map(parent => `${node.id}:${parent}`)
      );
      const missingRequirements = arsenalDefinitions.flatMap(node =>
        (node.requiredResearch || [])
          .filter(requirement => !ids.has(requirement))
          .map(requirement => `${node.id}:${requirement}`)
      );
      return {
        version: VERSION,
        nodes: arsenalDefinitions.length,
        synergies: treeApi.synergies.length,
        duplicateIds,
        missingParents,
        missingRequirements,
        platformCore: hasUpgrade("platformCore"),
        plasmaCore: hasUpgrade("plasmaCore"),
        abilityCore: ids.has("abilityCore"),
        apexProtocols: Object.keys(treeApi.apexProtocols || {}).length
      };
    }
  };
  globalThis.__bioCoreResearch136 = globalThis.__bioCoreResearch133;
  globalThis.__bioCoreResearch135 = globalThis.__bioCoreResearch133;
  globalThis.__bioCoreResearch132 = globalThis.__bioCoreResearch133;
  globalThis.__bioCoreResearch131 = globalThis.__bioCoreResearch133;
  globalThis.__bioCoreResearch130 = globalThis.__bioCoreResearch133;
  globalThis.__bioCoreResearch129 = globalThis.__bioCoreResearch133;
  globalThis.__bioCoreResearch127 = globalThis.__bioCoreResearch133;
  globalThis.__bioCoreResearch126 = globalThis.__bioCoreResearch133;
})();
