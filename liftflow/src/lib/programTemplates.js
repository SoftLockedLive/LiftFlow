import { getLoadProfile } from "./loadProfiles";

export const PROGRAM_TEMPLATES = [
  {
    id: "upper-lower-4",
    name: "Upper / Lower",
    summary: "Four days built around strength basics.",
    days: {
      Monday: day("Upper A", [
        lift("Bench Press", "chest", "3", "5-8", "Band pull-aparts, shoulder circles"),
        lift("Barbell Row", "back", "3", "6-10", "Lat stretch, light rows"),
        lift("Overhead Press", "shoulders", "3", "6-8", "Wall slides, empty bar presses"),
        lift("Triceps Pushdown", "arms", "2", "10-15", "Elbow circles"),
      ]),
      Tuesday: day("Lower A", [
        lift("Squat", "legs", "3", "5-8", "Hip flexor stretch, bodyweight squats"),
        lift("Romanian Deadlift", "legs", "3", "8-10", "Hamstring sweeps"),
        lift("Leg Curl", "legs", "2", "10-15", "Light hamstring curls"),
        lift("Calf Raise", "legs", "3", "10-15", "Ankle rocks"),
      ]),
      Thursday: day("Upper B", [
        lift("Incline Bench Press", "chest", "3", "6-10", "Band pull-aparts, light incline sets"),
        lift("Pull-Up", "back", "3", "6-10", "Dead hang, scap pull-ups"),
        lift("Dumbbell Shoulder Press", "shoulders", "3", "8-12", "Shoulder circles"),
        lift("Curl", "arms", "2", "10-15", "Wrist and elbow circles"),
      ]),
      Friday: day("Lower B", [
        lift("Deadlift", "legs", "3", "3-5", "Hip hinge drill, hamstring sweeps"),
        lift("Front Squat", "legs", "3", "6-8", "Ankle rocks, goblet squats"),
        lift("Lunge", "legs", "2", "8-12", "Hip opener"),
        lift("Plank", "core", "3", "30-60", "Cat-cow, bracing breaths"),
      ]),
    },
  },

  {
    id: "ppl-6",
    name: "Push / Pull / Legs",
    summary: "Six-day volume split with simple repeats.",
    days: {
      Monday: day("Push A", [
        lift("Bench Press", "chest", "3", "6-10", "Band pull-aparts, shoulder circles"),
        lift("Overhead Press", "shoulders", "3", "6-10", "Wall slides, empty bar presses"),
        lift("Incline Dumbbell Press", "chest", "3", "8-12", "Light incline sets"),
        lift("Lateral Raise", "shoulders", "3", "12-20", "Shoulder circles"),
      ]),
      Tuesday: day("Pull A", [
        lift("Barbell Row", "back", "3", "6-10", "Lat stretch, light rows"),
        lift("Lat Pulldown", "back", "3", "8-12", "Scap pull-downs"),
        lift("Face Pull", "shoulders", "3", "12-20", "Band pull-aparts"),
        lift("Curl", "arms", "3", "10-15", "Elbow circles"),
      ]),
      Wednesday: day("Legs A", [
        lift("Squat", "legs", "3", "5-8", "Hip flexor stretch"),
        lift("Romanian Deadlift", "legs", "3", "8-10", "Hamstring sweeps"),
        lift("Leg Press", "legs", "3", "10-15", "Bodyweight squats"),
        lift("Calf Raise", "legs", "3", "10-15", "Ankle rocks"),
      ]),
      Thursday: day("Push B", [
        lift("Incline Bench Press", "chest", "3", "6-10", "Band pull-aparts"),
        lift("Dumbbell Shoulder Press", "shoulders", "3", "8-12", "Shoulder circles"),
        lift("Chest Fly", "chest", "2", "12-15", "Light flys"),
        lift("Triceps Pushdown", "arms", "3", "10-15", "Elbow circles"),
      ]),
      Friday: day("Pull B", [
        lift("Deadlift", "back", "3", "3-5", "Hip hinge drill, hamstring sweeps"),
        lift("Seated Cable Row", "back", "3", "8-12", "Light rows"),
        lift("Rear Delt Fly", "shoulders", "3", "12-20", "Band pull-aparts"),
        lift("Hammer Curl", "arms", "3", "10-15", "Wrist circles"),
      ]),
      Saturday: day("Legs B", [
        lift("Front Squat", "legs", "3", "6-8", "Ankle rocks, goblet squats"),
        lift("Hip Thrust", "legs", "3", "8-12", "Glute bridges"),
        lift("Leg Curl", "legs", "3", "10-15", "Light hamstring curls"),
        lift("Hanging Knee Raise", "core", "3", "10-15", "Cat-cow"),
      ]),
    },
  },

  {
    id: "full-body-3",
    name: "3-Day Full Body",
    summary: "Simple beginner-friendly weekly structure.",
    days: {
      Monday: day("Full Body A", [
        lift("Squat", "legs", "3", "5-8", "Hip flexor stretch, bodyweight squats"),
        lift("Bench Press", "chest", "3", "6-10", "Band pull-aparts"),
        lift("Barbell Row", "back", "3", "8-12", "Lat stretch, light rows"),
      ]),
      Wednesday: day("Full Body B", [
        lift("Deadlift", "back", "3", "3-5", "Hip hinge drill, hamstring sweeps"),
        lift("Overhead Press", "shoulders", "3", "6-10", "Wall slides"),
        lift("Lat Pulldown", "back", "3", "8-12", "Scap pull-downs"),
      ]),
      Friday: day("Full Body C", [
        lift("Front Squat", "legs", "3", "6-8", "Ankle rocks, goblet squats"),
        lift("Incline Bench Press", "chest", "3", "8-12", "Band pull-aparts"),
        lift("Romanian Deadlift", "legs", "3", "8-10", "Hamstring sweeps"),
      ]),
    },
  },

  {
    id: "upper-lower-ppl",
    name: "UL / Rest / PPL",
    summary: "Upper, lower, rest, then push/pull/legs.",
    days: {
      Monday: day("Upper", [
        lift("Bench Press", "chest", "3", "5-8"),
        lift("Barbell Row", "back", "3", "6-10"),
        lift("Overhead Press", "shoulders", "3", "6-10"),
      ]),
      Tuesday: day("Lower", [
        lift("Squat", "legs", "3", "5-8"),
        lift("Romanian Deadlift", "legs", "3", "8-10"),
        lift("Calf Raise", "legs", "3", "10-15"),
      ]),
      Wednesday: recovery("Rest", "Full Rest Day", "All day", "Easy", "Sleep, eat, and recover."),
      Thursday: day("Push", [
        lift("Incline Bench Press", "chest", "3", "6-10"),
        lift("Dumbbell Shoulder Press", "shoulders", "3", "8-12"),
        lift("Triceps Pushdown", "arms", "3", "10-15"),
      ]),
      Friday: day("Pull", [
        lift("Deadlift", "back", "3", "3-5"),
        lift("Lat Pulldown", "back", "3", "8-12"),
        lift("Hammer Curl", "arms", "3", "10-15"),
      ]),
      Saturday: day("Legs", [
        lift("Front Squat", "legs", "3", "6-8"),
        lift("Leg Press", "legs", "3", "10-15"),
        lift("Leg Curl", "legs", "3", "10-15"),
      ]),
      Sunday: recovery("Rest", "Full Rest Day", "All day", "Easy", "Keep it low stress."),
    },
  },

  {
    id: "bro-split",
    name: "Bro Split",
    summary: "Classic body-part focused training week.",
    days: {
      Monday: day("Chest", [
        lift("Bench Press", "chest", "4", "6-10"),
        lift("Incline Dumbbell Press", "chest", "3", "8-12"),
        lift("Chest Fly", "chest", "3", "12-15"),
      ]),
      Tuesday: day("Back", [
        lift("Deadlift", "back", "3", "3-5"),
        lift("Barbell Row", "back", "4", "6-10"),
        lift("Lat Pulldown", "back", "3", "8-12"),
      ]),
      Wednesday: day("Shoulders", [
        lift("Overhead Press", "shoulders", "4", "5-8"),
        lift("Lateral Raise", "shoulders", "4", "12-20"),
        lift("Rear Delt Fly", "shoulders", "3", "12-20"),
      ]),
      Thursday: day("Arms", [
        lift("Curl", "arms", "4", "8-12"),
        lift("Triceps Pushdown", "arms", "4", "10-15"),
        lift("Hammer Curl", "arms", "3", "10-15"),
      ]),
      Friday: day("Legs", [
        lift("Squat", "legs", "4", "5-8"),
        lift("Romanian Deadlift", "legs", "3", "8-10"),
        lift("Leg Press", "legs", "3", "10-15"),
      ]),
    },
  },

  {
    id: "strength-focused",
    name: "Strength Focus",
    summary: "Bench, squat, and deadlift focused split.",
    days: {
      Monday: day("Bench Strength", [
        lift("Bench Press", "chest", "5", "3-5"),
        lift("Close-Grip Bench", "chest", "3", "5-8"),
        lift("Barbell Row", "back", "4", "6-8"),
      ]),
      Wednesday: day("Squat Strength", [
        lift("Squat", "legs", "5", "3-5"),
        lift("Front Squat", "legs", "3", "5-8"),
        lift("Leg Curl", "legs", "3", "8-12"),
      ]),
      Friday: day("Deadlift Strength", [
        lift("Deadlift", "back", "5", "2-5"),
        lift("Romanian Deadlift", "legs", "3", "6-10"),
        lift("Pull-Up", "back", "3", "6-10"),
      ]),
    },
  },

  {
    id: "powerbuilding",
    name: "Powerbuilding",
    summary: "Heavy compounds plus hypertrophy volume.",
    days: {
      Monday: day("Upper Power", [
        lift("Bench Press", "chest", "4", "3-5"),
        lift("Barbell Row", "back", "4", "5-8"),
        lift("Overhead Press", "shoulders", "3", "5-8"),
      ]),
      Tuesday: day("Lower Power", [
        lift("Squat", "legs", "4", "3-5"),
        lift("Deadlift", "back", "3", "3-5"),
        lift("Calf Raise", "legs", "3", "10-15"),
      ]),
      Thursday: day("Upper Build", [
        lift("Incline Bench Press", "chest", "3", "8-12"),
        lift("Lat Pulldown", "back", "3", "10-12"),
        lift("Lateral Raise", "shoulders", "4", "12-20"),
      ]),
      Friday: day("Lower Build", [
        lift("Front Squat", "legs", "3", "6-10"),
        lift("Romanian Deadlift", "legs", "3", "8-12"),
        lift("Leg Curl", "legs", "3", "10-15"),
      ]),
    },
  },

  {
    id: "peyto-split",
    name: "Peytonium ULPPL",
    summary: "Upper/lower, then push/pull/legs, plus an accessory day.",
    days: {
      Monday: day(
        "Upper",
        [
          lift("Bench Press", "chest", "4", "4-6", "Band pull-aparts, shoulder circles"),
          lift("Chest-Supported Row", "back", "3", "6-10", "Lat stretch, light rows"),
          lift("Lat Pulldown", "back", "3", "6-10", "Scap pull-downs"),
          lift("Incline Bench Press", "chest", "2", "8-12", "Light incline sets"),
          lift("Lateral Raise", "shoulders", "2-3", "10-15", "Shoulder circles"),
          lift("Bayesian Curl", "arms", "3", "8-12", "Biceps stretch, light curls"),
          lift("Triceps Extension", "arms", "3", "8-12", "Elbow circles"),
        ],
        [
          warmup("Easy row", "time", "3 min"),
          warmup("Band pull-aparts", "reps", { sets: "1", reps: "15-20" }),
          warmup("Band external rotations", "reps", { sets: "1", reps: "15" }),
          warmup("Bench ramp-up sets", "reps", { sets: "2-3", reps: "5-8" }),
        ],
      ),

      Tuesday: day(
        "Lower",
        [
          lift("Back Squat", "legs", "3", "4-6", "Hip flexor stretch, bodyweight squats"),
          lift("Hip Abduction", "legs", "2", "12", "Hip circles"),
          lift("Hip Adduction", "legs", "2", "12", "Groin stretch"),
          lift("Leg Curl", "legs", "3", "8-12", "Light hamstring curls"),
          lift("Leg Extension", "legs", "3", "8-12", "Light leg extensions"),
          lift("Calf Raise", "legs", "3", "8-15", "Ankle rocks"),
        ],
        [
          warmup("Easy bike or incline walk", "time", "3-5 min"),
          warmup("Leg swings", "reps", { sets: "1", reps: "10/side" }),
          warmup("Deep squat hold", "time", "30-45 sec"),
          warmup("Squat ramp-up sets", "reps", { sets: "2-3", reps: "5-8" }),
        ],
      ),

      Wednesday: day(
        "Push",
        [
          lift("Bench Press", "chest", "3", "6-8", "Band pull-aparts, shoulder circles"),
          lift("Seated Overhead Press", "shoulders", "2", "8-12", "Wall slides, light presses"),
          lift("Incline Bench Press", "chest", "2", "8-12", "Light incline sets"),
          lift("Pec Deck", "chest", "3", "10-15", "Light flys"),
          lift("Lateral Raise", "shoulders", "3", "10-15", "Shoulder circles"),
          lift("Overhead Triceps Extension", "arms", "3", "8-12", "Triceps stretch"),
          lift("Triceps Pressdown", "arms", "2", "10-15", "Elbow circles"),
        ],
        [
          warmup("Easy row", "time", "3 min"),
          warmup("Band pull-aparts", "reps", { sets: "1", reps: "15-20" }),
          warmup("Band external rotations", "reps", { sets: "1", reps: "15" }),
          warmup("Bench ramp-up sets", "reps", { sets: "2", reps: "5-8" }),
        ],
      ),

      Thursday: day(
        "Pull",
        [
          lift("Deadlift", "back", "3", "3-5", "Hip hinge drill, hamstring sweeps"),
          lift("Lat Pulldown", "back", "3", "6-10", "Scap pull-downs"),
          lift("Chest-Supported Row", "back", "3", "8-12", "Lat stretch, light rows"),
          lift("Face Pull", "shoulders", "3", "10-15", "Band pull-aparts"),
          lift("Bayesian Curl", "arms", "3", "8-12", "Biceps stretch, light curls"),
          lift("Preacher Hammer Curl", "arms", "3", "8-12", "Wrist circles"),
        ],
        [
          warmup("Easy row", "time", "3 min"),
          warmup("Hip hinge drill", "reps", { sets: "1", reps: "10" }),
          warmup("Band pull-aparts", "reps", { sets: "1", reps: "20" }),
          warmup("Deadlift ramp-up sets", "reps", { sets: "2-3", reps: "5-8" }),
        ],
      ),

      Friday: day(
        "Legs",
        [
          lift("Hack Squat", "legs", "3", "6-8", "Ankle rocks, bodyweight squats"),
          lift("Hip Thrust", "legs", "3", "8-12", "Glute bridges"),
          lift("Hip Abduction", "legs", "2", "12", "Hip circles"),
          lift("Hip Adduction", "legs", "2", "12", "Groin stretch"),
          lift("Leg Curl", "legs", "3", "8-12", "Light hamstring curls"),
          lift("Leg Extension", "legs", "2", "10-15", "Light leg extensions"),
          lift("Calf Raise", "legs", "3", "8-15", "Ankle rocks"),
        ],
        [
          warmup("Easy bike or incline walk", "time", "3-5 min"),
          warmup("Leg swings", "reps", { sets: "1", reps: "10/side" }),
          warmup("Deep squat hold", "time", "30-45 sec"),
          warmup("Hack squat ramp-up sets", "reps", { sets: "2", reps: "5-8" }),
        ],
      ),

      Saturday: day(
        "Extra Time",
        [
          lift("Cable Crunch", "core", "3", "10-15", "Cat-cow"),
          lift("Hanging Leg Raise", "core", "3", "8-15", "Dead hang"),
          lift("Neck Flexion", "neck", "2", "12-20", "Neck circles"),
          lift("Neck Extension", "neck", "2", "12-20", "Chin tucks"),
          lift("Wrist Curl", "arms", "2", "10-15", "Wrist circles"),
          lift("Reverse Wrist Curl", "arms", "2", "10-15", "Forearm stretch"),
        ],
        [
          warmup("Easy incline walk", "time", "3-5 min"),
          warmup("Ankle rocks", "reps", { sets: "1", reps: "10/side" }),
          warmup("Wrist circles", "reps", { sets: "1", reps: "10/side" }),
        ],
      ),

      Sunday: recovery(
        "Rest",
        "Full Rest Day",
        "All day",
        "Easy",
        "No training. Prioritize sleep, hydration, and food.",
      ),
    },
  },
];

export const DAY_TEMPLATES = [
  {
    id: "chest-triceps",
    name: "Chest + Triceps",
    config: day("Chest + Triceps", [
      lift("Bench Press", "chest", "3", "6-10"),
      lift("Incline Dumbbell Press", "chest", "3", "8-12"),
      lift("Triceps Pushdown", "arms", "3", "10-15"),
    ]),
  },
  {
    id: "back-biceps",
    name: "Back + Biceps",
    config: day("Back + Biceps", [
      lift("Barbell Row", "back", "3", "6-10"),
      lift("Lat Pulldown", "back", "3", "8-12"),
      lift("Curl", "arms", "3", "10-15"),
    ]),
  },
  {
    id: "shoulders-arms",
    name: "Shoulders + Arms",
    config: day("Shoulders + Arms", [
      lift("Overhead Press", "shoulders", "3", "6-10"),
      lift("Lateral Raise", "shoulders", "3", "12-20"),
      lift("Hammer Curl", "arms", "3", "10-15"),
    ]),
  },
  {
    id: "push",
    name: "Push",
    config: day("Push", [
      lift("Bench Press", "chest", "3", "6-10"),
      lift("Overhead Press", "shoulders", "3", "6-10"),
      lift("Triceps Pushdown", "arms", "3", "10-15"),
    ]),
  },
  {
    id: "pull",
    name: "Pull",
    config: day("Pull", [
      lift("Deadlift", "back", "3", "3-5"),
      lift("Barbell Row", "back", "3", "6-10"),
      lift("Curl", "arms", "3", "10-15"),
    ]),
  },
  {
    id: "legs",
    name: "Legs",
    config: day("Legs", [
      lift("Squat", "legs", "3", "5-8"),
      lift("Romanian Deadlift", "legs", "3", "8-10"),
      lift("Leg Press", "legs", "3", "10-15"),
    ]),
  },
  {
    id: "upper",
    name: "Upper Body",
    config: day("Upper Body", [
      lift("Bench Press", "chest", "3", "6-10"),
      lift("Barbell Row", "back", "3", "8-12"),
      lift("Overhead Press", "shoulders", "3", "6-10"),
    ]),
  },
  {
    id: "lower",
    name: "Lower Body",
    config: day("Lower Body", [
      lift("Squat", "legs", "3", "5-8"),
      lift("Romanian Deadlift", "legs", "3", "8-10"),
      lift("Calf Raise", "legs", "3", "10-15"),
    ]),
  },
  {
    id: "full-body",
    name: "Full Body",
    config: day("Full Body", [
      lift("Squat", "legs", "3", "5-8"),
      lift("Bench Press", "chest", "3", "6-10"),
      lift("Barbell Row", "back", "3", "8-12"),
    ]),
  },
  {
    id: "bench-strength",
    name: "Strength Bench Day",
    config: day("Bench Strength", [
      lift("Bench Press", "chest", "5", "3-5"),
      lift("Close-Grip Bench", "chest", "3", "5-8"),
      lift("Barbell Row", "back", "4", "6-8"),
    ]),
  },
  {
    id: "squat-strength",
    name: "Strength Squat Day",
    config: day("Squat Strength", [
      lift("Squat", "legs", "5", "3-5"),
      lift("Front Squat", "legs", "3", "5-8"),
      lift("Leg Curl", "legs", "3", "8-12"),
    ]),
  },
  {
    id: "deadlift-strength",
    name: "Strength Deadlift Day",
    config: day("Deadlift Strength", [
      lift("Deadlift", "back", "5", "2-5"),
      lift("Romanian Deadlift", "legs", "3", "6-10"),
      lift("Pull-Up", "back", "3", "6-10"),
    ]),
  },
  {
    id: "arm-day",
    name: "Arm Day",
    config: day("Arm Day", [
      lift("Curl", "arms", "4", "8-12"),
      lift("Hammer Curl", "arms", "3", "10-15"),
      lift("Triceps Pushdown", "arms", "4", "10-15"),
    ]),
  },
];

export const RECOVERY_TEMPLATES = [
  {
    id: "full-rest",
    name: "Full Rest Day",
    config: recovery("Rest", "Full Rest Day", "All day", "Easy", "No training. Prioritize sleep, hydration, and food."),
  },
  {
    id: "active-recovery",
    name: "Active Recovery",
    config: recovery(
      "Active Recovery",
      "Light movement",
      "20-40 min",
      "Easy",
      "Move enough to feel better, not tired.",
    ),
  },
  {
    id: "zone-2",
    name: "Zone 2 Cardio",
    config: recovery(
      "Zone 2",
      "Bike, incline walk, or easy cardio",
      "30-45 min",
      "Conversational",
      "Keep breathing controlled.",
    ),
  },
  {
    id: "running",
    name: "Running",
    config: recovery("Run", "Easy run", "20-35 min", "Easy-moderate", "Stay relaxed and smooth."),
  },
  {
    id: "walking",
    name: "Walking",
    config: recovery("Walk", "Outdoor or treadmill walk", "30-60 min", "Easy", "Keep it low impact."),
  },
  {
    id: "mobility",
    name: "Mobility",
    config: recovery("Mobility", "Full-body mobility", "15-25 min", "Easy", "Work through tight areas slowly."),
  },
  {
    id: "full-stretch",
    name: "Full-Body Stretching",
    config: recovery("Stretch", "Full-body stretching", "15-25 min", "Easy", "Long exhales and relaxed positions."),
  },
  {
    id: "upper-mobility",
    name: "Upper-Body Mobility",
    config: recovery(
      "Upper Mobility",
      "Shoulders, pecs, lats, T-spine",
      "12-20 min",
      "Easy",
      "Keep shoulders pain-free.",
    ),
  },
  {
    id: "lower-mobility",
    name: "Lower-Body Mobility",
    config: recovery(
      "Lower Mobility",
      "Hips, hamstrings, calves, ankles",
      "12-20 min",
      "Easy",
      "Move gently through range.",
    ),
  },
];

export const DEFAULT_EXERCISES = [
  lift("Bench Press", "chest", "3", "5-8"),
  lift("Incline Bench Press", "chest", "3", "8-12"),
  lift("Barbell Row", "back", "3", "6-10"),
  lift("Lat Pulldown", "back", "3", "8-12"),
  lift("Squat", "legs", "3", "5-8"),
  lift("Deadlift", "back", "3", "3-5"),
  lift("Romanian Deadlift", "legs", "3", "8-10"),
  lift("Overhead Press", "shoulders", "3", "6-10"),
  lift("Lateral Raise", "shoulders", "3", "12-20"),
  lift("Curl", "arms", "3", "10-15"),
  lift("Triceps Pushdown", "arms", "3", "10-15"),
  lift("Plank", "core", "3", "30-60"),
];

// Template lifts carry warm-up cues as their note ("Band pull-aparts, shoulder circles"). Notes are
// saved the same way whoever wrote them, so a note is a template cue when it matches one exactly.
const TEMPLATE_CUES = new Set(
  [...PROGRAM_TEMPLATES.flatMap((template) => Object.values(template.days)), ...DAY_TEMPLATES.map((t) => t.config)]
    .flatMap((config) => config.lifts || [])
    .map((item) => item.note)
    .filter(Boolean),
);

export function isTemplateCue(note) {
  return TEMPLATE_CUES.has(String(note || "").trim());
}

// Peytonium ULPPL's lift notes used to be coaching cues ("Primary lift. Rest 2-3 minutes..."), shown
// under a "Warm-up:" label like every template note. They're warm-up cues now, like the other
// programs; plans built from the old version get the new cue in place of each old one (lib/plan).
const RETIRED_CUES = new Map([
  ["Primary lift. Rest 2-3 minutes between working sets.", "Band pull-aparts, shoulder circles"],
  ["Controlled reps. Drive elbows back.", "Lat stretch, light rows"],
  ["Drive elbows down. Control the eccentric.", "Scap pull-downs"],
  ["Controlled stretch and strong press.", "Light incline sets"],
  ["Superset with Bayesian Curl. Control the weight.", "Shoulder circles"],
  ["Superset with Lateral Raise. Full stretch at the bottom.", "Biceps stretch, light curls"],
  ["Superset with Lateral Raise/Bayesian Curl. Keep elbows controlled.", "Elbow circles"],
  ["Primary lift. Brace hard and use consistent depth.", "Hip flexor stretch, bodyweight squats"],
  ["Superset with Hip Adduction. Controlled range, no momentum.", "Hip circles"],
  ["Superset with Hip Abduction. Controlled squeeze.", "Groin stretch"],
  ["Superset with Leg Extension. Slow eccentric.", "Light hamstring curls"],
  ["Superset with Leg Curl. Hard contraction.", "Light leg extensions"],
  ["Full stretch and controlled squeeze.", "Ankle rocks"],
  ["Primary lift. Controlled reps with strong drive.", "Band pull-aparts, shoulder circles"],
  ["Superset with Incline Bench Press.", "Wall slides, light presses"],
  ["Superset with Seated Overhead Press.", "Light incline sets"],
  ["Controlled stretch and squeeze.", "Light flys"],
  ["Superset with Overhead Triceps Extension.", "Shoulder circles"],
  ["Superset with Lateral Raise.", "Triceps stretch"],
  ["Controlled lockout and eccentric.", "Elbow circles"],
  ["Primary lift. Take the slack out of the bar and brace hard.", "Hip hinge drill, hamstring sweeps"],
  ["Keep torso supported and pull elbows back.", "Lat stretch, light rows"],
  ["Superset with Bayesian Curl. Pull toward eye level.", "Band pull-aparts"],
  ["Superset with Face Pull. Full stretch at the bottom.", "Biceps stretch, light curls"],
  ["Controlled reps. Avoid swinging.", "Wrist circles"],
  ["Primary lift. Full range with controlled eccentric.", "Ankle rocks, bodyweight squats"],
  ["Full lockout and controlled lowering.", "Glute bridges"],
  ["Superset with Hip Adduction. Controlled range.", "Hip circles"],
  ["Controlled reps. Focus on curling your torso with your abs.", "Cat-cow"],
  ["Control the movement. Avoid swinging.", "Dead hang"],
  ["Controlled reps. Use light resistance and a comfortable range of motion.", "Neck circles"],
  ["Controlled reps. Use light resistance and avoid forcing the range of motion.", "Chin tucks"],
  ["Controlled reps. Don't rush the eccentric.", "Wrist circles"],
  ["Light weight and controlled movement.", "Forearm stretch"],
]);

// The plan with any retired template cue swapped for its replacement, or the same plan if none.
export function replaceRetiredCues(plan) {
  if (!plan || typeof plan !== "object" || Array.isArray(plan)) return plan;
  let changed = false;
  const next = {};
  Object.entries(plan).forEach(([key, lifts]) => {
    if (key.startsWith("__") || !Array.isArray(lifts)) {
      next[key] = lifts;
      return;
    }
    next[key] = lifts.map((lift) => {
      // An edited note never matches: only the template's exact text is replaced.
      const cue = RETIRED_CUES.get(String(lift?.note || lift?.stretches || "").trim());
      if (!cue) return lift;
      changed = true;
      return { ...lift, note: cue, stretches: cue };
    });
  });
  return changed ? next : plan;
}

export function buildPlanFromTemplate(templateId) {
  const template = PROGRAM_TEMPLATES.find((item) => item.id === templateId);
  if (!template) return {};

  const plan = { __meta: {} };

  Object.entries(template.days).forEach(([dayName, config]) => {
    plan.__meta[dayName] = {
      name: config.name,
      type: config.type || "training",
      recovery: config.recovery || null,
      warmup: (config.warmup || []).map((item) => ({
        ...item,
        id: crypto.randomUUID(),
      })),
      emphasis: config.emphasis || "",
    };

    plan[dayName] = (config.lifts || []).map((item) => ({
      ...item,
      id: crypto.randomUUID(),
    }));
  });

  return plan;
}

export function buildDayFromTemplate(templateId, recoveryTemplate = false) {
  const source = recoveryTemplate ? RECOVERY_TEMPLATES : DAY_TEMPLATES;
  const template = source.find((item) => item.id === templateId);
  if (!template) return null;

  return {
    meta: {
      name: template.config.name,
      type: template.config.type || "training",
      recovery: template.config.recovery || null,
      warmup: (template.config.warmup || []).map((item) => ({
        ...item,
        id: crypto.randomUUID(),
      })),
      emphasis: template.config.emphasis || "",
    },
    lifts: (template.config.lifts || []).map((item) => ({
      ...item,
      id: crypto.randomUUID(),
    })),
  };
}

function day(name, lifts, warmup = defaultWarmupFor(name), options = {}) {
  return {
    name,
    type: "training",
    warmup,
    ...options,
    lifts,
  };
}

function recovery(name, activity, duration, intensity, notes) {
  return {
    name,
    type: "recovery",
    recovery: {
      activity,
      duration,
      intensity,
      notes,
    },
    lifts: [],
  };
}

function warmup(name, mode, value, note = "") {
  if (mode === "time") return { name, mode, time: value, note };
  return { name, mode: "reps", sets: value?.sets || "", reps: value?.reps || "", note };
}

function defaultWarmupFor(dayName) {
  const name = String(dayName || "").toLowerCase();
  if (name.includes("lower") || name.includes("legs") || name.includes("squat")) {
    return [
      warmup("Easy bike or incline walk", "time", "3-5 min"),
      warmup("Leg swings", "reps", { sets: "1", reps: "10/side" }),
      warmup("Deep squat hold", "time", "30-45 sec"),
    ];
  }
  if (name.includes("pull") || name.includes("deadlift") || name.includes("back")) {
    return [
      warmup("Easy row", "time", "3 min"),
      warmup("Hip hinge drill", "reps", { sets: "1", reps: "10" }),
      warmup("Band pull-aparts", "reps", { sets: "1", reps: "20" }),
    ];
  }
  return [
    warmup("Easy row", "time", "3 min"),
    warmup("Band pull-aparts", "reps", { sets: "1", reps: "20" }),
    warmup("Band external rotations", "reps", { sets: "1", reps: "15" }),
  ];
}

function lift(exercise, muscleGroup, sets, reps, note = "", options = {}) {
  const loadProfile = getLoadProfile({ exercise, loadType: options.loadType, minimumLoad: options.minimumLoad });
  const targetType = options.targetType || inferTargetType(exercise, reps);
  return {
    exercise,
    muscleGroup,
    sets,
    reps,
    targetType,
    duration: targetType === "time" ? reps : "",
    note,
    stretches: note,
    baseExercise: options.baseExercise || exercise,
    defaultVariation: options.defaultVariation || "",
    variations: options.variations || [],
    loadType: loadProfile.type,
    minimumLoad: loadProfile.minimumLoad,
  };
}

function inferTargetType(exercise, reps) {
  const name = String(exercise || "").toLowerCase();
  const target = String(reps || "").toLowerCase();
  if (/\bplanks?\b|\bhold\b/.test(name)) return "time";
  if (/\b(sec|second|seconds|min|minute|minutes)\b/.test(target)) return "time";
  return "reps";
}
