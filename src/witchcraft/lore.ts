/* The world's own lore and its residents.

   Data only — no three.js, no DOM. `world-life.ts` turns this into motion and
   proximity, `world.tsx` draws it. Keeping the text here (rather than inline in
   the scene builder) is what lets the same canon drive the arrival panel, the
   dialogue panel and the unit tests without three of them drifting apart.

   Canon rules of this file:
   - The six districts already exist in districts.ts. Their ids, names, order and
     one-line descriptions are frozen; this file extends them, never renames them.
   - Everything here is additive and reversible: the world's default copy is
     unaffected if this module is not imported. */

export type Pt = { x: number; z: number };

export type RoutineStop = {
  /* Index into npc.path where this stop sits. */
  waypoint: number;
  /* Named post or work station at that waypoint. */
  destination: string;
  /* The work the resident performs while paused at this stop. */
  work: string;
  /* Seconds spent paused working at this stop before walking to the next. */
  pause: number;
  /* Point in world space the resident turns to face while working at this stop. */
  focus: Pt;
};

export type ResidentCraft = {
  /* Short title of the resident's signature long-arc work. */
  title: string;
  /* What the visitor records when witnessing the resident's work in person. */
  observation: string;
  /* Spoken line unlocked once the visitor has witnessed this work. */
  line: string;
};

export type Npc = {
  id: string;
  name: string;
  title: string;
  /* A district id from districts.ts, or one of the two standing locations. */
  district: string;
  /* Optional specific atelier/post label for second-circle residents on the rail. */
  place?: string;
  path: readonly Pt[];
  /* Units per second. 0 = standing still (a one-point path). */
  speed: number;
  /* Visual figure height in world units (the Huntress is ~9.5). */
  height: number;
  tint: number;
  /* How close the visitor must be for the resident to speak. */
  radius: number;
  lines: readonly string[];
  /* Slice 9: authored routine stops (one per waypoint in path), visitor reactions,
     and the resident's signature craft for the Book of Works long-arc hook. */
  routine: readonly RoutineStop[];
  greeting: string;
  familiarGreeting: string;
  craft: ResidentCraft;
};

export type DistrictLore = {
  id: string;
  name: string;
  epithet: string;
  canon: string;
  law: string;
  keeper: string;
};

export const WORLD_LORE = {
  name: "APHELION",
  tagline: "THE CITY AT THE FAR TURN",
  blurb:
    "One turn out from every sun there is a point where the light runs out — and the light does not stop being light there. It waits to be aimed. Somebody built a city on that point, out of six kinds of unfinished work, and kept every draft they were ever given.",
  laws: [
    "Nothing here is finished. Everything here is kept.",
    "A district is a promise its makers have not broken yet.",
    "You may leave whenever you like. The city will still have your draft.",
  ],
  threshold: "The Huntress admits you. Nobody admits the Huntress.",
} as const;

export const DISTRICT_LORE: readonly DistrictLore[] = [
  {
    id: "anima",
    name: "Anima",
    epithet: "THE IMAGE SANCTUM",
    canon:
      "Anima holds the faces this city has not used yet. There is no mirror in the Sanctum, only the things a mirror arrives too late for.",
    law: "Give it a face and it can be looked at. Give it a name and it can be found again.",
    keeper: "sable",
  },
  {
    id: "nocturne",
    name: "Nocturne",
    epithet: "THE CINEMA DISTRICT",
    canon:
      "Nocturne screens nothing twice. Its projectors are lit by sleeping, and the reel keeps turning whether or not anybody stayed to watch.",
    law: "Dream it in motion or do not dream it at all.",
    keeper: "moth",
  },
  {
    id: "eidolon",
    name: "Eidolon",
    epithet: "THE MOTION CHAMBER",
    canon:
      "Eidolon teaches gestures to stay. A movement practised in this chamber becomes a shape the whole city can reuse; that is how the world got hands.",
    law: "A gesture made twice becomes a technique.",
    keeper: "cinder",
  },
  {
    id: "phantasm",
    name: "Phantasm",
    epithet: "THE TRANSMUTATION LAB",
    canon:
      "Phantasm rewrites what reality has already agreed to remember. Nothing is destroyed here. Things are re-labelled, and then they were always like that.",
    law: "Change the record, never the witness.",
    keeper: "iris",
  },
  {
    id: "aevum",
    name: "Aevum",
    epithet: "THE TIME OBSERVATORY",
    canon:
      "Aevum is a clock tower built around one unanswered second. Its keepers lengthen moments for a living, and are paid in more of them.",
    law: "A moment is infinite the moment nobody is waiting for it.",
    keeper: "halden",
  },
  {
    id: "grimoire",
    name: "Grimoire",
    epithet: "THE LIVING ARCHIVE",
    canon:
      "Grimoire keeps every prompt, near-miss and abandoned draft this city has ever been handed, shelved and still warm. Nothing is deleted; some shelves are simply read less often.",
    law: "Every vision leaves a trace, and the trace is the vision.",
    keeper: "vesper",
  },
] as const;

export const DISTRICT_LORE_BY_ID = new Map(DISTRICT_LORE.map((d) => [d.id, d]));

/* Slice 11: Districts for the two standing places (Threshold & Crossroads).
   Kept in STANDING_DISTRICT_LORE so DISTRICT_LORE (the six tool districts)
   stays frozen at length 6 while giving both standing places full canon, law,
   epithet, and keeper bindings. */
export const STANDING_DISTRICT_LORE: readonly DistrictLore[] = [
  {
    id: "threshold",
    name: "Threshold",
    epithet: "THE OBSIDIAN GATEHOUSE",
    canon:
      "The Threshold is the two-pillared obsidian gatehouse where the studio's flat floor breaks into Aphelion's stone spine. Every visitor is notched twice into the gateposts — once on arrival with an unfinished draft, and once on departure if the city changed what they came to make.",
    law: "Cross with an unfinished question; leave your second mark only when you have built an answer.",
    keeper: "hollow",
  },
  {
    id: "crossroads",
    name: "Crossroads",
    epithet: "THE COMPASS ROTUNDA",
    canon:
      "The Crossroads is the sunken brass-and-obsidian compass plaza where all six plateau causeways meet the central spine. Every rumour carried down from the districts passes across its meridian stones before Wren binds it into the city's living folio.",
    law: "Six causeways leave the compass; none of them asks which instrument you came for first.",
    keeper: "wren",
  },
] as const;

export const STANDING_DISTRICT_LORE_BY_ID = new Map(
  STANDING_DISTRICT_LORE.map((d) => [d.id, d]),
);

export const ALL_DISTRICT_LORE: readonly DistrictLore[] = [
  ...DISTRICT_LORE,
  ...STANDING_DISTRICT_LORE,
];

/* The residents. Two of them stand outside the six districts: Wren walks the
   crossroads and carries the rumour ledger, Hollow keeps the threshold. */
export const NPCS: readonly Npc[] = [
  {
    id: "wren",
    name: "WREN",
    title: "CARRIER OF RUMOURS",
    district: "crossroads",
    path: [
      { x: 0, z: -20 },
      { x: 34, z: -45 },
      { x: 0, z: -70 },
      { x: -34, z: -45 },
    ],
    speed: 5.2,
    height: 6.2,
    tint: 0xdfe8ff,
    radius: 11,
    lines: [
      '"New here. Good — new is the only qualification this city asks for."',
      '"Six keepers look after the six districts. Ask any of them what they are still making."',
      '"Every keeper you talk to owes me a rumour. I collect them. Come back when you have six."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "SOUTH CROSSROADS LANTERN",
        work: "Sorting freshly whispered dispatches from the threshold road",
        pause: 4.5,
        focus: { x: 0, z: -45 },
      },
      {
        waypoint: 1,
        destination: "EAST CAUSEWAY MILESTONE",
        work: "Listening at the Nocturne and Phantasm causeway junction",
        pause: 4.0,
        focus: { x: 40, z: -57 },
      },
      {
        waypoint: 2,
        destination: "NORTH SPINE CROSSING",
        work: "Chalking keeper tallies on the upper spine kerbstone",
        pause: 5.0,
        focus: { x: 0, z: -133 },
      },
      {
        waypoint: 3,
        destination: "WEST CAUSEWAY MILESTONE",
        work: "Comparing footstep echoes drifting down from Eidolon and Aevum",
        pause: 4.0,
        focus: { x: -40, z: -57 },
      },
    ],
    greeting: "Pauses mid-stride and flips open a waxed dispatch folio as you approach.",
    familiarGreeting: "Taps the spine of your page in the crossroads folio and falls into step.",
    craft: {
      title: "THE CROSSROADS FOLIO",
      observation: "Wren binds six district whispers and six witnessed crafts into one map of Aphelion.",
      line: '"Every keeper works differently when somebody watches. Bring me both their words and their craft."',
    },
  },
  {
    id: "hollow",
    name: "HOLLOW",
    title: "DOORKEEPER OF THE THRESHOLD",
    district: "threshold",
    path: [{ x: 16, z: -14 }],
    speed: 0,
    height: 6.8,
    tint: 0xb8bcc4,
    radius: 10,
    lines: [
      '"Pass."',
      '"The Huntress admits you. I only keep the count."',
      '"You are the thousand and ninth this week. The city is busier than it looks."',
      '"Come back changed, or do not come back. Both are allowed."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "THE THRESHOLD GATE",
        work: "Inscribing arrival marks into the obsidian gatepost ledger",
        pause: 12.0,
        focus: { x: 12, z: 10 },
      },
    ],
    greeting: "Inclines his hooded head a fraction and rests his stylus against the tally stone.",
    familiarGreeting: "Touches the thousand-and-ninth notch on the gatepost in quiet recognition.",
    craft: {
      title: "THE GATEPOST TALLY",
      observation: "Hollow cuts two grooves for every visitor: one for arrival, one left blank for who they become.",
      line: '"The first mark is only that you crossed. The second mark waits until you have built something."',
    },
  },
  {
    id: "sable",
    name: "SABLE IVES",
    title: "CARTOGRAPHER OF FACES",
    district: "anima",
    path: [
      { x: 0, z: -8 },
      { x: 20, z: -28 },
      { x: 0, z: -48 },
      { x: -20, z: -28 },
    ],
    speed: 3.0,
    height: 6.4,
    tint: 0xd9c9b4,
    radius: 10,
    lines: [
      '"Stand still. I am drawing the part of you that has not arrived yet."',
      '"A face is an argument about light. Make a better argument."',
      '"Ten thousand faces in this sanctum and not one of them is finished. That is the point of the place."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "ANIMA SOUTH PORTICO",
        work: "Sighting the threshold light through a smoked-glass viewfinder",
        pause: 5.0,
        focus: { x: 0, z: -28 },
      },
      {
        waypoint: 1,
        destination: "EAST GALLERY EASELS",
        work: "Sketching an unclaimed likeness in silverpoint on prepared bone paper",
        pause: 6.0,
        focus: { x: 0, z: -28 },
      },
      {
        waypoint: 2,
        destination: "NORTH MIRROR ARCH",
        work: "Pinning half-finished studies to the uninscribed sanctum frame",
        pause: 5.5,
        focus: { x: 0, z: -28 },
      },
      {
        waypoint: 3,
        destination: "WEST CHARCOAL BENCH",
        work: "Grinding pale slate pigment to catch the sanctum's oblique light",
        pause: 5.0,
        focus: { x: 0, z: -28 },
      },
    ],
    greeting: "Lowers her silverpoint stylus and angles her frame to measure the light on your face.",
    familiarGreeting: "Holds up a bone-paper study where your shadow is already blocked in.",
    craft: {
      title: "THE UNUSED FACE",
      observation: "Sable maps a portrait by its highlights first, leaving the features open until a name claims them.",
      line: '"You watched the silverpoint settle. Now you know why we never varnish a portrait in Anima."',
    },
  },
  {
    id: "moth",
    name: "MOTH",
    title: "LAMPLIGHTER OF NOCTURNE",
    district: "nocturne",
    path: [
      { x: 40, z: -40 },
      { x: 62, z: -57 },
      { x: 40, z: -74 },
      { x: 18, z: -57 },
    ],
    speed: 3.2,
    height: 6.0,
    tint: 0xffe9c2,
    radius: 10,
    lines: [
      '"Mind the reels. They bite when you stop believing in them."',
      '"Twenty-four frames a second is a superstition. I keep it anyway."',
      '"Sleep is a projection technique. Nobody here will tell you that twice."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "SOUTH LANTERN POST",
        work: "Trimming the arc-wick on Nocturne's approach projector",
        pause: 4.5,
        focus: { x: 40, z: -57 },
      },
      {
        waypoint: 1,
        destination: "EAST SPLICING BENCH",
        work: "Splicing sleeping-reel leader onto the warm brass take-up drum",
        pause: 6.0,
        focus: { x: 40, z: -57 },
      },
      {
        waypoint: 2,
        destination: "NORTH SHUTTER GATE",
        work: "Timing the twenty-fourth shutter blade against a pocket metronome",
        pause: 5.0,
        focus: { x: 40, z: -57 },
      },
      {
        waypoint: 3,
        destination: "WEST SILVER BATH",
        work: "Lifting wet celluloid strips to check the dream-grain against the lamp",
        pause: 5.5,
        focus: { x: 40, z: -57 },
      },
    ],
    greeting: "Cup-shields his splicing lamp with one hand so your shadow does not fog the wet reel.",
    familiarGreeting: "Clicks open the brass viewfinder and lets you sight down the lit projector gate.",
    craft: {
      title: "THE SLEEPING REEL",
      observation: "Moth splices a single unlit frame between every twenty-four so the eye invents the motion itself.",
      line: '"See the dark join between the frames? That gap is where the whole film actually happens."',
    },
  },
  {
    id: "cinder",
    name: "BROTHER CINDER",
    title: "KEEPER OF THE MOTION CHAMBER",
    district: "eidolon",
    path: [
      { x: -40, z: -37 },
      { x: -18, z: -57 },
      { x: -40, z: -77 },
      { x: -62, z: -57 },
    ],
    speed: 3.6,
    height: 6.6,
    tint: 0xffd0a8,
    radius: 10,
    lines: [
      '"Do it again, slower. That is the whole craft."',
      '"A gesture is a promise the body makes to time, and time is not sentimental."',
      '"I teach hands to stay in the air after they have finished. Useful, in a city like this."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "SOUTH CADENCE MARKS",
        work: "Chalking footfall intervals along the chamber threshold",
        pause: 4.5,
        focus: { x: -40, z: -57 },
      },
      {
        waypoint: 1,
        destination: "EAST WIRE ARMATURE",
        work: "Locking brass joints on a life-size gesture mannequin",
        pause: 5.5,
        focus: { x: -40, z: -57 },
      },
      {
        waypoint: 2,
        destination: "NORTH PENDULUM FLOOR",
        work: "Releasing the counterweight pendulum to test a turn's follow-through",
        pause: 5.0,
        focus: { x: -40, z: -57 },
      },
      {
        waypoint: 3,
        destination: "WEST ANVIL OF GESTURES",
        work: "Hammering copper ribbon into the arc of a remembered reach",
        pause: 6.0,
        focus: { x: -40, z: -57 },
      },
    ],
    greeting: "Arrests the brass pendulum with two fingers and turns to study your posture.",
    familiarGreeting: "Sets the copper arc vibrating on the anvil so it hums in time with your step.",
    craft: {
      title: "THE SECOND GESTURE",
      observation: "Brother Cinder tempers a copper ribbon only on the second repetition, when the hesitation is gone.",
      line: '"The first reach is an accident. The second reach is yours. Hold the copper — feel where it remembers."',
    },
  },
  {
    id: "iris",
    name: "IRIS VANE",
    title: "TRANSMUTER",
    district: "phantasm",
    path: [
      { x: 58, z: -83 },
      { x: 80, z: -105 },
      { x: 58, z: -127 },
      { x: 36, z: -105 },
    ],
    speed: 2.8,
    height: 6.2,
    tint: 0xc9a8ff,
    radius: 10,
    lines: [
      '"Careful — this table remembers what it used to be."',
      '"Nothing is destroyed here. I only change what we call it."',
      '"Show me something you regret and I will show you its second version."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "SOUTH ASSAY TABLE",
        work: "Weighing a discarded first draft against its revised name",
        pause: 5.5,
        focus: { x: 58, z: -105 },
      },
      {
        waypoint: 1,
        destination: "EAST NOMENCLATURE PRESS",
        work: "Resetting lead type to re-label an image's provenance plate",
        pause: 6.0,
        focus: { x: 58, z: -105 },
      },
      {
        waypoint: 2,
        destination: "NORTH GLASS RETORT",
        work: "Distilling old colour cast out of a tarnished memory plate",
        pause: 5.5,
        focus: { x: 58, z: -105 },
      },
      {
        waypoint: 3,
        destination: "WEST REVISION LEDGER",
        work: "Cross-indexing before-and-after plates in violet ink",
        pause: 5.0,
        focus: { x: 58, z: -105 },
      },
    ],
    greeting: "Lifts her brass tweezers from the assay pan and tilts the violet lamp toward you.",
    familiarGreeting: "Slides a freshly re-labelled glass plate across the table for your inspection.",
    craft: {
      title: "THE RE-LABELLED TABLE",
      observation: "Iris changes one word on the brass collar of a plate, and the pigment settles into its new history.",
      line: '"You saw the violet ink dry. Once the label is true, the material stops arguing with it."',
    },
  },
  {
    id: "halden",
    name: "HALDEN VEY",
    title: "KEEPER OF THE OBSERVATORY",
    district: "aevum",
    path: [
      { x: -58, z: -83 },
      { x: -80, z: -105 },
      { x: -58, z: -127 },
      { x: -36, z: -105 },
    ],
    speed: 2.2,
    height: 6.9,
    tint: 0xa8d8ff,
    radius: 10,
    lines: [
      '"You are early. Everyone is, from in here."',
      '"I have been lengthening this second for forty years. It is nearly ready."',
      '"Infinite is not long. Infinite is unmeasured. There is a difference, and I am paid in it."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "SOUTH MERIDIAN TRANSIT",
        work: "Sighting the artificial moon across the observatory's southern wire",
        pause: 6.5,
        focus: { x: -58, z: -105 },
      },
      {
        waypoint: 1,
        destination: "WEST CHRONOGRAPH DESK",
        work: "Winding the forty-year fusee chain one quarter-turn by hand",
        pause: 7.0,
        focus: { x: -58, z: -105 },
      },
      {
        waypoint: 2,
        destination: "NORTH PENDULUM WELL",
        work: "Measuring the drift of the unanswered second against the deep well",
        pause: 6.5,
        focus: { x: -58, z: -105 },
      },
      {
        waypoint: 3,
        destination: "EAST ESCAPEMENT GALLERY",
        work: "Oiling the sapphire pallets so the tooth never quite drops",
        pause: 6.0,
        focus: { x: -58, z: -105 },
      },
    ],
    greeting: "Holds his pocket loupe to one eye and checks the observatory dial before looking up.",
    familiarGreeting: "Steps aside from the meridian wire so you can hear the lengthened second tick.",
    craft: {
      title: "THE LENGTHENED SECOND",
      observation: "Halden sets the sapphire pallet a hair wider than the gear tooth so a single second stays open.",
      line: '"Listen closely: the escapement has not dropped since you walked in. That extra room is yours."',
    },
  },
  {
    id: "vesper",
    name: "VESPER QUILL",
    title: "ARCHIVIST OF THE LIVING ARCHIVE",
    district: "grimoire",
    path: [
      { x: 20, z: -133 },
      { x: 0, z: -113 },
      { x: -20, z: -133 },
      { x: 0, z: -153 },
    ],
    speed: 2.6,
    height: 6.3,
    tint: 0xe6dcc8,
    radius: 11,
    lines: [
      '"Mind the shelves. They are warm because they are in use."',
      '"Nothing is deleted here. Some things are read less often, and that is all."',
      '"Bring me the thing you were too embarrassed to make. That is the only deposit this archive asks for."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "EAST WARM STACKS",
        work: "Checking the temperature of newly deposited prompt folios",
        pause: 5.5,
        focus: { x: 0, z: -133 },
      },
      {
        waypoint: 1,
        destination: "SOUTH DEPOSIT DESK",
        work: "Stamping accession numbers onto near-miss and abandoned drafts",
        pause: 6.0,
        focus: { x: 0, z: -133 },
      },
      {
        waypoint: 2,
        destination: "WEST NEAR-MISS FOLIOS",
        work: "Re-tying linen ribbons around drafts that almost worked",
        pause: 5.5,
        focus: { x: 0, z: -133 },
      },
      {
        waypoint: 3,
        destination: "NORTH INDEX ROTUNDA",
        work: "Filing cross-references between the six districts' working notes",
        pause: 6.5,
        focus: { x: 0, z: -133 },
      },
    ],
    greeting: "Marks her place in a warm folio with a brass slip and looks over her reading spectacles.",
    familiarGreeting: "Opens the accession register to the page reserved for your witnessed works.",
    craft: {
      title: "THE WARM DEPOSIT",
      observation: "Vesper shelves every draft by the heat left in its ink rather than the date it was abandoned.",
      line: '"Once you have seen how a draft is shelved here, you stop throwing your near-misses away."',
    },
  },
  {
    id: "nyx",
    name: "NYX WARD",
    title: "WARDEN OF THE SECOND NOTCH",
    district: "threshold",
    place: "THRESHOLD · GATEHOUSE ARCH",
    path: [
      { x: 24, z: -12 },
      { x: 24, z: -44 },
      { x: -24, z: -44 },
      { x: -24, z: -12 },
    ],
    speed: 3.4,
    height: 6.5,
    tint: 0xc8d2e0,
    radius: 10,
    lines: [
      '"Hollow cuts the arrival mark. I inspect what you carry back toward the gate."',
      '"Nobody leaves Aphelion empty-handed unless they refused to touch the stone."',
      '"Stand under the Gatehouse lintel and listen: you can hear all six districts humming down the spine."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "EAST GATEHOUSE PYLON",
        work: "Checking departure notches along the eastern obsidian gatepost",
        pause: 5.0,
        focus: { x: 16, z: -14 },
      },
      {
        waypoint: 1,
        destination: "SOUTH CAUSEWAY HEAD",
        work: "Sweeping basalt grit from the first causeway approach slabs",
        pause: 4.5,
        focus: { x: 0, z: -28 },
      },
      {
        waypoint: 2,
        destination: "WEST CAUSEWAY CURB",
        work: "Sighting the lantern alignment between the Threshold and Eidolon",
        pause: 5.0,
        focus: { x: -40, z: -57 },
      },
      {
        waypoint: 3,
        destination: "WEST GATEHOUSE ARCH",
        work: "Rubbing silver chalk into fresh return marks on the western lintel",
        pause: 5.5,
        focus: { x: 16, z: -14 },
      },
    ],
    greeting: "Touches the brass plumb-bob at her belt and measures your stride against the gatehouse kerb.",
    familiarGreeting: "Nods toward the western gatepost where your return notch is already chalked in silver.",
    craft: {
      title: "THE RETURN NOTCH",
      observation: "Nyx dusts silver chalk into the second gatepost groove only after a visitor carries a draft back from the plateaus.",
      line: '"Hollow records that you entered. My silver chalk records that the city actually answered you."',
    },
  },
  {
    id: "cassia",
    name: "CASSIA VANE",
    title: "SURVEYOR OF THE SIX CAUSEWAYS",
    district: "crossroads",
    place: "CROSSROADS · COMPASS ROTUNDA",
    path: [
      { x: -28, z: -22 },
      { x: 28, z: -22 },
      { x: 28, z: -54 },
      { x: -28, z: -54 },
    ],
    speed: 3.8,
    height: 6.1,
    tint: 0xe8d5b8,
    radius: 10,
    lines: [
      '"Six causeways, six elevations, zero straight lines that stay level for long."',
      '"Wren listens to what the keepers say. I measure how much stone their districts have settled since yesterday."',
      '"If you lose your bearings in the fog, find the Compass Rotunda — every ramp in Aphelion points back to its brass rose."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "NORTHWEST COMPASS BENCHMARK",
        work: "Leveling the brass theodolite against Anima's western terrace step",
        pause: 5.0,
        focus: { x: 0, z: -28 },
      },
      {
        waypoint: 1,
        destination: "NORTHEAST COMPASS BENCHMARK",
        work: "Recording the slope angle rising toward Nocturne's cinema plateau",
        pause: 4.5,
        focus: { x: 40, z: -57 },
      },
      {
        waypoint: 2,
        destination: "SOUTHEAST MERIDIAN STONE",
        work: "Trueing the inlaid brass compass rose at the Crossroads rotunda rim",
        pause: 5.5,
        focus: { x: 0, z: -48 },
      },
      {
        waypoint: 3,
        destination: "SOUTHWEST MERIDIAN STONE",
        work: "Checking the sightline down the spine toward the Spine Well basin",
        pause: 5.0,
        focus: { x: 0, z: -48 },
      },
    ],
    greeting: "Caps her brass sighting tube and taps the engraved compass rose at her feet.",
    familiarGreeting: "Rotates the vernier ring on her transit so you can sight straight up the next plateau ramp.",
    craft: {
      title: "THE BRASS MERIDIAN",
      observation: "Cassia re-levels the six brass causeway pointers on the Crossroads rotunda whenever a plateau shifts.",
      line: '"Every district climbs at its own angle. Keep your eye on the brass rose and the fog cannot turn you around."',
    },
  },
  {
    id: "lyra",
    name: "LYRA VOSS",
    title: "SILVERPOINT GILDER",
    district: "anima",
    place: "ANIMA · SILVERPOINT ATELIER",
    path: [
      { x: 15, z: -13 },
      { x: 15, z: -43 },
      { x: -15, z: -43 },
      { x: -15, z: -13 },
    ],
    speed: 2.9,
    height: 6.1,
    tint: 0xf2dfc4,
    radius: 10,
    lines: [
      '"Sable draws the bone structure. I lay the leaf that lets the dark behind the portrait breathe."',
      '"Never press gold onto a cold plate. Breathe on the gesso first."',
      '"Look at the oculus reflection on the floor — half our portraits are painted by the sky before we touch them."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "SOUTHEAST GILDING CUSHION",
        work: "Cutting palladium leaf on a suede cushion with a warmed cane knife",
        pause: 5.0,
        focus: { x: 0, z: -28 },
      },
      {
        waypoint: 1,
        destination: "NORTHEAST BURNISHING TABLE",
        work: "Polishing agate burnishers against an unfinished sanctum halo",
        pause: 5.5,
        focus: { x: 0, z: -28 },
      },
      {
        waypoint: 2,
        destination: "NORTHWEST GESSO RACK",
        work: "Warming rabbit-skin bole over a low spirit lamp for Sable's studies",
        pause: 5.0,
        focus: { x: 0, z: -28 },
      },
      {
        waypoint: 3,
        destination: "SOUTHWEST LEAF CABINET",
        work: "Cataloguing leftover silver leaf trimmings into numbered glass vials",
        pause: 4.5,
        focus: { x: 0, z: -28 },
      },
    ],
    greeting: "Shields her gilding cushion from the draft of your cloak with a steady palm.",
    familiarGreeting: "Holds an agate burnisher to the light so you can see the mirror rise in the silver leaf.",
    craft: {
      title: "THE BREATHED LEAF",
      observation: "Lyra lays paper-thin palladium onto warm bole so the portrait catches light even in Anima's shadow.",
      line: '"Hold your breath when the leaf drops — one sigh and the highlight belongs to someone else."',
    },
  },
  {
    id: "sorrel",
    name: "SORREL KANE",
    title: "FOLEY & LANTERN SPLICER",
    district: "nocturne",
    place: "NOCTURNE · SPLICING BAY",
    path: [
      { x: 55, z: -42 },
      { x: 55, z: -72 },
      { x: 25, z: -72 },
      { x: 25, z: -42 },
    ],
    speed: 3.1,
    height: 6.3,
    tint: 0xffd8a8,
    radius: 10,
    lines: [
      '"Moth cares about the twenty-fourth frame. I care about the footstep you hear inside the cut."',
      '"A silent film in Nocturne is never silent; listen to the projector sprockets."',
      '"We keep three hundred kinds of rain in tin canisters along the west wall."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "SOUTHEAST FOLEY STAGE",
        work: "Turning the gravel-and-slate foley wheel beside the projector booth",
        pause: 5.0,
        focus: { x: 40, z: -57 },
      },
      {
        waypoint: 1,
        destination: "NORTHEAST REWIND TABLE",
        work: "Winding cooled celluloid leaders onto perforated brass cores",
        pause: 5.5,
        focus: { x: 40, z: -57 },
      },
      {
        waypoint: 2,
        destination: "NORTHWEST SOUND DRUM",
        work: "Etching optical sound-waves along the margin of a fresh dream-reel",
        pause: 5.0,
        focus: { x: 40, z: -57 },
      },
      {
        waypoint: 3,
        destination: "SOUTHWEST LANTERN CONDENSER",
        work: "Polishing the twin Fresnel condenser lenses with chamois cloth",
        pause: 4.5,
        focus: { x: 40, z: -57 },
      },
    ],
    greeting: "Rests his palm on the brass foley drum so the rain-effect settles to a hush.",
    familiarGreeting: "Taps a tin canister of recorded thunder and grins across the glowing rewind table.",
    craft: {
      title: "THE OPTICAL SOUNDTRACK",
      observation: "Sorrel scribes a tiny silver waveform beside the film perforations so the shadow itself carries sound.",
      line: '"Look at the edge of the strip: that thin silver line is what rain looks like before a speaker hears it."',
    },
  },
  {
    id: "tarn",
    name: "SISTER TARN",
    title: "CHRONOGRAPH RIGGERSMITH",
    district: "eidolon",
    place: "EIDOLON · ARMATURE FORGE",
    path: [
      { x: -25, z: -42 },
      { x: -25, z: -72 },
      { x: -55, z: -72 },
      { x: -55, z: -42 },
    ],
    speed: 3.4,
    height: 6.4,
    tint: 0xf4bfa0,
    radius: 10,
    lines: [
      '"Brother Cinder teaches the gesture. I forge the brass joints that keep it from collapsing."',
      '"Every rig needs one degree of play, or it moves like a machine instead of a body."',
      '"Count the counterweights on the floor — each one matches a turn someone practised here."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "SOUTHEAST COUNTERWEIGHT RACK",
        work: "Balancing lead plumb-weights on the chamber's suspension cables",
        pause: 4.5,
        focus: { x: -40, z: -57 },
      },
      {
        waypoint: 1,
        destination: "NORTHEAST JOINT BENCH",
        work: "Pinning phosphor-bronze ball joints for a three-axis motion rig",
        pause: 5.5,
        focus: { x: -40, z: -57 },
      },
      {
        waypoint: 2,
        destination: "NORTHWEST RIBBON KILN",
        work: "Annealing work-hardened copper trajectories in the low charcoal brazier",
        pause: 5.0,
        focus: { x: -40, z: -57 },
      },
      {
        waypoint: 3,
        destination: "SOUTHWEST STROBE MIRROR",
        work: "Calibrating the slotted rotary shutter that freezes a leap into twelve poses",
        pause: 5.0,
        focus: { x: -40, z: -57 },
      },
    ],
    greeting: "Sets her brass calipers down on the joint bench and wipes charcoal from her wrist.",
    familiarGreeting: "Hands you a warm bronze ball-joint that turns without a whisper of friction.",
    craft: {
      title: "THE UNSEIZED JOINT",
      observation: "Sister Tarn laps each bronze socket in oil and pumice until the armature can hold a turn in mid-air.",
      line: '"Feel that socket? Not a hair of bind, yet it will hold a dancer\'s reach for a century."',
    },
  },
  {
    id: "pell",
    name: "PELL GLASS",
    title: "ALCHEMICAL TINTER",
    district: "phantasm",
    place: "PHANTASM · VIOLET RETORT",
    path: [
      { x: 73, z: -90 },
      { x: 73, z: -120 },
      { x: 43, z: -120 },
      { x: 43, z: -90 },
    ],
    speed: 2.7,
    height: 6.0,
    tint: 0xd8b8ff,
    radius: 10,
    lines: [
      '"Iris changes the name on the plate. I distil the old weather out of the emulsion."',
      '"Noon light is stubborn, but three drops of antimony wash turns it into midnight."',
      '"Never throw a over-exposed plate away; that is where the best twilight comes from."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "SOUTHEAST TINTING TROUGH",
        work: "Rocking a tray of cobalt-and-violet wash over a silvered glass plate",
        pause: 5.5,
        focus: { x: 58, z: -105 },
      },
      {
        waypoint: 1,
        destination: "NORTHEAST CONDENSER COIL",
        work: "Collecting reclaimed daylight from the glass alembic into stoppered flasks",
        pause: 5.0,
        focus: { x: 58, z: -105 },
      },
      {
        waypoint: 2,
        destination: "NORTHWEST DRYING LATTICE",
        work: "Racking transmuted negatives where the oculus draft can set the glaze",
        pause: 5.0,
        focus: { x: 58, z: -105 },
      },
      {
        waypoint: 3,
        destination: "SOUTHWEST SPECTROSCOPE DESK",
        work: "Comparing pigment absorption lines through a flint-glass prism",
        pause: 5.5,
        focus: { x: 58, z: -105 },
      },
    ],
    greeting: "Tilts his flint-glass prism so a band of violet spectrum falls across his sleeve.",
    familiarGreeting: "Lifts a wet glass negative from the trough so you can watch noon dissolve into dusk.",
    craft: {
      title: "THE TWILIGHT WASH",
      observation: "Pell bathes a harsh plate in two counter-tints until the original shadow reverses into warm lamp-glow.",
      line: '"Watch the corners of the glass first — that is where the old sky lets go and the new one takes hold."',
    },
  },
  {
    id: "orin",
    name: "ORIN THALE",
    title: "PENDULUM ESCAPEMENT MAKER",
    district: "aevum",
    place: "AEVUM · FUSEE GALLERY",
    path: [
      { x: -43, z: -90 },
      { x: -43, z: -120 },
      { x: -73, z: -120 },
      { x: -73, z: -90 },
    ],
    speed: 2.4,
    height: 6.7,
    tint: 0xbce2ff,
    radius: 10,
    lines: [
      '"Halden tends the unanswered second. I cut the invar pendulums that keep it from cooling."',
      '"Every gear in Aevum is cut with one extra tooth for the moment you did not see coming."',
      '"Put your ear to the fusee pillar — you can hear yesterday still unwinding at the base."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "SOUTHEAST FUSEE CAPSTAN",
        work: "Checking the tension on the braided bronze fusee cable with a tuning fork",
        pause: 6.0,
        focus: { x: -58, z: -105 },
      },
      {
        waypoint: 1,
        destination: "NORTHEAST GEAR ENGINE",
        work: "Cutting a sixty-first tooth into a brass escapement wheel under a loupe",
        pause: 6.5,
        focus: { x: -58, z: -105 },
      },
      {
        waypoint: 2,
        destination: "NORTHWEST INVAR RACK",
        work: "Seasoning temperature-compensated pendulum rods in the cold gallery draft",
        pause: 5.5,
        focus: { x: -58, z: -105 },
      },
      {
        waypoint: 3,
        destination: "SOUTHWEST CHIME BARREL",
        work: "Repinning the observatory chime cylinder so the hour strike stays suspended",
        pause: 6.0,
        focus: { x: -58, z: -105 },
      },
    ],
    greeting: "Strikes his small tuning fork against the fusee bench and listens to the brass ring.",
    familiarGreeting: "Points with his dividers to the sixty-first tooth on the escapement wheel.",
    craft: {
      title: "THE SIXTY-FIRST TOOTH",
      observation: "Orin files an extra tooth into each observatory wheel so every minute carries a hidden breath.",
      line: '"Standard clocks hurry because their wheels are round. Give the wheel one extra tooth and time learns patience."',
    },
  },
  {
    id: "kestrel",
    name: "KESTREL VANE",
    title: "FOLIO BINDER OF THE WARM STACKS",
    district: "grimoire",
    place: "GRIMOIRE · WARM BINDERY",
    path: [
      { x: 15, z: -118 },
      { x: 15, z: -148 },
      { x: -15, z: -148 },
      { x: -15, z: -118 },
    ],
    speed: 2.7,
    height: 6.2,
    tint: 0xf0e4cf,
    radius: 10,
    lines: [
      '"Vesper decides which shelf a draft belongs on. I stitch the vellum so the heat stays inside."',
      '"Never trim the margins of a near-miss — the scribble in the corner is usually the part that works."',
      '"Twelve folios on the open lecterns, and a thousand more warming in the presses behind us."',
    ],
    routine: [
      {
        waypoint: 0,
        destination: "SOUTHEAST SEWING FRAME",
        work: "Stitching waxed linen thread through the signatures of a warm folio",
        pause: 5.5,
        focus: { x: 0, z: -133 },
      },
      {
        waypoint: 1,
        destination: "NORTHEAST STANDING PRESS",
        work: "Tightening the wooden screw press on freshly deposited vellum sheets",
        pause: 6.0,
        focus: { x: 0, z: -133 },
      },
      {
        waypoint: 2,
        destination: "NORTHWEST CLASP BENCH",
        work: "Riveting brass temperature clasps onto the West Near-Miss covers",
        pause: 5.0,
        focus: { x: 0, z: -133 },
      },
      {
        waypoint: 3,
        destination: "SOUTHWEST END-PAPER TROUGH",
        work: "Marbling slate-and-gold endpapers for the North Index Rotunda register",
        pause: 5.5,
        focus: { x: 0, z: -133 },
      },
    ],
    greeting: "Draws her bone folder along a fresh vellum crease and looks up from the sewing frame.",
    familiarGreeting: "Opens a freshly bound folio cover to show the warm gold marbling inside.",
    craft: {
      title: "THE WAXED SIGNATURE",
      observation: "Kestrel sews every Grimoire folio with beeswaxed linen on raised cords so it opens flat on the workbench.",
      line: '"A bound draft should open without fighting your hand. That is how old ideas ask to be finished."',
    },
  },
] as const;

export const NPC_BY_ID = new Map(NPCS.map((n) => [n.id, n]));

/* The six keepers of the six districts — the residents whose word completes
   Wren's rumour ledger and Vesper's Book of Works. */
export function keepers(): readonly Npc[] {
  return NPCS.filter((n) => DISTRICT_LORE_BY_ID.has(n.district) && n.id === DISTRICT_LORE_BY_ID.get(n.district)!.keeper);
}

export const RUMOUR_TOTAL = DISTRICT_LORE.length;
export const WORKS_TOTAL = DISTRICT_LORE.length;

/* Slice 10: Grimoire — The Living Archive surface.
   Four named archive stacks matching Vesper's routine stops, holding 12 warm
   folios (two per district across all six districts) with accession codes,
   ink temperatures, preserved prompt traces, and keeper marginalia. */
export const ARCHIVE_SHELVES = [
  "EAST WARM STACKS",
  "SOUTH DEPOSIT DESK",
  "WEST NEAR-MISS FOLIOS",
  "NORTH INDEX ROTUNDA",
] as const;

export type ArchiveShelf = (typeof ARCHIVE_SHELVES)[number];
export type ArchiveFolioStatus = "warm-draft" | "near-miss" | "preserved-trace";

export type ArchiveFolio = {
  accession: string;
  shelf: ArchiveShelf;
  district: string;
  keeper: string;
  title: string;
  status: ArchiveFolioStatus;
  temperature: string;
  promptTrace: string;
  keeperNote: string;
  modelId: string;
};

export const GRIMOIRE_FOLIOS: readonly ArchiveFolio[] = [
  {
    accession: "GRM-001",
    shelf: "EAST WARM STACKS",
    district: "anima",
    keeper: "sable",
    title: "THE UNUSED PORTRAIT OF GLASS",
    status: "warm-draft",
    temperature: "38.4°C · STILL WARM",
    promptTrace:
      "A silver-leaf portrait of a traveler standing inside an obsidian rotunda, wet basalt floor reflecting a single lantern, 85mm medium format.",
    keeperNote: "Sable Ives marked the jawline twice in chalk before shelving the plate.",
    modelId: "rp-wan26-image",
  },
  {
    accession: "GRM-002",
    shelf: "WEST NEAR-MISS FOLIOS",
    district: "anima",
    keeper: "sable",
    title: "STUDY FOR A STRANGER BEFORE NAMING",
    status: "near-miss",
    temperature: "34.1°C · COOLING",
    promptTrace:
      "Close portrait in chiaroscuro of an unnamed archivist holding a brass lens, ink dust suspended in cold moonlight, fine grain.",
    keeperNote: "Held in the west folio press because the eyes looked back before the name dried.",
    modelId: "rp-flux-schnell",
  },
  {
    accession: "GRM-003",
    shelf: "EAST WARM STACKS",
    district: "nocturne",
    keeper: "moth",
    title: "REEL ZERO: THE CAUSEWAY IN RAIN",
    status: "warm-draft",
    temperature: "39.0°C · STILL WARM",
    promptTrace:
      "Slow dolly across a rain-slick obsidian causeway toward a glowing cinema colonnade at midnight, lantern reflections rippling in puddles.",
    keeperNote: "Moth spliced four extra frames of silence onto the tail of this reel.",
    modelId: "rp-wan26-video",
  },
  {
    accession: "GRM-004",
    shelf: "SOUTH DEPOSIT DESK",
    district: "nocturne",
    keeper: "moth",
    title: "PROJECTOR LIGHT THROUGH THE OCULUS",
    status: "preserved-trace",
    temperature: "36.2°C · STEADY",
    promptTrace:
      "A silver projector beam rising straight through a circular stone oculus into night fog while moths circle the lens housing.",
    keeperNote: "Stamped at the South Deposit Desk after the midnight screening ended.",
    modelId: "rp-wan26-animate",
  },
  {
    accession: "GRM-005",
    shelf: "SOUTH DEPOSIT DESK",
    district: "eidolon",
    keeper: "cinder",
    title: "SECOND REPETITION OF THE REACH",
    status: "preserved-trace",
    temperature: "37.8°C · TEMPERED",
    promptTrace:
      "A cloaked figure turning on a stepped stone gallery and raising a copper staff in one continuous fluid motion, long shadows.",
    keeperNote: "Brother Cinder certified that the hesitation vanished on the second take.",
    modelId: "rp-kling26-motion",
  },
  {
    accession: "GRM-006",
    shelf: "WEST NEAR-MISS FOLIOS",
    district: "eidolon",
    keeper: "cinder",
    title: "THE FIRST HESITATION (UNTEMPERED)",
    status: "near-miss",
    temperature: "33.5°C · COOLING",
    promptTrace:
      "A dancer pausing mid-turn on a polished obsidian plinth while copper ribbons uncoil around the wrists, high-contrast studio rim light.",
    keeperNote: "Tied in linen ribbon by Vesper; the pause itself became the subject.",
    modelId: "rp-kling26-motion",
  },
  {
    accession: "GRM-007",
    shelf: "EAST WARM STACKS",
    district: "phantasm",
    keeper: "iris",
    title: "THE VIOLET PROVENANCE PLATE",
    status: "warm-draft",
    temperature: "38.1°C · STILL WARM",
    promptTrace:
      "Transmute the weathered bronze doorway into etched black volcanic glass inlaid with gold astronomical lines, preserving the figure.",
    keeperNote: "Iris Vane cross-indexed both before-and-after plates in violet ink.",
    modelId: "rp-qwen-edit",
  },
  {
    accession: "GRM-008",
    shelf: "NORTH INDEX ROTUNDA",
    district: "phantasm",
    keeper: "iris",
    title: "SECOND VERSION OF A REGRET",
    status: "preserved-trace",
    temperature: "35.9°C · STEADY",
    promptTrace:
      "Replace the harsh noon glare with deep twilight mist and warm amber library lamps across the stone assay table.",
    keeperNote: "Filed in the North Index Rotunda as the canonical transmutation specimen.",
    modelId: "rp-qwen-edit",
  },
  {
    accession: "GRM-009",
    shelf: "SOUTH DEPOSIT DESK",
    district: "aevum",
    keeper: "halden",
    title: "THE UNANSWERED SECOND (EXTENDED)",
    status: "preserved-trace",
    temperature: "36.8°C · STEADY",
    promptTrace:
      "Extend the final second as the brass pendulum reaches its apex above the sunken basin, holding the suspended water droplets in slow motion.",
    keeperNote: "Halden Vey paid three extra seconds into the observatory ledger for this deposit.",
    modelId: "seedance-2.5-extend",
  },
  {
    accession: "GRM-010",
    shelf: "NORTH INDEX ROTUNDA",
    district: "aevum",
    keeper: "halden",
    title: "CHRONOMETER DRIFT AT PLATEAU FOUR",
    status: "warm-draft",
    temperature: "37.4°C · STILL WARM",
    promptTrace:
      "Continuous camera orbit around a tall astronomical mast while star trails arc across the oculus and lantern smoke rises unhurriedly.",
    keeperNote: "Cross-referenced between Aevum's escapement log and Grimoire's rotunda index.",
    modelId: "seedance-2.5-extend",
  },
  {
    accession: "GRM-011",
    shelf: "WEST NEAR-MISS FOLIOS",
    district: "grimoire",
    keeper: "vesper",
    title: "MARGINALIA ON AN ABANDONED CINEMA DRAFT",
    status: "near-miss",
    temperature: "35.0°C · WARM MARGIN",
    promptTrace:
      "High-elevation view from Grimoire's northern plateau looking south across all six stepped districts of Aphelion under silver fog.",
    keeperNote: "Vesper shelved this draft beside her reading spectacles; the ink never cooled.",
    modelId: "soul-cinema",
  },
  {
    accession: "GRM-012",
    shelf: "NORTH INDEX ROTUNDA",
    district: "grimoire",
    keeper: "vesper",
    title: "THE GENERAL ACCESSION REGISTER OF APHELION",
    status: "preserved-trace",
    temperature: "39.4°C · FEVER WARM",
    promptTrace:
      "Inside the Living Archive rotunda: towering circular shelves of glowing vellum folios surrounding a brass index desk, cinema grade.",
    keeperNote: "Vesper's master index linking all six districts' keepers, laws, and witnessed works.",
    modelId: "soul-cinema",
  },
] as const;

/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 12 — THE WALK: FIELD WAYSTONES & ON-FOOT CORRIDOR INSCRIPTIONS.
 *
 * Moving with W/A/S/D or arrow keys across Aphelion now has eight authored walkable landmarks
 * (`WAYSTONES`, `WST-01`..`WST-08`) set along the threshold approach, the Crossroads meridian,
 * and the six sloped district causeways. Walking within reach of a waystone (`11` units) or
 * clicking its 3D obelisk attunes the stone, reveals its carved field inscription and keeper
 * note, and unlocks a site-specific field prompt trace that can be cast directly in the
 * Creation Workbench.
 * ------------------------------------------------------------------------------------------- */

export type Waystone = {
  id: string;
  code: string;
  title: string;
  corridor: string;
  district: DistrictLore["id"];
  keeper: Npc["id"];
  x: number;
  z: number;
  tint: number;
  inscription: string;
  fieldNote: string;
  promptTrace: string;
  modelId: string;
};

export const WAYSTONES: readonly Waystone[] = [
  {
    id: "threshold-lantern",
    code: "WST-01",
    title: "THE FIRST-STEP LANTERN STONE",
    corridor: "THRESHOLD SOUTH APPROACH · GATEHOUSE STEP",
    district: "threshold",
    keeper: "hollow",
    x: 14,
    z: -2,
    tint: 0xd0d6e2,
    inscription:
      "Every flight lands in the same posture; only the walker who crosses the dark pavement on foot learns how far the Gatehouse stands from the First Portrait.",
    fieldNote: "Hollow chalks the first step here at dusk so newcomers test the weight of the stone under their boots.",
    promptTrace:
      "Low-angle nocturnal walk across wet obsidian flagstones toward a twin-pylon gatehouse and glowing bronze guardian statue under silver mist.",
    modelId: "rp-wan26-image",
  },
  {
    id: "anima-causeway",
    code: "WST-02",
    title: "THE LIKENESS BENCHMARK",
    corridor: "ANIMA CAUSEWAY FOOT · FIRST PORTRAIT LANTERN",
    district: "anima",
    keeper: "sable",
    x: 12.6,
    z: -9.1,
    tint: 0xf3e7c4,
    inscription:
      "Pause twenty paces southeast of the Image Sanctum: from this angle the doorway frames the central oculus before a single face is named.",
    fieldNote: "Sable Ives Sight-Setter mark: align the subject's collarbone with the bronze doorway lintel.",
    promptTrace:
      "Chiaroscuro portrait framed through a carved obsidian archway looking into a candlelit circular rotunda, warm gold rim light on skin and linen.",
    modelId: "rp-wan26-image",
  },
  {
    id: "crossroads-meridian",
    code: "WST-03",
    title: "THE SIX-CAUSEWAY GNOMON",
    corridor: "CROSSROADS MERIDIAN · COMPASS ROTUNDA FLOOR",
    district: "crossroads",
    keeper: "wren",
    x: 0,
    z: -54,
    tint: 0xe8d5a5,
    inscription:
      "Stand on the brass meridian ring and look outward: six causeways climb from zero datum to eight metres of elevation, split by four sunken chasms.",
    fieldNote: "Wren of the Crossroads re-cuts the meridian notches whenever a walker brings back all six district rumours.",
    promptTrace:
      "Wide architectural panorama from the centre of a sunken brass compass rotunda at night, six illuminated stone causeways radiating toward stepped plateaus.",
    modelId: "soul-cinema",
  },
  {
    id: "nocturne-ramp",
    code: "WST-04",
    title: "THE TWENTY-FOURTH FRAME MARKER",
    corridor: "NOCTURNE EAST CAUSEWAY · LANTERN SPLICE RAMP",
    district: "nocturne",
    keeper: "moth",
    x: 52.6,
    z: -38.1,
    tint: 0xc9a36a,
    inscription:
      "Halfway up the eastern ramp the air warms by two degrees from the projection vents; if your shadow overtakes your step, slow the shutter.",
    fieldNote: "Moth placed this marker where the causeway slope matches a 35mm dolly track gradient.",
    promptTrace:
      "Slow tracking shot ascending a rain-slick stone causeway toward a glowing cinema colonnade, amber lantern reflections rippling in dark puddles.",
    modelId: "rp-wan26-video",
  },
  {
    id: "eidolon-step",
    code: "WST-05",
    title: "THE PENDULUM PACE STONE",
    corridor: "EIDOLON WEST CAUSEWAY · CADENCE MARKER",
    district: "eidolon",
    keeper: "cinder",
    x: -27.4,
    z: -38.1,
    tint: 0x9ec5d6,
    inscription:
      "Walk this ramp at one hundred and eight beats per minute and the bronze chimes inside the Motion Chamber answer before you cross the threshold.",
    fieldNote: "Cinder tuned the hollow core of this obelisk to resonate with a steady walking stride.",
    promptTrace:
      "Dancer ascending a dark stone ramp in fluid slow motion while trailing ribbons of pale cyan light around a ringed pavilion.",
    modelId: "rp-kling26-motion",
  },
  {
    id: "phantasm-overlook",
    code: "WST-06",
    title: "THE EAST ESCARPMENT ASSAY STONE",
    corridor: "PHANTASM CAUSEWAY OVERLOOK · EAST CHASM RIM",
    district: "phantasm",
    keeper: "iris",
    x: 70.6,
    z: -86.1,
    tint: 0xd99bb8,
    inscription:
      "East of this plinth the city floor drops into the Escarpment Chasm; what cannot bear transmutation is cast into the mist below.",
    fieldNote: "Iris Vane tests violet glass plates against the rising chasm vapour at this overlook.",
    promptTrace:
      "Transform the jagged obsidian cliffside above a glowing violet chasm into intricate filigree brass balconies under a starlit sky.",
    modelId: "rp-qwen-edit",
  },
  {
    id: "aevum-overlook",
    code: "WST-07",
    title: "THE SPINE WELL CHRONOMETER PLINTH",
    corridor: "AEVUM CAUSEWAY OVERLOOK · SPINE WELL MERIDIAN",
    district: "aevum",
    keeper: "halden",
    x: -45.4,
    z: -86.1,
    tint: 0x8fd1b8,
    inscription:
      "Between Aevum's ramp and the Spine Well, the echoes arrive half a second late; listen to the water below before climbing to the Observatory.",
    fieldNote: "Halden Vey checks his pocket chronometer against the Spine Well acoustic return every fourth hour.",
    promptTrace:
      "Extend the moment as pale emerald mist rises from a circular abyss beside a stepped stone causeway and suspended brass pendulums.",
    modelId: "seedance-2.5-extend",
  },
  {
    id: "grimoire-ascent",
    code: "WST-08",
    title: "THE NORTHERN ASCENT COLOPHON",
    corridor: "GRIMOIRE HIGH CAUSEWAY · ARCHIVE ASCENT STONE",
    district: "grimoire",
    keeper: "vesper",
    x: 12.6,
    z: -114.1,
    tint: 0xe6dec8,
    inscription:
      "Highest of the eight field stones: look back south from this ramp and all seven lower lights of Aphelion align like lines on a folio page.",
    fieldNote: "Vesper signs the walker's margin when all eight field waystones have been attuned on foot.",
    promptTrace:
      "Sweeping nocturnal view from a high stone causeway looking back across an entire obsidian city of glowing rotundas and lantern ramps.",
    modelId: "soul-cinema",
  },
] as const;

export const WAYSTONE_BY_ID = new Map(WAYSTONES.map((w) => [w.id, w]));

/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 13 — INTER-DISTRICT COURIER / PROCESSION HANDOFFS BETWEEN THE 16 RESIDENTS.
 *
 * All 16 residents of Aphelion (8 district keepers + 8 fellows across the 6 tool districts and
 * 2 standing districts) participate in 8 recurring courier relays (`CRL-01`..`CRL-08`). Each
 * relay pairs a unique sender and a unique receiver across adjacent districts, meeting at a
 * walkable causeway/corridor rendezvous point (`isStandingWall === false`, `basinAt === null`)
 * to hand off an authored studio artifact and prompt trace.
 * ------------------------------------------------------------------------------------------- */

export type CourierRelay = {
  id: string;
  code: string;
  title: string;
  fromDistrict: DistrictLore["id"];
  toDistrict: DistrictLore["id"];
  sender: string;
  receiver: string;
  rendezvous: Pt;
  corridor: string;
  artifact: string;
  dispatchNote: string;
  promptTrace: string;
  modelId: string;
  tint: number;
  periodSeconds: number;
};

export const COURIER_RELAYS: readonly CourierRelay[] = [
  {
    id: "threshold-to-anima",
    code: "CRL-01",
    title: "THE THRESHOLD LANTERN RELAY",
    fromDistrict: "threshold",
    toDistrict: "anima",
    sender: "nyx",
    receiver: "sable",
    rendezvous: { x: 10.0, z: -4.0 },
    corridor: "THRESHOLD GATEHOUSE → ANIMA SOUTH CAUSEWAY",
    artifact: "THE UNSEALED LANTERN GLASS",
    dispatchNote:
      "Nyx Ward carries unexposed obsidian lantern plates from the Gatehouse arch to Sable Ives at the foot of Anima's south approach.",
    promptTrace:
      "Two cloaked figures exchanging a glowing amber lantern case on a rain-slick obsidian causeway beneath twin stone pylons at night.",
    modelId: "rp-wan26-image",
    tint: 0xd8c3a5,
    periodSeconds: 36,
  },
  {
    id: "anima-to-crossroads",
    code: "CRL-02",
    title: "THE SILVER COLLODION PROCESSION",
    fromDistrict: "anima",
    toDistrict: "crossroads",
    sender: "lyra",
    receiver: "wren",
    rendezvous: { x: 0.0, z: -51.5 },
    corridor: "ANIMA GALLERY → CROSSROADS COMPASS ROTUNDA",
    artifact: "THE SILVER COLLODION PROOF",
    dispatchNote:
      "Lyra Voss brings wet-plate portrait proofs down from Anima's oculus gallery to Wren at the Crossroads meridian ring for city-wide indexing.",
    promptTrace:
      "Editorial portrait of two archivists inspecting a luminous silver glass negative beside a brass compass rose sunken into black stone.",
    modelId: "soul-2.0",
    tint: 0xe6cfa8,
    periodSeconds: 40,
  },
  {
    id: "crossroads-to-nocturne",
    code: "CRL-03",
    title: "THE MERIDIAN WORKPRINT HANDOFF",
    fromDistrict: "crossroads",
    toDistrict: "nocturne",
    sender: "cassia",
    receiver: "moth",
    rendezvous: { x: 22.0, z: -43.0 },
    corridor: "CROSSROADS EAST SPUR → NOCTURNE RAMP",
    artifact: "THE MERIDIAN WORKPRINT REEL",
    dispatchNote:
      "Cassia Vane paces the east causeway spur to hand Moth the freshly spliced meridian workprint before Nocturne's midnight projection.",
    promptTrace:
      "Tracking shot along a torchlit stone causeway as a courier hands a brass 35mm film canister to a projectionist in a velvet cloak.",
    modelId: "rp-wan26-video",
    tint: 0xc9a882,
    periodSeconds: 44,
  },
  {
    id: "threshold-to-eidolon",
    code: "CRL-04",
    title: "THE CADENCE METRONOME RELAY",
    fromDistrict: "threshold",
    toDistrict: "eidolon",
    sender: "hollow",
    receiver: "cinder",
    rendezvous: { x: -18.0, z: -43.0 },
    corridor: "WEST CAUSEWAY → EIDOLON STEPPED RAMP",
    artifact: "THE BRONZE METRONOME CYLINDER",
    dispatchNote:
      "Hollow steps out from the Threshold lintel along the west spur to pass Brother Cinder a pinned bronze cylinder scored with walking cadences.",
    promptTrace:
      "Choreographed handoff of a spinning bronze chime cylinder between two robed figures on a stepped obsidian ramp in slow motion.",
    modelId: "rp-kling26-motion",
    tint: 0x9ec5d6,
    periodSeconds: 48,
  },
  {
    id: "nocturne-to-phantasm",
    code: "CRL-05",
    title: "THE ESCARPMENT HALIDE COURIER",
    fromDistrict: "nocturne",
    toDistrict: "phantasm",
    sender: "sorrel",
    receiver: "iris",
    rendezvous: { x: 48.0, z: -79.0 },
    corridor: "NOCTURNE TERRACE → PHANTASM ESCARPMENT RAMP",
    artifact: "THE VIOLET SILVER HALIDE STRIP",
    dispatchNote:
      "Sorrel Kane climbs the eastern escarpment corridor above the chasm mist to deliver unfixed Nocturne frames for Iris Vane's transmutation bath.",
    promptTrace:
      "Transmute a dark basalt bridge above a glowing violet chasm into a luminous glass causeway where two alchemists exchange a prism.",
    modelId: "rp-qwen-edit",
    tint: 0xd99bb8,
    periodSeconds: 52,
  },
  {
    id: "eidolon-to-aevum",
    code: "CRL-06",
    title: "THE SPINE-WELL ESCAPEMENT RELAY",
    fromDistrict: "eidolon",
    toDistrict: "aevum",
    sender: "tarn",
    receiver: "halden",
    rendezvous: { x: -48.0, z: -79.0 },
    corridor: "EIDOLON COLONNADE → AEVUM SPINE RAMP",
    artifact: "THE PENDULUM ESCAPEMENT WIRE",
    dispatchNote:
      "Sister Tarn carries calibrated torsion wire past the Spine Well meridian so Halden Vey can lock Aevum's long-exposure pendulums to Eidolon's beat.",
    promptTrace:
      "Seamless time-extended shot of two figures meeting beside a misty circular abyss while suspended brass pendulums swing in unison.",
    modelId: "seedance-2.5-extend",
    tint: 0x8fd1b8,
    periodSeconds: 56,
  },
  {
    id: "phantasm-to-grimoire",
    code: "CRL-07",
    title: "THE HIGH ARCHIVE ASSAY PROCESSION",
    fromDistrict: "phantasm",
    toDistrict: "grimoire",
    sender: "pell",
    receiver: "vesper",
    rendezvous: { x: 30.0, z: -116.0 },
    corridor: "PHANTASM LAB → GRIMOIRE HIGH ASCENT",
    artifact: "THE TRANSMUTED ASSAY FOLIO",
    dispatchNote:
      "Pell Glass ascends from the eastern transmutation tables to hand Vesper Quill the sealed violet assay leaves for shelving in the Grimoire.",
    promptTrace:
      "Cinematic crane shot up a monumental obsidian staircase as an apprentice presents a glowing gold-leaf folio to the master archivist.",
    modelId: "soul-cinema",
    tint: 0xd4b483,
    periodSeconds: 60,
  },
  {
    id: "aevum-to-grimoire",
    code: "CRL-08",
    title: "THE CHRONOMETER COLOPHON RELAY",
    fromDistrict: "aevum",
    toDistrict: "grimoire",
    sender: "orin",
    receiver: "kestrel",
    rendezvous: { x: -30.0, z: -116.0 },
    corridor: "AEVUM OBSERVATORY → GRIMOIRE COLOPHON STEP",
    artifact: "THE LONG-ARC CHRONOMETER SEAL",
    dispatchNote:
      "Orin Thale brings the stamped fourth-hour chronometer wax seal from Aevum's north dial to Kestrel Vane at the foot of the Grimoire colophon ramp.",
    promptTrace:
      "Nocturnal wide shot of two scribes meeting beneath a towering stone oculus to stamp a wax chronometer seal onto an illuminated manuscript.",
    modelId: "soul-cinema",
    tint: 0xc2d1e0,
    periodSeconds: 64,
  },
] as const;

export const COURIER_RELAY_BY_ID = new Map(COURIER_RELAYS.map((r) => [r.id, r]));

export const COURIER_TOTAL = COURIER_RELAYS.length;

// ─────────────────────────────────────────────────────────────────────────────
// WORLD SLICE 14 — THE FIRMAMENT: 8 District Constellations & Harmonic Roots
// ─────────────────────────────────────────────────────────────────────────────
// Each of the 8 districts (the 2 standing places + 6 tool districts) is crowned
// high in the night vault (y = 39..52) by an authored constellation of 4–5 named
// stars linked by geometric star-lines, paired with a harmonic root frequency
// (Hz) that drives the procedural WebAudio chime synthesizer.

export type ConstellationStar = {
  id: string;
  name: string;
  dx: number;
  dy: number;
  dz: number;
  magnitude: number;
};

export type DistrictConstellation = {
  id: string;
  code: string;
  title: string;
  district: string;
  keeper: string;
  zenith: { x: number; y: number; z: number };
  azimuthLabel: string;
  stars: readonly ConstellationStar[];
  edges: readonly (readonly [number, number])[];
  lore: string;
  promptTrace: string;
  modelId: string;
  tint: number;
  rootHz: number;
};

export const CONSTELLATIONS: readonly DistrictConstellation[] = [
  {
    id: "constellation-threshold",
    code: "CST-01",
    title: "THE GATEKEEPER'S KEY",
    district: "threshold",
    keeper: "hollow",
    zenith: { x: 12, y: 39, z: 14 },
    azimuthLabel: "SOUTH GATE ZENITH",
    stars: [
      { id: "cst01-bow", name: "LIMEN PRIME", dx: 0, dy: 2.4, dz: -3.2, magnitude: 1.3 },
      { id: "cst01-collar", name: "WARDPOST", dx: -2.4, dy: 0.8, dz: 0, magnitude: 1.0 },
      { id: "cst01-shaft", name: "THRESHOLD BIT", dx: 2.4, dy: 0.8, dz: 0, magnitude: 1.0 },
      { id: "cst01-tooth", name: "KEYWARD", dx: 0, dy: -1.8, dz: 3.4, magnitude: 1.2 },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 3],
    ],
    lore: "Four pale silver stars hang above the southern lintel in the shape of a split ward-key; Hollow says the gate only opens while Limen Prime stands clear of mist.",
    promptTrace:
      "Monumental obsidian gatehouse at night beneath a glowing four-star silver key constellation, volumetric moonlight and wet stone reflections.",
    modelId: "kie-nano-banana-2",
    tint: 0xd8e2f0,
    rootHz: 220.0,
  },
  {
    id: "constellation-crossroads",
    code: "CST-02",
    title: "THE EIGHT-WIND COMPASS",
    district: "crossroads",
    keeper: "wren",
    zenith: { x: 0, y: 41, z: -55 },
    azimuthLabel: "SPINE MERIDIAN ZENITH",
    stars: [
      { id: "cst02-hub", name: "AXIS MUNDI", dx: 0, dy: 2.6, dz: 0, magnitude: 1.45 },
      { id: "cst02-north", name: "BOREAL SPUR", dx: 0, dy: 0.6, dz: -4.8, magnitude: 1.1 },
      { id: "cst02-east", name: "LEVANTINE", dx: 4.8, dy: 0.6, dz: 0, magnitude: 1.05 },
      { id: "cst02-south", name: "AUSTRO", dx: 0, dy: 0.6, dz: 4.8, magnitude: 1.05 },
      { id: "cst02-west", name: "PONENTE", dx: -4.8, dy: 0.6, dz: 0, magnitude: 1.1 },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
      [1, 2],
      [3, 4],
    ],
    lore: "Five amber stars cross directly above the central rotunda; Wren sightings align the brass sundial gnomon to Axis Mundi before any courier departs.",
    promptTrace:
      "Wide architectural view of a circular stone compass plaza under a radiant five-star cross constellation in a pitch-black sky.",
    modelId: "kie-seedream-5-flash",
    tint: 0xe6cfa8,
    rootHz: 246.94,
  },
  {
    id: "constellation-anima",
    code: "CST-03",
    title: "THE LANTERN LOOM",
    district: "anima",
    keeper: "sable",
    zenith: { x: -42, y: 42, z: -28 },
    azimuthLabel: "WEST TERRACE VAULT",
    stars: [
      { id: "cst03-crown", name: "FILAMENT", dx: 0, dy: 2.5, dz: -3.6, magnitude: 1.35 },
      { id: "cst03-left", name: "WARP BEAM", dx: -3.8, dy: 0.5, dz: -0.5, magnitude: 1.0 },
      { id: "cst03-right", name: "WEFT SHUTTLE", dx: 3.8, dy: 0.5, dz: -0.5, magnitude: 1.0 },
      { id: "cst03-hearth", name: "EMBER WICK", dx: 0, dy: -1.4, dz: 3.8, magnitude: 1.25 },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
      [2, 3],
    ],
    lore: "Above Anima's warm gallery oculus hangs the Lantern Loom; Sable Ives tunes her first-impression plates when Ember Wick crosses the western meridian.",
    promptTrace:
      "Editorial fashion portrait in an obsidian courtyard illuminated by a golden diamond constellation overhead, crisp rim light and warm brass lanterns.",
    modelId: "kie-nano-banana-pro",
    tint: 0xf0c987,
    rootHz: 261.63,
  },
  {
    id: "constellation-nocturne",
    code: "CST-04",
    title: "THE OBSIDIAN CRESCENT",
    district: "nocturne",
    keeper: "moth",
    zenith: { x: 42, y: 43, z: -28 },
    azimuthLabel: "EAST TERRACE VAULT",
    stars: [
      { id: "cst04-horn1", name: "VESPER HORN", dx: -4.2, dy: 2.2, dz: -2.8, magnitude: 1.2 },
      { id: "cst04-arc1", name: "SHUTTER STAR", dx: -1.5, dy: 0.9, dz: 1.4, magnitude: 1.05 },
      { id: "cst04-arc2", name: "SILVER BATH", dx: 1.8, dy: 0.9, dz: 1.6, magnitude: 1.1 },
      { id: "cst04-horn2", name: "NOCTIS APEX", dx: 4.4, dy: 2.4, dz: -2.4, magnitude: 1.35 },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
    ],
    lore: "A curved bow of four blue-silver stars crowns the eastern cinema terrace; Moth counts twenty-four heartbeats along the arc to pace a nocturnal reel.",
    promptTrace:
      "Tracking nocturnal cinema shot across a rain-slicked basalt terrace beneath a glowing blue crescent star constellation.",
    modelId: "wan22-i2v-a14b",
    tint: 0x9ab8e6,
    rootHz: 293.66,
  },
  {
    id: "constellation-eidolon",
    code: "CST-05",
    title: "THE MIRROR TWIN",
    district: "eidolon",
    keeper: "cinder",
    zenith: { x: -54, y: 45, z: -88 },
    azimuthLabel: "NORTH-WEST COLONNADE VAULT",
    stars: [
      { id: "cst05-alpha", name: "CASTOR LIKENESS", dx: -3.6, dy: 2.3, dz: -2.5, magnitude: 1.3 },
      { id: "cst05-beta", name: "POLLUX DOUBLE", dx: 3.6, dy: 2.3, dz: -2.5, magnitude: 1.3 },
      { id: "cst05-bridge", name: "SPECULUM", dx: 0, dy: 0.6, dz: 0, magnitude: 1.15 },
      { id: "cst05-left", name: "VOW LEFT", dx: -3.2, dy: -1.2, dz: 3.0, magnitude: 1.0 },
      { id: "cst05-right", name: "VOW RIGHT", dx: 3.2, dy: -1.2, dz: 3.0, magnitude: 1.0 },
    ],
    edges: [
      [0, 2],
      [1, 2],
      [2, 3],
      [2, 4],
      [0, 1],
    ],
    lore: "Two matched twin stars flank a central mirror node above Eidolon; Brother Cinder swears a likeness only holds when both twins reflect in the central basin.",
    promptTrace:
      "Symmetrical cinematic portrait of a character standing between obsidian columns under a twin-star mirror constellation, exact identity continuity.",
    modelId: "rp-flux-kontext",
    tint: 0x9ec5d6,
    rootHz: 329.63,
  },
  {
    id: "constellation-phantasm",
    code: "CST-06",
    title: "THE ALCHEMIST'S PRISM",
    district: "phantasm",
    keeper: "iris",
    zenith: { x: 54, y: 46, z: -88 },
    azimuthLabel: "NORTH-EAST ESCARPMENT VAULT",
    stars: [
      { id: "cst06-apex", name: "REFRACTOR", dx: 0, dy: 2.8, dz: -3.4, magnitude: 1.35 },
      { id: "cst06-west", name: "VIOLET RAY", dx: -4.0, dy: 0.2, dz: 2.2, magnitude: 1.1 },
      { id: "cst06-east", name: "GOLD SPECTRUM", dx: 4.0, dy: 0.2, dz: 2.2, magnitude: 1.1 },
      { id: "cst06-core", name: "TRANSMUTE", dx: 0, dy: 1.0, dz: 0.4, magnitude: 1.2 },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 0],
      [0, 3],
      [1, 3],
      [2, 3],
    ],
    lore: "A rose-violet prism of four stars hangs above Phantasm's escarpment tables; Iris Vane uses its zenith angle to split existing stone into spun glass.",
    promptTrace:
      "Surreal architectural transmutation of basalt arches into glowing amethyst glass beneath a triangular prism constellation in the night sky.",
    modelId: "rp-qwen-edit",
    tint: 0xd99bb8,
    rootHz: 349.23,
  },
  {
    id: "constellation-aevum",
    code: "CST-07",
    title: "THE LONG PENDULUM",
    district: "aevum",
    keeper: "halden",
    zenith: { x: 0, y: 49, z: -130 },
    azimuthLabel: "HIGH SPINE OBSERVATORY VAULT",
    stars: [
      { id: "cst07-pivot", name: "FULCRUM", dx: 0, dy: 3.2, dz: -3.8, magnitude: 1.4 },
      { id: "cst07-rod", name: "ESCAPEMENT", dx: 0, dy: 1.1, dz: -0.4, magnitude: 1.1 },
      { id: "cst07-bob", name: "CHRONOS BOB", dx: 0, dy: -1.4, dz: 3.2, magnitude: 1.35 },
      { id: "cst07-west", name: "SWING WEST", dx: -4.2, dy: -0.8, dz: 2.4, magnitude: 1.0 },
      { id: "cst07-east", name: "SWING EAST", dx: 4.2, dy: -0.8, dz: 2.4, magnitude: 1.0 },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [3, 2],
      [2, 4],
    ],
    lore: "Five sea-green stars trace a swinging pendulum directly above Aevum's high observatory; Halden Vey and Orin Thale measure every long-arc reel against its beat.",
    promptTrace:
      "Long-exposure astronomical observatory at night with brass armillary spheres aligned to a glowing green pendulum constellation overhead.",
    modelId: "seedance-2.5-extend",
    tint: 0x8fd1b8,
    rootHz: 392.0,
  },
  {
    id: "constellation-grimoire",
    code: "CST-08",
    title: "THE OPEN FOLIO",
    district: "grimoire",
    keeper: "vesper",
    zenith: { x: 0, y: 52, z: -165 },
    azimuthLabel: "NORTH CROWN ARCHIVE VAULT",
    stars: [
      { id: "cst08-spineTop", name: "COLOPHON CROWN", dx: 0, dy: 2.8, dz: -2.4, magnitude: 1.45 },
      { id: "cst08-spineBot", name: "BINDING CORD", dx: 0, dy: -1.0, dz: 2.4, magnitude: 1.2 },
      { id: "cst08-verso", name: "VERSO LEAF", dx: -4.6, dy: 1.2, dz: 0, magnitude: 1.15 },
      { id: "cst08-recto", name: "RECTO LEAF", dx: 4.6, dy: 1.2, dz: 0, magnitude: 1.15 },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 2],
      [0, 3],
      [1, 3],
    ],
    lore: "At the highest northern vault above Grimoire shines the Open Folio; Vesper Quill says every work that survives the night is written between Verso Leaf and Recto Leaf.",
    promptTrace:
      "Grand circular nocturnal archive library under an open sky oculus framing a golden four-star open-book constellation.",
    modelId: "soul-cinema",
    tint: 0xd4b483,
    rootHz: 440.0,
  },
] as const;

export const CONSTELLATION_BY_ID = new Map(CONSTELLATIONS.map((c) => [c.id, c]));
export const CONSTELLATION_BY_DISTRICT = new Map(CONSTELLATIONS.map((c) => [c.district, c]));
export const CONSTELLATION_TOTAL = CONSTELLATIONS.length;


/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 15 — ATMOSPHERE TIDES & GUIDED MULTI-STOP PILGRIMAGE ITINERARIES ACROSS APHELION.
 *
 * Every one of the 8 districts (`threshold`, `crossroads`, `anima`, `nocturne`, `eidolon`,
 * `phantasm`, `aevum`, `grimoire`) has a canonical weather and tide atmosphere state (`WTH-01`..
 * `WTH-08`) keyed to its plateau elevation (`0.0 m` at the southern threshold up to `8.0 m` at
 * Grimoire's northern crown) across four signature phenomena:
 *  - `obsidian-rain` (low basalt rain & warm lantern drizzle at 0..2 m),
 *  - `chasm-mist` (rising rotunda vapour & silver-bath terrace fog at 0..2 m),
 *  - `eclipse-corona` (twin-speculum & prismatic corona halos across the 4 m middle escarpments),
 *  - `silver-aurora` (high-altitude silver-halide aurora ribbons crowning the 6..8 m northern vaults).
 *
 * Four guided multi-stop pilgrimage itineraries (`PLG-01`..`PLG-04`, 4 stops each = 16 stops total)
 * lead visitors across all 8 districts, linking keepers, constellations, and atmosphere tides.
 * ------------------------------------------------------------------------------------------- */

export type AtmospherePhenomenon =
  | "obsidian-rain"
  | "chasm-mist"
  | "eclipse-corona"
  | "silver-aurora";

export type DistrictWeatherState = {
  id: string;
  code: string;
  title: string;
  district: string;
  keeper: string;
  phenomenon: AtmospherePhenomenon;
  elevation: number;
  tidePhase: string;
  tideOffsetM: number;
  fogDensity: number;
  canopyY: number;
  particleCount: number;
  lore: string;
  promptTrace: string;
  modelId: string;
  tint: number;
};

export const WEATHER_STATES: readonly DistrictWeatherState[] = [
  {
    id: "weather-threshold",
    code: "WTH-01",
    title: "GATEFALL OBSIDIAN RAIN",
    district: "threshold",
    keeper: "hollow",
    phenomenon: "obsidian-rain",
    elevation: 0,
    tidePhase: "SLACK GATE TIDE · +0.0M",
    tideOffsetM: 0.0,
    fogDensity: 0.0085,
    canopyY: 15,
    particleCount: 18,
    lore: "Warm obsidian rain beads along the southern horn-gate lintels at sea level; Master Hollow reads the first drop-rings on the bronze threshold plate before admitting a traveller.",
    promptTrace:
      "Cinematic night entrance through a monumental obsidian gate during warm silver rain, wet basalt reflections and amber brazier glow.",
    modelId: "kie-nano-banana-2",
    tint: 0x7ea4c8,
  },
  {
    id: "weather-crossroads",
    code: "WTH-02",
    title: "ROTUNDA CHASM MIST",
    district: "crossroads",
    keeper: "nyx",
    phenomenon: "chasm-mist",
    elevation: 0,
    tidePhase: "LOW BASIN TIDE · -3.2M CHASM",
    tideOffsetM: -0.4,
    fogDensity: 0.0095,
    canopyY: 14,
    particleCount: 20,
    lore: "Cool chasm mist breathes upward from the -3.2 m sunken rotunda basin at the eight-spoke crossroads; Nyx Calder watches the vapour coil around the compass needle.",
    promptTrace:
      "Sunken basalt rotunda plaza at night wreathed in rising silver chasm mist, eight glowing stone causeways radiating into the dark.",
    modelId: "kie-seedream-5-flash",
    tint: 0x9ab0c7,
  },
  {
    id: "weather-anima",
    code: "WTH-03",
    title: "WARM HEARTH DRIZZLE",
    district: "anima",
    keeper: "sable",
    phenomenon: "obsidian-rain",
    elevation: 0,
    tidePhase: "RISING WEST TIDE · +2.0M",
    tideOffsetM: 0.35,
    fogDensity: 0.0072,
    canopyY: 17,
    particleCount: 18,
    lore: "At +2.0 m on the western terrace, fine amber-lit drizzle falls through Anima's open oculus and steams against the warm hearthstone while Sable Ives hangs fresh portrait plates.",
    promptTrace:
      "Intimate portrait courtyard on a rain-glossed basalt terrace at +2m elevation, warm golden lantern steam meeting fine nocturnal rain.",
    modelId: "kie-nano-banana-pro",
    tint: 0xe6be8a,
  },
  {
    id: "weather-nocturne",
    code: "WTH-04",
    title: "SILVER-BATH NOCTURNE FOG",
    district: "nocturne",
    keeper: "moth",
    phenomenon: "chasm-mist",
    elevation: 1.8,
    tidePhase: "FLOOD TERRACE TIDE · +2.0M",
    tideOffsetM: 0.5,
    fogDensity: 0.0088,
    canopyY: 17.5,
    particleCount: 20,
    lore: "Flood-tide vapour drifts across Nocturne's +2.0 m eastern motion stages like a darkroom silver bath; Moth projects twenty-four-frame shadow reels directly through the suspended mist.",
    promptTrace:
      "Nocturnal outdoor cinema terrace shrouded in luminous blue-silver darkroom fog, projector beams cutting through drifting mist.",
    modelId: "wan22-i2v-a14b",
    tint: 0x8fb3de,
  },
  {
    id: "weather-eidolon",
    code: "WTH-05",
    title: "TWIN-SPECULUM ECLIPSE CORONA",
    district: "eidolon",
    keeper: "cinder",
    phenomenon: "eclipse-corona",
    elevation: 2.8,
    tidePhase: "NEAP MIRROR TIDE · +4.0M",
    tideOffsetM: 0.8,
    fogDensity: 0.0064,
    canopyY: 20,
    particleCount: 20,
    lore: "Above the +4.0 m north-west colonnade, the mist thins to reveal a pale double-ringed eclipse corona; Brother Cinder aligns twin likenesses in the still neap-tide mirror basin.",
    promptTrace:
      "Symmetrical obsidian colonnade reflected in a still mirror basin beneath a glowing pale-cyan solar-eclipse corona in the night sky.",
    modelId: "rp-flux-kontext",
    tint: 0x9ec5d6,
  },
  {
    id: "weather-phantasm",
    code: "WTH-06",
    title: "PRISMATIC CORONA HALO",
    district: "phantasm",
    keeper: "iris",
    phenomenon: "eclipse-corona",
    elevation: 4.4,
    tidePhase: "CREST ESCARPMENT TIDE · +4.0M",
    tideOffsetM: 0.95,
    fogDensity: 0.0062,
    canopyY: 20.5,
    particleCount: 20,
    lore: "At +4.0 m on the north-east escarpment, an eclipse halo refracts into rose and gold arcs across Phantasm's transmutation tables as Iris Vane bends light through spun basalt glass.",
    promptTrace:
      "High basalt escarpment workshop under a violet-gold prismatic eclipse corona halo, refracted light beams splitting through crystal lenses.",
    modelId: "rp-qwen-edit",
    tint: 0xd99bb8,
  },
  {
    id: "weather-aevum",
    code: "WTH-07",
    title: "PENDULUM SILVER-HALIDE AURORA",
    district: "aevum",
    keeper: "halden",
    phenomenon: "silver-aurora",
    elevation: 6.0,
    tidePhase: "SPRING ZENITH TIDE · +6.0M",
    tideOffsetM: 1.25,
    fogDensity: 0.0052,
    canopyY: 24,
    particleCount: 22,
    lore: "Six metres above the threshold, Aevum's observatory pierces the lower cloud deck into sea-green silver-halide aurora ribbons that pulse in time with Halden Vey's long pendulum.",
    promptTrace:
      "High-altitude brass observatory terrace at +6m beneath sweeping sea-green silver-halide aurora curtains and crisp starlight.",
    modelId: "seedance-2.5-extend",
    tint: 0x8fd1b8,
  },
  {
    id: "weather-grimoire",
    code: "WTH-08",
    title: "CROWN ARCHIVE HALIDE AURORA",
    district: "grimoire",
    keeper: "vesper",
    phenomenon: "silver-aurora",
    elevation: 8.0,
    tidePhase: "KING ARCHIVE TIDE · +8.0M",
    tideOffsetM: 1.6,
    fogDensity: 0.0045,
    canopyY: 27,
    particleCount: 24,
    lore: "At Aphelion's +8.0 m northern crown, the air is crystalline and thin; champagne-gold and silver-halide aurora curtains arch above Vesper Quill's open archive oculus.",
    promptTrace:
      "Monumental circular stone archive at +8m elevation crowned by shimmering champagne-gold and silver-halide aurora ribbons in a clear night sky.",
    modelId: "soul-cinema",
    tint: 0xd4b483,
  },
] as const;

export const WEATHER_BY_ID = new Map(WEATHER_STATES.map((w) => [w.id, w]));
export const WEATHER_BY_DISTRICT = new Map(WEATHER_STATES.map((w) => [w.district, w]));
export const WEATHER_TOTAL = WEATHER_STATES.length;

export type PilgrimageStop = {
  id: string;
  order: number;
  title: string;
  district: string;
  keeper: string;
  weatherId: string;
  constellationId: string;
  x: number;
  z: number;
  reflection: string;
};

export type PilgrimageItinerary = {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  guide: string;
  phenomenon: AtmospherePhenomenon;
  lore: string;
  promptTrace: string;
  modelId: string;
  tint: number;
  stops: readonly PilgrimageStop[];
};

export const PILGRIMAGES: readonly PilgrimageItinerary[] = [
  {
    id: "pilgrimage-lantern-threshold",
    code: "PLG-01",
    title: "THE LANTERN & THRESHOLD VIGIL",
    subtitle: "SOUTH GATE TO LOWER TERRACES (0.0M → +2.0M)",
    guide: "hollow",
    phenomenon: "obsidian-rain",
    lore: "Walk the southern arrival rites with Master Hollow: begin under Gatefall Obsidian Rain at the Threshold, descend the Crossroads mist basin, warm your hands at Anima's hearth, and witness Nocturne's first silver-bath reel.",
    promptTrace:
      "Pilgrim carrying a brass lantern along rain-slicked obsidian causeways from a monumental gate through a misty rotunda to a glowing portrait terrace.",
    modelId: "kie-nano-banana-2",
    tint: 0xe6be8a,
    stops: [
      {
        id: "plg01-stop1",
        order: 1,
        title: "HORN-GATE RAIN LINTEL",
        district: "threshold",
        keeper: "hollow",
        weatherId: "weather-threshold",
        constellationId: "constellation-threshold",
        x: 0,
        z: 10,
        reflection: "Strike the bronze gate plate in the obsidian rain and state what you came to make.",
      },
      {
        id: "plg01-stop2",
        order: 2,
        title: "SUNKEN COMPASS BASIN",
        district: "crossroads",
        keeper: "nyx",
        weatherId: "weather-crossroads",
        constellationId: "constellation-crossroads",
        x: 0,
        z: -48,
        reflection: "Stand at the -3.2 m chasm rim as eight causeway spokes divide the rising mist.",
      },
      {
        id: "plg01-stop3",
        order: 3,
        title: "HEARTH OCULUS COURT",
        district: "anima",
        keeper: "sable",
        weatherId: "weather-anima",
        constellationId: "constellation-anima",
        x: -42,
        z: -28,
        reflection: "Watch warm drizzle meet the brass hearth beneath the Lantern Loom.",
      },
      {
        id: "plg01-stop4",
        order: 4,
        title: "DARKROOM TERRACE STAGE",
        district: "nocturne",
        keeper: "moth",
        weatherId: "weather-nocturne",
        constellationId: "constellation-nocturne",
        x: 42,
        z: -28,
        reflection: "Count twenty-four heartbeats as silver-bath fog carries the nocturnal reel.",
      },
    ],
  },
  {
    id: "pilgrimage-speculum-ascent",
    code: "PLG-02",
    title: "THE SPECULUM & PRISM ASCENT",
    subtitle: "CROSSROADS TO MIDDLE ESCARPMENTS (0.0M → +4.0M)",
    guide: "cinder",
    phenomenon: "eclipse-corona",
    lore: "Ascend with Brother Cinder from the Crossroads basin through Anima's gallery to the +4.0 m twin escarpments of Eidolon and Phantasm, where the mist parts beneath the double-ringed eclipse corona.",
    promptTrace:
      "Architectural pilgrimage ascending basalt stepped causeways into a twin-columned mirror sanctuary beneath a glowing solar-eclipse corona.",
    modelId: "rp-flux-kontext",
    tint: 0x9ec5d6,
    stops: [
      {
        id: "plg02-stop1",
        order: 1,
        title: "CROSSROADS MERIDIAN RING",
        district: "crossroads",
        keeper: "nyx",
        weatherId: "weather-crossroads",
        constellationId: "constellation-crossroads",
        x: -4,
        z: -50,
        reflection: "Fix your likeness at the compass ring before climbing the northern steps.",
      },
      {
        id: "plg02-stop2",
        order: 2,
        title: "ANIMA WEST BALUSTRADE",
        district: "anima",
        keeper: "sorrel",
        weatherId: "weather-anima",
        constellationId: "constellation-anima",
        x: -44,
        z: -32,
        reflection: "Study the first portrait plate so its bone-structure endures the ascent.",
      },
      {
        id: "plg02-stop3",
        order: 3,
        title: "EIDOLON SPECULUM BASIN",
        district: "eidolon",
        keeper: "cinder",
        weatherId: "weather-eidolon",
        constellationId: "constellation-eidolon",
        x: -54,
        z: -88,
        reflection: "Verify that both twin stars reflect unbroken in the +4.0 m neap-tide mirror.",
      },
      {
        id: "plg02-stop4",
        order: 4,
        title: "PHANTASM PRISM TABLE",
        district: "phantasm",
        keeper: "iris",
        weatherId: "weather-phantasm",
        constellationId: "constellation-phantasm",
        x: 54,
        z: -88,
        reflection: "Refract the eclipse corona halo through Iris Vane's amethyst glass.",
      },
    ],
  },
  {
    id: "pilgrimage-chronicle-meridian",
    code: "PLG-03",
    title: "THE MERIDIAN PENDULUM WALK",
    subtitle: "EAST TERRACES TO HIGH OBSERVATORY (+2.0M → +8.0M)",
    guide: "halden",
    phenomenon: "silver-aurora",
    lore: "Climb the eastern and northern spine with Halden Vey: pace the shuttered stages of Nocturne and Phantasm up to Aevum's +6.0 m pendulum dome and Grimoire's +8.0 m aurora-crowned archive.",
    promptTrace:
      "Nighttime pilgrimage climbing from a misty cinema terrace to a high brass astronomical observatory under sea-green silver-halide aurora ribbons.",
    modelId: "seedance-2.5-extend",
    tint: 0x8fd1b8,
    stops: [
      {
        id: "plg03-stop1",
        order: 1,
        title: "NOCTURNE SHUTTER GATE",
        district: "nocturne",
        keeper: "moth",
        weatherId: "weather-nocturne",
        constellationId: "constellation-nocturne",
        x: 40,
        z: -30,
        reflection: "Set the opening frame cadence before leaving the +2.0 m flood-tide terrace.",
      },
      {
        id: "plg03-stop2",
        order: 2,
        title: "PHANTASM ESCARPMENT ARCH",
        district: "phantasm",
        keeper: "cassia",
        weatherId: "weather-phantasm",
        constellationId: "constellation-phantasm",
        x: 50,
        z: -90,
        reflection: "Carry the transmuted colour key across the +4.0 m eastern bridge.",
      },
      {
        id: "plg03-stop3",
        order: 3,
        title: "AEVUM PENDULUM GALLERY",
        district: "aevum",
        keeper: "halden",
        weatherId: "weather-aevum",
        constellationId: "constellation-aevum",
        x: 0,
        z: -130,
        reflection: "Match your stride to the long brass pendulum under the sea-green aurora.",
      },
      {
        id: "plg03-stop4",
        order: 4,
        title: "GRIMOIRE CROWN OCULUS",
        district: "grimoire",
        keeper: "vesper",
        weatherId: "weather-grimoire",
        constellationId: "constellation-grimoire",
        x: 0,
        z: -165,
        reflection: "Deposit the completed reel beneath the +8.0 m King Archive aurora.",
      },
    ],
  },
  {
    id: "pilgrimage-grand-aphelion",
    code: "PLG-04",
    title: "THE EIGHT-CROWN PILGRIMAGE",
    subtitle: "FULL SPINE FROM GATE TO ARCHIVE (0.0M → +8.0M)",
    guide: "vesper",
    phenomenon: "silver-aurora",
    lore: "Vesper Quill's canonical meridian procession along the full spine of Aphelion — traversing every elevation tier from the rain-washed Threshold (0.0 m) through Eidolon (+4.0 m) and Aevum (+6.0 m) to the Grimoire crown (+8.0 m).",
    promptTrace:
      "Epic nocturnal procession along an ascending obsidian city spine from a rain-lit southern gate to a golden aurora-crowned northern library.",
    modelId: "soul-cinema",
    tint: 0xd4b483,
    stops: [
      {
        id: "plg04-stop1",
        order: 1,
        title: "THRESHOLD SOUTH PLINTH",
        district: "threshold",
        keeper: "wren",
        weatherId: "weather-threshold",
        constellationId: "constellation-threshold",
        x: 4,
        z: 8,
        reflection: "Open the field ledger with Wren Vale at the 0.0 m gate.",
      },
      {
        id: "plg04-stop2",
        order: 2,
        title: "EIDOLON NORTH-WEST COLONNADE",
        district: "eidolon",
        keeper: "tarn",
        weatherId: "weather-eidolon",
        constellationId: "constellation-eidolon",
        x: -52,
        z: -86,
        reflection: "Confirm the sovereign silhouette holds steady at +4.0 m under the eclipse corona.",
      },
      {
        id: "plg04-stop3",
        order: 3,
        title: "AEVUM ASTROLABE BALCONY",
        district: "aevum",
        keeper: "orin",
        weatherId: "weather-aevum",
        constellationId: "constellation-aevum",
        x: 4,
        z: -128,
        reflection: "Sight the northern meridian stars with Orin Thale at +6.0 m.",
      },
      {
        id: "plg04-stop4",
        order: 4,
        title: "GRIMOIRE COLOPHON LECTERN",
        district: "grimoire",
        keeper: "vesper",
        weatherId: "weather-grimoire",
        constellationId: "constellation-grimoire",
        x: 0,
        z: -162,
        reflection: "Seal the night's pilgrimage between Verso Leaf and Recto Leaf at +8.0 m.",
      },
    ],
  },
] as const;

export const PILGRIMAGE_BY_ID = new Map(PILGRIMAGES.map((p) => [p.id, p]));
export const PILGRIMAGE_TOTAL = PILGRIMAGES.length;
export const PILGRIMAGE_STOP_TOTAL = PILGRIMAGES.reduce((s, p) => s + p.stops.length, 0);


/* ---------------------------------------------------------------------------------------------
 * WORLD SLICE 16 — HARMONIC RESONANCE CHAMBERS / ACOUSTIC ECHO VAULTS (`RES-01`..`RES-08`)
 * & NOCTURNAL ARTISAN GUILD COMMISSIONS (`GLD-01`..`GLD-08`, 24 STAGES ACROSS ALL 16 RESIDENTS).
 * ------------------------------------------------------------------------------------------- */

export type AcousticVaultMode =
  | "sub-bass-cistern"
  | "whispering-rotunda"
  | "parabolic-mirror"
  | "harmonic-belfry";

export type DistrictResonanceChamber = {
  id: string;
  code: string;
  title: string;
  district: string;
  keeper: string;
  acousticMode: AcousticVaultMode;
  chamberRoom: string;
  elevation: number;
  fundamentalHz: number;
  overtoneRatio: number;
  reverbDecaySec: number;
  echoOrder: number;
  lore: string;
  promptTrace: string;
  modelId: string;
  tint: number;
};

export const RESONANCE_CHAMBERS: readonly DistrictResonanceChamber[] = [
  {
    id: "resonance-threshold",
    code: "RES-01",
    title: "HORN-GATE SUB-BASS CISTERN",
    district: "threshold",
    keeper: "hollow",
    acousticMode: "sub-bass-cistern",
    chamberRoom: "SOUTH GATEHOUSE VAULT",
    elevation: 0,
    fundamentalHz: 220,
    overtoneRatio: 1.5,
    reverbDecaySec: 3.4,
    echoOrder: 4,
    lore: "Beneath the horn-carved lintel at +0.0 m, a flooded basalt cistern catches the rain-drummed step of every traveller and returns it as a four-fold 220 Hz sub-bass pedal tone.",
    promptTrace:
      "Flooded obsidian gatehouse cistern under horn arches, concentric standing-wave ripples on black water lit by warm brass lanterns, architectural nocturnal realism.",
    modelId: "rp-wan26-image",
    tint: 0xd8b46a,
  },
  {
    id: "resonance-crossroads",
    code: "RES-02",
    title: "FOUR-WIND COMPASS SOUNDING ROTUNDA",
    district: "crossroads",
    keeper: "wren",
    acousticMode: "whispering-rotunda",
    chamberRoom: "COMPASS WELL ROTUNDA",
    elevation: 0,
    fundamentalHz: 246.94,
    overtoneRatio: 1.3333,
    reverbDecaySec: 2.9,
    echoOrder: 4,
    lore: "Curved ashlar ribs around the central compass rose focus whispers from all six causeways so Wren can hear a footstep on the northern ramp before the lantern comes into sight.",
    promptTrace:
      "Circular basalt whispering rotunda with inlaid brass eight-wind compass rose, suspended acoustic bronze rings glowing in chasm mist, cinematic wide shot.",
    modelId: "rp-wan26-image",
    tint: 0x9ec5d6,
  },
  {
    id: "resonance-anima",
    code: "RES-03",
    title: "HEARTHSTONE PORTRAIT AMPHITHEATRE",
    district: "anima",
    keeper: "sable",
    acousticMode: "sub-bass-cistern",
    chamberRoom: "PORTRAIT ALCOVE ROTUNDA",
    elevation: 0,
    fundamentalHz: 261.63,
    overtoneRatio: 1.25,
    reverbDecaySec: 2.4,
    echoOrder: 3,
    lore: "Anima's recessed portrait rotunda is tuned to 261.63 Hz major-third warmth; three concentric copper-lined alcoves hold the sitter's breath steady while silverpoint dries.",
    promptTrace:
      "Intimate stone portrait amphitheatre warmed by hearth braziers, three floating copper resonance rings above wet collodion glass plates, chiaroscuro lighting.",
    modelId: "rp-wan26-image",
    tint: 0xe6be8a,
  },
  {
    id: "resonance-nocturne",
    code: "RES-04",
    title: "SILVER-HALIDE DARKROOM CISTERN",
    district: "nocturne",
    keeper: "moth",
    acousticMode: "whispering-rotunda",
    chamberRoom: "HALIDE BATH ECHO VAULT",
    elevation: 1.8,
    fundamentalHz: 293.66,
    overtoneRatio: 1.5,
    reverbDecaySec: 3.8,
    echoOrder: 5,
    lore: "At +1.8 m, five tiered slate troughs carry the rhythmic click of projectors and foley splicing blocks across a 3.8-second darkroom reverb tail.",
    promptTrace:
      "Subterranean cinema foley vault at +1.8m elevation, five luminous silver-halide acoustic rings hovering over darkroom developing trays, 35mm nocturnal grain.",
    modelId: "rp-wan26-video",
    tint: 0x8fb8d6,
  },
  {
    id: "resonance-eidolon",
    code: "RES-05",
    title: "SPECULUM PARABOLIC ECHO GALLERY",
    district: "eidolon",
    keeper: "cinder",
    acousticMode: "parabolic-mirror",
    chamberRoom: "PARABOLIC MIRROR CHAMBER",
    elevation: 2.8,
    fundamentalHz: 329.63,
    overtoneRatio: 1.6,
    reverbDecaySec: 3.2,
    echoOrder: 4,
    lore: "Brother Cinder and Sister Tarn align four concave speculum dishes at +2.8 m so every pendulum tick bounces between opposing mirrors in locked phase.",
    promptTrace:
      "Parabolic bronze speculum mirror chamber on a basalt cliff terrace, four golden harmonic standing-wave rings suspended between counterweight pendulums.",
    modelId: "rp-kling26-motion",
    tint: 0xe29b6b,
  },
  {
    id: "resonance-phantasm",
    code: "RES-06",
    title: "CHALCEDONY PRISM HARMONIC DOME",
    district: "phantasm",
    keeper: "iris",
    acousticMode: "parabolic-mirror",
    chamberRoom: "REFRACTION OCULUS DOME",
    elevation: 4.4,
    fundamentalHz: 349.23,
    overtoneRatio: 1.4142,
    reverbDecaySec: 2.7,
    echoOrder: 4,
    lore: "Faceted chalcedony panels under Phantasm's +4.4 m oculus split both light and sound into tritone-shimmering overtones that hum whenever Pell Glass pours hot tincture.",
    promptTrace:
      "Refractive chalcedony glass dome at +4.4m elevation, four violet-gold acoustic resonance rings casting caustic interference patterns on obsidian worktables.",
    modelId: "rp-qwen-edit",
    tint: 0xc99be6,
  },
  {
    id: "resonance-aevum",
    code: "RES-07",
    title: "PENDULUM WELL ACOUSTIC BELFRY",
    district: "aevum",
    keeper: "halden",
    acousticMode: "harmonic-belfry",
    chamberRoom: "MERIDIAN ESCAPEMENT WELL",
    elevation: 6.0,
    fundamentalHz: 392.0,
    overtoneRatio: 1.5,
    reverbDecaySec: 4.1,
    echoOrder: 5,
    lore: "High on the +6.0 m escarpment, Aevum's five-ring escapement belfry sustains each meridian bell strike for 4.1 seconds while Orin Thale regulates the long-case train.",
    promptTrace:
      "High cliffside horological belfry at +6m elevation, five cyan-silver harmonic rings orbiting a giant brass Foucault pendulum under aurora sky.",
    modelId: "seedance-2.5-extend",
    tint: 0x7fd4c2,
  },
  {
    id: "resonance-grimoire",
    code: "RES-08",
    title: "FOLIO WHISPERING GALLERY VAULT",
    district: "grimoire",
    keeper: "vesper",
    acousticMode: "harmonic-belfry",
    chamberRoom: "COLOPHON WHISPERING GALLERY",
    elevation: 8.0,
    fundamentalHz: 440.0,
    overtoneRatio: 2.0,
    reverbDecaySec: 4.6,
    echoOrder: 6,
    lore: "At the +8.0 m crown of Aphelion, six octave-tuned gallery rings carry the rustle of vellum leaves across a 4.6-second cathedral decay without disturbing the warm stacks.",
    promptTrace:
      "Octagonal basalt archive whispering gallery at +8m crown elevation, six golden-ivory harmonic resonance rings floating beneath an oculus, illuminated vellum folios.",
    modelId: "soul-cinema",
    tint: 0xf0d99a,
  },
] as const;

export const RESONANCE_BY_ID = new Map(RESONANCE_CHAMBERS.map((r) => [r.id, r]));
export const RESONANCE_BY_DISTRICT = new Map(RESONANCE_CHAMBERS.map((r) => [r.district, r]));
export const RESONANCE_TOTAL = RESONANCE_CHAMBERS.length;

export type GuildCommissionStage = {
  id: string;
  order: 1 | 2 | 3;
  title: string;
  district: string;
  actor: string;
  stationId: string;
  x: number;
  z: number;
  instruction: string;
};

export type ArtisanGuildCommission = {
  id: string;
  code: string;
  title: string;
  guild: string;
  district: string;
  patron: string;
  artisan: string;
  resonanceId: string;
  deliverable: string;
  lore: string;
  promptTrace: string;
  modelId: string;
  tint: number;
  stages: readonly GuildCommissionStage[];
};

export const GUILD_COMMISSIONS: readonly ArtisanGuildCommission[] = [
  {
    id: "commission-threshold",
    code: "GLD-01",
    title: "THE HORN-GATE LANTERN SEAL",
    guild: "GUILD OF THE SOUTH GATEKEEPERS",
    district: "threshold",
    patron: "hollow",
    artisan: "nyx",
    resonanceId: "resonance-threshold",
    deliverable: "Rain-quenched horn-and-brass threshold pass seal",
    lore: "Hollow commissions Nyx Ward to forge and quench a notched brass gatehouse pass tuned to the 220 Hz cistern pedal note.",
    promptTrace:
      "Close-up of a master nocturnal metalsmith quenching a glowing brass gatehouse seal in black rain-cistern water under horn arches, sparks and amber steam.",
    modelId: "rp-wan26-image",
    tint: 0xd8b46a,
    stages: [
      {
        id: "gld01-stage1",
        order: 1,
        title: "WAX IMPRESSION AT THE LINTEL",
        district: "threshold",
        actor: "hollow",
        stationId: "rp-wan26-image",
        x: 14,
        z: -11,
        instruction: "Press the gatekeeper's horn signet into warm black beeswax beside the south gatehouse lintel.",
      },
      {
        id: "gld01-stage2",
        order: 2,
        title: "SECOND-NOTCH BRASS STRIKE",
        district: "threshold",
        actor: "nyx",
        stationId: "rp-wan26-image",
        x: 18,
        z: -16,
        instruction: "Strike the twin-notch ward mark with Nyx Ward on the gatehouse anvil.",
      },
      {
        id: "gld01-stage3",
        order: 3,
        title: "CISTERN HARMONIC QUENCH",
        district: "threshold",
        actor: "hollow",
        stationId: "rp-wan26-image",
        x: 16,
        z: -14,
        instruction: "Quench the finished brass seal in the 220 Hz sub-bass cistern until it rings clear.",
      },
    ],
  },
  {
    id: "commission-crossroads",
    code: "GLD-02",
    title: "THE FOUR-WIND BRASS ASTROLABE",
    guild: "GUILD OF THE COMPASS SURVEYORS",
    district: "crossroads",
    patron: "wren",
    artisan: "cassia",
    resonanceId: "resonance-crossroads",
    deliverable: "Eight-wind vernier astrolabe calibrated to all six causeway grades",
    lore: "Wren pairs with Cassia Vane to scribe an eight-wind pocket astrolabe whose sighting alidade locks onto every causeway ramp in Aphelion.",
    promptTrace:
      "Handcrafted brass eight-wind surveyor astrolabe resting on a wet basalt compass rose in chasm mist, fine vernier engravings glowing by lantern light.",
    modelId: "rp-wan26-image",
    tint: 0x9ec5d6,
    stages: [
      {
        id: "gld02-stage1",
        order: 1,
        title: "CAUSEWAY GRADE SIGHTING",
        district: "crossroads",
        actor: "cassia",
        stationId: "rp-wan26-image",
        x: -3,
        z: -45,
        instruction: "Sight the छह-ramp slope angles from Cassia Vane's compass surveying plinth.",
      },
      {
        id: "gld02-stage2",
        order: 2,
        title: "ALIDADE RING DIVIDERS",
        district: "crossroads",
        actor: "wren",
        stationId: "rp-wan26-image",
        x: 3,
        z: -50,
        instruction: "Engrave the 8-district azimuth notches onto the brass alidade ring with Wren.",
      },
      {
        id: "gld02-stage3",
        order: 3,
        title: "WHISPERING WELL BALANCE",
        district: "crossroads",
        actor: "cassia",
        stationId: "rp-wan26-image",
        x: 0,
        z: -48,
        instruction: "True the astrolabe needle inside the 246.94 Hz Compass Sounding Rotunda.",
      },
    ],
  },
  {
    id: "commission-anima",
    code: "GLD-03",
    title: "THE HEARTH-LIT SILVER LIKENESS",
    guild: "GUILD OF THE PORTRAIT GLAZIERS",
    district: "anima",
    patron: "sable",
    artisan: "lyra",
    resonanceId: "resonance-anima",
    deliverable: "Silverpoint-and-gold-leaf collodion portrait plate",
    lore: "Sable Ives captures the visitor's shadow-line on wet glass while Lyra Voss lays micro-thin silverpoint and pale gold leaf along the rim highlights.",
    promptTrace:
      "Wet-plate collodion portrait illuminated by hand-burnished gold leaf and silverpoint lines in a candlelit stone sanctum, museum-grade chiaroscuro.",
    modelId: "rp-wan26-image",
    tint: 0xe6be8a,
    stages: [
      {
        id: "gld03-stage1",
        order: 1,
        title: "COLLODION GLASS POUR",
        district: "anima",
        actor: "sable",
        stationId: "rp-wan26-image",
        x: -3,
        z: -25,
        instruction: "Pour the warm iodized collodion emulsion evenly across the bevelled obsidian-glass plate.",
      },
      {
        id: "gld03-stage2",
        order: 2,
        title: "SILVERPOINT RIM BURNISH",
        district: "anima",
        actor: "lyra",
        stationId: "rp-wan26-image",
        x: 3,
        z: -31,
        instruction: "Burnish 24-karat pale gold leaf along the portrait's collarbone highlight with Lyra Voss.",
      },
      {
        id: "gld03-stage3",
        order: 3,
        title: "HEARTH ROTUNDA VARNISH",
        district: "anima",
        actor: "sable",
        stationId: "rp-wan26-image",
        x: 0,
        z: -28,
        instruction: "Cure the lavender-sandarac varnish inside Anima's 261.63 Hz Hearthstone Amphitheatre.",
      },
    ],
  },
  {
    id: "commission-nocturne",
    code: "GLD-04",
    title: "THE MOONLIT FERROTYPE TRIPTYCH",
    guild: "GUILD OF THE HALIDE ALCHEMISTS",
    district: "nocturne",
    patron: "moth",
    artisan: "sorrel",
    resonanceId: "resonance-nocturne",
    deliverable: "Three-frame spliced 35mm ferrotype cinema strip with foley track",
    lore: "Moth exposes a three-frame nocturnal sequence at +1.8 m while Sorrel Kane cuts the optical foley waveform along the sprocketed silver edge.",
    promptTrace:
      "Three-panel silver-halide cinema ferrotype strip glowing on an illuminated splicing table, brass film reels and optical sound wave etchings.",
    modelId: "rp-wan26-video",
    tint: 0x8fb8d6,
    stages: [
      {
        id: "gld04-stage1",
        order: 1,
        title: "HALIDE BATH IMMERSION",
        district: "nocturne",
        actor: "moth",
        stationId: "rp-wan26-video",
        x: 37,
        z: -54,
        instruction: "Immerse the three nocturnal frames in Moth's +1.8 m silver-halide developer trough.",
      },
      {
        id: "gld04-stage2",
        order: 2,
        title: "OPTICAL FOLEY SPLICE",
        district: "nocturne",
        actor: "sorrel",
        stationId: "rp-wan26-video",
        x: 43,
        z: -60,
        instruction: "Splice the rain-and-lantern foley soundtrack onto the nitrate edge with Sorrel Kane.",
      },
      {
        id: "gld04-stage3",
        order: 3,
        title: "DARKROOM CISTERN PROJECTION",
        district: "nocturne",
        actor: "moth",
        stationId: "rp-wan26-video",
        x: 40,
        z: -57,
        instruction: "Test-project the triptych across the 293.66 Hz Darkroom Cistern vault.",
      },
    ],
  },
  {
    id: "commission-eidolon",
    code: "GLD-05",
    title: "THE SPECULUM DOUBLE-EXPOSURE PLATE",
    guild: "GUILD OF THE SPECULUM GRINDERS",
    district: "eidolon",
    patron: "cinder",
    artisan: "tarn",
    resonanceId: "resonance-eidolon",
    deliverable: "Counterweight-stabilised speculum motion chronograph plate",
    lore: "Brother Cinder and Sister Tarn Lap a twin-curve speculum mirror and rig its brass gimbal so a walking figure's arc is recorded without blur.",
    promptTrace:
      "Polished bronze speculum mirror mounted in a precision clockwork gimbal at +2.8m elevation, long-exposure light trails tracing a graceful arc.",
    modelId: "rp-kling26-motion",
    tint: 0xe29b6b,
    stages: [
      {
        id: "gld05-stage1",
        order: 1,
        title: "SPECULUM PITCH LAPPING",
        district: "eidolon",
        actor: "cinder",
        stationId: "rp-kling26-motion",
        x: -43,
        z: -54,
        instruction: "Polish the concave speculum alloy disc on warm pitch with Brother Cinder.",
      },
      {
        id: "gld05-stage2",
        order: 2,
        title: "COUNTERWEIGHT GIMBAL RIG",
        district: "eidolon",
        actor: "tarn",
        stationId: "rp-kling26-motion",
        x: -37,
        z: -60,
        instruction: "Balance the three-axis brass motion gimbal with Sister Tarn at +2.8 m.",
      },
      {
        id: "gld05-stage3",
        order: 3,
        title: "PARABOLIC PHASE LOCK",
        district: "eidolon",
        actor: "cinder",
        stationId: "rp-kling26-motion",
        x: -40,
        z: -57,
        instruction: "Lock the mirror's focal plane inside the 329.63 Hz Speculum Parabolic Echo Gallery.",
      },
    ],
  },
  {
    id: "commission-phantasm",
    code: "GLD-06",
    title: "THE CHALCEDONY CAUSTIC PRISM",
    guild: "GUILD OF THE GLASS CUTTERS",
    district: "phantasm",
    patron: "iris",
    artisan: "pell",
    resonanceId: "resonance-phantasm",
    deliverable: "Dichroic chalcedony-and-bismuth refraction prism",
    lore: "Iris Vane and Pell Glass bevel a smoky chalcedony core and coat its facets in bismuth tincture so a single lantern beam splits into two spectral scenes.",
    promptTrace:
      "Hand-bevelled smoky chalcedony prism coated in iridescent tincture on an alchemical bench at +4.4m, splitting warm light into gold and violet caustics.",
    modelId: "rp-qwen-edit",
    tint: 0xc99be6,
    stages: [
      {
        id: "gld06-stage1",
        order: 1,
        title: "CHALCEDONY FACET BEVEL",
        district: "phantasm",
        actor: "iris",
        stationId: "rp-qwen-edit",
        x: 55,
        z: -102,
        instruction: "Grind the sixty-degree refraction bevel on the chalcedony wheel with Iris Vane.",
      },
      {
        id: "gld06-stage2",
        order: 2,
        title: "ALCHEMICAL TINCTURE COAT",
        district: "phantasm",
        actor: "pell",
        stationId: "rp-qwen-edit",
        x: 61,
        z: -108,
        instruction: "Fume the prism faces with Pell Glass's bismuth-and-ambergris optical tincture.",
      },
      {
        id: "gld06-stage3",
        order: 3,
        title: "OCULUS CAUSTIC ALIGNMENT",
        district: "phantasm",
        actor: "iris",
        stationId: "rp-qwen-edit",
        x: 58,
        z: -105,
        instruction: "Seat the finished prism beneath Phantasm's 349.23 Hz Harmonic Dome oculus.",
      },
    ],
  },
  {
    id: "commission-aevum",
    code: "GLD-07",
    title: "THE ESCAPEMENT CHRONOGRAPH REEL",
    guild: "GUILD OF THE HOROLOGISTS",
    district: "aevum",
    patron: "halden",
    artisan: "orin",
    resonanceId: "resonance-aevum",
    deliverable: "Deadbeat-escapement brass chronograph drum for long-arc exposures",
    lore: "Halden Vey and Orin Thale cut a 60-tooth jewel escapement wheel at +6.0 m that advances exposure plates in exact synchronisation with the meridian bell.",
    promptTrace:
      "Precision brass deadbeat escapement chronograph with ruby pallets on an observatory table at +6m elevation, northern silver aurora reflected in the gears.",
    modelId: "seedance-2.5-extend",
    tint: 0x7fd4c2,
    stages: [
      {
        id: "gld07-stage1",
        order: 1,
        title: "ESCAPEMENT WHEEL DIVIDING",
        district: "aevum",
        actor: "orin",
        stationId: "seedance-2.5-extend",
        x: -61,
        z: -102,
        instruction: "Cut the sixty deadbeat teeth on Orin Thale's dividing engine at +6.0 m.",
      },
      {
        id: "gld07-stage2",
        order: 2,
        title: "MERIDIAN PALLET JEWELLING",
        district: "aevum",
        actor: "halden",
        stationId: "seedance-2.5-extend",
        x: -55,
        z: -108,
        instruction: "Set the twin synthetic-ruby impulse pallets with Halden Vey under the transit glass.",
      },
      {
        id: "gld07-stage3",
        order: 3,
        title: "BELFRY PENDULUM BEAT TEST",
        district: "aevum",
        actor: "orin",
        stationId: "seedance-2.5-extend",
        x: -58,
        z: -105,
        instruction: "Time the escapement beat against Aevum's 392.0 Hz Pendulum Well Acoustic Belfry.",
      },
    ],
  },
  {
    id: "commission-grimoire",
    code: "GLD-08",
    title: "THE ILLUMINATED COLOPHON QUARTO",
    guild: "GUILD OF THE FOLIO BINDERS",
    district: "grimoire",
    patron: "vesper",
    artisan: "kestrel",
    resonanceId: "resonance-grimoire",
    deliverable: "Hand-sewn calfskin-and-vellum quarto of the night's prompt traces",
    lore: "At the +8.0 m crown of the city, Vesper Quill inks the colophon leaf while Kestrel Vane sews the four raised linen cords and stamps the brass clasp.",
    promptTrace:
      "Open illuminated vellum quarto on a black oak lectern at +8m elevation, fresh gold-leaf colophon calligraphy, linen sewing frame and brass book clasps.",
    modelId: "soul-cinema",
    tint: 0xf0d99a,
    stages: [
      {
        id: "gld08-stage1",
        order: 1,
        title: "VELLUM GATHERING & PRICKING",
        district: "grimoire",
        actor: "kestrel",
        stationId: "soul-cinema",
        x: -3,
        z: -130,
        instruction: "Fold and prick the four warm vellum gatherings on Kestrel Vane's sewing frame.",
      },
      {
        id: "gld08-stage2",
        order: 2,
        title: "COLOPHON MARGINALIA INKING",
        district: "grimoire",
        actor: "vesper",
        stationId: "soul-cinema",
        x: 3,
        z: -136,
        instruction: "Inscribe the iron-gall colophon and accession seal with Vesper Quill.",
      },
      {
        id: "gld08-stage3",
        order: 3,
        title: "WHISPERING VAULT CLASP SEAL",
        district: "grimoire",
        actor: "kestrel",
        stationId: "soul-cinema",
        x: 0,
        z: -133,
        instruction: "Lock the brass quarto clasp inside Grimoire's 440.0 Hz Whispering Gallery Vault.",
      },
    ],
  },
] as const;

export const GUILD_COMMISSION_BY_ID = new Map(GUILD_COMMISSIONS.map((g) => [g.id, g]));
export const GUILD_COMMISSION_BY_DISTRICT = new Map(GUILD_COMMISSIONS.map((g) => [g.district, g]));
export const GUILD_COMMISSION_TOTAL = GUILD_COMMISSIONS.length;
export const GUILD_STAGE_TOTAL = GUILD_COMMISSIONS.reduce((s, g) => s + g.stages.length, 0);
