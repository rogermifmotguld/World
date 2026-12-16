import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';
import { registerSpartaPvpRoutes } from './sparta-pvp.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const TEACHER_EMAIL = String(process.env.TEACHER_EMAIL || 'roger.ferbe@kunskapscompaniet.se')
  .replace(/[\r\n<>]/g, '')
  .trim();
const TEACHER_EMAILS = new Set([
  'roger.ferbe@kunskapscompaniet.se',
  'roger.ferbe@edu.kunskapscompaniet.se',
  TEACHER_EMAIL.toLowerCase()
]);
const SESSION_DURATION_MS = 60 * 60 * 1000;
const SESSIONS_FILE = path.join('/tmp', 'revolutionsresan-sessions.json');
let firebaseWebApiKey = '';
try {
  const fbCfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8'));
  firebaseWebApiKey = String(fbCfg.apiKey || '').trim();
} catch (err) {
  console.warn('Could not load firebase-applet-config.json:', err.message);
}

app.use(express.json({ type: ['application/json', 'text/plain'], limit: '1mb' }));

// =========================================================================
// SÄKRA HJÄLPFUNKTIONER & E-POSTKONFIGURATION
// =========================================================================
function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) && email.length <= 180;
}

function isValidParticipantId(val) {
  if (typeof val !== 'string') return false;
  const s = val.trim();
  return s.length >= 2 && s.length <= 180 && !/[\r\n<>]/.test(s);
}

function sanitizeHeader(val) {
  return String(val || '').replace(/[\r\n<>]/g, '').trim();
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncateStr(val, maxLen = 4000) {
  const s = String(val ?? '').trim();
  return s.length > maxLen ? s.slice(0, maxLen) + '…' : s;
}

function getMailTransportConfig() {
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const gmailUser = sanitizeHeader(process.env.GMAIL_USER || '');
  const gmailPass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const smtpUser = sanitizeHeader(process.env.SMTP_USER || '');
  const smtpPass = process.env.SMTP_PASS || '';
  const mailFrom = (process.env.MAIL_FROM || gmailUser || smtpUser || '').trim();

  if (resendKey) {
    return {
      configured: true,
      provider: 'resend',
      from: mailFrom || 'Historiespelet <onboarding@resend.dev>',
      resendKey
    };
  }
  if (gmailUser && gmailPass) {
    return {
      configured: true,
      provider: 'gmail-smtp',
      from: mailFrom || `Historiespelet <${gmailUser}>`,
      gmailUser,
      gmailPass
    };
  }
  if (smtpHost && smtpUser && smtpPass) {
    return {
      configured: true,
      provider: 'smtp',
      from: mailFrom || smtpUser,
      smtpHost,
      smtpPort: Number(process.env.SMTP_PORT) || 587,
      smtpSecure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true',
      smtpUser,
      smtpPass
    };
  }
  return { configured: false, provider: 'none' };
}

// =========================================================================
// LAGRING AV AKTIVA 60-MINUTERSSESSIONER (FÖR AUTOMATISKT UTSKICK)
// =========================================================================
const sessionsMap = new Map();

function loadSessionsFromDisk() {
  try {
    if (!fs.existsSync(SESSIONS_FILE)) return;
    const raw = fs.readFileSync(SESSIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item.sessionKey === 'string' && isValidParticipantId(item.email)) {
          item.sending = false;
          sessionsMap.set(item.sessionKey, item);
        }
      }
    }
  } catch (err) {
    console.warn('Could not read persisted sessions:', err.message);
  }
}

function persistSessionsToDisk() {
  try {
    const now = Date.now();
    const list = [];
    for (const [key, sess] of sessionsMap.entries()) {
      // Rensa mycket gamla avslutade sessioner (> 7 dagar)
      if (sess.emailedAt && now - sess.expiresAt > 7 * 24 * 60 * 60 * 1000) {
        sessionsMap.delete(key);
        continue;
      }
      const { sending: _ignored, ...serializable } = sess;
      list.push(serializable);
    }
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(list), 'utf8');
  } catch (err) {
    console.warn('Could not persist sessions:', err.message);
  }
}

loadSessionsFromDisk();

function sanitizeSessionPayload(body) {
  if (!body || typeof body !== 'object') return null;
  const rawId = sanitizeHeader(body.email || body.participantId || '').toLowerCase();
  if (!isValidParticipantId(rawId)) return null;
  const email = rawId;

  const name = truncateStr(String(body.name || '').replace(/[\r\n]/g, ' '), 120);
  const now = Date.now();
  const rawStarted = Number(body.startedAt);
  const startedAt = Number.isFinite(rawStarted) && rawStarted > 0 && rawStarted <= now + 60000
    ? rawStarted
    : now;

  const sessionKey = `${email}::${Math.floor(startedAt)}`;
  const existing = sessionsMap.get(sessionKey);

  // Bevara ursprunglig starttid och sluttid om sessionen redan är registrerad på servern
  const stableStartedAt = existing ? existing.startedAt : startedAt;
  const stableExpiresAt = existing ? existing.expiresAt : stableStartedAt + SESSION_DURATION_MS;

  const rawEntries = Array.isArray(body.entries) ? body.entries.slice(0, 326) : [];
  const entries = rawEntries
    .filter(item => item && typeof item === 'object')
    .map(item => ({
      id: Number(item.id) || 0,
      city: truncateStr(item.city, 120),
      country: truncateStr(item.country, 120),
      era: truncateStr(item.era, 120),
      year: truncateStr(item.year, 80),
      title: truncateStr(item.title, 200),
      bg: truncateStr(item.bg, 3000),
      question: truncateStr(item.question, 1000),
      facit: truncateStr(item.facit, 2000),
      userAnswer: truncateStr(item.userAnswer, 4000),
      solved: Boolean(item.solved),
      foundCount: Math.max(0, Number(item.foundCount) || 0),
      totalKeywords: Math.max(0, Number(item.totalKeywords) || 0),
      foundKeywords: Array.isArray(item.foundKeywords)
        ? item.foundKeywords.slice(0, 12).map(k => truncateStr(k, 80))
        : [],
      missingKeywords: Array.isArray(item.missingKeywords)
        ? item.missingKeywords.slice(0, 12).map(k => truncateStr(k, 80))
        : []
    }));

  const rawTips = body.studyTips && typeof body.studyTips === 'object' ? body.studyTips : {};
  const studyTips = {
    overallSummary: truncateStr(rawTips.overallSummary || '', 1200),
    weakEras: Array.isArray(rawTips.weakEras)
      ? rawTips.weakEras.slice(0, 12).map(w => ({
          eraLabel: truncateStr(w?.eraLabel, 120),
          span: truncateStr(w?.span, 80),
          answeredInEra: Math.max(0, Number(w?.answeredInEra) || 0),
          solvedInEra: Math.max(0, Number(w?.solvedInEra) || 0),
          avgPct: Math.min(100, Math.max(0, Number(w?.avgPct) || 0)),
          concepts: truncateStr(w?.concepts, 600),
          advice: truncateStr(w?.advice, 600)
        }))
      : [],
    checklistConcepts: Array.isArray(rawTips.checklistConcepts)
      ? rawTips.checklistConcepts.slice(0, 20).map(c => truncateStr(c, 80))
      : [],
    knownDetails: Array.isArray(rawTips.knownDetails)
      ? rawTips.knownDetails.slice(0, 20).map(k => ({
          keyword: truncateStr(k?.keyword, 80),
          label: truncateStr(k?.label || k?.keyword, 80),
          cityId: Number(k?.cityId) || 0,
          city: truncateStr(k?.city, 120),
          era: truncateStr(k?.era, 120),
          title: truncateStr(k?.title, 180),
          icon: truncateStr(k?.icon, 16),
          explanation: truncateStr(k?.explanation, 500)
        }))
      : [],
    keywordDetails: Array.isArray(rawTips.keywordDetails)
      ? rawTips.keywordDetails.slice(0, 20).map(k => ({
          keyword: truncateStr(k?.keyword, 80),
          label: truncateStr(k?.label || k?.keyword, 80),
          cityId: Number(k?.cityId) || 0,
          city: truncateStr(k?.city, 120),
          era: truncateStr(k?.era, 120),
          title: truncateStr(k?.title, 180),
          icon: truncateStr(k?.icon, 16),
          explanation: truncateStr(k?.explanation, 500)
        }))
      : [],
    questionTips: Array.isArray(rawTips.questionTips)
      ? rawTips.questionTips.slice(0, 100).map(q => ({
          id: Number(q?.id) || 0,
          city: truncateStr(q?.city, 120),
          title: truncateStr(q?.title, 180),
          foundCount: Math.max(0, Number(q?.foundCount) || 0),
          totalKeywords: Math.max(0, Number(q?.totalKeywords) || 0),
          missingKeywords: Array.isArray(q?.missingKeywords)
            ? q.missingKeywords.slice(0, 10).map(k => truncateStr(k, 80))
            : [],
          tip: truncateStr(q?.tip, 500)
        }))
      : [],
    strengths: Array.isArray(rawTips.strengths)
      ? rawTips.strengths.slice(0, 20).map(s => truncateStr(s, 200))
      : []
  };

  const sessionRecord = {
    sessionKey,
    email,
    name,
    startedAt: stableStartedAt,
    expiresAt: stableExpiresAt,
    usedMin: truncateStr(body.usedMin || '00:00', 20),
    solvedCount: Math.max(0, Number(body.solvedCount) || 0),
    entries,
    studyTips,
    updatedAt: now,
    emailedAt: existing ? existing.emailedAt : null,
    emailError: existing ? existing.emailError : null,
    sending: existing ? existing.sending : false
  };

  sessionsMap.set(sessionKey, sessionRecord);
  persistSessionsToDisk();
  return sessionRecord;
}

// =========================================================================
// BYGG DYSLEXIVÄNLIGT SAMMANFATTNINGSMEJL (INKL. BILDER, SYMBOLER & FÖRKLARING)
// =========================================================================
function formatKeywordLabelServer(kw) {
  const s = String(kw || '').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

function normalizeForMatchServer(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[åä]/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/[éè]/g, 'e');
}

const RESERVED_UI_ICONS_SERVER = new Set(['✅', '🎯', '📖', '✨', '🧭', '❓', '✍️', '📝']);
const FALLBACK_FACT_POOL_SERVER = [
  '🏺', '🗝️', '🔔', '📯', '🕯️', '⌛', '🕰️', '🪶', '🗞️', '🪧',
  '🧱', '🚧', '⚓', '🛤️', '🛫', '📦', '🔨', '🔧', '⚒️', '🔩',
  '🧲', '🛢️', '🔋', '🏯', '🕌', '⛩️', '🕍', '🪙', '🏦', '📉',
  '🗳️', '🤝', '🚩', '🎗️', '🧳', '🏮', '🏗️', '🪵', '🪜', '🗽'
];

function getKeywordVisualMetaServer(kw, factText = '', era = '', title = '', usedIcons = null) {
  const rules = [
    { keys: ['fossil', 'formannisk', 'homo sapiens', 'ursprung', 'ostafrika', 'afrika'], icons: ['🦴', '🧬'] },
    { keys: ['grottmaln', 'istid', 'bison', 'jaktmagi', 'jagare och samlare', 'jakt', 'bytesdjur'], icons: ['🦣', '🏹'] },
    { keys: ['stenverktyg', 'stenpelare', 'stenblock', 'megalit', 'stonehenge', 'flinta'], icons: ['🪨', '🗿'] },
    { keys: ['tempel', 'zikkurat', 'salomos tempel', 'kloster', 'helgedom', 'benedikt av nursia', 'klosternatverk'], icons: ['⛩️', '🛕'] },
    { keys: ['kilskrift', 'lertavl', 'sumer'], icons: ['🪧', '🏺'] },
    { keys: ['hieroglyf', 'papyrus', 'skrivtecken', 'orakelben', 'skriftliga kallor', 'skrivkonsten', 'kopierade bocker', 'las- och skrivkunnighet'], icons: ['🪶', '🖋️'] },
    { keys: ['alfabet', 'bokstaver', 'linear b'], icons: ['🔡', '🔤'] },
    { keys: ['boktryck', 'gutenberg', 'tryckpress', 'stora upplagor'], icons: ['🖨️', '📚'] },
    { keys: ['tidning', 'pamflett', 'glasnost', 'pressfrihet', 'propaganda', 'censur', 'bromsade'], icons: ['🗞️', '📢'] },
    { keys: ['bibliotek', 'encyklopedi', 'skola', 'utbildning', 'universitet', 'akademi', 'bocker', 'utbilda sig', 'kunskap'], icons: ['🎓', '📓'] },
    { keys: ['konst', 'hallristning', 'skulptur', 'malning', 'vaggmalning', 'kolossalhuvud', 'renassans', 'mona lisa'], icons: ['🎨', '🖼️'] },
    { keys: ['teater', 'drama', 'musik', 'opera', 'bollspel', 'olympisk'], icons: ['🎭', '🏆'] },
    { keys: ['konstitution', 'grundlag', 'forfattning', 'magna carta', 'deklaration', 'dokument', 'tio guds bud', 'gesallbrev', 'trohetsed', 'klosterloften'], icons: ['📜', '📋'] },
    { keys: ['nilen', 'eufrat', 'tigris', 'flod', 'oversvamning', 'gula floden', 'indus', 'bevattning', 'konstbevattning', 'akvedukt'], icons: ['🌊', '💧'] },
    { keys: ['jordbruk', 'skord', 'spannmal', 'plog', 'hjulplog', 'treskifte', 'odling', 'bonder', 'arrendebond', 'bondestand', 'slam', 'skiftes', 'feodal', 'gods'], icons: ['🌾', '🚜'] },
    { keys: ['kvarnar', 'vaderkvarn', 'vattenkvarn'], icons: ['🌬️', '⚙️'] },
    { keys: ['svalt', 'hungersnod', 'torka', 'matbrist', 'potatis', 'ranson', 'fattigdom', 'sjuk- och fattigvard'], icons: ['🥣', '🍞'] },
    { keys: ['boskap', 'hast', 'hastsko', 'stigbygel', 'kragsele', 'dragdjur', 'oxe', 'jordbruksdjur'], icons: ['🐎', '🐂', '🐴'] },
    { keys: ['fiskebat', 'fiskare', 'fisk', 'bomull och fisk'], icons: ['🐟', '🐡'] },
    { keys: ['kalender', 'tidrakning', 'tidsrakning', 'arstid', 'solstand', 'solkult', 'mellantid', '500–1000', 'forspel'], icons: ['⏳', '🕰️'] },
    { keys: ['expansionsperiod', 'overskott', 'storre skordar', 'moderna samhallet'], icons: ['📈', '🌟'] },
    { keys: ['pyramid', 'cheops', 'sfinx', 'giza'], icons: ['🏜️', '🐪'] },
    { keys: ['stadsplanering', 'stadsstat', 'bofast', 'tegel', 'byar', 'bo i en stad', 'stader'], icons: ['🏘️', '🧱'] },
    { keys: ['urbanisering', 'storstad', 'slum', 'bostad', 'skyskrap'], icons: ['🏙️', '🏗️'] },
    { keys: ['avlopp', 'vattenledning', 'hygien', 'sanitet', 'badhus'], icons: ['🚰', '🧼'] },
    { keys: ['stenmur', 'berlinmur', 'jarnrid', 'blockad', 'grans', 'kinesiska muren'], icons: ['🧱', '🚧'] },
    { keys: ['palats', 'knossos', 'versailles', 'hov', 'borgar', 'fastning', 'lan', 'riddare', 'vasall'], icons: ['🏰', '🏯'] },
    { keys: ['jarnvag', 'tag', 'lokomotiv', 'lok', 'permittenttrafik', 'rals'], icons: ['🚂', '🛤️'] },
    { keys: ['luftbron', 'flygplan', 'luftwaffe', 'flyg', 'terrorbombning'], icons: ['✈️', '🛫'] },
    { keys: ['fornodenheter', 'ransoner', 'leverans', 'marshall', 'bistand', 'arbetskraft och fornodenheter'], icons: ['📦', '🚚'] },
    { keys: ['skepp', 'flotta', 'handelsflotta', 'krigsfartyg', 'ubat', 'trirem', 'fartygstyper'], icons: ['🚢', '⚓'] },
    { keys: ['karavell', 'sjofolk', 'upptacktsres', 'expedition', 'sjovag', 'till sjoss', 'columbus', 'vasco da gama', 'hansan', 'lubeck'], icons: ['⛵', '🌊'] },
    { keys: ['isarna', 'vinter', 'daliga vagar'], icons: ['❄️', '🥾'] },
    { keys: ['rodd', 'oresund', 'raddningsaktion', 'bat'], icons: ['🚣', '🛟'] },
    { keys: ['kompass', 'navigering', 'karta', 'geografi'], icons: ['🗺️', '🧭'] },
    { keys: ['sidenvag', 'fjarrhandel', 'barnsten', 'purpur', 'kryddor', 'byteshandel', 'bytte varor', 'naturahushallning', 'karavan'], icons: ['🐪', '🧂'] },
    { keys: ['handel', 'kanal', 'suez', 'panama', 'narvik', 'hamn', 'sjofart', 'export', 'flandern', 'norditalien'], icons: ['⚓', '🚢'] },
    { keys: ['brons', 'bronsalder', 'bronsgjutning'], icons: ['🏺', '🥉'] },
    { keys: ['koks', 'stenkol', 'trakol', 'kolgruv', 'gruva', 'mineral'], icons: ['⛏️', '🛢️', '🪨'] },
    { keys: ['jarnmalm', 'jarnframstallning', 'jarn', 'masugn', 'smide', 'stal'], icons: ['🔩', '⚒️', '🧲'] },
    { keys: ['angmaskin', 'anga', 'james watt', 'maskin', 'kraft'], icons: ['⚙️', '🔧'] },
    { keys: ['fabrik', 'industri', 'massproduktion', 'lopande band', 'spinna', 'textil', 'vavstol', 'hantverkare', 'skran', 'gillen', 'mastare'], icons: ['🏭', '🏗️', '🧵'] },
    { keys: ['elektricitet', 'glodlampa', 'kraftverk', 'edison', 'glodtrad'], icons: ['💡', '⚡'] },
    { keys: ['telegraf', 'telefon', 'radio', 'kommunikation', 'television', 'media'], icons: ['📡', '📻'] },
    { keys: ['dator', 'internet', 'digital', 'mikrochip', 'ai', 'teknik'], icons: ['💻', '🔋'] },
    { keys: ['rymd', 'satellit', 'manlandning', 'apollo', 'sputnik', 'raket'], icons: ['🚀', '🛰️'] },
    { keys: ['hammurabi', 'raslagar', 'nurnberg', 'lag', 'rattsakerhet', 'domstol', 'egna domstolar', 'rattvisa', 'brott mot manskligheten', 'krigsforbryt', 'lyda order', 'folkratt', 'stat i staten', 'ensamratt'], icons: ['⚖️', '🔨'] },
    { keys: ['demokrati', 'athen', 'folkstyre', 'senat', 'republik', 'parlament', 'riksdag', 'samlingsregering', 'stadsstat', 'hierarkiskt', 'antiken'], icons: ['🏛️', '🗣️'] },
    { keys: ['rostratt', 'val', 'omrostning', 'folkomrostning'], icons: ['🗳️', '🪧'] },
    { keys: ['fred', 'avtal', 'versailles', 'nationernas forbund', 'fn', 'diplomati', 'nedrustning', 'fredsbevarande', 'fredsorganisation', 'veto', 'sakerhetsradet', 'lydnad', 'kyskhet'], icons: ['🕊️', '🏳️'] },
    { keys: ['samarbete', 'organisering', 'allians', 'nato', 'warszawapakten', 'eu', 'neutralitet', 'kopman', 'handel och forvaltning'], icons: ['🤝', '🖇️'] },
    { keys: ['skatt', 'handel och skatter', 'tull', 'mynt', 'skatteborda', 'skattefrihet', 'skattesystem', 'tionde', 'en tiondel', 'merkantilism', 'tredje standet', 'privileg', 'forman', 'kvalitet och priser'], icons: ['🪙', '🧾'] },
    { keys: ['ekonomi', 'bank', 'bankvasendet', 'pengar', 'penninghushallning', 'betalningsmedel', 'kapital', 'kapitalism', 'globalisering', 'marknad', 'perestrojka', 'stadens ekonomi', 'lonerna'], icons: ['💰', '🏦'] },
    { keys: ['bors', 'depression', 'krasch', 'kollaps', 'inflation', 'arbetsloshet', 'bristen pa pengar', 'en tredjedel'], icons: ['📉', '💸'] },
    { keys: ['farao', 'kung', 'kungamakten', 'kejsare', 'tsar', 'monark', 'envalde', 'dynasti', 'krona', 'adel', 'adelsstand', 'shogun', 'shangdynastin', 'rikedom och prakt'], icons: ['👑', '⚜️'] },
    { keys: ['diktator', 'hitler', 'stalin', 'mussolini', 'franco', 'nazist', 'fascism', 'fullmaktslagen', 'sa-man', 'bannlysning', 'slog ner'], icons: ['🪖', '🚫'] },
    { keys: ['revolution', 'bastilj', 'giljotin', 'skrackvald', 'uppror', 'riksdagshusbrand', 'bolsjevik', 'robespierre', 'pogrom', 'helvetet', 'skarselden'], icons: ['🔥', '💥'] },
    { keys: ['solidaritet', 'fackforening', 'strejk', 'barrikad', 'arbetare', 'arbetskraft', 'arbete', 'dagsverken', 'battre villkor'], icons: ['✊', '🛠️'] },
    { keys: ['frihet', 'manskliga rattigheter', 'yttrandefrihet', 'medborgarratt', 'rosa parks', 'martin luther king', 'lika varde', 'medborgarskap', 'oppenhet', 'borgar'], icons: ['🗽', '🗝️'] },
    { keys: ['kvinno', 'kvinnor', 'jamstalldhet', 'eleanor roosevelt', 'suffragett', 'aktenskap'], icons: ['♀️', '🎗️'] },
    { keys: ['slaveri', 'slavhandel', 'triangelhandel', 'tvangsarbete', 'livegna', 'koncentrationslager', 'forintelselager', 'utrotning', 'forfoljelse', 'forintelsen'], icons: ['⛓️', '🚨'] },
    { keys: ['avkolonisering', 'sjalvstandig', 'imperium', 'koloni', 'imperialism', 'mandela', 'apartheid', 'nkrumah', 'forsta landet'], icons: ['🌍', '🌐'] },
    { keys: ['icke-vald', 'gandhi', 'fredlig protest', 'bojkott', 'enkelhet och fattigdom'], icons: ['🕯️', '🪷'] },
    { keys: ['nationalism', 'delning', 'splittring', 'nya stater', 'etnisk rensning', 'annektering', 'anschluss', 'stortyskland', 'eftergifter', 'vastromerska riket', 'germanska kungadomen'], icons: ['🧩', '📌'] },
    { keys: ['blixtkrig', 'invasion', 'anfall', 'skyttegrav', 'stridsvagn', 'arme', 'slag', 'krigisk', 'krigforingen', 'front', 'sjalvstandighetskrig', 'vinterkriget', 'sisu', 'militara'], icons: ['⚔️', '🪖'] },
    { keys: ['vapen', 'forsvar', 'forsvarade', 'flotta', 'militar', 'krigsbyte', 'egen arme'], icons: ['🛡️', '🏹'] },
    { keys: ['atombomb', 'karnvapen', 'hiroshima', 'nagasaki'], icons: ['☢️', '💥'] },
    { keys: ['pest', 'digerdod', '1347', 'sjukdom', 'smitta', 'epidemi'], icons: ['🦠', '🩺'] },
    { keys: ['vaccin', 'penicillin', 'medicin', 'lakare'], icons: ['💉', '🩺'] },
    { keys: ['vetenskap', 'astronomi', 'teleskop', 'newton', 'galilei', 'upplysning', 'paradiset', 'eviga livet'], icons: ['🔭', '🌌'] },
    { keys: ['forskning', 'darwin', 'evolution', 'kemi', 'fysik', 'experiment', 'fornuft'], icons: ['🔬', '🧪'] },
    { keys: ['matematik', 'geometri', 'rakne', '500', '1500', '90'], icons: ['📐', '🧮'] },
    { keys: ['judar', 'judendom', 'synagog', 'danska judar'], icons: ['✡️', '🕯️'] },
    { keys: ['monoteism', 'en enda gud', 'guds stallforetradare', 'religion', 'kyrka', 'kyrkan', 'katedral', 'prastestand', 'kristna gemenskapen', 'katolska kyrkans lara', 'kattare', 'pave', 'reformation', 'luther', 'korstag'], icons: ['⛪', '🕊️'] },
    { keys: ['islam', 'muslim', 'moske'], icons: ['☪️', '🕌'] },
    { keys: ['gudar', 'spadom', 'mytologi'], icons: ['🔮', '⚡'] },
    { keys: ['klimat', 'utslapp', 'uppvarmning', 'vader'], icons: ['🌡️', '☁️'] },
    { keys: ['miljo', 'fornybar', 'hallbar', 'natur', 'skog'], icons: ['🌱', '🌿'] },
    { keys: ['befolkning', 'migration', 'flykt', 'flykting', 'utvandring', 'folkvandringstiden'], icons: ['🧳', '👣'] },
    { keys: ['frankrike', 'paris'], icons: ['🇫🇷', '🗼'] },
    { keys: ['storbritannien', 'england', 'london'], icons: ['🇬🇧', '🎡'] },
    { keys: ['tyskland', 'vastberlin', 'osttyskland', 'ddr'], icons: ['🇩🇪', '🦅'] },
    { keys: ['usa', 'amerika', 'usa gick inte med'], icons: ['🇺🇸', '🗽'] },
    { keys: ['sovjetunionen', 'sovjet', 'ryssland', 'moskva'], icons: ['🇷🇺', '⭐'] },
    { keys: ['polen', 'warszawa'], icons: ['🇵🇱', '🦅'] },
    { keys: ['sverige', 'stockholm'], icons: ['🇸🇪', '👑'] },
    { keys: ['finland', 'karelen'], icons: ['🇫🇮', '❄️'] },
    { keys: ['norge', 'narvik', 'atlantkusten'], icons: ['🇳🇴', '⛰️'] },
    { keys: ['danmark', 'kopenhamn'], icons: ['🇩🇰', '⛵'] },
    { keys: ['indien', 'delhi'], icons: ['🇮🇳', '🪷'] },
    { keys: ['pakistan', 'lahore'], icons: ['🇵🇰', '🌙'] },
    { keys: ['kina', 'peking'], icons: ['🇨🇳', '🐉'] },
    { keys: ['japan', 'tokyo'], icons: ['🇯🇵', '🗻'] },
    { keys: ['italien', 'rom'], icons: ['🇮🇹', '🏟️'] },
    { keys: ['grekland', 'grekerna', 'kreta'], icons: ['🇬🇷', '🏺'] },
    { keys: ['spanien', 'guernica'], icons: ['🇪🇸', '🏛️'] },
    { keys: ['osterrike', 'wien'], icons: ['🇦🇹', '🎼'] },
    { keys: ['egypten', 'kairo'], icons: ['🇪🇬', '🏜️'] },
    { keys: ['peru', 'caral', 'inka'], icons: ['🇵🇪', '🦙'] },
    { keys: ['ghana'], icons: ['🇬🇭', '🌍'] },
    { keys: ['europa', 'eu'], icons: ['🇪🇺', '🗺️'] },
    { keys: ['kommunism', 'socialism'], icons: ['🚩', '⚒️'] },
    { keys: ['bortbyting', 'trollunge', 'troll'], icons: ['🧌', '🌲'] },
    { keys: ['barmhartighet', 'osjalvisk karlek', 'karlek'], icons: ['💖', '🕯️'] },
    { keys: ['sagodrag', 'trestegsprincip', 'in medias res', 'novell'], icons: ['📖', '✨'] }
  ];

  const candidates = [
    normalizeForMatchServer(kw || ''),
    normalizeForMatchServer(factText || ''),
    normalizeForMatchServer(title || ''),
    normalizeForMatchServer(era || '')
  ];

  const ruleMatchesText = (text, k) => {
    if (k.includes(' ')) return text.includes(k);
    if (k.length <= 5) {
      const rx = new RegExp(`(?:^|[^a-z0-9])${k}(?:en|et|ar|er|or|na|ns|s)?(?:$|[^a-z0-9])`);
      return rx.test(text);
    }
    return text.includes(k);
  };

  const orderedMatches = [];
  const seenMatched = new Set();
  for (const text of candidates) {
    if (!text) continue;
    for (const r of rules) {
      if (r.keys.some(k => ruleMatchesText(text, k))) {
        for (const ic of r.icons) {
          if (!RESERVED_UI_ICONS_SERVER.has(ic) && !seenMatched.has(ic)) {
            seenMatched.add(ic);
            orderedMatches.push({ icon: ic });
          }
        }
      }
    }
  }

  const addEraMatch = (icon) => {
    if (!RESERVED_UI_ICONS_SERVER.has(icon) && !seenMatched.has(icon)) {
      seenMatched.add(icon);
      orderedMatches.push({ icon });
    }
  };
  const eraNorm = normalizeForMatchServer(era);
  if (eraNorm.includes('flod') || eraNorm.includes('neolit')) {
    addEraMatch('🌊'); addEraMatch('🌾'); addEraMatch('🏘️'); addEraMatch('🪨');
  } else if (eraNorm.includes('antik') || eraNorm.includes('brons')) {
    addEraMatch('🏛️'); addEraMatch('🏺'); addEraMatch('📜'); addEraMatch('🏯');
  } else if (eraNorm.includes('medeltid')) {
    addEraMatch('🏰'); addEraMatch('⚔️'); addEraMatch('⛪'); addEraMatch('🐎');
  } else if (eraNorm.includes('renassans')) {
    addEraMatch('🎨'); addEraMatch('🔭'); addEraMatch('⛵'); addEraMatch('🖨️');
  } else if (eraNorm.includes('revolution')) {
    addEraMatch('🔥'); addEraMatch('📜'); addEraMatch('🗽'); addEraMatch('⚖️');
  } else if (eraNorm.includes('industr')) {
    addEraMatch('⚙️'); addEraMatch('🏭'); addEraMatch('🔩'); addEraMatch('🛢️'); addEraMatch('🚂'); addEraMatch('💡');
  } else if (eraNorm.includes('imperial')) {
    addEraMatch('🌍'); addEraMatch('⛵'); addEraMatch('⚓'); addEraMatch('⛓️');
  } else if (eraNorm.includes('varldskrig')) {
    addEraMatch('🛡️'); addEraMatch('⚔️'); addEraMatch('✈️'); addEraMatch('🕊️');
  } else if (eraNorm.includes('kalla')) {
    addEraMatch('🚀'); addEraMatch('🧱'); addEraMatch('☢️'); addEraMatch('🤝');
  } else if (eraNorm.includes('nutid')) {
    addEraMatch('💻'); addEraMatch('🌱'); addEraMatch('🌡️'); addEraMatch('🌐');
  }

  if (usedIcons instanceof Set) {
    let chosen = orderedMatches.find(m => !usedIcons.has(m.icon)) || null;
    if (!chosen) {
      const seedStr = `${normalizeForMatchServer(kw)}|${normalizeForMatchServer(factText).slice(0, 40)}`;
      let hash = 0;
      for (let i = 0; i < seedStr.length; i++) {
        hash = ((hash * 31) + seedStr.charCodeAt(i)) >>> 0;
      }
      for (let off = 0; off < FALLBACK_FACT_POOL_SERVER.length; off++) {
        const cand = FALLBACK_FACT_POOL_SERVER[(hash + off) % FALLBACK_FACT_POOL_SERVER.length];
        if (!RESERVED_UI_ICONS_SERVER.has(cand) && !usedIcons.has(cand)) {
          chosen = { icon: cand };
          break;
        }
      }
    }
    if (!chosen) chosen = orderedMatches[0] || { icon: '🏺' };
    usedIcons.add(chosen.icon);
    return chosen;
  }

  return orderedMatches[0] || { icon: '🏺' };
}

function extractServerKeywordExplanation(item, kw) {
  const normKw = normalizeForMatchServer(kw);
  const sources = [item?.facit || '', item?.bg || ''];
  for (const src of sources) {
    if (!src) continue;
    const sentences = String(src).split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
    for (const sentence of sentences) {
      if (normKw && normalizeForMatchServer(sentence).includes(normKw)) {
        return sentence;
      }
    }
  }
  return item?.facit || item?.bg || '';
}

function buildServerKeywordNotes(item, list, usedIcons = null, assignedByKey = null) {
  if (!item || !Array.isArray(list) || list.length === 0) return [];
  const localUsed = usedIcons instanceof Set ? usedIcons : new Set(RESERVED_UI_ICONS_SERVER);
  return list.map(kw => {
    const explanation = extractServerKeywordExplanation(item, kw);
    const normKw = normalizeForMatchServer(kw);
    const key = `${Number(item.id) || 0}::${normKw}`;
    const preAssigned = assignedByKey && (assignedByKey.get(key) || assignedByKey.get(`kw::${normKw}`));
    let vis;
    if (preAssigned && !localUsed.has(preAssigned.icon)) {
      vis = preAssigned;
      localUsed.add(vis.icon);
    } else {
      vis = getKeywordVisualMetaServer(kw, explanation, item.era || '', item.title || '', localUsed);
    }
    return {
      keyword: kw,
      label: formatKeywordLabelServer(kw),
      cityId: item.id,
      city: item.city || '',
      era: item.era || '',
      title: item.title || '',
      icon: vis.icon,
      explanation
    };
  });
}

function assignUniqueServerSymbols(knownList = [], missingList = []) {
  const globalUsed = new Set(RESERVED_UI_ICONS_SERVER);
  const assignedByKey = new Map();
  const assignItem = (k) => {
    if (!k) return;
    const vis = getKeywordVisualMetaServer(k.keyword || k.label, k.explanation || '', k.era || '', k.title || '', globalUsed);
    k.icon = vis.icon;
    const normKw = normalizeForMatchServer(k.keyword || k.label);
    const key = `${Number(k.cityId) || 0}::${normKw}`;
    assignedByKey.set(key, vis);
    if (normKw && !assignedByKey.has(`kw::${normKw}`)) {
      assignedByKey.set(`kw::${normKw}`, vis);
    }
  };
  (knownList || []).slice(0, 12).forEach(assignItem);
  (missingList || []).forEach(assignItem);
  (knownList || []).slice(12).forEach(assignItem);
  return { globalUsed, assignedByKey };
}

function buildServerEmailContent(session) {
  const participantLabel = session.name ? `${session.name} (${session.email})` : session.email;
  const dateStr = new Date().toLocaleString('sv-SE');
  const tips = session.studyTips || {};
  const entries = Array.isArray(session.entries) ? session.entries : [];

  let knownDetails = Array.isArray(tips.knownDetails) && tips.knownDetails.length > 0 ? tips.knownDetails : [];
  if (knownDetails.length === 0) {
    const seenKnown = new Set();
    for (const item of entries) {
      for (const note of buildServerKeywordNotes(item, item.foundKeywords || [])) {
        const key = normalizeForMatchServer(note.keyword);
        if (!seenKnown.has(key) && knownDetails.length < 18) {
          seenKnown.add(key);
          knownDetails.push(note);
        }
      }
    }
  }

  let keywordDetails = Array.isArray(tips.keywordDetails) && tips.keywordDetails.length > 0
    ? tips.keywordDetails
    : [];
  if (keywordDetails.length === 0) {
    const seen = new Set();
    for (const item of entries) {
      for (const note of buildServerKeywordNotes(item, item.missingKeywords || [])) {
        const key = normalizeForMatchServer(note.keyword);
        if (!seen.has(key) && keywordDetails.length < 18) {
          seen.add(key);
          keywordDetails.push(note);
        }
      }
    }
  }

  const { assignedByKey } = assignUniqueServerSymbols(knownDetails, keywordDetails);

  const textLines = [
    'Historiespelet – Resultat, symboler, nyckelord och studietips',
    '',
    `Elevkod: ${participantLabel}`,
    `Kopia till lärare: ${TEACHER_EMAIL}`,
    `Tid i passet: ${session.usedMin || '00:00'}`,
    `Resultat: ${entries.length} besvarade frågor (${session.solvedCount} helt avklarade)`,
    `Skickad: ${dateStr}`,
    '',
    '',
    '1. Sammanfattning och studietips',
    ''
  ];

  if (tips.overallSummary) {
    textLines.push(tips.overallSummary, '');
  }
  if (knownDetails.length > 0) {
    textLines.push('✅ Detta kan du redan:', '');
    for (const k of knownDetails.slice(0, 12)) {
      textLines.push(`${k.icon} ${k.label || formatKeywordLabelServer(k.keyword)}`);
    }
    textLines.push('');
  }
  if (keywordDetails.length > 0) {
    textLines.push('🎯 Detta behöver du befästa:', '');
    for (const k of keywordDetails) {
      textLines.push(`${k.icon} ${k.label || formatKeywordLabelServer(k.keyword)} (Fråga #${k.cityId}, ${k.city}):`);
      textLines.push(`  ${k.explanation}`);
      textLines.push('');
    }
  } else if (Array.isArray(tips.checklistConcepts) && tips.checklistConcepts.length > 0) {
    textLines.push('Centrala begrepp att repetera särskilt:', '');
    for (const c of tips.checklistConcepts) {
      textLines.push(`• ${formatKeywordLabelServer(c)}`);
    }
    textLines.push('');
  }
  if (Array.isArray(tips.weakEras) && tips.weakEras.length > 0) {
    textLines.push('📖 Epoker att läsa på extra om:', '');
    for (const w of tips.weakEras) {
      textLines.push(`• ${w.eraLabel} (${w.span}) – ${w.avgPct}% begreppsmatch`);
      if (w.advice) textLines.push(`  ${w.advice}`);
      textLines.push('');
    }
  }
  if (Array.isArray(tips.strengths) && tips.strengths.length > 0) {
    textLines.push('✨ Starka hela svar:', '');
    for (const s of tips.strengths) {
      textLines.push(`• ${s}`);
    }
    textLines.push('');
  }

  textLines.push('', '2. Dina besvarade frågor, facit och nyckelord', '');

  if (entries.length === 0) {
    textLines.push('Inga svar har skickats in ännu.');
  } else {
    entries.forEach((item, idx) => {
      const cardUsed = new Set(RESERVED_UI_ICONS_SERVER);
      const knownNotes = buildServerKeywordNotes(item, item.foundKeywords || [], cardUsed, assignedByKey);
      const kwNotes = buildServerKeywordNotes(item, item.missingKeywords || [], cardUsed, assignedByKey);
      textLines.push(`${idx + 1}. Fråga #${item.id}: ${item.city} (${item.country}) – ${item.title}`);
      textLines.push(`Epok: ${item.era} (${item.year})`);
      textLines.push(`Status: ${item.solved ? 'Avklarad' : 'Behöver kompletteras'} (${item.foundCount}/${item.totalKeywords} nyckelbegrepp)`);
      textLines.push('');
      textLines.push('Fråga:');
      textLines.push(item.question);
      textLines.push('');
      textLines.push('Ditt svar:');
      textLines.push(item.userAnswer);
      textLines.push('');
      textLines.push('Kort facit:');
      textLines.push(item.facit);
      textLines.push('');
      if (knownNotes.length > 0) {
        textLines.push(`Begrepp du redan kan: ${knownNotes.map(k => `${k.icon} ${k.label}`).join(', ')}`);
        textLines.push('');
      }
      if (kwNotes.length > 0) {
        textLines.push('Nyckelord att jobba vidare med i den här frågan:');
        kwNotes.forEach(k => textLines.push(`${k.icon} ${k.label}: ${k.explanation}`));
        textLines.push('');
      }
      textLines.push('Bakgrundstext:');
      textLines.push(item.bg);
      textLines.push('', '');
    });
  }

  const fontStack = "Verdana, Tahoma, Arial, sans-serif";
  const knownCardsHtml = knownDetails.length > 0
    ? `<div style="margin:16px 0;padding:16px 18px;background:#f0fdf4;border:2px solid #86efac;border-radius:12px;">
         <div style="font-size:16px;font-weight:700;color:#166534;margin-bottom:10px;">✅ Detta kan du redan</div>
         <div style="display:flex;flex-wrap:wrap;gap:8px;">
           ${knownDetails.slice(0, 12).map(k => {
             return `<span style="display:inline-block;padding:7px 12px;background:#fdfbf7;border:1px solid #86efac;border-radius:10px;font-size:15px;font-weight:700;color:#166534;">${k.icon} ${escapeHtml(k.label || formatKeywordLabelServer(k.keyword))}</span>`;
           }).join('')}
         </div>
       </div>`
    : '';

  const keywordCardsHtml = keywordDetails.length > 0
    ? `<div style="margin:16px 0;padding:16px 18px;background:#fff7ed;border:2px solid #fdba74;border-radius:12px;">
         <div style="font-size:16px;font-weight:700;color:#9a3412;margin-bottom:10px;">🎯 Detta behöver du befästa</div>
         ${keywordDetails.map(k => {
           return `
             <div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:12px;padding:12px 14px;background:#fdfbf7;border-left:5px solid #ea580c;border-radius:8px;">
               <div style="width:42px;height:42px;flex-shrink:0;border-radius:10px;background:#ffedd5;border:2px solid #ea580c;text-align:center;line-height:38px;font-size:22px;">${k.icon}</div>
               <div style="flex:1;">
                 <div style="font-size:16px;font-weight:700;color:#7c2d12;margin-bottom:4px;">${escapeHtml(k.label || formatKeywordLabelServer(k.keyword))} <span style="font-size:14px;font-weight:400;color:#64748b;">(Fråga #${k.cityId} ${escapeHtml(k.city)})</span></div>
                 <div style="font-size:15px;line-height:1.75;color:#1e293b;">${escapeHtml(k.explanation)}</div>
               </div>
             </div>
           `;
         }).join('')}
       </div>`
    : '';

  const weakErasHtml = (tips.weakEras || []).map(w => `
    <div style="margin-bottom:12px;padding:14px 16px;background:#fefce8;border:1px solid #fde047;border-radius:10px;">
      <div style="font-weight:700;color:#854d0e;font-size:16px;margin-bottom:4px;">📖 ${escapeHtml(w.eraLabel)} (${escapeHtml(w.span)}) – ${w.avgPct}% begreppsmatch</div>
      ${w.advice ? `<div style="font-size:15px;line-height:1.75;color:#1e293b;">${escapeHtml(w.advice)}</div>` : ''}
    </div>
  `).join('');

  const strengthsHtml = (tips.strengths && tips.strengths.length > 0)
    ? `<div style="margin-top:14px;padding:14px 16px;background:#f0fdf4;border-left:5px solid #16a34a;border-radius:8px;">
         <div style="font-size:16px;font-weight:700;color:#166534;margin-bottom:6px;">✨ Starka hela svar</div>
         <ul style="margin:0;padding-left:20px;font-size:15px;line-height:1.75;color:#14532d;">
           ${tips.strengths.map(s => `<li style="margin-bottom:6px;">${escapeHtml(s)}</li>`).join('')}
         </ul>
       </div>`
    : '';

  const cardsHtml = entries.length === 0
    ? `<div style="padding:18px;border:1px solid #cbd5e1;border-radius:12px;background:#fdfbf7;color:#1e293b;font-size:16px;line-height:1.75;">Inga svar har skickats in ännu.</div>`
    : entries.map((item, idx) => {
        const cardUsed = new Set(RESERVED_UI_ICONS_SERVER);
        const knownNotes = buildServerKeywordNotes(item, item.foundKeywords || [], cardUsed, assignedByKey);
        const kwNotes = buildServerKeywordNotes(item, item.missingKeywords || [], cardUsed, assignedByKey);
        return `
      <div style="margin-bottom:24px;padding:20px;border:1px solid #d6d3d1;border-radius:14px;background:#fdfbf7;">
        <div style="font-weight:700;font-size:18px;line-height:1.5;color:#0f172a;margin-bottom:6px;">
          ${idx + 1}. Fråga #${item.id}: ${escapeHtml(item.city)} (${escapeHtml(item.country)}) – ${escapeHtml(item.title)}
        </div>
        <div style="font-size:15px;line-height:1.65;color:#475569;margin-bottom:14px;">
          ${escapeHtml(item.era)} (${escapeHtml(item.year)}) • ${item.solved ? '✅ Avklarad' : '📝 Behöver kompletteras'} (${item.foundCount}/${item.totalKeywords} nyckelbegrepp)
        </div>
        <div style="margin-bottom:14px;padding:14px 16px;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;">
          <div style="font-size:14px;font-weight:700;color:#0369a1;margin-bottom:6px;">❓ Fråga</div>
          <div style="font-size:16px;line-height:1.75;color:#0f172a;font-weight:700;">${escapeHtml(item.question)}</div>
        </div>
        <div style="margin-bottom:14px;padding:14px 16px;border-left:5px solid #0284c7;background:#f0f9ff;border-radius:8px;">
          <div style="font-size:14px;font-weight:700;color:#0369a1;margin-bottom:6px;">✍️ Ditt svar</div>
          <div style="font-size:16px;line-height:1.75;color:#0c4a6e;white-space:pre-wrap;">${escapeHtml(item.userAnswer)}</div>
        </div>
        <div style="margin-bottom:14px;padding:14px 16px;border-left:5px solid #16a34a;background:#f0fdf4;border-radius:8px;">
          <div style="font-size:14px;font-weight:700;color:#15803d;margin-bottom:6px;">✅ Kort facit</div>
          <div style="font-size:16px;line-height:1.75;color:#14532d;">${escapeHtml(item.facit)}</div>
        </div>
        ${knownNotes.length > 0 ? `
          <div style="margin-bottom:14px;padding:12px 14px;background:#f0fdf4;border:1px solid #86efac;border-radius:8px;">
            <div style="font-size:14px;font-weight:700;color:#166534;margin-bottom:8px;">✅ Begrepp du fick med i svaret:</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              ${knownNotes.map(k => `<span style="display:inline-block;padding:6px 10px;border-radius:8px;background:#dcfce7;border:1px solid #16a34a;color:#14532d;font-size:14px;font-weight:700;">${k.icon} ${escapeHtml(k.label)}</span>`).join('')}
            </div>
          </div>
        ` : ''}
        ${kwNotes.length > 0 ? `
          <div style="margin-bottom:14px;padding:14px 16px;background:#fff7ed;border-left:5px solid #ea580c;border-radius:8px;">
            <div style="font-size:15px;font-weight:700;color:#9a3412;margin-bottom:8px;">🎯 Nyckelord att befästa här</div>
            ${kwNotes.map(k => `
              <div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:10px;font-size:15px;line-height:1.75;color:#1e293b;">
                <div style="width:40px;height:40px;flex-shrink:0;border-radius:8px;background:#ffedd5;border:2px solid #ea580c;text-align:center;line-height:36px;font-size:20px;">${k.icon}</div>
                <div>
                  <strong style="color:#9a3412;">${escapeHtml(k.label)}</strong><br>
                  ${escapeHtml(k.explanation)}
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
        <div style="padding:14px 16px;background:#ffffff;border:1px solid #e7e5e4;border-radius:10px;">
          <div style="font-size:14px;font-weight:700;color:#92400e;margin-bottom:6px;">📖 Bakgrundstext</div>
          <div style="font-size:15px;line-height:1.75;color:#334155;">${escapeHtml(item.bg)}</div>
        </div>
      </div>
    `;
      }).join('');

  const html = `
    <div style="font-family:${fontStack};max-width:760px;margin:0 auto;padding:20px;background:#f5f2eb;color:#1e293b;letter-spacing:0.02em;word-spacing:0.06em;">
      <div style="background:#1e293b;color:#fdfbf7;padding:20px 22px;border-radius:14px;margin-bottom:18px;border-bottom:4px solid #f59e0b;">
        <h2 style="margin:0 0 8px 0;color:#fde68a;font-size:21px;line-height:1.4;">🧭 Historiespelet – Dina svar, symboler &amp; studietips</h2>
        <div style="font-size:15px;color:#e2e8f0;line-height:1.75;">
          <strong>Elevkod:</strong> ${escapeHtml(participantLabel)}<br>
          <strong>Kopia till lärare:</strong> ${escapeHtml(TEACHER_EMAIL)}<br>
          <strong>Tid i passet:</strong> ${escapeHtml(session.usedMin || '00:00')}<br>
          <strong>Resultat:</strong> ${entries.length} besvarade frågor • ${session.solvedCount} helt avklarade<br>
          <strong>Skickad:</strong> ${escapeHtml(dateStr)}
        </div>
      </div>

      <div style="margin-bottom:22px;padding:18px 20px;background:#fdfbf7;border:1px solid #d6d3d1;border-left:6px solid #d97706;border-radius:14px;">
        <h3 style="margin:0 0 10px 0;color:#0f172a;font-size:18px;line-height:1.5;">📚 Sammanfattning – det här kan du &amp; det här saknas</h3>
        ${tips.overallSummary ? `<p style="margin:0 0 12px 0;font-size:16px;line-height:1.75;color:#1e293b;">${escapeHtml(tips.overallSummary)}</p>` : ''}
        ${knownCardsHtml}
        ${keywordCardsHtml}
        ${weakErasHtml}
        ${strengthsHtml}
      </div>

      <h3 style="margin:0 0 14px 0;color:#0f172a;font-size:18px;line-height:1.5;">📝 Dina besvarade frågor (${entries.length} st)</h3>
      ${cardsHtml}
    </div>
  `;

  const subject = `Historiespelet – Resultat & studietips (${entries.length} frågor) – ${session.email}`;
  return { subject, text: textLines.join('\n'), html };
}

async function sendSessionEmails(session) {
  const cfg = getMailTransportConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      configured: false,
      message: 'Serverns e-postutskick saknar konfiguration (GMAIL_USER/GMAIL_APP_PASSWORD, RESEND_API_KEY eller SMTP_* i miljövariablerna).'
    };
  }
  if (session.emailedAt) {
    return { ok: true, configured: true, emailedAt: session.emailedAt, alreadySent: true };
  }
  if (session.sending) {
    return { ok: false, configured: true, message: 'Utskick pågår redan.' };
  }

  session.sending = true;
  session.emailError = null;
  const { subject, text, html } = buildServerEmailContent(session);
  const toAddr = sanitizeHeader(session.email);
  const ccAddr = sanitizeHeader(TEACHER_EMAIL);

  try {
    if (cfg.provider === 'resend') {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${cfg.resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: cfg.from,
          to: [toAddr],
          cc: ccAddr && ccAddr.toLowerCase() !== toAddr.toLowerCase() ? [ccAddr] : undefined,
          subject,
          html,
          text
        })
      });
      if (!resp.ok) {
        const errBody = await resp.text().catch(() => '');
        throw new Error(`Resend API ${resp.status}: ${errBody.slice(0, 200)}`);
      }
    } else {
      const transporter = cfg.provider === 'gmail-smtp'
        ? nodemailer.createTransport({
            service: 'gmail',
            auth: { user: cfg.gmailUser, pass: cfg.gmailPass }
          })
        : nodemailer.createTransport({
            host: cfg.smtpHost,
            port: cfg.smtpPort,
            secure: cfg.smtpSecure,
            auth: { user: cfg.smtpUser, pass: cfg.smtpPass }
          });

      await transporter.sendMail({
        from: cfg.from,
        to: toAddr,
        cc: ccAddr && ccAddr.toLowerCase() !== toAddr.toLowerCase() ? ccAddr : undefined,
        subject,
        text,
        html
      });
    }

    session.emailedAt = new Date().toISOString();
    session.emailError = null;
    session.sending = false;
    persistSessionsToDisk();
    return { ok: true, configured: true, emailedAt: session.emailedAt };
  } catch (err) {
    session.sending = false;
    session.emailError = err && err.message ? err.message : 'Okänt utskicksfel';
    persistSessionsToDisk();
    console.error('Automatic summary email failed:', session.emailError);
    return { ok: false, configured: true, message: session.emailError };
  }
}

let lastDispatchCheckAt = 0;

async function dispatchExpiredSessions() {
  lastDispatchCheckAt = Date.now();
  const cfg = getMailTransportConfig();
  if (!cfg.configured) {
    return { autoMailerConfigured: false, checked: sessionsMap.size, sent: 0 };
  }
  const now = Date.now();
  let sent = 0;
  for (const session of sessionsMap.values()) {
    if (isValidEmail(session.email) && !session.emailedAt && !session.sending && now >= session.expiresAt) {
      const res = await sendSessionEmails(session);
      if (res && res.ok && !res.alreadySent) sent += 1;
    }
  }
  return { autoMailerConfigured: true, checked: sessionsMap.size, sent };
}

// Bakgrundskontroll var 15:e sekund: skickar automatiskt när 60 minuter har passerat
// (även om eleven har fällt ned skärmen eller stängt webbläsaren)
setInterval(() => {
  dispatchExpiredSessions().catch(() => {});
}, 15000);

// =========================================================================
// API-ENDPOINTS
// =========================================================================
app.get('/api/mail-status', (_req, res) => {
  if (Date.now() - lastDispatchCheckAt > 10000) {
    dispatchExpiredSessions().catch(() => {});
  }
  const cfg = getMailTransportConfig();
  res.json({
    autoMailerConfigured: cfg.configured,
    provider: cfg.provider,
    teacherEmail: TEACHER_EMAIL
  });
});

app.get('/api/dispatch-expired', async (_req, res) => {
  const result = await dispatchExpiredSessions();
  res.json({ ok: true, ...result });
});

app.post('/api/session/sync', async (req, res) => {
  const session = sanitizeSessionPayload(req.body);
  if (!session) {
    return res.status(400).json({ ok: false, message: 'Ogiltigt deltagar-ID eller sessionsdata.' });
  }
  const cfg = getMailTransportConfig();
  if (cfg.configured && !session.emailedAt && !session.sending && Date.now() >= session.expiresAt) {
    await sendSessionEmails(session);
  }
  res.json({
    ok: true,
    expiresAt: session.expiresAt,
    emailedAt: session.emailedAt,
    autoMailerConfigured: cfg.configured
  });
});

app.post('/api/session/complete', async (req, res) => {
  const session = sanitizeSessionPayload(req.body);
  if (!session) {
    return res.status(400).json({ ok: false, message: 'Ogiltig e-postadress eller sessionsdata.' });
  }
  const result = await sendSessionEmails(session);
  const statusCode = result.ok ? 200 : (result.configured ? 502 : 200);
  res.status(statusCode).json(result);
});

const TEACHER_AUTH_FILE = path.join('/tmp', 'revolutionsresan-teacher-auth.json');
const TEACHER_SESSION_SECRET = String(process.env.TEACHER_SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');
const teacherLoginAttempts = new Map();

function readClaimedTeacherAuth() {
  try {
    if (!fs.existsSync(TEACHER_AUTH_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(TEACHER_AUTH_FILE, 'utf8'));
    if (raw && typeof raw.salt === 'string' && typeof raw.hash === 'string') {
      return raw;
    }
  } catch (err) {}
  return null;
}

function hashTeacherPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash, createdAt: new Date().toISOString() };
}

function verifyScryptPassword(password, record) {
  if (!record || typeof record.salt !== 'string' || typeof record.hash !== 'string') return false;
  const derived = crypto.scryptSync(String(password), record.salt, 64);
  const expected = Buffer.from(record.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function timingSafeTextEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function signTeacherServerToken(email = TEACHER_EMAIL) {
  const payload = {
    role: 'teacher',
    email: String(email || TEACHER_EMAIL),
    exp: Date.now() + 12 * 60 * 60 * 1000
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto.createHmac('sha256', TEACHER_SESSION_SECRET).update(payloadB64).digest('base64url');
  return `srv.${payloadB64}.${sigB64}`;
}

function verifyTeacherServerToken(token) {
  if (typeof token !== 'string' || !token.startsWith('srv.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;
  const expectedSig = crypto.createHmac('sha256', TEACHER_SESSION_SECRET).update(payloadB64).digest('base64url');
  const a = Buffer.from(sigB64, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed || parsed.role !== 'teacher' || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return { ok: true, email: parsed.email || TEACHER_EMAIL, uid: 'server-teacher' };
  } catch (err) {
    return null;
  }
}

function checkTeacherRateLimit(ip) {
  const key = String(ip || 'unknown');
  const now = Date.now();
  const entry = teacherLoginAttempts.get(key) || { count: 0, resetAt: now + 5 * 60 * 1000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 5 * 60 * 1000;
  }
  return { entry, key };
}

app.get('/api/teacher/auth-status', (_req, res) => {
  const envPin = String(process.env.TEACHER_PIN || '').trim();
  const claimed = readClaimedTeacherAuth();
  res.json({
    ok: true,
    serverBackendAvailable: true,
    hasEnvPin: Boolean(envPin),
    hasClaimedPin: Boolean(claimed),
    requiresSetup: !envPin && !claimed
  });
});

app.post('/api/teacher/claim', (req, res) => {
  const envPin = String(process.env.TEACHER_PIN || '').trim();
  const existing = readClaimedTeacherAuth();
  if (envPin || existing) {
    return res.status(409).json({ ok: false, message: 'Ett lärarlösenord är redan aktiverat på servern.' });
  }
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({ ok: false, message: 'Välj ett lärarlösenord med minst 8 tecken.' });
  }
  try {
    const record = hashTeacherPassword(password);
    fs.writeFileSync(TEACHER_AUTH_FILE, JSON.stringify(record), { encoding: 'utf8', mode: 0o600 });
    return res.json({ ok: true, token: signTeacherServerToken(TEACHER_EMAIL) });
  } catch (err) {
    return res.status(500).json({ ok: false, message: 'Kunde inte spara lärarlösenordet på servern.' });
  }
});

app.post('/api/teacher/login', (req, res) => {
  const { entry, key } = checkTeacherRateLimit(req.ip);
  if (entry.count >= 12) {
    return res.status(429).json({ ok: false, message: 'För många försök. Vänta några minuter och prova igen.' });
  }
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (!password || password.length > 128) {
    return res.status(400).json({ ok: false, message: 'Ange ditt lärarlösenord.' });
  }

  const envPin = String(process.env.TEACHER_PIN || '').trim();
  let valid = false;
  if (envPin) {
    valid = timingSafeTextEqual(password, envPin);
  } else {
    const claimed = readClaimedTeacherAuth();
    if (!claimed) {
      return res.status(409).json({ ok: false, message: 'Inget lärarlösenord är skapat ännu.' });
    }
    valid = verifyScryptPassword(password, claimed);
  }

  if (!valid) {
    entry.count += 1;
    teacherLoginAttempts.set(key, entry);
    return res.status(401).json({ ok: false, message: 'Fel lärarlösenord.' });
  }

  teacherLoginAttempts.delete(key);
  return res.json({ ok: true, token: signTeacherServerToken(TEACHER_EMAIL) });
});

async function verifyTeacherAuth(authHeader) {
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, message: 'Saknar autentiseringstoken.' };
  }
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 8192) {
    return { ok: false, status: 401, message: 'Ogiltigt tokenformat.' };
  }

  if (token.startsWith('srv.')) {
    const serverCheck = verifyTeacherServerToken(token);
    if (!serverCheck) {
      return { ok: false, status: 401, message: 'Lärarsessionen har gått ut eller är ogiltig. Logga in igen.' };
    }
    return serverCheck;
  }

  if (!firebaseWebApiKey) {
    return { ok: false, status: 500, message: 'Firebase-konfiguration saknas på servern.' };
  }
  try {
    const resp = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token })
    });
    if (!resp.ok) {
      return { ok: false, status: 401, message: 'Kunde inte verifiera Google-inloggningen.' };
    }
    const data = await resp.json();
    const user = Array.isArray(data.users) ? data.users[0] : null;
    if (!user || !user.email || !user.emailVerified) {
      return { ok: false, status: 403, message: 'E-postadressen är inte verifierad.' };
    }
    if (!TEACHER_EMAILS.has(String(user.email).toLowerCase())) {
      return { ok: false, status: 403, message: 'Åtkomst nekad: endast behörig lärare kan öppna lärarvyn.' };
    }
    return { ok: true, email: user.email, uid: user.localId };
  } catch (err) {
    return { ok: false, status: 502, message: 'Verifieringstjänsten kunde inte nås.' };
  }
}

app.get('/api/teacher/sessions', async (req, res) => {
  const authCheck = await verifyTeacherAuth(req.headers.authorization);
  if (!authCheck.ok) {
    return res.status(authCheck.status).json({ ok: false, message: authCheck.message });
  }
  const list = Array.from(sessionsMap.values())
    .map(({ sending: _ignored, ...rest }) => rest)
    .sort((a, b) => (b.updatedAt || b.startedAt || 0) - (a.updatedAt || a.startedAt || 0));
  res.json({ ok: true, sessions: list });
});

app.delete('/api/teacher/sessions', async (req, res) => {
  const authCheck = await verifyTeacherAuth(req.headers.authorization);
  if (!authCheck.ok) {
    return res.status(authCheck.status).json({ ok: false, message: authCheck.message });
  }
  const key = typeof req.query.sessionKey === 'string' ? req.query.sessionKey : '';
  if (!key || !sessionsMap.has(key)) {
    return res.status(404).json({ ok: false, message: 'Sessionen hittades inte.' });
  }
  sessionsMap.delete(key);
  persistSessionsToDisk();
  res.json({ ok: true });
});

registerSpartaPvpRoutes(app, {
  getMailTransportConfig,
  isValidEmail,
  sanitizeHeader,
  escapeHtml,
  truncateStr,
  nodemailer
});

// =========================================================================
// STATISKA PUBLIKA FILER
// =========================================================================
app.get('/firebase-applet-config.json', (_req, res) => {
  res.sendFile(path.join(__dirname, 'firebase-applet-config.json'));
});

app.get(['/', '/index.html'], (_req, res) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.use(express.static(path.join(__dirname, 'public')));

app.use((_req, res) => {
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running at http://0.0.0.0:${PORT}`);
  dispatchExpiredSessions().catch(() => {});
});
