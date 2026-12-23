/** Switch between complete PDF pages and real browser captures at the same window size. */
const scenes = [
  ["Five files · GatewayClient.cs", [
    ["Dec 15", "gateway-dec15", "Two controllers share a name. Read their folders, then follow Post from Gateway to the middle card.", "Dec15-Letter", "Dec15-A4"],
    ["Dec 19", "gateway", "The two controllers, both route names and the ruled notes area still fit on one page.", "Dec19-Letter", "Dec19-A4"],
    ["Dec 19 in color", "gateway-poster", "The five files on one 36 × 24 inch sheet. The notes area is unruled.", "Dec19-Gateway-Arch-D"]
  ]],
  ["Post and Get · 36 × 24 inches", [
    ["Dec 16 · Post", "comparison-arch-d1-old", "The line reaches the Post row.", "Dec16-Arch-D", "Dec16-Letter-Color", "Dec16-Letter-Mono"],
    ["Dec 19 · Post", "comparison-arch-d1", "Same dependency. The card positions have shifted a little.", "Dec19-Arch-D", "Dec19-Letter-Color"],
    ["Dec 16 · Get", "comparison-arch-d2-old", "The line stops at the file header. The evidence belongs to Post.", "Dec16-Arch-D"],
    ["Dec 19 · Get", "comparison-arch-d2", "Get stays separate. The file header still receives the line.", "Dec19-Arch-D"]
  ]],
  ["The two pins · 1366 × 768", [
    ["Dec 18 · Structure", "structure-dec18", "The ordinary Explorer already fitted 54 files into this narrow space. The resting connections are hidden."],
    ["Dec 19 · Structure", "../release/pins-fit", "The same folder and two pins. Forty direct paths return, but the file names are difficult to tell apart."],
    ["Dec 18 · Flow", "flow-dec18", "Switching to Flow shows the connections. The tall cards have no readable row names."],
    ["Dec 19 · Flow", "flow", "Switching to Flow in the delivered file draws 250 paths. Several different names read as force…"],
    ["Export", "flow-notice", "A0 landscape cannot fit all the references along a sheet edge."]
  ]],
  ["The two pins · physical sheets", [
    ["Structure · A0", "structure-sheets", "Four landscape sheets. The two selected files are separated by a page boundary."],
    ["Structure · Letter 19", "../printing/sheet-19", "The lines stop at the file edges level with MASK_KEEP. The file name is on another sheet."],
    ["Flow · Arch E", "flow-sheets", "Six sheets, 48 × 36 inches each. The last contains the outlines of folders and no file cards."],
    ["Flow · A0", "portrait", "Ten portrait sheets. Sheets eight through ten carry no file cards."],
    ["One path", "path", "A different question. The scan shows five imports from palette.ts at file level. The neighbours are outside this view.", "Dec19-Path-Letter", "Dec19-Path-Arch-D"]
  ]]
];
const select = document.getElementById("example");
const actions = document.getElementById("versions");
const links = document.getElementById("links");
const picture = document.getElementById("picture");
function show(index) {
  const row = scenes[select.selectedIndex][1];
  const [name, image, note, ...files] = row[index];
  picture.src = image + ".png";
  document.getElementById("full").href = picture.src;
  document.getElementById("caption").textContent = note;
  picture.alt = select.selectedOptions[0].text + " · " + name + ". " + note;
  for (const [i, button] of [...actions.children].entries()) button.setAttribute("aria-pressed", String(i === index));
  links.replaceChildren();
  for (const file of files) {
    const a = document.createElement("a");
    a.textContent = file.replace(/^Dec\d+-(Gateway-|Path-)?/, "").replaceAll("-", " ") + " PDF";
    a.href = file + ".pdf";
    links.append(a);
  }
}
function change() {
  actions.replaceChildren();
  scenes[select.selectedIndex][1].forEach(([name], index) => {
    const button = document.createElement("button");
    button.textContent = name;
    button.addEventListener("click", () => show(index));
    actions.append(button);
  });
  show(0);
}
for (const [title] of scenes) select.add(new Option(title));
select.addEventListener("change",change);
change();
