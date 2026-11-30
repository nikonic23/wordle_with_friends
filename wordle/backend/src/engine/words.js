import fs from 'node:fs';
import crypto from 'node:crypto';

const ANSWER_TEXT = `
about above actor adapt admit adopt adult after again agent agree ahead alarm album alert alien align alike alive allow alone along alter among angel anger angle angry apart apple apply arena argue arise armor array aside asset avoid awake award aware
badly baker basic basis beach began begin being below bench birth black blade blame blank blast blend bless blind block blood bloom board boast bonus boost booth bound brain brand brave bread break breed brick bride brief bring broad brown brush build bunch burst buyer
cabin cable candy carry catch cause chain chair chalk charm chase cheap check cheek cheer chess chest chief child chill choir chose civil claim class clean clear clerk click cliff climb clock close cloth cloud coach coast color couch could count court cover crack craft crane crash crazy cream crime cross crowd crown crush curve cycle
daily dance dealt death debut delay depth dirty doubt dozen draft drama drawn dream dress drift drink drive eager early earth eight elect elite empty enemy enjoy enter equal error event every exact exist extra
faith false fancy fault feast fence fever fiber field fifth fifty fight final first flame flash fleet flesh float flood floor flour fluid focus force forge forth forty forum found frame fresh front fruit funny ghost giant given glass globe glory grace grade grain grand grant grape graph grass grave great green greet grief gross group grown guard guess guest guide
habit happy harsh heart heavy hello hence honey honor horse hotel house human humor ideal image imply index inner input irony issue ivory jewel joint judge juice knife knock known label labor large laser later laugh layer learn lease least leave legal lemon level light limit linen liver lobby local logic loose lover lower loyal lucky lunch
magic major maker march match maybe mayor media mercy merge merit metal meter might minor minus mixed model money month moral motor mount mouse mouth movie music naive nerve never newly night noble noise north novel nurse ocean offer often olive onion opera orbit order other ought outer owner
paint panel paper party pasta patch pause peace pearl phase phone photo piano piece pilot pitch pizza place plain plane plant plate plaza point polar pound power press price pride prime print prior prize proof proud prove pulse queen query quest quick quiet quite quote
radio raise range rapid ratio reach react ready realm rebel refer relax reply rider ridge right rigid risky rival river robot rocky rough round route royal rural salad scale scene scope score sense serve seven shade shake shall shape share sharp sheep sheet shelf shell shift shine shirt shock shoot shore short shown sight silly since sixth sixty skill sleep slice slide small smart smile smoke snake solid solve sorry sound south space spare speak speed spell spend spice spite split spoke sport squad stack staff stage stair stake stamp stand stare start state steak steam steel steep stick still stock stone stood store storm story stove strip stuck study stuff style sugar suite sunny super sweet swift swing sword
table taste teach teeth thank theme there thick thing think third those three throw thumb tiger tight timer tired title toast today token tooth topic total touch tough tower trace track trade trail train trash treat trend trial tribe trick troop truck truly trust truth twice uncle under union unity until upper upset urban usage usual valid value video virus visit vital vivid vocal voice waste watch water weary weigh weird whale wheat wheel where which while white whole whose widow width woman world worry worse worst worth would wound write wrong yield young youth zebra
`;

const clean = (list) => [...new Set(list.map((w) => w.trim().toLowerCase()).filter((w) => /^[a-z]{5}$/.test(w)))];

export const ANSWERS = clean(ANSWER_TEXT.split(/\s+/));

// Optional: drop a bigger list (one word per line) next to this file to accept more guesses.
let extra = [];
const extraFile = new URL('./valid-guesses.txt', import.meta.url);
if (fs.existsSync(extraFile)) extra = clean(fs.readFileSync(extraFile, 'utf8').split(/\s+/));

const KNOWN = new Set([...ANSWERS, ...extra]);

export const pickAnswer = () => ANSWERS[crypto.randomInt(ANSWERS.length)];
export const isKnownWord = (word) => KNOWN.has(word);
