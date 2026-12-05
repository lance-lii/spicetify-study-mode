import * as esbuild from "esbuild";

const watch = process.argv.includes("--watch");

const options = {
  entryPoints: ["src/index.ts"],
  bundle: true,
  outfile: "dist/study-mode.js",
  format: "iife",
  platform: "browser",
  target: "es2020",
  legalComments: "none",
  banner: {
    js: "/* Study Mode — Pomodoro study timer for Spotify. MIT License. */",
  },
};

if (watch) {
  const context = await esbuild.context(options);
  await context.watch();
  console.log("Watching src/ and writing dist/study-mode.js");
} else {
  await esbuild.build(options);
}
