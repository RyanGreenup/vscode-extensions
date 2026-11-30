import { describe, expect, it, vi } from "vitest";

import {
  executeCode,
  interpreterFor,
} from "../../../src/core/org/code-execution.js";

vi.setConfig({ testTimeout: 5000 });

// Use the _unsafe API in tests
// https://github.com/supermacro/neverthrow/issues/211#issuecomment-1554742774

// These spawn real interpreters rather than stubbing them, which is the point:
// what is being asserted is that node treats a `.ts` file the way this module
// assumes and that python reports a traceback the way the output formatters
// expect. A mock would only prove the mock agrees with itself.

describe("choosing an interpreter", () => {
  it("knows the JavaScript, TypeScript and Python tags", () => {
    expect(interpreterFor("js")).toMatchObject({
      command: "node",
      extension: ".mjs",
    });
    expect(interpreterFor("typescript")).toMatchObject({
      command: "node",
      extension: ".ts",
    });
    expect(interpreterFor("python")).toMatchObject({
      command: "python3",
      extension: ".py",
    });
  });

  it("knows common systems, shell and scripting language tags", () => {
    expect(interpreterFor("rust")).toStrictEqual({
      command: "evcxr",
      args: ["--disable-readline"],
      extension: ".rs",
      input: "evcxr",
    });
  });

  it.each([
    ["bash", { command: "bash", extension: ".bash" }],
    ["posix-shell", { command: "sh", extension: ".sh" }],
    ["fish", { command: "fish", extension: ".fish" }],
    ["ruby", { command: "ruby", extension: ".rb" }],
    ["lua", { command: "lua", extension: ".lua" }],
    ["go", { command: "go", args: ["run"], extension: ".go" }],
    ["pwsh", { command: "pwsh", args: ["-File"] }],
  ])("knows the %s tag", (lang, expected) => {
    expect(interpreterFor(lang)).toMatchObject(expected);
  });

  it("ignores case and surrounding space", () => {
    expect(interpreterFor("  PyThOn  ")).toMatchObject({ command: "python3" });
  });

  it("has nothing for an unknown tag", () => {
    expect(interpreterFor("brainfuck")).toBeUndefined();
  });

  it("prefers an override to the default", () => {
    const overrides = {
      python: { command: "python2", args: [], extension: ".py" },
    };
    expect(interpreterFor("python", overrides)).toMatchObject({
      command: "python2",
    });
  });
});

describe("running a block", () => {
  it("captures what JavaScript printed", async () => {
    const outcome = await executeCode({
      lang: "js",
      code: 'console.log("Hello, world!");',
    });
    const result = outcome._unsafeUnwrap();

    expect(result.stdout).toBe("Hello, world!\n");
    expect(result.exit_code).toBe(0);
    expect(result.timed_out).toBe(false);
  });

  it("runs JavaScript as a module, so `import` and top-level await work", async () => {
    const code =
      'import { EOL } from "node:os";\nawait null;\nconsole.log(JSON.stringify(EOL));';
    const outcome = await executeCode({ lang: "js", code });
    const result = outcome._unsafeUnwrap();

    expect(result.exit_code).toBe(0);
    expect(result.stdout.trim()).toBe(String.raw`"\n"`);
  });

  it("strips the types off TypeScript", async () => {
    const code = "const answer: number = 41;\nconsole.log(answer + 1);";
    const outcome = await executeCode({ lang: "ts", code });
    const result = outcome._unsafeUnwrap();

    expect(result.stdout).toBe("42\n");
    expect(result.exit_code).toBe(0);
  });

  it("captures what Python printed", async () => {
    const outcome = await executeCode({
      lang: "python",
      code: 'print("Hello, world!")',
    });
    const result = outcome._unsafeUnwrap();

    expect(result.stdout).toBe("Hello, world!\n");
    expect(result.exit_code).toBe(0);
  });

  it("runs POSIX shell blocks", async () => {
    const outcome = await executeCode({ lang: "sh", code: "printf 'from sh'" });
    const result = outcome._unsafeUnwrap();

    expect(result.stdout).toBe("from sh");
    expect(result.exit_code).toBe(0);
  });

  it("removes evcxr's terminal framing without changing user output", async () => {
    const stdout = [
      "Welcome to evcxr. For help, type :help\n",
      "Startup commands will be loaded from /tmp/init.evcxr\n",
      "\u001B[33m>> \u001B[0mHello!\n>> retained\n",
      "\u001B[33m>> \u001B[0m",
    ].join("");
    const stderr = "\u001B[31mwarning\u001B[0m\n";
    const program = [
      "process.stdin.resume();",
      "process.stdin.on('end', () => {",
      `  process.stdout.write(${JSON.stringify(stdout)});`,
      `  process.stderr.write(${JSON.stringify(stderr)});`,
      "});",
    ].join("\n");
    const outcome = await executeCode({
      lang: "fake-evcxr",
      code: 'println!("ignored");',
      interpreters: {
        "fake-evcxr": {
          command: process.execPath,
          args: ["--input-type=module", "-e", program],
          extension: ".rs",
          input: "evcxr",
        },
      },
    });
    const result = outcome._unsafeUnwrap();

    expect(result.stdout).toBe("Hello!\n>> retained\n");
    expect(result.stderr).toBe("warning\n");
  });

  it("keeps the last line when the program does not end in a newline", async () => {
    const outcome = await executeCode({
      lang: "python",
      code: 'import sys; sys.stdout.write("no newline")',
    });
    const result = outcome._unsafeUnwrap();

    expect(result.stdout).toBe("no newline");
  });

  // A program that ran and failed is a result the reader wants, not an error:
  // the traceback is the whole point of pressing the key a second time.
  it("reports a failure as a result carrying stderr and the exit code", async () => {
    const outcome = await executeCode({
      lang: "python",
      code: "print(undefined_name)",
    });
    const result = outcome._unsafeUnwrap();

    expect(result.exit_code).not.toBe(0);
    expect(result.stderr).toContain("NameError");
    expect(result.timed_out).toBe(false);
  });

  it("names the file rather than stdin in a traceback", async () => {
    const outcome = await executeCode({
      lang: "python",
      code: "raise ValueError('boom')",
    });
    const result = outcome._unsafeUnwrap();

    expect(result.stderr).not.toContain("<stdin>");
    expect(result.stderr).toContain("block.py");
  });

  it("keeps what was printed before a hang, and says it timed out", async () => {
    const code =
      'import sys, time\nsys.stdout.write("before\\n")\nsys.stdout.flush()\ntime.sleep(30)';
    const outcome = await executeCode({
      lang: "python",
      code,
      timeout_ms: 500,
    });
    const result = outcome._unsafeUnwrap();

    expect(result.timed_out).toBe(true);
    expect(result.stdout).toBe("before\n");
  });

  it("refuses a language it has no interpreter for", async () => {
    const result = await executeCode({ lang: "brainfuck", code: "+[]" });

    expect(result.isErr()).toBe(true);
    expect(result._unsafeUnwrapErr()).toContain("brainfuck");
  });

  it("refuses an interpreter that is not installed", async () => {
    const result = await executeCode({
      lang: "nonesuch",
      code: "",
      interpreters: {
        nonesuch: {
          command: "definitely-not-a-real-binary",
          args: [],
          extension: ".txt",
        },
      },
    });

    expect(result.isErr()).toBe(true);
    expect(result._unsafeUnwrapErr()).toContain("PATH");
  });
});
