/** The workbench's port, and the port of the Hall this game's browser runs start for themselves. */
export const WORKBENCH_PORT = 5298;
export const HALL_PORT = Number(process.env.PIG_HALL_PORT ?? 5328);
