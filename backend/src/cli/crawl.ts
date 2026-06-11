import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { CrawlService } from '../crawl/crawl.service';
import { UniversityCode } from '../crawl/types/crawl.types';

async function main() {
  const universityCode = getArgValue('--university') ?? 'DGIST';
  const respectRobots = hasArg('--respect-robots');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const crawlService = app.get(CrawlService);
    const result = await crawlService.crawlUniversity(
      universityCode as UniversityCode,
      {
        delayMs: 1_000,
        respectRobotsTxt: respectRobots,
      },
    );

    const previewLabs = result.sourceResults.flatMap((sourceResult) =>
      sourceResult.labs.slice(0, 5).map((lab) => ({
        labNameKo: lab.labNameKo,
        labNameEn: lab.labNameEn,
        professorName: lab.professorName,
        researchTopics: lab.researchTopics,
        labUrl: lab.labUrl,
      })),
    );

    console.log(
      JSON.stringify(
        {
          crawlRunId: result.crawlRunId,
          universityCode: result.universityCode,
          respectRobotsTxt: respectRobots,
          startedAt: result.startedAt,
          completedAt: result.completedAt,
          totalSources: result.totalSources,
          totalFetchedPages: result.totalFetchedPages,
          totalExtractedLabs: result.totalExtractedLabs,
          totalManualReviewItems: result.totalManualReviewItems,
          totalAnalysisJobs: result.totalAnalysisJobs,
          skippedSources: result.sourceResults
            .filter((sourceResult) => sourceResult.skipped)
            .map((sourceResult) => ({
              url: sourceResult.source.url,
              reason: sourceResult.reason,
            })),
          previewLabs,
        },
        null,
        2,
      ),
    );
  } finally {
    await app.close();
  }
}

function getArgValue(name: string): string | undefined {
  const matchingArg = process.argv.find((arg) => arg.startsWith(`${name}=`));
  return matchingArg?.slice(name.length + 1);
}

function hasArg(name: string): boolean {
  return process.argv.includes(name);
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
