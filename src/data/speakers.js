// Who can speak in dialogue: the name shown in the dialogue box and its colour.
// Names use story placeholders, so they change with src/data/storyConfig.js.

import { PALETTE } from './palette.js';

export const SPEAKERS = {
  protagonist: { name: '{protagonistName}', colour: PALETTE.butter },
  manager: { name: '{managerName}', colour: PALETTE.amber },
  customer: { name: 'Customer', colour: PALETTE.mint },
  passerby: { name: 'Passer-by', colour: PALETTE.silver },
  // The mysterious man never gets a name (brief section 2).
  stranger: { name: '{strangerLabel}', colour: PALETTE.grey },
};
