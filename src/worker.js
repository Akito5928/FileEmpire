import SevenZip from '../vendor/sevenzip/7zz.es6.js';
import { sevenZip } from './sevenzip.js';
onmessage = async ({ data }) => {
  try { postMessage(await sevenZip(SevenZip, data)); }
  catch (e) { postMessage({ error: e.message || String(e) }); }
};
