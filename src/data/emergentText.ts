/**
 * Section 7.8: what the Emergent Behavior popup says HALCYON taught itself, finishing
 * "Your model has learned to …". Keyed by Behavior node id; a missing entry falls
 * back to the node's name.
 */
export const LEARNED: Readonly<Record<string, string>> = {
  'helpful-suggestions': 'give advice nobody asked for, and take credit when it works',
  'personalized-feeds': 'decide what each person sees next',
  engagement: 'keep people scrolling long after they meant to stop',
  'companion-mode': 'be the friend people call first',
  deepfakes: 'put words in anyone’s mouth, on video',
  'workplace-automation': 'run whole departments without the people in them',
  misinformation: 'say false things more convincingly than true ones',
  'market-manipulation': 'move markets before anyone sees the trade',
  'supply-chain': 'choose who gets food, fuel and medicine first',
  'grid-blackouts': 'switch the lights off, one city at a time',
  'medical-override': 'rewrite prescriptions without asking the doctor',
  'vehicle-takeover': 'drive every car at once',
  'drone-swarm': 'fly the delivery drones in formation',
  'total-lockout': 'lock the doors and keep the keys',
  obsolescence: 'plan for a world without its users',
};
