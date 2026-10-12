// Fait évoluer l'état du simulateur MFL : une FOSA renommée, une suspendue, une nouvelle.
// Sert à éprouver la synchronisation incrémentale (PatchDate).
//   node tools/mfl-simulateur/muter.mjs [adresse]      (défaut http://localhost:4443)
const base = process.argv[2] ?? 'http://localhost:4443';
const r = await fetch(`${base}/_sim/muter`, { method: 'POST' });
console.log(await r.text());
