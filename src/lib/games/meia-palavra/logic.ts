import rawData from './data.json';
import { validateMeiaPalavraData } from './rules.ts';

export const meiaPalavraData = validateMeiaPalavraData(rawData);
