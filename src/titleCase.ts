const LOWERCASE_WORDS = new Set(['ve', 'ile', 'vs', 'vs.', 'de', 'da']);

export function toTurkishTitleCase(text: string): string {
  if (!text) return text;

  const words = text.trim().split(/\s+/);

  return words
    .map((word, index) => {
      const lowerWord = word.toLowerCase();

      if (index > 0 && LOWERCASE_WORDS.has(lowerWord)) {
        return lowerWord;
      }

      if (word.length === 0) return word;

      const firstChar = word[0];
      const rest = word.slice(1);

      let capitalizedFirst: string;
      if (firstChar === 'i') {
        capitalizedFirst = 'İ';
      } else if (firstChar === 'ı') {
        capitalizedFirst = 'I';
      } else {
        capitalizedFirst = firstChar.toLocaleUpperCase('tr-TR');
      }

      const lowercaseRest = rest.toLocaleLowerCase('tr-TR');

      return capitalizedFirst + lowercaseRest;
    })
    .join(' ');
}
