// Everything you are likely to edit lives in this file.
export const CHARACTER = {
  url: "assets/character.glb?v=2", // swap for your own GLB (raise v so returning visitors get the new file)
  yaw: 0,                      // degrees, if the model does not face the camera
  clip: 0,                     // animation name or index
  clipSpeed: 1,
  bytes: 13413320,             // file size, for the loading bar
  arms: /Clavicle|Upperarm|Forearm|_Hand|Pinky|Ring\d|Mid\d|Index\d|Thumb|Elbow|GUNS|SMG/, // bones that relax in close-ups
  head: null, eyes: null,      // bone names. null = find them automatically
  eyeYaw: 32, eyePitch: 18,    // how far the eyes may turn, in degrees
  headFollow: 0.22,            // how much of the look the head joins in with (0 = eyes only)
  hide: []                     // names of meshes to leave out
};

/* Camera shots. Distances are measured in "eye gaps" (the space between her eyes),
   so they fit any character. az/el = camera angle in degrees, aim = point looked at,
   measured from between the eyes, x/y = where that point lands on screen (0 to 1). */
export const SHOTS = {   // arms: 1 = holding the gun up, 0 = lowered out of frame
  wide:     { az: -4, el: 0,  dist: 25,   aim: [.4, -2.7, 0],   fov: 26, x: .76, y: .5,  follow: 0,  arms: 1 },
  face:     { az: 42, el: -2, dist: 10.5, aim: [.1, -.35, -.5], fov: 24, x: .77, y: .5,  follow: 1,  arms: 0 },
  eye:      { az: 50, el: 0,  dist: 3.9,  aim: [-.45, -.04, 0], fov: 21, x: .69, y: .45, follow: 1,  arms: 0 },
  neck:     { az: 20, el: -12,dist: 11,   aim: [0, -1.5, -.6],  fov: 26, x: .77, y: .5,  follow: .7, arms: 0 }
};

export const SECTIONS = [
  { id: 'home',       label: 'Home',       shot: 'wide' },
  { id: 'projects',   label: 'Projects',   shot: 'face' },
  { id: 'experience', label: 'Experience', shot: 'neck' },
  { id: 'skills',     label: 'Skills',     shot: 'eye', watch: '.kit li' },   // her eyes go from skill to skill
  { id: 'about',      label: 'About',      shot: 'neck' },
  { id: 'contact',    label: 'Contact',    shot: 'neck' }
];

// Background music. Put the file in assets/ and name it here. Empty = no music, no button.
export const MUSIC = { src: 'assets/blackwall.mp3', volume: .35 };

// Button sounds. Give a file for each, or null for a simple built-in one.
export const SFX = { hover: 'assets/sfx/hover.wav', click: 'assets/sfx/click.wav', volume: .3 };

export const PROJECTS = [
  { name: 'Larsen', tag: 'Unreal Engine 5', link: 'https://github.com/LouaiBoudrahem/GameJam-Larsen-Horror-Game',
    shots: ['larsen-sonar', 'larsen-s2', 'larsen-menu', 'larsen-water', 'larsen-frozen', 'larsen-opera', 'larsen-maze'],
    text: ['Solo game jam horror game, graded 19/20. Lost in a sunken opera house, you carry no flashlight, only a sonar lantern. Each pulse reveals the room and freezes the monster for 3 seconds, but he learns the rhythm of your pulses and moves between them.',
           'I did the design, the Blueprint programming (sonar, AI Perception, Behavior Tree, checkpoints), the level design, lighting, art and the Windows build.'] },
  { name: 'Sekiro-like combat', tag: 'Unity', link: 'https://github.com/Louaios/Sekiro-Like-Combat-and-Traversal-System',
    shots: ['sekiro'],
    text: ['A combat and traversal system inspired by Sekiro, with fluid movement, precise combat mechanics and enemy AI.'] },
  { name: 'God of War axe throw', tag: 'Unity', link: 'https://github.com/Louaios/God-of-War-Axe-Throw-System-Replica',
    shots: ['gow'],
    text: ['A replica of the axe throw from God of War: physics, aiming and the recall.'] },
  { name: 'Jeu TER', tag: 'Unity', link: 'https://github.com/LouaiBoudrahem/Jeu-TER',
    shots: ['ter-courtyard', 'ter-quiz', 'ter-ai', 'ter-anim'],
    text: ['Research placement at the CRIL laboratory, Artois University. A first-person stealth chase inspired by Hello Neighbor: an AI opponent hunts you across a campus while computer science quizzes drive the progression.'] },
  { name: 'AI nutrition planner', tag: 'Python', link: 'https://github.com/Louaios/AI-Driven-Personlized-Nutrition-Planner',
    text: ['A mobile app that plans meals and gives tailored dietary recommendations.'] },
  { name: 'AR waste filtering', tag: 'Unity AR', link: 'https://github.com/Louaios/Sirius-Club-Bejaia-Hackathon-Augmented-Reality-App',
    text: ['An augmented reality app for sorting waste, built at a hackathon.'] },
  { name: 'Shortest path, France', tag: 'Python', link: 'https://github.com/Louaios/Shortest-Path-France-Cities',
    text: ['Finds the shortest route between cities in France.'] },
  { name: 'Reddit-style blog', tag: 'Node.js', link: 'https://github.com/Louaios/Blogging-Web-Site-for-DATABASE-project',
    text: ['A blogging site with user posts, voting and communities.'] }
];

export const EXPERIENCE = [
  { title: 'Unreal Engine 5', where: 'Self-taught', when: 'July 2026 to present',
    points: ['Gameplay in Blueprints: Actor Components, Enhanced Input, AI Perception, Behavior Trees, materials and post-process effects.',
             'Shipped Larsen, a complete solo horror game, for a game jam (graded 19/20), from game design and AI to the packaged Windows build.'] },
  { title: "Master's in Game Software Engineering", where: 'Artois University, Lens', when: 'September 2026 to present',
    points: ['Unreal Engine 5 at the core of the course: Blueprints, C++ gameplay programming and Verse.', 'Projects and game jams, including Larsen, a solo UE5 horror game graded 19/20.'] },
  { title: 'Unity game development', where: 'Self-taught', when: '2020 to present',
    points: ['C# programming, game mechanics and level design through personal projects.'] },
  { title: 'Data science and machine learning', where: 'ESTIN, Algeria', when: '2021 to 2025',
    points: ['Statistical analysis, data visualisation and machine learning algorithms.'] }
];

export const SKILLS = [
  ['Unreal Engine 5', 'Blueprints, C++ and Verse'], ['C++', 'Programming language'], ['Unity', 'C# gameplay'], ['Blender', '3D modelling'],
  ['CUDA', 'GPU programming'], ['Qt6', 'C++ interfaces'], ['Python', 'Programming language'], ['Claude', 'Prompt engineering'],
  ['Git and GitHub', 'Version control'], ['Node.js', 'Backend, with Express'], ['MongoDB', 'Database']
];

export const ABOUT = [
  "I'm Louai, a master's student in Game Software Engineering at Artois University in Lens. I build complete games that combine combat, movement and AI.",
  'Unreal Engine 5 is my main engine. I work in Blueprints and C++, and I am learning Verse. Before Unreal I worked in Unity with C#, on dashing, stamina systems and combat frameworks.',
  "I'm looking for an alternance (a work-study placement) in gameplay programming, ideally on Unreal Engine."
];

export const CONTACT = [
  ['Email', 'boudrahemlouai06@gmail.com', 'mailto:boudrahemlouai06@gmail.com'],
  ['GitHub', 'github.com/Louaios', 'https://github.com/Louaios']
];

// The character's licence (CC BY-NC 4.0) requires this credit to stay on the site.
export const CREDIT = {
  text: '3D character by OSCAR CREATIVO, adapted for the web, used under CC BY-NC 4.0.',
  links: [['Character on Sketchfab', 'https://sketchfab.com/3d-models/character-cyberpunk-free-3d-by-oscar-creativo-45469e72f0e04bd5bfbca71696dda0aa'],
          ['Licence', 'https://creativecommons.org/licenses/by-nc/4.0/']]
};

// How big the Blackwall looks on the horizon. Smaller = farther away, 1 = right behind her.
export const WALL_SIZE = .3;
