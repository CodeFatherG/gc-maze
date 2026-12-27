// The project worker: makes a print project off the page's main thread, so the page stays responsive.
import { makePrintProject } from '../../../application/maker-session/print-project.ts';
import { serveProjects } from './protocol.ts';

serveProjects(makePrintProject);
