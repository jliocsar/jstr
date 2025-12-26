import { stdin, stdout, stderr, exit, argv } from "node:process";
import { format } from "node:util";
import assert from "node:assert";

import { jack } from "jackspeak";
import * as color from "colorette";

import { jstr } from "./api";
import { version } from "../package.json" with { type: "comptime+json" };

const cli = jack({
  usage: "jstr [options] [file-path|json] [transformer]",
  allowPositionals: true,
})
  .description(
    `A CLI tool to parse and transform JSON data using JavaScript functions`,
  )
  .num({
    spaces: {
      description: "number of spaces for JSON output formatting",
      short: "s",
      default: 0,
      type: "number",
    },
  })
  .flag({
    version: {
      description: "prints version information",
      short: "v",
      default: false,
    },
    help: {
      description: "prints this help message",
      short: "h",
      default: false,
    },
    civet: {
      description: "compile the transformer using Civet",
      short: "C",
      default: false,
    },
    raw: {
      description: "output raw value without JSON stringification",
      short: "r",
      default: false,
    },
  });

const { positionals, values: args } = cli.parse(argv.slice(2));

if (args.help) {
  stdout.write(cli.usage() + "\n");
  exit();
}

if (args.version) {
  stdout.write(`v${version}\n`);
  exit();
}

let [fileOrTransformer, transformer] = positionals;
let inputValue: string | undefined = "";

if (!stdin.isTTY) {
  for await (const chunk of stdin) {
    inputValue += chunk;
  }

  inputValue = inputValue.trim();
}

function logErrorMessage(template: string, ...parts: any[]) {
  const message = format(template, ...parts);
  stderr.write(`${color.red("error")}${color.dim(":")} ${message}\n`);
  exit(1);
}

if (inputValue) {
  if (positionals.length > 2) {
    logErrorMessage("Too many positional arguments provided");
  }

  transformer = fileOrTransformer;
} else {
  inputValue = fileOrTransformer;

  if (!inputValue) {
    logErrorMessage(
      "No input provided. Provide any JSON input via a file path or piped input",
    );
  }
}

assert(inputValue, "Input value should not be empty");
let output: string | undefined = undefined;

try {
  output = await jstr(inputValue, transformer, args);
} catch (error) {
  logErrorMessage((error as Error).message);
}

assert(output !== undefined, "Output value should not be undefined");

const isSerializable = !["object", "function", "undefined"].includes(
  typeof output,
);

if (args.raw) {
  if (!isSerializable) {
    logErrorMessage(
      "Raw output requires a string output from the transformer, received: %s",
      typeof output,
    );
  }

  output = output.toString();
}

stdout.write(output);
