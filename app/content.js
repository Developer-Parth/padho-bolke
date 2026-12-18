const PB_LEVELS = {
  beginner: { key: "beginner", title: "शुरुआती", short: "शुरुआती", order: 0, group: 1,
    desc: "अक्षर भी नहीं पहचान पाता।" },
  letter: { key: "letter", title: "अक्षर", short: "अक्षर", order: 1, group: 1,
    desc: "अक्षर पहचानता है, शब्द नहीं जोड़ पाता।" },
  word: { key: "word", title: "शब्द", short: "शब्द", order: 2, group: 2,
    desc: "दो-अक्षर शब्द पढ़ लेता है, वाक्य पर अटकता है।" },
  para: { key: "para", title: "अनुच्छेद (कक्षा I स्तर)", short: "अनुच्छेद", order: 3, group: 2,
    desc: "छोटा अनुच्छेद पढ़ लेता है, गति धीमी है।" },
  story: { key: "story", title: "कहानी (कक्षा II स्तर)", short: "कहानी", order: 4, group: 3,
    desc: "कहानी प्रवाह से पढ़ता है।" }
};

const PB_GROUPS = {
  1: { name: "बुनियादी", levels: ["beginner", "letter"], hint: "शुरुआती और अक्षर स्तर" },
  2: { name: "विकासशील", levels: ["word", "para"], hint: "शब्द और अनुच्छेद स्तर" },
  3: { name: "धाराप्रवाह", levels: ["story"], hint: "कहानी स्तर" }
};

const PB_LETTERS = ["क","ख","ग","च","ज","ट","ड","त","द","न","प","ब","म","र","ल","स","ह","अ","आ","इ","ई"];
const PB_WORDS = ["घर","पानी","स्कूल","किताब","बच्चे"];

const PB_ASER = {
  letters: { title: "अक्षर", level: "letter", hint: "एक-एक अक्षर पढ़ने को कहें", items: PB_LETTERS, pass: 0.8 },
  words: { title: "शब्द", level: "word", hint: "पाँच शब्द पढ़ने को कहें", items: PB_WORDS, pass: 0.8 },
  para: {
    title: "अनुच्छेद (कक्षा I स्तर)",
    level: "para",
    hint: "चार पंक्तियों का अनुच्छेद",
    pass: 0.75,
    text: "मेरा गाँव नदी के किनारे है। सुबह होते ही खेतों में काम शुरू हो जाता है। बच्चे स्कूल जाते हैं और बड़े बाज़ार। शाम को सब पेड़ के नीचे बैठकर बातें करते हैं।"
  },
  story: {
    title: "कहानी (कक्षा II स्तर)",
    level: "story",
    hint: "सात पंक्तियों की कहानी",
    pass: 0.75,
    text: "एक चिड़िया थी। वह रोज़ सुबह उठकर दाना खोजती थी। एक दिन उसे एक लाल फल मिला। चिड़िया ने सोचा, यह फल मैं अपने बच्चों को दूँगी। रास्ते में बारिश आ गई। चिड़िया ने पत्ते के नीचे आराम किया। बारिश रुकी तो वह घर लौटी। बच्चों ने फल खाया और खुश हो गए।"
  }
};

const PB_PASSAGES = [
  {
    id: "p-nadi",
    label: "नदी और गाँव",
    tag: "कक्षा 2 · अनुच्छेद",
    level: "para",
    text: "हमारे गाँव के पास एक नदी बहती है। नदी का पानी ठंडा और साफ़ है। सुबह लोग नदी पर कपड़े धोने आते हैं। बच्चे किनारे पर खेलते हैं। शाम को सूरज नदी में डूबता दिखता है।"
  },
  {
    id: "p-mela",
    label: "मेला",
    tag: "कक्षा 2 · अनुच्छेद",
    level: "para",
    text: "गाँव में हर साल मेला लगता है। मेले में झूले और मिठाई की दुकानें होती हैं। बच्चे झूले पर बैठते हैं। माँ ने मेरे लिए एक लाल गुब्बारा खरीदा। हम सब देर तक मेले में घूमते रहे।"
  },
  {
    id: "p-bag",
    label: "स्कूल का बस्ता",
    tag: "कक्षा 1 · आसान",
    level: "para",
    text: "मेरा बस्ता नीला है। इसमें किताब, कॉपी और पेन रहते हैं। मैं रोज़ सुबह बस्ता लेकर स्कूल जाता हूँ। स्कूल में मुझे नई बातें सीखना अच्छा लगता है।"
  },
  {
    id: "p-story",
    label: "कहानी: चतुर कौआ",
    tag: "कक्षा 2 · कहानी",
    level: "story",
    text: "एक कौआ प्यासा था। उसने एक घड़ा देखा। घड़े में पानी कम था। कौआ सोचने लगा कि पानी कैसे पिए। उसने पास के पत्थर उठाए और घड़े में डालने लगा। पानी ऊपर आ गया। कौए ने पानी पिया और उड़ गया।"
  },
  {
    id: "p-billi",
    label: "बिल्ली और चूहा",
    tag: "कक्षा 1 · आसान",
    level: "para",
    text: "मेरे घर में एक बिल्ली है। वह सफ़ेद और छोटी है। बिल्ली रोज़ दूध पीती है। एक दिन उसने चूहे को देखा। चूहा तेज़ भागा। बिल्ली उसके पीछे दौड़ी। चूहा अपने बिल में छिप गया।"
  },
  {
    id: "p-barsaat",
    label: "बारिश का दिन",
    tag: "कक्षा 2 · अनुच्छेद",
    level: "para",
    text: "आज सुबह से बारिश हो रही है। मैदान में पानी भर गया है। बच्चे खिड़की से बाहर देखते हैं। माँ ने गरम पकौड़े बनाए हैं। मेरा पीला छाता टूट गया है। मैं उसे ठीक करने की कोशिश कर रहा हूँ।"
  },
  {
    id: "p-lakad",
    label: "कहानी: ईमानदार लकड़हारा",
    tag: "कक्षा 2 · कहानी",
    level: "story",
    text: "एक लकड़हारा नदी के किनारे लकड़ी काट रहा था। अचानक उसकी कुल्हाड़ी पानी में गिर गई। वह बहुत दुखी हुआ। तभी एक देवता वहाँ आए। उन्होंने सोने की कुल्हाड़ी दिखाई। लकड़हारे ने कहा, यह मेरी नहीं है। फिर उन्होंने चाँदी की दिखाई। उसने वह भी नहीं ली। अंत में उसकी लोहे की कुल्हाड़ी मिली। देवता खुश हुए और उसे तीनों कुल्हाड़ियाँ दे दीं।"
  }
];

const PB_DEMO_ROWS = [
  { name: "आरती", wpm: 44, acc: 0.95, level: "story", stuck: [], seconds: 60 },
  { name: "नेहा", wpm: 47, acc: 0.97, level: "story", stuck: [], seconds: 60 },
  { name: "रोहित", wpm: 33, acc: 0.89, level: "para", stuck: ["किनारे"], seconds: 60 },
  { name: "सलमा", wpm: 26, acc: 0.78, level: "para", stuck: ["ठंडा", "दिखता"], seconds: 60 },
  { name: "विक्रम", wpm: 21, acc: 0.72, level: "word", stuck: ["सूरज", "साफ़"], seconds: 60 },
  { name: "दीपक", wpm: 17, acc: 0.63, level: "word", stuck: ["नदी", "कपड़े"], seconds: 60 },
  { name: "काजल", wpm: 12, acc: 0.51, level: "letter", stuck: ["साफ़", "खेलते"], seconds: 60 },
  { name: "इमरान", wpm: 6, acc: 0.31, level: "beginner", stuck: ["गाँव", "बहती"], seconds: 60 }
];

const PB_DEMO_CLIP = {
  label: "नमूना क्लिप · आरती (कंप्यूटर आवाज़)",
  text: "हमारे गाँव के पास एक नदी बहती है। नदी का पानी ठंडा और साफ़ है। सुबह लोग नदी पर कपड़े धोने आते हैं। बच्चे किनारे पर खेलते हैं। शाम को सूरज नदी में डूबता दिखता है।",
  stumbleAt: ["ठंडा", "कपड़े"]
};

// Original project samples, paired by difficulty with the Hindi chapter picks.
// These passages are not ASER assessment material or textbook excerpts.
const PB_PASSAGES_EN = [
  { id: "en-pond", label: "The Village Pond", tag: "Class 2 · Paragraph", level: "para",
    text: "There is a pond near our village. Ducks swim across it in the morning. Children sit on the bank after school. On sunny days, they can see the clouds in the still water." },
  { id: "en-market", label: "Market Day", tag: "Class 2 · Paragraph", level: "para",
    text: "On Saturdays a market opens by the bus stop. People bring baskets of fruit and jars of honey. My brother helps me pick six small oranges. We carry them home and share them at lunch." },
  { id: "en-box", label: "My Lunch Box", tag: "Class 1 · Easy", level: "para",
    text: "My lunch box is red. I put an egg and a bun in it. At school I sit next to my friend. We eat under a big tree." },
  { id: "en-kite", label: "The Kite in the Tree", tag: "Class 2 · Story", level: "story",
    text: "Tara ran with her kite. A gust lifted it into a tree. Tara could not reach the string. Her friend found a long stick and lifted the string off a branch. The kite fell softly into the grass, and Tara thanked her friend." },
  { id: "en-dog", label: "The Dog and the Ball", tag: "Class 1 · Easy", level: "para",
    text: "Our dog has a blue ball. I roll it on the floor. The ball goes under a chair. The dog gets down low. He pulls the ball out and brings it back to me." },
  { id: "en-wind", label: "A Windy Morning", tag: "Class 2 · Paragraph", level: "para",
    text: "The wind woke me up this morning. It blew dry leaves across the yard. My scarf slipped from the wall and caught on the gate. I went outside to fetch it. The air felt cool, so I tied it around my neck." },
  { id: "en-pots", label: "The Two Pots", tag: "Class 2 · Story", level: "story",
    text: "Asha planted two beans, one in each of two pots. She put one pot by the window and the other on a shelf. She gave both pots the same amount of water. One morning the plant on the shelf bent towards the light. Asha moved it beside the other plant. A week later both plants stood tall, and each had a new leaf." }
];
