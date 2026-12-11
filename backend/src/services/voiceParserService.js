const MONTHS_MAP = {
  january: 1, jan: 1, 'ಜನವರಿ': 1, 'जानेवारी': 1, 'जनवरी': 1,
  february: 2, feb: 2, 'ಫೆಬ್ರವರಿ': 2, 'फेब्रुवारी': 2, 'फरवरी': 2,
  march: 3, mar: 3, 'ಮಾರ್ಚ್': 3, 'मार्च': 3,
  april: 4, apr: 4, 'ಏಪ್ರಿಲ್': 4, 'एप्रिल': 4, 'अप्रैल': 4,
  may: 5, 'ಮೇ': 5, 'मे': 5, 'मई': 5,
  june: 6, jun: 6, 'ಜೂನ್': 6, 'जून': 6,
  july: 7, jul: 7, 'ಜುಲೈ': 7, 'जुलै': 7, 'जुलाई': 7,
  august: 8, aug: 8, 'ಆಗಸ್ಟ್': 8, 'ऑगस्ट': 8, 'अगस्त': 8,
  september: 9, sep: 9, 'ಸೆಪ್ಟೆಂಬರ್': 9, 'सप्टेंबर': 9, 'सितंबर': 9,
  october: 10, oct: 10, 'ಅಕ್ಟೋಬರ್': 10, 'ऑक्टोबर': 10, 'अक्टूबर': 10,
  november: 11, nov: 11, 'ನವೆಂಬರ್': 11, 'नोव्हेंबर': 11, 'नवंबर': 11,
  december: 12, dec: 12, 'ಡಿಸೆಂಬರ್': 12, 'डिसेंबर': 12, 'दिसंबर': 12
};

function detectLanguageFromText(text, fallback = 'en') {
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn';
  if (/[\u0900-\u097F]/.test(text)) {
    if (/(मेंढी|शेळी|माझ्या|तिच्या|आईचा|पशुवैद्य|कळप|आहे|शोधा)/.test(text)) return 'mr';
    return 'hi';
  }
  return ['en', 'hi', 'mr', 'kn'].includes(fallback) ? fallback : 'en';
}

function extractMotherRef(text) {
  const patterns = [
    /mother(?:'s)?\s*(?:id|number|no)?\s*(?:is|:)?\s*([a-z0-9-]+)/i,
    /ತಾಯಿ(?:\s*ಕುರಿ|\s*ಮೇಕೆ)?\s*(?:ಸಂಖ್ಯೆ|ಐಡಿ)?\s*([a-z0-9-]+)/i,
    /आई(?:चा|ची)?\s*(?:क्रमांक|नंबर)?\s*([a-z0-9-]+)/i,
    /मां\s*(?:का|की)?\s*(?:नंबर|आईडी|क्रमांक)?\s*([a-z0-9-]+)/i
  ];
  for (const rx of patterns) {
    const m = text.match(rx);
    if (m?.[1]) return m[1].trim();
  }
  return null;
}

function extractFatherRef(text) {
  const patterns = [
    /father(?:'s)?\s*(?:id|number|no)?\s*(?:is|:)?\s*([a-z0-9-]+)/i,
    /ತಂದೆ\s*(?:ಸಂಖ್ಯೆ|ಐಡಿ)?\s*([a-z0-9-]+)/i,
    /वडिलांचा\s*(?:क्रमांक|नंबर)?\s*([a-z0-9-]+)/i,
    /पिता\s*(?:का)?\s*(?:नंबर|आईडी)?\s*([a-z0-9-]+)/i
  ];
  for (const rx of patterns) {
    const m = text.match(rx);
    if (m?.[1]) return m[1].trim();
  }
  return null;
}

function parseVoiceCommand(rawText = '', selectedLang = 'en') {
  const text = String(rawText || '').trim();
  const lower = text.toLowerCase();
  const detectedLanguage = detectLanguageFromText(text, selectedLang);

  // 1. Veterinarian search intent
  if (
    /(veterinarian|vet|doctor|ಪಶುವೈದ್ಯ|पशुवैद्य|पशु\s*चिकित्सक|डॉक्टर)/i.test(text) &&
    /(find|near|search|contact|details|ಹುಡುಕಿ|ಹತ್ತಿರ|शोधा|जवळ|खोजें|पास|बताओ)/i.test(text)
  ) {
    return {
      intent: 'FIND_VETERINARIAN',
      requiresConfirmation: false,
      detectedLanguage,
      entities: { query: text }
    };
  }

  // 2. Vaccination reminders intent
  if (/(vaccin|ಲಸಿಕೆ|लसीकरण|टीका)/i.test(text)) {
    return {
      intent: 'READ_VACCINATION_REMINDERS',
      requiresConfirmation: false,
      detectedLanguage,
      entities: {}
    };
  }

  // 3. Health alerts / report intent
  if (/(health|alert|report|sick|ಆರೋಗ್ಯ|ವರದಿ|आरोग्य|अहवाल|स्वास्थ्य|बीमार|रिपोर्ट)/i.test(text)) {
    return {
      intent: 'READ_HEALTH_ALERTS',
      requiresConfirmation: false,
      detectedLanguage,
      entities: {}
    };
  }

  // 4. Explain dashboard intent
  if (/(explain|dashboard|help|guide|डैशबोर्ड|डॅशबोर्ड|ಡ್ಯಾಶ್‌ಬೋರ್ಡ್|ಸಹಾಯ)/i.test(text)) {
    return {
      intent: 'EXPLAIN_DASHBOARD',
      requiresConfirmation: false,
      detectedLanguage,
      entities: {}
    };
  }

  // 5. Animal count / records Q&A
  if (/(how many|total|count|ಎಷ್ಟು|ಒಟ್ಟು|किती|एकूण|कितने|कुल)/i.test(text)) {
    return {
      intent: 'QUERY_RECORDS',
      requiresConfirmation: false,
      detectedLanguage,
      entities: { query: text }
    };
  }

  // 6. Animal registration intent
  const hasBirthOrRegisterCue =
    /(born|register|new|lamb|kid|ಹುಟ್ಟಿದೆ|ನೋಂದಣಿ|ಜನ್ಮ|जन्मली|नोंदणी|पैदा|पंजीकरण|मां|आई|ತಾಯಿ|mother)/i.test(text);

  if (hasBirthOrRegisterCue) {
    let species = 'sheep';
    if (/(goat|ಮೇಕೆ|शेळी|बकरी)/i.test(text)) species = 'goat';

    let gender = 'female';
    if (/(\bmale\b|\bram\b|\bbuck\b|ಗಂಡು|नर)/i.test(text) && !/(female|ewe|doe|ಹೆಣ್ಣು|मादी|मेंढी|शेळी|भेड़|बकरी)/i.test(text)) {
      gender = 'male';
    }

    let estimatedBirthMonth = null;
    for (const [token, monthNum] of Object.entries(MONTHS_MAP)) {
      if (lower.includes(token.toLowerCase()) || text.includes(token)) {
        estimatedBirthMonth = monthNum;
        break;
      }
    }

    const yearMatch = text.match(/\b(20\d{2})\b/);
    const estimatedBirthYear = yearMatch ? Number(yearMatch[1]) : estimatedBirthMonth ? new Date().getFullYear() : null;

    const motherRef = extractMotherRef(text);
    const fatherRef = extractFatherRef(text);

    return {
      intent: 'REGISTER_ANIMAL',
      requiresConfirmation: true,
      detectedLanguage,
      entities: {
        species,
        gender,
        breed: species === 'goat' ? 'Osmanabadi' : 'Deccani',
        colour: 'White',
        estimatedBirthMonth,
        estimatedBirthYear,
        motherRef,
        fatherRef,
        acquisitionType: 'born_in_herd'
      }
    };
  }

  // 7. Animal search / read info
  const codeMatch = text.match(/\b((?:SHP|GOT)-[A-Z0-9]+|\d{2,6})\b/i);
  if (codeMatch || /(search|find|show|read|info|ಹುಡುಕಿ|शोधा|खोजें|दिखाओ)/i.test(text)) {
    return {
      intent: 'SEARCH_ANIMAL',
      requiresConfirmation: false,
      detectedLanguage,
      entities: {
        query: codeMatch?.[1] || text
      }
    };
  }

  return {
    intent: 'UNKNOWN',
    requiresConfirmation: false,
    detectedLanguage,
    entities: { query: text }
  };
}

module.exports = { parseVoiceCommand, detectLanguageFromText };
