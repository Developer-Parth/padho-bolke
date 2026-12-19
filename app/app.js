(function () {
  "use strict";

  var STORE_KEY = "padho-bolke-class-v3";
  var PASSAGE_KEY = "padho-bolke-passage-v2";
  var SEED_VERSION_KEY = "padho-bolke-seed-version";
  var SEED_VERSION = 4;
  var META_KEY = "padho-bolke-class-meta";
  var ROSTER_KEY = "padho-bolke-roster-v1";
  var LANG_KEY = "padho-bolke-lang-v2";
  var DEFAULT_LANG = "en";
  /* ---------- interface language ---------- */
  // English is the first-open default. A saved choice wins; the original text
  // of recorded passages, student names and stumble words is never translated.
  var STRINGS = {
    "clip.pauseFile": { hi: "इस क्लिप को रोकें: {name}", en: "Pause {name}" },
    "player.play": { hi: "रिकॉर्डिंग चलाएँ", en: "Play recording" },
    "player.pause": { hi: "रिकॉर्डिंग रोकें", en: "Pause recording" },
    "word.hint": { hi: "किसी शब्द को दबाकर उसकी जाँच, उच्चारण और अभ्यास सूची देखें।", en: "Tap a word to review it, hear it, or add it to the practice list." },
    "word.state.correct": { hi: "सही मेल", en: "Matched" },
    "word.state.different": { hi: "अलग शब्द", en: "Different word" },
    "word.state.skip": { hi: "शब्द छूटा", en: "Skipped" },
    "word.state.repeat": { hi: "शब्द दोहराया गया", en: "Repeated" },
    "word.state.unscored": { hi: "जाँच नहीं हुई", en: "Not scored" },
    "word.note.correct": { hi: "दर्ज शब्द पाठ से मेल खाता है।", en: "The recorded word matches the passage." },
    "word.note.different": { hi: "पाठ में यह शब्द था, लेकिन दर्ज हुआ: {heard}।", en: "The passage has this word, but the recorded text has “{heard}”." },
    "word.note.skip": { hi: "इसके बाद के शब्द दर्ज हुए, लेकिन यह शब्द दर्ज नहीं हुआ।", en: "Later words were recorded, but there was no aligned word here." },
    "word.note.repeat": { hi: "दर्ज पाठ में यह शब्द एक के बाद एक आया। इससे स्कोर नहीं बदला।", en: "The same word appears twice in a row in the recorded text. This does not change the score." },
    "word.note.unscored": { hi: "इस शब्द पर निर्णय देने के लिए पर्याप्त जानकारी नहीं है।", en: "There is not enough evidence to judge this word." },
    "word.noteTapMatch": { hi: "शिक्षक ने इस शब्द को सही चिह्नित किया।", en: "The teacher marked this word as correct." },
    "word.noteTapUnmarked": { hi: "शिक्षक ने इस शब्द को सही चिह्नित नहीं किया। यह नहीं बताता कि बच्चा यहाँ अटका या शब्द छोड़ गया।", en: "The teacher did not mark this word. A tap check cannot tell if it was missed or skipped." },
    "word.tapEvidence": { hi: "यह समीक्षा शिक्षक के दबाए शब्दों पर आधारित है।", en: "This review uses the teacher’s word marks." },
    "word.typedEvidence": { hi: "यह समीक्षा शिक्षक के लिखे शब्दों पर आधारित है।", en: "This review uses the words the teacher entered." },
    "word.transcriptEvidence": { hi: "यह समीक्षा ट्रांसक्रिप्ट पर आधारित है। स्पीच सेवा खुद शब्द गलत सुन सकती है।", en: "This review uses the speech transcript. Speech recognition can mishear words." },
    "word.button": { hi: "{word}। {status}। समीक्षा खोलें।", en: "{word}. {status}. Review word." },
    "word.buttonSelected": { hi: "{word}। {status}। अभ्यास के लिए चुना गया।", en: "{word}. {status}. Selected for practice." },
    "word.speak": { hi: "उच्चारण सुनें", en: "Hear pronunciation" },
    "word.close": { hi: "शब्द की समीक्षा बंद करें", en: "Close word review" },
    "word.voiceMissing": { hi: "इस डिवाइस पर {language} की ऑफ़लाइन आवाज़ नहीं मिली। सुनने के लिए डिवाइस सेटिंग में वह आवाज़ जोड़ें।", en: "No offline {language} voice is installed on this device. Add one in your device’s speech settings to hear the word." },
    "word.voiceFailed": { hi: "ऑफ़लाइन आवाज़ यह शब्द नहीं चला सकी।", en: "The offline voice could not play this word." },
    "word.add": { hi: "अभ्यास में जोड़ें", en: "Add to practice" },
    "word.remove": { hi: "अभ्यास से हटाएँ", en: "Remove from practice" },
    "word.practiceCount": { hi: "अभ्यास सूची ({n})", en: "Practice list ({n})" },
    "word.practiceArea": { hi: "चुने हुए अभ्यास के शब्द", en: "Selected practice words" },
    "word.copy": { hi: "सूची कॉपी करें", en: "Copy list" },
    "word.copied": { hi: "अभ्यास सूची कॉपी हो गई।", en: "Practice list copied." },
    "word.copyManually": { hi: "सूची चुन ली गई है। अपने डिवाइस के कॉपी विकल्प का इस्तेमाल करें।", en: "The list is selected. Use your device’s copy command." },
    "clip.nameReviewTitle": { hi: "मिलते-जुलते नामों की जाँच करें", en: "Review matching student names" },
    "clip.nameReviewHint": { hi: "एक नाम तभी रखें जब रिकॉर्डिंग उसी बच्चे की हों। अलग बच्चे हों तो सूची में उनके नाम बदलें।", en: "Keep a shared name only if the recordings are for the same student. If they are different students, edit their names in the list." },
    "clip.nameReviewFile": { hi: "क्लिप {number}: {file}", en: "Clip {number}: {file}" },
    "clip.nameReviewRepeated": { hi: "{name} के नाम पर एक से ज़्यादा क्लिप हैं: {files}।", en: "More than one clip is named {name}: {files}." },
    "clip.nameReviewExisting": { hi: "{name} पहले से कक्षा सूची में है या उसकी जाँच सहेजी गई है: {files}।", en: "{name} is already on the class list or has saved checks: {files}." },
    "clip.nameReviewAmbiguous": { hi: "कक्षा में ये अलग नाम हैं: {existing}। इन क्लिप ({files}) के नाम ठीक वैसे ही लिखें जैसे उन्हें सहेजना है। पुराने रिकॉर्ड नहीं मिलाए जाएँगे।", en: "There are separate class records or entries for {existing}. For these clips ({files}), enter the exact names to save. Existing records will not be merged." },
    "clip.nameReviewEdit": { hi: "नाम बदलें", en: "Edit names" },
    "clip.nameReviewConfirm": { hi: "नामों की पुष्टि कर स्कोर करें", en: "Confirm names and score" },
    "capture.start": { hi: "रिकॉर्ड करें", en: "Record audio" },
    "capture.stop": { hi: "रिकॉर्डिंग रोकें", en: "Stop recording" },
    "capture.opening": { hi: "माइक खुल रहा है…", en: "Opening microphone…" },
    "capture.finishing": { hi: "रिकॉर्डिंग तैयार हो रही है…", en: "Preparing recording…" },
    "capture.elapsed": { hi: "{n} सेकंड रिकॉर्ड हुए", en: "Recorded: {n}s" },
    "capture.denied": { hi: "माइक की अनुमति नहीं मिली। ब्राउज़र में अनुमति दें या फ़ाइल चुनें।", en: "Microphone access was denied. Allow it in your browser, or upload a file." },
    "capture.failed": { hi: "रिकॉर्डिंग नहीं हो सकी। माइक जाँचें या फ़ाइल अपलोड करें।", en: "Could not record. Check your microphone or upload a file." },
    "capture.unavailable": { hi: "इस पेज पर माइक से रिकॉर्डिंग उपलब्ध नहीं है। ऑनलाइन ऐप खोलें या ऑडियो फ़ाइल चुनें।", en: "Microphone recording is unavailable here. Open the online app or upload an audio file." },
    "capture.full": { hi: "सूची में 30 क्लिप हैं। नई क्लिप जोड़ने से पहले कुछ हटाएँ।", en: "The list already has 30 clips. Remove one before adding more." },
    "capture.wait": { hi: "पहले रिकॉर्डिंग, ZIP आयात या स्कोरिंग पूरी होने दें।", en: "Finish the recording, ZIP import, or scoring first." },
    "capture.ready": { hi: "रिकॉर्डिंग जुड़ गई। सुनकर जाँचें और स्कोर करने से पहले बच्चे का नाम लिखें।", en: "Recording added. Play it back and enter the student name before scoring." },
    "capture.empty": { hi: "कोई ऑडियो रिकॉर्ड नहीं हुआ। फिर कोशिश करें।", en: "No audio was recorded. Try again." },
    "capture.tooBig": { hi: "रिकॉर्डिंग 25 MB से बड़ी है। छोटी क्लिप रिकॉर्ड करें।", en: "The recording exceeds 25 MB. Record a shorter clip." },
    "capture.filename": { hi: "रिकॉर्ड की गई क्लिप", en: "Recorded clip" },
    "capture.limit": { hi: "रिकॉर्डिंग 45 सेकंड पर अपने आप रुकेगी। स्कोर दबाने तक ऑडियो नहीं भेजा जाएगा।", en: "Recording stops at 45 seconds. Audio is sent only when you score it." },
    "zip.hint": { hi: "ZIP में हर क्लिप का नाम बच्चे के नाम पर रखें: ParthThukral.mp3 → Parth Thukral। स्कोर करने से पहले नाम जाँचें।", en: "Name each recording in the ZIP after the student: ParthThukral.mp3 → Parth Thukral. Check the names before scoring." },
    "zip.loading": { hi: "{name} से क्लिप निकाली जा रही हैं…", en: "Opening recordings in {name}…" },
    "zip.summary": { hi: "{added} क्लिप जुड़ीं, {skipped} अन्य फ़ाइलें छोड़ीं, {failed} क्लिप पढ़ी नहीं गईं, {overflow} सीमा के बाहर।", en: "{added} clips added; {skipped} other files skipped; {failed} unreadable clips; {overflow} over the limit." },
    "zip.partialCompatibility": { hi: "{added} क्लिप जुड़ीं। यह ब्राउज़र {unavailable} कंप्रेस की गई क्लिप नहीं खोल सका। ZIP खोलकर क्लिप अलग से अपलोड करें।", en: "{added} clips added. This browser could not open {unavailable} compressed clips. Unzip them and upload the audio files directly." },
    "zip.zipTooBig": { hi: "ZIP 50 MB से बड़ी है। छोटी ZIP बनाएँ या क्लिप अलग से चुनें।", en: "The ZIP is over 50 MB. Split it or upload audio files directly." },
    "zip.badZip": { hi: "ZIP नहीं खुली। उसे दोबारा बनाएँ या ऑडियो फ़ाइलें अलग से अपलोड करें।", en: "Could not open the ZIP. Recreate it or upload audio files directly." },
    "zip.zipVariant": { hi: "इस तरह की ZIP नहीं खुलती। ZIP खोलकर ऑडियो फ़ाइलें अलग से अपलोड करें।", en: "This kind of ZIP is not supported. Unzip it and upload the audio files directly." },
    "zip.zipEntries": { hi: "ZIP में 500 से ज़्यादा फ़ाइलें हैं। सिर्फ़ बच्चों की क्लिप वाली छोटी ZIP बनाएँ।", en: "The ZIP has more than 500 entries. Make a smaller ZIP of student recordings." },
    "zip.oneAtATime": { hi: "एक बार में एक ही ZIP खुलती है। बाकी ZIP बाद में जोड़ें।", en: "Only one ZIP can be opened at a time. Add the others separately." },
    "clip.unsupported_audio": { hi: "स्पीच सेवा यह ऑडियो नहीं पढ़ सकी। WAV या MP3 से कोशिश करें।", en: "The speech service could not decode this audio. Try WAV or MP3." },
    "clip.viewResult": { hi: "नतीजा देखें", en: "View result" },
    "clip.playFile": { hi: "{name} चलाएँ", en: "Play {name}" },
    "clip.removeFile": { hi: "{name} इस सूची से हटाएँ", en: "Remove {name} from this list" },
    "clip.studentNameFor": { hi: "{name} के लिए बच्चे का नाम या आईडी", en: "Student name or ID for {name}" },
    "clip.studentName": { hi: "बच्चे का नाम या आईडी", en: "Student name or ID" },
    "clip.decode": { hi: "फ़ाइल का ऑडियो पढ़ा नहीं जा सका। MP3 या PCM WAV से कोशिश करें।", en: "This file could not be decoded. Try an MP3 or PCM WAV file." },
    "clip.noSamples": { hi: "क्लिप में ऑडियो नहीं है।", en: "This clip has no audio samples." },
    "clip.browserAudio": { hi: "यह ब्राउज़र ऑडियो तैयार नहीं कर सकता। नया ब्राउज़र इस्तेमाल करें।", en: "This browser cannot prepare audio clips. Try a current browser." },
    "setup.dropAria": { hi: "ऑडियो, ZIP, PDF या TXT फ़ाइलें जोड़ें", en: "Add audio, ZIP, PDF or TXT files" },
    "clip.unsupported_language": { hi: "स्पीच सेवा ने यह पठन भाषा स्वीकार नहीं की। सुना हुआ लिखें या शब्द दबाएँ।", en: "The speech service did not accept this reading language. Use Type heard or Tap words." },
    "clip.quota_exceeded": { hi: "स्पीच सेवा की ऑडियो सीमा पूरी हो गई है। अभी सुना हुआ लिखें या शब्द दबाएँ।", en: "The speech service has reached its audio quota. For now, use Type heard or Tap words." },
    "clip.rate_limited": { hi: "अभी बहुत सारी क्लिप भेजी गई हैं। थोड़ी देर बाद फिर कोशिश करें।", en: "Too many clips were submitted. Try again later." },
    "clip.language_mismatch": { hi: "स्कोर नहीं बना: स्पीच सेवा ने सही पठन भाषा की पुष्टि नहीं की। सुना हुआ लिखें या शब्द दबाएँ।", en: "No score saved: the speech service did not confirm the correct reading language. Use Type heard or Tap words." },
    "level.beginner": { hi: "शुरुआती", en: "Beginner" },
    "level.letter": { hi: "अक्षर", en: "Letter" },
    "level.word": { hi: "शब्द", en: "Word" },
    "level.para": { hi: "अनुच्छेद", en: "Paragraph" },
    "level.story": { hi: "कहानी", en: "Story" },
    "assessment.hi": { hi: "हिंदी", en: "Hindi" },
    "assessment.en": { hi: "अंग्रेज़ी", en: "English" },
    "assessment.unknown": { hi: "भाषा दर्ज नहीं", en: "Language not recorded" },
    "assessment.custom": { hi: "अपना पाठ", en: "Custom passage" },
    "assessment.passageLabel": { hi: "ज़ोर से पढ़ने का पाठ", en: "Passage to read aloud" },
    "assessment.passageInput": { hi: "पाठ चिपकाएँ या लिखें…", en: "Paste or type a passage…" },
    "assessment.typedLabel": { hi: "बच्चे ने जो शब्द पढ़े", en: "Words the child read" },
    "assessment.focus": { hi: "{language} का अभ्यास", en: "{language} practice" },
    "assessment.plan1": { hi: "अक्षर और ध्वनि का अभ्यास", en: "Letter and sound practice" },
    "assessment.planWord": { hi: "{word} की ध्वनियाँ पहचानें", en: "Sound out {word}" },
    "assessment.planSummary": { hi: "शब्द की ध्वनियाँ अलग-अलग बोलें। फिर उन्हें जोड़कर पूरा शब्द पढ़ें।", en: "Say the sounds in the word separately. Then blend the sounds and read the whole word." },
    "assessment.planBullet": { hi: "{word} के अक्षर दिखाएँ और उनकी ध्वनियाँ बोलें।", en: "Point to the letters in {word} and say their sounds." },
    "assessment.letters": { hi: "अक्षर पहचानें, फिर ध्वनियाँ जोड़ें।", en: "Name the letters, then blend the sounds." },
    "assessment.sampleNote": { hi: "ये उदाहरण पढ़ो बोलके के लिए लिखे गए हैं। ये ASER के आधिकारिक पाठ नहीं हैं।", en: "These original practice passages are not official ASER materials." },
    "assessment.hindiSamples": { hi: "नमूना रिकॉर्ड हिंदी पठन के हैं।", en: "The sample records are Hindi reading checks." },
    "demo.badge": { hi: "डेमो: नमूना ऑडियो", en: "Demo: synthetic audio" },
    "footer.build": { hi: "बिल्ड {version}", en: "Build {version}" },
    "footer.offline": { hi: "लिखकर और शब्द दबाकर जाँच बिना इंटरनेट के भी चलती है", en: "Type heard and Tap words work offline" },
    "group.1": { hi: "बुनियादी · शुरुआती–अक्षर", en: "Foundational · Beginner–Letter" },
    "group.1short": { hi: "बुनियादी", en: "Foundational" },
    "group.2": { hi: "विकासशील · शब्द–अनुच्छेद", en: "Developing · Word–Paragraph" },
    "group.2short": { hi: "विकासशील", en: "Developing" },
    "group.3": { hi: "धाराप्रवाह · कहानी", en: "Fluent · Story" },
    "group.3short": { hi: "धाराप्रवाह", en: "Fluent" },
    "lang.label": { hi: "भाषा", en: "Language" },
 "count.words": { hi: "शब्द", en: "words" },
 "dlg.alreadyIn": { hi: "{n} पहले से कक्षा में", en: "{n} already in class" },
 "dlg.blank": { hi: "(खाली)", en: "(blank)" },
 "dlg.cancel": { hi: "रद्द करें", en: "Cancel" },
 "dlg.close": { hi: "बंद करें", en: "Close" },
 "dlg.dropSeed": { hi: "इस कक्षा के {n} नमूना छात्र हट जाएँगे। जो असली जाँचें सहेजी हैं वे बनी रहेंगी। वापस लेने पर सब लौट आएगा।", en: "The {n} fictional sample students in this class will be removed. Importing keeps any real checks already saved. Undo puts everything back." },
 "dlg.fixThese": { hi: "छोड़े गए, फ़ाइल में ठीक करें", en: "Skipped, fix these in the file" },
 "dlg.import": { hi: "आयात करें", en: "Import" },
 "dlg.importN": { hi: "{n} नाम आयात करें", en: "Import {n} names" },

 "dlg.importTitle": { hi: "कक्षा सूची आयात करें", en: "Import class list" },
 "dlg.lineReason": { hi: "पंक्ति {line}: {name} ({reason})", en: "Line {line}: {name} ({reason})" },
 "dlg.namesRead": { hi: "{name} · {n} नाम पढ़े गए", en: "{name} · {n} names read" },
 "dlg.nothingNew": { hi: "जोड़ने को कुछ नया नहीं। फ़ाइल में चिह्नित पंक्तियाँ ठीक करके फिर आयात करें।", en: "Nothing new to add. Fix the flagged rows in the file and import it again." },
 "dlg.nothingToImport": { hi: "आयात करने को कुछ नहीं", en: "Nothing to import" },
 "dlg.repeated": { hi: "{n} फ़ाइल में दोहराए गए", en: "{n} repeated in the file" },
 "dlg.skippedCount": { hi: "{n} छोड़े गए", en: "{n} skipped" },
 "dlg.toAdd": { hi: "{n} जोड़े जाएँगे", en: "{n} to add" },
 "dlg.truncated": { hi: "इस फ़ाइल में {n} पंक्तियाँ हैं। केवल पहली {max} पढ़ी गईं।", en: "That file has {n} rows. Only the first {max} were read." },
 "dlg.unchanged": { hi: "जैसे हैं वैसे", en: "Left unchanged" },
 "dlg.whyAlready": { hi: "पहले से कक्षा में", en: "already in the class" },
 "dlg.whyLong": { hi: "80 अक्षरों से लंबा", en: "longer than 80 characters" },
 "dlg.whyNoName": { hi: "इस पंक्ति में कोई नाम नहीं", en: "no name in this row" },
 "dlg.whyRepeat": { hi: "पंक्ति {line} जैसा ही नाम", en: "same name as line {line}" },
 "dlg.willAdd": { hi: "जोड़े जाएँगे", en: "Will be added" },
 "hist.acc": { hi: "{n}% शुद्धता", en: "{n}% accuracy" },
 "hist.latest": { hi: "नवीनतम", en: "latest" },
 "hist.listLabel": { hi: "सहेजी जाँचें, नई पहले", en: "Saved checks, newest first" },
 "hist.one": { hi: "{n} सहेजी जाँच · {level} · {group}", en: "{n} saved check · {level} · {group}" },
 "hist.same": { hi: "{from} से गति और शुद्धता वही है।", en: "Same words per minute and accuracy since {from}." },
 "hist.sub": { hi: "{n} सहेजी जाँच · {level} · {group}", en: "{n} saved checks · {level} · {group}" },

 "hist.trend": { hi: "{parts}, {from} से {to} तक।", en: "{parts} since {from} to {to}." },
 "hist.accShort": { hi: "शुद्धता", en: "accuracy" },
 "hist.wpm": { hi: "{n} शब्द/मिनट", en: "{n} WPM" },
 "plan.duration": { hi: "15 मिनट", en: "15 min" },
 "clip.queued": { hi: "कतार में", en: "Queued" },
 "result.meta": { hi: "{name} · {seconds} सेकंड पढ़ा", en: "{name} · {seconds} s read" },
 "result.inClass": { hi: "कक्षा में {n}", en: "{n} in class" },
 "result.backToClips": { hi: "क्लिप पर वापस", en: "Back to clips" },
 "read.sub": { hi: "{mode} · छात्र: {name}", en: "{mode} · Student: {name}" },
 "read.student": { hi: "छात्र", en: "Student" },
 "rail.target": { hi: "लक्ष्य: {n} wpm", en: "Target: {n} wpm" },
 "rail.estimated": { hi: "अनुमानित", en: "Estimated" },
 "rail.students": { hi: "{n} छात्र", en: "{n} students" },
 "sort.wpmDesc": { hi: "WPM (ज़्यादा से कम)", en: "WPM (high to low)" },
 "sort.wpmAsc": { hi: "WPM (कम से ज़्यादा)", en: "WPM (low to high)" },
 "sort.name": { hi: "नाम", en: "Name" },
 "sort.last": { hi: "पिछली जाँच", en: "Last read" },
 "rail.targetPlain": { hi: "लक्ष्य: 45 wpm", en: "Target: 45" },
 "rail.studentsZero": { hi: "0 छात्र", en: "0 students" },
 "read.title": { hi: "पठन", en: "Reading" },
 "roster.view": { hi: "देखें", en: "View" },
 "count.tappedShort": { hi: "{n} दबाए", en: "{n} tapped" },
 "flag.1": { hi: "ध्यान दें", en: "Needs attention" },
 "flag.2": { hi: "अभ्यास में", en: "Practising" },
 "flag.3": { hi: "लक्ष्य पर", en: "On target" },
 "card.deleteFor": { hi: "{name} की जाँचें हटाएँ", en: "Delete checks for {name}" },
 "foot.meta": { hi: "{n} छात्रों की जाँच हो चुकी। पढ़ो बोलके नाम और स्कोर इस ब्राउज़र में रखता है, और निर्यात या प्रिंट में कक्षा डेटा जा सकता है।", en: "{n} students checked. Padho Bolke saves names and scores in this browser. Exports and prints can include class data." },
 "count.zeroTyped": { hi: "0 शब्द लिखे", en: "0 words typed" },
 "count.zeroTapped": { hi: "0 शब्द दबाए", en: "0 words tapped" },
 "count.zeroTappedShort": { hi: "0 दबाए", en: "0 tapped" },
 "plan.durFocus": { hi: "{duration} · ज़ोर: {focus}", en: "{duration} · focus: {focus}" },
 "groupFocus.1": { hi: "अक्षर और मात्रा पहचान", en: "letter and matra recognition" },
 "groupFocus.2": { hi: "शब्द और वाक्य बहाव", en: "word and sentence flow" },
 "groupFocus.3": { hi: "कहानी की समझ", en: "story comprehension" },
 "plan.theWord": { hi: "लक्ष्य शब्द", en: "the target word" },
 "plan.andWord": { hi: " और {word}", en: " and {word}" },
 "plan.toWord": { hi: " से {word}", en: " to {word}" },
 "plan.fromWord": { hi: ", {word} से शुरू", en: ", starting from {word}" },
 "plan.b1a": { hi: "{word} के अक्षरों पर फ़्लैशकार्ड अभ्यास, फिर दो अक्षर के जोड़", en: "Flashcard drill on the letters inside {word}, then two-letter blends" },
 "plan.b1b": { hi: "{word}{second} का सामूहिक पाठ: शिक्षक पहले पढ़ें, कक्षा दोहराए", en: "Choral reading of {word}{second}, teacher leading, class echoing" },
 "plan.b1c": { hi: "हर बच्चा एक-एक पंक्ति लिखकर ज़ोर से पढ़े, शिक्षक सुनें", en: "Individual tracing and reading aloud, one line each, with the teacher listening" },
 "plan.b2a": { hi: "{word}{second} तक शब्द श्रृंखला, हर कड़ी ज़ोर से पढ़ें", en: "Word chain from {word}{second}, reading each link aloud" },
 "plan.b2b": { hi: "पाठ की जोड़ी में प्रतिध्वनि पढ़ाई, एक-एक वाक्य", en: "Paired echo reading of the passage, one sentence at a time" },
 "plan.b2c": { hi: "शिक्षक वाक्यांश के ठहराव और साँस देखें, रफ़्तार नहीं", en: "Teacher check on phrase pauses and breath, not on speed" },
 "plan.b3a": { hi: "जोड़ी में पात्रों की आवाज़ के साथ भाव से पढ़ना{word}", en: "Partnered expressive reading with character voices{word}" },
 "plan.b3b": { hi: "पाठ को तीन वाक्यों में, फिर एक वाक्य में सुनाना", en: "Retell the passage in three sentences, then in one" },
 "plan.b3c": { hi: "आखिरी पाँच मिनट ये पाठक विकासशील समूह को पढ़ाएँ", en: "These readers coach the developing group for the last five minutes" },
 "ai.chipBrowser": { hi: "ब्राउज़र की स्पीच सेवा", en: "Browser speech recognition" },
 "ai.chipKalpna": { hi: "कल्पना से क्लिप ट्रांसक्रिप्शन", en: "Kalpna clip transcription" },
 "ai.chipOffline": { hi: "लिखकर और दबाकर स्कोर: बिना इंटरनेट", en: "Typed and tap scoring: offline" },
 "ai.note": { hi: "लाइव माइक आपके ब्राउज़र की स्पीच सेवा से ऑडियो भेजता है और एक कॉपी इस टैब में रह सकती है जब तक अगली जाँच न शुरू करें या टैब बंद न करें। क्लिप स्कोर करने पर हर क्लिप के पहले 45 सेकंड पढ़ो बोलके सर्वर से कल्पना तक जाते हैं; पढ़ो बोलके सर्वर पर क्लिप नहीं रखता। पढ़ो बोलके नाम और स्कोर इस ब्राउज़र में रखता है, और निर्यात या प्रिंट में कक्षा डेटा जा सकता है।", en: "Live Mic sends audio to your browser's speech service, and a playback copy may stay in this tab until you start another check or close the tab. Scoring clips sends up to the first 45 seconds of each clip through the Padho Bolke server to Kalpna; Padho Bolke does not save clips on its server. Padho Bolke saves names and scores in this browser, and exports or prints can include class data." },
 "rem.subLine": { hi: "नवीनतम आकलन से कक्षा के लिए ठोस कदम · {n} छात्रों का आकलन", en: "Targeted classroom interventions from the latest assessment · {n} students assessed" },
 "count.students": { hi: "{n} छात्र", en: "{n} students" },
 "count.groupStudents": { hi: "{group} · {n} छात्र", en: "{group} · {n} students" },
 "letters.matra": { hi: "मात्रा: {list}", en: "Matra: {list}" },
 "letters.noMatra": { hi: "कोई मात्रा नहीं", en: "No matra" },
 "letters.conjunct": { hi: "संयुक्त अक्षर", en: "conjunct" },
 "mic.errorTitle": { hi: "लाइव माइक को पढ़ाई सुनाई नहीं दी। कोई स्कोर सहेजा नहीं गया।", en: "Live Mic couldn't pick up a reading. No score was saved." },
 "mic.errorBody": { hi: "पहले माइक्रोफ़ोन की अनुमति जाँचें, फिर इंटरनेट कनेक्शन, फिर देखें कि माइक्रोफ़ोन जुड़ा और चुना हुआ है। बिना इंटरनेट जारी रखने के लिए ऊपर से सुना हुआ लिखें या शब्द दबाएँ चुनें।", en: "Check microphone permission first, then your internet connection, then whether your microphone is connected and selected. To continue offline, choose Type heard or Tap words above." },
 "mic.offlineNote": { hi: "लाइव माइक आपके ब्राउज़र की स्पीच सेवा से ऑडियो भेजता है। एक कॉपी इस टैब में रह सकती है जब तक अगली जाँच न शुरू करें या टैब बंद न करें।", en: "Live Mic sends audio to your browser's speech service. A playback copy may stay in this tab until you start another check or close the tab." },
 "mic.privacyNote": { hi: "पढ़ो बोलके नाम और स्कोर इस ब्राउज़र में रखता है। निर्यात और प्रिंट में कक्षा डेटा जा सकता है।", en: "Padho Bolke saves names and scores in this browser. Exports and prints can include class data." },
 "clip.transcribing": { hi: "लिखा जा रहा है", en: "Transcribing" },
 "clip.retrying": { hi: "फिर कोशिश", en: "Retrying" },
 "clip.done": { hi: "हो गया", en: "Done" },
 "clip.failed": { hi: "नहीं हुआ", en: "Failed" },
 "clip.scoring": { hi: "क्लिप स्कोर हो रही हैं…", en: "Scoring clips…" },
 "clip.scoreOne": { hi: "{n} क्लिप स्कोर करें", en: "Score {n} clip" },
 "clip.scoreMany": { hi: "{n} क्लिप स्कोर करें", en: "Score {n} clips" },
 "clip.progress": { hi: "क्लिप {i} / {n} स्कोर हो रही है…", en: "Scoring clip {i} of {n}…" },
 "clip.progressTime": { hi: "क्लिप {i} / {n} · {time}", en: "Scoring clip {i} of {n} · {time}" },
 "clip.summary": { hi: "{ok} स्कोर हुईं, {bad} नहीं हुईं।", en: "{ok} scored, {bad} failed." },
 "clip.error": { hi: "यह क्लिप स्कोर नहीं हो सकी।", en: "This clip could not be scored." },
 "clip.httpFail": { hi: "ट्रांसक्रिप्शन नहीं हुआ (HTTP {code})।", en: "Transcription failed (HTTP {code})." },
 "groupChip.1": { hi: "बुनियादी (शुरुआती–अक्षर)", en: "Foundational (Beginner–Letter)" },
 "groupChip.2": { hi: "विकासशील (शब्द–अनुच्छेद)", en: "Developing (Word–Paragraph)" },
 "groupChip.3": { hi: "धाराप्रवाह (कहानी)", en: "Fluent (Story)" },
 "groupBlurb.1": { hi: "अक्षर और मात्रा पहचानने में ज़्यादा अभ्यास चाहिए", en: "Needs intensive letter and matra recognition" },
 "groupBlurb.2": { hi: "जाने-पहचाने शब्द पढ़ लेते हैं, वाक्य बहने में अटकते हैं", en: "Reads familiar words, struggling with sentence flow" },
 "groupBlurb.3": { hi: "कहानी लय और समझ के साथ पढ़ते हैं", en: "Reads stories with natural rhythm and comprehension" },
 "plan.g1summary": { hi: "अक्षरों और दो अक्षर के शब्दों के फ़्लैशकार्ड, लक्ष्य शब्द का सामूहिक पाठ, फिर हर बच्चे का लिखना और पढ़ना।", en: "Flashcards for letters and two-letter words, choral reading of the target word, then individual tracing and reading." },
 "plan.g1title": { hi: "अक्षर और मात्रा अभ्यास: {word}", en: "Letter & matra drill: {word}" },
 "plan.g1titlePlain": { hi: "अक्षर और मात्रा पहचान अभ्यास", en: "Letter & matra recognition drill" },
 "plan.g2summary": { hi: "लक्ष्य शब्द से शब्द श्रृंखला बनाएँ, पाठ की जोड़ी में प्रतिध्वनि पढ़ाई, फिर वाक्यांश के ठहराव की जाँच।", en: "Build word chains from the target word, paired echo reading of the passage, then a check on phrase-level pauses." },
 "plan.g2title": { hi: "{word} से शब्द श्रृंखला", en: "Word chaining with {word}" },
 "plan.g2titlePlain": { hi: "शब्द श्रृंखला और जोड़ी में पढ़ना", en: "Word chaining & paired reading" },
 "plan.g3summary": { hi: "जोड़ी में भाव के साथ पढ़ना, तीन वाक्यों में सुनाना, फिर ये पाठक विकासशील समूह को सिखाएँ।", en: "Partnered expressive reading with character voices, retelling in three sentences, then these readers coach the developing group." },
 "plan.g3title": { hi: "कहानी समझ और साथी सहायक", en: "Story comprehension & peer helpers" },




 "toast.addedFiles": { hi: "{n} फ़ाइल जोड़ी गई", en: "{n} file(s) added" },
 "toast.skippedFiles": { hi: "{n} फ़ाइल छोड़ी गई: ऑडियो नहीं, 25 MB से बड़ी, या 30 से ज़्यादा फ़ाइलें", en: "{n} file(s) skipped: not audio, over 25 MB, or over 30 files" },
 "card.daysAgo": { hi: "{n} दिन पहले", en: "{n}d ago" },
 "card.delete": { hi: "हटाएँ", en: "Delete" },
 "card.history": { hi: "इतिहास ({n})", en: "History ({n})" },
 "card.lastRead": { hi: "पिछली बार: {when} · शुद्धता: {acc}%", en: "Last read: {when} · Accuracy: {acc}%" },
 "card.noStumbles": { hi: "कोई अटकाव नहीं", en: "No stumbles" },
 "card.stumbled": { hi: "अटके:", en: "Stumbled:" },
 "card.today": { hi: "आज", en: "today" },
 "confirm.clear": { hi: "इस ब्राउज़र में सहेजी सभी जाँचें हटाएँ? इस टैब में वापस ले सकते हैं जब तक पेज छोड़ें या रीलोड न करें। खाली सूची रीलोड करने पर केवल नमूना छात्र आते हैं।", en: "Clear all student checks saved in this browser? You can undo in this tab until you leave or reload the page. Reloading an empty roster brings back only sample students." },
 "confirm.deleteStudent": { hi: "{name} की सभी सहेजी जाँचें इस ब्राउज़र से हटाएँ? यह वापस नहीं आएगा।", en: "Delete all saved checks for {name} in this browser? This cannot be undone." },
 "confirm.replaceDemo": { hi: "इस ब्राउज़र की कक्षा को {n} नमूना छात्रों से बदलें? इससे सहेजी सूची बदल जाएगी।", en: "Replace the class in this browser with {n} sample students? This replaces the saved roster." },
 "empty.noMatch": { hi: "इस समूह में कोई नहीं", en: "No match in this group" },
 "empty.noResult": { hi: "अभी कोई परिणाम नहीं। आकलन शुरू करें।", en: "No result yet. Start an assessment." },
 "empty.noStudents": { hi: "अभी कोई छात्र नहीं", en: "No students yet" },
 "empty.noStumbles": { hi: "अभी कोई अटका शब्द दर्ज नहीं।", en: "No stumbled words yet." },
 "empty.noStumblesInsights": { hi: "अभी कोई अटका शब्द दर्ज नहीं। पहले एक आकलन करें।", en: "No stumbled words recorded yet. Run an assessment first." },
 "roster.anonName": { hi: "छात्र #{n}", en: "Student #{n}" },
 "roster.classClearedNote": { hi: "कक्षा साफ़ की गई। इस टैब में वापस ले सकते हैं जब तक रीलोड या बंद न करें।", en: "Class cleared. Undo is available in this tab until you reload or close it." },
 "roster.emptyNote": { hi: "सूची खाली है। आप 27 नमूना छात्र वापस ला सकते हैं।", en: "The roster is empty. You can restore the 27 fictional sample students." },
 "roster.importedNote": { hi: "{n} नाम आयात हुए। इस टैब में वापस ले सकते हैं जब तक रीलोड या बंद न करें।", en: "{n} names imported. Undo is available in this tab until you reload or close it." },
 "roster.railTag": { hi: "सुझाया गया कदम", en: "Recommended intervention" },
 "roster.readingPassage": { hi: "पढ़ने का पाठ", en: "Reading passage" },
 "roster.resultCrumb": { hi: "पठन परिणाम: {name}", en: "Reading result: {name}" },
 "roster.sampleNote": { hi: "ये {n} छात्र नमूना कक्षा हैं, असली बच्चे नहीं। नई कक्षा खाली शुरू होती है: मेन्यू से कक्षा डेटा हटाएँ, या अपनी सूची आयात करें।", en: "These {n} students are a sample class, not real children. A new class starts empty: use Clear class data in the menu, or import your class list." },
 "roster.viewKanban": { hi: "देखें: समूह कानबन ({n} छात्र)", en: "View: Group kanban ({n} students)" },
 "roster.viewKanbanOne": { hi: "देखें: समूह कानबन ({n} छात्र)", en: "View: Group kanban ({n} student)" },
 "roster.viewList": { hi: "देखें: कक्षा सूची ({n} छात्र, कोई जाँच नहीं)", en: "View: class list ({n} students, none checked yet)" },
 "roster.viewNone": { hi: "देखें: समूह कानबन (0 छात्र)", en: "View: Group kanban (0 students)" },
 "toast.addName": { hi: "बच्चे का नाम भरें", en: "Add the student's name" },
 "toast.addNamePerClip": { hi: "स्कोर करने से पहले हर क्लिप के लिए नाम या आईडी भरें।", en: "Add a student name or ID for each clip before scoring." },
 "toast.audioFailed": { hi: "यह ऑडियो फ़ाइल चल नहीं सकी।", en: "This audio file could not be played." },
 "toast.checksDeleted": { hi: "{name} की सहेजी जाँचें हट गईं।", en: "Saved checks deleted for {name}." },
 "toast.classEmpty": { hi: "कक्षा खाली है", en: "Class is empty" },
 "toast.classRestored": { hi: "कक्षा वापस आ गई।", en: "Class restored." },
 "toast.csvDownloaded": { hi: "CSV डाउनलोड हो गई", en: "CSV downloaded" },
 "toast.demoLoaded": { hi: "डेमो कक्षा लोड हुई: नमूना ऑडियो, असली बच्चे नहीं", en: "Demo class loaded: synthetic audio, not real children" },
 "toast.fileUnreadable": { hi: "वह फ़ाइल पढ़ी नहीं जा सकी।", en: "Could not read that file." },
 "toast.importAdded": { hi: "कक्षा सूची में {n} नाम जुड़े।", en: "{n} names added to the class list." },
 "toast.importAddedOne": { hi: "कक्षा सूची में {n} नाम जुड़ा।", en: "{n} name added to the class list." },
 "toast.importUndone": { hi: "आयात वापस लिया गया।", en: "Import undone." },
 "toast.noPlayback": { hi: "इस रन की रिकॉर्डिंग नहीं है।", en: "Recording playback is unavailable." },
 "toast.offlineBatch": { hi: "क्लिप स्कोर करने के लिए ऑनलाइन सर्वर चाहिए। लिखकर और शब्द दबाकर जाँच बिना इंटरनेट के चलती है।", en: "Clip scoring needs the online Padho Bolke server. Type heard and Tap words work offline." },
 "toast.onePassage": { hi: "{n} और दस्तावेज़ छोड़े गए: एक बार में एक पाठ।", en: "{n} more document(s) ignored: one passage at a time." },
 "toast.pageOne": { hi: " ({n} पेज)", en: " ({n} page)" },
 "toast.pagesMany": { hi: " ({n} पेज)", en: " ({n} pages)" },
 "toast.passageFirst": { hi: "पहले पाठ चुनें या चिपकाएँ", en: "Paste or pick a passage first" },
 "toast.passageFirstDot": { hi: "पहले पाठ चुनें या चिपकाएँ।", en: "Paste or pick a passage first." },
 "toast.passageLoaded": { hi: "{name} से पाठ लोड हुआ{pages}।", en: "Passage loaded from {name}{pages}." },
 "toast.passageSelected": { hi: "पाठ चुना: {name}", en: "Passage selected: {name}" },
 "toast.pdfBroken": { hi: "उस PDF की हिंदी साफ़ नहीं निकली। कुछ लोड नहीं हुआ।", en: "That PDF's Hindi did not come out cleanly. Nothing was loaded." },
 "toast.pdfNoText": { hi: "उस PDF में स्कोर करने के लिए पाठ नहीं है।", en: "That PDF has no text to score." },
 "toast.pickPassage": { hi: "पहले पाठ चुनें", en: "Pick a passage first" },
 "toast.pressStart": { hi: "पहले पढ़ना शुरू करें दबाएँ", en: "Press Start reading first" },
 "toast.readyFor": { hi: "{name} के लिए तैयार", en: "Ready for {name}" },
 "toast.removedFromList": { hi: "कक्षा सूची से हटाया गया।", en: "Removed from the class list." },
 "toast.samplesRestored": { hi: "27 नमूना छात्र वापस आ गए।", en: "27 sample students restored." },
 "toast.savedNext": { hi: "सहेजा गया। अगला बच्चा तैयार है।", en: "Saved. Ready for the next student." },
 "toast.showingClass": { hi: "{name} दिखा रहे हैं", en: "Showing the {name}" },
 "toast.waitBatch": { hi: "मौजूदा बैच पूरा होने दें।", en: "Wait for the current batch to finish." },
 "count.readingTime": { hi: "पढ़ने का समय", en: "Reading time" },
 "count.wordsTyped": { hi: "शब्द लिखे", en: "words typed" },
 "count.wordsTapped": { hi: "शब्द दबाए", en: "words tapped" },
 "hint.voice": { hi: "बच्चे से एक मिनट तक ज़ोर से पढ़ने को कहें।", en: "Have the student read aloud for up to one minute." },
 "hint.typed": { hi: "जो शब्द सुनाई दिए और पढ़ने का समय भरें।", en: "Enter the words heard and the reading time." },
 "hint.tap": { hi: "हर सही पढ़ा गया शब्द दबाएँ।", en: "Tap each word read correctly." },
 "target.met": { hi: "लक्ष्य: {target} wpm · पूरा", en: "Target: {target} wpm · met" },
 "target.short": { hi: "लक्ष्य: {target} wpm · {short} कम", en: "Target: {target} wpm · {short} short" },
 "note.voice": { hi: "माइक से {seconds} में स्कोर किया।", en: "Scored live from the microphone over {seconds}." },
 "note.typed": { hi: "लिखे हुए पाठ से {seconds} में स्कोर किया।", en: "Scored from the typed transcript over {seconds}." },
 "note.batchTrimmed": { hi: "इस क्लिप के केवल पहले 45 सेकंड लिखे और स्कोर किए गए।", en: "Only the first 45 seconds of this clip were transcribed and scored." },
 "note.batch": { hi: "अपलोड की गई क्लिप से {seconds} में स्कोर किया।", en: "Scored from the uploaded clip over {seconds}." },
 "note.tap": { hi: "दबाए गए शब्दों से {seconds} में स्कोर किया।", en: "Scored from tapped words over {seconds}." },
 "note.noAudioLive": { hi: "सुनने के लिए ऑडियो नहीं: यह जाँच लाइव स्कोर हुई और रिकॉर्डिंग नहीं रखी गई।", en: "No audio to play: this run was scored live, and the recording was not kept." },
 "note.noAudioManual": { hi: "सुनने के लिए ऑडियो नहीं: यह जाँच लिखकर या दबाकर स्कोर हुई।", en: "No audio to play: this run was scored from typing or tapping." },
 "seconds.one": { hi: "{n} सेकंड", en: "{n} second" },
 "seconds.many": { hi: "{n} सेकंड", en: "{n} seconds" },
    "menu.clear": { hi: "कक्षा डेटा हटाएँ", en: "Clear class data" },
    "menu.csv": { hi: "कक्षा CSV डाउनलोड करें", en: "Download class CSV" },
    "menu.demo": { hi: "डेमो कक्षा लोड करें", en: "Load demo class" },
    "menu.import": { hi: "कक्षा सूची आयात करें", en: "Import class list" },
    "menu.print": { hi: "कक्षा शीट प्रिंट करें", en: "Print class sheet" },
    "nav.assessments": { hi: "आकलन", en: "Assessments" },
    "nav.insights": { hi: "निष्कर्ष", en: "Insights" },
    "nav.roster": { hi: "कक्षा सूची", en: "Class Roster" },
    "nav.search": { hi: "छात्र खोजें", en: "Search students" },
    "print.printed": { hi: "प्रिंट", en: "Printed" },
    "print.students": { hi: "छात्र", en: "students" },
    "print.title": { hi: "कक्षा समूह और अनाम सूची", en: "Class Groups & Anonymized Roster" },
    "read.cancel": { hi: "रद्द करें", en: "Cancel" },
    "read.crumb": { hi: "पठन परिणाम", en: "Reading assignment" },
    "read.crumbNow": { hi: "लाइव पठन", en: "Live reading" },
    "read.micOff": { hi: "माइक बंद", en: "Mic off" },
    "read.passage": { hi: "पाठ", en: "Passage" },
    "read.score": { hi: "पढ़ाई स्कोर करें", en: "Score reading" },
    "read.seconds": { hi: "बच्चे ने कितने सेकंड पढ़ा", en: "Seconds the child read" },
    "read.start": { hi: "पढ़ना शुरू करें", en: "Start reading" },
    "read.stop": { hi: "रोकें और स्कोर करें", en: "Stop and score" },
    "read.tabTap": { hi: "शब्द दबाएँ", en: "Tap words" },
    "read.tabTyped": { hi: "सुना हुआ लिखें", en: "Type heard" },
    "read.tabVoice": { hi: "लाइव माइक", en: "Live Mic" },
    "read.tapHint": { hi: "हर वह शब्द दबाएँ जो बच्चे ने सही पढ़ा। दोबारा दबाने पर हट जाएगा।", en: "Tap each word the child read correctly. Tap again to undo." },
    "read.typedPlaceholder": { hi: "जो शब्द सुनाई दिए वे लिखें…", en: "Type the words you heard…" },
    "rem.ai": { hi: "ज़िम्मेदार AI और गोपनीयता", en: "Responsible AI & privacy disclosure" },
    "rem.crumb": { hi: "सुधार और कार्य योजना", en: "Remediation & Action Plan" },
    "rem.local": { hi: "स्थानीय · कोई खाता नहीं", en: "Local-first · no accounts" },
    "rem.plan": { hi: "कल की 15 मिनट की कक्षा योजना", en: "Tomorrow's 15-minute classroom plan" },
    "rem.planSub": { hi: "हर समूह के लिए एक अभ्यास, कुल 15 मिनट।", en: "One drill per group, 15 minutes total." },
    "rem.sub": { hi: "नवीनतम आकलन से कक्षा के लिए ठोस कदम।", en: "Targeted classroom interventions from the latest assessment." },
    "rem.title": { hi: "कल की 15 मिनट की सुधार योजना", en: "Tomorrow's 15-minute remediation plan" },
    "rem.topWords": { hi: "कक्षा में सबसे ज़्यादा अटके 5 शब्द", en: "Top 5 stumbled words across the class" },
    "rem.topWordsSub": { hi: "पूरी कक्षा में आवृत्ति और अक्षर विश्लेषण", en: "Class-wide frequency and letter breakdown" },
    "result.aserLevel": { hi: "ASER स्तर", en: "ASER level" },
    "result.classFrequency": { hi: "पूरी कक्षा में कितनी बार", en: "Class-wide frequency" },
    "result.classGroups": { hi: "कक्षा समूह", en: "Class groups" },
    "result.estimated": { hi: "अनुमानित", en: "Estimated" },
    "result.hesitations": { hi: "झिझक और ग़लतियाँ", en: "Hesitations & errors" },
    "result.newAssessment": { hi: "नया आकलन", en: "New assessment" },
    "result.saveNext": { hi: "सहेजें और अगला बच्चा", en: "Save & next student" },
    "result.stumbled": { hi: "अटके शब्द", en: "Stumbled words" },
    "result.topWords": { hi: "सबसे ज़्यादा अटके 5 शब्द", en: "Top 5 stumbled words" },
    "result.viewGuide": { hi: "गतिविधि देखें", en: "View activity guide" },
    "result.wordsPerMinute": { hi: "प्रति मिनट शब्द", en: "Words per minute" },
    "roster.import": { hi: "कक्षा सूची आयात करें", en: "Import class list" },
    "roster.notYet": { hi: "अभी जाँच नहीं हुई", en: "Not yet assessed" },
    "roster.notYetSub": { hi: "कक्षा सूची में है, कोई जाँच सहेजी नहीं गई। शुरू करने के लिए नाम दबाएँ।", en: "On the class list, with no check saved yet. Tap a name to start one." },
    "roster.print": { hi: "प्रिंट / समूह शीट", en: "Print / Export group sheet" },
    "roster.privacyOff": { hi: "गोपनीयता: असली नाम", en: "Privacy Mode: Real names" },
    "roster.privacyOn": { hi: "गोपनीयता: अनाम आईडी", en: "Privacy Mode: Anonymized IDs" },
    "roster.restoreSamples": { hi: "27 नमूना छात्र वापस लाएँ", en: "Restore 27 sample students" },
    "roster.searchPlaceholder": { hi: "छात्र खोजें…", en: "Search students…" },
    "roster.sort": { hi: "क्रम", en: "Sort" },
    "roster.title": { hi: "कक्षा समूह और अनाम सूची", en: "Class Groups & Anonymized Roster" },
    "roster.undoClear": { hi: "साफ़ करना वापस लें", en: "Undo clear" },
    "roster.undoImport": { hi: "आयात वापस लें", en: "Undo import" },
    "setup.batchNote": { hi: "एक क्लिप को स्कोर होने में लगभग एक मिनट तक लग सकता है। क्लिप एक के बाद एक स्कोर होती हैं।", en: "Scoring a clip can take up to about a minute. Clips are scored one at a time." },
    "setup.card1": { hi: "1. पढ़ने का पाठ चिपकाएँ या चुनें", en: "1. Paste or pick a reading passage" },
    "setup.card1sub": { hi: "जो पाठ बच्चा ज़ोर से पढ़ेगा, या तैयार अध्याय।", en: "The passage the student reads aloud, or a ready chapter." },
    "setup.card2": { hi: "2. बच्चों की ऑडियो क्लिप जोड़ें", en: "2. Add student audio clips" },
    "setup.card2sub": { hi: "हर जाँच के लिए एक क्लिप। बैच की सभी क्लिप में वही पाठ रहेगा।", en: "Add one clip per check. Use the same passage for every clip in the batch." },
    "setup.clipPrivacy": { hi: "क्लिप स्कोर करने पर हर क्लिप के पहले 45 सेकंड पढ़ो बोलके सर्वर से कल्पना तक जाते हैं। पढ़ो बोलके सर्वर पर क्लिप नहीं रखता। केवल वही ऑडियो अपलोड करें जिसे साझा करने की अनुमति हो।", en: "Scoring clips sends up to the first 45 seconds of each clip through the Padho Bolke server to Kalpna for transcription. Padho Bolke does not save clips on its server. Only upload audio you have permission to share." },
    "setup.crumb": { hi: "आकलन", en: "Assessments" },
    "setup.crumbNow": { hi: "तैयारी और बैच अपलोड", en: "Setup & Batch Upload" },
    "setup.dropSub": { hi: "ऑडियो, ZIP, PDF या TXT · 30 क्लिप तक · हर क्लिप 25 MB तक", en: "Audio, ZIP, PDF or TXT · up to 30 clips · 25 MB per clip" },
    "setup.dropTitle": { hi: "फ़ाइल यहाँ छोड़ें, या <span class=\"linkish\">फ़ाइल चुनें</span>", en: "Drop files here, or <span class=\"linkish\">browse files</span>" },
    "setup.liveMic": { hi: "लाइव माइक", en: "Use Live Mic" },
    "setup.quick": { hi: "तैयार अध्याय", en: "Quick chapter picks" },
    "setup.scoreClips": { hi: "क्लिप स्कोर करें", en: "Score clips" },
    "setup.start": { hi: "आकलन शुरू करें", en: "Start assessment" },
    "setup.studentLabel": { hi: "अभी पढ़ रहा बच्चा (बिना अपलोड)", en: "Student reading now (without an upload)" },
    "setup.studentPlaceholder": { hi: "नाम या आईडी", en: "Name or ID" },
    "setup.sub": { hi: "पढ़ने का पाठ तैयार करें और मौखिक पठन आकलन शुरू करें।", en: "Prepare a reading passage and start an oral reading assessment." },
    "setup.title": { hi: "तैयारी और बैच अपलोड", en: "Setup & Batch Upload" },
    "teacher.role": { hi: "शिक्षक", en: "Teacher" },
  };

  var TARGET_WPM = 45;
  var MAX_CLIPS = 30;
  var MAX_CLIP_BYTES = 25 * 1024 * 1024;
  var READING_RATE = 105;
  var CLIP_SECONDS = 45;
  var CLIP_SAMPLE_RATE = 16000;
  var MIC_PRIVACY = "Live Mic sends audio to your browser's speech service. A playback copy may stay in this tab until you start another check or close the tab.";
  var CLIP_PRIVACY = "Scoring clips sends up to the first 45 seconds of each clip through the Padho Bolke server to Kalpna for transcription. Padho Bolke does not save clips on its server. Only upload audio you have permission to share.";
  var CLASS_PRIVACY = "Padho Bolke saves names and scores in this browser. Exports and prints can include class data.";
  // Read back from storage before the rest of the file runs, so it is declared
  // here rather than beside the labels that use it.
  var KNOWN_MODES = { voice: 1, typed: 1, tap: 1, batch: 1, seed: 1, demo: 1 };

  var state = {
    view: "setup",
    passage: null,
    result: null,
    classRows: loadClass(),
    roster: loadRoster(),
    importUndo: null,
    importPlan: null,
    session: null,
    mode: "voice",
    clips: [],
    batchRunning: false,
    batchCapture: null,
    zipLoading: false,
    nameReviewSignature: "",
    batchInputMessage: null,
    clearUndo: null,
    studentName: "",
    anonymized: true,
    sort: "wpm-desc",
    search: "",
    lang: loadLang(),
    className: "Class 5A",
    language: "Hindi",
    demo: false,
    recorder: null,
    recordUrl: null,
    recordPeaks: null,
    audioEl: null,
    playing: false
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  // Motion is optional: motion.js is a separate file and the app is complete
  // without it, so every call here is guarded.
  function motion() { return window.PBMotion || null; }

  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove("is-on"); }, 2600);
  }

  // Everything below is read back from localStorage, which anyone with the
  // device can edit. Rows are rebuilt field by field: unknown keys are dropped,
  // text is stripped of control characters and capped, numbers are clamped,
  // and a level that is not one of ours is recomputed instead of trusted.
  function hasOwn(obj, key) {
    return typeof key === "string" && Object.prototype.hasOwnProperty.call(obj, key);
  }
  function cleanText(value, max) {
    var text = String(value == null ? "" : value)
      .replace(/[\u0000-\u001f\u007f]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return text.length > max ? text.slice(0, max) : text;
  }
  function clampNumber(value, min, max, fallback) {
    var n = Number(value);
    if (!isFinite(n)) return fallback;
    return n < min ? min : n > max ? max : n;
  }
  function sanitizeRow(row) {
    if (!row || typeof row !== "object") return null;
    var name = cleanText(row.name, 80);
    if (!name) return null;
    var wpm = clampNumber(row.wpm, 0, 400, 0);
    var acc = clampNumber(row.acc, 0, 1, 0);
    var level = hasOwn(PB_LEVELS, row.level) ? row.level : inferLevel(acc, wpm, 99);
    var stuck = Array.isArray(row.stuck)
      ? row.stuck.filter(function (w) { return typeof w === "string"; })
        .map(function (w) { return cleanText(w, 40); }).filter(Boolean).slice(0, 24)
      : [];
    return {
      name: name,
      wpm: Math.round(wpm * 100) / 100,
      acc: acc,
      level: level,
      group: PB_LEVELS[level].group,
      stuck: stuck,
      coverage: clampNumber(row.coverage, 0, 1, 0),
      mode: hasOwn(KNOWN_MODES, row.mode) ? row.mode : "",
      passage: cleanText(row.passage, 120),
      passageText: typeof row.passageText === "string" ? row.passageText : "",
      language: recordLanguage(row),
      seconds: clampNumber(row.seconds, 0, 600, 60),
      ts: clampNumber(row.ts, 1, 4102444800000, Date.now()),
      seeded: row.seeded === true,
      demo: row.demo === true
    };
  }
  function loadClass() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var rows = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(rows)) return [];
      return rows.map(sanitizeRow).filter(function (r) { return r !== null; });
    } catch (e) { return []; }
  }
  function saveClass() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.classRows)); } catch (e) {}
  }
  function savePassage() {
    try {
      if (state.passage) localStorage.setItem(PASSAGE_KEY, JSON.stringify(state.passage));
    } catch (e) {}
  }
  function passageSet(lang) {
    return lang === "en" && typeof PB_PASSAGES_EN !== "undefined" ? PB_PASSAGES_EN : PB_PASSAGES;
  }
  function samplePosition(passage) {
    if (!passage) return -1;
    // Both ID and text must match: changed text is the teacher's own work.
    var isMatch = function (p) { return p.id === passage.id && p.text === passage.text; };
    return Math.max(passageSet("hi").findIndex(isMatch), passageSet("en").findIndex(isMatch));
  }
  function switchSamplePassage() {
    var position = samplePosition(state.passage);
    if (state.passage && position < 0) return;
    var sample = passageSet(state.lang)[Math.max(0, position)];
    if (!sample) return;
    state.passage = Object.assign({}, sample, { language: state.lang });
    savePassage();
  }
  function passageLanguage(passage) {
    if (passage && (passage.language === "hi" || passage.language === "en")) return passage.language;
    return identifyPassageLanguage(passage && passage.text, state.lang);
  }
  function identifyPassageLanguage(text, fallback) {
    var value = String(text || "");
    var hindi = (value.match(/[\u0904-\u0939]/g) || []).length;
    var english = (value.match(/[a-z]/gi) || []).length;
    return hindi === english ? fallback : hindi > english ? "hi" : "en";
  }
  function recordLanguage(row) {
    if (row.language === "en" || row.language === "hi") return row.language;
    if (row.seeded || row.demo || row.mode === "seed" || row.mode === "demo") return "hi";
    if (row.passageText) return identifyPassageLanguage(row.passageText, "unknown");
    if (PB_PASSAGES.some(function (p) { return p.label === row.passage; })) return "hi";
    return "unknown";
  }
  function levelName(level) { return t("level." + level); }
  function assessmentLanguageLabel(lang) { return t("assessment." + lang); }
  function restorePassage() {
    try {
      var raw = localStorage.getItem(PASSAGE_KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        if (saved && typeof saved.text === "string") state.passage = saved;
      }
    } catch (e) {}
    if (state.passage && samplePosition(state.passage) < 0) {
      state.passage.language = passageLanguage(state.passage);
      savePassage();
    } else switchSamplePassage();
  }
  function saveMeta() {
    try {
      localStorage.setItem(META_KEY, JSON.stringify({ className: state.className, language: state.language }));
    } catch (e) {}
  }
  function restoreMeta() {
    try {
      var raw = localStorage.getItem(META_KEY);
      if (!raw) return;
      var m = JSON.parse(raw);
      if (m && m.className) state.className = m.className;
      if (m && m.language) state.language = m.language;
    } catch (e) {}
  }

  /* ---------- language ---------- */
  function loadLang() {
    try {
      var stored = localStorage.getItem(LANG_KEY);
      if (stored === "hi" || stored === "en") return stored;
    } catch (e) {}
    return DEFAULT_LANG;
  }
  function saveLang() {
    try { localStorage.setItem(LANG_KEY, state.lang); } catch (e) {}
  }
  // {name}-style placeholders, because Hindi word order is not English word
  // order: "over {seconds} seconds" cannot be built by gluing strings together.
  function t(key, vars) {
    var entry = STRINGS[key];
    var text = entry ? (entry[state.lang] || entry[DEFAULT_LANG] || key) : key;
    if (!vars) return text;
    return String(text).replace(/\{(\w+)\}/g, function (whole, name) {
      return vars[name] == null ? whole : String(vars[name]);
    });
  }

  // Static text carries data-i18n, data-i18n-html (for a string with markup),
  // data-i18n-placeholder and data-i18n-aria. Everything generated by the app
  // asks for its own strings, so nothing is translated twice.
  function applyStatic() {
    document.documentElement.lang = state.lang;
    var buildNode = $("#build-marker");
    if (buildNode) buildNode.textContent = t("footer.build", { version: window.PB_BUILD || "dev" });
    var micNote = $("#mic-note");
    if (micNote) micNote.textContent = t("mic.offlineNote");
    $$("[data-i18n]").forEach(function (node) {
      node.textContent = t(node.getAttribute("data-i18n"));
    });
    $$("[data-i18n-html]").forEach(function (node) {
      node.innerHTML = t(node.getAttribute("data-i18n-html"));
    });
    $$("[data-i18n-placeholder]").forEach(function (node) {
      node.setAttribute("placeholder", t(node.getAttribute("data-i18n-placeholder")));
    });
    $$("[data-i18n-aria]").forEach(function (node) {
      node.setAttribute("aria-label", t(node.getAttribute("data-i18n-aria")));
    });
    renderBatchCapture();
    renderBatchNameReview(pendingClips());
    var picker = document.getElementById("lang-select");
    if (picker) picker.value = state.lang;
    var dropSub = document.querySelector("#drop .drop-sub");
    if (dropSub) dropSub.textContent = t("setup.dropSub");
    var demoBadge = document.getElementById("demo-badge");
    if (demoBadge) demoBadge.innerHTML = '<span class="demo-dot" aria-hidden="true"></span>' + t("demo.badge");
  }

  // Switching language must not lose work in progress: a typed transcript, a
  // half-built batch, the chosen passage, the student on the form.
  function setLang(lang) {
    if (lang !== "hi" && lang !== "en") return;
    state.lang = lang;
    if (state.view !== "read" && !state.batchRunning) switchSamplePassage();
    saveLang();
    applyStatic();
    if (state.batchRunning) { renderChrome(); return; }
    if (state.view === "setup") renderSetup();
    else if (state.view === "roster") renderRoster();
    else if (state.view === "remediation") renderRemediation();
    else if (state.view === "result") renderResult();
    else if (state.view === "read" && !state.session) renderRead();
    else if (state.view === "read") {
      // mid-reading: only the labels, never the passage or the taps
      renderReadLabels();
    }
    renderChrome();
  }

  function buildLangPicker() {
    var host = document.querySelector(".topbar-right");
    if (!host || document.getElementById("lang-select")) return;
    var wrap = document.createElement("label");
    wrap.className = "lang-picker";
    var select = document.createElement("select");
    select.id = "lang-select";
    select.setAttribute("data-i18n-aria", "lang.label");
    select.setAttribute("aria-label", t("lang.label"));
    // Language choices use their own names, even when the interface changes.
    [["hi", "हिंदी"], ["en", "English"]].forEach(function (pair) {
      var option = document.createElement("option");
      option.value = pair[0];
      option.lang = pair[0];
      option.textContent = pair[1];
      select.appendChild(option);
    });
    select.value = state.lang;
    select.addEventListener("change", function () {
      setLang(select.value);
      select.focus();
    });
    wrap.appendChild(select);
    host.insertBefore(wrap, host.firstChild);
  }

  function loadRoster() {
    try {
      var raw = localStorage.getItem(ROSTER_KEY);
      var list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return [];
      var seen = Object.create(null);
      return list.filter(function (n) {
        if (typeof n !== "string") return false;
        var key = normalizeNameKey(n);
        if (!key || seen[key]) return false;
        seen[key] = true;
        return true;
      }).map(function (n) { return cleanText(n, 80); });
    } catch (e) { return []; }
  }
  function saveRoster() {
    try { localStorage.setItem(ROSTER_KEY, JSON.stringify(state.roster)); } catch (e) {}
  }
  function normalizeNameKey(name) {
    return String(name == null ? "" : name).replace(/[\u200b-\u200f\u2060\ufeff]/g, "")
      .replace(/\s+/g, " ").trim().toLowerCase();
  }
  // The class list and the saved checks are stored apart, so a name can be on
  // the list before the child has been assessed. Display order: list first.
  function rosterNames() {
    var seen = Object.create(null);
    var out = [];
    state.roster.forEach(function (n) {
      var key = normalizeNameKey(n);
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(String(n).replace(/\s+/g, " ").trim());
    });
    state.classRows.forEach(function (r) {
      if (!r || !r.name) return;
      var key = normalizeNameKey(r.name);
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(r.name);
    });
    return out;
  }

  function countWords(text) {
    var t = String(text || "").trim();
    if (!t) return 0;
    return t.split(/\s+/).filter(function (w) { return w.length; }).length;
  }
  function readingClock(words) {
    var sec = Math.round(words / READING_RATE * 60);
    var m = Math.floor(sec / 60), r = sec % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  function formatClock(sec) {
    var s = Math.max(0, Math.round(sec));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  /* ---------- navigation ---------- */
  function go(view, insightLanguage) {
    if (state.view === "read" && view !== "read" && state.session && state.session.running) {
      var run = state.session;
      run.running = false;
      stopTickLoop(run);
      clearTimeout(run.voiceStopTimer);
      if (run.recognition) { try { run.recognition.stop(); } catch (e) {} }
      stopRecording();
    }
    if (state.view === "setup" && view !== "setup") stopBatchCapture();
    if (state.view === "result" && view !== "result" && state.reviewSpeech && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      state.reviewSpeech = null;
    }
    state.view = view;
    if (view === "remediation") state.insightLanguage = insightLanguage || null;
    if (view === "setup" && !state.batchRunning) switchSamplePassage();
    $$(".view").forEach(function (v) { v.classList.toggle("is-on", v.id === "view-" + view); });
    var navFor = { setup: "nav-assessments", read: "nav-assessments", result: "nav-assessments", roster: "nav-roster", remediation: "nav-insights" };
    $$(".navlink").forEach(function (b) { b.classList.toggle("is-on", b.id === navFor[view]); });
    if (view === "setup") renderSetup();
    if (view === "read") renderRead();
    if (view === "result") renderResult();
    if (view === "roster") renderRoster();
    if (view === "remediation") renderRemediation();
    var m = motion();
    if (m) {
      if (view === "roster") { m.stagger($("#kanban"), ".student-card"); m.growStack($("#roster-stack")); }
      if (view === "result") m.growStack($("#rail-stack"));
    }
    window.scrollTo(0, 0);
  }

  /* ---------- chrome ---------- */
  function displayClassName() {
    return String(state.className).replace(/^कक्षा(?=\s|[०-९0-9]|$)\s*/u, "Class ").replace(/[०-९]/g, function (digit) {
      return String(digit.charCodeAt(0) - 2406);
    }).trim();
  }

  function displayLanguage() {
    return /^(हिंदी|हिन्दी)$/u.test(String(state.language).trim()) ? "Hindi" : state.language;
  }

  function renderChrome() {
    $("#class-chip").textContent = displayClassName() + " · " + assessmentLanguageLabel(passageLanguage(state.passage));
    $("#rem-class").textContent = displayClassName() + " · " + assessmentLanguageLabel(state.insightLanguage || passageLanguage(state.passage));
    $("#roster-sub").textContent = displayClassName();
    var demo = state.classRows.some(function (r) { return r && r.demo; });
    $("#demo-badge").hidden = !demo || state.lang === "en";
    $("#menu-demo").hidden = state.lang === "en";
    var checked = studentsFromRows(state.classRows).length;
    $("#foot-meta").textContent = t("foot.meta", { n: checked });
  }

  /* ---------- setup screen ---------- */
  function renderSetup() {
    renderChrome();
    var ta = $("#passage-text");
    ta.lang = passageLanguage(state.passage);
    ta.placeholder = t("assessment.passageInput");
    ta.setAttribute("aria-label", t("assessment.passageLabel"));
    if (state.passage && ta.value !== state.passage.text) ta.value = state.passage.text;
    updatePassageMeta();
    renderChapterChips();
    renderClipList();
    renderNameSuggestions();
    if (!$("#student-name").value) $("#student-name").value = state.studentName || nextDefaultName();
  }

  function renderNameSuggestions() {
    var list = $("#student-names");
    if (!list) return;
    list.innerHTML = "";
    rosterNames().forEach(function (name) {
      var opt = document.createElement("option");
      opt.value = name;
      list.appendChild(opt);
    });
  }

  function updatePassageMeta() {
    var text = $("#passage-text").value;
    var words = countWords(text);
    $("#passage-count").textContent = words + " " + t("count.words");
    $("#passage-time").textContent = t("count.readingTime") + " ~" + readingClock(words);
    $("#btn-start").disabled = !words;
    updateBatchButton();
  }

  function renderChapterChips() {
    var host = $("#chapter-chips");
    host.innerHTML = "";
    passageSet(state.lang).forEach(function (p) {
      var b = el("button", "chip", p.label);
      b.type = "button";
      b.lang = state.lang;
      b.title = p.tag;
      if (state.passage && state.passage.text === p.text) b.classList.add("is-on");
      b.addEventListener("click", function () {
        $("#passage-text").value = p.text;
        state.passage = Object.assign({}, p, { language: state.lang });
        $("#passage-text").lang = state.lang;
        savePassage();
        updatePassageMeta();
        renderChapterChips();
        renderChrome();
        toast(t("toast.passageSelected", { name: p.label }));
      });
      host.appendChild(b);
    });
  }

  function renderClipList() {
    var host = $("#clip-list");
    host.innerHTML = "";
    state.clips.forEach(function (c) {
      var li = el("li", "clip-row");
      var top = el("div", "clip-top");
      var fileName = el("span", "clip-name", c.name);
      fileName.title = c.name;
      top.appendChild(fileName);
      c.durationNode = el("span", "clip-dur", c.dur ? formatClock(c.dur) : "");
      top.appendChild(c.durationNode);
      var statuses = {
        queued: ["clip.queued", "grey"], transcribing: ["clip.transcribing", "amber"],
        retrying: ["clip.retrying", "amber"], done: ["clip.done", "green"], failed: ["clip.failed", "red"]
      };
      var status = statuses[c.status] || statuses.queued;
      status = [t(status[0]), status[1]];
      var chip = el("span", "status status-" + status[1], status[0]);
      chip.title = status[0];
      top.appendChild(chip);
      var elapsed = el("span", "clip-elapsed", clipElapsedText(c));
      c.elapsedNode = elapsed;
      top.appendChild(elapsed);
      li.appendChild(top);

      var controls = el("div", "clip-controls");
      if (c.status === "done") {
        controls.appendChild(el("span", "clip-student", c.result.name));
        var result = el("button", "btn clip-result", t("clip.viewResult"));
        result.type = "button";
        result.addEventListener("click", function () {
          state.result = c.result;
          go("result");
        });
        controls.appendChild(result);
      } else {
        var input = el("input", "text-input clip-input");
        input.type = "text";
        input.placeholder = t("clip.studentName");
        input.setAttribute("aria-label", t("clip.studentNameFor", { name: c.name }));
        input.autocomplete = "off";
        input.maxLength = 80;
        input.value = c.student;
        input.disabled = state.batchRunning;
        input.addEventListener("input", function () {
          c.student = input.value;
          input.removeAttribute("aria-invalid");
          updateBatchButton();
        });
        c.studentInput = input;
        controls.appendChild(input);
      }
      var isPlaying = c.previewAudio && !c.previewAudio.paused && !c.previewAudio.ended;
      var play = iconButton(el("button", "clip-x"), isPlaying ? "pause" : "play", t(isPlaying ? "clip.pauseFile" : "clip.playFile", { name: c.name }));
      c.previewButton = play;
      play.addEventListener("click", function () { playClip(c); });
      controls.appendChild(play);
      var remove = iconButton(el("button", "clip-x"), "close", t("clip.removeFile", { name: c.name }));
      remove.disabled = state.batchRunning;
      remove.addEventListener("click", function () {
        if (state.audioEl && state.audioEl.src === c.url) {
          state.audioEl.pause();
          state.audioEl = null;
        }
        URL.revokeObjectURL(c.url);
        state.clips.splice(state.clips.indexOf(c), 1);
        renderClipList();
      });
      controls.appendChild(remove);
      li.appendChild(controls);
      if (c.error) li.appendChild(el("p", "clip-error", c.error));
      host.appendChild(li);
    });
    updateBatchButton();
  }

  function clipElapsedText(clip) {
    if (!clip || !clip.startedAt) return "";
    var secs = Math.max(0, Math.round((Date.now() - clip.startedAt) / 1000));
    return secs + "s";
  }

  function pendingClips() {
    return state.clips.filter(function (c) { return c.status === "queued" || c.status === "failed"; });
  }

  function checkNameKey(name) {
    return normalizeNameKey(cleanText(name, 80).normalize("NFC"));
  }

  function batchNameGroups(clips) {
    var groups = new Map();
    var known = new Map();
    state.roster.concat(state.classRows.map(function (row) { return row.name; })).forEach(function (name) {
      var label = cleanText(name, 80), key = checkNameKey(label);
      if (!key) return;
      if (!known.has(key)) known.set(key, new Set());
      known.get(key).add(label);
    });
    clips.forEach(function (clip) {
      var label = cleanText(clip.student, 80), key = checkNameKey(label);
      if (!key) return;
      if (!groups.has(key)) groups.set(key, { label: label, clips: [], existing: Array.from(known.get(key) || []).sort() });
      groups.get(key).clips.push(clip);
    });
    return Array.from(groups.values()).filter(function (group) {
      return group.clips.length > 1 || (group.existing.length > 0 && group.clips.some(function (clip) {
        return clip.suggestedName && checkNameKey(clip.student) === checkNameKey(clip.suggestedName);
      }));
    }).map(function (group) {
      // Keep exact roster spellings whenever there is one unambiguous record
      // to match. Never merge two pre-existing spellings into one student.
      group.target = group.existing.length === 1 ? group.existing[0] : group.existing.length === 0 ? group.label : "";
      return group;
    });
  }

  function nameReviewSignature(groups) {
    return JSON.stringify(groups.map(function (g) {
      return [g.target, g.existing, g.clips.map(function (c) { return [c.url, c.student]; })];
    }));
  }

  function renderBatchNameReview(clips, groups) {
    var review = $("#batch-name-review");
    if (!review) return;
    groups = groups || batchNameGroups(clips);
    state.nameReviewSignature = nameReviewSignature(groups);
    review.hidden = !groups.length || state.batchRunning;
    $("#btn-score-clips").hidden = !review.hidden;
    if (review.hidden) return;
    var list = $("#batch-name-review-list");
    list.replaceChildren();
    groups.forEach(function (g) {
      var files = g.clips.map(function (c) {
        // If two ZIP subfolders hold the same basename, include the queue row
        // number so a teacher can still tell which name fields to inspect.
        return t("clip.nameReviewFile", { number: state.clips.indexOf(c) + 1, file: c.name });
      }).join(", ");
      var key = g.existing.length > 1 ? "clip.nameReviewAmbiguous" : g.existing.length ? "clip.nameReviewExisting" : "clip.nameReviewRepeated";
      list.appendChild(el("li", null, t(key, { name: g.target || g.label, files: files, existing: g.existing.join(", ") })));
    });
    $("#batch-name-confirm").disabled = !!(state.batchCapture || state.zipLoading || !countWords($("#passage-text").value) || clips.some(function (clip) { return !checkNameKey(clip.student); }));
  }

  function reviewBatchNames() {
    var groups = batchNameGroups(pendingClips());
    if (groups.length && groups[0].clips[0].studentInput) groups[0].clips[0].studentInput.focus();
  }

  function updateBatchButton() {
    var pending = pendingClips();
    var button = $("#btn-score-clips");
    $("#batch-actions").hidden = !state.clips.length;
    button.disabled = state.batchRunning || !!state.batchCapture || !!state.zipLoading || !pending.length || !countWords($("#passage-text").value);
    renderBatchCapture();
    renderBatchNameReview(pending);
    button.textContent = state.batchRunning ? t("clip.scoring") : pending.length ? t(pending.length === 1 ? "clip.scoreOne" : "clip.scoreMany", { n: pending.length }) : t("setup.scoreClips");
  }

  function playClip(c) {
    try {
      if (c.previewAudio && !c.previewAudio.paused) { c.previewAudio.pause(); return; }
      if (state.audioEl && state.audioEl !== c.previewAudio) state.audioEl.pause();
      if (!c.previewAudio) {
        c.previewAudio = new Audio(c.url);
        ["play", "pause", "ended"].forEach(function (event) {
          c.previewAudio.addEventListener(event, function () {
            if (c.previewButton) iconButton(c.previewButton, event === "play" ? "pause" : "play", t(event === "play" ? "clip.pauseFile" : "clip.playFile", { name: c.name }));
          });
        });
      }
      state.audioEl = c.previewAudio;
      c.previewAudio.play().catch(function () { toast(t("toast.audioFailed")); });
    } catch (_) { toast(t("toast.audioFailed")); }
  }

  /* ---------- passage from a file (PDF or text) ---------- */
  // document-import.js is a separate, self-contained module: it owns pdf.js and
  // the extraction. app.js only decides where the text goes and what to say when
  // there is none. Everything this adds to the page is created here, so the
  // markup in index.html does not have to know about it.
  var DOC_ACCEPT = "audio/*,.mp3,.m4a,.wav,.ogg,.webm,.zip,application/zip,.pdf,.txt,text/plain,application/pdf";

  // The skin owns styles.css, so the few rules this pass needs are injected
  // here and can be moved into the sheet later. Three things only: tabular
  // figures with a slashed zero, button labels that never wrap, and full-height
  // layout in small viewport units so a phone's chrome does not shift the page.
  function injectStyle() {
    if (document.getElementById("pb-code-style")) return;
    var style = document.createElement("style");
    style.id = "pb-code-style";
    style.textContent = [
      "#fig-wpm, #fig-stumble, #clock, #live-stat, .wpm-chip, .hist-acc, .hist-date,",
      ".count-chip, .figure strong, .col-count, .student-meta, .live-taps {",
      "  font-variant-numeric: tabular-nums;",
      '  font-feature-settings: "zero" 1, "tnum" 1;',
      "}",
      ".btn, button.btn, .mode-tab { white-space: nowrap; }",
      "@supports (min-height: 100svh) { html, body { min-height: 100svh; } }"
    ].join("\n");
    document.head.appendChild(style);
  }

  function loadDocumentModule() {
    if (window.PBDocs) return;
    try {
      var tag = document.createElement("script");
      tag.src = "/app/document-import.js";
      tag.async = true;
      document.head.appendChild(tag);
    } catch (e) {}
  }

  function isDocumentFile(file) {
    if (!file) return false;
    if (window.PBDocs) return window.PBDocs.accept(file);
    return /\.(pdf|txt|md)$/i.test(file.name || "") ||
      /^(application\/pdf|text\/plain)$/i.test(file.type || "");
  }

  function isAudioFile(file) {
    return /^audio\//.test(file.type || "") || /\.(mp3|wav|m4a|ogg|webm)$/i.test(file.name || "");
  }

  function passageNoteNode() {
    var node = document.getElementById("passage-file-note");
    if (node) return node;
    var drop = document.getElementById("drop");
    if (!drop || !drop.parentNode) return null;
    node = document.createElement("p");
    node.id = "passage-file-note";
    node.className = "notice";
    node.setAttribute("role", "status");
    node.hidden = true;
    var anchor = drop.parentNode.classList.contains("batch-inputs") ? drop.parentNode : drop;
    anchor.parentNode.insertBefore(node, anchor.nextSibling);
    return node;
  }

  function setPassageNote(message, tone) {
    var node = passageNoteNode();
    if (!node) return;
    if (!message) { node.hidden = true; node.textContent = ""; return; }
    node.textContent = message;
    node.hidden = false;
    node.classList.toggle("is-info", tone === "info");
  }

  function describeDropTargets() {
    var drop = document.getElementById("drop");
    if (!drop) return;
    var sub = drop.querySelector(".drop-sub");
    if (sub && !sub.getAttribute("data-pb-docs")) {
      sub.setAttribute("data-pb-docs", "1");
      sub.textContent = t("setup.dropSub");
    }
    var input = document.getElementById("file-input");
    if (input) input.setAttribute("accept", DOC_ACCEPT);
  }

  function applyImportedPassage(result, file) {
    var text = result.text;
    var label = (file.name || "Imported passage").replace(/\.[a-z0-9]+$/i, "");
    $("#passage-text").value = text;
    state.passage = { id: "imported", label: label, tag: result.kind === "pdf" ? "PDF import" : "text import", text: text, language: identifyPassageLanguage(text, state.lang) };
    $("#passage-text").lang = state.passage.language;
    savePassage();
    updatePassageMeta();
    renderChapterChips();
    renderChrome();
    setPassageNote("", "info");
    var pages = result.pages ? " (" + result.pages + (result.pages === 1 ? " page" : " pages") + ")" : "";
    toast(t("toast.passageLoaded", { name: file.name, pages: pages }));
    // Say the caveat where it can be acted on: the text is right there to check.
    if (result.kind === "pdf") {
      setPassageNote("Text taken from the PDF. Check the passage above before scoring: a PDF whose fonts carry no readable mapping can lose Hindi matras.", "info");
    }
  }

  async function importPassageFromFile(file) {
    if (!window.PBDocs) {
      setPassageNote("The file reader is still loading. Try dropping the file again in a moment.", "error");
      return;
    }
    var title = document.querySelector("#drop .drop-title");
    var original = title ? title.textContent : "";
    if (title) title.textContent = "Reading " + file.name + "…";
    setPassageNote("Reading " + file.name + "…", "info");
    try {
      var result = await window.PBDocs.extract(file);
      if (!result.ok) {
        setPassageNote(result.message, "error");
        toast(result.reason === "empty"
          ? "That PDF has no text to score."
          : result.reason === "broken-text"
            ? "That PDF's Hindi did not come out cleanly. Nothing was loaded."
            : "That file could not be read.");
        return;
      }
      applyImportedPassage(result, file);
    } catch (e) {
      setPassageNote("That file could not be read: " + (e && e.message ? e.message : "unknown error") + ".", "error");
    } finally {
      if (title && original) title.textContent = original;
    }
  }

  function enqueueClip(file, student, duration) {
    if (state.clips.length >= MAX_CLIPS || !file.size || file.size > MAX_CLIP_BYTES) return false;
    var clip = { name: file.name, url: URL.createObjectURL(file), dur: duration || 0, file: file, student: student || "", suggestedName: student || "", status: "queued" };
    state.clips.push(clip);
    if (!state.batchRunning) $("#batch-progress").textContent = "";
    var probe = new Audio(clip.url);
    probe.preload = "metadata";
    probe.addEventListener("loadedmetadata", function () {
      if (isFinite(probe.duration) && probe.duration > 0) clip.dur = probe.duration;
      if (clip.durationNode && clip.dur) clip.durationNode.textContent = formatClock(clip.dur);
    }, { once: true });
    return true;
  }

  function setBatchInputMessage(key, vars) {
    state.batchInputMessage = key ? { key: key, vars: vars } : null;
    renderBatchCapture();
  }

  function renderBatchCapture() {
    var button = $("#btn-record-clip");
    if (!button) return;
    var session = state.batchCapture;
    button.textContent = t(session && session.phase === "recording" ? "capture.stop" : session && session.phase === "requesting" ? "capture.opening" : session && session.phase === "stopping" ? "capture.finishing" : "capture.start");
    button.disabled = !!(state.batchRunning || state.zipLoading || session && session.phase !== "recording");
    var elapsed = $("#record-clip-time");
    elapsed.hidden = !session || session.phase === "requesting";
    if (!elapsed.hidden) elapsed.textContent = t("capture.elapsed", { n: session.elapsed || 0 });
    var note = $("#batch-input-note");
    note.hidden = !state.batchInputMessage;
    note.textContent = state.batchInputMessage ? t(state.batchInputMessage.key, state.batchInputMessage.vars) : "";
  }

  function cleanCapture(session) {
    clearTimeout(session.timeout);
    if (session.frame) cancelAnimationFrame(session.frame);
    if (session.stream) session.stream.getTracks().forEach(function (track) { track.stop(); });
    if (state.batchCapture === session) state.batchCapture = null;
    updateBatchButton();
  }

  function stopBatchCapture() {
    var session = state.batchCapture;
    if (!session) return;
    if (session.phase === "requesting") { cleanCapture(session); return; }
    if (session.phase !== "recording") return;
    session.phase = "stopping";
    clearTimeout(session.timeout);
    if (session.frame) cancelAnimationFrame(session.frame);
    session.duration = Math.min(CLIP_SECONDS, Math.max(0, (performance.now() - session.started) / 1000));
    session.elapsed = Math.floor(session.duration);
    renderBatchCapture();
    try { session.recorder.stop(); }
    catch (_) { cleanCapture(session); setBatchInputMessage("capture.failed"); }
  }

  async function toggleBatchCapture() {
    if (state.batchCapture) { stopBatchCapture(); return; }
    if (state.batchRunning || state.zipLoading) return;
    if (state.clips.length >= MAX_CLIPS) { setBatchInputMessage("capture.full"); return; }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function" || typeof MediaRecorder !== "function") {
      setBatchInputMessage("capture.unavailable"); return;
    }
    if (state.audioEl) state.audioEl.pause();
    var session = { phase: "requesting", chunks: [], bytes: 0, elapsed: 0 };
    state.batchCapture = session;
    setBatchInputMessage(null);
    updateBatchButton();
    try {
      var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (state.batchCapture !== session || state.view !== "setup" || document.hidden) {
        stream.getTracks().forEach(function (track) { track.stop(); });
        if (state.batchCapture === session) cleanCapture(session);
        return;
      }
      session.stream = stream;
      var type = typeof MediaRecorder.isTypeSupported === "function" && ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find(function (mime) { return MediaRecorder.isTypeSupported(mime); });
      var recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      session.recorder = recorder;
      recorder.ondataavailable = function (event) {
        if (state.batchCapture !== session || !event.data || !event.data.size) return;
        session.bytes += event.data.size;
        if (session.bytes > MAX_CLIP_BYTES) { session.tooBig = true; stopBatchCapture(); return; }
        session.chunks.push(event.data);
      };
      recorder.onerror = function () { cleanCapture(session); setBatchInputMessage("capture.failed"); };
      recorder.onstop = function () {
        if (state.batchCapture !== session) return;
        var mime = recorder.mimeType || session.chunks[0] && session.chunks[0].type || "";
        var ext = /mp4|aac/.test(mime) ? "m4a" : /ogg/.test(mime) ? "ogg" : /wav/.test(mime) ? "wav" : "webm";
        cleanCapture(session);
        if (session.tooBig) { setBatchInputMessage("capture.tooBig"); return; }
        var file = new File(session.chunks, t("capture.filename") + "." + ext, { type: mime });
        if (!enqueueClip(file, "", session.duration)) { setBatchInputMessage("capture.empty"); return; }
        renderClipList();
        setBatchInputMessage("capture.ready");
      };
      recorder.start(1000);
      session.started = performance.now();
      session.phase = "recording";
      session.timeout = setTimeout(stopBatchCapture, CLIP_SECONDS * 1000);
      function frame(time) {
        if (state.batchCapture !== session || session.phase !== "recording") return;
        var current = Math.min(CLIP_SECONDS, Math.max(0, Math.floor((time - session.started) / 1000)));
        if (session.elapsed !== current) { session.elapsed = current; renderBatchCapture(); }
        session.frame = requestAnimationFrame(frame);
      }
      session.frame = requestAnimationFrame(frame);
      renderBatchCapture();
    } catch (err) {
      if (state.batchCapture !== session) return;
      cleanCapture(session);
      setBatchInputMessage(err && (/NotAllowed|PermissionDenied|SecurityError/).test(err.name) ? "capture.denied" : "capture.failed");
    }
  }

  async function importAudioZip(file) {
    if (!window.PBAudioZip) { setBatchInputMessage("zip.badZip"); return; }
    if (state.clips.length >= MAX_CLIPS) { setBatchInputMessage("capture.full"); return; }
    state.zipLoading = true;
    setBatchInputMessage("zip.loading", { name: file.name });
    updateBatchButton();
    try {
      var result = await window.PBAudioZip.read(file, MAX_CLIPS - state.clips.length);
      result.items.forEach(function (item) { enqueueClip(item.file, item.student); });
      var stats = { added: result.items.length, skipped: result.skipped, failed: result.failed, overflow: result.overflow, unavailable: result.needsDeflate };
      setBatchInputMessage(result.needsDeflate ? "zip.partialCompatibility" : "zip.summary", stats);
    } catch (err) {
      var key = "zip." + (err && err.code);
      setBatchInputMessage(hasOwn(STRINGS, key) ? key : "zip.badZip");
    } finally {
      state.zipLoading = false;
      renderClipList();
    }
  }

  async function addFiles(files) {
    if (state.batchRunning || state.batchCapture || state.zipLoading) { toast(t("capture.wait")); return; }
    var list = Array.prototype.slice.call(files || []);
    var archives = list.filter(function (f) { return /\.zip$/i.test(f.name); });
    list = list.filter(function (f) { return archives.indexOf(f) < 0; });
    var documents = list.filter(isDocumentFile);
    if (documents.length) {
      importPassageFromFile(documents[0]);
      if (documents.length > 1) toast(t("toast.onePassage", { n: documents.length - 1 }));
      list = list.filter(function (f) { return documents.indexOf(f) < 0; });
    }
    var added = 0, skipped = 0;
    list.forEach(function (f) {
      if (isAudioFile(f) && enqueueClip(f, "")) added++;
      else skipped++;
    });
    renderClipList();
    if (skipped) toast(t("toast.skippedFiles", { n: skipped }));
    else if (added) toast(t("toast.addedFiles", { n: added }));
    if (archives.length) {
      if (archives.length > 1) toast(t("zip.oneAtATime"));
      await importAudioZip(archives[0]);
    }
  }

  // 16 kHz mono PCM keeps even the base64 JSON version of a 45-second WAV below 2 MB.
  async function prepareClip(file) {
    var AudioContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!AudioContext) throw new Error(t("clip.browserAudio"));
    var audio;
    try {
      var context = new AudioContext(1, 1, CLIP_SAMPLE_RATE);
      audio = await context.decodeAudioData(await file.arrayBuffer());
    } catch (e) {
      throw new Error(t("clip.decode"));
    }
    if (!audio.length) throw new Error(t("clip.noSamples"));
    var frames = Math.min(audio.length, CLIP_SECONDS * audio.sampleRate);
    var bytes = monoWav(audio, frames);
    var chars = [];
    for (var i = 0; i < bytes.length; i += 8192) {
      chars.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)));
    }
    return { audioBase64: btoa(chars.join("")), seconds: frames / audio.sampleRate, trimmed: audio.length > frames };
  }

  function monoWav(audio, frames) {
    var bytes = new Uint8Array(44 + frames * 2);
    var header = new DataView(bytes.buffer);
    function ascii(start, text) {
      for (var i = 0; i < text.length; i++) bytes[start + i] = text.charCodeAt(i);
    }
    ascii(0, "RIFF"); header.setUint32(4, bytes.length - 8, true);
    ascii(8, "WAVEfmt "); header.setUint32(16, 16, true);
    header.setUint16(20, 1, true); // PCM
    header.setUint16(22, 1, true); // mono
    header.setUint32(24, audio.sampleRate, true);
    header.setUint32(28, audio.sampleRate * 2, true);
    header.setUint16(32, 2, true);
    header.setUint16(34, 16, true);
    ascii(36, "data"); header.setUint32(40, frames * 2, true);
    var channels = [];
    for (var ch = 0; ch < audio.numberOfChannels; ch++) channels.push(audio.getChannelData(ch));
    for (var i = 0; i < frames; i++) {
      var sum = 0;
      for (var c = 0; c < channels.length; c++) sum += channels[c][i];
      var sample = Math.max(-1, Math.min(1, sum / channels.length));
      header.setInt16(44 + i * 2, sample * (sample < 0 ? 32768 : 32767), true);
    }
    return bytes;
  }

  // A gateway error is the platform or the provider outliving the request, not
  // a bad clip. It is the one failure worth repeating once; everything else
  // would fail again and its message is the useful part.
  var GATEWAY_STATUS = [502, 503, 504];
  var RETRY_PAUSE_MS = 1500;

  function isGatewayError(err) {
    return !!err && GATEWAY_STATUS.indexOf(err.status) >= 0;
  }

  function pause(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function transcribeWithRetry(audio, onRetry, onAttempt) {
    try {
      return await transcribeClip(audio);
    } catch (e) {
      if (!isGatewayError(e)) throw e;
      if (onRetry) onRetry(e);
      await pause(RETRY_PAUSE_MS);
      // The second attempt is a normal attempt: the row goes back to
      // Transcribing so a slow retry never looks stuck on Retrying.
      if (onAttempt) onAttempt();
      return await transcribeClip(audio);
    }
  }

  async function transcribeClip(audio) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 65000);
    try {
      var response = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioBase64: audio.audioBase64, mimeType: "audio/wav", filename: "clip.wav", seconds: audio.seconds, language: audio.language === "en" ? "en" : "hi" }),
        signal: controller.signal
      });
      var data = await response.json().catch(function () { return null; });
      if (!response.ok) {
        var reason = data && typeof data.error === "string" && data.error;
        var errorKey = "clip." + (data && data.code);
        if (hasOwn(STRINGS, errorKey)) reason = t(errorKey);
        var failure = new Error(reason || (response.status === 404 || response.status === 405 || response.status === 501
          ? "Clip scoring needs the online Padho Bolke server. Use the online app or try Type heard or Tap words."
          : t("clip.httpFail", { code: response.status })));
        failure.status = response.status;
        throw failure;
      }
      if (!data || typeof data.text !== "string" || !data.text.trim()) throw new Error("The speech service returned no transcript.");
      // A new English client talking to the old, Hindi-only route must fail
      // closed rather than score its Devanagari transcript against English.
      if (audio.language === "en" && (data.language !== "en" || !/[A-Za-z]/.test(data.text)
        || identifyPassageLanguage(data.text, "unknown") !== "en")) throw new Error(t("clip.language_mismatch"));
      return data.text;
    } catch (e) {
      if (controller.signal.aborted) throw new Error("The transcription request timed out. Try again.");
      if (e instanceof TypeError) throw new Error("Could not reach the transcription server. Check your connection and try again.");
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  async function scoreBatch(confirmSignature) {
    if (state.batchRunning || state.batchCapture || state.zipLoading) return;
    var clips = pendingClips();
    if (!clips.length) return;
    var passage = state.passage;
    if (!passage || !countWords(passage.text)) { toast(t("toast.passageFirstDot")); return; }
    var unnamed = clips.find(function (c) { return !checkNameKey(c.student); });
    if (unnamed) {
      toast(t("toast.addNamePerClip"));
      unnamed.studentInput.setAttribute("aria-invalid", "true");
      unnamed.studentInput.focus();
      return;
    }
    if (location.protocol === "file:") {
      toast(t("toast.offlineBatch"));
      return;
    }
    var groups = batchNameGroups(clips);
    if (groups.length && confirmSignature !== nameReviewSignature(groups)) {
      renderBatchNameReview(clips, groups);
      $("#batch-name-confirm").focus();
      return;
    }
    groups.forEach(function (g) {
      if (g.target) g.clips.forEach(function (clip) { clip.student = g.target; });
    });
    state.batchRunning = true;
    renderBatchNameReview(clips, groups);
    clips.forEach(function (c) { c.status = "queued"; c.error = ""; });
    var succeeded = 0;
    try {
      for (var i = 0; i < clips.length; i++) {
        var clip = clips[i];
        clip.status = "transcribing";
        clip.startedAt = Date.now();
        clip.error = "";
        $("#batch-progress").textContent = t("clip.progress", { i: i + 1, n: clips.length });
        renderClipList();
        var ticker = setInterval(function () {
          if (clip.elapsedNode) clip.elapsedNode.textContent = clipElapsedText(clip);
          if (state.batchRunning) {
            $("#batch-progress").textContent = t("clip.progressTime", { i: i + 1, n: clips.length, time: clipElapsedText(clip) });
          }
        }, 1000);
        try {
          var audio = await prepareClip(clip.file);
          audio.language = passageLanguage(passage);
          var transcript = await transcribeWithRetry(audio, function () {
            clip.status = "retrying";
            renderClipList();
          }, function () {
            clip.status = "transcribing";
            renderClipList();
          });
          clip.result = assessmentResult(cleanText(clip.student, 80), "batch", passage, transcript, audio.seconds);
          clip.result.trimmed = audio.trimmed;
          saveAssessment(clip.result);
          clip.status = "done";
          succeeded++;
        } catch (e) {
          clip.status = "failed";
          clip.error = e && e.message ? e.message : t("clip.error");
        } finally {
          clearInterval(ticker);
          clip.startedAt = 0;
        }
        renderClipList();
        if (clip.status === "done") {
          if (state.view === "roster") renderRoster();
          else if (state.view === "remediation") renderRemediation();
          else if (state.view === "result") renderResultRail();
          renderChrome();
        }
      }
    } finally {
      state.batchRunning = false;
      $("#batch-progress").textContent = t("clip.summary", { ok: succeeded, bad: clips.length - succeeded });
      if (state.view === "setup") { switchSamplePassage(); renderSetup(); }
      else renderClipList();
    }
  }

  /* ---------- seeds ---------- */
  var SEED_STUDENTS = [
    { name: "आरव", wpm: 7, acc: 0.19, level: "beginner", group: 1, stuck: ["क", "ख", "ग"], coverage: 0.16, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 2332800000, seeded: true },
    { name: "मीरा", wpm: 13, acc: 0.38, level: "letter", group: 1, stuck: ["घर", "पानी", "स्कूल"], coverage: 0.42, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 2253600000, seeded: true },
    { name: "रोहित", wpm: 11, acc: 0.29, level: "letter", group: 1, stuck: ["ब", "म", "स"], coverage: 0.31, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 2174400000, seeded: true },
    { name: "सना", wpm: 6, acc: 0.22, level: "beginner", group: 1, stuck: ["ख", "च", "ज"], coverage: 0.14, mode: "seed", passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 2077200000, seeded: true },
    { name: "कबीर", wpm: 16, acc: 0.44, level: "letter", group: 1, stuck: ["पानी", "घर", "बच्चे"], coverage: 0.46, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 1998000000, seeded: true },
    { name: "ज़ोया", wpm: 9, acc: 0.21, level: "beginner", group: 1, stuck: ["क", "ट", "न"], coverage: 0.2, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 1900800000, seeded: true },
    { name: "इशान", wpm: 18, acc: 0.41, level: "letter", group: 1, stuck: ["किताब", "स्कूल", "घर"], coverage: 0.49, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 1821600000, seeded: true },
    { name: "नैना", wpm: 5, acc: 0.24, level: "beginner", group: 1, stuck: ["ग", "द", "ब"], coverage: 0.12, mode: "seed", passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 1742400000, seeded: true },
    { name: "वेद", wpm: 23, acc: 0.52, level: "word", group: 2, stuck: ["मदद", "क्यों"], coverage: 0.62, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 1645200000, seeded: true },
    { name: "तारा", wpm: 27, acc: 0.47, level: "word", group: 2, stuck: ["पर", "फिर"], coverage: 0.68, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 1566000000, seeded: true },
    { name: "अयान", wpm: 21, acc: 0.61, level: "word", group: 2, stuck: ["मुश्किल"], coverage: 0.58, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 1468800000, seeded: true },
    { name: "रिया", wpm: 31, acc: 0.58, level: "word", group: 2, stuck: ["जल्दी"], coverage: 0.72, mode: "seed", passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 1389600000, seeded: true },
    { name: "देव", wpm: 24, acc: 0.49, level: "word", group: 2, stuck: ["क्यों", "मदद"], coverage: 0.64, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 1310400000, seeded: true },
    { name: "सिया", wpm: 19, acc: 0.55, level: "word", group: 2, stuck: ["फिर"], coverage: 0.57, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 1213200000, seeded: true },
    { name: "अमन", wpm: 33, acc: 0.63, level: "word", group: 2, stuck: ["तुरंत"], coverage: 0.75, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 1134000000, seeded: true },
    { name: "काव्या", wpm: 39, acc: 0.68, level: "para", group: 2, stuck: ["पहुँच"], coverage: 0.83, mode: "seed", passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 1036800000, seeded: true },
    { name: "नील", wpm: 36, acc: 0.74, level: "para", group: 2, stuck: [], coverage: 0.8, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 957600000, seeded: true },
    { name: "जान्हवी", wpm: 44, acc: 0.71, level: "para", group: 2, stuck: ["चिड़िया"], coverage: 0.9, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 878400000, seeded: true },
    { name: "ओम", wpm: 29, acc: 0.76, level: "para", group: 2, stuck: [], coverage: 0.78, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 781200000, seeded: true },
    { name: "मानव", wpm: 41, acc: 0.66, level: "para", group: 2, stuck: ["पत्थर"], coverage: 0.86, mode: "seed", passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 702000000, seeded: true },
    { name: "दीया", wpm: 37, acc: 0.79, level: "para", group: 2, stuck: [], coverage: 0.84, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 604800000, seeded: true },
    { name: "रुद्र", wpm: 47, acc: 0.72, level: "para", group: 2, stuck: ["घड़ा"], coverage: 0.92, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 525600000, seeded: true },
    { name: "अनया", wpm: 54, acc: 0.88, level: "story", group: 3, stuck: [], coverage: 1, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 446400000, seeded: true },
    { name: "वीर", wpm: 61, acc: 0.91, level: "story", group: 3, stuck: [], coverage: 1, mode: "seed", passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 349200000, seeded: true },
    { name: "मायरा", wpm: 58, acc: 0.86, level: "story", group: 3, stuck: [], coverage: 1, mode: "seed", passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 270000000, seeded: true },
    { name: "जय", wpm: 72, acc: 0.93, level: "story", group: 3, stuck: [], coverage: 1, mode: "seed", passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 172800000, seeded: true },
    { name: "सोहन", wpm: 51, acc: 0.85, level: "story", group: 3, stuck: [], coverage: 1, mode: "seed", passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 93600000, seeded: true }
  ];

  // Earlier runs for a few of the sample students, so History has a trend to
  // show without anyone having to sit an assessment first. Every one of them
  // is older than that student's latest row, so groups, counts and the printed
  // group sheet are exactly what they were before.
  var SEED_HISTORY = [
    { name: "आरव", wpm: 4, acc: 0.12, level: "beginner", stuck: ["क", "ख"], coverage: 0.1, passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 2505600000 },
    { name: "आरव", wpm: 6, acc: 0.16, level: "beginner", stuck: ["क", "ख", "ग"], coverage: 0.13, passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 2419200000 },
    { name: "मीरा", wpm: 9, acc: 0.31, level: "beginner", stuck: ["घर", "पानी"], coverage: 0.33, passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 2505600000 },
    { name: "मीरा", wpm: 11, acc: 0.35, level: "letter", stuck: ["घर", "पानी", "स्कूल"], coverage: 0.38, passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 2419200000 },
    { name: "वेद", wpm: 17, acc: 0.44, level: "letter", stuck: ["मदद", "क्यों"], coverage: 0.52, passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 1814400000 },
    { name: "वेद", wpm: 20, acc: 0.48, level: "word", stuck: ["मदद"], coverage: 0.57, passage: PB_PASSAGES[0].label, seconds: 60, ts: Date.now() - 1728000000 },
    { name: "काव्या", wpm: 31, acc: 0.61, level: "word", stuck: ["पहुँच"], coverage: 0.74, passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 1210000000 },
    { name: "काव्या", wpm: 35, acc: 0.65, level: "para", stuck: ["पहुँच"], coverage: 0.79, passage: PB_PASSAGES[3].label, seconds: 60, ts: Date.now() - 1123200000 },
    { name: "अनया", wpm: 46, acc: 0.82, level: "para", stuck: ["चिड़िया"], coverage: 0.94, passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 561600000 },
    { name: "अनया", wpm: 51, acc: 0.86, level: "story", stuck: [], coverage: 1, passage: PB_PASSAGES[2].label, seconds: 60, ts: Date.now() - 518400000 },
    { name: "जय", wpm: 65, acc: 0.9, level: "story", stuck: [], coverage: 1, passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 345600000 },
    { name: "जय", wpm: 69, acc: 0.92, level: "story", stuck: [], coverage: 1, passage: PB_PASSAGES[1].label, seconds: 60, ts: Date.now() - 259200000 }
  ];
  SEED_HISTORY.forEach(function (r) {
    r.group = PB_LEVELS[r.level].group;
    r.mode = "seed";
    r.seeded = true;
  });
  var SEED_ALL = SEED_STUDENTS.concat(SEED_HISTORY);

  function copySeed() {
    return SEED_ALL.map(function (r) {
      var copy = {};
      Object.keys(r).forEach(function (k) { copy[k] = r[k]; });
      return copy;
    });
  }
  function isSeedRow(r) {
    return !!(r && (r.seeded === true || r.mode === "seed" || r.demo === true));
  }
  function seedClassIfEmpty() {
    // A teacher who imported a class list has a class, even before the first
    // check. Only a browser with neither checks nor a list gets the samples.
    if (!state.classRows.length && !state.roster.length) {
      state.classRows = copySeed();
      saveClass();
    }
    migrateSeed();
  }
  function migrateSeed() {
    var stored = null;
    try { stored = localStorage.getItem(SEED_VERSION_KEY); } catch (e) {}
    if (stored === String(SEED_VERSION)) return;
    var real = state.classRows.filter(function (r) { return !isSeedRow(r); });
    // A version bump may only replace a class that holds nothing but sample
    // rows. If even one real check is saved, the class is left exactly as it
    // is: a migration must never shrink a class a teacher is working with.
    if (!real.length && !state.roster.length) {
      state.classRows = copySeed();
      saveClass();
    }
    try { localStorage.setItem(SEED_VERSION_KEY, String(SEED_VERSION)); } catch (e) {}
  }
  function fillDemoClass() {
    state.classRows = PB_DEMO_ROWS.map(function (r) {
      return {
        name: r.name, wpm: r.wpm, acc: r.acc, level: r.level, coverage: r.coverage || 0,
        group: PB_LEVELS[r.level].group, stuck: r.stuck, mode: "demo",
        passage: PB_PASSAGES[0].label, seconds: 60, demo: true, ts: Date.now()
      };
    });
    saveClass();
    renderChrome();
    toast(t("toast.demoLoaded"));
  }
  function removeCachedAssessments(matches) {
    state.clips = state.clips.filter(function (clip) {
      if (!clip.result || !matches(clip.result)) return true;
      if (state.audioEl && state.audioEl.src === clip.url) {
        state.audioEl.pause();
        state.audioEl = null;
      }
      URL.revokeObjectURL(clip.url);
      return false;
    });
    if (state.result && matches(state.result)) {
      state.result = null;
      resetRecording();
    }
  }

  function clearClass() {
    if (!state.classRows.length) {
      go("roster");
      return;
    }
    if (!window.confirm(t("confirm.clear"))) return;
    state.clearUndo = state.classRows.slice();
    state.classRows = [];
    removeCachedAssessments(function () { return true; });
    state.search = "";
    $("#roster-search").value = "";
    saveClass();
    go("roster");
    $("#btn-undo-clear").focus();
  }

  function undoClear() {
    if (state.batchRunning) { toast(t("toast.waitBatch")); return; }
    if (!state.clearUndo) return;
    state.classRows = state.clearUndo.concat(state.classRows.filter(function (r) { return !r.seeded; }));
    state.clearUndo = null;
    saveClass();
    renderRoster();
    $("#btn-privacy").focus();
    toast(t("toast.classRestored"));
  }

  function restoreSamples() {
    if (state.batchRunning) { toast(t("toast.waitBatch")); return; }
    if (state.classRows.length || rosterNames().length) return;
    seedClassIfEmpty();
    renderRoster();
    focusRosterRecovery();
    toast(t("toast.samplesRestored"));
  }

  function focusRosterRecovery() {
    (state.clearUndo ? $("#btn-undo-clear") : $("#btn-privacy")).focus();
  }

  function deleteStudent(student, label) {
    if (state.batchRunning) { toast(t("toast.waitBatch")); return; }
    if (!window.confirm(t("confirm.deleteStudent", { name: label }))) return;
    state.classRows = state.classRows.filter(function (row) { return row.name !== student.name; });
    // Deleting after an earlier clear must not let Undo bring this student back.
    if (state.clearUndo) state.clearUndo = state.clearUndo.filter(function (row) { return row.name !== student.name; });
    removeCachedAssessments(function (result) { return result.name === student.name; });
    saveClass();
    renderRoster();
    $("#roster-search").focus();
    toast(t("toast.checksDeleted", { name: label }));
  }

  function studentsFromRows(rows) {
    var byName = Object.create(null);
    var order = [];
    (rows || []).forEach(function (r) {
      if (!r || !r.name) return;
      if (!byName[r.name]) {
        byName[r.name] = { name: r.name, history: [], demo: !!r.demo };
        order.push(r.name);
      }
      byName[r.name].history.push(r);
    });
    return order.map(function (n) {
      var s = byName[n];
      s.history.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
      s.first = s.history[0];
      s.latest = s.history[s.history.length - 1];
      return s;
    });
  }

  function nextDefaultName() {
    return "";
  }

  function exportCsv() {
    var rows = state.classRows;
    if (!rows.length) { toast(t("toast.classEmpty")); return; }
    var head = ["name", "wpm", "accuracy", "aser_level", "group", "stumbled_words", "mode", "passage", "seconds", "checked_on", "assessment_language", "passage_text"];
    if (state.lang === "hi") head = ["नाम", "wpm", "शुद्धता", "aser_स्तर", "समूह", "अटके_शब्द", "तरीका", "पाठ", "सेकंड", "जाँच_तिथि", "पठन_भाषा", "पूरा_पाठ"];
    var lines = [head.join(",")];
    rows.forEach(function (r) {
      lines.push([
        q(r.name), r.wpm, Math.round(r.acc * 100), q(levelName(r.level)),
        q(groupName(r.group)), q(validStumbles(r.stuck).join(" ")), q(r.mode), q(r.passage), r.seconds,
        isoDate(r.ts), q(assessmentLanguageLabel(recordLanguage(r))), q(r.passageText)
      ].join(","));
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "padho-bolke-class.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast(t("toast.csvDownloaded"));
  }
  function q(s) {
    var text = String(s == null ? "" : s);
    // Excel treats a cell starting with =, +, - or @ as a formula, so a name
    // typed as =HYPERLINK(...) would run on the teacher's machine. Prefix it.
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  /* ---------- class list import ---------- */
  // A CSV a teacher actually has: one name per line, usually with a header,
  // sometimes with a roll number column, saved from Excel on a phone or a PC.
  var NAME_HEADER = /^(name|student|student name|full name|child name|नाम|छात्र|छात्र का नाम|विद्यार्थी)$/i;
  var MAX_IMPORT_ROWS = 1000;

  function detectDelimiter(text) {
    var firstLine = String(text).split(/\r?\n/).filter(function (l) { return l.trim(); })[0] || "";
    var counts = [",", ";", "\t"].map(function (d) {
      return { d: d, n: firstLine.split(d).length - 1 };
    });
    counts.sort(function (a, b) { return b.n - a.n; });
    return counts[0].n > 0 ? counts[0].d : ",";
  }

  function splitDelimited(text, delim) {
    var rows = [], row = [], cell = "", inQuotes = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (text.charAt(i + 1) === '"') { cell += '"'; i++; }
          else inQuotes = false;
        } else cell += ch;
        continue;
      }
      if (ch === '"' && !cell) { inQuotes = true; continue; }
      if (ch === delim) { row.push(cell); cell = ""; continue; }
      if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; continue; }
      if (ch === "\r") continue;
      cell += ch;
    }
    row.push(cell);
    rows.push(row);
    return rows;
  }

  function parseClassList(text) {
    var raw = String(text == null ? "" : text).replace(/^\ufeff/, "");
    var delim = detectDelimiter(raw);
    var rows = splitDelimited(raw, delim);
    var entries = [];
    rows.forEach(function (cells, i) {
      var trimmed = cells.map(function (c) { return String(c == null ? "" : c).trim(); });
      var blank = trimmed.every(function (c) { return !c; });
      if (blank) return;
      entries.push({ line: i + 1, cells: trimmed });
    });
    var header = false, nameCol = 0;
    if (entries.length) {
      var idx = -1;
      entries[0].cells.forEach(function (c, i) { if (idx < 0 && NAME_HEADER.test(c)) idx = i; });
      if (idx >= 0) { header = true; nameCol = idx; entries = entries.slice(1); }
    }
    var names = entries.map(function (e) {
      return { line: e.line, text: e.cells[nameCol] || "", name: String(e.cells[nameCol] || "").replace(/\s+/g, " ").trim() };
    });
    return { names: names, header: header, delimiter: delim };
  }

  function planImport(parsed, existingNames) {
    var existing = Object.create(null);
    (existingNames || []).forEach(function (n) { existing[normalizeNameKey(n)] = true; });
    var inFile = Object.create(null);
    var add = [], skipped = [], problems = [];
    parsed.names.forEach(function (r) {
      if (!r.name) {
        problems.push({ line: r.line, text: t("dlg.blank"), reason: t("dlg.whyNoName") });
        return;
      }
      if (r.name.length > 80) {
        problems.push({ line: r.line, text: r.name.slice(0, 24) + "…", reason: t("dlg.whyLong") });
        return;
      }
      var key = normalizeNameKey(r.name);
      if (existing[key]) {
        skipped.push({ line: r.line, name: r.name, reason: t("dlg.whyAlready"), code: "existing" });
        return;
      }
      if (inFile[key]) {
        skipped.push({ line: r.line, name: r.name, reason: t("dlg.whyRepeat", { line: inFile[key] }), code: "duplicate" });
        return;
      }
      inFile[key] = r.line;
      add.push(r.name);
    });
    return {
      add: add, skipped: skipped, problems: problems,
      total: parsed.names.length, header: parsed.header,
      overflow: Math.max(0, parsed.names.length - MAX_IMPORT_ROWS)
    };
  }

  /* ---------- per-student history ---------- */
  var RUN_MODE_LABEL = { voice: "Live Mic", typed: "Type heard", tap: "Tap words", batch: "Batch clip", seed: "Sample data", demo: "Demo data" };

  function modeLabel(mode) {
    return hasOwn(RUN_MODE_LABEL, mode) ? RUN_MODE_LABEL[mode] : "Check";
  }

  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function longDate(ts) {
    var d = new Date(ts == null ? Date.now() : ts);
    if (isNaN(d.getTime())) return "";
    try {
      return d.toLocaleDateString(localeTag(), { day: "numeric", month: "long", year: "numeric" });
    } catch (e) {
      return d.getDate() + " " + MONTHS_LONG[d.getMonth()] + " " + d.getFullYear();
    }
  }

  // A judge opening this cold should know the class is a sample without being
  // shouted at. One line, dismissed for good with the x.
  var SAMPLE_NOTE_KEY = "padho-bolke-sample-note";
  function sampleNoteDismissed() {
    try { return localStorage.getItem(SAMPLE_NOTE_KEY) === "off"; } catch (e) { return true; }
  }
  function dismissSampleNote() {
    try { localStorage.setItem(SAMPLE_NOTE_KEY, "off"); } catch (e) {}
    $("#sample-note").hidden = true;
  }

  // Month names come from the browser's own locale data, so a third language
  // later needs no month table of its own.
  function localeTag() {
    return state.lang === "hi" ? "hi-IN" : "en-IN";
  }
  function formatRunDate(ts) {
    var d = new Date(ts == null ? Date.now() : ts);
    if (isNaN(d.getTime())) return "—";
    var stamp;
    try {
      stamp = d.toLocaleDateString(localeTag(), { day: "numeric", month: "short" });
    } catch (e) {
      stamp = d.getDate() + " " + MONTHS[d.getMonth()];
    }
    return d.getFullYear() === new Date().getFullYear() ? stamp : stamp + " " + d.getFullYear();
  }

  function historyTrend(runs) {
    if (!runs || runs.length < 2) return "";
    var first = runs[0], last = runs[runs.length - 1];
    var dw = Math.round(last.wpm) - Math.round(first.wpm);
    var da = Math.round((last.acc || 0) * 100) - Math.round((first.acc || 0) * 100);
    var parts = [];
    if (dw) parts.push((dw > 0 ? "+" : "") + dw + " WPM");
    if (da) parts.push((da > 0 ? "+" : "") + da + "% " + t("hist.accShort"));
    if (!parts.length) return t("hist.same", { from: formatRunDate(first.ts) });
    return t("hist.trend", { parts: parts.join(", "), from: formatRunDate(first.ts), to: formatRunDate(last.ts) });
  }

  function isoDate(ts) {
    var d = new Date(ts == null ? Date.now() : ts);
    if (isNaN(d.getTime())) return "";
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }
  function shortDate(ts) {
    var d = new Date(ts || Date.now());
    return d.getDate() + "/" + (d.getMonth() + 1);
  }
  function lastReadLabel(ts) {
    var days = Math.floor((Date.now() - (ts || Date.now())) / 86400000);
    if (days <= 0) return t("card.today");
    if (days === 1) return t("card.daysAgo", { n: 1 });
    return t("card.daysAgo", { n: days });
  }

  var PUNCT = /[।॥,;:!?"'’“”()\[\]{}<>…—–\-\.\/\\|*_~`^%$#@+=]/g;

  function normalizeToken(w) {
    var s = String(w || "")
      .replace(/[\u200b-\u200f\u2060\ufeff]/g, "")
      .replace(/[०-९]/g, function (d) { return String(d.charCodeAt(0) - 2406); })
      .replace(PUNCT, "")
      .trim();
    return s.normalize ? s.normalize("NFC") : s;
  }

  function displayTokens(text) {
    return String(text || "")
      .replace(/[\u200b-\u200f\u2060\ufeff]/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }

  function tokenize(text) {
    return displayTokens(text).map(normalizeToken).filter(Boolean);
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    var prev = new Array(b.length + 1), cur = new Array(b.length + 1), i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur[0] = i;
      for (j = 1; j <= b.length; j++) {
        var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      var tmp = prev; prev = cur; cur = tmp;
    }
    return prev[b.length];
  }

  var NUKTA_MAP = { "\u0958": "क", "\u0959": "ख", "\u095A": "ग", "\u095B": "ज", "\u095C": "ड", "\u095D": "ढ", "\u095E": "फ", "\u095F": "य" };
  var PHON_FOLD = {
    "ज़": "ज", "ड़": "ड", "ढ़": "ढ", "फ़": "फ", "क़": "क", "ख़": "ख", "ग़": "ग", "य़": "य",
    "ष": "श", "व": "ब", "ण": "न",
    "ि": "ी", "ु": "ू", "ॆ": "े", "ॊ": "ो",
    "ँ": "ं", "ॅ": "", "ॉ": "ो", "ऱ": "र", "ऩ": "न", "ऴ": "ळ"
  };

  function phoneticKey(word) {
    var s = word.normalize("NFC");
    s = Array.from(s).map(function (c) { return NUKTA_MAP[c] || c; }).join("");
    // स and श blur together inside a word but not at its start: साल and शाल are
    // different words, and a child reading one for the other has misread it.
    s = Array.from(s).map(function (c, i) {
      if (c === "स" && i > 0) return "श";
      return PHON_FOLD[c] !== undefined ? PHON_FOLD[c] : c;
    }).join("");
    s = s.replace(/्/g, "").replace(/़/g, "");
    // Long ā is not deleted: मान and मन, काम and कम are different words.
    s = s.replace(/ी+/g, "ी").replace(/ू+/g, "ू");
    return s;
  }

  function similarity(a, b) {
    if (!a || !b) return 0;
    // English speech transcripts use inconsistent capitalization. Match Latin
    // words case-insensitively and do not apply Hindi spelling folds to them.
    if (/^[A-Za-z]+$/.test(a) && /^[A-Za-z]+$/.test(b)) return a.toLowerCase() === b.toLowerCase() ? 1 : 0;
    var direct = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
    var ka = phoneticKey(a), kb = phoneticKey(b);
    var folded = ka && kb ? 1 - levenshtein(ka, kb) / Math.max(ka.length, kb.length) : 0;
    return Math.max(direct, folded * 0.97);
  }

  var MATCH_THRESHOLD = 0.78;
  var STUMBLE_MIN = 0.45;
  // A substitution at or above this is close enough not to be worth listing as
  // a stumble. It was hard-coded as 0.82 in stuckFromStatus; this is the one
  // place it lives now, at the value the accuracy set was calibrated against.
  var STRONG_THRESHOLD = 0.82;

  function align(expected, heard) {
    var n = expected.length, m = heard.length;
    var i, j;
    var score = [], back = [];
    for (i = 0; i <= n; i++) { score.push(new Array(m + 1).fill(0)); back.push(new Array(m + 1).fill("")); }
    for (i = 1; i <= n; i++) { score[i][0] = score[i - 1][0] - 0.6; back[i][0] = "skip"; }
    for (j = 1; j <= m; j++) { score[0][j] = score[0][j - 1] - 0.5; back[0][j] = "extra"; }
    for (i = 1; i <= n; i++) {
      for (j = 1; j <= m; j++) {
        var s = similarity(expected[i - 1], heard[j - 1]);
        var diag = score[i - 1][j - 1] + (s >= MATCH_THRESHOLD ? s : s - 0.8);
        var up = score[i - 1][j] - 0.6;
        var left = score[i][j - 1] - 0.5;
        if (diag >= up && diag >= left) { score[i][j] = diag; back[i][j] = "diag"; }
        else if (up >= left) { score[i][j] = up; back[i][j] = "skip"; }
        else { score[i][j] = left; back[i][j] = "extra"; }
      }
    }
    var status = new Array(n).fill("skip");
    var sims = new Array(n).fill(0);
    var heardAt = new Array(n).fill(-1);
    i = n; j = m;
    while (i > 0) {
      var step = back[i][j] || "skip";
      if (step === "diag") {
        var sc = similarity(expected[i - 1], heard[j - 1]);
        var latinSub = /^[A-Za-z]+$/.test(expected[i - 1]) && /^[A-Za-z]+$/.test(heard[j - 1]);
        status[i - 1] = sc >= MATCH_THRESHOLD ? "match" : (sc >= STUMBLE_MIN || latinSub ? "sub" : "skip");
        sims[i - 1] = sc;
        heardAt[i - 1] = j - 1;
        i--; j--;
      } else if (step === "skip") {
        status[i - 1] = "skip"; i--;
      } else {
        j--;
        if (j <= 0) { status[i - 1] = "skip"; i--; j = 0; }
      }
    }
    var used = new Set(heardAt.filter(function (offset) { return offset >= 0; }));
    var repeatAt = heardAt.map(function (offset, index) {
      if (offset < 0 || status[index] !== "match") return false;
      return [offset - 1, offset + 1].some(function (near) {
        return heard[near] && !used.has(near) && heard[near].toLowerCase() === heard[offset].toLowerCase();
      });
    });
    var lastHeardIndex = -1;
    heardAt.forEach(function (offset, index) { if (offset >= 0) lastHeardIndex = index; });
    return { status: status, sims: sims, heardAt: heardAt, repeatAt: repeatAt, lastHeardIndex: lastHeardIndex };
  }

  function inferLevel(acc, wpm, matched) {
    if (matched < 3) return "beginner";
    if (wpm >= 50 && acc >= 0.85) return "story";
    if (wpm >= 35 || acc >= 0.70) return "para";
    if (wpm >= 20 || acc >= 0.45) return "word";
    if (wpm >= 10 || acc >= 0.25) return "letter";
    return "beginner";
  }

  function fluencyGuard(level, wpm) {
    var l = level;
    if (l === "story" && wpm < 30) l = "para";
    if (l === "para" && wpm < 18) l = "word";
    if (l === "word" && wpm < 8) l = "letter";
    return l;
  }

  function scoreRun(expected, heard, seconds) {
    var tokens = tokenize(expected);
    var spoken = tokenize(heard);
    var res = align(tokens, spoken);
    var matched = 0, sub = 0, skipped = 0;
    res.status.forEach(function (s) {
      if (s === "match") matched++;
      else if (s === "sub") sub++;
      else skipped++;
    });
    var lastMatched = -1;
    res.status.forEach(function (st, idx) { if (st === "match") lastMatched = idx; });
    var attempted = matched + sub;
    var mins = Math.max(seconds, 5) / 60;
    var wpm = Math.min(WPM_CEILING, Math.round(matched / mins));
    var acc = attempted ? matched / attempted : 0;
    var level = inferLevel(acc, wpm, matched);
    var readShare = tokens.length ? matched / tokens.length : 0;
    if (readShare < 0.25 && level !== "beginner") level = "letter";
    if (readShare < 0.5 && (level === "para" || level === "story")) level = "word";
    if (readShare < 0.85 && level === "story") level = "para";
    // Accuracy alone cannot make a slow reading fluent: a level may not exceed
    // what the rate supports.
    level = fluencyGuard(level, wpm);
    return {
      tokens: tokens,
      status: res.status,
      sims: res.sims,
      heardAt: res.heardAt, repeatAt: res.repeatAt, lastHeardIndex: res.lastHeardIndex, spokenTokens: spoken,
      matched: matched,
      attempted: attempted,
      skipped: skipped,
      wpm: wpm,
      acc: acc,
      level: level,
      group: PB_LEVELS[level].group,
      stuck: stuckFromStatus(tokens, res.status, res.sims),
      coverage: tokens.length ? matched / tokens.length : 0,
      seconds: seconds
    };
  }

  function stuckFromStatus(tokens, status, sims) {
    var lastMatched = -1;
    for (var k = 0; k < status.length; k++) if (status[k] === "match") lastMatched = k;
    if (lastMatched < 1) return [];
    var out = [], run = [];
    function flush() {
      if (!run.length) return;
      var phrase = run.length > 3 ? run.slice(0, 3).join(" ") + "…" : run.join(" ");
      if (out.length < 6 && out.indexOf(phrase) === -1) out.push(phrase);
      run = [];
    }
    for (var i = 0; i < lastMatched; i++) {
      var bad = status[i] === "skip" || (status[i] === "sub" && sims[i] < STRONG_THRESHOLD);
      if (bad) run.push(tokens[i]);
      else flush();
    }
    flush();
    var tail = tokens.slice(lastMatched + 1).filter(function (t) { return t && t.length; });
    if (tail.length && out.length < 6) {
      var rest = tail.length > 3 ? tail.slice(0, 3).join(" ") + "…" : tail.join(" ");
      if (out.indexOf(rest) === -1) out.push(rest);
    }
    return out.slice(0, 6);
  }

  function adviceFor(level, wpm, acc) {
    var map = {
      beginner: "अक्षर पहचान से शुरू करें — रोज़ 5 अक्षर, चित्र के साथ। पढ़ने से पहले बोलकर सुनाएँ।",
      letter: "अक्षर जोड़कर दो-अक्षर शब्द बनाइए (का, मा, नी)। हफ़्ते में एक बार दोबारा जाँचें।",
      word: "शब्द पढ़ने का अभ्यास, फिर छोटे वाक्य। गति से पहले शुद्धता पर काम करें।",
      para: "अनुच्छेद रोज़ पढ़वाएँ और 60 सेकंड का समय नापें। लक्ष्य: " + Math.max(wpm + 10, 30) + " शब्द/मिनट।",
      story: "कहानी पढ़ने के बाद दो सवाल पूछें — समझ जाँचिए। यह बच्चा बाकी समूह को पढ़ा सकता है।"
    };
    var base = map[level] || map.word;
    if (acc < 0.7) base += " शुद्धता कम है (" + Math.round(acc * 100) + "%) — रफ़्तार छोड़कर शब्द साफ़ कराएँ।";
    return base;
  }

  /* ---------- reading session ---------- */

  /* ---------- reading screen ---------- */
  var SESSION_SECONDS = 60;
  var WPM_CEILING = 180;

  function currentPassageText() {
    return state.passage ? state.passage.text : "";
  }

  function renderRead() {
    var text = currentPassageText();
    var name = $("#student-name").value.trim() || state.studentName || "Student";
    state.studentName = name;
    var modeLabel = state.mode === "voice" ? t("read.tabVoice") : state.mode === "typed" ? t("read.tabTyped") : t("read.tabTap");
    $("#read-name").textContent = state.passage ? state.passage.label : t("roster.readingPassage");
    $("#read-sub").textContent = t("read.sub", { mode: modeLabel, name: name });
    $("#read-crumb").textContent = t("read.crumbNow");
    var lang = passageLanguage(state.passage);
    $("#passage-title").textContent = displayClassName() + " · " + assessmentLanguageLabel(lang);
    $("#typed-input").lang = lang;
    $("#typed-input").setAttribute("aria-label", t("assessment.typedLabel"));
    $("#mode-hint").textContent = hintForMode(state.mode);

    var host = $("#passage");
    host.lang = lang;
    host.innerHTML = "";
    var tokens = displayPassageTokens(text);
    tokens.forEach(function (t, i) {
      var span = el("span", "w", t.word);
      span.setAttribute("data-i", t.index);
      if (t.space) span.appendChild(document.createTextNode(" "));
      host.appendChild(span);
    });
    host.classList.toggle("is-tappable", state.mode === "tap");

    $$(".mode-tab").forEach(function (b) {
      var on = b.getAttribute("data-mode") === state.mode;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.setAttribute("tabindex", on ? "0" : "-1");
    });
    $("#block-voice").hidden = state.mode !== "voice";
    $("#seconds-wrap").hidden = state.mode === "voice";
    $("#clock").hidden = state.mode !== "voice";
    $("#btn-stop").textContent = state.mode === "voice" ? "Stop & score" : "Score reading";
    $("#block-typed").hidden = state.mode !== "typed";
    $("#block-tap").hidden = state.mode !== "tap";
    $("#mic-state").textContent = t("read.micOff");
    $("#mic-state").classList.remove("is-live");
    $("#mic-error").hidden = true;
    $("#typed-input").value = "";
    $("#typed-count").textContent = "0 " + t("count.wordsTyped");
    $("#tap-count").textContent = "0 " + t("count.wordsTapped");
    $("#clock").textContent = "1:00";
    $("#clock").classList.remove("is-low");
    $("#live-stat").textContent = "0 wpm";
    $("#live-stat").classList.add("is-hidden");
    $("#live-taps").classList.add("is-hidden");
    $("#btn-run").hidden = false;
    $("#btn-run").textContent = state.mode === "voice" ? "Start reading" : "Start check";
    $("#btn-stop").hidden = true;
    $("#btn-run").disabled = false;
    state.session = null;
    resetRecording();
  }

  function renderReadLabels() {
    var modeName = state.mode === "voice" ? t("read.tabVoice") : state.mode === "typed" ? t("read.tabTyped") : t("read.tabTap");
    $("#read-sub").textContent = t("read.sub", { mode: modeName, name: state.studentName || t("read.student") });
    $("#mode-hint").textContent = hintForMode(state.mode);
    $("#passage-title").textContent = displayClassName() + " · " + assessmentLanguageLabel(passageLanguage(state.passage));
    $("#typed-input").setAttribute("aria-label", t("assessment.typedLabel"));
    $("#btn-stop").textContent = state.mode === "voice" ? t("read.stop") : t("read.score");
    $("#btn-run").textContent = t("read.start");
  }

  function hintForMode(mode) {
    if (mode === "voice") return t("hint.voice");
    if (mode === "typed") return t("hint.typed");
    return t("hint.tap");
  }

  function displayPassageTokens(text) {
    var out = [], index = 0;
    displayTokens(text).forEach(function (raw) {
      out.push({ word: raw, index: normalizeToken(raw) ? index++ : -1 });
    });
    out.forEach(function (token, i) { token.space = i < out.length - 1; });
    return out;
  }

  function clearHighlight() {
    $$("#passage .w").forEach(function (w) { w.classList.remove("read", "tapped"); });
  }

  /* ---------- session ---------- */
  function startSession() {
    var text = currentPassageText();
    if (!countWords(text)) { toast(t("toast.pickPassage")); return; }
    state.session = {
      startedAt: performance.now(),
      running: true,
      heard: "",
      interim: "",
      tapped: {},
      recognition: null,
      timer: null
    };
    $("#btn-run").hidden = true;
    $("#btn-stop").hidden = false;
    $("#btn-stop").disabled = false;
    $$(".mode-tab").forEach(function (b) { b.disabled = true; });
    clearHighlight();
    if (state.mode === "voice") {
      $("#mic-error").hidden = true;
      $("#clock").textContent = "1:00";
      $("#clock").classList.remove("is-low");
      startVoice(state.session);
      if (state.session.running) startTickLoop(state.session);
    }
    $("#live-taps").classList.toggle("is-hidden", state.mode !== "tap");
    if (state.mode !== "tap") $("#live-taps").classList.add("is-hidden");
  }

  // The record meter is driven by the frame clock, not a timer: it stays smooth
  // when the browser is busy and it stops dead when the tab is hidden. The DOM
  // is written only when the displayed value changes, so a frame does no work
  // it does not need and never reads layout.
  function startTickLoop(s) {
    stopTickLoop(s);
    if (typeof requestAnimationFrame !== "function") { s.timer = setInterval(tick, 120); return; }
    var loop = function () {
      if (!state.session || state.session !== s || !s.running) { s.raf = 0; return; }
      tick();
      s.raf = requestAnimationFrame(loop);
    };
    s.raf = requestAnimationFrame(loop);
  }

  function stopTickLoop(s) {
    if (!s) return;
    if (s.raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(s.raf);
    if (s.timer) clearInterval(s.timer);
    s.raf = 0;
    s.timer = 0;
  }

  function tick() {
    var s = state.session;
    if (!s || !s.running) return;
    var elapsed = (performance.now() - s.startedAt) / 1000;
    var left = Math.max(0, SESSION_SECONDS - elapsed);
    var clockText = formatClock(left);
    var clockNode = $("#clock");
    if (clockNode.textContent !== clockText) {
      clockNode.textContent = clockText;
      clockNode.classList.toggle("is-low", left <= 10);
    }
    updateLive(elapsed);
    if (left <= 0) stopSession(true);
  }

  function updateLive(elapsed) {
    var s = state.session;
    if (!s) return;
    var matched = state.mode === "tap"
      ? Object.keys(s.tapped).filter(function (k) { return s.tapped[k]; }).length
      : countMatchedLive(s);
    if (state.mode === "tap") {
      var el2 = $("#live-taps");
      el2.textContent = t("count.tappedShort", { n: matched });
      el2.classList.remove("is-hidden");
    }
    if (state.mode === "voice" && s.voiceConfirmed && elapsed >= 2) {
      var mins = Math.max(elapsed, 5) / 60;
      $("#live-stat").textContent = Math.round(matched / mins) + " wpm";
      $("#live-stat").classList.remove("is-hidden");
    }
  }

  function countMatchedLive(s) {
    var spoken = tokenize(s.heard + " " + s.interim);
    if (!spoken.length) return 0;
    var res = align(tokenize(currentPassageText()), spoken);
    var n = 0;
    res.status.forEach(function (st) { if (st === "match") n++; });
    return n;
  }

  function voiceRunIsActive(run) {
    return state.session === run && run.running;
  }

  function failVoiceRun(run) {
    if (!voiceRunIsActive(run)) return;
    run.running = false;
    stopTickLoop(run);
    clearTimeout(run.voiceStopTimer);
    if (run.recognition) { try { run.recognition.abort(); } catch (e) {} }
    stopRecording();
    clearHighlight();
    $("#mic-state").textContent = t("read.micOff");
    $("#mic-state").classList.remove("is-live");
    $("#mic-error").hidden = false;
    $("#clock").textContent = "1:00";
    $("#clock").classList.remove("is-low");
    $("#live-stat").classList.add("is-hidden");
    $("#btn-stop").hidden = true;
    $("#btn-run").hidden = false;
    $("#btn-run").textContent = "Try Live Mic again";
    $$(".mode-tab").forEach(function (b) { b.disabled = false; });
  }

  function startVoice(run) {
    var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition || navigator.onLine === false) { failVoiceRun(run); return; }
    try {
      var rec = new Recognition();
      run.recognition = rec;
      rec.lang = passageLanguage(state.passage) === "en" ? "en-IN" : "hi-IN";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onstart = function () {
        if (!voiceRunIsActive(run) || run.voiceStopping) return;
        $("#mic-state").textContent = "Listening";
        $("#mic-state").classList.add("is-live");
      };
      rec.onresult = function (event) {
        if (!voiceRunIsActive(run)) return;
        var finalText = "", interim = "";
        for (var i = event.resultIndex; i < event.results.length; i++) {
          var chunk = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalText += chunk + " ";
          else interim += chunk + " ";
        }
        if ((finalText + interim).trim()) run.voiceConfirmed = true;
        if (finalText) run.heard += finalText;
        run.interim = interim;
        paintLive();
      };
      // A reported no-match or no-speech is evidence the recognizer evaluated the
      // audio. An empty end event (even after onstart) is not evidence of silence.
      rec.onnomatch = function () {
        if (voiceRunIsActive(run)) run.voiceConfirmed = true;
      };
      rec.onerror = function (event) {
        if (!voiceRunIsActive(run)) return;
        if (event && event.error === "no-speech") run.voiceConfirmed = true;
        else failVoiceRun(run);
      };
      rec.onend = function () {
        if (!voiceRunIsActive(run)) return;
        if (run.voiceStopping) { finishVoiceStop(run); return; }
        if (!run.voiceConfirmed) { failVoiceRun(run); return; }
        try { rec.start(); } catch (e) { failVoiceRun(run); }
      };
      $("#mic-state").textContent = "Starting mic…";
      rec.start();
      if (voiceRunIsActive(run)) startRecording();
    } catch (e) { failVoiceRun(run); }
  }

  function finishVoiceStop(run) {
    if (!voiceRunIsActive(run)) return;
    if (!run.voiceConfirmed) { failVoiceRun(run); return; }
    clearTimeout(run.voiceStopTimer);
    finishSession(run, run.voiceSeconds);
  }

  function paintLive() {
    var s = state.session;
    if (!s) return;
    var tokens = tokenize(currentPassageText());
    var res = align(tokens, tokenize(s.heard + " " + s.interim));
    $$("#passage .w").forEach(function (w, i) {
      w.classList.toggle("read", res.status[Number(w.getAttribute("data-i"))] === "match");
    });
  }

  /* ---------- recording (for the result player) ---------- */
  function startRecording() {
    if (!navigator.mediaDevices || !window.MediaRecorder) return;
    var run = state.session;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      if (state.session !== run || !run.running) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }
      try {
        var rec = new MediaRecorder(stream);
        var chunks = [];
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          if (!run.result || state.session !== run || !chunks.length) return;
          var blob = new Blob(chunks, { type: chunks[0].type });
          var url = URL.createObjectURL(blob);
          state.recordUrl = url;
          run.result.hasAudio = true;
          if (state.view === "result" && state.result === run.result) renderPlayer(run.result);
          peaksFromBlob(blob).then(function (peaks) {
            if (state.recordUrl === url) state.recordPeaks = peaks;
          });
        };
        rec.start();
        state.recorder = rec;
      } catch (e) { stream.getTracks().forEach(function (t) { t.stop(); }); }
    }).catch(function () {});
  }

  function resetRecording() {
    if (state.recordUrl) {
      if (state.audioEl && state.audioEl.src === state.recordUrl) { state.audioEl.pause(); state.audioEl = null; }
      URL.revokeObjectURL(state.recordUrl);
    }
    state.recordUrl = null;
    state.recordPeaks = null;
    state.recorder = null;
  }

  function stopRecording() {
    var rec = state.recorder;
    state.recorder = null;
    if (rec && rec.state !== "inactive") { try { rec.stop(); } catch (e) {} }
  }

  function peaksFromBlob(blob) {
    return new Promise(function (resolve) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) { resolve(null); return; }
      blob.arrayBuffer().then(function (buf) {
        var ctx = new AudioCtx();
        ctx.decodeAudioData(buf.slice(0), function (audio) {
          var data = audio.getChannelData(0);
          var buckets = 90, step = Math.floor(data.length / buckets) || 1, peaks = [];
          for (var i = 0; i < buckets; i++) {
            var max = 0;
            for (var j = 0; j < step; j++) {
              var v = Math.abs(data[i * step + j] || 0);
              if (v > max) max = v;
            }
            peaks.push(max);
          }
          ctx.close();
          resolve(peaks);
        }, function () { ctx.close(); resolve(null); });
      }).catch(function () { resolve(null); });
    });
  }

  /* ---------- stop and score ---------- */
  function stopSession(auto) {
    var s = state.session;
    if (!s || !s.running || s.voiceStopping) return;
    if (state.mode === "voice") {
      s.voiceSeconds = auto ? SESSION_SECONDS : Math.min(SESSION_SECONDS, (performance.now() - s.startedAt) / 1000);
      s.voiceSeconds = Math.max(1, s.voiceSeconds);
      s.voiceStopping = true;
      stopTickLoop(s);
      $("#btn-stop").disabled = true;
      // Give Chrome a moment to deliver any last transcript before judging an empty run.
      s.voiceStopTimer = setTimeout(function () { finishVoiceStop(s); }, 1500);
      try { s.recognition.stop(); } catch (e) { failVoiceRun(s); }
      return;
    }
    var stated = Number($("#read-seconds").value);
    if (!isFinite(stated) || stated <= 0) stated = SESSION_SECONDS;
    finishSession(s, Math.min(SESSION_SECONDS, Math.max(5, stated)));
  }

  function finishSession(s, elapsed) {
    s.running = false;
    stopTickLoop(s);
    $("#mic-state").textContent = t("read.micOff");
    $("#mic-state").classList.remove("is-live");
    $$(".mode-tab").forEach(function (b) { b.disabled = false; });

    var heard = "";
    if (state.mode === "voice") heard = s.heard + " " + s.interim;
    else if (state.mode === "typed") heard = $("#typed-input").value;
    else {
      var tokens = displayPassageTokens(currentPassageText());
      var picked = [];
      tokens.forEach(function (t, i) { if (s.tapped[t.index]) picked.push(t.word); });
      heard = picked.join(" ");
    }

    state.result = assessmentResult(state.studentName || "Student", state.mode, state.passage, heard, elapsed);
    if (state.mode === "tap") state.result.tapMarks = Object.assign({}, s.tapped);
    s.result = state.result;
    stopRecording();
    saveAssessment(state.result);
    go("result");
  }

  function assessmentResult(name, mode, passage, heard, seconds) {
    return {
      name: name, mode: mode, passage: passage, seconds: seconds, language: passageLanguage(passage),
      score: scoreRun(passage ? passage.text : "", heard, seconds), hasAudio: false, ts: Date.now()
    };
  }

  function saveAssessment(result) {
    var res = result.score;
    state.classRows.push({
      name: result.name, wpm: res.wpm, acc: res.acc, level: res.level, group: res.group,
      stuck: res.stuck, coverage: res.coverage, mode: result.mode,
      passage: result.passage ? result.passage.label : "",
      passageText: result.passage ? result.passage.text : "",
      language: result.language,
      seconds: Math.round(result.seconds * 100) / 100, ts: result.ts
    });
    saveClass();
  }

  /* ---------- result screen ---------- */
  function renderResult() {
    renderChrome();
    var r = state.result;
    if (!r) {
      $("#result-passage-body").textContent = t("empty.noResult");
      $("#word-review").hidden = true;
      $("#word-practice").hidden = true;
      return;
    }
    $("#result-crumb").textContent = t("roster.resultCrumb", { name: r.name });
    $("#result-passage").textContent = r.passage ? r.passage.label : "Passage";
    $("#result-title").textContent = r.passage ? r.passage.label : "Passage";
    $("#result-meta").textContent = t("result.meta", { name: displayClassName() + " · " + assessmentLanguageLabel(r.language), seconds: Math.round(r.seconds) });

    var lastMatch = -1;
    r.score.status.forEach(function (st, i) { if (st === "match") lastMatch = i; });
    var host = $("#result-passage-body");
    host.lang = r.language;
    renderReviewedPassage(r, host);

    var m = motion();
    if (m) m.countUp($("#fig-wpm"), r.score.wpm);
    else $("#fig-wpm").textContent = r.score.wpm;
    $("#fig-target").textContent = r.score.wpm >= TARGET_WPM
      ? t("target.met", { target: TARGET_WPM })
      : t("target.short", { target: TARGET_WPM, short: TARGET_WPM - r.score.wpm });
    var flag = $("#fig-flag");
    if (flag) {
      flag.textContent = r.score.group === 1 ? t("flag.1") : r.score.group === 2 ? t("flag.2") : t("flag.3");
      flag.className = "figure-flag flag-" + r.score.group;
      flag.hidden = false;
    }
    $("#fig-level").textContent = levelName(r.score.level);
    $("#fig-level-sub").textContent = "ASER · " + groupName(r.score.group);
    var stumbles = 0;
    r.score.status.forEach(function (st, i) {
      if (st === "sub") stumbles++;
      else if (st === "skip" && i < lastMatch) stumbles++;
    });
    $("#fig-stumble").textContent = stumbles;
    var secs = Math.round(r.seconds);
    var secLabel = t(secs === 1 ? "seconds.one" : "seconds.many", { n: secs });
    $("#result-note").textContent = r.mode === "voice"
      ? t("note.voice", { seconds: secLabel })
      : r.mode === "typed"
        ? t("note.typed", { seconds: secLabel })
        : r.mode === "batch"
          ? (r.trimmed ? t("note.batchTrimmed") : t("note.batch", { seconds: secLabel }))
          : t("note.tap", { seconds: secLabel });
    $("#btn-back-setup").textContent = t(r.mode === "batch" ? "result.backToClips" : "result.newAssessment");
    $("#btn-save-next").hidden = r.mode === "batch";
    var saveLabel = $("#btn-save-next").querySelector("[data-i18n]");
    if (saveLabel) saveLabel.textContent = t("result.saveNext");

    renderPlayer(r);
    renderResultRail();
  }

  function iconButton(node, icon, label) {
    node.type = "button";
    node.setAttribute("aria-label", label);
    node.replaceChildren(uiIcon(icon));
    return node;
  }

  function uiIcon(icon) {
    var shapes = {
      play: ["M9 5.5 19 12 9 18.5Z"],
      pause: ["M9 5.5v13m6-13v13"],
      close: ["m6 6 12 12M18 6 6 18"],
      next: ["M4.5 12h14m-5-5 5 5-5 5"],
      speaker: ["M11 5.5 6 9H3.5v6H6l5 3.5z", "M15 9a4 4 0 0 1 0 6m2.5-8.5a7.5 7.5 0 0 1 0 11"],
      add: ["M12 5v14M5 12h14"],
      check: ["m5 12 4.5 4.5L19 7"],
      copy: ["M8 8h12v12H8z", "M16 8V4H4v12h4"]
    };
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    shapes[icon].forEach(function (d) {
      var path = document.createElementNS(ns, "path");
      path.setAttribute("d", d);
      svg.appendChild(path);
    });
    return svg;
  }

  function reviewWordLanguage(word, fallback) {
    if (/[\u0900-\u097f]/.test(word) && !/[A-Za-z]/.test(word)) return "hi";
    if (/[A-Za-z]/.test(word) && !/[\u0900-\u097f]/.test(word)) return "en";
    return fallback === "hi" ? "hi" : "en";
  }

  function reviewVerdict(result, index) {
    var score = result.score;
    if (index < 0 || !score || !score.status) return { kind: "unscored" };
    if (result.mode === "tap") {
      if (!result.tapMarks) return { kind: "unscored" };
      if (result.tapMarks[index]) return { kind: "correct", note: "word.noteTapMatch" };
      return { kind: "unscored", note: "word.noteTapUnmarked" };
    }
    var input = score.spokenTokens || [];
    var at = (score.heardAt || [])[index];
    if (at >= 0 && score.status[index] !== "match") return { kind: "different", heard: input[at] };
    if (score.status[index] === "match") {
      if ((score.repeatAt || [])[index]) return { kind: "repeat", heard: input[at] };
      return { kind: "correct", heard: input[at] };
    }
    if (input.length && score.lastHeardIndex > index) return { kind: "skip" };
    return { kind: "unscored" };
  }

  function pronounceReviewWord(word, lang) {
    var note = $("#word-review-audio-note");
    var synth = window.speechSynthesis;
    if (!synth || typeof window.SpeechSynthesisUtterance !== "function") {
      note.textContent = t("word.voiceMissing", { language: assessmentLanguageLabel(lang) });
      return;
    }
    var pickVoice = function () {
      var all = synth.getVoices() || [];
      var same = all.filter(function (voice) {
        return String(voice.lang || "").toLowerCase().split(/[-_]/)[0] === lang;
      });
      var preferred = lang + "-in";
      var exact = function (voice) {
        return String(voice.lang || "").toLowerCase().replace(/_/g, "-") === preferred;
      };
      return same.find(function (v) { return exact(v) && v.localService === true; })
        || same.find(function (v) { return v.localService === true; })
        || same.find(exact)
        || same[0]
        || null;
    };
    var speak = function () {
      var voice = pickVoice();
      try {
        if (state.audioEl) state.audioEl.pause();
        synth.cancel();
        var utterance = new SpeechSynthesisUtterance(word);
        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang;
        } else {
          utterance.lang = lang === "en" ? "en-IN" : "hi-IN";
        }
        utterance.rate = .78;
        state.reviewSpeech = utterance;
        utterance.onend = function () { if (state.reviewSpeech === utterance) state.reviewSpeech = null; };
        utterance.onerror = function (error) {
          if (state.reviewSpeech === utterance) state.reviewSpeech = null;
          if (error.error !== "canceled" && error.error !== "interrupted") note.textContent = t("word.voiceFailed");
        };
        note.textContent = voice ? "" : t("word.voiceMissing", { language: assessmentLanguageLabel(lang) });
        // Chrome drops an utterance queued in the same tick as cancel().
        setTimeout(function () { synth.speak(utterance); }, 60);
      } catch (_) { note.textContent = t("word.voiceFailed"); }
    };
    if ((synth.getVoices() || []).length) { speak(); return; }
    // Some browsers list voices only after the voiceschanged event.
    var waited = false;
    var once = function () { if (waited) return; waited = true; speak(); };
    if (typeof synth.addEventListener === "function") synth.addEventListener("voiceschanged", once);
    setTimeout(once, 400);
  }

  function practiceEntries(result, tokens) {
    var seen = new Set();
    return tokens.filter(function (token) {
      if (token.index < 0 || !result.practiceWords.has(token.index)) return false;
      var key = normalizeToken(token.word).toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).map(function (token) { return String(token.word).replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ""); });
  }

  function renderWordReview(result, tokens, shouldScroll) {
    var target = tokens.find(function (token) { return token.index === result.reviewIndex; });
    var panel = $("#word-review");
    panel.hidden = !target;
    var list = practiceEntries(result, tokens);
    var listBox = $("#word-practice-list");
    $("#word-practice").hidden = !list.length;
    $("#word-practice-summary").textContent = t("word.practiceCount", { n: list.length });
    listBox.value = list.join("\n");
    listBox.lang = result.language;
    $("#word-practice-copy").onclick = async function () {
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error();
        await navigator.clipboard.writeText(listBox.value);
        toast(t("word.copied"));
      } catch (_) {
        listBox.focus();
        listBox.select();
        toast(t("word.copyManually"));
      }
    };
    $$("#result-passage-body .result-word").forEach(function (button) {
      var index = +button.dataset.wordIndex;
      var selected = result.practiceWords.has(index);
      var open = !!target && index === target.index;
      button.setAttribute("aria-expanded", String(open));
      button.classList.toggle("word-open", open);
      button.classList.toggle("word-selected", selected);
      button.setAttribute("aria-label", t(selected ? "word.buttonSelected" : "word.button", {
        word: button.textContent, status: t("word.state." + reviewVerdict(result, index).kind)
      }));
    });
    if (!target) return;
    var word = String(target.word).replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, "");
    var lang = reviewWordLanguage(word, result.language);
    var verdict = reviewVerdict(result, target.index);
    var selected = result.practiceWords.has(target.index);
    var heading = $("#word-review-title");
    heading.textContent = target.word;
    heading.lang = lang;
    var badge = $("#word-review-verdict");
    badge.className = "word-verdict word-" + verdict.kind;
    badge.textContent = t("word.state." + verdict.kind);
    var noteKey = verdict.note || "word.note." + verdict.kind;
    $("#word-review-explanation").textContent = t(noteKey, { heard: verdict.heard || "" });
    $("#word-review-evidence").textContent = result.mode === "tap" ? t("word.tapEvidence") : t(result.mode === "typed" ? "word.typedEvidence" : "word.transcriptEvidence");
    $("#word-review-audio-note").textContent = "";
    var speaker = $("#word-review-speak");
    speaker.onclick = function () { pronounceReviewWord(word, lang); };
    var toggle = $("#word-review-toggle");
    toggle.setAttribute("aria-pressed", String(selected));
    toggle.replaceChildren(uiIcon(selected ? "check" : "add"), document.createTextNode(t(selected ? "word.remove" : "word.add")));
    toggle.onclick = function () {
      if (result.practiceWords.has(target.index)) result.practiceWords.delete(target.index);
      else result.practiceWords.add(target.index);
      renderWordReview(result, tokens, false);
    };
    $("#word-review-close").onclick = function () {
      result.reviewIndex = null;
      renderWordReview(result, tokens, false);
      var button = $("#result-passage-body [data-word-index='" + target.index + "']");
      if (button) button.focus({ preventScroll: true });
    };
    if (shouldScroll) panel.scrollIntoView({ block: "nearest" });
  }

  function renderReviewedPassage(result, host) {
    var tokens = displayPassageTokens(result.passage ? result.passage.text : "");
    if (!result.practiceWords) result.practiceWords = new Set();
    host.replaceChildren();
    tokens.forEach(function (token) {
      if (token.index < 0) host.appendChild(document.createTextNode(token.word));
      else {
        var verdict = reviewVerdict(result, token.index);
        var btn = el("button", "w result-word word-" + verdict.kind, token.word);
        btn.lang = reviewWordLanguage(token.word, result.language);
        btn.type = "button";
        btn.dataset.wordIndex = token.index;
        btn.setAttribute("aria-controls", "word-review");
        btn.addEventListener("click", function () {
          result.reviewIndex = result.reviewIndex === token.index ? null : token.index;
          renderWordReview(result, tokens, true);
        });
        host.appendChild(btn);
      }
      if (token.space) host.appendChild(document.createTextNode(" "));
    });
    renderWordReview(result, tokens, false);
  }

  function renderPlayer(r) {
    var host = $("#audio-host");
    host.innerHTML = "";
    if (!r.hasAudio || !state.recordUrl) {
      var note = el("p", "player-note", r.mode === "voice"
        ? t("note.noAudioLive")
        : r.mode === "batch"
          ? "You can play the original clip on the setup screen."
          : t("note.noAudioManual"));
      host.appendChild(note);
      return;
    }
    var wrap = el("div", "player");
    var btn = iconButton(el("button", "play-btn"), "play", t("player.play"));
    var canvas = document.createElement("canvas");
    canvas.className = "wave";
    canvas.width = 640; canvas.height = 34;
    var time = el("span", "player-time", "0:00 / " + formatClock(r.seconds));
    wrap.appendChild(btn);
    wrap.appendChild(canvas);
    wrap.appendChild(time);
    host.appendChild(wrap);
    drawWave(canvas, state.recordPeaks);
    var audio = new Audio(state.recordUrl);
    btn.addEventListener("click", function () {
      if (audio.paused) {
        if (state.audioEl && state.audioEl !== audio) state.audioEl.pause();
        state.audioEl = audio;
        audio.play().catch(function () { toast(t("toast.noPlayback")); });
      }
      else audio.pause();
    });
    audio.addEventListener("timeupdate", function () {
      time.textContent = formatClock(audio.currentTime) + " / " + formatClock(audio.duration || r.seconds);
      drawWave(canvas, state.recordPeaks, audio.duration ? audio.currentTime / audio.duration : 0);
    });
    audio.addEventListener("play", function () { iconButton(btn, "pause", t("player.pause")); });
    audio.addEventListener("pause", function () { iconButton(btn, "play", t("player.play")); });
    audio.addEventListener("ended", function () { iconButton(btn, "play", t("player.play")); });
  }

  function drawWave(canvas, peaks, progress) {
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    var w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!peaks || !peaks.length) {
      ctx.strokeStyle = "#3d6b53";
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      return;
    }
    var n = peaks.length, bw = w / n;
    for (var i = 0; i < n; i++) {
      var bh = Math.max(2, peaks[i] * (h - 4));
      var x = i * bw;
      ctx.fillStyle = (progress != null && i / n <= progress) ? "#0c2018" : "#3d6b53";
      ctx.fillRect(x, (h - bh) / 2, Math.max(1, bw - 1.2), bh);
    }
  }

  function renderResultRail() {
    var students = studentsFromRows(state.classRows);
    var counts = { 1: 0, 2: 0, 3: 0 };
    students.forEach(function (s) { counts[PB_LEVELS[s.latest.level].group]++; });
    $("#rail-count").textContent = t("result.inClass", { n: students.length });
    renderGroupStack($("#rail-stack"), counts);

    var groups = $("#rail-groups");
    groups.innerHTML = "";
    [1, 2, 3].forEach(function (g) {
      var card = el("div", "group-card");
      var top = el("div", "g-top");
      top.appendChild(el("span", "status status-" + (g === 1 ? "red" : g === 2 ? "amber" : "green"), groupChip(g)));
      top.appendChild(el("span", "g-count", t("count.students", { n: counts[g] })));
      card.appendChild(top);
      card.appendChild(el("div", "g-sub", groupBlurb(g)));
      var viewCaption = el("span", "g-view", t("roster.view") + " ");
      viewCaption.appendChild(uiIcon("next"));
      card.appendChild(viewCaption);
      card.addEventListener("click", function () { go("roster"); });
      groups.appendChild(card);
    });

    var lang = state.result ? state.result.language : passageLanguage(state.passage);
    var assessed = studentsFromRows(state.classRows.filter(function (r) { return recordLanguage(r) === lang; })).map(function (s) { return s.latest; });
    var words = topStumbleWords(assessed, 5);
    var localCounts = { 1: 0, 2: 0, 3: 0 };
    assessed.forEach(function (r) { localCounts[PB_LEVELS[r.level].group]++; });
    var chips = $("#rail-words");
    chips.innerHTML = "";
    if (!words.length) chips.appendChild(el("span", "muted", t("empty.noStumbles")));
    words.forEach(function (w) {
      var chip = el("span", "word-chip");
      chip.appendChild(el("b", null, w.word));
      chip.appendChild(el("span", null, String(w.students)));
      chips.appendChild(chip);
    });

    var biggest = !assessed.length ? (state.result ? state.result.score.group : 1) : (localCounts[3] >= localCounts[2] && localCounts[3] >= localCounts[1] ? 3 : (localCounts[2] >= localCounts[1] ? 2 : 1));
    var advice = planForGroup(biggest, words, lang);
    $("#rail-tag").textContent = t("roster.railTag");
    $("#rail-advice-title").textContent = advice.title;
    $("#rail-advice-body").textContent = advice.duration + " · " + advice.summary;
  }

  function groupName(g) {
    return t("group." + g + "short");
  }

  function groupChip(g) {
    return t("groupChip." + g);
  }

  function groupBlurb(g) {
    return t("groupBlurb." + g);
  }

  function groupLevelNames(g) { return PB_GROUPS[g].levels.map(levelName).join("–"); }
  function groupTitle(g) {
    return groupName(g) + " · " + groupLevelNames(g);
  }

  function validStumbles(words) {
    // A previous UI build accidentally stored object placeholders instead of words.
    return (words || []).filter(function (word) { return typeof word === "string" && !word.includes("[object Object]"); });
  }

  function topStumbleWords(rows, limit) {
    var byWord = Object.create(null);
    (rows || []).forEach(function (r) {
      var seen = Object.create(null);
      validStumbles(r.stuck).forEach(function (phrase) {
        String(phrase).split(/\s+/).forEach(function (w) {
          var clean = normalizeToken(w);
          if (!clean || clean.length < 1) return;
          if (seen[clean]) return;
          seen[clean] = true;
          if (!byWord[clean]) byWord[clean] = { word: clean, students: 0 };
          byWord[clean].students++;
        });
      });
    });
    return Object.keys(byWord).map(function (k) { return byWord[k]; })
      .sort(function (a, b) { return b.students - a.students || a.word.localeCompare(b.word); })
      .slice(0, limit);
  }

  function planForGroup(g, words, lang) {
    var top = words.length ? words[0].word : "";
    if (g === 1 && lang === "en") return {
      title: top ? t("assessment.planWord", { word: top }) : t("assessment.plan1"),
      duration: t("plan.duration"), summary: t("assessment.planSummary")
    };
    if (g === 1) {
      return {
        title: top ? t("plan.g1title", { word: top }) : t("plan.g1titlePlain"),
        duration: t("plan.duration"),
        summary: t("plan.g1summary")
      };
    }
    if (g === 2) {
      return {
        title: top ? t("plan.g2title", { word: top }) : t("plan.g2titlePlain"),
        duration: t("plan.duration"),
        summary: t("plan.g2summary")
      };
    }
    return {
      title: t("plan.g3title"),
      duration: t("plan.duration"),
      summary: t("plan.g3summary")
    };
  }

  function groupPercentages(counts) {
    var groups = [1, 2, 3];
    var total = groups.reduce(function (sum, g) { return sum + counts[g]; }, 0);
    if (!total) return { 1: 0, 2: 0, 3: 0 };
    var pct = {}, remaining = 100;
    groups.forEach(function (g) {
      pct[g] = Math.floor(100 * counts[g] / total);
      remaining -= pct[g];
    });
    groups.sort(function (a, b) {
      return (100 * counts[b] % total) - (100 * counts[a] % total) || a - b;
    });
    for (var i = 0; i < remaining; i++) pct[groups[i]]++;
    return pct;
  }

  function renderGroupStack(stack, counts) {
    var pct = groupPercentages(counts);
    stack.innerHTML = "";
    [1, 2, 3].forEach(function (g) {
      if (!pct[g]) return;
      var seg = el("span", "stack-g" + g, pct[g] + "%");
      seg.style.flex = pct[g];
      seg.title = groupChip(g) + ": " + counts[g] + " students (" + pct[g] + "%)";
      stack.appendChild(seg);
    });
    if (!stack.children.length) stack.appendChild(el("span", "stack-empty", "No data"));
  }

  /* ---------- roster ---------- */
  function renderRoster() {
    renderChrome();
    var students = studentsFromRows(state.classRows);
    var counts = { 1: 0, 2: 0, 3: 0 };
    students.forEach(function (s) { counts[PB_LEVELS[s.latest.level].group]++; });
    renderGroupStack($("#roster-stack"), counts);
    var pending = unassessedNames();
    $("#roster-view-label").textContent = students.length
      ? t(students.length === 1 ? "roster.viewKanbanOne" : "roster.viewKanban", { n: students.length })
      : pending.length
        ? t("roster.viewList", { n: pending.length })
        : t("roster.viewNone");
    var hasClear = !!state.clearUndo, hasImport = !!state.importUndo;
    $("#roster-recovery").hidden = !(hasClear || hasImport || (students.length === 0 && pending.length === 0));
    $("#btn-undo-clear").hidden = !hasClear;
    $("#btn-undo-import").hidden = !hasImport;
    $("#btn-restore-samples").hidden = !(students.length === 0 && pending.length === 0);
    $("#roster-recovery-note").textContent = hasClear
      ? t("roster.classClearedNote")
      : hasImport
        ? t("roster.importedNote", { n: state.importUndo.added })
        : t("roster.emptyNote");
    $("#privacy-label").textContent = state.anonymized ? t("roster.privacyOn") : t("roster.privacyOff");
    $("#print-date").textContent = t("print.printed") + " " + longDate(Date.now()) + " · " + students.length + " " + t("print.students");
    var allSample = state.classRows.length > 0 && state.classRows.every(isSeedRow);
    var showNote = allSample && !state.roster.length && !sampleNoteDismissed();
    $("#sample-note").hidden = !showNote;
    if (showNote) {
      $("#sample-note-text").textContent = t("roster.sampleNote", { n: students.length }) + " " + t("assessment.hindiSamples");
    }

    $("#kanban").hidden = students.length === 0 && pending.length > 0;
    var sorted = students.slice().sort(sortStudents);
    var q = state.search.trim().toLowerCase();
    if (q) sorted = sorted.filter(function (s) { return displayName(s).toLowerCase().indexOf(q) >= 0; });

    var kanban = $("#kanban");
    kanban.innerHTML = "";
    [1, 2, 3].forEach(function (g) {
      var col = el("div", "column");
      var head = el("div", "col-head");
      var titleNode = el("span", "col-title", groupTitle(g));
      titleNode.lang = state.lang;
      head.appendChild(titleNode);
      head.appendChild(el("span", "col-count", "(" + counts[g] + ")"));
      if (students.length) head.appendChild(el("span", "print-share", groupPercentages(counts)[g] + "%"));
      col.appendChild(head);
      col.appendChild(el("p", "col-sub", groupLevelNames(g)));
      var list = el("div", "col-list");
      var items = sorted.filter(function (s) { return PB_LEVELS[s.latest.level].group === g; });
      if (!items.length) list.appendChild(el("div", "col-empty", q ? t("empty.noMatch") : t("empty.noStudents")));
      items.forEach(function (s) { list.appendChild(studentCard(s, g)); });
      col.appendChild(list);
      kanban.appendChild(col);
    });
    renderPending(pending);
  }

  function unassessedNames() {
    var checked = Object.create(null);
    studentsFromRows(state.classRows).forEach(function (s) { checked[normalizeNameKey(s.name)] = true; });
    var term = state.search.trim().toLowerCase();
    return rosterNames().filter(function (n) {
      if (checked[normalizeNameKey(n)]) return false;
      return !term || n.toLowerCase().indexOf(term) >= 0;
    });
  }

  function renderPending(pending) {
    var host = $("#roster-pending");
    host.hidden = !pending.length;
    if (!pending.length) { $("#roster-pending-list").innerHTML = ""; return; }
    $("#roster-pending-count").textContent = t("count.students", { n: pending.length });
    var list = $("#roster-pending-list");
    list.innerHTML = "";
    pending.forEach(function (name) {
      var wrap = el("span", "pending-chip");
      var b = el("button", "pending-name", name);
      b.type = "button";
      b.title = "Start a check for " + name;
      b.addEventListener("click", function () {
        state.studentName = name;
        go("setup");
        $("#student-name").value = name;
        $("#student-name").focus();
        toast(t("toast.readyFor", { name: name }));
      });
      wrap.appendChild(b);
      var x = iconButton(el("button", "pending-x"), "close", "Remove " + name + " from the class list");
      x.title = "Remove from the class list";
      x.addEventListener("click", function () { removeFromRoster(name); });
      wrap.appendChild(x);
      list.appendChild(wrap);
    });
  }

  function displayName(s) {
    if (!state.anonymized) return s.name;
    var students = studentsFromRows(state.classRows);
    var idx = students.map(function (x) { return x.name; }).indexOf(s.name) + 1;
    return t("roster.anonName", { n: (idx < 10 ? "0" + idx : idx) });
  }

  function sortStudents(a, b) {
    if (state.sort === "wpm-asc") return a.latest.wpm - b.latest.wpm;
    if (state.sort === "name") return displayName(a).localeCompare(displayName(b));
    if (state.sort === "last") return (b.latest.ts || 0) - (a.latest.ts || 0);
    return b.latest.wpm - a.latest.wpm;
  }

  function studentCard(s, g) {
    var card = el("div", "student-card");
    var top = el("div", "student-top");
    var label = displayName(s);
    var nameNode = el("span", "student-name", label);
    nameNode.lang = "hi";
    top.appendChild(nameNode);
    var wpmClass = g === 1 ? "wpm-red" : g === 2 ? "wpm-amber" : "wpm-green";
    top.appendChild(el("span", "wpm-chip " + wpmClass, s.latest.wpm + " WPM"));
    // The colour says "weak" to a sighted teacher; the word says it to everyone.
    top.appendChild(el("span", "flag flag-" + g, t("flag." + g)));
    top.appendChild(el("span", "student-level", levelName(s.latest.level)));
    var remove = el("button", "student-delete", t("card.delete"));
    remove.type = "button";
    remove.setAttribute("aria-label", t("card.deleteFor", { name: label }));
    remove.addEventListener("click", function () { deleteStudent(s, label); });
    top.appendChild(remove);
    card.appendChild(top);

    var st = el("div", "student-stumble");
    var lang = recordLanguage(s.latest);
    var stuck = validStumbles(s.latest.stuck).slice(0, 3);
    if (stuck.length) {
      st.appendChild(el("span", "muted", t("card.stumbled")));
      stuck.forEach(function (w) { var chip = el("span", "stumble-chip", w); chip.lang = lang === "unknown" ? "" : lang; st.appendChild(chip); });
    } else {
      st.appendChild(el("span", "stumble-none", t("card.noStumbles")));
    }
    card.appendChild(st);
    var foot = el("div", "student-foot");
    foot.appendChild(el("div", "student-meta",
      t("card.lastRead", { when: lastReadLabel(s.latest.ts), acc: Math.round(s.latest.acc * 100) }) + " · " + assessmentLanguageLabel(lang) + (s.latest.passage ? " · " + s.latest.passage : "")));
    var printDetails = [assessmentLanguageLabel(lang), s.latest.passage, Math.round(s.latest.acc * 100) + "%", formatRunDate(s.latest.ts)].filter(Boolean);
    foot.appendChild(el("div", "student-print-meta", printDetails.join(" · ")));
    var hist = el("button", "student-history", t("card.history", { n: s.history.length }));
    hist.type = "button";
    hist.setAttribute("aria-label", "View check history for " + label);
    hist.addEventListener("click", function () { openHistory(s); });
    foot.appendChild(hist);
    card.appendChild(foot);
    return card;
  }

  /* ---------- per-student history ---------- */
  function openHistory(student) {
    var label = displayName(student);
    var runs = student.history.slice().reverse();
    $("#hist-title").textContent = label;
    var level = PB_LEVELS[student.latest.level] || PB_LEVELS.beginner;
    $("#hist-sub").textContent = t(runs.length === 1 ? "hist.one" : "hist.sub", { n: runs.length, level: levelName(level.key), group: groupName(level.group) });
    var body = $("#hist-body");
    body.innerHTML = "";

    var latestLang = recordLanguage(student.latest);
    var trend = latestLang === "unknown" ? "" : historyTrend(student.history.filter(function (r) { return recordLanguage(r) === latestLang; }));
    if (trend) body.appendChild(el("p", "hist-trend", trend));
    var list = el("ul", "hist-list");
    list.setAttribute("aria-label", t("hist.listLabel"));
    body.appendChild(list);

    var maxWpm = runs.reduce(function (m, r) { return Math.max(m, Number(r.wpm) || 0); }, 1);
    runs.forEach(function (r, i) {
      var lv = PB_LEVELS[r.level] || PB_LEVELS.beginner;
      var row = el("li", "hist-row");
      var top = el("div", "hist-top");
      top.appendChild(el("span", "hist-date", formatRunDate(r.ts)));
      top.appendChild(el("span", "wpm-chip " + (lv.group === 1 ? "wpm-red" : lv.group === 2 ? "wpm-amber" : "wpm-green"),
        t("hist.wpm", { n: Math.round(Number(r.wpm) || 0) })));
      top.appendChild(el("span", "hist-acc", t("hist.acc", { n: Math.round((Number(r.acc) || 0) * 100) })));
      if (i === 0) top.appendChild(el("span", "hist-tag", t("hist.latest")));
      row.appendChild(top);
      var bar = el("div", "hist-bar");
      var fill = el("span", "hist-fill hist-g" + lv.group);
      fill.style.width = Math.max(6, Math.round((Number(r.wpm) || 0) / maxWpm * 100)) + "%";
      bar.appendChild(fill);
      row.appendChild(bar);
      var meta = levelName(lv.key) + " · " + assessmentLanguageLabel(recordLanguage(r)) + " · " + (r.passage || t("roster.readingPassage")) + " · " + modeLabel(r.mode);
      if (r.seconds) meta += " · " + Math.round(r.seconds) + "s";
      var metaNode = el("div", "hist-meta", meta);
      metaNode.lang = state.lang;
      row.appendChild(metaNode);
      list.appendChild(row);
    });
    openSheet("#dlg-history");
  }

  /* ---------- class list import ---------- */
  function openSheet(sel) {
    var d = $(sel);
    if (!d) return;
    if (typeof d.showModal === "function") { if (!d.open) d.showModal(); }
    else d.setAttribute("open", "");
  }
  function closeSheet(sel) {
    var d = $(sel);
    if (!d) return;
    if (typeof d.close === "function" && d.open) d.close();
    else d.removeAttribute("open");
  }

  function readClassListFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () { previewImport(String(reader.result || ""), file.name); };
    reader.onerror = function () { toast(t("toast.fileUnreadable")); };
    reader.readAsText(file, "utf-8");
  }

  function previewImport(text, fileName) {
    var parsed = parseClassList(text);
    var readAll = parsed.names.length;
    if (readAll > MAX_IMPORT_ROWS) parsed.names = parsed.names.slice(0, MAX_IMPORT_ROWS);
    // The sample class is fictional. Importing a real list removes it, but
    // keeps any check a teacher has actually recorded.
    var seedRows = state.classRows.filter(isSeedRow);
    var existing = state.roster.slice();
    state.classRows.forEach(function (r) { if (r && r.name && !isSeedRow(r)) existing.push(r.name); });
    var plan = planImport(parsed, existing);
    plan.dropSeed = seedRows.length > 0;
    plan.seedCount = studentsFromRows(seedRows).length;
    plan.fileName = fileName || "Pasted list";
    plan.truncatedFrom = readAll > MAX_IMPORT_ROWS ? readAll : 0;
    plan.skippedDuplicates = plan.skipped.filter(function (r) { return r.code === "duplicate"; }).length;
    plan.skippedExisting = plan.skipped.length - plan.skippedDuplicates;
    state.importPlan = plan;
    renderImportPreview(plan);
    openSheet("#dlg-import");
  }

  function renderImportPreview(plan) {
    var body = $("#imp-body");
    body.innerHTML = "";
    body.appendChild(el("p", "sheet-lead", t("dlg.namesRead", { name: plan.fileName, n: plan.total })));

    var summary = el("div", "imp-summary");
    summary.appendChild(el("span", "imp-stat imp-add", t("dlg.toAdd", { n: plan.add.length })));
    if (plan.skippedExisting) summary.appendChild(el("span", "imp-stat imp-skip", t("dlg.alreadyIn", { n: plan.skippedExisting })));
    if (plan.skippedDuplicates) summary.appendChild(el("span", "imp-stat imp-skip", t("dlg.repeated", { n: plan.skippedDuplicates })));
    if (plan.problems.length) summary.appendChild(el("span", "imp-stat imp-bad", t("dlg.skippedCount", { n: plan.problems.length })));
    body.appendChild(summary);

    if (plan.truncatedFrom) {
      body.appendChild(el("p", "notice", t("dlg.truncated", { n: plan.truncatedFrom, max: MAX_IMPORT_ROWS })));
    }

    if (plan.dropSeed) {
      body.appendChild(el("p", "notice", t("dlg.dropSeed", { n: plan.seedCount })));
    }

    if (plan.add.length) {
      body.appendChild(el("p", "label", t("dlg.willAdd")));
      var chips = el("div", "imp-chips");
      plan.add.forEach(function (name) { chips.appendChild(el("span", "imp-name", name)); });
      body.appendChild(chips);
    }

    if (plan.skipped.length) {
      body.appendChild(el("p", "label", t("dlg.unchanged")));
      var skipList = el("ul", "imp-list");
      plan.skipped.forEach(function (r) {
        skipList.appendChild(el("li", "", t("dlg.lineReason", { line: r.line, name: r.name, reason: r.reason })));
      });
      body.appendChild(skipList);
    }

    if (plan.problems.length) {
      body.appendChild(el("p", "label", t("dlg.fixThese")));
      var badList = el("ul", "imp-list imp-list-bad");
      plan.problems.forEach(function (r) {
        badList.appendChild(el("li", "", t("dlg.lineReason", { line: r.line, name: r.text, reason: r.reason })));
      });
      body.appendChild(badList);
    }

    if (!plan.add.length) {
      body.appendChild(el("p", "card-sub", t("dlg.nothingNew")));
    }

    var btn = $("#imp-confirm");
    btn.disabled = !plan.add.length;
    btn.textContent = plan.add.length ? t("dlg.importN", { n: plan.add.length }) : t("dlg.nothingToImport");
  }

  function applyImport() {
    var plan = state.importPlan;
    if (!plan || !plan.add.length) return;
    state.importUndo = { roster: state.roster.slice(), rows: state.classRows.slice(), added: plan.add.length };
    if (plan.dropSeed) state.classRows = state.classRows.filter(function (r) { return !isSeedRow(r); });
    var known = Object.create(null);
    rosterNames().forEach(function (n) { known[normalizeNameKey(n)] = true; });
    plan.add.slice(0, MAX_IMPORT_ROWS).forEach(function (name) {
      var key = normalizeNameKey(name);
      if (known[key]) return;
      known[key] = true;
      state.roster.push(name);
    });
    state.importPlan = null;
    state.search = "";
    var box = $("#roster-search");
    if (box) box.value = "";
    saveRoster();
    saveClass();
    closeSheet("#dlg-import");
    renderRoster();
    toast(t(plan.add.length === 1 ? "toast.importAddedOne" : "toast.importAdded", { n: plan.add.length }));
  }

  function undoImport() {
    if (!state.importUndo) return;
    state.roster = state.importUndo.roster.slice();
    state.classRows = state.importUndo.rows.slice();
    state.importUndo = null;
    saveRoster();
    saveClass();
    renderRoster();
    toast(t("toast.importUndone"));
  }

  function removeFromRoster(name) {
    var key = normalizeNameKey(name);
    state.roster = state.roster.filter(function (n) { return normalizeNameKey(n) !== key; });
    saveRoster();
    renderRoster();
    toast(t("toast.removedFromList"));
  }

  /* ---------- remediation ---------- */
  function renderRemediation() {
    renderChrome();
    var lang = state.insightLanguage || passageLanguage(state.passage);
    $("#rem-class").textContent = displayClassName() + " · " + assessmentLanguageLabel(lang);
    var rows = studentsFromRows(state.classRows.filter(function (r) { return recordLanguage(r) === lang; })).map(function (s) { return s.latest; });
    var words = topStumbleWords(rows, 5);
    $("#rem-sub").textContent = t("rem.subLine", { n: rows.length }) + " · " + t("assessment.focus", { language: assessmentLanguageLabel(lang) });

    var host = $("#rem-words");
    host.innerHTML = "";
    if (!words.length) {
      host.appendChild(el("div", "empty-card", t("empty.noStumblesInsights")));
    }
    words.forEach(function (w) {
      var card = el("div", "word-card");
      var top = el("div", "word-card-top");
      var wordNode = el("span", "word-big", w.word);
      wordNode.lang = lang;
      top.appendChild(wordNode);
      top.appendChild(el("span", "word-count", t("count.students", { n: w.students })));
      card.appendChild(top);
      var brk = lang === "en" ? { parts: Array.from(w.word).join(" + "), note: t("assessment.letters") } : breakWord(w.word);
      card.appendChild(el("div", "word-break", brk.parts));
      card.appendChild(el("div", "word-note", brk.note));
      host.appendChild(card);
    });

    var plans = $("#rem-plans");
    plans.innerHTML = "";
    var counts = { 1: 0, 2: 0, 3: 0 };
    rows.forEach(function (r) { counts[PB_LEVELS[r.level].group]++; });
    [1, 2, 3].forEach(function (g) {
      var groupWords = topStumbleWords(rows.filter(function (r) { return PB_LEVELS[r.level].group === g; }), 3);
      var plan = planForGroup(g, groupWords, lang);
      var card = el("div", "plan-card");
      card.appendChild(el("span", "status status-" + (g === 1 ? "red" : g === 2 ? "amber" : "green"), t("count.groupStudents", { group: groupName(g), n: counts[g] })));
      card.appendChild(el("h3", "plan-title", plan.title));
      card.appendChild(el("p", "plan-dur", t("plan.durFocus", { duration: plan.duration, focus: g === 1 && lang === "en" ? t("assessment.plan1") : t("groupFocus." + g) })));
      var ul = el("ul", "plan-list");
      planBullets(g, groupWords, lang).forEach(function (b) { ul.appendChild(el("li", null, b)); });
      card.appendChild(ul);
      var btn = el("button", "btn", t("result.viewGuide"));
      btn.appendChild(uiIcon("next"));
      btn.type = "button";
      btn.addEventListener("click", function () {
        go("roster");
        toast(t("toast.showingClass", { name: groupName(g) }));
      });
      card.appendChild(btn);
      plans.appendChild(card);
    });

    var chips = $("#rem-ai-chips");
    chips.innerHTML = "";
    [t("ai.chipBrowser"), t("ai.chipKalpna"), t("ai.chipOffline")].forEach(function (label) {
      chips.appendChild(el("span", "tag-chip", label));
    });
    $("#rem-ai-note").textContent = t("ai.note");
  }

  function planBullets(g, words, lang) {
    var w1 = words[0] ? words[0].word : "";
    var w2 = words[1] ? words[1].word : "";
    var w3 = words[2] ? words[2].word : "";
    var target = w1 || t("plan.theWord");
    var pair = w2 ? t("plan.andWord", { word: w2 }) : "";
    if (g === 1 && lang === "en") return [t("assessment.planBullet", { word: target }), t("assessment.planSummary"), t("plan.b1c")];
    if (g === 1) {
      return [
        t("plan.b1a", { word: target }),
        t("plan.b1b", { word: target, second: pair }),
        t("plan.b1c")
      ];
    }
    if (g === 2) {
      return [
        t("plan.b2a", { word: target, second: w2 ? t("plan.toWord", { word: w2 }) : "" }),
        t("plan.b2b"),
        t("plan.b2c")
      ];
    }
    return [
      t("plan.b3a", { word: w3 ? t("plan.fromWord", { word: w3 }) : "" }),
      t("plan.b3b"),
      t("plan.b3c")
    ];
  }

  var MATRA_NAMES = {
    "ा": "aa", "ि": "i", "ी": "ii", "ु": "u", "ू": "uu", "ृ": "ri",
    "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ं": "anusvara", "ँ": "chandrabindu", "ः": "visarga", "्": "halant"
  };

  function breakWord(word) {
    var chars = String(word || "").split("");
    var parts = [], current = "", matras = {}, conjunct = false;
    for (var i = 0; i < chars.length; i++) {
      var c = chars[i];
      if (MATRA_NAMES[c]) {
        if (c !== "्" && c !== "ं" && c !== "ँ") matras[MATRA_NAMES[c]] = true;
        if (c === "्") conjunct = true;
        current += c;
        continue;
      }
      if (current) parts.push(current);
      current = c;
    }
    if (current) parts.push(current);
    var noteBits = Object.keys(matras);
    var note = noteBits.length ? t("letters.matra", { list: noteBits.join(", ") }) : t("letters.noMatra");
    if (conjunct) note += " · " + t("letters.conjunct");
    return { parts: parts.join(" + "), note: note };
  }

  /* ---------- wiring ---------- */
  function wire() {
    $("#clip-privacy").textContent = t("setup.clipPrivacy");
    $("#btn-score-clips").addEventListener("click", function () { scoreBatch(); });
    $("#batch-name-edit").addEventListener("click", reviewBatchNames);
    $("#batch-name-confirm").addEventListener("click", function () { scoreBatch(state.nameReviewSignature); });
    var batchRecord = $("#btn-record-clip");
    if (batchRecord) batchRecord.addEventListener("click", toggleBatchCapture);
    document.addEventListener("visibilitychange", function () { if (document.hidden) stopBatchCapture(); });
    window.addEventListener("pagehide", function () { if (state.batchCapture) cleanCapture(state.batchCapture); });
    $("#btn-undo-clear").addEventListener("click", undoClear);
    $("#btn-undo-import").addEventListener("click", undoImport);
    $("#sample-note-x").addEventListener("click", dismissSampleNote);
    $("#btn-import").addEventListener("click", function () { $("#file-import").click(); });
    $("#file-import").addEventListener("change", function (e) {
      readClassListFile(e.target.files && e.target.files[0]);
      e.target.value = "";
    });
    $("#imp-confirm").addEventListener("click", applyImport);
    $("#imp-close").addEventListener("click", function () { closeSheet("#dlg-import"); });
    $("#imp-cancel").addEventListener("click", function () { closeSheet("#dlg-import"); });
    $("#hist-close").addEventListener("click", function () { closeSheet("#dlg-history"); });
    ["#dlg-import", "#dlg-history"].forEach(function (sel) {
      $(sel).addEventListener("click", function (e) {
        if (e.target === e.currentTarget) closeSheet(sel);
      });
    });
    $("#btn-restore-samples").addEventListener("click", restoreSamples);
    $("#brand").addEventListener("click", function () { go("setup"); });
    $$(".navlink").forEach(function (b) {
      b.addEventListener("click", function () { go(b.getAttribute("data-go")); });
    });
    $("#btn-search").addEventListener("click", function () {
      go("roster");
      var box = $("#roster-search");
      box.focus();
      box.select();
    });
    $("#btn-teacher").addEventListener("click", function () {
      var menu = $("#teacher-menu");
      menu.hidden = !menu.hidden;
      $("#btn-teacher").setAttribute("aria-expanded", String(!menu.hidden));
    });
    document.addEventListener("click", function (e) {
      var menu = $("#teacher-menu");
      if (menu.hidden) return;
      if (e.target.closest("#teacher-menu") || e.target.closest("#btn-teacher")) return;
      menu.hidden = true;
      $("#btn-teacher").setAttribute("aria-expanded", "false");
    });
    $("#menu-csv").addEventListener("click", function () { $("#teacher-menu").hidden = true; exportCsv(); });
    $("#menu-import").addEventListener("click", function () { $("#teacher-menu").hidden = true; $("#file-import").click(); });
    $("#menu-print").addEventListener("click", function () { $("#teacher-menu").hidden = true; doPrint(); });
    $("#menu-demo").addEventListener("click", function () {
      $("#teacher-menu").hidden = true;
      if (state.lang === "en") return;
      if (state.batchRunning) { toast(t("toast.waitBatch")); return; }
      if (!window.confirm(t("confirm.replaceDemo", { n: PB_DEMO_ROWS.length }))) return;
      fillDemoClass();
      go(state.view);
    });
    $("#menu-clear").addEventListener("click", function () {
      $("#teacher-menu").hidden = true;
      if (state.batchRunning) { toast(t("toast.waitBatch")); return; }
      clearClass();
    });

    var ta = $("#passage-text");
    ta.addEventListener("input", function () {
      updatePassageMeta();
      state.passage = { id: "custom", label: t("assessment.custom"), tag: "typed", text: ta.value,
        language: identifyPassageLanguage(ta.value, passageLanguage(state.passage)) };
      ta.lang = state.passage.language;
      updateBatchButton();
      renderChapterChips();
      renderChrome();
      savePassage();
    });

    $("#drop").addEventListener("click", function () { $("#file-input").click(); });
    $("#drop").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") $("#file-input").click(); });
    $("#file-input").addEventListener("change", function (e) { addFiles(e.target.files); e.target.value = ""; });
    ["dragenter", "dragover"].forEach(function (ev) {
      $("#drop").addEventListener(ev, function (e) { e.preventDefault(); $("#drop").classList.add("is-over"); });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      $("#drop").addEventListener(ev, function (e) { e.preventDefault(); $("#drop").classList.remove("is-over"); });
    });
    $("#drop").addEventListener("drop", function (e) {
      if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
    });

    $("#btn-live-mic").addEventListener("click", function () {
      state.mode = "voice";
      beginAssessment();
    });
    $("#btn-start").addEventListener("click", function () { beginAssessment(); });

    $$(".mode-tab").forEach(function (b) {
      b.addEventListener("click", function () {
        state.mode = b.getAttribute("data-mode");
        renderRead();
      });
    });
    $("#btn-run").addEventListener("click", startSession);
    $("#btn-stop").addEventListener("click", function () { stopSession(false); });
    $("#btn-abandon").addEventListener("click", function () {
      if (state.session) stopSession(false);
      else go("setup");
    });
    $("#typed-input").addEventListener("input", function () {
      var n = countWords($("#typed-input").value);
      $("#typed-count").textContent = n + " " + t("count.wordsTyped");
    });
    $("#passage").addEventListener("click", function (e) {
      var w = e.target.closest(".w");
      if (!w || state.mode !== "tap") return;
      if (!state.session || !state.session.running) { toast(t("toast.pressStart")); return; }
      var i = Number(w.getAttribute("data-i"));
      if (i < 0) return;
      var on = !state.session.tapped[i];
      state.session.tapped[i] = on;
      w.classList.toggle("tapped", on);
      var n = Object.keys(state.session.tapped).filter(function (k) { return state.session.tapped[k]; }).length;
      $("#tap-count").textContent = n + (n === 1 ? " word tapped" : " words tapped");
      updateLive((performance.now() - state.session.startedAt) / 1000);
    });

    $("#btn-back-setup").addEventListener("click", function () { go("setup"); });
    $("#btn-save-next").addEventListener("click", function () {
      $("#student-name").value = "";
      state.studentName = "";
      go("setup");
      toast(t("toast.savedNext"));
    });
    $("#rail-guide").addEventListener("click", function () { go("remediation", state.result && state.result.language); });

    $("#btn-privacy").addEventListener("click", function () {
      state.anonymized = !state.anonymized;
      renderRoster();
    });
    $("#btn-print").addEventListener("click", doPrint);
    $("#roster-search").addEventListener("input", function (e) {
      state.search = e.target.value;
      renderRoster();
      $("#roster-search").focus();
    });
    $("#roster-sort").addEventListener("change", function (e) {
      state.sort = e.target.value;
      renderRoster();
    });
  }

  function beginAssessment() {
    var text = $("#passage-text").value;
    if (!countWords(text)) { toast(t("toast.passageFirst")); return; }
    state.passage = state.passage && state.passage.text === text
      ? state.passage
      : { id: "custom", label: t("assessment.custom"), tag: "typed", text: text, language: identifyPassageLanguage(text, state.lang) };
    savePassage();
    state.studentName = $("#student-name").value.trim();
    if (!state.studentName) { toast(t("toast.addName")); $("#student-name").focus(); return; }
    resetRecording();
    go("read");
  }

  function doPrint() {
    go("roster");
    setTimeout(function () { window.print(); }, 60);
  }

  /* ---------- boot ---------- */
  // Offline shell. Registration is best effort: if it fails, or the page is
  // opened from a file, the app behaves exactly as it did without it.
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    try { navigator.serviceWorker.register("/app/sw.js").catch(function () {}); } catch (e) {}
  }
  injectStyle();
  buildLangPicker();
  applyStatic();
  loadDocumentModule();
  describeDropTargets();
  restoreMeta();
  restorePassage();
  seedClassIfEmpty();
  wire();
  renderRoster();
  go("setup");
})();
