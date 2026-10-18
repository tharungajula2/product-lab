import type { District } from './types';

export const districts: District[] = [
  { id: 'power', order: 1, name: 'Power Station', landmark: 'Reactor tower with glowing core', purpose: 'Models: tokens, context windows, size, cost and speed', colour: '#2B2A5E' },
  { id: 'library', order: 2, name: 'The Library', landmark: 'Stacks, reading lamps and an index tower', purpose: 'Context: project files, documents, retrieval and embeddings', colour: '#2A3563' },
  { id: 'drafting', order: 3, name: 'Drafting Room', landmark: 'Blueprint tables under a skylight', purpose: 'Plan first: specs, plan mode, work in sessions', colour: '#33305F' },
  { id: 'workshop', order: 4, name: 'The Workshop', landmark: 'Assembly hall with robot arms', purpose: 'The agent loop and the harness around it', colour: '#3A2B63' },
  { id: 'ports', order: 5, name: 'The Ports', landmark: 'Patch panel of glowing sockets', purpose: 'Tools and connectors: APIs, MCP, browsers, computer use', colour: '#243B6B' },
  { id: 'guild', order: 6, name: 'Skills Guild', landmark: 'Guildhall with recipe-card racks', purpose: 'Skills, slash commands, subagents and parallel work', colour: '#40295F' },
  { id: 'archive', order: 7, name: 'Memory Archive', landmark: 'Vaulted archive with drawers', purpose: 'Memory: what persists between sessions and what does not', colour: '#2B3366' },
  { id: 'qclab', order: 8, name: 'QC Lab', landmark: 'Glass lab with a pass/reject gate', purpose: 'Verification: tests, evals, hallucinations', colour: '#2C2C62' },
  { id: 'gatehouse', order: 9, name: 'The Gatehouse', landmark: 'Fortified gate with a checkpoint', purpose: 'Safety: permissions, secrets, prompt injection, data red lines', colour: '#3B2A5C' },
  { id: 'dock', order: 10, name: 'Shipping Dock', landmark: 'Quay with cranes and a ship', purpose: 'Git, GitHub, CI, deploys and rollbacks', colour: '#223A66' },
  { id: 'tower', order: 11, name: 'Control Tower', landmark: 'Radar tower over the harbour', purpose: 'Operating it: observability, cost, which model to use', colour: '#2D2D69' },
  { id: 'studio', order: 12, name: 'Your Studio', landmark: 'Lit loft above the foundry', purpose: 'The builder’s playbook: Pick, Plan, Feed, Fence, Check, Keep', colour: '#3D2F68' },
];
