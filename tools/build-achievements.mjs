// Writes achievements-data.js from the lists inside the games, for the achievements panel on the home page.
// Run after a game's list changes: node tools/build-achievements.mjs <petes-pretzels folder> <fly-fishing folder>
import fs from "node:fs";
const [petes, fly] = process.argv.slice(2);
function read(folder, name) {
  const src = fs.readFileSync(`${folder}/achievements.js`, "utf8").replace(/\r\n/g, "\n");
  const from = src.indexOf("[", src.indexOf(`const ${name} =`));
  const list = new Function(`return ${src.slice(from, src.indexOf("\n];", from) + 2)}`)();
  return list.map((a) => ({ id: a.id, title: a.title, desc: a.desc }));
}
const wing = [
  ["first_day", "Opening Day", "Win your first day"],
  ["combo20", "On Fire", "Serve 20 good wings in a row"],
  ["crown", "Perfect Day", "Earn a crown"],
  ["rio", "Passport", "Reach Rio (level 11)"],
  ["stars50", "Star Chef", "Collect 50 stars"],
  ["fryers4", "Full Kitchen", "Own all four fryers"],
  ["wings1000", "Wing Machine", "Serve 1,000 wings"],
  ["combo50", "Untouchable", "Serve 50 good wings in a row"],
  ["crowns10", "Royal Kitchen", "Earn 10 crowns"],
  ["poles", "Ice Cold", "Reach the South Pole (level 61)"],
  ["space", "Lift-off", "Reach the Space Station (level 81)"],
  ["moon", "Wing Hero", "Beat level 100"]
].map(([id, title, desc]) => ({ id, title, desc }));
const games = [
  { id: "pretzels", name: "Pete's Pretzels", list: read(petes, "ACHIEVEMENTS_LIST") },
  { id: "fishing", name: "Fly Fishing", list: read(fly, "FISHING_ACHIEVEMENTS") },
  { id: "wings", name: "Wing Hero", list: wing }
];
fs.writeFileSync("achievements-data.js", `/* Made by tools/build-achievements.mjs */\nwindow.ToastyyAchievements = ${JSON.stringify(games, null, 1)};\n`);
console.log(games.map((g) => `${g.name} ${g.list.length}`).join(", "));
