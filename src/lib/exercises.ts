// Exercise library: what each move trains, what it needs, how to do it well, and when to leave it out.
// `needs` lists equipment, any one of which works ([] = bodyweight). `avoid` = limitations it can aggravate.

export type Pattern =
  | 'squat' | 'hinge' | 'lunge' | 'glute' | 'calf' | 'push-h' | 'push-v' | 'pull-h' | 'pull-v'
  | 'curl' | 'triceps' | 'raise' | 'core';
export type Equip = 'dumbbell' | 'barbell' | 'machine' | 'cable' | 'pullup' | 'band' | 'kettlebell';
export type Limitation = 'knee' | 'back' | 'shoulder' | 'wrist';
export type DemoKey =
  | 'squat' | 'hinge' | 'lunge' | 'bridge' | 'calf' | 'pushup' | 'press-lying' | 'press-overhead'
  | 'row' | 'pulldown' | 'curl' | 'pushdown' | 'raise' | 'plank' | 'deadbug';

export interface Exercise {
  id: string;
  name: string;
  pattern: Pattern;
  demo: DemoKey;
  primary: string[];
  secondary: string[];
  needs: Equip[];
  /** needs a flat bench (assumed in a gym; at home only when the user has one) */
  bench?: boolean;
  level: 1 | 2 | 3;
  avoid: Limitation[];
  /** held for time instead of reps */
  timed?: boolean;
  /** compound lifts get the heavier rep scheme */
  compound?: boolean;
  cues: string[];
  mistakes: string[];
}

type O = Partial<Pick<Exercise, 'bench' | 'timed' | 'compound'>>;
const x = (id: string, name: string, pattern: Pattern, demo: DemoKey, primary: string[], secondary: string[], needs: Equip[],
  level: 1 | 2 | 3, avoid: Limitation[], cues: string[], mistakes: string[], o: O = {}): Exercise =>
  ({ id, name, pattern, demo, primary, secondary, needs, level, avoid, cues, mistakes, ...o });

export const EXERCISES: Exercise[] = [
  // ---- squat
  x('back-squat', 'Barbell back squat', 'squat', 'squat', ['Quads', 'Glutes'], ['Core', 'Lower back'], ['barbell'], 2, ['back', 'knee'],
    ['Bar on upper back, feet shoulder-width, toes slightly out', 'Brace your stomach, sit down between your heels', 'Drive up through the whole foot, knees tracking over toes'],
    ['Knees caving inward', 'Heels lifting or rounding the lower back at the bottom'], { compound: true }),
  x('goblet-squat', 'Goblet squat', 'squat', 'squat', ['Quads', 'Glutes'], ['Core', 'Upper back'], ['dumbbell', 'kettlebell'], 1, ['knee'],
    ['Hold the weight at your chest, elbows pointing down', 'Sit between your heels with a tall chest', 'Stand up by pushing the floor away'],
    ['Leaning forward so the weight pulls you down', 'Cutting depth short of a comfortable range'], { compound: true }),
  x('leg-press', 'Leg press', 'squat', 'squat', ['Quads', 'Glutes'], ['Hamstrings'], ['machine'], 1, [],
    ['Feet mid-platform, shoulder-width', 'Lower until knees are near 90° or as deep as is pain-free', 'Press without locking the knees hard'],
    ['Lower back peeling off the pad at the bottom', 'Bouncing the weight out of the bottom'], { compound: true }),
  x('bodyweight-squat', 'Bodyweight squat', 'squat', 'squat', ['Quads', 'Glutes'], ['Core'], [], 1, [],
    ['Arms forward for balance', 'Sit back and down to a pain-free depth', 'Stand tall and squeeze glutes at the top'],
    ['Rushing the reps', 'Knees caving inward'], { compound: true }),

  // ---- hinge and glutes
  x('deadlift', 'Deadlift', 'hinge', 'hinge', ['Hamstrings', 'Glutes', 'Lower back'], ['Upper back', 'Grip'], ['barbell'], 3, ['back'],
    ['Bar over mid-foot, shins close', 'Flat back, brace, push the floor away', 'Finish standing tall, no leaning back'],
    ['Rounding the lower back', 'Jerking the bar off the floor'], { compound: true }),
  x('romanian-deadlift', 'Romanian deadlift', 'hinge', 'hinge', ['Hamstrings', 'Glutes'], ['Lower back', 'Grip'], ['barbell', 'dumbbell'], 2, ['back'],
    ['Soft knees, push hips back', 'Slide the weight down the thighs until hamstrings stretch', 'Squeeze glutes to stand'],
    ['Bending the knees into a squat', 'Rounding the back to reach lower'], { compound: true }),
  x('kb-swing', 'Kettlebell swing', 'hinge', 'hinge', ['Glutes', 'Hamstrings'], ['Core', 'Shoulders'], ['kettlebell'], 2, ['back'],
    ['Hike the bell back between your legs', 'Snap the hips forward; arms just guide', 'Bell floats to chest height'],
    ['Lifting with the arms', 'Squatting instead of hinging'], { compound: true }),
  x('single-leg-rdl', 'Single-leg Romanian deadlift', 'hinge', 'hinge', ['Hamstrings', 'Glutes'], ['Balance', 'Core'], [], 1, [],
    ['Stand on one leg, soft knee', 'Tip forward as the other leg goes back in one line', 'Return by squeezing the standing glute'],
    ['Twisting the hips open', 'Rounding the back'], { compound: true }),
  x('glute-bridge', 'Glute bridge', 'glute', 'bridge', ['Glutes'], ['Hamstrings'], [], 1, [],
    ['Lie on your back, feet flat near your hips', 'Push through heels to lift hips', 'Pause and squeeze at the top'],
    ['Arching the lower back instead of using glutes', 'Feet too far away'], {}),
  x('hip-thrust', 'Hip thrust', 'glute', 'bridge', ['Glutes'], ['Hamstrings'], ['barbell', 'dumbbell'], 2, [],
    ['Upper back on the bench edge, weight on hips', 'Drive hips up to a straight line', 'Chin tucked, ribs down'],
    ['Over-arching the lower back at the top', 'Pushing through toes'], { bench: true, compound: true }),

  // ---- lunge and calves
  x('split-squat', 'Split squat', 'lunge', 'lunge', ['Quads', 'Glutes'], ['Balance'], [], 1, ['knee'],
    ['Long stance, back heel up', 'Drop the back knee straight down', 'Push through the front foot to rise'],
    ['Front knee collapsing inward', 'Stance too short'], {}),
  x('reverse-lunge', 'Reverse lunge', 'lunge', 'lunge', ['Quads', 'Glutes'], ['Hamstrings', 'Balance'], [], 1, ['knee'],
    ['Step back and lower both knees to about 90°', 'Torso tall', 'Drive through the front heel to return'],
    ['Back knee slamming the floor', 'Leaning far forward'], {}),
  x('db-lunge', 'Dumbbell walking lunge', 'lunge', 'lunge', ['Quads', 'Glutes'], ['Grip', 'Core'], ['dumbbell'], 2, ['knee'],
    ['Dumbbells at your sides', 'Long controlled steps', 'Front shin roughly vertical'],
    ['Short choppy steps', 'Wobbling knees'], {}),
  x('calf-raise', 'Standing calf raise', 'calf', 'calf', ['Calves'], [], [], 1, [],
    ['Balls of feet on a step if you have one', 'Rise as high as you can, pause', 'Lower slowly below the step'],
    ['Bouncing', 'Half range of motion'], {}),

  // ---- horizontal push
  x('bench-press', 'Barbell bench press', 'push-h', 'press-lying', ['Chest'], ['Triceps', 'Front shoulders'], ['barbell'], 2, ['shoulder'],
    ['Shoulder blades squeezed back and down', 'Lower to mid-chest, elbows about 45°', 'Press up and slightly back'],
    ['Flared elbows at 90°', 'Bouncing the bar off the chest'], { bench: true, compound: true }),
  x('db-bench', 'Dumbbell bench press', 'push-h', 'press-lying', ['Chest'], ['Triceps', 'Front shoulders'], ['dumbbell'], 1, [],
    ['Dumbbells over the chest, palms forward', 'Lower until elbows are just below the bench', 'Press up and together'],
    ['Dropping too deep with a sore shoulder', 'Uneven arms'], { bench: true, compound: true }),
  x('machine-chest-press', 'Machine chest press', 'push-h', 'press-lying', ['Chest'], ['Triceps'], ['machine'], 1, [],
    ['Handles at mid-chest height', 'Press without locking elbows hard', 'Control the way back'],
    ['Shoulders shrugging up', 'Letting the stack slam'], { compound: true }),
  x('floor-press', 'Dumbbell floor press', 'push-h', 'press-lying', ['Chest'], ['Triceps'], ['dumbbell'], 1, [],
    ['Lie on the floor, knees bent', 'Lower until upper arms touch the floor', 'Press straight up'],
    ['Slamming elbows into the floor', 'Flaring elbows wide'], { compound: true }),
  x('push-up', 'Push-up', 'push-h', 'pushup', ['Chest'], ['Triceps', 'Core'], [], 1, ['wrist'],
    ['Hands just wider than shoulders, body in one line', 'Lower chest to a fist above the floor', 'Push the floor away'],
    ['Hips sagging', 'Half reps'], { compound: true }),
  x('band-chest-press', 'Band chest press', 'push-h', 'press-lying', ['Chest'], ['Triceps'], ['band'], 1, [],
    ['Band anchored behind you at chest height', 'Press forward and slightly together', 'Return slowly'],
    ['Letting the band snap back', 'Arching the back'], {}),

  // ---- vertical push
  x('overhead-press', 'Overhead press', 'push-v', 'press-overhead', ['Shoulders'], ['Triceps', 'Core'], ['barbell'], 2, ['shoulder', 'back'],
    ['Bar at collarbone, glutes and stomach tight', 'Press straight up, head moves back then through', 'Lock out overhead'],
    ['Leaning back to push', 'Pressing forward instead of up'], { compound: true }),
  x('db-shoulder-press', 'Dumbbell shoulder press', 'push-v', 'press-overhead', ['Shoulders'], ['Triceps'], ['dumbbell'], 1, ['shoulder'],
    ['Seated or standing, dumbbells at ear height', 'Press up until arms are straight', 'Lower to ear height'],
    ['Arching the lower back', 'Banging the dumbbells together'], { compound: true }),
  x('pike-push-up', 'Pike push-up', 'push-v', 'pushup', ['Shoulders'], ['Triceps'], [], 2, ['shoulder', 'wrist'],
    ['Hips high, body in an upside-down V', 'Lower the top of your head toward the floor', 'Push back up'],
    ['Turning it into a normal push-up', 'Elbows flaring wide'], {}),

  // ---- horizontal pull
  x('barbell-row', 'Barbell row', 'pull-h', 'row', ['Upper back', 'Lats'], ['Biceps', 'Lower back'], ['barbell'], 2, ['back'],
    ['Hinge to about 45°, flat back', 'Pull the bar to your lower ribs', 'Lower under control'],
    ['Standing up as you pull', 'Jerking the weight'], { compound: true }),
  x('db-row', 'One-arm dumbbell row', 'pull-h', 'row', ['Lats', 'Upper back'], ['Biceps'], ['dumbbell'], 1, [],
    ['One hand and knee on a bench or chair', 'Pull the dumbbell to your hip', 'Pause, then lower fully'],
    ['Twisting the torso', 'Shrugging to the ear'], { compound: true }),
  x('cable-row', 'Seated cable row', 'pull-h', 'row', ['Upper back', 'Lats'], ['Biceps'], ['cable', 'machine'], 1, [],
    ['Sit tall, slight knee bend', 'Pull the handle to your stomach, chest up', 'Let shoulders reach forward on the return'],
    ['Rocking the torso back and forth', 'Rounding the back'], { compound: true }),
  x('band-row', 'Band row', 'pull-h', 'row', ['Upper back'], ['Biceps'], ['band'], 1, [],
    ['Anchor the band at chest height', 'Pull elbows back past your ribs', 'Squeeze shoulder blades'],
    ['Shrugging', 'Rushing the return'], {}),

  // ---- vertical pull
  x('pull-up', 'Pull-up', 'pull-v', 'pulldown', ['Lats'], ['Biceps', 'Upper back'], ['pullup'], 3, ['shoulder'],
    ['Hang with straight arms, hands just wider than shoulders', 'Pull your chest toward the bar', 'Lower all the way'],
    ['Kicking and swinging', 'Half reps'], { compound: true }),
  x('lat-pulldown', 'Lat pulldown', 'pull-v', 'pulldown', ['Lats'], ['Biceps', 'Upper back'], ['cable', 'machine'], 1, [],
    ['Thighs under the pad, slight lean back', 'Pull the bar to your upper chest', 'Control it back up'],
    ['Pulling behind the neck', 'Leaning far back to move the weight'], { compound: true }),
  x('band-pulldown', 'Band pulldown', 'pull-v', 'pulldown', ['Lats'], ['Biceps'], ['band'], 1, [],
    ['Anchor the band high (door or bar)', 'Pull elbows down to your sides', 'Return slowly'],
    ['Using only the arms', 'Shrugging'], {}),

  // ---- arms and shoulders
  x('db-curl', 'Dumbbell curl', 'curl', 'curl', ['Biceps'], ['Forearms'], ['dumbbell'], 1, [],
    ['Elbows pinned at your sides', 'Curl up, turning palms to the ceiling', 'Lower slowly all the way'],
    ['Swinging the body', 'Elbows drifting forward'], {}),
  x('band-curl', 'Band curl', 'curl', 'curl', ['Biceps'], ['Forearms'], ['band'], 1, [],
    ['Stand on the band', 'Curl with elbows still', 'Slow on the way down'],
    ['Leaning back', 'Partial reps'], {}),
  x('cable-pushdown', 'Cable triceps pushdown', 'triceps', 'pushdown', ['Triceps'], [], ['cable'], 1, [],
    ['Elbows at your sides', 'Push down until arms are straight', 'Let forearms rise to about horizontal'],
    ['Elbows flaring out', 'Leaning over the stack'], {}),
  x('band-pushdown', 'Band triceps pushdown', 'triceps', 'pushdown', ['Triceps'], [], ['band'], 1, [],
    ['Anchor the band high', 'Elbows fixed at your sides', 'Straighten the arms fully'],
    ['Moving the shoulders', 'Short range'], {}),
  x('overhead-extension', 'Overhead dumbbell extension', 'triceps', 'pushdown', ['Triceps'], [], ['dumbbell'], 1, ['shoulder'],
    ['One dumbbell held overhead with both hands', 'Lower behind the head, elbows pointing up', 'Straighten the arms'],
    ['Elbows flaring wide', 'Arching the back'], {}),
  x('lateral-raise', 'Lateral raise', 'raise', 'raise', ['Side shoulders'], [], ['dumbbell', 'band', 'cable'], 1, [],
    ['Slight bend in the elbows', 'Raise arms out to shoulder height', 'Lower slowly'],
    ['Swinging the weight up', 'Shrugging'], {}),
  x('face-pull', 'Face pull', 'raise', 'row', ['Rear shoulders', 'Upper back'], [], ['cable', 'band'], 1, [],
    ['Rope or band at face height', 'Pull toward your forehead, elbows high', 'Rotate hands back at the end'],
    ['Using too much weight', 'Elbows dropping low'], {}),

  // ---- core
  x('plank', 'Plank', 'core', 'plank', ['Core'], ['Shoulders'], [], 1, [],
    ['Forearms under shoulders, body in one line', 'Squeeze glutes and brace', 'Breathe steadily'],
    ['Hips sagging or piking', 'Holding your breath'], { timed: true }),
  x('dead-bug', 'Dead bug', 'core', 'deadbug', ['Core'], [], [], 1, [],
    ['Lie on your back, arms up, knees at 90°', 'Lower the opposite arm and leg slowly', 'Keep your lower back pressed down'],
    ['Lower back arching off the floor', 'Moving too fast'], {}),
  x('side-plank', 'Side plank', 'core', 'plank', ['Obliques'], ['Shoulders', 'Glutes'], [], 1, ['shoulder'],
    ['Elbow under shoulder, feet stacked', 'Lift hips into a straight line', 'Hold and breathe'],
    ['Hips dropping', 'Rolling forward'], { timed: true }),
];

export const EXERCISE_BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));
