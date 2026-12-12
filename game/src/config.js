// Lanternfall — shared constants: the logical stage every screen is drawn on,
// the palette, and the run's fixed numbers (floors, energy, hand size).
export const STAGE = { width: 1280, height: 720 };

export const RUN = {
  floors: 12, // map rows; the last row is the boss room that ends the run
  playerHp: 75,
  energyPerTurn: 3,
  drawPerTurn: 5,
  startGold: 40,
};

export const COLOR = {
  bgDeep: '#14101f',
  bgPanel: '#241b38',
  bgPanelSoft: '#2e2247',
  ink: '#f5eedd',
  inkDim: '#c9bda3',
  gold: '#f2c14e',
  ember: '#ff8c42',
  emberHot: '#ffd166',
  teal: '#5ec8b4',
  violet: '#9b7ede',
  red: '#ef6461',
  green: '#8fce6e',
  blue: '#6ea8fe',
  cardAttack: '#7a2e35',
  cardSkill: '#274b63',
  cardPower: '#4b2e63',
  cardEdge: '#e8d9b0',
};

export const FONT = {
  title: '700 54px Georgia, "Times New Roman", serif',
  heading: '700 30px Georgia, "Times New Roman", serif',
  body: '20px Georgia, "Times New Roman", serif',
  small: '16px Georgia, "Times New Roman", serif',
  tiny: '13px Georgia, "Times New Roman", serif',
  cardName: '700 19px Georgia, "Times New Roman", serif',
  cardText: '16px Georgia, "Times New Roman", serif',
  number: '700 30px Georgia, "Times New Roman", serif',
};
