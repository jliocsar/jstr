import { describe, test, expect } from "bun:test";
import * as path from "node:path";

import { jstr, type JstrOptions } from "./api";

const FIXTURES_PATH = path.resolve(import.meta.dirname, "fixtures");

describe("jstr API", () => {
  test("should process JSON input with a transformer", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });
    const transformer = "x => x.name";

    const result = await jstr(validJson, transformer);

    expect(typeof result).toBe("string");
    expect(result).toBe('"Amanda"');
  });

  test("should process JSON input without a transformer", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });

    const result = await jstr(validJson);

    expect(typeof result).toBe("string");
    expect(result).toBe('{"name":"Amanda","age":30}');
  });

  test("should process JSON file input with a transformer", async () => {
    const filePath = path.resolve(FIXTURES_PATH, "valid.json");
    const transformer = "x => x.age";

    const result = await jstr(filePath, transformer);

    expect(typeof result).toBe("string");
    expect(result).toBe("30");
  });

  test("should process JSON file input without a transformer", async () => {
    const filePath = path.resolve(FIXTURES_PATH, "valid.json");

    const result = await jstr(filePath, null, {
      spaces: 0,
    });

    expect(typeof result).toBe("string");
    expect(result).toBe('{"name":"Amanda","age":30}');
  });

  test("should throw error for invalid JSON file input", () => {
    const filePath = path.resolve(FIXTURES_PATH, "invalid.json");

    const promise = jstr(filePath);

    expect(promise).rejects.toThrowError(/JSON Parse error/);
  });

  test("should process invalid input as file path", async () => {
    const invalidJson = "{ name: Amanda, age: 30 }";

    const promise = jstr(invalidJson);

    expect(promise).rejects.toThrowError(/Failed to read file/);
  });

  test("should throw error for no input", async () => {
    const promise = jstr("");

    expect(promise).rejects.toThrowError(/No input provided/);
  });

  test("should process JSON input with csv option", async () => {
    const validJson = JSON.stringify([
      { name: "Amanda", age: 30 },
      { name: "Bob", age: 25 },
    ]);
    const options: JstrOptions = { csv: true };

    const result = await jstr(validJson, null, options);

    expect(typeof result).toBe("string");
    expect(result).toBe("name,age\nAmanda,30\nBob,25");
  });

  test("should process JSON input with spaces option", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });
    const options: JstrOptions = { spaces: 2 };

    const result = await jstr(validJson, null, options);

    expect(typeof result).toBe("string");
    expect(result).toBe(`{
  "name": "Amanda",
  "age": 30
}`);
  });

  test("should process JSON input with raw option", async () => {
    const validJson = JSON.stringify("Hello, World!");
    const options: JstrOptions = { raw: true };

    const result = await jstr(validJson, null, options);

    expect(typeof result).toBe("string");
    expect(result).toBe("Hello, World!");
  });

  test("should throw error for invalid options", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });
    const options = { spaces: "two" };

    // @ts-expect-error Testing invalid options
    const promise = jstr(validJson, null, options);

    expect(promise).rejects.toThrowError(/Invalid options provided/);
  });

  test("should process JSON input with a transformer that returns an object", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });
    const transformer = "x => ({ fullName: x.name, years: x.age })";

    const result = await jstr(validJson, transformer);

    expect(typeof result).toBe("string");
    expect(result).toBe('{"fullName":"Amanda","years":30}');
  });

  test("should process JSON input with a transformer that returns an array", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });
    const transformer = "x => [({ fullName: x.name, years: x.age })]";

    const result = await jstr(validJson, transformer);

    expect(typeof result).toBe("string");
    expect(result).toBe('[{"fullName":"Amanda","years":30}]');
  });

  test("should handle large JSON input", async () => {
    const largeJson = JSON.stringify(
      Array.from({ length: 1_000_000 }, (_, idx) => ({
        id: idx,
        value: `Item ${idx}`,
      })),
    );

    const result = await jstr(largeJson, "x => x.length");

    expect(typeof result).toBe("string");
    expect(result).toBe("1000000");
  });

  test("should throw error for transformer that throws", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });
    const transformer = "x => { throw new Error('Transformer error'); }";

    const promise = jstr(validJson, transformer);

    expect(promise).rejects.toThrowError(/Transformer error/);
  });

  test("should process JSON input with nested structures", async () => {
    const validJson = JSON.stringify({
      user: {
        name: "Amanda",
        details: {
          age: 30,
          address: {
            city: "New York",
            zip: "10001",
          },
        },
      },
    });
    const transformer = "x => x.user.details.address.city";

    const result = await jstr(validJson, transformer);

    expect(typeof result).toBe("string");
    expect(result).toBe('"New York"');
  });

  test("should process JSON input with Civet transformer", async () => {
    const validJson = JSON.stringify({
      name: "Amanda",
      age: 30,
    });
    const transformer = ".name";
    const options: JstrOptions = { civet: true };

    const result = await jstr(validJson, transformer, options);

    expect(typeof result).toBe("string");
    expect(result).toBe('"Amanda"');
  });
});
