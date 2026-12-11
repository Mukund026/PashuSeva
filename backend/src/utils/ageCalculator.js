function calculateAnimalAge(animal, referenceDate = new Date()) {
  if (!animal) return null;

  let birthDate = null;
  let isApproximate = false;

  if (animal.dateOfBirth) {
    const parsed = new Date(animal.dateOfBirth);
    if (!Number.isNaN(parsed.getTime())) {
      birthDate = parsed;
    }
  } else if (animal.estimatedBirthYear) {
    const month = animal.estimatedBirthMonth ? Number(animal.estimatedBirthMonth) - 1 : 0;
    birthDate = new Date(Number(animal.estimatedBirthYear), month, 15);
    isApproximate = true;
  }

  if (!birthDate || birthDate > referenceDate) {
    return {
      years: null,
      months: null,
      totalMonths: null,
      isApproximate,
      isYoung: false,
      label: isApproximate ? 'Approximate unknown' : 'Unknown'
    };
  }

  let years = referenceDate.getFullYear() - birthDate.getFullYear();
  let months = referenceDate.getMonth() - birthDate.getMonth();
  const days = referenceDate.getDate() - birthDate.getDate();

  if (days < 0) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalMonths = Math.max(0, years * 12 + months);
  const parts = [];
  if (years > 0) parts.push(`${years}y`);
  if (months > 0 || years === 0) parts.push(`${months}m`);

  return {
    years,
    months,
    totalMonths,
    isApproximate,
    isYoung: totalMonths <= 6,
    label: `${isApproximate ? '~' : ''}${parts.join(' ')}`
  };
}

module.exports = { calculateAnimalAge };
