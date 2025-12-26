import { cwd } from "node:process";
import * as path from "node:path";
import * as vm from "node:vm";
import assert, { AssertionError } from "node:assert";

import { compile } from "@danielx/civet";
import * as z from "zod";

type Nullable<T> = T | null;

const jstrOptionsSchema = z.object({
  raw: z.boolean().optional(),
  spaces: z.number().int().optional(),
  civet: z.boolean().optional(),
});

export type JstrOptions = z.infer<typeof jstrOptionsSchema>;

class JstrError extends Error {
  override name = "JstrError";
}

const CWD = cwd();

async function readFileContent(filePath: string) {
  try {
    const file = Bun.file(path.resolve(CWD, filePath));
    const fileExists = await file.exists();

    if (!fileExists) {
      throw new JstrError(`File not found: ${filePath}`);
    }

    const fileTextContent = await file.text();
    return fileTextContent;
  } catch (error) {
    throw new JstrError(
      `Failed to read file: ${filePath}. Error: ${(error as Error).message}`,
    );
  }
}

function jsonSafeParse<
  TValue extends string,
  TReviver extends (key: string, value: unknown) => unknown,
>(
  value: TValue,
  reviver?: Nullable<TReviver>,
): [unknown, null] | [null, Error] {
  try {
    return [JSON.parse(value, reviver ?? undefined) as unknown, null];
  } catch (error) {
    return [null, error as Error];
  }
}

async function jsonParseFromStringOrFile<
  TIdentifier extends string,
  TValue extends string,
>(identifier: TIdentifier, value: TValue, fromFileArg = false) {
  let fromFile = fromFileArg;

  if (!value) {
    return null;
  }

  const [parsed, error] = jsonSafeParse(value);

  if (parsed) {
    return parsed;
  }

  if (fromFile) {
    throw new JstrError(
      `${identifier} failed to parse JSON file: ${error?.message ?? "Unknown error"}`,
    );
  }

  const fileContent = await readFileContent(value as string);
  assert(fileContent, `${identifier} file is empty: ${value}`);

  fromFile = true;

  return jsonParseFromStringOrFile(identifier, fileContent, fromFile);
}

async function vmRunInContext<T>(transformer: string, input: T) {
  assert(transformer, "Failed to compile transformer code");
  assert(
    input !== undefined && input !== null,
    "Input is required for transformer",
  );

  try {
    const context = vm.createContext({
      __input: input,
    });
    const code = `(${transformer})(__input)`;
    const script = new vm.Script(code);
    const result = await script.runInContext(context);
    assert(result !== undefined, "Transformer returned undefined");

    return result;
  } catch (error) {
    throw new JstrError(
      `Failed to run transformer: ${(error as Error).message}`,
    );
  }
}

/**
 * Parse JSON from a file or string input with optional transformations
 * @param input A JSON in string format to parse
 * @param transformer An optional transform function to run through the output
 */
export async function jstr(
  inputArg: string,
  transformer?: Nullable<string>,
  args: JstrOptions = {},
) {
  let input = inputArg;

  if (!input) {
    throw new JstrError("No input provided");
  }

  const defaultOptions = {
    raw: false,
    spaces: 0,
    map: null,
    prefix: null,
    suffix: null,
    omit: null,
  };
  const { data: options, error: optionsError } =
    await jstrOptionsSchema.safeParseAsync(
      Object.assign({}, defaultOptions, args),
    );

  if (optionsError) {
    throw new JstrError(`Invalid options provided: ${optionsError.message}`);
  }

  input = input.trim();

  try {
    const parsedJson = await jsonParseFromStringOrFile("data", input);

    if (options.civet && transformer) {
      transformer = await compile(transformer, {
        js: true,
      });
    }

    const handled = transformer
      ? await vmRunInContext(transformer, parsedJson)
      : parsedJson;

    if (options.raw) {
      return handled;
    }

    assert(
      Number.isInteger(options.spaces),
      "Spaces option must be an integer",
    );

    return JSON.stringify(handled, null, options.spaces);
  } catch (error) {
    if (error instanceof AssertionError) {
      throw new JstrError(error.message);
    }

    throw error;
  }
}
