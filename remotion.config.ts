import os from 'node:os';
import {Config} from '@remotion/cli/config';
Config.setVideoImageFormat('jpeg');
Config.setConcurrency(1);
Config.setChromiumOpenGlRenderer('swangle');

// one browser is the safe default on a 2 GB box (a long render crashed Chrome there).
// A box with real memory can run one render per core: RENDER_CONCURRENCY overrides.
const cores = os.cpus().length || 1;
const gb = os.totalmem() / 1e9;
Config.setConcurrency(Number(process.env.RENDER_CONCURRENCY) || (gb >= 4 ? Math.min(cores, 4) : 1));
