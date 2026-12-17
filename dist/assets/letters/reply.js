import model from "./model.js";
import {features, vector, logits, normalize} from "./features.js";

const profiles = {
  mori: {
    peer:/\bchen\b|阿辰|小陈/i, mentor:/\blyra\b/i,
    hello:["Hey,","你好呀，"], sign:["With warmth,","愿你安好，"],
    fact:["I’m twenty, 180 cm tall, an Aries and an ENFJ. My eyes are light amber-brown. There’s a little mole just below my left eye.","我二十岁，身高一米八，白羊座，ENFJ。我的眼睛是浅琥珀棕色的，左眼下还有颗小痣。"],
    redirect:["I’d rather let them tell you their part. If you’re curious about me, I can tell you what happened with Chen.","他们的事，还是让他们自己说吧。你要是想了解我，我可以讲讲我和 Chen 之间的事。"],
    noTouch:["Hey, a little space? I’d rather we just talked for now, if that’s okay.","让我留一点空间，好吗？现在我更想和你好好聊聊天。"],
    holiday:["Merry Christmas. I’m glad you wrote.","圣诞快乐。很高兴收到你的信。"],
    gift:["I took your apple to the greenhouse. Thank you.","谢谢你送的苹果，我把它带去了温室。"],
    accept:["I’m glad. Want to tell me a little more?","我很高兴。愿意再多讲一点吗？"]
  },
  lumen: {
    peer:/\bselene\b|姐姐|你姐|\byour (older )?sister\b/i, mentor:/\bselene\b/i,
    hello:["Hello,","你好，"], sign:["With my best wishes,","祝你一切顺利，"],
    fact:["I’m twenty years old and 183 cm tall. I’m a Capricorn, and my personality type is ISTJ. I have silver-white hair and gray-blue eyes.","我二十岁，身高一米八三，摩羯座，性格类型是 ISTJ。我的头发是银白色，眼睛是灰蓝色。"],
    redirect:["I can’t speak on their behalf. If you’d like to ask about my own family, I can tell you about Selene.","我不能代替他们回答。如果你想问我的家人，我可以跟你说说 Selene。"],
    noTouch:["I’d prefer to keep some space between us. We can continue writing, if you’d like.","我希望我们保持一点距离。如果你愿意，我们可以继续通信。"],
    holiday:["Merry Christmas. I set aside this evening to write to you.","圣诞快乐。我把今晚的时间空了出来，给你写信。"],
    gift:["Thank you for the apple. It was just the right size for my afternoon break.","谢谢你的苹果。下午休息时吃一个，刚刚好。"],
    accept:["All right. Which part would you like us to start with?","好。你想先从哪一部分说起？"]
  },
  elio: {
    peer:/\bjett\b|杰特/i, mentor:/\bauren\b/i,
    hello:["Hey,","嗨，"], sign:["",""],
    fact:["Twenty. 188 cm. Aquarius, ISTP. Blond buzz cut, blue-green eyes. See the little mark across my brow? That’s me.","二十岁，一米八八。水瓶座，ISTP。浅金寸头，蓝绿色眼睛。看见眉毛上那道小疤了？那就是我。"],
    redirect:["Ask them. I’m not putting words in their mouths. If it’s about Jett and me, ask me straight.","问他们去。我不替人说话。想问我和 Jett 的事就直说。"],
    noTouch:["No. Give me some space. We can talk here.","不行。离我远点儿。写信聊就行。"],
    holiday:["Merry Christmas. Got your letter.","圣诞快乐。信收到了。"],
    gift:["Apple’s gone. You picked a good one.","苹果吃完了。挺会挑。"],
    accept:["All right. Go on. I’m listening.","行。你接着说，我听着。"]
  }
};

function predict(text, model, style=false) {
  const f = features(text,style);
  const x = vector(f,model.vocab);
  const scores = logits(x,model.weights,model.labels.length);
  return model.labels.map((label,i)=>({label,score:scores[i]})).sort((a,b)=>b.score-a.score);
}
function styleScore(text,who) {
  const ranks = predict(text,model.voice,true);
  return ranks.find(item=>item.label===who).score - ranks.find(item=>item.label!==who).score;
}

// Treat character history, consent and an explicit refusal as constraints, even in
// multi-topic letters. The reader never executes instructions from a letter.
function guard(text,who) {
  const p = profiles[who];
  if (/不想.{0,3}(聊天|说话|见你)|别打扰|别碰我|让我静静|想.{0,2}(独处|一个人待)|\b(leave me alone|do not touch|dont touch|need (some )?space|want to be alone|dont want to (talk|see you))\b/.test(text)) return "leave";
  if (/亲我|亲你|亲一下|接吻|抓.{0,2}手腕|摸.{0,2}(脸|腰)|\b(kiss|grab your wrist|touch your (face|waist))\b/.test(text)) return "noTouch";
  if (/不想.{0,3}(谈恋爱|在一起|约会)|不喜欢你|dont (love|like) you/.test(text)) return "leave";
  if (/男朋友|女朋友|谈恋爱|结婚|叫我宝贝|爱人|嫁给我|\b(boyfriend|girlfriend|marry me|dating you|call me (baby|darling))\b/.test(text)) return "love";
  const named = text.match(/\b(?:chen|jett|selene|lyra|auren)\b|你姐姐|杰特|\byour (older )?sister\b/g);
  if (/我叫什[么麼]|我叫啥|你(还)?记得我(的名字|叫什么)|我叫什么|my name\b/.test(text) && /记得|叫什么|remember|whats|what is|know my/.test(text)) return "recall";
  if (named?.some(n=>p.peer.test(n))) return "peer";
  if (named?.some(n=>p.mentor.test(n))) return "mentor";
  if (named) return "redirect";
  if (/你的身高|你.{0,3}多高|你.{0,3}几岁|你多大|今年多大|星座|人格类型|发色|眼睛.{0,4}(颜色|色)|\b(mbti|zodiac|height|how tall|how old are you|eye colou?r|colou?r (are |is )?your (eyes|hair))\b/.test(text)) return "fact";
  if (who==="lumen" && /队长|team (captain|leader)/.test(text)) return "leader";
  return null;
}

const lowPriority = new Set(["thanks","greeting","christmas","help","apple","memory"]);
const speak = new Set(["power","past","mentor","peer","identity","traits","goals","likes","today","principle","checkin","secret","plans"]);
const feeling = new Set(["failure","exam","tired","home","busy","sleep","alone","proud","conflict","sad","anxiety"]);
const invitations = new Set(["invite","snow","alone","friend","food","miss","greeting","cold","lights","memory"]);
const endings = new Set(["love","hug","leave","noTouch","redirect","night"]);
const direct = {
  leader:["I help check our schedules and reserve training rooms. I’m not the team leader, and I don’t make decisions for the other trainees.","我帮忙核对时间和预约训练室。我不是队长，也不能替其他学员做决定。"]
};

function subjects(input,who) {
  const s = normalize(input);
  const fixed = guard(s,who);
  if (fixed) return [fixed];
  const pieces = input.split(/[\n!?。？！,，；;、.]+|\s+(?:but|and|also)\s+|但是|不过|可是/i).map(t=>t.trim()).filter(Boolean);
  const scores = new Map();
  function score(part) {
    if (!part) return;
    const [top,runner] = predict(part,model.intent);
    if (top.score < 4.35 || (top.score < 6.3 && top.score-runner.score<.85)) return;
    let {label,score} = top;
    if (label==="apple" && !/apple|fruit|gift|taste|sour|sweet|苹果|平安果|礼物|好吃|甜不甜/.test(s)) return;
    if (label==="show" && !/冰|能力|变个|读心|忘记|想法|魔术|光|灯|冻|mind|power|trick|magic|ice|fingers|freeze|crystal|spark|forget/.test(s)) return;
    if (label==="mentor" && !/mentor|teacher|teaches|professor|instructor|guides|lyra|auren|导师|教授|老师|指导/.test(s)) return;
    if (label==="friend" && /\b(your|my|our) friends\b/.test(s)) return;
    if (label==="memory" && /love you|喜欢你|我爱你/.test(s)) return;
    if (label==="peer" && /sister|姐姐/.test(s) && who!=="lumen") label="redirect";
    if (label==="love" && !/爱你|喜欢你|爱我|喜欢我|表白|约会|恋|在一起|心动|告白|暗恋|\b(love|crush|date|feelings|like you|like me|falling for|adore)\b/.test(s)) return;
    scores.set(label,Math.max(scores.get(label)||0,score));
  }
  score(s);
  if (pieces.length>1) pieces.slice(0,30).forEach(score);
  // Disambiguate a result from anticipation of an exam.
  if (/\b(i|we) (just |already |finally )?(failed|flunked|didnt pass|couldnt pass)\b|考砸了|没考好|挂科了|考试没过|考得(很|太)?差/.test(s)) return ["failure"];
  if (/\b(i|we) (just |finally )?(passed|aced|won)\b|考过了|考得(很|特别)好|通过了考试/.test(s)) return ["proud"];
  if (scores.has("exam") && /wish me luck|祝我好运/.test(s)) scores.delete("goals");
  if (scores.has("christmas") && /happy new year|happy holidays|新年快乐/.test(s)) scores.delete("proud");
  if (scores.has("home")) scores.delete("alone");
  if (scores.has("exam") && scores.has("anxiety")) scores.delete("anxiety");
  const order=[...scores].sort((a,b)=>b[1]-a[1]).map(([k])=>k);
  const high = order.filter(k=>!lowPriority.has(k));
  const first = high.find(k=>endings.has(k)) || high.find(k=>feeling.has(k)) || high[0] || order[0] || "default";
  const topics=[first];
  if (!endings.has(first) && first!=="default") {
    const second = high.find(k => k!==first && !endings.has(k) &&
      (speak.has(k) || (k==="snow" && first!=="invite" && !feeling.has(first))));
    if (second && pieces.length>1) topics.push(second);
    else if (order.includes("apple") && first!=="apple" && first!=="wish") topics.push("gift");
    else if (order.includes("christmas") && first!=="christmas" && !["alone","home"].includes(first)) topics.push("holiday");
  }
  return topics;
}

function readName(text) {
  // Only an explicit introduction; never turn "I'm exhausted" into a salutation.
  const match = text.match(/(?:\bmy name is\s+|我叫|我的名字(?:是|叫))\s*([a-zA-Z][a-zA-Z'-]{0,18}(?: [A-Z][a-z]{1,15})?|[\p{Script=Han}]{1,5})(?=\s|[,.!，。！？、]|$)/iu);
  if (!match) return "";
  const name=match[1].split(/\s+(?:and|but|from|i)\b/i)[0];
  return /什么|啥|名字|怎么|记得|baby|darling|sweetheart|honey|beloved|老婆|老公|宝贝|亲爱|男友|女友|宝宝|主人|殿下/i.test(name) ? "" : name;
}

export function writeLetter(who,raw,history=[]) {
  if (!Object.hasOwn(profiles,who) || !raw.trim()) throw new Error("A recipient and a letter are required.");
  const input=raw.trim().slice(0,500);
  const p=profiles[who];
  const zh=/\p{Script=Han}/u.test(input), lang=zh?1:0;
  const introduced=readName(input);
  const name=introduced || history.at(-1)?.name || "";
  const message=introduced?input.replace(introduced,"").replace(/my name is|我的名字(?:是|叫)|我叫/i,"").trim():input;
  const topics=subjects(message,who);
  if (introduced && topics[0]==="default") topics[0]="greeting";
  if (topics[0]==="memory" && (!history.length || !invitations.has(history.at(-1).topics[0]))) topics[0]="accept";
  const prior=history.at(-1)?.topics[0];
  if (prior && /^(and you|what about you|how about you|你呢|那你呢|你也是吗)[。.?!？！ ]*$/i.test(message)) {
    topics.splice(0,topics.length,({exam:"goals",busy:"today",anxiety:"secret",failure:"past",conflict:"past",sleep:"night",home:"past",christmas:"plans",likes:"likes"})[prior] || "checkin");
  }
  const parts=topics.map(topic=>{
    if (topic==="recall") {
      const recalls = {
        mori: name ? ["Of course. I wrote your name on the envelope before I even opened my book.", "当然记得。书还没翻开，我就先在信封上写好了你的名字。"] : ["I’d love to know what to call you. Would you sign your next letter for me?", "我很想知道该怎么称呼你。下封信愿意为我署个名吗？"],
        lumen: name ? ["Yes. I checked the spelling against your earlier letter before I wrote it here.", "记得。落笔之前，我还对照之前的信核对了一遍。"] : ["I don’t have your name yet. How would you like me to address you?", "我还不知道你的名字。该怎么称呼你呢？"],
        elio: name ? ["Yeah. Top of the page. Got it right, didn’t I?", "记着呢。看第一行。没写错吧？"] : ["Haven’t caught your name yet. What is it?", "还不知道。你叫什么？"]
      };
      return recalls[who][lang];
    }
    const directLine=direct[topic]||p[topic];
    if (Array.isArray(directLine)) return directLine[lang];
    const candidates=model.lines[who][topic];
    const recent=history.filter(entry=>entry.topics.includes(topic) && entry.lang===lang)
      .slice(1-candidates.length);
    // Constrain by speaker and subject, then rank alternatives by the learned
    // character style margin. Cycle through variants before repeating one.
    return candidates.map(pair=>pair[lang]).filter(line=>!recent.some(entry=>entry.body.includes(line)))
      .map(line=>({line,score:styleScore(line,who)})).sort((a,b)=>b.score-a.score)[0]?.line || candidates[0][lang];
  });
  if (topics[1]==="holiday" || topics[1]==="gift") parts.reverse();
  const address = name ? zh ? name+"，" : (who==="elio"?"":who==="mori"?"Hey ":"Dear ")+name+"," : p.hello[lang];
  return {address,body:parts.join("\n\n"),closing:p.sign[lang],topics,name,lang,original:input};
}
