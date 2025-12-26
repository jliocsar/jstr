import { describe, test, expect } from "bun:test";
import * as path from "node:path";

import { version } from "../package.json" with { type: "json" };

const ENTRYPOINT_PATH = path.resolve(import.meta.dirname, "cli.ts");
const FIXTURES_PATH = path.resolve(import.meta.dirname, "fixtures");

async function runJstr(args: string[], stdinData: string | null = null) {
  const cmd = ["bun", "run", "--bun", ENTRYPOINT_PATH, "--", ...args];
  const proc = Bun.spawn(cmd, {
    stdio: ["pipe", "pipe", "pipe"],
  });

  if (stdinData !== null) {
    proc.stdin.write(stdinData);
  }

  await proc.stdin.end();

  const err = await proc.stderr.text();
  if (err) {
    return err;
  }

  const result = await proc.stdout.text();
  return result;
}

describe("jstr CLI", () => {
  test("should process JSON input with a transformer", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });
    const transformer = "x => x.name";

    const result = await runJstr([transformer], validJson);

    expect(typeof result).toBe("string");
    expect(result).toBe('"Amanda"');
  });

  test("should process JSON file input with a transformer", async () => {
    const filePath = path.resolve(FIXTURES_PATH, "valid.json");
    const transformer = "x => x.name";

    const result = await runJstr([filePath, transformer]);

    expect(typeof result).toBe("string");
    expect(result).toBe('"Amanda"');
  });

  test("should process JSON file input without a transformer", async () => {
    const filePath = path.resolve(FIXTURES_PATH, "valid.json");

    const result = await runJstr([filePath]);

    expect(typeof result).toBe("string");
    expect(result).toBe('{"name":"Amanda","age":30}');
  });

  test("should handle invalid JSON input gracefully", async () => {
    const invalidJson = "{ name: Amanda, age: 30 ";
    const transformer = "x => x.name";

    const result = await runJstr([transformer], invalidJson);

    expect(result).toMatch(/File not found/);
  });

  test("should handle non-existent file input gracefully", async () => {
    const filePath = path.resolve(FIXTURES_PATH, "nonexistent.json");

    const result = await runJstr([filePath]);

    expect(result).toMatch(/File not found/);
  });

  test("should handle invalid transformer function gracefully", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });
    const invalidTransformer = "x => x..name";

    const result = await runJstr([invalidTransformer], validJson);

    expect(result).toMatch(/Unexpected token/);
  });

  test("should handle no input gracefully", async () => {
    const result = await runJstr([]);

    expect(result).toMatch(/No input provided/);
  });

  test("should handle large JSON input", async () => {
    const largeJson = JSON.stringify(
      Array.from({ length: 1_000_000 }, (_, i) => ({
        id: i,
        value: `Item ${i}`,
      })),
    );
    const transformer = "x => x.length";

    const result = await runJstr([transformer], largeJson);

    expect(typeof result).toBe("string");
    expect(result).toBe("1000000");
  });

  test("should handle nested JSON structures", async () => {
    const nestedJson = JSON.stringify({
      user: {
        name: "Amanda",
        details: {
          age: 30,
          address: {
            city: "Wonderland",
            zip: "12345",
          },
        },
      },
    });
    const transformer = "x => x.user.details.address.city";

    const result = await runJstr([transformer], nestedJson);

    expect(typeof result).toBe("string");
    expect(result).toBe('"Wonderland"');
  });

  test("should print help message with --help flag", async () => {
    const result = await runJstr(["--help"]);

    expect(result).toMatch(/A CLI tool to parse and transform JSON/);
  });

  test("should print version with --version flag", async () => {
    const result = await runJstr(["--version"]);

    expect(result).toEqual(`v${version}\n`);
  });

  test("should process JSON input with Civet transformer", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });
    const transformer = ".name";

    const result = await runJstr(["-C", transformer], validJson);

    expect(typeof result).toBe("string");
    expect(result).toBe('"Amanda"');
  });

  test("should process JSON input with spaces option", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });
    const transformer = "x => x";

    const result = await runJstr(["-s", "4", transformer], validJson);

    expect(typeof result).toBe("string");
    expect(result).toBe(`{\n    "name": "Amanda",\n    "age": 30\n}`);
  });

  test("should output CSV when --csv flag is used", async () => {
    const validJson = JSON.stringify([
      { name: "Amanda", age: 30 },
      { name: "Brian", age: 25 },
    ]);

    const result = await runJstr(["--csv"], validJson);

    expect(typeof result).toBe("string");
    expect(result).toBe("name,age\nAmanda,30\nBrian,25");
  });

  test("should output raw value when --raw flag is used", async () => {
    const validJson = JSON.stringify("Hello, World!");

    const result = await runJstr(["--raw"], validJson);

    expect(typeof result).toBe("string");
    expect(result).toBe("Hello, World!");
  });

  test("should work with multiple short flags", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });
    const transformer = "{&.name}";

    const result = await runJstr(["-C", "-s", "2", transformer], validJson);

    expect(typeof result).toBe("string");
    expect(result).toBe('{\n  "name": "Amanda"\n}');
  });
});
