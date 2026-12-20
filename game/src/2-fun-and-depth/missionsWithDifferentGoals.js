// Missions with different goals: a sortie is two to four stages, each a different kind of flying
// (thread gates, drop crates, sample the plume, land on a short strip). This file runs the stages in
// order with the goal registry passed in, and gathers their targets and checklists for the HUD.
// Imports nothing of ours: the goal lookup arrives as an argument.

const GROUND_KINDS = ['precision-landing', 'medevac-pickup', 'dead-stick'];

/** Start a sortie's mission at a stage (0 by default); goalsByKind is a function, a map or the GOALS list. */
export function startMissionWithDifferentGoals(sortie, goalsByKind, run, fromStage = 0) {
  const lookup = lookupFrom(goalsByKind);
  const stages = sortie.stages.map((def) => {
    const goal = lookup(def.goal);
    if (!goal) throw new Error(`No goal registered for stage kind "${def.goal}"`);
    return { def, goal, state: null, status: 'todo' };
  });
  const mission = { sortieId: sortie.id, stages, stageIndex: 0, done: false, failed: null, startedAtSec: run.timeSec ?? 0 };
  run.mission = mission;
  if (stages.length === 0) mission.done = true;
  else skipToStage(mission, Math.max(0, Math.min(fromStage, stages.length - 1)), run);
  return mission;
}

/** Step the active stage; move to the next when it is done, record the reason when it fails. */
export function stepMission(mission, run, dt) {
  if (mission.done || mission.failed) return;
  const stage = mission.stages[mission.stageIndex];
  if (!stage) return;
  stage.goal.step(stage.state, stage.def, run, dt);
  if (stage.state.failed) {
    mission.failed = stage.state.failed;
    return;
  }
  if (!stage.state.done) return;
  stage.status = 'done';
  stage.doneAtSec = run.timeSec ?? 0;
  const next = mission.stageIndex + 1;
  if (next >= mission.stages.length) {
    mission.done = true;
    return;
  }
  beginStage(mission, next, run);
}

/** The targets of the active stage: the first one with status 'next' is where to fly. */
export function missionTargets(mission, run) {
  if (mission.done) return [];
  const stage = mission.stages[mission.stageIndex];
  if (!stage || !stage.state) return [];
  return stage.goal.targets(stage.state, stage.def, run).map((target) => ({ ...target, stageIndex: mission.stageIndex }));
}

/** The first target still to fly to, or null. */
export function missionNextTarget(mission, run) {
  return missionTargets(mission, run).find((target) => target.status === 'next') ?? null;
}

/** Every stage for the checklist panel: { title, goalName, status, lines, progress }. */
export function missionChecklist(mission, run) {
  return mission.stages.map((stage) => ({
    title: stage.def.title,
    goalName: stage.goal.name,
    status: stage.status,
    lines: stage.state ? stage.goal.checklist(stage.state, stage.def, run) : [],
    progress: stage.state ? stage.goal.progress(stage.state, stage.def) : stage.status === 'done' ? 'Skipped' : stage.goal.summary,
  }));
}

/** One short line for the HUD: the active stage's progress text. */
export function missionProgress(mission) {
  if (mission.failed) return mission.failed;
  if (mission.done) return 'Sortie complete';
  const stage = mission.stages[mission.stageIndex];
  return stage && stage.state ? stage.goal.progress(stage.state, stage.def) : '';
}

/** The active stage object ({ def, goal, state, status }), or null when the mission is over. */
export function currentStage(mission) {
  if (mission.done) return null;
  return mission.stages[mission.stageIndex] ?? null;
}

/** The id of the strip the sortie now ends on: the last stage that puts the aircraft on the ground. */
export function missionLandingField(mission) {
  for (let i = mission.stages.length - 1; i >= 0; i--) {
    const stage = mission.stages[i];
    if (!GROUND_KINDS.includes(stage.def.goal)) continue;
    return (stage.state && stage.state.airfieldId) || stage.def.airfield || null;
  }
  return null;
}

/** Mark every stage before index done and begin the stage at index (resume and photo scenes). */
export function skipToStage(mission, index, run) {
  if (index < 0 || index >= mission.stages.length) throw new Error(`No stage ${index} in this mission`);
  mission.done = false;
  mission.failed = null;
  mission.stages.forEach((stage, i) => {
    if (i < index) stage.status = 'done';
    else if (i > index) {
      stage.status = 'todo';
      stage.state = null;
    }
  });
  beginStage(mission, index, run);
  return mission;
}

function beginStage(mission, index, run) {
  const stage = mission.stages[index];
  mission.stageIndex = index;
  stage.status = 'active';
  stage.state = stage.goal.begin(stage.def, run);
  stage.startedAtSec = run.timeSec ?? 0;
  run.tools.push('stage-start', { index, of: mission.stages.length, title: stage.def.title, goal: stage.def.goal });
}

function lookupFrom(goalsByKind) {
  if (typeof goalsByKind === 'function') return goalsByKind;
  if (Array.isArray(goalsByKind)) return (kind) => goalsByKind.find((goal) => goal.id === kind) ?? null;
  if (goalsByKind instanceof Map) return (kind) => goalsByKind.get(kind) ?? null;
  return (kind) => (goalsByKind && goalsByKind[kind]) ?? null;
}
