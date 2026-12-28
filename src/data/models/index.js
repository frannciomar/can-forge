import pinwheel from './pinwheel.js';
import starterCar from './starter-car.js';
import dog from './dog.js';
import sailboat from './sailboat.js';
import bug from './bug-classic.js';
import tractor from './farm-tractor.js';
import aero from './aero-monoplane.js';
import roadster from './roadster-1928.js';
import truck from './cargo-truck.js';
import racer from './cafe-racer.js';
import horse from './horse.js';
import speedboat from './speedboat.js';
import jet from './jet-fighter.js';
import loco from './steam-loco.js';
import dragon from './dragon.js';
import robot from './robot.js';

export const MODELS = [
  pinwheel, starterCar, dog, sailboat, bug, tractor, aero, roadster, truck, racer, horse, speedboat, jet, loco, dragon, robot,
];
export const MODEL_BY_ID = Object.fromEntries(MODELS.map((m) => [m.id, m]));
