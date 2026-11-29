import {businessSlots,businessRosterSource,businessObservedAt} from '../src/business-slots.mjs';
export const game = 'hdog960/Mythwrought';
export const hq = 'hdog960/Mythwrought-dev-hq';
export const productionURL = 'https://hdog960.github.io/Mythwrought/';
const gitHub = 'https://github.com';
export const git = (repo, tail = '') => `${gitHub}/${repo}${tail}`;
export const creatorGithubId = 343768368;
export const creatorReleaseRecords = [
  { assignmentId: 'unified-v1', pull: 503, comment: 7231766379, kind: 'authorization',
    commit: 'a491202726f245cb62a7f9688c1d9528b4432a91',
    digest: 'a964aef4b0797145c38b6150de779e0325574d331d11bc04763c3235f9fc223b' },
];
export const qualificationWorkflows = [
  '.github/workflows/ci.yml', '.github/workflows/app-update.yml', '.github/workflows/age-of-beasts-native.yml',
  '.github/workflows/age-of-beasts-desert-visual.yml', '.github/workflows/age-of-beasts-plains-visual.yml',
  '.github/workflows/age-of-beasts-snow-visual.yml',
];

export const directives = [
  { number: 492, name: 'One world creation flow', summary: 'Route released features through the normal Create World / New World flow and preserve historical saves.' },
  { number: 498, name: 'Shared World Height', summary: 'Use the released physical world height contract of −210 through 256 within your assigned scope.' },
  { number: 501, name: 'Developer efficiency', summary: 'Reuse qualified evidence when the relevant inputs match. Run focused checks and coordinate release qualification.' },
  { number: 507, name: 'Master :00 building ownership', summary: 'Master :00 owns unfinished standalone A–D building blueprint work. The former owners’ historical work stays protected.' },
  { number: 509, name: 'Personal and Business ownership', summary: 'Keep one accountable owner per work package across both workspaces. Preserve existing assignments and use a single production integration queue. Only the creator can authorize a transfer or resolve conflicting ownership.' },
];

function assignment(id, category, name, project, options = {}) {
  const repository = options.repository ?? game;
  return { id, assignmentId: `${id}-v1`, category, name, project, repository,
    authority: 'Brief roster', status: 'Unknown', branch: null, pr: null, source: null,
    minute: null, timezone: null, reportSources: [],
    ...options };
}

// Reviewed creator issue bodies. If an issue is edited or closed, re-review the
// mapping before HQ continues to display its ownership as current.
const liquidOwnership = { issue: 511, workspace: 'business',
  digest: '6cdb7d5a0664a7a4f511420829fc5508ed7880bb88c2d37b9c526f45d67f5170' };
const skillOwnership = { issue: 512, workspace: 'personal', owner: 'SKILL DEV', exclusiveScopes: ['path-of-mastery'],
  digest: '576001eb3a7722ce3f09b5ecf37dfd9311d3e6f77a39f66cfca71dfac452fea7' };
const combatOwnership = { issue: 513, workspace: 'personal', owner: 'COMBAT DEV', exclusiveScopes: ['age-of-valor'],
  digest: '6867fd14993b60fc431950a676f3b36c07c91c297e84207bfbf5fe6ed0cdb86e' };
const ascensionOwnership = { issue: 510, workspace: 'business', owner: 'Business Codex',
  exclusiveScopes: ['forgotten-sands', 'frostbound-expanse', 'enchanted-wilds', 'shattered-peaks', 'living-underworld'],
  digest: 'a1e8d85ac5be1f56471694e9bb7d1eb4b321f0c657dd4156bc6de79d55ff9b3f' };
const handedOffRegions = [
  { id: 'desert', region: 'forgotten-sands', previous: [
    ['research/forgotten-sands-p0-fast-vista-20261127', 'dcc497b4f4a335e74368970f0e0c94e021a69c4c'],
  ] },
  { id: 'snow', region: 'frostbound', previous: [
    ['dev/frostbound-expanse-shared-height-20261127', '48023141f27b4052c15f6f3fd5bd3afaf44347a7'],
  ] },
  { id: 'enchanted', region: 'enchanted-wilds', previous: [
    ['research/enchanted-wilds-e6-e7-landmarks-20261127', '78689b0032618a4f78a81877c3c0493bbfdd7894'],
    ['research/enchanted-wilds-e7-materials-20261127', '86597b061d53eb18895ec956039ba61ef0e1590c'],
  ] },
  { id: 'mountain', region: 'shattered-peaks', previous: [
    ['dev/shattered-peaks-sp0-sp1-20261126', 'e3e0915ff4ff953f47d3e82fb4fc2ecaf111b272'],
  ] },
  { id: 'cave', region: 'underworld', protectedPull: 367, previous: [
    ['dev/living-underworld-phase49-connected-collars-20261127', '5f5a37079b852c64d327a9f65052e980568e4b9c'],
    ['dev/living-underworld-phase50-socket-union-20261127', 'dce0ec1a195274e23d6d9510c974cd3c2fa83dbd'],
  ] },
];
export const regionalHandoffs = handedOffRegions.map(item => ({
  from: `${item.id}-v1`, to: 'world-ascension-v1', branch: `dev/business/world-ascension-${item.region}-20261127`,
  previous: item.previous, protectedPull: item.protectedPull ?? null,
}));
const liquidBranches = {
  'water-engine': 'water-core', 'lava-physics': 'lava-physics', 'acid-physics': 'acid-physics',
  'amber-sap-physics': 'amber-sap-physics', 'liquid-resonance-physics': 'resonance-physics',
  'water-world': 'water-content', 'lava-world': 'lava-content', 'acid-world': 'acid-content',
  'amber-sap-world': 'amber-sap-content', 'liquid-resonance-world': 'resonance-content',
};

const connectedScheduleObservedAt = '2026-11-27T20:30:26Z';
const connectedFluidSchedules = [
  ['water-engine', 'Water A — Engine', 'Water engine', 0, true],
  ['lava-physics', 'Lava A — Physics', 'Lava physics', 6, true],
  ['acid-physics', 'Acid A — Physics', 'Acid physics', 12, false],
  ['amber-sap-physics', 'Amber Sap A — Physics', 'Amber sap physics', 18, false],
  ['liquid-resonance-physics', 'Liquid Resonance A — Physics', 'Liquid resonance physics', 24, false],
  ['water-world', 'Water B — World & Visuals', 'Water world and visuals', 30, true],
  ['lava-world', 'Lava B — World & Visuals', 'Lava world and visuals', 36, true],
  ['acid-world', 'Acid B — World & Visuals', 'Acid world and visuals', 42, true],
  ['amber-sap-world', 'Amber Sap B — World & Visuals', 'Amber sap world and visuals', 48, true],
  ['liquid-resonance-world', 'Liquid Resonance B — World & Visuals', 'Liquid resonance world and visuals', 54, true],
];

const connectedRunObservedAt = '2026-11-27T20:32:39Z';
const connectedFluidResults = {
  'water-engine': ['2026-11-27T20:06:57.504Z', false, 'c3d6bbd92acb01d2eee5a14777fbe724ae10dcd7'],
  'lava-physics': ['2026-11-27T20:11:39.667Z', false, '87e3aefd62b50e7b3e1e0867ab64798731e6c56c'],
  'acid-physics': ['2026-11-27T20:17:43.388Z', true],
  'amber-sap-physics': ['2026-11-27T20:22:03.203Z', true],
  'liquid-resonance-physics': ['2026-11-27T20:27:31.718Z', true],
};

const ownerReport = (repository, number) => ({ repository, number, publishers: [creatorGithubId],
  creatorOwnershipPublishers: [creatorGithubId], creatorAuthorizationPublishers: [creatorGithubId] });
const checkpointComment = (comment, commit) => ({ comment, commit });
export const registry = [
  assignment('unified', 'manual', 'Three-in-One Developer', 'Creative, Navigation & Performance', {
    authority: 'Public developer toolkit and creator PR', status: 'Released historical assignment', historical: true, priority: 1,
    branch: 'dev/unified-creative-navigation-performance-20261126', pr: 503, source: git(game, '/pull/503'),
    checkpointSource: checkpointComment(7231771302, 'a491202726f245cb62a7f9688c1d9528b4432a91'),
    reportSources: [ownerReport(game, 503)],
  }),
  assignment('beasts', 'manual', 'Mob Developer', 'Age of Beasts', {
    authority: 'Public developer toolkit and creator PR', status: 'Creator pause — integration hold', creatorPaused: true, releaseHold: true,
    branch: 'dev/age-of-beasts-ab0-ab1-20261126', pr: 502, source: git(game, '/pull/502'),
    checkpointSource: { directory: 'docs/age-of-beasts', pattern: /^AB\d+(?:_[A-Z0-9]+)*_SESSION_(\d+)\.md$/ },
    reportSources: [ownerReport(game, 502)],
  }),
  assignment('cave', 'manual', 'Cave Developer', 'Living Underworld', { status: 'Deferred per brief', historical: true }),
  assignment('enchanted', 'manual', 'Enchanted Forest Developer', 'Enchanted Wilds', { status: 'Deferred per brief', historical: true }),
  assignment('mountain', 'manual', 'Mountain Developer', 'Shattered Peaks', { status: 'Deferred per brief', historical: true }),
  assignment('desert', 'manual', 'Desert Developer', 'Forgotten Sands', { status: 'Deferred per brief', historical: true }),
  assignment('snow', 'manual', 'Snow Developer', 'Frostbound Expanse', { status: 'Deferred per brief', historical: true }),
  assignment('skills', 'manual', 'Skill Developer', 'Path of Mastery', {
    authority: 'Creator assignment #512', historical: true, branch: 'dev/path-of-mastery-pm0-pm2-20261127', pr: 515,
    source: git(game, '/issues/512'), ownershipSource: skillOwnership,
    scopePaths: /^(?:src\/path-of-mastery\/|docs\/path-of-mastery\/|tests\/path-of-mastery[^/]*\.test\.mjs$)/,
    checkpointSource: { directory: 'docs/path-of-mastery', pattern: /^SESSION_(\d+)\.md$/ },
    reportSources: [ownerReport(game, 515)],
  }),
  assignment('combat', 'manual', 'Combat Developer', 'Age of Valor', {
    authority: 'Creator assignment #513', historical: true, branch: 'dev/age-of-valor-av0-av1-20261127', pr: 514,
    source: git(game, '/issues/513'), ownershipSource: combatOwnership,
    scopePaths: /^(?:src\/age-of-valor\/|docs\/age-of-valor\/|tests\/age-of-valor[^/]*\.test\.mjs$)/,
    checkpointSource: { directory: 'docs/age-of-valor', pattern: /^AV\d+(?:_AV\d+)?_SESSION_(\d+)\.md$/ },
    reportSources: [ownerReport(game, 514)],
  }),
  assignment('builder', 'manual', 'MASTER BUILDER DEV', 'Standalone building blueprints', {
    assignmentId: 'builder-manual-v1', authority: 'Creator issue #507 and verified isolated branch', branch: 'dev/master-building-catalog-20261128', source: git(game, '/issues/507'), reportSources: [ownerReport(game, 507)],
  }),
  assignment('dungeon', 'manual', 'DUNGEON DEV', 'The Forgotten Depths', {
    authority: 'Verified public PR #520 and creator assignment #519', branch: 'dev/forgotten-depths-fd0-fd1-20261128', pr: 520, source: git(game, '/pull/520'),
    status: 'Execution unverified',
    checkpointSource: { directory: 'docs/forgotten-depths', pattern: /^SESSION_(\d+)\.md$/ },
    reportSources: [ownerReport(game, 520), ownerReport(game, 519)],
  }),
  assignment('gameplay', 'manual', 'GAMEPLAY DEV', 'Age of Integration', {
    authority: 'Verified public PR #543 and creator assignment #538', branch: 'dev/age-of-integration-20261128', pr: 543, source: git(game, '/pull/543'),
    status: 'Execution unverified',
    checkpointSource: { directory: 'docs/age-of-integration', pattern: /^SESSION_(\d+)\.md$/ },
    reportSources: [ownerReport(game, 543), ownerReport(game, 538)],
  }),
  assignment('survival', 'manual', 'SURVIVAL DEV', 'Age of Endurance', {
    authority: 'Verified public PR #545 and creator assignment #539', branch: 'dev/age-of-endurance-20261128', pr: 545, source: git(game, '/pull/545'),
    status: 'Execution unverified',
    checkpointSource: { directory: 'docs/age-of-endurance', pattern: /^SESSION_(\d+)\.md$/ },
    reportSources: [ownerReport(game, 545), ownerReport(game, 539)],
  }),
  assignment('gathering', 'manual', 'GATHERING DEV', 'Age of Harvest', {
    authority: 'Verified public PR #547 and creator assignment #540', branch: 'dev/age-of-harvest-20261128', pr: 547, source: git(game, '/pull/547'),
    status: 'Execution unverified',
    checkpointSource: { directory: 'docs/age-of-harvest', pattern: /^SESSION_(\d+)\.md$/ },
    reportSources: [ownerReport(game, 547), ownerReport(game, 540)],
  }),
  assignment('magic', 'manual', 'MAGIC DEV', 'Age of Arcana', {
    authority: 'Verified public PR #546 and creator assignment #541', branch: 'dev/age-of-arcana-20261128', pr: 546, source: git(game, '/pull/546'),
    status: 'Execution unverified',
    checkpointSource: { directory: 'docs/age-of-arcana', pattern: /^SESSION_(\d+)\.md$/ },
    reportSources: [ownerReport(game, 546), ownerReport(game, 541)],
  }),
  assignment('wildlife', 'manual', 'WILDLIFE DEV', 'Age of the Hunt', {
    authority: 'Verified public PR #544 and creator assignment #542', branch: 'dev/age-of-the-hunt-20261128', pr: 544, source: git(game, '/pull/544'),
    status: 'Execution unverified',
    checkpointSource: { directory: 'docs/age-of-the-hunt', pattern: /^SESSION_(\d+)\.md$/ },
    reportSources: [ownerReport(game, 544), ownerReport(game, 542)],
  }),
  assignment('resonance', 'manual', 'RESONANCE DEV', 'Resonance', {
    authority: 'Verified public PR #533', branch: 'dev/resonance-unified-completion-20261128', pr: 533, source: git(game, '/pull/533'),
    creatorPaused: true, status: 'Creator pause — integration hold',
    reportSources: [ownerReport(game, 533), ownerReport(game, 532)],
  }),
  assignment('ascension', 'manual', 'COMBAT/SKILL DEV', 'Age of Ascension', {
    authority: 'Verified public PR #537 and creator assignment #536', branch: 'dev/age-of-ascension-20261128', pr: 537, source: git(game, '/pull/537'),
    creatorPaused: true, status: 'Creator pause — integration hold',
    checkpointSource: { directory: 'docs/age-of-ascension', pattern: /^SESSION_(\d+)\.md$/ },
    reportSources: [ownerReport(game, 537), ownerReport(game, 536)],
  }),
  assignment('resources-materials', 'automatic', 'Resources & Materials', 'Resources & Materials', { authority: 'Personal scheduler configuration observed 2026-11-28; disabled one-time entry', minute: 3, timezone: 'America/Chicago', scheduleEnabled: false, scheduleKind: 'one-time', lastSchedulerInvocation: '2026-11-28T21:02:18.103Z', branch: 'dev/personal/artifice-rm-20261128', source: git(game, '/issues/522'), reportSources: [ownerReport(game, 522)], status: 'Scheduler disabled when observed' }),
  assignment('weapons-armor', 'automatic', 'Weapons & Armor', 'Weapons & Armor', { authority: 'Personal scheduler configuration observed 2026-11-28; disabled one-time entry', minute: 15, timezone: 'America/Chicago', scheduleEnabled: false, scheduleKind: 'one-time', lastSchedulerInvocation: '2026-11-28T21:13:33.546Z', branch: 'dev/personal/artifice-wa-20261128', source: git(game, '/issues/523'), reportSources: [ownerReport(game, 523)], status: 'Scheduler disabled when observed' }),
  assignment('crafting-production', 'automatic', 'Crafting & Production', 'Crafting & Production', { authority: 'Personal scheduler configuration observed 2026-11-28; disabled one-time entry', minute: 27, timezone: 'America/Chicago', scheduleEnabled: false, scheduleKind: 'one-time', lastSchedulerInvocation: '2026-11-28T21:27:42.185Z', branch: 'dev/personal/artifice-cp-20261128', source: git(game, '/issues/524'), reportSources: [ownerReport(game, 524)], status: 'Scheduler disabled when observed' }),
  assignment('loot-rewards', 'automatic', 'Loot & Rewards', 'Loot & Rewards', { authority: 'Personal scheduler configuration observed 2026-11-28; disabled one-time entry', minute: 39, timezone: 'America/Chicago', scheduleEnabled: false, scheduleKind: 'one-time', lastSchedulerInvocation: '2026-11-28T21:37:00.607Z', branch: 'dev/personal/artifice-lr-20261128', source: git(game, '/issues/525'), reportSources: [ownerReport(game, 525)], status: 'Scheduler disabled when observed' }),
  assignment('tools-consumables', 'automatic', 'Tools & Consumables', 'Tools & Consumables', { authority: 'Personal scheduler configuration observed 2026-11-28; disabled one-time entry', minute: 51, timezone: 'America/Chicago', scheduleEnabled: false, scheduleKind: 'one-time', lastSchedulerInvocation: '2026-11-28T21:47:31.593Z', branch: 'dev/personal/artifice-tc-20261128', source: git(game, '/issues/526'), reportSources: [ownerReport(game, 526)], status: 'Scheduler disabled when observed' }),
  ...connectedFluidSchedules.map(([id, name, project, minute, scheduleEnabled]) => {
    const [completedAt, needsCreatorAction, commit] = connectedFluidResults[id] ?? [];
    const branch = liquidBranches[id];
    const exclusiveScopes = id === 'water-engine' ? ['liquids-shared-simulation', 'water-physics'] :
      id === 'water-world' ? ['liquids-shared-presentation', branch] : [branch];
    return assignment(id, 'automatic', name, project, {
      authority: 'Historical creator ownership record #511; superseded by #550', source: git(game, '/issues/511'), branch: `business/liquids/${branch}`,
      historical:true, workspace:'business', transferredTo:'liquid-v1', status:'Transferred to manual LIQUID DEV; read-only history',
      transferSource:git(game,'/issues/511#issuecomment-7250696588'),reportCutoff:'2026-11-29T04:30:48Z',
      checkpointSource: { path: `docs/liquids/checkpoints/${branch}.md` },
      reportSources: [ownerReport(game, 511)],
      minute, timezone: 'America/Chicago', scheduleEnabled, scheduleObservedAt: connectedScheduleObservedAt,
      scheduleStartsAt: `2026-11-27T20:${String(minute).padStart(2, '0')}:00Z`,
      lastSchedulerResult: completedAt ? { completedAt, needsCreatorAction, observedAt: connectedRunObservedAt,
        publicOutput: commit ? git(game, `/commit/${commit}`) : null } : null,
    });
  }),
  ...businessSlots.filter(slot=>slot.polish).map(slot=>assignment('historical-polish-'+slot.polish,'automatic',slot.lastRole,'Historical POLISH package',{
    historical:true,workspace:'business',transferredTo:'polish-v1',status:'Transferred to manual POLISH DEV; read-only history',
    authority:'Creator #535 transfer to #548',source:git(game,'/issues/535'),
    transferSource:git(game,'/issues/535#issuecomment-7250427319'),branch:`dev/business/polish-${slot.polish}-20261128`,
  })),
  ...businessSlots.map(slot=>assignment(slot.id,'automatic','Business :'+String(slot.minute).padStart(2,'0'),'Unassigned automation slot',{
    authority:'Business workspace verified roster; no game package assigned',source:businessRosterSource,workspace:'business',
    status:'Paused; no current development assignment',minute:slot.minute,timezone:'America/Chicago',scheduleEnabled:false,
    scheduleObservedAt:businessObservedAt,scheduleKind:'recurring',lastRole:slot.lastRole,automationSlot:true,
  })),
  assignment('liquid','manual','LIQUID DEV','Age of Liquids',{
    authority:'Creator transfer #550; successor PR551',source:git(game,'/issues/550'),branch:'dev/liquid-unified-completion',pr:551,workspace:'personal',
    reportSources:[ownerReport(game,551),ownerReport(game,550)],status:'Execution unverified',
  }),
  assignment('polish','manual','POLISH DEV','The Living World',{
    authority:'Creator transfer #548; successor PR549',source:git(game,'/issues/548'),branch:'dev/polish-unified-completion',pr:549,workspace:'personal',
    reportSources:[ownerReport(game,549),ownerReport(game,548)],status:'Execution unverified',
  }),
  assignment('floating', 'codex', 'Floating Islands', 'High-altitude terrain', {
    authority: 'Creator named roadmap; verified corrective Codex branch, execution unverified', branch: 'dev/codex/veilreach-corrective', source: git(game, '/tree/dev/codex/veilreach-corrective'),
  }),
  assignment('world-ascension', 'codex', 'World Ascension Developer', 'World Ascension', {
    authority: 'Creator-approved regional handoff #510', branch: 'dev/business/world-ascension-20261127',
    source: git(game, '/issues/510'), ownershipSource: ascensionOwnership, ownershipRequired: true,
    checkpointSource: { path: 'docs/world-ascension/WA0_CHECKPOINT.md' },
    reportSources: [ownerReport(game, 510)],
  }),
  assignment('hq', 'codex', 'Development HQ', 'Mythwrought development management', {
    repository: hq, historical: true, authority: 'Historical Codex HQ assignment', branch: 'main',
    source: git(hq, '/pull/1'),
    reportSources: [ownerReport(hq, 1)],
  }),
];

export const dependencies = [
  ['enchanted', 'cave', 'mountain', 'desert', 'snow'].map(id => ({
    id: `beasts-awaits-${id}`, assignment: 'beasts-v1', prerequisite: `${id}-v1`, state: 'required',
    scope: 'Merge and deployment', source: git(game, '/pull/502'),
  })),
].flat();
