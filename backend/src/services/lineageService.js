
const Animal = require('../models/Animal');

function createValidationError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

/**
 * Convert an animal's birth information into a date interval.
 * Exact DOB = one-day interval.
 * Estimated month = one-month interval.
 * Estimated year = one-year interval.
 */
function getBirthInterval(animal) {
  if (!animal) return null;

  if (animal.dateOfBirth) {
    const date = new Date(animal.dateOfBirth);

    if (Number.isNaN(date.getTime())) {
      throw createValidationError('Invalid date of birth in animal record');
    }

    const start = Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate()
    );

    return { earliest: start, latest: start };
  }

  const year = Number(animal.estimatedBirthYear);
  const month = animal.estimatedBirthMonth
    ? Number(animal.estimatedBirthMonth)
    : null;

  if (!year || !Number.isInteger(year) || year < 1990) {
    return null;
  }

  if (month !== null) {
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw createValidationError('Invalid estimated birth month');
    }

    return {
      earliest: Date.UTC(year, month - 1, 1),
      latest: Date.UTC(year, month, 0)
    };
  }

  return {
    earliest: Date.UTC(year, 0, 1),
    latest: Date.UTC(year, 11, 31)
  };
}

/**
 * Ensure a selected parent was born strictly before its offspring.
 * For estimated dates, the parent's latest possible birth date
 * must be earlier than the offspring's earliest possible birth date.
 */
function subtractMonthsUtc(timestamp, months) {
  const date = new Date(timestamp);

  const targetMonthIndex = date.getUTCMonth() - months;
  const targetYear =
    date.getUTCFullYear() + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;

  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0)
  ).getUTCDate();

  return Date.UTC(
    targetYear,
    targetMonth,
    Math.min(date.getUTCDate(), lastDayOfTargetMonth)
  );
}

function validateParentAge(parent, child, relationship) {
  const parentBirth = getBirthInterval(parent);
  const childBirth = getBirthInterval(child);

  if (!parentBirth || !childBirth) {
    throw createValidationError(
      `Cannot verify ${relationship} age. Please provide the date of birth or estimated birth year for both animals.`
    );
  }

  // Parent must be at least 12 months old at the child's earliest
  // possible birth date.
  const minimumParentBirthDate = subtractMonthsUtc(
    childBirth.earliest,
    12
  );

  if (parentBirth.latest > minimumParentBirthDate) {
    throw createValidationError(
      `Invalid ${relationship}: the selected ${relationship} must be at least 12 months older than the offspring.`
    );
  }
}

/**
 * Resolve a parent reference (Mongo _id, animalCode, or qrToken)
 * within the owner's herd.
 */
async function resolveParentAnimal(parentRef, ownerId) {
  if (!parentRef) return null;

  const raw = String(parentRef).trim();
  const isObjectId = /^[0-9a-fA-F]{24}$/.test(raw);

  const query = isObjectId
    ? { _id: raw, ownerId }
    : {
        $or: [
          { animalCode: raw.toUpperCase() },
          { qrToken: raw }
        ],
        ownerId
      };

  return Animal.findOne(query);
}

/**
 * Detect circular family relationships.
 */
async function createsCycle(childId, candidateParentId) {
  if (!childId || !candidateParentId) return false;

  const targetId = String(childId);
  const visited = new Set();
  const queue = [String(candidateParentId)];

  while (queue.length > 0) {
    const currentId = queue.shift();

    if (currentId === targetId) return true;
    if (visited.has(currentId)) continue;

    visited.add(currentId);

    const node = await Animal.findById(currentId)
      .select('motherId fatherId')
      .lean();

    if (!node) continue;

    if (node.motherId) queue.push(String(node.motherId));
    if (node.fatherId) queue.push(String(node.fatherId));
  }

  return false;
}

async function validateAndResolveParents({
  childId = null,
  childSpecies,
  childBirthDate,
  childEstimatedBirthMonth,
  childEstimatedBirthYear,
  ownerId,
  motherRef,
  fatherRef,
  motherUnknown = false,
  fatherUnknown = false,
  allowCrossbreed = false
}) {
  let resolvedMother = null;
  let resolvedFather = null;

  // Child's birth information, including updates.
  const child = {
    dateOfBirth: childBirthDate,
    estimatedBirthMonth: childEstimatedBirthMonth,
    estimatedBirthYear: childEstimatedBirthYear
  };

  if (!motherUnknown && motherRef) {
    resolvedMother = await resolveParentAnimal(motherRef, ownerId);

    if (!resolvedMother) {
      throw createValidationError(
        'Mother animal record not found in your authorized herd'
      );
    }

    if (childId && String(resolvedMother._id) === String(childId)) {
      throw createValidationError('An animal cannot be its own mother');
    }

    if (resolvedMother.gender !== 'female') {
      throw createValidationError('Selected mother must be female');
    }

    if (!allowCrossbreed && resolvedMother.species !== childSpecies) {
      throw createValidationError(
        `Mother species (${resolvedMother.species}) does not match animal species (${childSpecies})`
      );
    }

    validateParentAge(resolvedMother, child, 'mother');

    if (childId && await createsCycle(childId, resolvedMother._id)) {
      throw createValidationError(
        'Circular family relationship detected for mother'
      );
    }
  }

  if (!fatherUnknown && fatherRef) {
    resolvedFather = await resolveParentAnimal(fatherRef, ownerId);

    if (!resolvedFather) {
      throw createValidationError(
        'Father animal record not found in your authorized herd'
      );
    }

    if (childId && String(resolvedFather._id) === String(childId)) {
      throw createValidationError('An animal cannot be its own father');
    }

    if (resolvedFather.gender !== 'male') {
      throw createValidationError('Selected father must be male');
    }

    if (!allowCrossbreed && resolvedFather.species !== childSpecies) {
      throw createValidationError(
        `Father species (${resolvedFather.species}) does not match animal species (${childSpecies})`
      );
    }

    validateParentAge(resolvedFather, child, 'father');

    if (childId && await createsCycle(childId, resolvedFather._id)) {
      throw createValidationError(
        'Circular family relationship detected for father'
      );
    }
  }

  if (
    resolvedMother &&
    resolvedFather &&
    String(resolvedMother._id) === String(resolvedFather._id)
  ) {
    throw createValidationError(
      'Mother and father cannot be the same animal'
    );
  }

  return {
    motherId: resolvedMother ? resolvedMother._id : null,
    fatherId: resolvedFather ? resolvedFather._id : null,
    resolvedMother,
    resolvedFather
  };
}

module.exports = {
  resolveParentAnimal,
  createsCycle,
  validateAndResolveParents
};
