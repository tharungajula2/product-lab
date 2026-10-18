import type { CityMeta, DistrictMeta, Kpis, NoteLink, TourStop } from '../engine/types';
import { districts } from './content/districts';
import type { DistrictId } from './content/types';
import { DISTRICT_POS as DP } from './layout';
import { RULES } from './sim/rules';
import { percent, plural, rupees, tokens } from './sim/format';

// AI City as the client sees it: districts, note links, tour. No lesson markdown here
// (the route renders lessons on the server), so this module is safe to import in the browser.

const NOTE = 'agentic-ai-ba-cheatsheet';
const link = (headingId: string, label: string): NoteLink => ({ slug: NOTE, headingId, label });

const L = {
  what: link('1--what-agentic-ai-actually-means', 'What agentic AI actually means'),
  newJoiner: link('2--the-mental-model-a-brilliant-new-joiner', 'The mental model: a brilliant new joiner'),
  loop: link('3--the-loop-pick-plan-feed-fence-check-keep', 'The loop: Pick, Plan, Feed, Fence, Check, Keep'),
  pick: link('4--pick-the-four-levels-of-ai-involvement', 'Pick: the four levels of AI involvement'),
  feed: link('5--feed-giving-the-right-context', 'Feed: giving the right context'),
  plan: link('6--plan-make-it-think-before-it-works', 'Plan: make it think before it works'),
  keep: link('7--keep-rules-saved-prompts-and-memory', 'Keep: rules, saved prompts and memory'),
  skills: link('8--skills-skillmd-the-recipe-card-for-a-workflow', 'Skills: SKILL.md, the recipe card'),
  agents: link('9--agents-connectors-and-mcp-for-a-ba', 'Agents, connectors and MCP'),
  check: link('10--check-how-ai-goes-wrong-and-how-to-catch-it', 'Check: how AI goes wrong, and how to catch it'),
  redLines: link('23--the-red-lines-what-data-can-go-where', 'The red lines: what data can go where'),
  governance: link('24--the-governance-words-youll-hear', 'The governance words you’ll hear'),
  traps: link('25--the-traps', 'The traps'),
  notUse: link('26--when-not-to-use-ai', 'When not to use AI'),
  first30: link('28--your-first-30-days-in-any-company', 'Your first 30 days in any company'),
  stays: link('29--what-stays-true-as-the-tools-change', 'What stays true as the tools change'),
};

/** Each district's matching sections of the agentic-AI cheatsheet (ids checked by a test against the rendered note). */
export const NOTE_LINKS: Record<DistrictId, NoteLink[]> = {
  power: [L.what, L.newJoiner],
  library: [L.feed],
  drafting: [L.plan],
  workshop: [L.loop, L.what],
  ports: [L.agents],
  guild: [L.skills],
  archive: [L.keep],
  qclab: [L.check],
  gatehouse: [L.redLines, L.traps],
  dock: [L.stays, L.pick],
  tower: [L.governance, L.notUse],
  studio: [L.loop, L.first30],
};

export const AI_DISTRICTS: DistrictMeta[] = districts.map(({ id, order, name, landmark, purpose }) => ({
  id,
  order,
  name,
  landmark,
  purpose,
  noteLinks: NOTE_LINKS[id],
}));

export const DISTRICT_COLOUR: Record<string, string> = Object.fromEntries(districts.map((d) => [d.id, d.colour]));

// Each tour stop is the story line plus what the district's instrument shows right now.
const STOP_CAPTIONS: Record<DistrictId, string> = {
  power: 'Every idea starts here. The Power Station is the model: it reads tokens, predicts the next ones, and everything it can use has to fit in its context window.',
  library: 'The model only knows what it can see. The Library is how the right few pages get in front of it: project files, documents and retrieval.',
  drafting: 'A task is born at the Drafting Room. A clear spec and a plan you can read here save a rebuild later; a vague one comes back rejected.',
  workshop: 'In the Workshop robots run the agent loop: think, act with a tool, look at the result, repeat. Each robot has its own context window, shown above its head.',
  ports: 'Agents act through sockets. The Ports are the tools and connectors: files, APIs, MCP servers, browsers. Watch the robots make trips here for tools.',
  guild: 'Write a workflow down once and stop explaining it. The Skills Guild keeps the recipe cards, the saved commands and the helper agents.',
  archive: 'A session forgets everything when it ends. The Memory Archive holds what must last: rules, progress notes and decisions, written to files.',
  qclab: 'Nothing ships on the model’s word. The QC Lab runs the checks and decides: pass, or reject back to the Workshop for rework.',
  gatehouse: 'Least power, secrets kept out, outside text treated as hostile, and data red lines in a bank. The Gatehouse decides what may pass.',
  dock: 'Passed work ships from the Dock by boat: Git, review, CI, deploy, and a rollback when it goes wrong.',
  tower: 'You cannot run what you cannot see. The Control Tower tracks quality, cost, speed and context, and picks the right model for the job.',
  studio: 'And above it all, Your Studio: the six-step loop that works on any tool: Pick, Plan, Feed, Fence, Check, Keep.',
};

/** What each district shows right now, in words, from the living foundry's numbers. Empty before it has run. */
export function liveLine(id: string, k: Kpis): string {
  if (k.open === undefined) return '';
  const n = (key: string) => k[key] ?? 0;
  switch (id as DistrictId) {
    case 'power':
      return `${tokens(n('tokens'))} tokens burned so far, about ${rupees(n('cost'))} at an illustrative ₹${RULES.rupeesPerMillionTokens} per million. Each agent’s window holds ${tokens(RULES.window)}.`;
    case 'library':
      return `${plural(n('working'), 'agent')} reading the project file right now; the window of the fullest one is ${percent(n('context'))} used.`;
    case 'drafting':
      return n('vagueHours')
        ? `Vague specs for ${plural(n('vagueHours'), 'more hour')}: ${plural(n('drafting'), 'task')} drafting, and rework is climbing (${plural(n('rework'), 'task')} sent back).`
        : `${plural(n('drafting'), 'task')} being specified, ${plural(n('ready'), 'task')} waiting for a free agent. Clear specs pass first time.`;
    case 'workshop':
      return `${n('working')} of ${n('agents')} agents are building; ${plural(n('rework'), 'task')} in the Workshop or queue ${n('rework') === 1 ? 'is' : 'are'} rework from a reject.`;
    case 'ports':
      return `${plural(n('working'), 'robot')} out on tool trips. Every trip is a tool call: read a file, run a command, call an API.`;
    case 'guild':
      return `${n('agents')} agents share the same skills. Parallel work helps most when the pieces do not touch: now ${plural(n('open'), 'task')} are open.`;
    case 'archive':
      return n('overflow')
        ? `${plural(n('overflow'), 'agent')} past a full window: quality is down until each finishes and writes its notes here.`
        : `${plural(n('handoffs'), 'handoff')} so far: an agent near a full window writes notes here, then restarts clean.`;
    case 'qclab':
      return `${plural(n('checking'), 'task')} under test, ${plural(n('review'), 'task')} waiting. Pass rate over the last ${RULES.recent} checks: ${percent(n('passRate'))}${n('flakyHours') ? ' (a flaky test is rejecting good work)' : ''}.`;
    case 'gatehouse':
      return 'No customer data crosses this gate: the foundry runs on synthetic tasks only, and every agent works read-and-ask by default.';
    case 'dock':
      return `${plural(n('shipped'), 'task')} shipped so far, each as a boat. ${plural(n('rejects'), 'reject')} were caught on the way, not after launch.`;
    case 'tower':
      return `Cost ${rupees(n('cost'))} for ${tokens(n('tokens'))} tokens · pass rate ${percent(n('passRate'))} · fullest context ${percent(n('context'))}.`;
    case 'studio':
      return `Today’s foundry: ${plural(n('shipped'), 'task')} shipped at a ${percent(n('passRate'))} pass rate for ${rupees(n('cost'))}. Which of the six steps would lift those numbers?`;
  }
  return '';
}

const withLive = (id: DistrictId) => (k: Kpis) => {
  const live = liveLine(id, k);
  return live ? `${STOP_CAPTIONS[id]} Right now: ${live}` : STOP_CAPTIONS[id];
};

const CENTRE = { x: -4, z: -4 };

export const AI_TOUR: TourStop[] = [
  {
    camera: { x: CENTRE.x, z: CENTRE.z, zoom: 1, el: 0.62 },
    title: 'A foundry that ships',
    caption: (k) =>
      `Twelve districts, one line. Follow a task from a spec in the Drafting Room to a boat leaving the Dock, built the AI-native way.${
        k.open !== undefined ? ` Each crate is a task: cyan has a clear spec, pink a vague one, amber has been rejected once.` : ''
      }`,
  },
  ...districts.map((d) => ({ districtId: d.id, title: d.name, caption: withLive(d.id) })),
  {
    camera: { x: CENTRE.x, z: CENTRE.z, zoom: 0.95, az: Math.PI / 2, el: 0.7 },
    title: 'The whole loop',
    caption: (k) =>
      `Model, context, plan, agent, tools, skills, memory, checks, safety, shipping, operation. One loop under all of it.${
        k.open !== undefined ? ` So far ${plural(k.shipped ?? 0, 'task')} shipped at ${percent(k.passRate ?? 0)} pass rate for ${rupees(k.cost ?? 0)}.` : ''
      } Open any district to read its lesson.`,
  },
];

export const AI_META: CityMeta = {
  id: 'ai',
  name: 'AI City',
  tagline: 'Watch an idea become a shipped product, built AI-native, in a harbour-foundry by the sea.',
  story: 'Follow one task from a spec to a boat leaving the Dock. Each district holds one idea of building with AI: the model, context, planning, the agent loop, tools, skills, memory, checks, safety, shipping and operation. It ends in the six-step loop that works on any tool.',
  accent: { css: 'var(--city-ai)', hex: '#8B7CFF' },
  districts: AI_DISTRICTS,
  tour: AI_TOUR,
  hour: 10.5,
  order: 'in the order an idea gets built',
  light: { sunBoost: 1.05, sky: '#DCEAF4' },
  kpis: [
    { key: 'shipped', label: 'Tasks shipped', format: (v) => String(Math.round(v)), upIsGood: true },
    { key: 'passRate', label: 'Pass rate', format: (v) => percent(v), upIsGood: true },
    { key: 'tokens', label: 'Tokens used', format: tokens, upIsGood: false },
    { key: 'cost', label: 'Cost', format: rupees, upIsGood: false },
    { key: 'context', label: 'Context fill', format: (v) => percent(v), upIsGood: false },
  ],
  live: liveLine,
  cinema: [
    { x: DP.workshop.x, z: DP.workshop.z, zoom: 2.2, az: -0.5, el: 0.45 },
    { x: DP.dock.x, z: DP.dock.z, zoom: 2.2, az: 0.9, el: 0.42 },
    { x: DP.qclab.x, z: DP.qclab.z, zoom: 2.4, az: 0.3, el: 0.5 },
    { x: DP.power.x, z: DP.power.z, zoom: 2, az: -1.1, el: 0.5 },
    { x: CENTRE.x, z: CENTRE.z, zoom: 1.05, az: 0.3, el: 0.55 },
  ],
};
