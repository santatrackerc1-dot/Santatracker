// Copies CesiumJS runtime assets from node_modules into public/cesium (gitignored). Runs before dev/build.
const fs = require("fs"), path = require("path");
const src = path.join(__dirname, "..", "node_modules", "cesium", "Build", "Cesium");
const dst = path.join(__dirname, "..", "public", "cesium");
if (!fs.existsSync(src)) { console.error("cesium not installed; run npm install"); process.exit(1); }
fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(dst, { recursive: true });
for (const f of ["Cesium.js", "Assets", "ThirdParty", "Widgets", "Workers"]) fs.cpSync(path.join(src, f), path.join(dst, f), { recursive: true });
console.log("Copied Cesium runtime to public/cesium");
