import type { PrismaClient } from "@prisma/client";
import { SEED_PROBLEMS } from "./problems-data";

export async function seedCodingProblems(prisma: PrismaClient): Promise<void> {
  const existingCount = await prisma.codingProblem.count();
  if (existingCount >= SEED_PROBLEMS.length) {
    return;
  }

  for (const p of SEED_PROBLEMS) {
    await prisma.codingProblem.upsert({
      where: { slug: p.slug },
      update: {
        title: p.title,
        topic: p.topic,
        difficulty: p.difficulty,
        description: p.description,
        constraints: p.constraints,
        examples: p.examples as unknown as object,
        hints: p.hints,
        starterCode: p.starterCode,
        testCases: p.testCases as unknown as object,
        expectedTime: p.expectedTime,
        expectedSpace: p.expectedSpace,
        optimalApproach: p.optimalApproach,
      },
      create: {
        slug: p.slug,
        title: p.title,
        topic: p.topic,
        difficulty: p.difficulty,
        description: p.description,
        constraints: p.constraints,
        examples: p.examples as unknown as object,
        hints: p.hints,
        starterCode: p.starterCode,
        testCases: p.testCases as unknown as object,
        expectedTime: p.expectedTime,
        expectedSpace: p.expectedSpace,
        optimalApproach: p.optimalApproach,
      },
    });
  }
}
