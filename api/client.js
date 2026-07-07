// Barrel: the ONLY import path screens use for data.
// Swap point for a real backend later — same names, same return shapes.
export * from './session';
export * from './auth';
export * from './audit';
export * from './residents';
export * from './clinical';
export * from './meds';
export * from './vitals';
export * from './adls';
export * from './carePlans';
export * from './assessments';
export * from './incidents';
export * from './family';
export * from './schedule';
export * from './clock';
export * from './messages';
export * from './admin';
export * from './reports';
export { initStore, resetStore } from '../data/store';
