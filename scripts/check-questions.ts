// Prints question-bank stats and fails on malformed or duplicate questions.
//   npm run questions:check
import { CATEGORIES } from '../shared/constants/index.ts';
import { loadQuestionBank } from '../server/src/game/questions/index.ts';

const bank = loadQuestionBank();
console.log(`Total questions: ${bank.length}`);
for (const c of CATEGORIES) {
  const qs = bank.filter((q) => q.category === c.id);
  const d = [1, 2, 3].map((n) => qs.filter((q) => q.difficulty === n).length);
  console.log(`${c.emoji} ${c.name.padEnd(24)} ${String(qs.length).padStart(3)}  (easy ${d[0]}, medium ${d[1]}, hard ${d[2]})`);
}
console.log(`Trivia with answer key: ${bank.filter((q) => q.kind === 'trivia').length}`);
if (bank.length < 500) {
  console.error('Expected at least 500 questions');
  process.exit(1);
}
