function buildSpokenSummaries(counts) {
  const total = counts.totalAnimals || 0;
  const healthy = counts.healthyAnimals || 0;
  const sick = counts.sickAnimals || 0;
  const urgent = counts.urgentAttentionAnimals || 0;
  const treatment = counts.underTreatmentAnimals || 0;
  const overdueVacc = counts.overdueVaccinationAnimals || 0;
  const followUps = counts.followUpsPending || 0;

  return {
    en: `Your herd has ${total} animals. ${healthy} are healthy, ${sick} have reported health problems, and ${urgent} require immediate veterinary attention.${
      treatment > 0 ? ` ${treatment} are currently under treatment.` : ''
    }${overdueVacc > 0 ? ` ${overdueVacc} have overdue vaccinations.` : ''}${
      followUps > 0 ? ` ${followUps} have upcoming veterinary follow-ups.` : ''
    }`,
    hi: `आपके झुंड में कुल ${total} पशु हैं। इनमें से ${healthy} स्वस्थ हैं, ${sick} पशुओं को स्वास्थ्य संबंधी समस्या है, और ${urgent} पशुओं को तुरंत पशु चिकित्सक की सहायता चाहिए।${
      treatment > 0 ? ` ${treatment} पशुओं का इलाज चल रहा है।` : ''
    }${overdueVacc > 0 ? ` ${overdueVacc} पशुओं का टीकाकरण शेष है।` : ''}${
      followUps > 0 ? ` ${followUps} पशुओं की आगामी जांच निर्धारित है।` : ''
    }`,
    mr: `तुमच्या कळपात एकूण ${total} जनावरे आहेत। त्यापैकी ${healthy} निरोगी आहेत, ${sick} जनावरांना आरोग्याच्या समस्या आहेत, आणि ${urgent} जनावरांना तातडीने पशुवैद्यकीय मदतीची गरज आहे।${
      treatment > 0 ? ` ${treatment} जनावरांवर उपचार सुरू आहेत।` : ''
    }${overdueVacc > 0 ? ` ${overdueVacc} जनावरांचे लसीकरण थकीत आहे।` : ''}${
      followUps > 0 ? ` ${followUps} जनावरांची पुढील तपासणी नियोजित आहे।` : ''
    }`,
    kn: `ನಿಮ್ಮ ಹಿಂಡಿನಲ್ಲಿ ಒಟ್ಟು ${total} ಪ್ರಾಣಿಗಳಿವೆ. ಅದರಲ್ಲಿ ${healthy} ಆರೋಗ್ಯವಾಗಿವೆ, ${sick} ಪ್ರಾಣಿಗಳಿಗೆ ಆರೋಗ್ಯ ಸಮಸ್ಯೆಗಳಿವೆ, ಮತ್ತು ${urgent} ಪ್ರಾಣಿಗಳಿಗೆ ತಕ್ಷಣ ಪಶುವೈದ್ಯರ ಗಮನ ಅಗತ್ಯವಿದೆ.${
      treatment > 0 ? ` ${treatment} ಪ್ರಾಣಿಗಳು ಚಿಕಿತ್ಸೆಯಲ್ಲಿವೆ.` : ''
    }${overdueVacc > 0 ? ` ${overdueVacc} ಪ್ರಾಣಿಗಳ ಲಸಿಕೆ ಬಾಕಿ ಇದೆ.` : ''}${
      followUps > 0 ? ` ${followUps} ಪ್ರಾಣಿಗಳಿಗೆ ಮರುಪರಿಶೀಲನೆ ನಿಗದಿಯಾಗಿದೆ.` : ''
    }`
  };
}

module.exports = { buildSpokenSummaries };
