import type { EmailWorker } from "worker";

/**
 * The worker this process runs (set by src/start.ts). Queueing an email
 * kicks it, so normal delivery is immediate. Unit and route tests start no
 * worker: there, queueing only stores the email.
 */
let active: EmailWorker | undefined;

export const setActiveWorker = (worker: EmailWorker | undefined) => {
  active = worker;
};

export const kickActiveWorker = () => active?.kick();
