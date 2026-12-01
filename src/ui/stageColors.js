// One color per recon stage, used on dashboard tiles and stage pages so a stage is recognizable at a glance.
export const STAGE_COLOR = {
  intake: '#7C8798',
  mechanical: '#2F6FDE',
  body: '#E0752D',
  pdr: '#8B5CF6',
  detail: '#2CC4B2',
  photos: '#D4A72C',
  frontline: '#1B7F3B',
};
export const stageColor = (key) => STAGE_COLOR[key] ?? '#7C8798';
