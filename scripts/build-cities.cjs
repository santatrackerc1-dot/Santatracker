// Generates public/data/cities.json from the all-the-cities devDependency (GeoNames-derived, CC-BY 4.0).
// Format: [name, countryCode, lat, lon, population]. Run: node scripts/build-cities.cjs
const fs = require("fs");
const cities = require("all-the-cities");
const MIN_POP = 3000;
const rows = cities.filter((c) => c.population >= MIN_POP)
  .sort((a, b) => b.population - a.population)
  .map((c) => [c.name, c.country, +c.loc.coordinates[1].toFixed(3), +c.loc.coordinates[0].toFixed(3), c.population]);
fs.mkdirSync("public/data", { recursive: true });
fs.writeFileSync("public/data/cities.json", JSON.stringify(rows));
console.log(rows.length, "cities,", (fs.statSync("public/data/cities.json").size / 1e6).toFixed(2), "MB");
