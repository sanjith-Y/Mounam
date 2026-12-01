/**
 * islTranslationEngine.ts
 * MOUNAM Multilingual Text-to-ISL Translation & Gloss Processing Engine
 * Handles language detection (English, Tamil, Tanglish), grammatical reordering
 * into ISL Gloss Sequence, matching with 3D animation assets, and two-handed
 * fingerspelling fallback.
 */

import {
  ISLSignAnimation,
  ISL_ANIMATION_CATALOG,
  createISLFingerspellingLetter,
} from './islSignAnimationLibrary';

export type DetectedLanguage = 'en' | 'ta' | 'tanglish';

export interface ISLAnimationToken {
  originalText: string;
  normalizedText: string;
  islGloss: string;
  isFingerspelled: boolean;
  animation: ISLSignAnimation;
  language: DetectedLanguage;
}

export interface ISLTranslationResult {
  inputSentence: string;
  detectedLanguage: DetectedLanguage;
  detectedLanguageLabel: string;
  islGlossSequence: string[];
  animationSequence: ISLAnimationToken[];
  totalEstimatedDurationMs: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Multilingual Dictionary Mappings (Tamil / Tanglish -> Canonical English Gloss)
// ─────────────────────────────────────────────────────────────────────────────

interface PhraseMapping {
  patterns: string[];
  canonical: string;
  islGloss: string;
  language: DetectedLanguage;
}

const PHRASE_MAPPINGS: PhraseMapping[] = [
  // 1. HELLO / GREETINGS
  {
    patterns: ['வணக்கம்', 'நல்வரவு', 'vanakkam', 'namaskaram', 'hello', 'hi', 'hey'],
    canonical: 'hello',
    islGloss: 'HELLO',
    language: 'en',
  },
  // 2. THANK YOU
  {
    patterns: ['நன்றி', 'மிக்க நன்றி', 'nandri', 'mikka nandri', 'thank you', 'thanks'],
    canonical: 'thank you',
    islGloss: 'THANK-YOU',
    language: 'en',
  },
  // 3. HOW ARE YOU?
  {
    patterns: [
      'எப்படி இருக்கீங்க',
      'எப்படி இருக்கிறீர்கள்',
      'நலமா',
      'eppadi irukinga',
      'eppadi irukkireergal',
      'nalama',
      'how are you',
      'how are you doing',
    ],
    canonical: 'how are you',
    islGloss: 'YOU HOW?',
    language: 'en',
  },
  // 4. I NEED WATER
  {
    patterns: [
      'தண்ணீர் வேண்டும்',
      'தண்ணீர்',
      'குடிநீர்',
      'thanni vendum',
      'thanneer vendum',
      'thanni',
      'water',
      'i need water',
      'give me water',
    ],
    canonical: 'i need water',
    islGloss: 'ME WATER NEED',
    language: 'en',
  },
  // 5. PLEASE HELP ME
  {
    patterns: [
      'தயவுசெய்து உதவுங்கள்',
      'உதவி வேண்டும்',
      'காப்பாற்றுங்கள்',
      'help pannunga',
      'udhavi vendum',
      'please help me',
      'help me',
      'help please',
    ],
    canonical: 'please help me',
    islGloss: 'PLEASE HELP ME',
    language: 'en',
  },
  // Single words
  {
    patterns: ['ஆம்', 'சரி', 'aam', 'sari', 'yes', 'yeah', 'ok', 'okay'],
    canonical: 'yes',
    islGloss: 'YES',
    language: 'en',
  },
  {
    patterns: ['இல்லை', 'வேண்டாம்', 'illai', 'illaii', 'vendam', 'no', 'nope'],
    canonical: 'no',
    islGloss: 'NO',
    language: 'en',
  },
  {
    patterns: ['நில்லுங்கள்', 'நில்', 'nillu', 'stop', 'wait'],
    canonical: 'stop',
    islGloss: 'STOP',
    language: 'en',
  },
];

export class ISLTranslationEngine {
  private static instance: ISLTranslationEngine;

  public static getInstance(): ISLTranslationEngine {
    if (!ISLTranslationEngine.instance) {
      ISLTranslationEngine.instance = new ISLTranslationEngine();
    }
    return ISLTranslationEngine.instance;
  }

  /**
   * Detect language: Tamil script, Tanglish phonetic keywords, or English
   */
  public detectLanguage(input: string): DetectedLanguage {
    // Check for Tamil Unicode characters (\u0B80 - \u0BFF)
    const tamilRegex = /[\u0B80-\u0BFF]/;
    if (tamilRegex.test(input)) {
      return 'ta';
    }

    // Common Tanglish phonetic vocabulary
    const tanglishKeywords = [
      'vanakkam',
      'nandri',
      'thanni',
      'vendum',
      'pannunga',
      'eppadi',
      'irukinga',
      'illai',
      'sari',
      'udhavi',
      'sapadu',
      'nalama',
    ];

    const lower = input.toLowerCase();
    for (const kw of tanglishKeywords) {
      if (lower.includes(kw)) {
        return 'tanglish';
      }
    }

    return 'en';
  }

  public getLanguageLabel(lang: DetectedLanguage): string {
    switch (lang) {
      case 'ta':
        return 'Tamil (தமிழ்)';
      case 'tanglish':
        return 'Tanglish (தமிழ் English Script)';
      default:
        return 'English';
    }
  }

  /**
   * Translate input sentence into an animated sequence of validated ISL signs.
   * If a sign is not in the validated catalog, falls back to two-handed ISL fingerspelling.
   */
  public translateTextToISL(sentence: string): ISLTranslationResult {
    const trimmed = sentence.trim();
    if (!trimmed) {
      return {
        inputSentence: '',
        detectedLanguage: 'en',
        detectedLanguageLabel: 'English',
        islGlossSequence: [],
        animationSequence: [],
        totalEstimatedDurationMs: 0,
      };
    }

    const detectedLang = this.detectLanguage(trimmed);
    const langLabel = this.getLanguageLabel(detectedLang);

    // Cleaned string for pattern matching
    const normalizedInput = trimmed.toLowerCase().replace(/[?,.!;:]/g, '');

    // 1. Check priority phrase mappings first (Multi-word phrases)
    for (const mapping of PHRASE_MAPPINGS) {
      for (const pattern of mapping.patterns) {
        if (normalizedInput === pattern || normalizedInput.includes(pattern)) {
          const anim = ISL_ANIMATION_CATALOG[mapping.canonical];
          if (anim) {
            return {
              inputSentence: sentence,
              detectedLanguage: detectedLang,
              detectedLanguageLabel: langLabel,
              islGlossSequence: [mapping.islGloss],
              animationSequence: [
                {
                  originalText: sentence,
                  normalizedText: mapping.canonical,
                  islGloss: mapping.islGloss,
                  isFingerspelled: false,
                  animation: anim,
                  language: detectedLang,
                },
              ],
              totalEstimatedDurationMs: anim.durationMs,
            };
          }
        }
      }
    }

    // 2. Token-by-token matching
    const words = trimmed.split(/\s+/);
    const animationSequence: ISLAnimationToken[] = [];
    const glossSequence: string[] = [];
    let totalDurationMs = 0;

    for (const word of words) {
      const cleanWord = word.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!cleanWord) continue;

      // Check single-word dictionary
      let matchedAnim: ISLSignAnimation | null = null;
      let matchedGloss: string | null = null;

      for (const mapping of PHRASE_MAPPINGS) {
        if (mapping.patterns.includes(cleanWord)) {
          matchedAnim = ISL_ANIMATION_CATALOG[mapping.canonical];
          matchedGloss = mapping.islGloss;
          break;
        }
      }

      if (!matchedAnim && ISL_ANIMATION_CATALOG[cleanWord]) {
        matchedAnim = ISL_ANIMATION_CATALOG[cleanWord];
        matchedGloss = matchedAnim.islGloss;
      }

      if (matchedAnim && matchedGloss) {
        animationSequence.push({
          originalText: word,
          normalizedText: cleanWord,
          islGloss: matchedGloss,
          isFingerspelled: false,
          animation: matchedAnim,
          language: detectedLang,
        });
        glossSequence.push(matchedGloss);
        totalDurationMs += matchedAnim.durationMs;
      } else {
        // Fallback: Two-handed ISL fingerspelling for this token
        // Spell up to 6 letters to keep animation responsive
        const letters = cleanWord.toUpperCase().slice(0, 6).split('');
        for (const char of letters) {
          const letterAnim = createISLFingerspellingLetter(char);
          animationSequence.push({
            originalText: char,
            normalizedText: char.toLowerCase(),
            islGloss: `[${char}]`,
            isFingerspelled: true,
            animation: letterAnim,
            language: detectedLang,
          });
          totalDurationMs += letterAnim.durationMs;
        }
        glossSequence.push(`[${cleanWord.toUpperCase()}]`);
      }
    }

    return {
      inputSentence: sentence,
      detectedLanguage: detectedLang,
      detectedLanguageLabel: langLabel,
      islGlossSequence: glossSequence,
      animationSequence,
      totalEstimatedDurationMs: totalDurationMs,
    };
  }
}

export const islTranslationEngine = ISLTranslationEngine.getInstance();
