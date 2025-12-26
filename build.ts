import assert from "node:assert";

import { comptime } from "comptime.ts/bun";

const TSCONFIG_PATH = "./tsconfig.build.json";
assert(await Bun.file(TSCONFIG_PATH).exists(), `Missing ${TSCONFIG_PATH} file`);

const plugins = [comptime()];
const commonConfig: Partial<Bun.BuildConfig> = {
  plugins,
};

await Bun.$`rm -rf ./dist && mkdir -p ./dist/bin`;

const TARGETS: Bun.Build.Target[] = [
  "bun-linux-x64",
  "bun-linux-arm64",
  "bun-darwin-x64",
  "bun-darwin-arm64",
  "bun-windows-x64",
];

const binariesBuild = TARGETS.map((target) =>
  Bun.build({
    ...commonConfig,
    entrypoints: ["./src/cli.ts"],
    outdir: "./dist/bin",
    compile: {
      target,
      outfile: `jstr-${target.replace("bun-", "")}${target.includes("windows") ? ".exe" : ""}`,
    },
  }),
);

const apiBuild = Bun.build({
  ...commonConfig,
  entrypoints: ["./src/cli.ts", "./src/api.ts"],
  target: "node",
  outdir: "./dist",
  format: "esm",
});

const buildResults = await Promise.allSettled([...binariesBuild, apiBuild]);

await Bun.$`tsc --project ${TSCONFIG_PATH}`;

console.info("Build results:");

for (const result of buildResults) {
  if (result.status === "fulfilled") {
    console.info(
      "  " + result.value.outputs.map((file) => file.path).join(", "),
    );
    continue;
  }

  if (result.status === "rejected") {
    console.error("  error:", result.reason);
  }
}
