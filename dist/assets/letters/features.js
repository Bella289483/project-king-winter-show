// This tokenizer runs identically in the training script and in the browser.
const filler = new Set("dear heydear mori lumen elio at a an to i my this the that in of from on and but so while because with is it its be was me am im are you your he him our can could will would do did does for of very really just some about please as been how what if let why tell want get have has had lately recently keep feels feel feeling tonight".split(" "));
const fillerZH = new Set("我你他了的得地吗吧呢呀啊好想是有在很来和但也可最近个什么着一还真只多");
export function normalize(s) {
  return s.normalize("NFKC").toLowerCase().replace(/[’']/g, "").replace(/[\s]+/g, " ").trim();
}
export function features(input, voice = false) {
  const s = normalize(input);
  const f = new Map();
  const emit = (k,w=1) => f.set(k, Math.max(w, f.get(k)||0));
  const words = s.match(/[a-z]+|[\p{Script=Han}]+/gu) || [];
  for (const [i,word] of words.entries()) {
    if (/^[a-z]/.test(word)) {
      const useful = voice || !filler.has(word);
      emit("w"+word, useful ? 1.65 : .09);
      if (i && (useful || !filler.has(words[i-1]))) emit("p"+words[i-1]+" "+word, voice ? .5 : 1.12);
      if (!voice && useful && word.length >= 4) {
        for (let j=0; j+4<=word.length; j++) emit("s"+word.slice(j,j+4),.48);
      }
    } else {
      for (let j=0; j<word.length; j++) {
        emit("z"+word[j], voice || !fillerZH.has(word[j]) ? .73 : .05);
        if (j) emit("b"+word.slice(j-1,j+1),1.55);
        if (j>1 && !voice) emit("t"+word.slice(j-2,j+1),.94);
      }
    }
  }
  if (voice) {
    // Style features let a short command and a softly qualified request score differently.
    const lengths = s.split(/[.?!。！？\n]+/).map(part => (part.match(/[a-z]+|[\p{Script=Han}]/gu)||[]).length).filter(Boolean);
    const length = lengths.reduce((n,k)=>n+k,0);
    const mean = length / (lengths.length || 1);
    const bucket = (n, thresholds) => thresholds.filter(t => n >= t).length;
    emit("avg"+bucket(mean,[4,7,10,14,18]),2.6);
    emit("len"+bucket(length,[9,16,24,35,50]),2);
    if (lengths.some(n=>n<=3)) emit("short",2);
    if (/[?？]/.test(input)) emit("question",1.6);
    if (/…|\.{3}/.test(input)) emit("pause",2);
    if (/[，,]/.test(input)) emit("clause",1.3);
    if (/\b(if|unless|once|when|before|after|first|then)\b|如果|之前|先|再|之后/.test(s)) emit("condition",2);
    if (/\b(could|maybe|would|perhaps|want to|mind|like to)\b|愿意|要不要|可以|不妨/.test(s)) emit("soft",2);
    if (/[0-9]|six|eleven|点钟/.test(s)) emit("numbers",1.4);
  }
  return f;
}

// Sparse normalized vectors; unseen vocabulary cannot inflate confidence.
export function vector(f, vocabulary) {
  const xs = [];
  let norm = 0;
  for (const [k,v] of f) {
    const index = vocabulary[k];
    if (typeof index !== "number") continue;
    xs.push([index,v]);
    norm += v*v;
  }
  if (norm) for (const pair of xs) pair[1] /= Math.sqrt(norm);
  return xs;
}
export function logits(xs, weights, n) {
  const scores = new Float64Array(n);
  for (const [j,x] of xs) {
    const row = weights[j];
    for (let k=0; k<row.length; k+=2) scores[row[k]] += row[k+1]*x;
  }
  return scores;
}
