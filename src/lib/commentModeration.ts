export interface CommentModerationResult {
  ok: boolean;
  reason?: 'empty' | 'too_short' | 'abusive' | 'spam_link' | 'spam_repeat' | 'negative_attack';
  messageBn: string;
  messageEn: string;
}

const ENGLISH_BLOCK_WORDS = [
  'fuck', 'fucking', 'fucker', 'fck', 'fuk', 'shit', 'shitty', 'bullshit',
  'bitch', 'asshole', 'bastard', 'dick', 'pussy', 'cunt', 'whore', 'slut',
  'retard', 'retarded', 'idiot', 'moron', 'dumbass', 'loser', 'scam', 'scammer',
  'fraud', 'fake', 'trash', 'garbage', 'stupid', 'hate', 'kill', 'die', 'kys',
  'rape', 'nude', 'porn', 'xxx', 'sex', 'nigger', 'faggot', 'chutiya', 'bhenchod',
  'madarchod', 'behenchod', 'bhosdike', 'harami', 'kutta', 'kutti', 'suor', 'shuor',
  'gali', 'khanki', 'magi', 'shala', 'shali', 'baler', 'baaler', 'bara', 'choda',
  'chodna', 'chudi', 'chudir', 'gandu', 'lund', 'randi', 'kamina', 'kamine',
  'bokachoda', 'bokacoda', 'maderchod', 'madarcod', 'bainchod', 'bc', 'mc', 'bsdk',
  'wtf', 'stfu', 'fag', 'jerk', 'ugly', 'disgusting', 'worst', 'pathetic',
  'baje', 'bekar', 'faltoo', 'faltu', 'fokinni', 'fokir', 'pagol', 'chagol',
  'gadha', 'bolod', 'beiman', 'chor', 'batpar', 'dalal',
];

const BENGALI_BLOCK_SUBSTRINGS = [
  'মাগী', 'খানকি', 'চুদি', 'চোদা', 'চুদির', 'মাদারচোদ', 'বাইঞ্চোদ', 'বেশ্যা',
  'হারামি', 'হারামজাদা', 'কুত্তা', 'কুত্তার', 'শুয়োর', 'শূয়োর', 'বোকাচোদা',
  'গাধা', 'ছাগল', 'বলদ', 'শালা', 'শালী', 'বালের', 'ফালতু', 'ফকিন্নি',
  'বাটপার', 'দালাল', 'প্রতারক', 'স্ক্যাম', 'জঘন্য', 'বাজে গেম', 'ফালতু গেম',
  'নোংরা', 'নগ্ন', 'সেক্স', 'পর্ন', 'ধর্ষণ', 'মেরে ফেল', 'মরে যা', 'গালি',
  'ভুয়া', 'ভুয়া', 'চোর', 'বেইমান', 'বেয়াদব', 'বেয়াদব', 'খারাপ মানুষ',
];

function normalizeForMatch(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[*_.,:;~`'"^#()[\]{}\\/-]+/g, ' ')
    .replace(/(.)\1{2,}/g, '$1$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const ENGLISH_REGEXES = ENGLISH_BLOCK_WORDS.map(
  (word) => new RegExp(`(^|\\s)${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`, 'i'),
);

export function moderateComment(raw: string): CommentModerationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      reason: 'empty',
      messageBn: 'কমেন্ট লিখুন তারপর পাঠান।',
      messageEn: 'Please write a comment before posting.',
    };
  }
  if (trimmed.length < 2) {
    return {
      ok: false,
      reason: 'too_short',
      messageBn: 'অন্তত ২ অক্ষরের একটি সুন্দর কমেন্ট লিখুন।',
      messageEn: 'Please write at least 2 characters.',
    };
  }

  // Block links, spam URLs, telegram invites, and phone numbers
  if (/(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|xyz|info|io|me|ly|gg|tk|top|vip|site|link)\b|t\.me\/|wa\.me\/)/i.test(trimmed)) {
    return {
      ok: false,
      reason: 'spam_link',
      messageBn: 'নিরাপত্তার জন্য কমেন্টে কোনো লিংক বা ওয়েবসাইট দেওয়া যাবে না।',
      messageEn: 'Links and external websites are not allowed in comments.',
    };
  }
  const digitCount = (trimmed.match(/\d/g) || []).length;
  if (digitCount >= 8 && /\+?\d[\d\s-]{6,}\d/.test(trimmed)) {
    return {
      ok: false,
      reason: 'spam_link',
      messageBn: 'কমেন্টে ফোন নম্বর বা ব্যক্তিগত তথ্য শেয়ার করবেন না।',
      messageEn: 'Please do not share phone numbers or personal contact info.',
    };
  }

  // Block spammy repeated characters or words
  if (/(.)\1{6,}/.test(trimmed)) {
    return {
      ok: false,
      reason: 'spam_repeat',
      messageBn: 'দয়া করে একই অক্ষর বারবার লিখে স্প্যাম করবেন না।',
      messageEn: 'Please avoid repeating the same character repeatedly.',
    };
  }

  // Check Bengali abusive / toxic / negative phrases
  const bnLower = trimmed.toLowerCase();
  for (const phrase of BENGALI_BLOCK_SUBSTRINGS) {
    if (bnLower.includes(phrase)) {
      return {
        ok: false,
        reason: 'abusive',
        messageBn: 'উল্টাপাল্টা, গালিগালাজ বা নেগেটিভ কমেন্ট করা যাবে না। দয়া করে ভদ্র ও সুন্দর ভাষায় লিখুন।',
        messageEn: 'Negative, rude, or abusive comments are not allowed. Please keep it friendly and respectful.',
      };
    }
  }

  // Check English / Banglish profanity & attacks with safe word boundaries
  const normalized = normalizeForMatch(trimmed);
  for (const rx of ENGLISH_REGEXES) {
    if (rx.test(normalized)) {
      return {
        ok: false,
        reason: 'abusive',
        messageBn: 'উল্টাপাল্টা, গালিগালাজ বা নেগেটিভ কমেন্ট করা যাবে না। দয়া করে ভদ্র ও সুন্দর ভাষায় লিখুন।',
        messageEn: 'Negative, rude, or abusive comments are not allowed. Please keep it friendly and respectful.',
      };
    }
  }

  // Check collapsed leetspeak tricks like "f u c k" or "s h i t"
  const compactAscii = trimmed.toLowerCase().replace(/[^a-z]/g, '');
  const severeCompact = ['fuck', 'shit', 'bitch', 'asshole', 'madarchod', 'bhenchod', 'bokachoda', 'khanki', 'chutiya'];
  if (severeCompact.some((w) => compactAscii.includes(w))) {
    return {
      ok: false,
      reason: 'abusive',
      messageBn: 'উল্টাপাল্টা বা খারাপ শব্দ ব্যবহার করা যাবে না। দয়া করে সবার সাথে ভদ্রভাবে কথা বলুন।',
      messageEn: 'Inappropriate language is not allowed. Please keep comments kind and respectful.',
    };
  }

  return {
    ok: true,
    messageBn: '',
    messageEn: '',
  };
}

export const POSITIVE_QUICK_COMMENTS_BN = [
  '🔥 অসাধারণ গেম!',
  '😍 খুব ভালো লাগলো',
  '🎮 দারুণ টাইমপাস',
  '🏆 বেশ চ্যালেঞ্জিং!',
];

export const POSITIVE_QUICK_COMMENTS_EN = [
  '🔥 Awesome game!',
  '😍 Really fun!',
  '🎮 Great time killer',
  '🏆 Fun challenge!',
];
