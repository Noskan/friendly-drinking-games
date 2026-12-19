import rawData from './data.json';
import { validateSintoniaData } from './rules.ts';

export const sintoniaData = validateSintoniaData(rawData);
