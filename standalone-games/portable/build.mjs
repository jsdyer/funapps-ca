// Rebuild the browser-only releases for five former standalone projects.
// Keeping the router, auth scaffolding and deployment plugins out also makes each
// entry point independent of the host and safe under /play/<slug>/.
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const packages = join(here, "node_modules");
const root = resolve(here, "..");
const read = file => readFileSync(file, "utf8");
const games = JSON.parse(read(join(root, "../site.config.json"))).games;
const views = {
  "harbour-donair": ["DonairRush", "DonairRush", "#142033"],
  "harbour-candlepin": ["CandlepinApp", "CandlepinApp", "#0b1726"],
  "parking-scramble": ["ParkingGame", "ParkingGame", "#102033"],
  "last-spot": ["last-spot", "LastSpot", "#14202b"],
  "pepperoni-rain": [null, null, "#1a0e0a"]
};
const escape = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const staging = mkdtempSync(join(here, "compile-"));
const out = join(staging, "publish");
const shared = join(out, "shared");
mkdirSync(shared, {recursive:true});

function writeFontsAndNotices() {
  const fonts = [
    ["fraunces", "wght", "normal"], ["fraunces", "wght", "italic"],
    ["outfit", "wght", "normal"], ["fredoka", "wght", "normal"], ["anton", "400", "normal"]
  ];
  const licences = new Set(["react", "react-dom", "scheduler", "lucide-react", "tailwindcss"]);
  const css = fonts.map(([font, weight, style]) => {
    const name = (weight === "400" ? "@fontsource/" : "@fontsource-variable/") + font;
    licences.add(name);
    const file = font + "-latin-" + weight + "-" + style + ".woff2";
    const source = join(packages, name);
    const { family, weights } = JSON.parse(read(join(source, "metadata.json")));
    const range = weights.length === 1 ? String(weights[0]) : weights[0] + " " + weights.at(-1);
    copyFileSync(join(source, "files", file), join(shared, file));
    return `@font-face{font-family:"${family}";font-style:${style};font-weight:${range};font-display:swap;src:url("./${file}") format("woff2")}`;
  });
  writeFileSync(join(shared, "fonts.css"), css.join("\n") + "\n");
  const notices = [...licences].map(name => name + "\n\n" + read(join(packages, name, "LICENSE")).trim());
  writeFileSync(join(shared, "licenses.txt"), notices.join("\n\n--------\n\n") + "\n");
}

function buildView(slug, [file, component, colour]) {
  const project = join(root, slug, "project");
  const stage = join(staging, slug);
  const target = join(out, slug);
  const src = join(stage, "src");
  mkdirSync(target);
  mkdirSync(join(src, "components"), {recursive:true});
  cpSync(join(project, "src/game"), join(src, "game"), {recursive:true});
  copyFileSync(join(project, "tsconfig.json"), join(stage, "tsconfig.json"));
  let app, css, entry;
  if (file) {
    const view = "components/" + file + ".tsx";
    const local = code => code.replaceAll('"/game/', '"./game/');
    writeFileSync(join(src, view), local(read(join(project, "src", view))));
    if (slug === "harbour-donair") {
      const art = join(src, "game/art.ts");
      writeFileSync(art, local(read(art)));
    }
    entry = join(stage, "entry.tsx");
    writeFileSync(entry, `import { createRoot } from "react-dom/client";
      import { ${component} } from "./src/components/${file}";
      createRoot(document.getElementById("root")).render(<${component} />);`);
    const styles = local(read(join(project, "src/styles.css")))
      .replace(/^@import "tailwindcss".*\n(@source .*\n)?/, '@import "tailwindcss" source(none);\n@source "./src";\n');
    writeFileSync(join(stage, "style.css"), styles);
    const cli = join(packages, "@tailwindcss/cli/dist/index.mjs");
    execFileSync(process.execPath, [cli, "-i", "style.css", "-o", join(target, "style.css"), "--minify"], {cwd:stage});
    css = '<link rel="stylesheet" href="./style.css">';
    app = '<div id="root"></div>';
  } else {
    entry = join(src, "game/standalone.ts");
    // Reuse the game's exact canvas host, mute control and layout without external font requests.
    const template = read(join(project, "scripts/build-static-game.mjs"));
    css = template.match(/<style>[\s\S]*?<\/style>/)[0];
    app = template.match(/<body>([\s\S]*?)<script src="\/game.js"/)[1].trim();
  }
  const {name, description} = games.find(game => game.slug === slug);
  writeFileSync(join(target, "index.html"), `<!DOCTYPE html>
<html lang="en-CA">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="${colour}">
  <title>${escape(name)} | FunApps</title>
  <meta name="description" content="${escape(description)}">
  <link rel="license" href="../shared/licenses.txt">
  <link rel="stylesheet" href="../shared/fonts.css">
  ${css}
</head>
<body>
  ${app}
  <noscript>Enable JavaScript to play, or <a href="/games/${slug}/">read the game guide</a>.</noscript>
  <script type="module" src="./game.js"></script>
</body>
</html>
`);
  return {in:entry, out:slug + "/game"};
}

try {
  writeFontsAndNotices();
  const entries = Object.entries(views).map(([slug, view]) => buildView(slug, view));
  await build({
    absWorkingDir: staging,
    entryPoints: entries, outdir: out, chunkNames: "shared/game-[hash]",
    target: "es2022", bundle: true, splitting: true, format: "esm", jsx: "automatic",
    minify: true, legalComments: "none", logLevel: "info",
    banner: {js: "/*! See ../shared/licenses.txt for third-party notices. */"},
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env.DEV": "false" },
    plugins: [{
      name:"existing-lake-art",
      setup(builder) {
        builder.onResolve({filter:/^@\/assets\/art\/(dawn|moraine|louise)\.jpg$/}, args =>
          ({path:args.path.split("/").at(-1), namespace:"lake"}));
        builder.onLoad({filter:/.*/,namespace:"lake"}, args => ({contents:'export default "./art/' + args.path + '";'}));
      }
    }]
  });
  for (const slug of Object.keys(views)) {
    cpSync(join(out, slug), join(root, slug, "web"), {recursive:true});
  }
  // Keep large generated vendor code compact in source control. The Python
  // publisher expands it to ordinary JS before serving any requests.
  for (const name of readdirSync(shared).filter(name => name.endsWith(".js"))) {
    const file = join(shared, name);
    const content = readFileSync(file);
    if (content.length > 100000) {
      writeFileSync(file + ".gz", gzipSync(content, {level:9}));
      rmSync(file);
    }
  }
  rmSync(join(here, "shared"), {force:true, recursive:true});
  cpSync(shared, join(here, "shared"), {recursive:true});
} finally {
  rmSync(staging, {recursive:true, force:true});
}
