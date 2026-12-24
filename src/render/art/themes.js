// One theme per chapter. Stone and walls have a dead and a living palette, ordered
// [dark patches, main color, highlights, cracks]. The world shader blends the two.
export const THEMES = [
  {
    style: 'brick',
    rock: {
      dead: ['#39434f', '#46525e', '#556370', '#2a323d'],
      alive: ['#4a6b62', '#5c8472', '#79a586', '#2f4a48'],
    },
    wall: {
      dead: ['#1c2530', '#222d3a', '#293645', '#161d27'],
      alive: ['#23464c', '#2b555a', '#38696a', '#1a363d'],
    },
    moss: ['#4f8a3c', '#76b84a', '#a9dc63'],
    ambient: '#29384c',
    sky: {
      night: ['#0d1526', '#1b2b45', '#34506a'],
      morning: ['#3f7f9e', '#8fc9c0', '#ffe2a8'],
      seed: 488,
    },
    skyline: { night: '#101a2b', morning: '#4c8a86' },
  },
  {
    style: 'adobe',
    rock: {
      dead: ['#4d3a3c', '#5c4645', '#6d5450', '#37292e'],
      alive: ['#a4553c', '#be6a48', '#d98a5c', '#743a33'],
    },
    wall: {
      dead: ['#2a1f2b', '#332634', '#3d2e3c', '#201722'],
      alive: ['#5b2f40', '#6d3a49', '#834a52', '#472437'],
    },
    moss: ['#5d8a3a', '#8db648', '#cfe070'],
    ambient: '#3a2c40',
    sky: {
      night: ['#1a1026', '#3a1f3d', '#6b3550'],
      morning: ['#e0748a', '#ffab7d', '#ffe0a0'],
      seed: 488,
    },
    skyline: { night: '#1f1229', morning: '#a8536a' },
  },
  {
    style: 'cave',
    rock: {
      dead: ['#363a55', '#434763', '#545975', '#272a42'],
      alive: ['#3d5a94', '#4a71aa', '#6293bf', '#2b3f70'],
    },
    wall: {
      dead: ['#151630', '#1a1c3a', '#212446', '#101126'],
      alive: ['#1c3560', '#23426f', '#2d5581', '#162a50'],
    },
    moss: ['#2f8f86', '#4cc0a2', '#a0ecc4'],
    ambient: '#2b3048',
    sky: {
      night: ['#080a1e', '#101a3c', '#1d3560'],
      morning: ['#3a62b0', '#74a8d8', '#d8ecf0'],
      seed: 391,
    },
    skyline: { night: '#0a0e26', morning: '#3f6cae' },
  },
  {
    style: 'bark',
    rock: {
      dead: ['#40392f', '#4e463a', '#5e5546', '#2d2822'],
      alive: ['#6b5a34', '#84713f', '#a08c50', '#4a3f28'],
    },
    wall: {
      dead: ['#17211f', '#1d2a26', '#24342e', '#111918'],
      alive: ['#1f4a33', '#275b3b', '#336f45', '#173a2b'],
    },
    moss: ['#3f8a3a', '#66b544', '#b4e060'],
    ambient: '#26382f',
    sky: {
      night: ['#0a1714', '#143028', '#27523d'],
      morning: ['#58a86a', '#b0d878', '#fff0a8'],
      seed: 391,
    },
    skyline: { night: '#0c1c18', morning: '#4a9060' },
  },
];
