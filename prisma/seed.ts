/**
 * Seeds / refreshes the Question table from the bundled question bank.
 * Safe to run repeatedly: existing questions are updated, new ones inserted.
 *   npm run db:seed
 */
import { PrismaClient } from '@prisma/client';
import { loadQuestionBank } from '../server/src/game/questions/index.ts';

const prisma = new PrismaClient();

async function main() {
  const questions = loadQuestionBank();
  let created = 0;
  for (const q of questions) {
    const data = {
      category: q.category,
      difficulty: q.difficulty,
      kind: q.kind,
      questionText: q.text,
      choices: q.choices,
      explanationPrompt: q.explanationPrompt ?? null,
      tags: q.tags,
      specialRounds: q.specialRounds,
      answerIndex: q.answerIndex ?? null,
      active: true,
    };
    const res = await prisma.question.upsert({ where: { id: q.id }, create: { id: q.id, ...data }, update: data });
    if (res.createdAt.getTime() === res.updatedAt.getTime()) created++;
  }
  const ids = questions.map((q) => q.id);
  const retired = await prisma.question.updateMany({ where: { id: { notIn: ids } }, data: { active: false } });
  console.log(`Seeded ${questions.length} questions (${created} new, ${retired.count} retired).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
