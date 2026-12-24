export enum LifeStage {
  BABY = 'Baby',
  JUVENILE = 'Juvenile',
  TEEN = 'Teen',
  ADULT = 'Adult',
}

interface FeedingStage<Stage extends LifeStage, Limit extends number | null> {
  stage: Stage;
  underMonths: Limit;
  everyDays: number;
}

export interface FoodSize<Limit extends number | null = number | null> {
  underGrams: Limit;
  prey: string;
  preyGrams: [min: number, max: number];
}

interface FeedingGuide {
  schedule: [
    FeedingStage<LifeStage.BABY, number>,
    FeedingStage<LifeStage.JUVENILE, number>,
    FeedingStage<LifeStage.TEEN, number>,
    FeedingStage<LifeStage.ADULT, null>,
  ];
  food: [...FoodSize<number>[], FoodSize<null>];
}

interface HerpstatPreset {
  baskDay: number;
  baskNight: number;
  rhpDay: number;
  rhpNight: number;
  highAlarm: number;
  lowAlarm: number;
}

export interface SpeciesPreset {
  name: string;
  latin: string;
  morphs: string[];
  minTempF: number;
  maxTempF: number;
  minHumidity: number;
  maxHumidity: number;
  herpstat: HerpstatPreset;
  feeding: FeedingGuide;
}

export const SPECIES: SpeciesPreset[] = [
  {
    name: 'Ball Python',
    latin: 'Python regius',
    morphs: ['Normal', 'Mojave'],
    minTempF: 75,
    maxTempF: 90,
    minHumidity: 50,
    maxHumidity: 95,
    herpstat: {baskDay: 92, baskNight: 82, rhpDay: 88, rhpNight: 78, highAlarm: 93, lowAlarm: 72},
    feeding: {
      schedule: [
        {stage: LifeStage.BABY, underMonths: 12, everyDays: 7},
        {stage: LifeStage.JUVENILE, underMonths: 24, everyDays: 10},
        {stage: LifeStage.TEEN, underMonths: 36, everyDays: 14},
        {stage: LifeStage.ADULT, underMonths: null, everyDays: 30},
      ],
      food: [
        {underGrams: 100, prey: 'Hopper mouse', preyGrams: [7, 12]},
        {underGrams: 200, prey: 'Rat fuzzy', preyGrams: [10, 19]},
        {underGrams: 300, prey: 'Rat pup', preyGrams: [20, 29]},
        {underGrams: 450, prey: 'Weaned rat', preyGrams: [30, 45]},
        {underGrams: 750, prey: 'Small rat', preyGrams: [45, 70]},
        {underGrams: 1500, prey: 'Small/medium rat', preyGrams: [70, 90]},
        {underGrams: null, prey: 'Medium rat', preyGrams: [90, 130]},
      ],
    },
  },
  {
    name: 'California King',
    latin: 'Lampropeltis californiae',
    morphs: [],
    minTempF: 70,
    maxTempF: 86,
    minHumidity: 30,
    maxHumidity: 60,
    herpstat: {baskDay: 90, baskNight: 78, rhpDay: 84, rhpNight: 74, highAlarm: 89, lowAlarm: 68},
    feeding: {
      schedule: [
        {stage: LifeStage.BABY, underMonths: 6, everyDays: 7},
        {stage: LifeStage.JUVENILE, underMonths: 12, everyDays: 7},
        {stage: LifeStage.TEEN, underMonths: 24, everyDays: 10},
        {stage: LifeStage.ADULT, underMonths: null, everyDays: 14},
      ],
      food: [
        {underGrams: 25, prey: 'Pinky mouse', preyGrams: [1, 3]},
        {underGrams: 60, prey: 'Fuzzy mouse', preyGrams: [3, 7]},
        {underGrams: 100, prey: 'Hopper mouse', preyGrams: [7, 12]},
        {underGrams: 180, prey: 'Small mouse', preyGrams: [12, 17]},
        {underGrams: 350, prey: 'Adult mouse', preyGrams: [18, 30]},
        {underGrams: null, prey: 'Jumbo mouse', preyGrams: [30, 50]},
      ],
    },
  },
  {
    name: 'Mexican Black King',
    latin: 'Lampropeltis getula nigrita',
    morphs: [],
    minTempF: 70,
    maxTempF: 86,
    minHumidity: 40,
    maxHumidity: 65,
    herpstat: {baskDay: 90, baskNight: 78, rhpDay: 84, rhpNight: 74, highAlarm: 89, lowAlarm: 68},
    feeding: {
      schedule: [
        {stage: LifeStage.BABY, underMonths: 6, everyDays: 7},
        {stage: LifeStage.JUVENILE, underMonths: 12, everyDays: 7},
        {stage: LifeStage.TEEN, underMonths: 24, everyDays: 10},
        {stage: LifeStage.ADULT, underMonths: null, everyDays: 14},
      ],
      food: [
        {underGrams: 25, prey: 'Pinky mouse', preyGrams: [1, 3]},
        {underGrams: 60, prey: 'Fuzzy mouse', preyGrams: [3, 7]},
        {underGrams: 100, prey: 'Hopper mouse', preyGrams: [7, 12]},
        {underGrams: 180, prey: 'Small mouse', preyGrams: [12, 17]},
        {underGrams: 350, prey: 'Adult mouse', preyGrams: [18, 30]},
        {underGrams: null, prey: 'Jumbo mouse', preyGrams: [30, 50]},
      ],
    },
  },
  {
    name: 'Pueblan Milk',
    latin: 'Lampropeltis triangulum campbelli',
    morphs: [],
    minTempF: 68,
    maxTempF: 85,
    minHumidity: 40,
    maxHumidity: 65,
    herpstat: {baskDay: 89, baskNight: 76, rhpDay: 83, rhpNight: 72, highAlarm: 88, lowAlarm: 66},
    feeding: {
      schedule: [
        {stage: LifeStage.BABY, underMonths: 6, everyDays: 7},
        {stage: LifeStage.JUVENILE, underMonths: 12, everyDays: 7},
        {stage: LifeStage.TEEN, underMonths: 24, everyDays: 10},
        {stage: LifeStage.ADULT, underMonths: null, everyDays: 14},
      ],
      food: [
        {underGrams: 25, prey: 'Pinky mouse', preyGrams: [1, 3]},
        {underGrams: 60, prey: 'Fuzzy mouse', preyGrams: [3, 7]},
        {underGrams: 100, prey: 'Hopper mouse', preyGrams: [7, 12]},
        {underGrams: 180, prey: 'Small mouse', preyGrams: [12, 17]},
        {underGrams: 350, prey: 'Adult mouse', preyGrams: [18, 30]},
        {underGrams: null, prey: 'Jumbo mouse', preyGrams: [30, 50]},
      ],
    },
  },
  {
    name: 'Hognose',
    latin: 'Heterodon nasicus',
    morphs: ['Brown'],
    minTempF: 70,
    maxTempF: 88,
    minHumidity: 30,
    maxHumidity: 60,
    herpstat: {baskDay: 94, baskNight: 80, rhpDay: 86, rhpNight: 74, highAlarm: 91, lowAlarm: 68},
    feeding: {
      schedule: [
        {stage: LifeStage.BABY, underMonths: 6, everyDays: 5},
        {stage: LifeStage.JUVENILE, underMonths: 12, everyDays: 7},
        {stage: LifeStage.TEEN, underMonths: 24, everyDays: 7},
        {stage: LifeStage.ADULT, underMonths: null, everyDays: 10},
      ],
      food: [
        {underGrams: 16, prey: 'Pinky mouse', preyGrams: [1, 3]},
        {underGrams: 31, prey: 'Small fuzzy mouse', preyGrams: [3, 5]},
        {underGrams: 60, prey: 'Fuzzy mouse', preyGrams: [5, 7]},
        {underGrams: 91, prey: 'Hopper mouse', preyGrams: [7, 12]},
        {underGrams: 171, prey: 'Small mouse', preyGrams: [12, 17]},
        {underGrams: null, prey: 'Adult mouse', preyGrams: [18, 30]},
      ],
    },
  },
];
