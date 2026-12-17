// Local keepsake. No camera frames, notes or uploaded images are used.
const wishes = {
  mori: ["Mori", "I saved you the corner by the fire.", "Come warm your hands."],
  lumen: ["Lumen", "The library is quiet tonight.", "I left the lamp on for you."],
  elio: ["Elio", "I got the lights working. Grab your coat.", "You’ve got to see this."]
};

export async function makeCard(id) {
  if (!Object.hasOwn(wishes, id)) throw new Error("Unknown character");
  const [name, line1, line2] = wishes[id];
  const [scene, portrait] = await Promise.all(["snowglobe-scene", id].map(async file => {
    const img = new Image();
    img.src = "assets/" + file + ".png";
    await img.decode();
    return img;
  }));
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1500;
  const ctx = canvas.getContext("2d");
  const gold = "#ebcd91", cream = "#fff5df", wine = "#7a2932";
  function line(text, font, y, color) {
    ctx.fillStyle = color;
    ctx.font = font + " Georgia, 'Times New Roman', serif";
    ctx.textAlign = "center";
    ctx.fillText(text, 600, y, 1020);
  }
  function star(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const size = i % 2 ? r * .24 : r;
      ctx.lineTo(x + Math.cos(i * Math.PI / 4) * size, y + Math.sin(i * Math.PI / 4) * size);
    }
    ctx.fill();
  }

  // Work in the original artwork's coordinates. Replace the group inside the glass
  // with a single portrait, keeping the etched rim and snowy base.
  ctx.save();
  ctx.scale(1.2, 1.2);
  ctx.translate(-322, 0);
  ctx.drawImage(scene, 0, 0, 1672, 941);
  ctx.beginPath();
  ctx.arc(822, 570, 278, 0, 2 * Math.PI);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, 333, 0, 744);
  sky.addColorStop(0, "#18305500");
  sky.addColorStop(.3, "#28496b");
  sky.addColorStop(.67, "#738eac");
  sky.addColorStop(.87, "#d3dff1");
  sky.addColorStop(.92, "#f4eae4");
  sky.addColorStop(1, "#fff2ea00");
  ctx.fillStyle = sky;
  ctx.fillRect(540, 333, 565, 411);
  const halo = ctx.createRadialGradient(822, 610, 0, 822, 610, 296);
  halo.addColorStop(0, "#ffe7b88a");
  halo.addColorStop(1, "#fff0df00");
  ctx.fillStyle = halo;
  ctx.fillRect(540, 335, 565, 405);
  for (let i = 0; i < 126; i++) {
    const x = 545 + (i * 107) % 553, y = 368 + (i * i * 71 + 53 * i) % 323;
    if (i % 12 === 1) star(x, y, 8, cream);
    else {
      ctx.fillStyle = "#fffcf6bd";
      ctx.beginPath();
      ctx.arc(x, y, 1 + (i % 4) * .52, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#46597b42";
  ctx.beginPath();
  ctx.ellipse(822, 717, 107, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  const w = 388 * portrait.naturalWidth / portrait.naturalHeight;
  ctx.drawImage(portrait, 822 - w / 2, 331, w, 388);
  ctx.restore();

  line("P R O J E C T   K I N G", "32px", 116, gold);
  line("Merry Christmas", "italic 116px", 260, cream);
  star(390, 105, 16, gold);
  star(810, 105, 16, gold);
  ctx.fillStyle = cream;
  ctx.fillRect(0, 1110, 1200, 390);
  ctx.fillStyle = wine;
  ctx.fillRect(0, 1102, 1200, 12);
  line(line1, "52px", 1222, "#392c33");
  line(line2, "52px", 1291, "#392c33");
  line(name, "italic 82px", 1410, wine);
  for (const x of [399, 801]) star(x, 1385, 14, "#ac7638");
  for (const inset of [24, 36]) {
    ctx.lineWidth = inset === 24 ? 4 : 1.5;
    ctx.strokeStyle = gold;
    ctx.strokeRect(inset, inset, 1200 - 2 * inset, 1500 - 2 * inset);
  }
  return canvas;
}
