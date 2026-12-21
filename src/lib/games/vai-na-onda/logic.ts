import rawData from './data.json';
import { validateVaiNaOndaData } from './rules.ts';

export const vaiNaOndaData = validateVaiNaOndaData(rawData);
