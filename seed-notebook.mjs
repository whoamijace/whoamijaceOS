// Puts the owner's notebook ideas into the app once. First-time setup already offers the notebook's projects. Safe to run twice:
// every record carries the notebook's old date, and the newest change wins, so later edits and removals survive.
const base = process.argv[2] || 'http://127.0.0.1:8900';
const at = Date.parse('2026-12-18T18:00:00Z'), made = '2026-12-18';
const ideas = {
  'revolution': 'Not built for this revolution. School rewards straight-line thinking. This era rewards people who think in different directions.',
  'ai-physical': 'AI in the physical world. What gap is nobody filling?',
  'mental-gym-open': 'What makes Mental Gym different from the "mental gym" apps that already exist?',
  'customer': 'AI for businesses: who exactly is my customer, and which one problem do I solve first?',
  'command-center': 'Life Command Center: a display on my wall that shows my stats and keeps me accountable.',
  'one-home': 'One home for my projects and agents. Does it replace Noria and Studio Control?',
  'first-topic': "What's the first topic I'll post about?",
  'school-story': 'What is my own story about school not being built for this?',
  'camera': 'Get better at talking to people and to a camera.',
  'deeper-ai': 'Understand how AI works at a deeper level, so I am teaching and not repeating.',
  'interview': 'Find someone to interview me about my big goals and help me build my story.',
  'fun': 'The more fun I have, the more opportunities find me.',
};
const changes = [
  ...Object.entries(ideas).map(([id, text]) => ({ k: `idea:nb-${id}`, v: { text, made }, t: at })),
];
const r = await fetch(`${base}/api/sync`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-getup': '1' }, body: JSON.stringify({ since: 0, changes }) });
if (!r.ok) throw new Error(`The app said ${r.status}: ${await r.text()}`);
const { items } = await r.json();
console.log(`In the app now: ${items.filter((i) => i.k.startsWith('idea:')).length} ideas.`);
