/* Deedholm gym: the exercise library, which muscles each exercise trains, and how much energy a session takes. It draws nothing and saves nothing in the village.
   EFFORT is given in METs, from the 2024 Adult Compendium of Physical Activities (pacompendium.com). Where the Compendium has no line for an exercise, the nearest one is used.
   Names in LIB are also what the journal keeps, so never change one: add a label in another language instead (Gym.label). */
(function (root) {
'use strict';
const X = {}, norm = n => String(n || '').trim().toLowerCase().replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ');

/* ================= Every word a player can read, in one place ================= */
const TEXT = X.TEXT = {
  muscle: { ch: 'Chest', fd: 'Front shoulders', sd: 'Side shoulders', rd: 'Rear shoulders', tr: 'Traps', ub: 'Upper back', la: 'Lats', lb: 'Lower back', bi: 'Biceps', tc: 'Triceps', fo: 'Forearms', ab: 'Abs', ob: 'Side abs', hf: 'Hip flexors', gl: 'Glutes', gm: 'Side glutes', ad: 'Inner thighs', qu: 'Quads', ha: 'Hamstrings', ca: 'Calves', sh: 'Shins', ht: 'Heart and lungs' },
  group: { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', arms: 'Arms', legs: 'Legs', glutes: 'Glutes', core: 'Core', full: 'Whole body', cardio: 'Cardio', fight: 'Fighting', sport: 'Sport', stretch: 'Stretching' },
  kit: { bar: 'Barbell', dumb: 'Dumbbells', kettle: 'Kettlebell', machine: 'Machine', cable: 'Cable', band: 'Band', body: 'No kit', other: 'Other kit' },
  /* how to do it: one list of steps for each movement */
  how: {
    squat: ['Feet about as wide as your shoulders, toes a little out.', 'Sit down between your hips, chest proud, knees following your toes.', 'Push the whole foot into the floor to stand.'],
    frontsquat: ['The weight rests on the front of your shoulders, elbows high.', 'Sit straight down. If your elbows drop, so does the weight.', 'Drive up and keep your chest tall.'],
    goblet: ['Hold the weight against your chest with both hands.', 'Sit down until your elbows are inside your knees.', 'Stand up without letting the weight pull you forwards.'],
    airsquat: ['Arms out in front for balance.', 'Sit back and down, heels on the floor.', 'Stand up tall and squeeze at the top.'],
    jumpsquat: ['Dip into a shallow squat.', 'Jump as high as you can, arms swinging up.', 'Land softly and quietly, knees bent.'],
    lunge: ['Take a long step.', 'Lower the back knee until it nearly touches the floor.', 'Push through the front heel to come back.'],
    stepup: ['Whole foot on the box.', 'Push through that foot. Do not hop off the other one.', 'Come down slowly.'],
    deadlift: ['Bar over the middle of your feet.', 'Back flat, chest up, then push the floor away.', 'Keep the bar close to your legs all the way.'],
    hinge: ['Knees soft, and they stay that way.', 'Push your hips back until the backs of your legs pull tight.', 'Bring your hips forwards to stand. Your back does not bend.'],
    thrust: ['Shoulder blades on the bench, or on the floor, feet flat.', 'Lift your hips until your body is one line.', 'Squeeze for a moment, then lower with control.'],
    legpress: ['Back and hips flat against the pad.', 'Lower until your knees are well bent.', 'Press without snapping your knees straight.'],
    legext: ['Knees level with the turning point of the machine.', 'Straighten your legs and hold for a moment.', 'Lower slowly. That half counts as well.'],
    legcurl: ['Hips stay down.', 'Pull your heels towards you.', 'Let them back slowly.'],
    calf: ['Stand tall on the balls of your feet.', 'Rise as high as you can and pause.', 'Lower until you feel a stretch.'],
    bench: ['Shoulder blades pulled together, feet planted.', 'Lower the weight to the middle of your chest.', 'Press up and slightly back.'],
    fly: ['Elbows a little bent, and they stay that way.', 'Open your arms until your chest stretches.', 'Close them as if you hugged a barrel.'],
    press: ['Squeeze your stomach and glutes first.', 'Press straight up, moving your head out of the way.', 'Finish with your arms by your ears.'],
    lateral: ['Lean forwards a touch, elbows soft.', 'Lift out to the side, no higher than your shoulders.', 'Lower more slowly than you lifted.'],
    frontraise: ['Arms nearly straight.', 'Lift to shoulder height without swinging.', 'Lower slowly.'],
    rearfly: ['Bend over from the hips with a flat back.', 'Open your arms wide, little fingers leading.', 'Lower slowly.'],
    row: ['Hinge forwards with a flat back.', 'Pull your elbows back towards your hips.', 'Let your shoulder blades slide forwards at the bottom.'],
    onerow: ['One hand on the bench, back level.', 'Pull your elbow up past your ribs.', 'Do not twist to get it higher.'],
    pulldown: ['Chest up, leaning back only a little.', 'Pull the bar to your collarbone, elbows down.', 'Let it up slowly until your arms are long.'],
    cablerow: ['Sit tall.', 'Pull the handle to your stomach, shoulder blades together.', 'Reach forwards without rounding your lower back.'],
    facepull: ['Cable at face height.', 'Pull towards your forehead, elbows high and wide.', 'Finish with your thumbs pointing back.'],
    curl: ['Elbows stay by your sides.', 'Curl without leaning back.', 'Lower all the way down.'],
    pushdown: ['Elbows pinned to your ribs.', 'Push down until your arms are straight.', 'Come up only as far as your elbows stay still.'],
    overtri: ['Elbows point forwards, close to your head.', 'Lower behind your head until you feel a stretch.', 'Straighten your arms without flaring your elbows.'],
    skull: ['Lie down, arms straight over your shoulders.', 'Bend only at the elbows, towards your forehead.', 'Press back up.'],
    dip: ['Shoulders down, away from your ears.', 'Lower until your upper arms are about level with the floor.', 'Press up without swinging.'],
    pull: ['Start from a full hang.', 'Pull your elbows down to your ribs.', 'Lower slowly, no dropping.'],
    hang: ['Arms long, shoulders gently pulled down.', 'Breathe slowly.', 'Let go before your grip does.'],
    hangleg: ['Hang still, no swinging.', 'Curl your hips up as your legs rise.', 'Lower slowly.'],
    invrow: ['Body in one straight line, heels on the floor.', 'Pull your chest to the bar.', 'Lower with control.'],
    pushup: ['Hands a little wider than your shoulders, body in one line.', 'Lower your chest to the floor, elbows back at an angle.', 'Push the floor away.'],
    plank: ['Elbows under your shoulders.', 'Squeeze your stomach and glutes, hips level.', 'Keep breathing. Stop when your hips sag.'],
    sideplank: ['Elbow under your shoulder, feet stacked.', 'Lift your hips until you are one line.', 'Do not let your top shoulder roll forwards.'],
    situp: ['Knees bent, feet flat.', 'Curl up one bit of your back at a time.', 'Do not pull on your neck.'],
    legraise: ['Lower back pressed into the floor.', 'Lift your legs, then lower them slowly.', 'Stop before your back arches.'],
    twist: ['Lean back with a long spine.', 'Turn your whole chest, not only your arms.', 'Slow is harder, and better.'],
    climber: ['Start as for a press-up.', 'Run your knees in, one at a time.', 'Hips stay low.'],
    deadbug: ['Lie on your back, arms and knees up.', 'Lower the opposite arm and leg.', 'Your lower back never leaves the floor.'],
    birddog: ['Hands and knees, back flat as a table.', 'Reach out with the opposite arm and leg.', 'Pause, then change over without wobbling.'],
    superman: ['Lie on your front, arms ahead.', 'Lift your chest and legs a little.', 'Hold, then lower gently.'],
    burpee: ['Hands down, jump your feet back.', 'Chest to the floor, then snap your feet in.', 'Jump up and clap.'],
    swing: ['Hike the weight back between your legs.', 'Snap your hips forwards. Your arms only steer.', 'Let it float to chest height.'],
    clean: ['Push the floor away, weight close.', 'Jump and shrug, then get under it.', 'Catch it softly and stand up.'],
    shrug: ['Arms long.', 'Lift your shoulders towards your ears.', 'Pause, then lower. No rolling.'],
    wallsit: ['Back flat on the wall, thighs level with the floor.', 'Weight in your heels.', 'Hands off your knees. We can all see you.'],
    jack: ['Jump your feet wide as your arms go up.', 'Land softly on the balls of your feet.', 'Find a rhythm you can keep.'],
    knees: ['Stand tall.', 'Drive your knees up to hip height.', 'Quick, light feet.'],
    boxjump: ['Swing your arms and jump.', 'Land softly with your whole foot on the box.', 'Step down. Do not jump down.'],
    skip: ['Small jumps, just high enough.', 'Turn the rope with your wrists.', 'Land on the balls of your feet.'],
    run: ['Run tall, looking ahead.', 'Short, quick steps, feet landing under you.', 'If you cannot talk at all, slow down for easy runs.'],
    walk: ['Stand tall and let your arms swing.', 'Quick enough to warm you up.', 'Hills count double in your legs, if not in the clock.'],
    bike: ['Saddle about level with your hip.', 'Knees over your feet, smooth circles.', 'Change gear before your legs complain.'],
    rower: ['Push with your legs first.', 'Then lean back, then pull with your arms.', 'Go back in the opposite order.'],
    stairs: ['Whole foot on the step.', 'Stand tall, hands light on the rail.', 'Push through your heel.'],
    swim: ['Long body, eyes on the bottom of the pool.', 'Roll to the side to breathe.', 'Small, steady kicks.'],
    ropes: ['Knees soft, hips back.', 'Make waves from your shoulders, one arm then the other.', 'Keep breathing.'],
    carry: ['Pick it up with a flat back.', 'Walk tall with short steps.', 'Do not let the weight tip you sideways.'],
    woodchop: ['Arms long, turn from your middle.', 'Let your back foot pivot.', 'Control it on the way back.'],
    sidekick: ['Stand tall, or lie on your side.', 'Lift from the hip, toes facing forwards.', 'Lower slowly. No swinging.'],
    bag: ['Guard up, chin down.', 'Turn your hip and foot into the punch.', 'Hands come straight back to your face.'],
    wrestle: ['Low stance, head up.', 'Small steps, never cross your feet.', 'Stay on the balls of your feet.'],
    bendy: ['Move into it slowly until you feel a pull, not pain.', 'Breathe out and let it soften.', 'Hold for about 30 seconds on each side.'],
    calm: ['Sit tall and comfortable.', 'Breathe in for four, out for six.', 'If your mind wanders, bring it back kindly.'],
    play: ['Warm up for five minutes first.', 'Stay on your toes.', 'Drink at every break.'],
    dance: ['Start small and let it grow.', 'Soft knees, always.', 'Nobody is watching. Burdock has covered his eyes.']
  },
  body: {
    why: 'To work out calories I need your weight, height, age, sex and how active you are. They stay on this device. They are never sent to your account, to friends or to the rankings. Calories are for players of 18 and over.',
    title: 'You, in numbers', kg: 'Weight', cm: 'Height', age: 'Age', sex: 'Sex used in the formula', sexes: { f: 'Female', m: 'Male', x: 'In between' }, sexHint: 'The formula was only measured for two sexes. \u201cIn between\u201d takes the middle of both.',
    act: 'A normal week', acts: ['Mostly sitting', 'Sitting, with some walking', 'On my feet a lot', 'Active most days', 'Hard training or heavy work'],
    save: 'Save on this device', wipe: 'Forget these details', gone: 'Forgotten. Nothing was kept.', saved: 'Saved on this device only.', bad: { kg: 'Your weight should be between 25 and 350 kg.', cm: 'Your height should be between 100 and 250 cm.', age: 'Your age should be between 8 and 110.', sex: 'Choose which formula to use.', act: 'Choose what a normal week looks like.' },
    rest: 'Burned at complete rest', day: 'Burned on a normal day', unit: 'kcal a day', hide: 'Show calories while I train',
    none: 'None of these numbers were kept.',
    young: 'Calories are not shown under 18. Your body is still growing, and growing needs plenty of food. You still see every muscle and how hard each exercise is.',
    how: 'How is this worked out?', howText: 'Rest: the Mifflin-St Jeor equation (1990), and the Schofield equations used by the FAO and WHO for under 19. A normal day: rest times an activity level from the same FAO and WHO report. Exercise: the effort of each exercise from the 2024 Adult Compendium of Physical Activities, times your weight and the time on the clock. These are averages over many people. Yours can easily be a fifth higher or lower, so read them as a rough guide and not as advice on what to eat.'
  },
  effort: ['Very light', 'Light', 'Moderate', 'Hard', 'Very hard'], howTo: 'How to do it', none: 'Nothing fits those filters. Take one off, or type your own.', any: 'Any kit', today: 'Muscles so far', week: 'Muscles in the last 7 days', missed: 'Not trained lately', all: 'Everything has been trained this week. Show-off.',
  build: 'Build me a workout', buildText: 'Burdock picks exercises for the muscles you have trained least lately.', long: 'How many exercises?', again: 'Another idea', use: 'Use this', plans: { full: 'Whole body', push: 'Push', pull: 'Pull', legs: 'Legs', core: 'Core', quick: 'No kit, out of breath' }, kits: { gym: 'A whole gym', dumb: 'Dumbbells', body: 'Nothing' }
};

/* ================= The library =================
   name | how it is measured (w weight, b bodyweight, t time, d distance, m minutes) | effort in METs | movement | muscles that do the work | muscles that help | kit | other names */
const LIB = {
  chest: `Bench press|w|3.5|bench|ch|tc fd|bar|flat bench,barbell bench press
Incline bench press|w|3.5|incline|ch fd|tc|bar|incline press
Decline bench press|w|3.5|bench|ch|tc|bar|
Close-grip bench press|w|3.5|bench|tc|ch fd|bar|close grip bench
Dumbbell press|w|3.5|dbench|ch|tc fd|dumb|dumbbell bench press,db press
Incline dumbbell press|w|3.5|dincline|ch fd|tc|dumb|
Chest press machine|w|3.5|machpress|ch|tc fd|machine|chest press
Dumbbell fly|w|3.5|fly|ch|fd|dumb|flyes,dumbbell flyes
Cable fly|w|3.5|cablefly|ch|fd|cable|cable crossover
Pec deck|w|3.5|cablefly|ch|fd|machine|machine fly
Floor press|w|3.5|dbench|ch tc|fd|dumb|
Push-ups|b|3.8|pushup|ch|tc fd ab|body|press-ups,pushups
Wide push-ups|b|3.8|pushup|ch|fd tc ab|body|
Diamond push-ups|b|3.8|pushup|tc|ch fd ab|body|
Incline push-ups|b|3.8|inpushup|ch|tc fd ab|body|
Decline push-ups|b|3.8|pushup|ch fd|tc ab|body|
Explosive push-ups|b|7.5|pushup|ch tc|fd ab|body|clap push-ups
Archer push-ups|b|3.8|pushup|ch tc|fd ab|body|
Dips|b|3.8|dip|ch tc|fd|other|parallel bar dips`,
  back: `Deadlift|w|5|deadlift|gl ha lb|tr qu fo ub|bar|
Sumo deadlift|w|5|deadlift|gl ad qu|ha lb tr fo|bar|
Trap bar deadlift|w|5|deadlift|qu gl|ha lb tr fo|bar|hex bar deadlift
Rack pull|w|5|deadlift|lb tr|gl ha fo|bar|
Barbell row|w|3.5|row|la ub|bi rd lb|bar|bent over row
Pendlay row|w|3.5|row|ub la|bi rd lb|bar|
Dumbbell row|w|3.5|onerow|la ub|bi rd|dumb|one arm row
Chest-supported row|w|3.5|drow|ub la|bi rd|dumb|
T-bar row|w|3.5|row|ub la|bi lb|bar|
Cable row|w|3.5|cablerow|ub la|bi rd|cable|seated row
Machine row|w|3.5|cablerow|ub la|bi|machine|
Lat pulldown|w|3.5|pulldown|la|bi ub|cable|pulldown
Close-grip pulldown|w|3.5|pulldown|la|bi ub|cable|
Straight-arm pulldown|w|3.5|pushdown|la|tc ab|cable|
Pull-ups|b|3.8|pull|la|bi ub fo|other|pullups
Chin-ups|b|3.8|pull|la bi|ub fo|other|
Neutral-grip pull-ups|b|3.8|pull|la|bi ub fo|other|
Assisted pull-ups|b|3.5|pull|la|bi ub|machine|
Inverted rows|b|3.8|invrow|ub la|bi rd ab|body|australian pull-ups
Muscle-ups|b|7.5|pull|la ch|tc bi ub|other|
Back extension|b|2.8|superman|lb|gl ha|other|hyperextension
Superman|t|2.8|superman|lb|gl rd|body|
Good morning|w|3.5|goodmorning|ha lb|gl|bar|
Renegade row|w|3.8|climber|ub ab|la bi ob|dumb|`,
  shoulders: `Overhead press|w|3.5|press|fd sd|tc tr|bar|military press,shoulder press,ohp
Push press|w|5|press|fd sd|tc qu gl|bar|
Dumbbell shoulder press|w|3.5|dpress|fd sd|tc|dumb|seated dumbbell press
Arnold press|w|3.5|dpress|fd sd|tc|dumb|
Machine shoulder press|w|3.5|machpress|fd sd|tc|machine|
Lateral raise|w|3.5|lateral|sd|tr|dumb|side raise
Cable lateral raise|w|3.5|lateral|sd|tr|cable|
Front raise|w|3.5|frontraise|fd|sd ch|dumb|
Rear delt fly|w|3.5|rearfly|rd|ub|dumb|reverse fly
Face pull|w|3.5|facepull|rd|ub tr|cable|
Upright row|w|3.5|shrug|sd tr|bi fd|bar|
Shrug|w|3.5|shrug|tr|fo|dumb|shrugs
Landmine press|w|3.5|press|fd|ch tc ab|bar|
Pike push-ups|b|3.8|pushup|fd|tc sd|body|
Handstand push-ups|b|7.5|pushup|fd sd|tc tr|body|
Band pull-apart|b|2.8|rearfly|rd|ub|band|`,
  arms: `Bicep curl|w|3.5|curl|bi|fo|dumb|dumbbell curl
Barbell curl|w|3.5|barcurl|bi|fo|bar|
EZ-bar curl|w|3.5|barcurl|bi|fo|bar|
Hammer curl|w|3.5|curl|bi fo||dumb|
Incline curl|w|3.5|curl|bi|fo|dumb|
Preacher curl|w|3.5|barcurl|bi|fo|machine|
Concentration curl|w|3.5|curl|bi|fo|dumb|
Cable curl|w|3.5|barcurl|bi|fo|cable|
Reverse curl|w|3.5|barcurl|fo|bi|bar|
Tricep pushdown|w|3.5|pushdown|tc||cable|rope pushdown
Overhead tricep extension|w|3.5|overtri|tc||dumb|french press
Skull crusher|w|3.5|skull|tc||bar|lying tricep extension
Tricep kickback|w|3.5|rearfly|tc|rd|dumb|
Bench dips|b|3.8|benchdip|tc|fd ch|body|
Wrist curl|w|3|barcurl|fo||bar|
Farmer's carry|t|6.5|carry|fo tr|ab gl ca|dumb|farmers walk
Plate pinch|t|3|carry|fo||other|`,
  legs: `Squat|w|5|squat|qu gl|ha lb ad|bar|back squat
Front squat|w|5|frontsquat|qu|gl ab ub|bar|
Goblet squat|w|5|goblet|qu gl|ab ad|kettle|
Hack squat|w|5|squat|qu|gl|machine|
Box squat|w|5|squat|qu gl|ha lb|bar|
Overhead squat|w|5|ohsquat|qu gl|sd ab tr|bar|
Leg press|w|3.5|legpress|qu gl|ha ad|machine|
Leg extension|w|3.5|legext|qu||machine|
Leg curl|w|3.5|legcurl|ha|ca|machine|hamstring curl
Seated leg curl|w|3.5|legext|ha|ca|machine|
Romanian deadlift|w|5|hinge|ha gl|lb fo|bar|rdl
Dumbbell Romanian deadlift|w|5|dhinge|ha gl|lb fo|dumb|
Single-leg deadlift|w|3.5|dhinge|ha gl|gm lb|dumb|
Dumbbell lunges|w|5|lunge|qu gl|ha ad|dumb|
Walking lunges|b|3.8|lungeb|qu gl|ha ad|body|
Lunges|b|3.8|lungeb|qu gl|ha ad|body|
Reverse lunges|b|3.8|lungeb|gl qu|ha|body|
Side lunges|b|3.8|sidelunge|ad gl|qu|body|cossack squat
Bulgarian split squat|w|5|lunge|qu gl|ha ad|dumb|split squat
Step-ups|b|4|stepup|qu gl|ha ca|other|
Bodyweight squats|b|3.8|airsquat|qu gl|ha|body|air squats
Jump squats|b|7.5|jumpsquat|qu gl|ca ha|body|
Pistol squats|b|6.5|airsquat|qu gl|gm ab|body|
Box jumps|b|7.5|boxjump|qu gl|ca ha|other|
Wall sit|t|2.8|wallsit|qu|gl|body|
Nordic curl|b|6.5|legcurl|ha|gl ca|body|
Calf raise|w|3.5|calf|ca||machine|
Seated calf raise|w|3.5|legext|ca||machine|
Bodyweight calf raises|b|2.8|calfb|ca||body|
Tibialis raise|b|2.8|calfb|sh||body|
Inner thigh machine|w|3.5|legext|ad||machine|hip adduction`,
  glutes: `Hip thrust|w|3.5|thrust|gl|ha qu|bar|
Glute bridge|b|2.8|bridge|gl|ha ab|body|
Single-leg glute bridge|b|3.8|bridge|gl|ha gm|body|
Kettlebell swing|w|9.8|swing|gl ha|lb fd ab ht|kettle|
Cable kickback|w|3.5|sidekick|gl|ha|cable|
Donkey kicks|b|2.8|birddog|gl|lb|body|
Hip abduction|w|3.5|legext|gm|gl|machine|outer thigh machine
Side leg raises|b|2.8|sidekick|gm|ob|body|
Banded side walk|b|2.8|sidelunge|gm|gl qu|band|crab walk
Clamshells|b|2.8|sidekick|gm|gl|band|`,
  core: `Plank|t|2.8|plank|ab|ob fd|body|
Side plank|t|2.8|sideplank|ob|ab gm|body|
Sit-ups|b|3.8|situp|ab|hf|body|
Crunches|b|2.8|situp|ab||body|
Cable crunch|w|3.5|situp|ab|ob|cable|
Leg raises|b|3.8|legraise|ab hf||body|lying leg raises
Hanging leg raises|b|3.8|hangleg|ab hf|fo ob|other|
Hanging knee raises|b|3.8|hangleg|ab hf|fo|other|
Flutter kicks|t|2.8|legraise|ab hf||body|
Russian twists|b|2.8|twist|ob|ab|body|
Bicycle crunches|b|3.8|deadbug|ab ob|hf|body|
Dead bug|b|2.8|deadbug|ab|hf|body|
Bird dog|b|2.8|birddog|lb|gl ab|body|
Hollow hold|t|2.8|legraise|ab|hf|body|
V-ups|b|3.8|situp|ab hf||body|
Mountain climbers|b|7.5|climber|ab|hf fd ht|body|
Ab wheel rollout|b|3.8|plank|ab|la fd|other|
Dead hang|t|2.8|hang|fo|la|other|
L-sit|t|3.8|benchdip|ab hf|tc qu|body|
Woodchop|w|3.5|woodchop|ob|ab fd|cable|
Pallof press|w|3|woodchop|ob|ab|cable|`,
  full: `Burpees|b|7.5|burpee|ht|ch qu ab fd|body|
Clean|w|6|clean|gl tr|qu ha fd|bar|power clean
Clean and jerk|w|6|clean|gl fd|qu tr tc|bar|
Snatch|w|6|snatch|gl tr|qu sd ha|bar|
Thrusters|w|6|thruster|qu fd|gl tc ht|bar|
Kettlebell clean and press|w|7.5|press|fd gl|tc qu ht|kettle|
Turkish get-up|w|3.5|lungeb|ab fd|gl ob|kettle|
Wall balls|b|7.5|thruster|qu fd|gl ht|other|
Battle ropes|m|7|ropes|fd ht|fo ab|other|
Sled push|t|6.5|carry|qu gl|ca ht|other|
Bear crawl|t|6|climber|fd ab|qu|body|
Jumping jacks|b|7.5|jack|ht|ca sd|body|star jumps
High knees|t|7.5|knees|ht|hf ca|body|
Circuit training|m|6|burpee|ht|qu ch ab|body|circuits
Interval training|m|7|knees|ht|qu gl|body|hiit`,
  cardio: `Running|d|7.5|run|ht|qu ca ha gl|body|run,jogging,jog
Treadmill run|d|7.5|run|ht|qu ca ha gl|machine|treadmill
Walking|d|3.8|walk|ht|ca gl|body|walk
Incline walk|d|5.3|walk|ht gl|ca ha|machine|
Hiking|d|5.3|walk|ht|gl qu ca|body|hike
Cycling|d|7|bike|ht qu|gl ca|other|bike ride
Exercise bike|d|6.8|bike|ht qu|gl ca|machine|stationary bike
Spin class|m|9|bike|ht qu|gl ca|machine|spinning
Rowing machine|d|7.3|rower|ht la|qu ub bi|machine|rower,erg
Swimming|d|5.8|swim|ht la|fd tc ub|other|swim
Stair climber|m|9.3|stairs|ht gl|qu ca|machine|stairmaster
Elliptical|m|5|stairs|ht|qu gl|machine|cross trainer
Skipping|t|11|skip|ht ca|fo sd|other|jump rope
Sprints|d|11|run|ht ha|gl qu ca|body|
Dancing|m|6.5|dance|ht|ca qu|body|zumba`,
  fight: `Punch bag|m|5.8|bag|ht|fd ob tc|other|heavy bag,boxing
Shadow boxing|m|5.3|shadow|ht|fd ob|body|
Sparring|m|7.8|wrestle|ht|fd ob ca|other|
Kickboxing|m|7.3|bag|ht|gl ob fd|other|
Muay Thai|m|10.3|bag|ht|gl ob fd|other|
Wrestling|m|6|wrestle|ht|ub gl fo|other|
Judo|m|11.3|wrestle|ht|ub fo gl|other|
Brazilian jiu-jitsu|m|10.3|wrestle|ht|ab ub fo|other|bjj
Karate|m|10.3|shadow|ht|gl ob qu|body|
Taekwondo|m|10.3|shadow|ht|hf gl qu|body|`,
  sport: `Football|m|7|run|ht|qu ha ca|other|soccer
Basketball|m|7.5|jumpsquat|ht|ca qu fd|other|
Tennis|m|6.8|woodchop|ht|ob fd ca|other|
Badminton|m|5.5|woodchop|ht|fd ca|other|
Volleyball|m|4|jumpsquat|ht|fd qu|other|
Cricket|m|4.8|woodchop|ob|ht fd|other|
Climbing|m|8|pull|la fo|bi ub ht|other|bouldering
Table tennis|m|4|woodchop|fd|ob ht|other|
Skating|m|7|sidelunge|ht gl|qu gm|other|`,
  stretch: `Stretching|m|2.3|bendy|ha|la ob|body|stretch
Yoga|m|2.3|bendy|ab|ha gl|body|hatha yoga
Sun salutation|m|3.5|bendy|ha|fd ab|body|
Power yoga|m|4|bendy|ab|qu fd|body|
Pilates|m|2.8|legraise|ab|ob gl|body|
Foam rolling|m|2.3|bendy|qu|ha ub|other|
Hamstring stretch|t|2.3|toetouch|ha|ca|body|
Hip flexor stretch|t|2.3|lungeb|hf|qu|body|
Chest stretch|t|2.3|bendy|ch|fd|body|
Meditation|m|1.3|calm||ab|body|
Breathing|m|1.3|calm||ab|body|`
};
const KINDM = { w: 'w', b: 'b', t: 't', d: 'd', m: 't' }, list = X.list = [], by = {};
for (const g in LIB) for (const row of LIB[g].split('\n')) { const [n, t, met, mv, a, b, kit, also] = row.split('|'), e = { n, g, t: KINDM[t], mins: t === 'm' ? 1 : 0, met: +met, mv, a: a ? a.split(' ') : [], b: b ? b.split(' ') : [], kit, also: also ? also.split(',') : [] }; list.push(e); for (const k of [n, ...e.also]) if (!by[norm(k)]) by[norm(k)] = e; }
for (const e of list) by[norm(e.n)] = e;
X.MUSCLES = Object.keys(TEXT.muscle); X.GROUPS = Object.keys(LIB);

/* find an exercise by what somebody typed: the exact name, another name for it, with or without hyphens and the s at the end */
const flat = n => norm(n).replace(/[-' ]/g, '').replace(/s$/, ''); let loose = null;
X.get = n => { const k = norm(n); if (by[k]) return by[k]; if (!loose) { loose = {}; for (const q in by) if (!loose[flat(q)]) loose[flat(q)] = by[q]; } return loose[flat(k)] || null; };
/* several movements are explained in the same way */
const SAME = { incline: 'bench', dbench: 'bench', dincline: 'bench', machpress: 'bench', cablefly: 'fly', inpushup: 'pushup', drow: 'row', goodmorning: 'hinge', dhinge: 'hinge', dpress: 'press', barcurl: 'curl', benchdip: 'dip', ohsquat: 'squat', lungeb: 'lunge', sidelunge: 'lunge', calfb: 'calf', bridge: 'thrust', snatch: 'clean', thruster: 'frontsquat', shadow: 'bag', toetouch: 'bendy' };
X.how = e => TEXT.how[e.mv] || TEXT.how[SAME[e.mv]] || [];
X.label = n => n; /* other languages put their own name here; what is saved stays as it is */
X.find = (q, o) => { o = o || {}; const w = norm(q).replace(/-/g, ' ').split(' ').filter(Boolean); return list.filter(e => (!o.g || e.g === o.g) && (!o.kit || e.kit === o.kit || (o.kit === 'body' && e.kit === 'band')) && (!o.m || e.a.includes(o.m)) && w.every(p => (' ' + [e.n, X.label(e.n), ...e.also, TEXT.group[e.g], TEXT.kit[e.kit], ...e.a.map(m => TEXT.muscle[m])].join(' ').toLowerCase().replace(/-/g, ' ')).includes(' ' + p))).sort((a, b) => w.length ? rank(a, w[0]) - rank(b, w[0]) : 0); };
const rank = (e, p) => norm(e.n).startsWith(p) ? 0 : norm(e.n).includes(' ' + p) || norm(e.n).includes('-' + p) ? 1 : 2;

/* ================= Energy ================= */
/* how active a normal week is: FAO, WHO and UNU, Human energy requirements (2001). Light 1.40 to 1.69, active 1.70 to 1.99, vigorous 2.00 to 2.40 */
const PAL = X.PAL = [1.4, 1.55, 1.7, 1.85, 2.1];
/* the body of whoever plays: {kg, cm, age, sex: f, m or x, act: 0 to 4}. '' if it can be used, or else the name of what is wrong */
X.badBody = b => { const n = (v, a, z) => typeof v === 'number' && v >= a && v <= z; return !b || typeof b !== 'object' || !n(b.kg, 25, 350) ? 'kg' : !n(b.cm, 100, 250) ? 'cm' : !n(b.age, 8, 110) ? 'age' : !['f', 'm', 'x'].includes(b.sex) ? 'sex' : !(Number.isInteger(b.act) && b.act >= 0 && b.act < PAL.length) ? 'act' : ''; };
/* kcal a day at rest. Mifflin-St Jeor was measured from 19 on; below that the Schofield equations by weight */
const RMR = { f: b => 10 * b.kg + 6.25 * b.cm - 5 * b.age - 161, m: b => 10 * b.kg + 6.25 * b.cm - 5 * b.age + 5 }, KID = { m: b => b.age < 10 ? 22.706 * b.kg + 504.3 : 17.686 * b.kg + 658.2, f: b => b.age < 10 ? 20.315 * b.kg + 485.9 : 13.384 * b.kg + 692.6 };
X.rest = b => { const F = b.age < 19 ? KID : RMR; return Math.max(500, b.sex === 'x' ? (F.f(b) + F.m(b)) / 2 : F[b.sex](b)); };
X.day = b => X.rest(b) * PAL[b.act];
/* young players see no calories at all */
X.counts = b => !X.badBody(b) && b.age >= 18;

/* effort that depends on speed: [km an hour, METs], from the Compendium's bands */
const SPEED = { run: [[3, 3.3], [6.6, 6.5], [7.3, 7.8], [8.2, 8.5], [9.1, 9], [9.9, 9.3], [10.8, 10.5], [11.3, 11], [12.1, 11.8], [12.9, 12], [13.8, 12.5], [14.5, 13], [16.1, 14.8], [17.7, 16.8], [19.3, 18.5]], walk: [[2, 2.3], [3.5, 2.8], [4, 3], [5, 3.8], [6, 4.8], [6.8, 5.5], [7.6, 7], [8.4, 8.5]], bike: [[8.9, 3.5], [15, 5.8], [17.7, 6.8], [21, 8], [24, 10], [28, 12], [33, 16.8]], swim: [[1.9, 5.8], [2.7, 8], [4.1, 10.5], [5, 14.5]] }, PACE = { run: 8.5, walk: 5, bike: 19, swim: 1.9, rower: 9, carry: 4, climber: 2.5 };
const at = (T, v) => { if (v <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (v <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (v - a) / (b - a); } return T[T.length - 1][1]; };
const curveOf = e => e.g === 'cardio' && e.n !== 'Incline walk' && e.n !== 'Hiking' ? SPEED[e.mv] : null;
/* how long an exercise took, in minutes, and how hard it was. sets: [[reps or seconds or metres, kg]]; rest: seconds between sets */
function spent(e, type, sets, rest) {
  let s = 0; for (const [v] of sets) s += type === 'd' ? v / 1000 / (PACE[e && e.mv] || 7) * 3600 : type === 't' ? +v + (e && e.mins ? 0 : Math.min(rest, 60)) : v * 4 + rest; const met = e ? e.met : type === 'd' ? 7 : 3.5; return { min: s / 60, met };
}
/* what a session took. x: exercises as the journal keeps them, min: minutes on the clock, title: what the session is called.
   The clock is what counts. What was logged says how that time was spent, and any time left over is taken as ordinary training of the same kind */
const BASE = [[/run|jog|دو|ركض/, 7.5], [/cycl|bike|spin/, 7], [/swim/, 5.8], [/walk|hik/, 3.8], [/box|mma|judo|jiu|karate|muay|wrestl|martial|fight|kick/, 7], [/yoga|stretch|pilates|mobil/, 2.5], [/medit|breath/, 1.3], [/sport|football|basket|tennis|badmint/, 7], [/cardio|hiit|circuit|skip/, 6]];
X.base = title => { const e = X.get(title); if (e) return e.met; const t = norm(title), b = BASE.find(q => q[0].test(t)); return b ? b[1] : 3.5; };
X.session = (x, min, title, rest) => {
  const parts = []; for (const q of x || []) { const e = X.get(q.e), type = q.t || (e ? e.t : 'w'), sets = (q.s || []).filter(s => +s[0] > 0); if (sets.length) parts.push({ e, type, sets, ...spent(e, type, sets, rest === undefined ? 90 : rest) }); }
  const one = parts.length === 1 && parts[0].type === 'd' && parts[0]; if (one && min > 0) { const T = one.e && curveOf(one.e), km = one.sets.reduce((s, q) => s + +q[0], 0) / 1000; one.min = min; if (T) one.met = at(T, km / (min / 60)); }
  const sum = parts.reduce((s, p) => s + p.min, 0), k = sum > min && sum > 0 ? min / sum : 1, left = Math.max(0, min - sum), base = X.base(title), met = min > 0 ? (parts.reduce((s, p) => s + p.min * k * p.met, 0) + left * base) / min : 0; return { met, parts, min };
};
/* kcal: one MET is one kcal for each kilo in an hour. net leaves out what the body would have burned anyway */
X.kcal = (b, met, min) => { const all = met * b.kg * min / 60; return { all, net: Math.max(0, all - X.rest(b) * min / 1440) }; };
X.round = v => v < 50 ? Math.round(v) : v < 200 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10;
X.effort = met => met < 2 ? 0 : met < 3 ? 1 : met < 6 ? 2 : met < 9 ? 3 : 4;

/* ================= Muscles ================= */
/* hard sets for each muscle: one for the muscles that do the work, half for those that help. Ten minutes of something steady counts as one set */
X.load = x => { const o = {}; for (const q of x || []) { const e = X.get(q.e); if (!e) continue; const type = q.t || e.t, sets = (q.s || []).filter(s => +s[0] > 0); let n = sets.length; if (type === 'd' || e.mins) n = Math.min(6, sets.reduce((s, v) => s + (type === 'd' ? v[0] / 1000 / (PACE[e.mv] || 7) * 60 : v[0] / 60), 0) / 10); for (const m of e.a) o[m] = (o[m] || 0) + n; for (const m of e.b) o[m] = (o[m] || 0) + n / 2; } return o; };
X.week = (logs, since) => { const o = {}; for (const l of logs) if (!l.del && l.k === 'workout' && l.d >= since) { const q = X.load(l.x); for (const m in q) o[m] = (o[m] || 0) + q[m]; } return o; };

/* ================= A workout on request ================= */
const PLAN = { full: ['qu', 'ch', 'la', 'ha', 'fd', 'ab', 'gl', 'ub'], push: ['ch', 'fd', 'tc', 'sd', 'ch', 'tc'], pull: ['la', 'ub', 'bi', 'rd', 'tr', 'bi'], legs: ['qu', 'ha', 'gl', 'ca', 'ad', 'gm'], core: ['ab', 'ob', 'lb', 'hf', 'ab', 'ob'], quick: ['ht', 'qu', 'ht', 'ch', 'ab', 'ht', 'gl'] };
const HAVE = { gym: null, dumb: ['dumb', 'body'], body: ['body'] };
/* load: what was trained lately, so the muscles that had least come first. rand: 0 to 1 */
X.plan = (focus, kit, n, load, rand) => { const have = HAVE[focus === 'quick' ? 'body' : kit], out = [], seen = new Set(), want = PLAN[focus].map((m, i) => [m, i + (load[m] || 0) * .35]).sort((a, b) => a[1] - b[1]).map(q => q[0]), turns = [...want, ...want, ...want, ...want, ...PLAN.full]; /* with little kit there may not be enough, and then the rest of the body helps out */ for (let i = 0; out.length < n && i < turns.length; i++) { const m = turns[i], c = list.filter(e => e.a.includes(m) && !['stretch', 'sport', 'fight', 'cardio'].includes(e.g) && !seen.has(e.mv) && !seen.has(e.n) && (!have || have.includes(e.kit)) && e.t !== 'd' && (focus !== 'quick' || e.met >= 3.8)).sort((a, b) => b.a.length + b.b.length - a.a.length - a.b.length); if (!c.length) continue; const e = c[Math.floor(rand() * Math.min(5, c.length))]; seen.add(e.mv); seen.add(e.n); out.push(e); } return out.sort((a, b) => b.met - a.met || b.b.length - a.b.length); };
/* what waits in the panel the first time somebody starts a session with this title */
const FIRST = { 'push day': ['Bench press', 'Overhead press', 'Tricep pushdown'], 'pull day': ['Deadlift', 'Barbell row', 'Lat pulldown'], 'leg day': ['Squat', 'Romanian deadlift', 'Leg press'], 'upper body': ['Bench press', 'Barbell row', 'Overhead press'], conditioning: ['Burpees', 'Kettlebell swing', 'Mountain climbers'], sport: ['Football'] };
X.first = title => { const e = X.get(title), l = FIRST[norm(title)]; return l ? l.map(X.get).filter(Boolean) : e ? [e] : ['Bench press', 'Squat', 'Deadlift'].map(X.get); };
root.Gym = X;
})(typeof window === 'undefined' ? globalThis : window);
