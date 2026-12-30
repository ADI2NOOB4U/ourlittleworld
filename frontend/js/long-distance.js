const WATCH_SITES = [
  { name: "Teleparty", tag: "Extension", url: "https://www.teleparty.com/", desc: { en: "Sync Netflix, Prime Video, Disney+, and Hulu with live group chat.", hi: "लाइव चैट के साथ Netflix, Prime Video और Disney+ एक साथ देखें।" } },
  { name: "Scener", tag: "Watch rooms", url: "https://scener.com/", desc: { en: "Virtual theater rooms with video and text chat alongside your stream.", hi: "वीडियो और टेक्स्ट चैट के साथ वर्चुअल थिएटर रूम।" } },
  { name: "Watch2Gether", tag: "No signup", url: "https://w2g.tv/", desc: { en: "Drop a YouTube or media link into a private synced room instantly.", hi: "बिना अकाउंट के तुरंत YouTube या वीडियो लिंक एक साथ देखें।" } },
  { name: "Kosmi", tag: "Screen + games", url: "https://kosmi.io/", desc: { en: "Private browser hangouts for shared screens, films, and retro games.", hi: "स्क्रीन शेयर, फ़िल्मों और रेट्रो गेम्स के लिए प्राइवेट रूम।" } },
  { name: "Rave", tag: "Mobile app", url: "https://rave.io/", desc: { en: "Watch movies and listen to playlists together right from your phone.", hi: "फ़ोन से ही फ़िल्में देखें और एक साथ गाने सुनें।" } },
];

const GAME_SITES = [
  { name: "Gartic Phone", tag: "Laughs", url: "https://garticphone.com/", desc: { en: "Telephone meets sketching — hilarious even with just two people.", hi: "ड्राइंग और गेसिंग का मज़ेदार गेम — दो लोगों के लिए भी लाजवाब।" } },
  { name: "Skribbl.io", tag: "Drawing", url: "https://skribbl.io/", desc: { en: "Quick private draw-and-guess rooms directly in any browser.", hi: "किसी भी ब्राउज़र में तुरंत प्राइवेट ड्रॉ-एंड-गेस रूम।" } },
  { name: "Board Game Arena", tag: "Classic", url: "https://boardgamearena.com/", desc: { en: "Hundreds of real board and card games playable online.", hi: "ऑनलाइन खेलने के लिए सैकड़ों क्लासिक बोर्ड और कार्ड गेम्स।" } },
  { name: "Lichess", tag: "Chess", url: "https://lichess.org/", desc: { en: "Clean, ad-free chess with instant private friend invites.", hi: "बिना विज्ञापनों के शतरंज — दोस्तों के साथ प्राइवेट मैच।" } },
  { name: "Codenames", tag: "Word game", url: "https://codenames.game/", desc: { en: "Official online word association game with shareable room links.", hi: "शेयर किए जा सकने वाले लिंक के साथ ऑफ़िशियल वर्ड गेम।" } },
  { name: "GeoGuessr", tag: "Explore", url: "https://www.geoguessr.com/", desc: { en: "Drop into random streets around the world and guess where you landed.", hi: "दुनिया की किसी भी गली में उतरकर जगह का अंदाज़ा लगाएँ।" } },
];

const BOOK_SITES = [
  { name: "Standard Ebooks", tag: "Curated", url: "https://standardebooks.org/", desc: { en: "Beautifully formatted, free classic novels with clean typography.", hi: "ख़ूबसूरत फ़ॉर्मेटिंग के साथ मुफ़्त क्लासिक किताबें।" } },
  { name: "Project Gutenberg", tag: "70,000+ books", url: "https://www.gutenberg.org/", desc: { en: "Timeless public-domain books to read a chapter together each night.", hi: "हर रात एक अध्याय साथ पढ़ने के लिए क्लासिक लाइब्रेरी।" } },
  { name: "Poetry Foundation", tag: "Poems", url: "https://www.poetryfoundation.org/", desc: { en: "Curated classic and modern poems to read aloud on video calls.", hi: "वीडियो कॉल पर पढ़ने के लिए चुनी हुई कविताएँ।" } },
  { name: "Open Library", tag: "Borrow free", url: "https://openlibrary.org/", desc: { en: "Borrow modern fiction and classics with a free library card.", hi: "फ़्री लाइब्रेरी कार्ड से नई और पुरानी किताबें पढ़ें।" } },
];

const TRUTH_DARE = {
  sweet: {
    truth: {
      en: [
        "What small habit of mine makes you smile even on tiring days?",
        "When did you first realize you genuinely looked forward to hearing from me?",
        "What is the first ordinary thing you want us to do when we're in the same city?",
        "Which memory of us plays in your head the most?",
      ],
      hi: [
        "मेरी कौन सी छोटी सी आदत थके हुए दिन में भी तुम्हारे चेहरे पर मुस्कान लाती है?",
        "तुम्हें पहली बार कब लगा कि मुझसे बात करने का इंतज़ार रहता है?",
        "एक ही शहर में होते ही सबसे पहली आम चीज़ जो तुम साथ करना चाहते हो?",
        "हमारी कौन सी याद तुम्हारे ज़ेहन में सबसे ज़्यादा घूमती है?",
      ],
    },
    dare: {
      en: [
        "Send a 15-second voice note saying one thing you rarely admit out loud.",
        "Pick the song that reminds you of me and send the link right now.",
        "Write a three-word caption that describes us right now.",
        "Send a photo of whatever view you're looking at this exact minute.",
      ],
      hi: [
        "15 सेकंड का वॉइस नोट भेजो जिसमें वह बात हो जो तुम कम कहते हो।",
        "वो गाना भेजो जो तुम्हें मेरी याद दिलाता है।",
        "तीन शब्दों में बताओ कि अभी हम क्या हैं।",
        "इस वक़्त तुम्हारे सामने जो नज़ारा है उसकी एक फ़ोटो भेजो।",
      ],
    },
  },
  playful: {
    truth: {
      en: [
        "What's the most dramatic overthinking spiral you've had waiting for a reply?",
        "Who falls asleep first on calls — be brutally honest?",
        "What's one slightly embarrassing compliment you secretly love?",
        "Which of my habits would you lovingly roast me for?",
      ],
      hi: [
        "रिप्लाई के इंतज़ार में तुमने सबसे ज़्यादा ओवरथिंकिंग कब की है?",
        "सच-सच बताओ, कॉल पर पहले कौन सोता है?",
        "कौन सी थोड़ी शर्मिंदा करने वाली तारीफ़ तुम्हें चुपके से बहुत पसंद है?",
        "मेरी कौन सी आदत पर तुम सबसे ज़्यादा मज़ाक़ उड़ाना चाहते हो?",
      ],
    },
    dare: {
      en: [
        "Do your best impression of how I say goodnight.",
        "Type a compliment using only emojis and let me guess it.",
        "Change my contact nickname for the next 24 hours and send a screenshot.",
        "Tell a 20-second story about us like a movie trailer narrator.",
      ],
      hi: [
        "मेरी तरह गुडनाइट बोलकर दिखाओ।",
        "सिर्फ़ इमोजी से मेरी तारीफ़ भेजो और मुझे पहचानने दो।",
        "अगले 24 घंटे के लिए मेरा कॉन्टैक्ट निकनेम बदलो और स्क्रीनशॉट भेजो।",
        "हमारी कहानी 20 सेकंड में मूवी ट्रेलर की तरह सुनाओ।",
      ],
    },
  },
  deep: {
    truth: {
      en: [
        "What's something you wish I understood about you without you explaining?",
        "When distance feels heaviest, what keeps you steady?",
        "What's one promise you want us to actually keep this year?",
        "What are you most proud of about how we handle being apart?",
      ],
      hi: [
        "ऐसी कौन सी बात है जो तुम चाहते हो मैं बिना बताए समझ जाऊँ?",
        "जब दूरी सबसे भारी लगती है, तो तुम्हें क्या सँभाले रखता है?",
        "इस साल हम कौन सा एक वादा सच में निभाएँ?",
        "दूरी में रहकर भी हम जिस तरह साथ हैं, उसकी कौन सी बात तुम्हें सबसे अच्छी लगती है?",
      ],
    },
    dare: {
      en: [
        "Read the last text you saved or screenshot from us out loud.",
        "Tell me one quiet fear about distance so we can carry it together.",
        "Pick a date next month and plan one uninterrupted 60-minute call night.",
        "Leave me a late-night voice note for whenever I miss you next.",
      ],
      hi: [
        "हमारी आखिरी सेव की हुई चैट या स्क्रीनशॉट ज़ोर से पढ़कर सुनाओ।",
        "दूरी को लेकर कोई एक शांत डर बताओ, ताकि हम उसे साथ सँभाल सकें।",
        "अगले महीने की एक तारीख़ चुनो जब हम 60 मिनट बिना रुके बात करेंगे।",
        "जब अगली बार याद आए, उसके लिए एक लेट-नाइट वॉइस नोट छोड़ दो।",
      ],
    },
  },
};

const QUOTES = [
  { en: "Distance means so little when someone means so much.", hi: "दूरी तब मायने नहीं रखती, जब कोई इंसान सब कुछ मायने रखता हो.", meta: "Classic" },
  { en: "In the quiet hours, you are still the first place my mind wanders.", hi: "खामोश रातों में भी मेरा ज़ेहन सबसे पहले तुम्हारी ही तरफ़ जाता है।", meta: "Night note" },
  { en: "“Faasle chahe jitne bhi hon, dil ki doori kabhi nahi hoti.”", hi: "“फ़ासले चाहे जितने भी हों, दिल की दूरी कभी नहीं होती।”", meta: "Shayari" },
  { en: "I love that we share the same moon, even on different clocks.", hi: "अच्छा लगता है कि घड़ियाँ अलग हैं, पर चाँद आज भी एक ही है।", meta: "Long distance" },
  { en: "“Intezaar tera har roz ka sukoon hai, door rehkar bhi tu sabse kareeb hai.”", hi: "“इंतज़ार तेरा हर रोज़ का सुकून है, दूर रहकर भी तू सबसे क़रीब है।”", meta: "Shayari" },
  { en: "Counting down days isn't waiting — it's keeping room ready for you.", hi: "दिन गिनना इंतज़ार नहीं है — ये तुम्हारे लिए जगह सँभाल कर रखना है।", meta: "Keepsake" },
];

const UI_COPY = {
  en: {
    backHome: "← Back to site",
    eyebrow: "Long-distance companion",
    title: "Still Together, Miles Apart",
    lead: "A quiet table of places to watch a film in sync, play a slow game, read the same chapter, or trade a late-night dare across time zones.",
    filterAll: "Everything",
    filterWatch: "Watch together",
    filterGames: "Games",
    filterBooks: "Books & poems",
    filterTd: "Truth or Dare",
    filterQuotes: "Quotes",
    watchTitle: "Watch a movie together",
    watchSub: "Synced playback rooms and shared screens for movie nights across cities.",
    gamesTitle: "Play together online",
    gamesSub: "Light browser games that need no heavy downloads and run cleanly on phones and laptops.",
    booksTitle: "Read side by side",
    booksSub: "Free, legal classic libraries and poetry archives to pick a chapter and read over voice call.",
    tdTitle: "Truth or Dare",
    tdSub: "Pick a tone and draw a card for your next call — gentle, playful, or late-night honest.",
    modeSweet: "Sweet",
    modePlayful: "Playful",
    modeDeep: "Late night",
    btnTruth: "Truth",
    btnDare: "Dare",
    btnCopy: "Copy",
    copied: "Copied",
    openSite: "Open site ↗",
    copyQuote: "Tap to copy",
    tdEmpty: "Tap Truth or Dare below to draw your first card.",
    quotesTitle: "Notes & quotes to send tonight",
    quotesSub: "Tap any line to copy it straight to your clipboard.",
    footerNote: "External sites are independent third-party services; check their privacy terms before creating an account.",
  },
  hi: {
    backHome: "← साइट पर वापस",
    eyebrow: "लॉन्ग-डिस्टेंस साथी",
    title: "दूर होकर भी साथ",
    lead: "एक साथ फ़िल्म देखने, गेम खेलने, वही किताब पढ़ने और देर रात की बातचीत के लिए चुनिंदा जगहें।",
    filterAll: "सब कुछ",
    filterWatch: "साथ देखें",
    filterGames: "गेम्स",
    filterBooks: "किताबें और कविताएँ",
    filterTd: "ट्रुथ या डेयर",
    filterQuotes: "कोट्स और शायरी",
    watchTitle: "एक साथ फ़िल्म देखें",
    watchSub: "अलग-अलग शहरों में होकर भी एक साथ मूवी नाइट के लिए सिंक रूम।",
    gamesTitle: "ऑनलाइन साथ खेलें",
    gamesSub: "हल्के ब्राउज़र गेम्स जो फ़ोन और लैपटॉप दोनों पर आसानी से चलते हैं।",
    booksTitle: "साथ-साथ पढ़ें",
    booksSub: "कॉल पर साथ पढ़ने के लिए मुफ़्त और भरोसेमंद क्लासिक किताबों की लाइब्रेरी।",
    tdTitle: "ट्रुथ या डेयर",
    tdSub: "मूड चुनें और अगली कॉल के लिए एक कार्ड निकालें।",
    modeSweet: "प्यारा",
    modePlayful: "शरारती",
    modeDeep: "देर रात",
    btnTruth: "ट्रुथ",
    btnDare: "डेयर",
    btnCopy: "कॉपी",
    copied: "कॉपी हो गया",
    openSite: "साइट खोलें ↗",
    copyQuote: "कॉपी करने के लिए टैप करें",
    tdEmpty: "पहला कार्ड निकालने के लिए नीचे ट्रुथ या डेयर दबाएँ।",
    quotesTitle: "आज रात भेजने के लिए कोट्स और शायरी",
    quotesSub: "किसी भी लाइन को कॉपी करने के लिए टैप करें।",
    footerNote: "बाहरी वेबसाइटें स्वतंत्र थर्ड-पार्टी सेवाएँ हैं; अकाउंट बनाने से पहले उनकी प्राइवेसी शर्तें देख लें।",
  },
};

let lang = (() => {
  try {
    return localStorage.getItem("olw_lang") === "hi" ? "hi" : "en";
  } catch {
    return "en";
  }
})();
let tdMode = "sweet";
let currentPrompt = "";

function makeCard(item) {
  const a = document.createElement("a");
  a.className = "ld-item";
  a.href = item.url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  const top = document.createElement("div");
  top.className = "ld-item-top";
  const name = document.createElement("strong");
  name.textContent = item.name;
  const tag = document.createElement("span");
  tag.className = "ld-item-tag";
  tag.textContent = item.tag;
  top.append(name, tag);
  const desc = document.createElement("p");
  desc.textContent = item.desc[lang];
  const cta = document.createElement("span");
  cta.className = "ld-item-cta";
  cta.textContent = UI_COPY[lang].openSite;
  a.append(top, desc, cta);
  return a;
}

function renderLists() {
  const watchEl = document.querySelector("#ld-watch-list");
  const gamesEl = document.querySelector("#ld-games-list");
  const booksEl = document.querySelector("#ld-books-list");
  const quotesEl = document.querySelector("#ld-quotes-grid");
  watchEl?.replaceChildren(...WATCH_SITES.map(makeCard));
  gamesEl?.replaceChildren(...GAME_SITES.map(makeCard));
  booksEl?.replaceChildren(...BOOK_SITES.map(makeCard));
  quotesEl?.replaceChildren(...QUOTES.map((q) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ld-quote";
    const bq = document.createElement("blockquote");
    bq.textContent = q[lang];
    const small = document.createElement("small");
    small.textContent = `${q.meta} · ${UI_COPY[lang].copyQuote}`;
    btn.append(bq, small);
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(q[lang]);
        small.textContent = `${q.meta} · ${UI_COPY[lang].copied}`;
        window.setTimeout(() => { small.textContent = `${q.meta} · ${UI_COPY[lang].copyQuote}`; }, 1400);
      } catch {}
    });
    return btn;
  }));
}

function applyCopy() {
  document.documentElement.lang = lang;
  const dict = UI_COPY[lang];
  document.querySelectorAll("[data-ld]").forEach((node) => {
    const key = node.dataset.ld;
    if (dict[key]) node.textContent = dict[key];
  });
  document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.langBtn === lang);
  });
  if (!currentPrompt) {
    const promptEl = document.querySelector("#ld-td-prompt");
    if (promptEl) promptEl.textContent = dict.tdEmpty;
  }
  renderLists();
}

function drawPrompt(kind) {
  const pool = TRUTH_DARE[tdMode]?.[kind]?.[lang] || [];
  if (!pool.length) return;
  let next = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1 && next === currentPrompt) {
    next = pool[(pool.indexOf(currentPrompt) + 1) % pool.length];
  }
  currentPrompt = next;
  const kindEl = document.querySelector("#ld-td-kind");
  const promptEl = document.querySelector("#ld-td-prompt");
  if (kindEl) kindEl.textContent = kind === "truth" ? UI_COPY[lang].btnTruth : UI_COPY[lang].btnDare;
  if (promptEl) promptEl.textContent = currentPrompt;
}

document.querySelectorAll("[data-lang-btn]").forEach((btn) => {
  btn.addEventListener("click", () => {
    lang = btn.dataset.langBtn === "hi" ? "hi" : "en";
    try { localStorage.setItem("olw_lang", lang); } catch {}
    currentPrompt = "";
    applyCopy();
  });
});

document.querySelectorAll(".ld-filter").forEach((btn) => {
  btn.addEventListener("click", () => {
    const cat = btn.dataset.filter;
    document.querySelectorAll(".ld-filter").forEach((b) => {
      const active = b === btn;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".ld-section").forEach((sec) => {
      sec.hidden = cat !== "all" && sec.dataset.category !== cat;
    });
  });
});

document.querySelectorAll(".ld-td-mode").forEach((btn) => {
  btn.addEventListener("click", () => {
    tdMode = btn.dataset.tdMode || "sweet";
    document.querySelectorAll(".ld-td-mode").forEach((b) => b.classList.toggle("is-active", b === btn));
  });
});

document.querySelector("#ld-btn-truth")?.addEventListener("click", () => drawPrompt("truth"));
document.querySelector("#ld-btn-dare")?.addEventListener("click", () => drawPrompt("dare"));
document.querySelector("#ld-btn-copy-prompt")?.addEventListener("click", async (ev) => {
  if (!currentPrompt) return;
  const btn = ev.currentTarget;
  try {
    await navigator.clipboard.writeText(currentPrompt);
    btn.textContent = UI_COPY[lang].copied;
    window.setTimeout(() => { btn.textContent = UI_COPY[lang].btnCopy; }, 1300);
  } catch {}
});

applyCopy();
