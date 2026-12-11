const Animal = require('../models/Animal');
const Vaccination = require('../models/Vaccination');
const VeterinaryDirectory = require('../models/VeterinaryDirectory');
const { parseVoiceCommand } = require('../services/voiceParserService');
const { computeAnimalsClinicalState } = require('../services/healthSummaryService');
const { buildSpokenSummaries } = require('../services/spokenReportService');

const DASHBOARD_EXPLANATIONS = {
  en: 'This is your Herder Dashboard. Tap Add Animal to register a sheep or goat, Scan QR to open an ear-tag profile, tap the Sheep icon to hear herd health alerts, or open Find a Veterinarian to contact nearby verified doctors.',
  hi: 'यह आपका पशुपालक डैशबोर्ड है। नया पशु जोड़ने के लिए पशु जोड़ें दबाएं, टैग देखने के लिए QR स्कैन करें, झुंड की सेहत सुनने के लिए भेड़ आइकन दबाएं, या नजदीकी डॉक्टर से संपर्क करने के लिए पशु चिकित्सक खोजें खोलें।',
  mr: 'हा तुमचा मेंढपाळ डॅशबोर्ड आहे. नवीन जनावर नोंदवण्यासाठी जनावर जोडा दाबा, टॅग पाहण्यासाठी QR स्कॅन करा, कळपाचा अहवाल ऐकण्यासाठी मेंढी चिन्हावर टॅप करा, किंवा जवळचे डॉक्टर शोधण्यासाठी पशुवैद्य शोधा वापरा.',
  kn: 'ಇದು ನಿಮ್ಮ ಕುರಿಗಾಹಿ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್. ಹೊಸ ಪ್ರಾಣಿ ಸೇರಿಸಲು ಪ್ರಾಣಿ ಸೇರಿಸಿ ಒತ್ತಿರಿ, ಕಿವಿ ಟ್ಯಾಗ್ ನೋಡಲು QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ, ಹಿಂಡಿನ ಆರೋಗ್ಯ ವರದಿ ಕೇಳಲು ಕುರಿ ಚಿತ್ರವನ್ನು ಒತ್ತಿರಿ, ಅಥವಾ ಹತ್ತಿರದ ವೈದ್ಯರನ್ನು ಹುಡುಕಲು ಪಶುವೈದ್ಯರನ್ನು ಹುಡುಕಿ ತೆರೆಯಿರಿ.'
};

async function handleVoiceCommand(req, res, next) {
  try {
    const { text, language = req.user.preferredLanguage || 'en' } = req.body;
    if (!String(text || '').trim()) {
      return res.status(400).json({ success: false, message: 'Voice command text is required' });
    }

    const parsed = parseVoiceCommand(text, language);
    const lang = ['en', 'hi', 'mr', 'kn'].includes(language) ? language : parsed.detectedLanguage;

    if (parsed.intent === 'REGISTER_ANIMAL') {
      // Never auto-save: resolve mother preview if provided and return draft for confirmation
      let motherMatch = null;
      if (parsed.entities.motherRef && req.user.role === 'herder') {
        const ref = parsed.entities.motherRef;
        motherMatch = await Animal.findOne({
          ownerId: req.user.id,
          gender: 'female',
          $or: [
            { animalCode: new RegExp(ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
            { name: new RegExp(ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }
          ]
        })
          .select('animalCode name species breed gender')
          .lean();
      }

      return res.json({
        success: true,
        ...parsed,
        draft: {
          ...parsed.entities,
          motherMatch
        },
        spokenResponse:
          lang === 'kn'
            ? 'ಮಾಹಿತಿಯನ್ನು ಪಡೆಯಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ದೃಢೀಕರಿಸಿ.'
            : lang === 'mr'
            ? 'माहिती काढली आहे. कृपया तपासून जतन करण्याची पुष्टी करा.'
            : lang === 'hi'
            ? 'जानकारी भर दी गई है। कृपया जांच कर पुष्टि करें।'
            : 'I extracted the animal registration details. Please review and confirm before saving.'
      });
    }

    if (parsed.intent === 'FIND_VETERINARIAN') {
      let vets = await VeterinaryDirectory.find({
        isVerified: true,
        isActive: true,
        village: new RegExp(req.user.village || '', 'i')
      })
        .limit(3)
        .lean();

      if (vets.length === 0 && req.user.district) {
        vets = await VeterinaryDirectory.find({
          isVerified: true,
          isActive: true,
          district: new RegExp(req.user.district, 'i')
        })
          .limit(3)
          .lean();
      }

      const spokenResponse =
        vets.length === 0
          ? 'No verified veterinarians were found near your village yet. Please search by district in Find a Veterinarian.'
          : vets
              .map((v) => `${v.fullName}, ${v.clinicName} in ${v.village}, phone ${v.phone}`)
              .join('. ');

      return res.json({
        success: true,
        ...parsed,
        veterinarians: vets,
        spokenResponse
      });
    }

    if (parsed.intent === 'READ_HEALTH_ALERTS' || parsed.intent === 'QUERY_RECORDS') {
      const animals = await Animal.find({ ownerId: req.user.id, lifecycleStatus: 'active' });
      const { counts } = await computeAnimalsClinicalState(animals);
      const summaries = buildSpokenSummaries(counts);
      return res.json({
        success: true,
        ...parsed,
        counts,
        spokenResponse: summaries[lang] || summaries.en
      });
    }

    if (parsed.intent === 'READ_VACCINATION_REMINDERS') {
      const animals = await Animal.find({ ownerId: req.user.id, lifecycleStatus: 'active' }).select('_id animalCode name').lean();
      const map = new Map(animals.map((a) => [String(a._id), a]));
      const vaccs = await Vaccination.find({
        animalId: { $in: animals.map((a) => a._id) },
        nextVaccinationDate: { $ne: null }
      })
        .sort({ nextVaccinationDate: 1 })
        .limit(5)
        .lean();

      const spokenResponse =
        vaccs.length === 0
          ? 'You have no upcoming or overdue vaccination reminders.'
          : vaccs
              .map((v) => {
                const a = map.get(String(v.animalId));
                return `${a?.animalCode || 'Animal'}: ${v.vaccineName} due on ${new Date(v.nextVaccinationDate).toLocaleDateString()}`;
              })
              .join('. ');

      return res.json({ success: true, ...parsed, reminders: vaccs, spokenResponse });
    }

    if (parsed.intent === 'EXPLAIN_DASHBOARD') {
      return res.json({
        success: true,
        ...parsed,
        spokenResponse: DASHBOARD_EXPLANATIONS[lang] || DASHBOARD_EXPLANATIONS.en
      });
    }

    if (parsed.intent === 'SEARCH_ANIMAL') {
      const q = String(parsed.entities.query || '').trim();
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const matches = await Animal.find({
        ownerId: req.user.id,
        $or: [{ animalCode: rx }, { name: rx }, { breed: rx }]
      })
        .limit(5)
        .lean();

      const spokenResponse =
        matches.length === 0
          ? `No animal matched ${q}.`
          : matches.map((a) => `${a.name || a.animalCode}, ${a.species}, ${a.breed}, ${a.gender}`).join('. ');

      return res.json({ success: true, ...parsed, animals: matches, spokenResponse });
    }

    return res.json({
      success: true,
      ...parsed,
      spokenResponse: 'Try saying: "This sheep was born in March. Its mother ID is 102" or "Find a veterinarian near my village."'
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { handleVoiceCommand };
