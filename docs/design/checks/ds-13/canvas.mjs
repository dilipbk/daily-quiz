// Rebuilds project/canvas.json: the canvas's own index (as last read) plus the DS-13 page and its boards. Touches only ds13- keys.
import { writeCanvas } from './g-chrome.mjs';
writeCanvas(process.argv[2]);
