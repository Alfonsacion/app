// Built-in exercise list. `kind` decides which two numbers are logged for each set.
export const KINDS = {
  weight: { label: 'Weight and reps', w: 'kg', r: 'Reps' },
  body: { label: 'Bodyweight reps', w: '+kg', r: 'Reps' },
  time: { label: 'Timed hold', w: '+kg', r: 'Sec' },
  cardio: { label: 'Cardio', w: 'km', r: 'Min' },
};

// The icon a routine can carry. It shows on the overview when the workout is done.
export const DAY_TYPES = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', legs: 'Legs', core: 'Core', full: 'Full body' };

export const GROUPS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Cardio', 'Other'];

const LIST = {
  Chest: ['Bench press', 'Incline bench press', 'Decline bench press', 'Dumbbell bench press', 'Incline dumbbell press',
    'Chest press machine', 'Cable fly', 'Dumbbell fly', 'Pec deck', 'Fly', 'Smith bench press', 'Smith incline press', 'Push-up*', 'Dip*'],
  Back: ['Deadlift', 'Barbell row', 'Dumbbell row', 'T-bar row', 'Seated cable row', 'Lat pulldown', 'Pull-up*', 'Chin-up*',
    'Straight-arm pulldown', 'Machine pulldown', 'Wide-grip row', 'Close-grip row', 'Upper-back row', 'Back extension*', 'Shrug'],
  Shoulders: ['Overhead press', 'Dumbbell shoulder press', 'Arnold press', 'Machine shoulder press', 'Lateral raise',
    'Cable lateral raise', 'Front raise', 'Rear delt fly', 'Face pull', 'Upright row', 'Smith shoulder press', 'Cable shoulder raise', 'Single-arm reverse fly'],
  Arms: ['Barbell curl', 'Dumbbell curl', 'Hammer curl', 'Preacher curl', 'Cable curl', 'Triceps pushdown',
    'Overhead triceps extension', 'Skull crusher', 'Close-grip bench press', 'Wrist curl', 'Seated curl', 'High-pulley triceps extension'],
  Legs: ['Back squat', 'Front squat', 'Goblet squat', 'Hack squat', 'Leg press', 'Romanian deadlift', 'Sumo deadlift',
    'Bulgarian split squat', 'Lunge', 'Step-up', 'Leg extension', 'Leg curl', 'Hip thrust', 'Hip abduction',
    'Hip adduction', 'Standing calf raise', 'Seated calf raise', 'Leg press calf raise'],
  Core: ['Plank~', 'Side plank~', 'Hanging leg raise*', 'Crunch*', 'Cable crunch', 'Russian twist*', 'Ab wheel*', 'Sit-up*', 'Abs*', 'Reverse abs*', 'Roman chair obliques*', 'Total abs machine'],
  Cardio: ['Treadmill run@', 'Outdoor run@', 'Walk@', 'Stationary bike@', 'Rowing machine@', 'Elliptical@', 'Stair climber@', 'Swim@'],
};
const MARK = { '*': 'body', '~': 'time', '@': 'cardio' };

export const slug = (name) => 'b:' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const BUILT_IN = Object.entries(LIST).flatMap(([group, names]) => names.map((raw) => {
  const kind = MARK[raw.at(-1)] || 'weight';
  const name = kind === 'weight' ? raw : raw.slice(0, -1);
  return { id: slug(name), name, group, kind };
}));

// Example routines: [exercise, sets, reps, kg, note]. All values are samples to start from and edit.
const SIDE = 'Weight per side';
export const TEMPLATES = [
  { name: 'Chest A', icon: 'chest', kcal: 400, items: [['Bench press', 2, 5, 110], ['Incline bench press', 3, 8, 80], ['Smith bench press', 2, 10, 35, SIDE], ['Chest press machine', 3, 10, 75],
    ['Fly', 2, 12, 45], ['High-pulley triceps extension', 3, 12, 20, 'Position 12'], ['Triceps pushdown', 2, 10, 32.5]] },
  { name: 'Chest B', icon: 'chest', kcal: 600, items: [['Bench press', 2, 6, 105], ['Smith incline press', 3, 9, 30, SIDE], ['Fly', 2, 10, 40],
    ['Triceps pushdown', 3, 12, 30], ['High-pulley triceps extension', 2, 10, 17.5, 'Position 14']] },
  { name: 'Back A', icon: 'back', items: [['Lat pulldown', 3, 12, 70], ['Machine pulldown', 2, 10, 100], ['Wide-grip row', 2, 12, 55], ['Close-grip row', 3, 12, 60],
    ['Cable curl', 3, 10, 12.5], ['Seated curl', 2, 10, 10, SIDE], ['Total abs machine', 2, 14, 85], ['Reverse abs', 2, 18], ['Abs', 2, 16],
    ['Roman chair obliques', 3, 12, 14, 'Position 4']] },
  { name: 'Back B', icon: 'back', items: [['Wide-grip row', 3, 10, 60], ['Lat pulldown', 2, 10, 75], ['T-bar row', 3, 10, 40, SIDE], ['Close-grip row', 2, 10, 65],
    ['Hammer curl', 2, 12, 14, SIDE], ['Cable curl', 3, 12, 15], ['Abs', 2, 20], ['Total abs machine', 3, 15, 80],
    ['Roman chair obliques', 2, 14, 10, 'Position 5']] },
  { name: 'Legs A', icon: 'legs', kcal: 200, items: [['Hack squat', 3, 12, 60, SIDE], ['Leg extension', 3, 12, 60, 'Position 5'], ['Leg curl', 3, 10, 60],
    ['Hip abduction', 3, 10, 60], ['Hip adduction', 3, 10, 70, 'Position 3'], ['Leg press calf raise', 3, 14, 50, SIDE], ['Seated calf raise', 3, 8, 40]] },
  { name: 'Legs B', icon: 'legs', kcal: 300, items: [['Leg press', 3, 10, 90, SIDE], ['Leg extension', 3, 10, 55, 'Position 4'], ['Leg curl', 3, 12, 50, 'Position 3'],
    ['Hip adduction', 3, 12, 65], ['Hip abduction', 3, 12, 70], ['Seated calf raise', 3, 10, 45], ['Standing calf raise', 3, 12, 60]] },
  { name: 'Shoulders A', icon: 'shoulders', items: [['Machine shoulder press', 3, 10, 35, SIDE], ['Cable shoulder raise', 3, 12, 7.5], ['Smith shoulder press', 2, 8, 30, SIDE],
    ['Single-arm reverse fly', 3, 10, 20], ['Upper-back row', 2, 10, 45], ['Total abs machine', 2, 12, 90], ['Reverse abs', 2, 20], ['Abs', 3, 15, 10],
    ['Roman chair obliques', 3, 14, 12, 'Position 4']] },
  { name: 'Shoulders B', icon: 'shoulders', items: [['Smith shoulder press', 3, 10, 25, SIDE], ['Cable shoulder raise', 3, 11, 10], ['Machine shoulder press', 2, 8, 40, SIDE],
    ['Upper-back row', 3, 12, 40], ['Single-arm reverse fly', 2, 8, 25], ['Total abs machine', 2, 16, 85], ['Reverse abs', 2, 16], ['Abs', 3, 18, 14],
    ['Roman chair obliques', 3, 16, 14, 'Position 5']] },
  { name: 'Push', icon: 'chest', items: [['Bench press', 4, 8], ['Overhead press', 3, 8], ['Incline dumbbell press', 3, 10], ['Lateral raise', 3, 15], ['Triceps pushdown', 3, 12]] },
  { name: 'Pull', icon: 'back', items: [['Deadlift', 3, 5], ['Lat pulldown', 3, 10], ['Seated cable row', 3, 10], ['Face pull', 3, 15], ['Barbell curl', 3, 12]] },
  { name: 'Legs', icon: 'legs', items: [['Back squat', 4, 8], ['Romanian deadlift', 3, 10], ['Leg press', 3, 12], ['Leg curl', 3, 12], ['Standing calf raise', 4, 15]] },
  { name: 'Upper body', icon: 'chest', items: [['Bench press', 3, 8], ['Barbell row', 3, 8], ['Dumbbell shoulder press', 3, 10], ['Lat pulldown', 3, 10], ['Dumbbell curl', 2, 12], ['Triceps pushdown', 2, 12]] },
  { name: 'Lower body', icon: 'legs', items: [['Back squat', 3, 8], ['Romanian deadlift', 3, 10], ['Bulgarian split squat', 3, 10], ['Leg curl', 3, 12], ['Plank', 3, 45]] },
  { name: 'Full body', icon: 'full', items: [['Back squat', 3, 8], ['Bench press', 3, 8], ['Barbell row', 3, 8], ['Overhead press', 2, 10], ['Plank', 3, 45]] },
];
