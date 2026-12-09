// A bunch of random functions
//
// https://stackoverflow.com/questions/25582882/javascript-math-random-normal-distribution-gaussian-bell-curve
export const randomBM = () => {
  let u = 0, v = 0;
  while (u === 0) u = Math.random(); //Converting [0,1) to (0,1)
  while (v === 0) v = Math.random();
  let num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  num = num / 10.0 + 0.5; // Translate to 0 -> 1
  // if (num > 1 || num < 0) return randn_bm() // resample between 0 and 1
  if (num > 0.75 || num < 0.25) return randomBM(); // resample
  return num;
}

export const randomInt = (n: number) => {
  return Math.floor(Math.random() * n);
}

export const betweenInt = (min: number, max: number) => {
  min = Math.ceil(min);
  max = Math.floor(max);
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export const between = (min: number, max: number) => {
  return Math.random() * (max - min) + min;
}



export interface WeightEntry {
  value: number;
  weight: number;
}
export const randomWeighted = (weightEntries?: WeightEntry[]) => {

  const table = weightEntries ? weightEntries : [
    { value: 0, weight: 50 },
    { value: 1, weight: 25 },
    { value: 2, weight: 12.5 },
    { value: 3, weight: 6.25 },
    { value: 4, weight: 3.12 },
    { value: 5, weight: 1.56 },
    { value: 6, weight: 0.78 },
    { value: 7, weight: 0.39 },
    { value: 8, weight: 0.19 },
    { value: 9, weight: 0.01 }
  ];

  // Generate a random number between 0 and 100
  const rand = Math.random() * 100;

  let cumulative = 0;
  for (const item of table) {
    cumulative += item.weight;
    if (rand < cumulative) {
      return item.value;
    }
  }
}


// Multivariate hypergeometric sampling
export const drawN = (categories: Record<string, number>, N: number) => {
  const entries = Object.entries(categories);
  const total = entries.reduce((sum, [, count]) => sum + count, 0);

  if (!Number.isInteger(N) || N < 0 || N > total) {
    throw new Error("Invalid removal count");
  }

  const removedBuildings = Object.fromEntries(
    entries.map(([type]) => [type, 0])
  ) as Record<string, number>;

  let remaining = total;
  let toRemove = N;

  for (let i = 0; i < entries.length; i++) {
    const [type, count] = entries[i];

    if (toRemove <= 0) {
      removedBuildings[type] = 0;
      continue;
    }

    if (i === entries.length - 1) {
      removedBuildings[type] = toRemove;
      break;
    }

    let removed = 0;
    for (let j = 0; j < count; j++) {
      if (toRemove - removed <= 0) break;
      if (Math.random() < (toRemove - removed) / (remaining - j)) {
        removed++;
      }
    }

    remaining -= count;
    removedBuildings[type] = removed;
    toRemove -= removed;
  }
  return removedBuildings;
}
