// Détection des textes tapés au hasard (« hevdudbpzbsndk », « azertyuiop »).
const VOWELS = /[aeiouyàâäéèêëîïôöùûüœæ]/;
const LETTER = /[a-zàâäéèêëîïôöùûüœæ]/;

const KEYBOARD_ROWS = [
  { keys: 'azertyuiop', min: 4 },
  { keys: 'qsdfghjklm', min: 4 },
  { keys: 'wxcvbn', min: 4 },
  { keys: 'qwertyuiop', min: 5 },
  { keys: 'asdfghjkl', min: 5 },
  { keys: 'zxcvbnm', min: 5 },
  { keys: '1234567890', min: 5 },
];

const SLANG = new Set(['ptdr', 'ptdrr', 'ptdrrr', 'mdr', 'mdrr', 'mdrrr', 'vrm', 'tkt', 'jsp', 'slt', 'bcp', 'svp', 'stp', 'dsl', 'qqn', 'qqch', 'mm', 'nn']);

function keyboardMash(word) {
  for (const { keys, min } of KEYBOARD_ROWS) {
    let run = 0;
    let previous = -2;
    for (const char of word) {
      const position = keys.indexOf(char);
      if (position === -1) {
        run = 0;
        previous = -2;
        continue;
      }
      run = position === previous + 1 ? run + 1 : 1;
      previous = position;
      if (run >= min) return true;
    }
  }
  return false;
}

export function isGibberishWord(raw) {
  const word = String(raw || '').toLowerCase();
  const letters = [...word].filter((char) => LETTER.test(char));
  if (letters.length < 5) return false;
  const vowels = letters.filter((char) => VOWELS.test(char)).length;
  if (!vowels) return SLANG.has(word) ? false : letters.length >= 6;
  if (letters.length >= 8 && vowels / letters.length < 0.25) return true;
  let run = 0;
  for (const char of letters) {
    if (VOWELS.test(char)) {
      run = 0;
      continue;
    }
    run += 1;
    if (run >= 6) return true;
  }
  if (/(.)\1\1/.test(word)) return true;
  return keyboardMash(word);
}

export function gibberishWord(text) {
  for (const word of String(text || '').split(/[\s,;:.!?()\[\]{}"'«»…/\\|*_-]+/)) {
    if (isGibberishWord(word)) return word;
  }
  return null;
}
