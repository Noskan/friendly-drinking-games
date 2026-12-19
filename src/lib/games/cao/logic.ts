import rawData from './data.json';
import { validateCaoData } from './rules.ts';

export const caoData = validateCaoData(rawData);
