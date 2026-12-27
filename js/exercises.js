// Built-in exercise list. `kind` decides which two numbers are logged for each set.
export const KINDS = {
  weight: { label: 'Weight and reps', w: 'kg', r: 'Reps' },
  body: { label: 'Bodyweight reps', w: '+kg', r: 'Reps' },
  time: { label: 'Timed hold', w: '+kg', r: 'Sec' },
  cardio: { label: 'Cardio', w: 'km', r: 'Min' },
};

export const GROUPS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Cardio', 'Other'];

const LIST = {
  Chest: ['Bench press', 'Incline bench press', 'Decline bench press', 'Dumbbell bench press', 'Incline dumbbell press',
    'Chest press machine', 'Cable fly', 'Dumbbell fly', 'Pec deck', 'Push-up*', 'Dip*'],
  Back: ['Deadlift', 'Barbell row', 'Dumbbell row', 'T-bar row', 'Seated cable row', 'Lat pulldown', 'Pull-up*', 'Chin-up*',
    'Straight-arm pulldown', 'Back extension*', 'Shrug'],
  Shoulders: ['Overhead press', 'Dumbbell shoulder press', 'Arnold press', 'Machine shoulder press', 'Lateral raise',
    'Cable lateral raise', 'Front raise', 'Rear delt fly', 'Face pull', 'Upright row'],
  Arms: ['Barbell curl', 'Dumbbell curl', 'Hammer curl', 'Preacher curl', 'Cable curl', 'Triceps pushdown',
    'Overhead triceps extension', 'Skull crusher', 'Close-grip bench press', 'Wrist curl'],
  Legs: ['Back squat', 'Front squat', 'Goblet squat', 'Hack squat', 'Leg press', 'Romanian deadlift', 'Sumo deadlift',
    'Bulgarian split squat', 'Lunge', 'Step-up', 'Leg extension', 'Leg curl', 'Hip thrust', 'Hip abduction',
    'Hip adduction', 'Standing calf raise', 'Seated calf raise'],
  Core: ['Plank~', 'Side plank~', 'Hanging leg raise*', 'Crunch*', 'Cable crunch', 'Russian twist*', 'Ab wheel*', 'Sit-up*'],
  Cardio: ['Treadmill run@', 'Outdoor run@', 'Walk@', 'Stationary bike@', 'Rowing machine@', 'Elliptical@', 'Stair climber@', 'Swim@'],
};
const MARK = { '*': 'body', '~': 'time', '@': 'cardio' };

export const slug = (name) => 'b:' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const BUILT_IN = Object.entries(LIST).flatMap(([group, names]) => names.map((raw) => {
  const kind = MARK[raw.at(-1)] || 'weight';
  const name = kind === 'weight' ? raw : raw.slice(0, -1);
  return { id: slug(name), name, group, kind };
}));

// [exercise, sets, reps]. Weights start empty because they depend on the person.
export const TEMPLATES = [
  { name: 'Push', items: [['Bench press', 4, 8], ['Overhead press', 3, 8], ['Incline dumbbell press', 3, 10], ['Lateral raise', 3, 15], ['Triceps pushdown', 3, 12]] },
  { name: 'Pull', items: [['Deadlift', 3, 5], ['Lat pulldown', 3, 10], ['Seated cable row', 3, 10], ['Face pull', 3, 15], ['Barbell curl', 3, 12]] },
  { name: 'Legs', items: [['Back squat', 4, 8], ['Romanian deadlift', 3, 10], ['Leg press', 3, 12], ['Leg curl', 3, 12], ['Standing calf raise', 4, 15]] },
  { name: 'Upper body', items: [['Bench press', 3, 8], ['Barbell row', 3, 8], ['Dumbbell shoulder press', 3, 10], ['Lat pulldown', 3, 10], ['Dumbbell curl', 2, 12], ['Triceps pushdown', 2, 12]] },
  { name: 'Lower body', items: [['Back squat', 3, 8], ['Romanian deadlift', 3, 10], ['Bulgarian split squat', 3, 10], ['Leg curl', 3, 12], ['Plank', 3, 45]] },
  { name: 'Full body', items: [['Back squat', 3, 8], ['Bench press', 3, 8], ['Barbell row', 3, 8], ['Overhead press', 2, 10], ['Plank', 3, 45]] },
];
