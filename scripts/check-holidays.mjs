import Holidays from "date-holidays";
const rows = [["DE", "NW"], ["CH", "ZH"], ["BR", "SP"]];
for (const [c, s] of rows) {
  for (const lang of ["de", "en"]) {
    const hd = new Holidays(c, s, { languages: [lang], types: ["public"] });
    const list = hd.getHolidays(2027, lang).filter((h) => h.type === "public");
    console.log(`${c}-${s} ${lang} (${list.length}):`, list.map((h) => `${h.date.slice(5, 10)} ${h.name}`).join(" | "));
  }
}
const hd = new Holidays();
console.log("countries:", Object.keys(hd.getCountries("de")).length, "DE states:", JSON.stringify(hd.getStates("DE", "de")));
console.log("BR SP name:", hd.getStates("BR", "en").SP, "CH ZH:", hd.getStates("CH", "de").ZH);
