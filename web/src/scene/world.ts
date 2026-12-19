import { ActorSystem } from "./ActorSystem";
import { CrewSystem } from "./CrewSystem";

/** One shared simulation of aircraft and ground crew; React components only render what it computes. */
export const world = { actors: new ActorSystem(), crew: new CrewSystem() };
