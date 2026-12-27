import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import { execFile } from "child_process";
import type { ProblemTestCase, SeedProblemSpec } from "@/lib/dsa/problems-data";
import { buildWrappedSource, type SupportedCodeLanguage } from "./harness";

export interface ExecutionCaseResult {
  testCaseIndex: number;
  isHidden: boolean;
  passed: boolean;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  errorMessage?: string;
}

export interface SandboxExecutionResult {
  status: "PASSED" | "FAILED" | "ERROR" | "TIMEOUT" | "UNAVAILABLE";
  passedCount: number;
  totalCount: number;
  executionTimeMs: number;
  stdout: string;
  stderr: string;
  results: ExecutionCaseResult[];
  providerUsed: string;
}

const BLOCKED_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bchild_process\b/, reason: "child_process is not permitted in sandbox code." },
  { pattern: /\brequire\s*\(\s*['"](?:fs|net|http|https|dgram|child_process|cluster|os)['"]\s*\)/, reason: "Restricted Node.js system module." },
  { pattern: /\bprocess\.(?:env|exit|kill|binding)\b/, reason: "Process environment access is blocked." },
  { pattern: /\bimport\s+(?:os|subprocess|socket|ctypes|shutil)\b/, reason: "System/network modules are blocked in DSA submissions." },
  { pattern: /\bfrom\s+(?:os|subprocess|socket|ctypes|shutil)\s+import\b/, reason: "System/network modules are blocked in DSA submissions." },
  { pattern: /\bRuntime\.getRuntime\b|\bProcessBuilder\b/, reason: "Process spawning is blocked." },
  { pattern: /\bsystem\s*\(|\bpopen\s*\(/, reason: "OS shell execution is blocked." },
];

export function checkCodeSafety(code: string): string | null {
  for (const rule of BLOCKED_PATTERNS) {
    if (rule.pattern.test(code)) {
      return rule.reason;
    }
  }
  return null;
}

function compareOutputs(
  actual: unknown,
  expected: unknown,
  unordered?: boolean
): boolean {
  if (unordered && Array.isArray(actual) && Array.isArray(expected)) {
    const sortNorm = (arr: unknown[]) =>
      [...arr].map((x) => JSON.stringify(x)).sort();
    return JSON.stringify(sortNorm(actual)) === JSON.stringify(sortNorm(expected));
  }
  return JSON.stringify(actual) === JSON.stringify(expected);
}

function runSubprocess(
  command: string,
  args: string[],
  cwd: string,
  timeoutMs: number
): Promise<{ stdout: string; stderr: string; exitCode: number | null; timedOut: boolean }> {
  return new Promise((resolve) => {
    const child = execFile(
      command,
      args,
      {
        cwd,
        timeout: timeoutMs,
        maxBuffer: 1024 * 1024,
        // Strip all server secrets and environment keys from isolated worker
        env: {
          NODE_ENV: "production",
          PATH: process.env.PATH || "",
          SystemRoot: process.env.SystemRoot || "",
          TEMP: cwd,
          TMP: cwd,
        },
      },
      (error, stdout, stderr) => {
        if (error && (error as { killed?: boolean }).killed) {
          resolve({
            stdout: stdout || "",
            stderr: stderr || "Execution timed out (limit: 4000ms).",
            exitCode: null,
            timedOut: true,
          });
          return;
        }
        const code =
          error && typeof (error as { code?: unknown }).code === "number"
            ? ((error as { code: number }).code ?? 1)
            : error
              ? 1
              : 0;
        resolve({
          stdout: stdout || "",
          stderr: stderr || (error && code !== 0 ? error.message : ""),
          exitCode: code,
          timedOut: false,
        });
      }
    );
    child.stdin?.end();
  });
}

async function runViaPiston(
  language: SupportedCodeLanguage,
  wrappedCode: string
): Promise<{ stdout: string; stderr: string; timedOut: boolean } | null> {
  const apiUrl = process.env.PISTON_API_URL?.trim();
  if (!apiUrl) return null;

  const langMap: Record<SupportedCodeLanguage, { language: string; version: string }> = {
    python: { language: "python", version: "3.10.0" },
    javascript: { language: "javascript", version: "18.15.0" },
    java: { language: "java", version: "15.0.2" },
    cpp: { language: "c++", version: "10.2.0" },
  };

  const spec = langMap[language];
  const resp = await fetch(`${apiUrl.replace(/\/$/, "")}/execute`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      language: spec.language,
      version: spec.version,
      files: [{ name: language === "java" ? "Main.java" : "main", content: wrappedCode }],
      run_timeout: 4000,
      compile_timeout: 10000,
      run_memory_limit: 134217728,
    }),
  });

  if (!resp.ok) {
    throw new Error(`Piston sandbox error (${resp.status})`);
  }

  const data = (await resp.json()) as {
    compile?: { stderr?: string; code?: number };
    run?: { stdout?: string; stderr?: string; signal?: string; code?: number };
  };

  if (data.compile && data.compile.code !== 0) {
    return {
      stdout: "",
      stderr: data.compile.stderr || "Compilation failed.",
      timedOut: false,
    };
  }

  return {
    stdout: data.run?.stdout || "",
    stderr: data.run?.stderr || "",
    timedOut: data.run?.signal === "SIGKILL",
  };
}

export async function executeDsaCode(params: {
  language: SupportedCodeLanguage;
  userCode: string;
  problem: SeedProblemSpec;
  includeHidden: boolean;
}): Promise<SandboxExecutionResult> {
  const safetyIssue = checkCodeSafety(params.userCode);
  if (safetyIssue) {
    return {
      status: "ERROR",
      passedCount: 0,
      totalCount: 0,
      executionTimeMs: 0,
      stdout: "",
      stderr: `Security Policy Violation: ${safetyIssue}`,
      results: [],
      providerUsed: "security-guard",
    };
  }

  const cases: ProblemTestCase[] = params.includeHidden
    ? params.problem.testCases
    : params.problem.testCases.filter((tc) => !tc.isHidden);

  const wrapped = buildWrappedSource(params.language, params.userCode, params.problem, cases);
  const startMs = Date.now();
  const providerPref = (process.env.CODE_EXECUTION_PROVIDER ?? "worker").toLowerCase();

  let stdout = "";
  let stderr = "";
  let timedOut = false;
  let providerUsed = "isolated-worker";

  if (providerPref === "piston" && process.env.PISTON_API_URL?.trim()) {
    try {
      const pistonRes = await runViaPiston(params.language, wrapped);
      if (pistonRes) {
        stdout = pistonRes.stdout;
        stderr = pistonRes.stderr;
        timedOut = pistonRes.timedOut;
        providerUsed = "piston-container";
      }
    } catch (err) {
      return {
        status: "UNAVAILABLE",
        passedCount: 0,
        totalCount: cases.length,
        executionTimeMs: Date.now() - startMs,
        stdout: "",
        stderr: err instanceof Error ? err.message : "Remote Piston sandbox unavailable.",
        results: [],
        providerUsed: "piston-container",
      };
    }
  } else {
    const sandboxDir = path.join(os.tmpdir(), `interviewiq-sandbox-${crypto.randomUUID()}`);
    fs.mkdirSync(sandboxDir, { recursive: true });

    try {
      if (params.language === "javascript") {
        const filePath = path.join(sandboxDir, "solution.js");
        fs.writeFileSync(filePath, wrapped, "utf8");
        const res = await runSubprocess(
          process.execPath,
          ["--max-old-space-size=128", filePath],
          sandboxDir,
          4000
        );
        stdout = res.stdout;
        stderr = res.stderr;
        timedOut = res.timedOut;
      } else if (params.language === "python") {
        const filePath = path.join(sandboxDir, "solution.py");
        fs.writeFileSync(filePath, wrapped, "utf8");
        const res = await runSubprocess("python", [filePath], sandboxDir, 4000);
        stdout = res.stdout;
        stderr = res.stderr;
        timedOut = res.timedOut;
      } else if (params.language === "java") {
        const filePath = path.join(sandboxDir, "Main.java");
        fs.writeFileSync(filePath, wrapped, "utf8");
        const compile = await runSubprocess("javac", ["Main.java"], sandboxDir, 8000);
        if (compile.exitCode !== 0) {
          stderr = compile.stderr || "Java compilation failed.";
        } else {
          const run = await runSubprocess("java", ["-Xmx128m", "Main"], sandboxDir, 4000);
          stdout = run.stdout;
          stderr = run.stderr;
          timedOut = run.timedOut;
        }
      } else if (params.language === "cpp") {
        const filePath = path.join(sandboxDir, "main.cpp");
        const outBin = path.join(
          sandboxDir,
          process.platform === "win32" ? "main.exe" : "main"
        );
        fs.writeFileSync(filePath, wrapped, "utf8");
        const compile = await runSubprocess(
          "g++",
          ["-O2", "-std=c++17", filePath, "-o", outBin],
          sandboxDir,
          8000
        );
        if (compile.stderr.includes("ENOENT") || compile.exitCode !== 0) {
          if (compile.stderr.includes("ENOENT")) {
            return {
              status: "UNAVAILABLE",
              passedCount: 0,
              totalCount: cases.length,
              executionTimeMs: Date.now() - startMs,
              stdout: "",
              stderr:
                "C++ compiler (g++) is not installed on this host and remote Piston/Judge0 execution is not configured. Switch to Python, JavaScript, or Java, or configure PISTON_API_URL in .env.",
              results: [],
              providerUsed: "isolated-worker",
            };
          }
          stderr = compile.stderr || "C++ compilation failed.";
        } else {
          const run = await runSubprocess(outBin, [], sandboxDir, 4000);
          stdout = run.stdout;
          stderr = run.stderr;
          timedOut = run.timedOut;
        }
      }
    } finally {
      fs.rmSync(sandboxDir, { recursive: true, force: true });
    }
  }

  const executionTimeMs = Date.now() - startMs;

  if (timedOut) {
    return {
      status: "TIMEOUT",
      passedCount: 0,
      totalCount: cases.length,
      executionTimeMs,
      stdout,
      stderr: stderr || "Time Limit Exceeded (4000ms).",
      results: [],
      providerUsed,
    };
  }

  const markerLine = stdout
    .split(/\r?\n/)
    .find((line) => line.startsWith("__IIQ_RESULTS__:"));

  if (!markerLine) {
    return {
      status: "ERROR",
      passedCount: 0,
      totalCount: cases.length,
      executionTimeMs,
      stdout,
      stderr: stderr || "Runtime error: no structured test output produced.",
      results: [],
      providerUsed,
    };
  }

  let actuals: unknown[] = [];
  try {
    actuals = JSON.parse(markerLine.replace("__IIQ_RESULTS__:", "")) as unknown[];
  } catch {
    return {
      status: "ERROR",
      passedCount: 0,
      totalCount: cases.length,
      executionTimeMs,
      stdout,
      stderr: "Failed to parse execution output.",
      results: [],
      providerUsed,
    };
  }

  const results: ExecutionCaseResult[] = cases.map((tc, idx) => {
    const actual = actuals[idx];
    const passed = compareOutputs(actual, tc.expected, params.problem.unorderedOutput);
    return {
      testCaseIndex: idx,
      isHidden: tc.isHidden,
      passed,
      input: tc.displayInput,
      expectedOutput: tc.displayExpected,
      actualOutput: JSON.stringify(actual ?? null),
    };
  });

  const passedCount = results.filter((r) => r.passed).length;

  return {
    status: passedCount === cases.length ? "PASSED" : "FAILED",
    passedCount,
    totalCount: cases.length,
    executionTimeMs,
    stdout: stdout
      .split(/\r?\n/)
      .filter((l) => !l.startsWith("__IIQ_RESULTS__:"))
      .join("\n"),
    stderr,
    results,
    providerUsed,
  };
}
