/**
 * Asks the user to confirm a delete before it is sent. `what` completes the
 * sentence "Delete ...?", for example `patient "Ann"`.
 */
const confirmDelete = (what: string): boolean =>
  window.confirm(`Delete ${what}? This cannot be undone.`);

export default confirmDelete;
