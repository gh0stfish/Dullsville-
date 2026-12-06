// Who can speak in dialogue: the name shown in the dialogue box and its colour.
// Names use story placeholders, so they change with src/data/storyConfig.js.

import { PALETTE } from './palette.js';

export const SPEAKERS = {
  protagonist: { name: '{protagonistName}', colour: PALETTE.butter },
  manager: { name: '{managerName}', colour: PALETTE.amber },
  customer: { name: 'Customer', colour: PALETTE.mint },
  passerby: { name: 'Passer-by', colour: PALETTE.silver },
  // Chapter 1: the train's loudspeaker.
  announcer: { name: 'Announcement', colour: PALETTE.silver },
  // Chapter 1's dream: the woman is never named (no name tab at all).
  dreamWoman: { name: '', colour: PALETTE.blush },
  // Chapter 1, sequence 2: the motel.
  receptionist: { name: 'Receptionist', colour: PALETTE.orchid },
  officer: { name: 'Officer {officerName}', colour: PALETTE.cyan },
  // Chapter 1, sequence 3: the desk sergeant, and the man outside the station
  // (who doesn't give a name: just "Man").
  sergeant: { name: 'Sergeant', colour: PALETTE.silver },
  anonMan: { name: 'Man', colour: PALETTE.sage },
  // The mysterious man never gets a name (brief section 2).
  stranger: { name: '{strangerLabel}', colour: PALETTE.grey },
};
