// Keeps every browser test run's timings in timings/, one JSON file a run, to compare runs and look for slowdowns. Each
// file also describes the machine and how busy it was, so a slow machine can be told from a slow site.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import { TIMING, type Timings } from './timing.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const FOLDER = path.join(ROOT, 'timings');

interface TestTimings {
  /** The browser and screen size it ran in, as playwright.config.ts names them. */
  browser: string;
  file: string;
  title: string;
  /** Playwright's result, or 'interrupted' when the run ended before the test did. */
  result: TestResult['status'];
  durationMs: number;
  measured: Record<string, readonly number[]>;
}

export default class TimingsReporter implements Reporter {
  private readonly tests: TestTimings[] = [];
  private readonly running = new Map<TestCase, number>(); // test → when it started
  private readonly loadAtStart = os.loadavg()[0];
  private planned = 0;
  private workers = 0;

  printsToStdio(): boolean {
    return false;
  }

  onBegin(config: FullConfig, suite: Suite): void {
    this.planned = suite.allTests().length;
    this.workers = config.workers;
  }

  onTestBegin(test: TestCase): void {
    this.running.set(test, Date.now());
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    this.running.delete(test);
    this.add(test, result.status, result.duration, measuredIn(result));
  }

  onEnd(run: FullResult): void {
    for (const [test, startedAt] of this.running) this.add(test, 'interrupted', Date.now() - startedAt, {});
    if (this.tests.length === 0) return;
    try {
      this.write(run);
    } catch (error) {
      // The tests have their verdict; losing a record must not change it.
      console.warn(`The run's timings could not be saved: ${String(error)}`);
    }
  }

  private add(test: TestCase, result: TestResult['status'], durationMs: number, measured: TestTimings['measured']): void {
    const file = path.relative(ROOT, test.location.file);
    const [, browser, , ...title] = test.titlePath(); // nothing, the browser, the file, then the test's groups and name
    this.tests.push({ browser, file, title: title.join(' › '), result, durationMs: Math.round(durationMs), measured });
  }

  private write(run: FullResult): void {
    const { CI, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, CHECKS_ATTEMPT, SITE_URL } = process.env;
    const commit = git('rev-parse', 'HEAD');
    const record = {
      version: 1,
      startedAt: run.startTime.toISOString(),
      durationMs: Math.round(run.duration),
      result: run.status,
      planned: this.planned, // more than tests holds when the run was stopped early
      site: SITE_URL || 'local build',
      commit,
      uncommittedChanges: git('status', '--porcelain') !== '',
      ci: CI ? { run: GITHUB_RUN_ID, runAttempt: GITHUB_RUN_ATTEMPT, checksAttempt: CHECKS_ATTEMPT || null } : null,
      machine: {
        processor: os.cpus()[0]?.model ?? 'unknown',
        cores: os.availableParallelism(),
        memoryGb: Math.round(os.totalmem() / 2 ** 30),
        platform: `${os.platform()} ${os.release()}`,
        node: process.version,
        loadAtStart: this.loadAtStart, // processes wanting a core, averaged over a minute
        loadAtEnd: os.loadavg()[0],
      },
      workers: this.workers,
      tests: this.tests,
    };
    fs.mkdirSync(FOLDER, { recursive: true });
    const name = `${record.startedAt.replace(/[:.]/g, '-')}-${commit.slice(0, 8)}.json`;
    fs.writeFileSync(path.join(FOLDER, name), `${JSON.stringify(record, null, 2)}\n`);
  }
}

/** What the test recorded with recordTimings. */
function measuredIn(result: TestResult): TestTimings['measured'] {
  const notes = result.annotations.filter((note) => note.type === TIMING);
  return Object.fromEntries(
    notes.map((note) => {
      const { what, ms } = JSON.parse(note.description!) as Timings;
      return [what, ms];
    }),
  );
}

const git = (...args: string[]): string => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
