import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rolldownSharedDir = path.resolve(__dirname, "../node_modules/rolldown/dist/shared");

if (fs.existsSync(rolldownSharedDir)) {
  for (const file of fs.readdirSync(rolldownSharedDir)) {
    if (!file.startsWith("rolldown-build-") || !file.endsWith(".mjs")) continue;
    const fullPath = path.join(rolldownSharedDir, file);
    const content = fs.readFileSync(fullPath, "utf8");
    const target = "function styleText$1(...args) {\n\treturn styleText(...args);\n}";
    const replacement =
      "function styleText$1(format, text, options) {\n" +
      "\ttry {\n" +
      "\t\tif (Array.isArray(format)) return format.reduce((acc, f) => styleText(f, acc, options), text);\n" +
      "\t\treturn styleText(format, text, options);\n" +
      "\t} catch {\n" +
      "\t\treturn text;\n" +
      "\t}\n" +
      "}";
    if (content.includes(target)) {
      fs.writeFileSync(fullPath, content.replace(target, replacement), "utf8");
      console.log(`Patched Node 20 styleText compatibility in ${file}`);
    }
  }
}
