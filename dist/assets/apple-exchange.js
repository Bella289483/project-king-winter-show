(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const characters = {
    mori: {
      name:"Mori", prompt:"Tell me about your day. I’ll make us some tea.",
      red:"There’s a scarf in here. I knitted it a little long so we can share.",
      white:"I tucked a cinnamon biscuit inside. It’s the last one.",
      wish:["Merry Christmas. I’ve put the kettle on. You can have the first slice of apple cake.", "圣诞快乐。水已经烧上了，苹果蛋糕的第一块留给你。"]
    },
    lumen: {
      name:"Lumen", prompt:"I saved the seat by the window for you. Take your time.",
      red:"Look at the window. I left a little star in the frost for you.",
      white:"A bookmark, for the page we’ll start together tomorrow.",
      wish:["Merry Christmas. I tucked your letter between the pages of my favorite book.", "圣诞快乐。我把你的信夹进了最喜欢的那本书里。"]
    },
    elio: {
      name:"Elio", prompt:"What do you want for Christmas? I’m good at keeping secrets.",
      red:"Grab your gloves. First one to the bridge wins.",
      white:"I fixed the lights. Now come outside and count down with me.",
      wish:["Merry Christmas. The lights are working again. Look up at the window!", "圣诞快乐。灯修好了，快抬头看看窗户！"]
    }
  };
  const key = "project-king.christmas-catch.v1";
  const mailbox = new Map();
  const drafts = {mori:"", lumen:"", elio:""};
  const exchanges = {mori:[], lumen:[], elio:[]};
  const maxHistory = 20;
  let selected = "mori", hasChosen = false, page = 0, opening = 0;
  const envelope = byId("mail-envelope"), sheet = byId("letter-sheet");
  const input = byId("letter-input"), send = byId("letter-send");
  const encounter = byId("encounter"), message = byId("letter-message");
  // Gold apples can restore a heart or revive a partner. Reconstruct totals
  // from the baskets instead of deriving a win from the apple count.
  function won(result) {
    const shared=result?.mode==="hands";
    const size=result?.mode==="solo"?1:(result?.mode==="duo" || shared)?2:0;
    if (!size || result.waves!==24 || !Array.isArray(result.players) || result.players.length!==size) return false;
    // In two-hand play each basket reports the same three-heart pool.
    let apples=0, hearts=shared?result.hearts:0;
    for (const p of result.players) {
      if (!Number.isInteger(p?.hearts) || p.hearts<0 || p.hearts>3 ||
          !Number.isInteger(p.score) || p.score<0 || p.score>result.waves) return false;
      apples+=p.score;
      if (shared && p.hearts!==hearts) return false;
      if (!shared) hearts+=p.hearts;
    }
    return hearts>0 && result.hearts===hearts && result.score===apples;
  }
  function savedWin(entry) {
    if (entry.mode!==undefined || entry.waves!==undefined) return won(entry);
    // Letters unlocked in the previous 12-round version remain readable.
    return Number.isInteger(entry.score) && entry.score>=10 && entry.score<=12 && entry.hearts===entry.score-9;
  }
  function summary(entry) {
    if (!entry) return "";
    const hearts=entry.hearts+(entry.hearts===1?" heart left":" hearts left");
    if (entry.mode==="duo") return entry.score+" apples together · "+hearts;
    if (entry.mode==="hands") return entry.score+" apples in two baskets · "+hearts;
    return entry.score+" apples caught · "+hearts;
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(key)) || {};
    if (Object.hasOwn(characters,saved.selected)) { selected=saved.selected; hasChosen=true; }
    for (const who of Object.keys(characters)) {
      if (typeof saved.drafts?.[who]==="string") drafts[who]=saved.drafts[who].slice(0,500);
      if (Array.isArray(saved.exchanges?.[who])) {
        exchanges[who] = saved.exchanges[who].filter(entry =>
          Array.isArray(entry?.topics) && ["original","body","address","closing","name"].every(k=>typeof entry[k]==="string")
          && savedWin(entry)
        ).slice(-maxHistory);
      }
      if (exchanges[who].length && ["sealed","opened"].includes(saved.mail?.[who])) mailbox.set(who,saved.mail[who]);
    }
  } catch {}
  function save() {
    try {
      sessionStorage.setItem(key, JSON.stringify({selected, drafts, exchanges, mail:Object.fromEntries(mailbox)}));
    } catch { /* The in-memory round also works when storage is disabled. */ }
  }
  function go(id,focus) {
    if (location.hash !== "#"+id) {
      try { history.replaceState(null, "", "#"+id); }
      catch { location.hash=id; }
    }
    byId(id).scrollIntoView({block:"start",behavior:"instant"});
    if (focus) focus.focus({preventScroll:true});
  }
  function count() {
    send.disabled = !input.value.trim();
    byId("length").textContent = input.value.length + " / 500";
  }
  function displayLetter(index,reveal=false) {
    const history = exchanges[selected];
    const opened = mailbox.get(selected)==="opened";
    page = Math.max(0, Math.min(history.length-1,index));
    const entry = opened ? history[page] : null;
    byId("letter-date").textContent = "Christmas Day · December 25";
    byId("letter-salutation").textContent = entry?.address || "";
    byId("letter-closing").textContent = entry?.closing || "";
    byId("letter-closing").hidden = !entry?.closing;
    message.textContent = entry?.body || "";
    const ps=byId("postscript");
    ps.hidden=!entry?.postscript;
    ps.textContent=entry?.postscript || "";
    ps.lang=entry?.lang===1?"zh":"en";
    for (const id of ["letter-salutation","letter-message","letter-closing"]) byId(id).lang=entry?.lang===1?"zh":"en";
    byId("letter-sent").hidden = !entry;
    byId("letter-sent").open = false;
    byId("letter-original").textContent = entry?.original || "";
    byId("letter-history").hidden = !opened || history.length<2;
    byId("letter-position").textContent = (page+1)+" / "+history.length;
    byId("letter-earlier").disabled = !page;
    byId("letter-later").disabled = page+1>=history.length;
    if (reveal) {
      message.classList.remove("fresh-ink");
      requestAnimationFrame(()=>message.classList.add("fresh-ink"));
      go("letters",message);
    }
  }
  function render() {
    const person = characters[selected], state = mailbox.get(selected);
    const opened = state==="opened", sealed = state==="sealed";
    clearTimeout(opening); opening=0;
    envelope.classList.remove("unsealing");
    sheet.classList.remove("unfolding");
    document.querySelectorAll(".character-card").forEach(card=>{
      const current = hasChosen && card.dataset.character===selected;
      card.classList.toggle("selected",current);
      card.setAttribute("aria-pressed",String(current));
      const who = card.dataset.character;
      card.querySelector(".card-action").textContent = "Write to " + characters[who].name;
    });
    for (const id of ["gift-copy-name","letter-portrait-name","letter-signature"]) byId(id).textContent = person.name;
    for (const id of ["gift-portrait","letter-portrait"]) {
      byId(id).src="assets/"+selected+".webp"; byId(id).alt=person.name;
    }
    byId("gift-voice").textContent = person.prompt;
    updatePartner(selected);
    byId("letter-to").textContent = "Dear "+person.name+",";
    input.value = drafts[selected]; count();
    byId("letters-title").textContent = opened ? "A letter from "+person.name : sealed ? person.name+" wrote back!" : "Your Christmas mail";
    byId("envelope-view").hidden = opened;
    sheet.hidden = !opened;
    envelope.hidden = envelope.disabled = !sealed;
    envelope.setAttribute("aria-label","Open the envelope from "+person.name);
    byId("mail-from").textContent = "From "+person.name;
    const result = sealed ? exchanges[selected].at(-1) : null;
    byId("result-summary").hidden = !result;
    byId("result-summary").textContent = summary(result);
    byId("mail-caption").textContent = sealed ? (result.mode==="duo" ? "One letter for both of you. Tap the seal to open it." : "Tap the wax seal to open your Christmas letter.") :
      "Write to "+person.name+" and finish the apple game with a heart left to get a reply.";
    byId("mail-link").hidden = !!state;
    displayLetter(exchanges[selected].length-1);
  }
  document.querySelectorAll(".character-card").forEach(card=>card.addEventListener("click",()=>{
    selected=card.dataset.character; hasChosen=true;
    save(); render(); go("gift",input);
  }));
  document.querySelectorAll("[data-wish]").forEach(button=>button.addEventListener("click",()=>{
    const person=characters[selected];
    byId("encounter-image").src = "assets/"+selected+".webp";
    byId("encounter-name").textContent = person.name;
    byId("encounter-line").textContent = "“"+person[button.dataset.wish]+"”";
    encounter.showModal();
  }));
  input.addEventListener("input",()=>{ drafts[selected]=input.value; count(); save(); });
  byId("letter-compose-toggle").addEventListener("click",()=>go("gift",input));
  byId("letter-earlier").addEventListener("click",()=>displayLetter(page-1,true));
  byId("letter-later").addEventListener("click",()=>displayLetter(page+1,true));

  function makeReply(writer,who,text,result) {
    const {mode, score, hearts, waves, players}=result;
    const fallback = {original:text,lang:/\p{Script=Han}/u.test(text)?1:0,topics:["christmas"],name:"",closing:""};
    fallback.address = fallback.lang?"你好，":"Dear friend,";
    const wish = characters[who].wish[fallback.lang];
    fallback.body = wish;
    let reply;
    try { reply = writer(who,text,exchanges[who]); }
    catch { reply=fallback; }
    if (!/christmas|圣诞/i.test(reply.body) && !reply.topics.includes("leave")) {
      reply.body += "\n\n"+wish;
    }
    // One note from the chosen character, even when two people play.
    const lines = {
      mori: {
        solo:["I counted "+score+" apples. I’ll slice the sweetest one for your tea.", "我数了数，一共 "+score+" 颗苹果。挑颗最甜的，给你煮茶吧。"],
        hands:["One basket in each hand and "+score+" apples! Here, let me take those. Wrap both hands around this mug.", "一手一只篮子，竟然接了 "+score+" 颗苹果！篮子给我，快捧着这杯茶暖暖手。"],
        duo:["You two brought me "+score+" apples! I’ve set out three cups. Who wants cinnamon?", "你们俩送来了 "+score+" 颗苹果！茶杯我摆了三只。谁想加点肉桂？"]
      },
      lumen: {
        solo:["All "+score+" apples are here. I put one on your windowsill.", score+" 颗苹果都收到了。有一颗放在你的窗台上。"],
        hands:["I counted "+score+" apples. I left a mitten in each basket for your walk home.", "我数过了，一共 "+score+" 颗苹果。两只篮子里各放了一只手套，回去的路上记得戴。"],
        duo:["I counted "+score+" apples between your two baskets. I left two seats by the window this time.", "两个篮子里一共 "+score+" 颗苹果。这次，窗边的位置我留了两个。"]
      },
      elio: {
        solo:["You sent "+score+" apples. There are "+(score-1)+" left. Guess what happened.", "你送了 "+score+" 颗苹果，现在还剩 "+(score-1)+" 颗。猜猜怎么回事。"],
        hands:["You caught "+score+" apples all by yourself? I tried a basket in each hand. Got one. On my head.", "你一个人接了 "+score+" 颗苹果？我也试了试一手一只篮子。接住一颗。用脑袋接的。"],
        duo:["You two caught "+score+" apples? Fine. Hot chocolate’s on me. Race you to the café!", "你俩接住了 "+score+" 颗苹果？行，热可可我请。比比谁先跑到咖啡馆！"]
      }
    };
    const postscript = reply.topics.some(t=>["leave","noTouch","apple","gift"].includes(t)) ? "" :
      (reply.lang ? "附言　" : "P.S. ") + lines[who][mode][reply.lang];
    const baskets=players.map(({score,hearts,bestStreak})=>({score,hearts,bestStreak}));
    return {...reply, mode, score, hearts, waves, players:baskets, postscript};
  }
  byId("stationery").addEventListener("submit",event=>{
    event.preventDefault();
    const text=input.value.trim(), who=selected;
    if (!text || byId("orchard").open) { if (!text) input.focus(); return; }
    const mode=currentMode();
    let pending=true;
    hasChosen=true;
    drafts[who]=input.value;
    // A new attempt cannot use an earlier success to reveal a new reply.
    mailbox.delete(who);
    save(); render(); input.blur();
    let writer;
    import("./letters/reply.js").then(mod=>writer=mod.writeLetter).catch(()=>{});
    openOrchard({
      who, mode, name:characters[who].name,
      onWin(result) {
        if (!pending || who!==selected || result?.mode!==mode || !won(result)) return;
        pending=false;
        const history=exchanges[who];
        history.push(makeReply(writer,who,text,result));
        if (history.length>maxHistory) history.shift();
        mailbox.set(who,"sealed");
        drafts[who]="";
        save(); render(); go("letters",envelope);
      },
      onLeave() { pending=false; go("gift",input); }
    });
  });

  envelope.addEventListener("click",()=>{
    if (mailbox.get(selected)!=="sealed" || opening) return;
    const who=selected;
    function reveal() {
      if (who!==selected || mailbox.get(who)!=="sealed") return;
      mailbox.set(who,"opened"); save(); render();
      sheet.classList.add("unfolding"); go("letters",message);
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("quiet")) reveal();
    else { envelope.classList.add("unsealing"); opening=setTimeout(reveal,530); }
  });
  const keepsake = byId("keepsake");
  const previewBox = byId("card-preview");
  const download = byId("save-card");
  let cardVersion = 0;
  keepsake.addEventListener("close", () => {
    ++cardVersion;
    if (download.hasAttribute("href")) URL.revokeObjectURL(download.href);
    download.removeAttribute("href");
    download.hidden = true;
    previewBox.replaceChildren();
  });
  byId("view-card").addEventListener("click", async () => {
    if (mailbox.get(selected) !== "opened") return;
    const id = selected;
    const token = ++cardVersion;
    previewBox.textContent = "Preparing your Christmas card…";
    keepsake.showModal();
    try {
      const { makeCard } = await import("./keepsake.js");
      const canvas = await makeCard(id);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error();
      if (token !== cardVersion || !keepsake.open) return;
      const picture = new Image();
      picture.alt = "A Christmas card from " + characters[id].name;
      download.href = picture.src = URL.createObjectURL(blob);
      download.download = "Project-King-" + characters[id].name + "-Christmas.png";
      previewBox.replaceChildren(picture);
      download.hidden = false;
    } catch {
      if (token === cardVersion) previewBox.textContent = "The card couldn’t load. Close this window and try again.";
    }
  });

  window.addEventListener("hashchange",()=>{
    if (encounter.open) encounter.close();
    if (keepsake.open) keepsake.close();
  });
  render();
})();
