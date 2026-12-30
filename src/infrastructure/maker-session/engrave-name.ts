// Maker Session: has a name engraved on a gift tag, off the page's main thread. The name goes to the worker as a message, so it is in no
// request (BR-20).
import { blankTagFile, type Engraved, type TagNameRequest } from '../../domain/maker-session/index.ts';
import { askWorker } from './ask-worker.ts';
import { fetchFile } from './parts.ts';

/** The tag with this name, or why the name can't go on it. Rejects when a file it needs doesn't load, and as soon as `signal` aborts. */
export const engraveName = async (tag: TagNameRequest['tag'], text: string, signal: AbortSignal): Promise<Engraved> =>
  askWorker('gift-tag-worker.js', { tag, text, blank: await fetchFile(blankTagFile(tag), signal) }, signal);
