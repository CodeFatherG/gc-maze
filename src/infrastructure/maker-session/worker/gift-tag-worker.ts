// The gift tag worker: engraves a name off the page's main thread, so typing never waits for it.
import { engraveTagFile } from '../../../application/maker-session/engrave-name.ts';
import { serveTagNames } from './protocol.ts';

serveTagNames(engraveTagFile);
