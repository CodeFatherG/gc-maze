// The name on the gift tag: the box to type it in, and the tag with the name on it. Nothing to press: it is engraved once typing pauses.
import { useId, useRef } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { keyframes } from '@mui/material/styles';
import { ENGRAVING, NAME_HINT, NAME_LABEL, NAME_NOT_ENGRAVED, pictureOfTag } from '../../domain/maker-session/index.ts';
import { named, type TagFace } from '../../domain/print-kit/index.ts';
import { TYPING_PAUSE, type TagName as Name } from '../hooks/useTagName.ts';
import { TONES, c, hint, label, message, outlined } from './styles.ts';

const fill = keyframes({ from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } });
const pulse = keyframes({ '50%': { opacity: 0.35 } });

/** Fills while typing pauses, then pulses while the name is engraved. It stands still for a Maker who asked for less motion. */
function Progress({ is, typed }: { is: 'waiting' | 'engraving'; typed: string }) {
  return (
    <Box aria-hidden="true" data-testid={is === 'waiting' ? 'typing-pause' : undefined}
      sx={{ height: 6, borderRadius: '3px', overflow: 'hidden', bgcolor: c('pine.border') }}>
      <Box key={is === 'waiting' ? typed : is} sx={{
        height: '100%', bgcolor: 'primary.main', transformOrigin: 'left',
        animation: is === 'waiting' ? `${fill} ${TYPING_PAUSE}ms linear both` : `${pulse} 1.2s ease-in-out infinite`,
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      }} />
    </Box>
  );
}

/** Dark behind the white tag in light and dark alike, so the letters cut into it stand out. */
const BEHIND = '#3D3930';

function Face({ face: { path, width, height }, name }: { face: TagFace; name: string }) {
  return (
    <Box sx={{ p: '0.75rem', borderRadius: '10px', bgcolor: BEHIND }}>
      <Box component="svg" role="img" aria-label={pictureOfTag(name)} viewBox={`0 0 ${width} ${height}`}
        sx={{ display: 'block', mx: 'auto', width: '100%', maxHeight: '15rem' }}>
        <path d={path} fill={named('white').code} fillRule="evenodd" />
      </Box>
    </Box>
  );
}

export default function TagName({ name: { text, name, state, tag, type, settle, tryAgain } }: { name: Name }) {
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const wrong = state.is === 'refused' ? state.why : state.is === 'failed' ? NAME_NOT_ENGRAVED : null;
  /** The button goes once it is pressed, so the box takes the focus. */
  const pressTryAgain = () => {
    box.current?.focus();
    tryAgain();
  };
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '1rem 1.5rem', mt: '1.25rem', maxWidth: '48rem' }}>
      <Box sx={{ flex: '1 1 16rem', minWidth: 0 }}>
        <Box component="label" htmlFor={id} sx={label}>{NAME_LABEL}</Box>
        {/* The browser may send what is typed away to check its spelling, and may keep it to fill in later. */}
        <Box component="textarea" ref={box} id={id} rows={2} value={text} spellCheck={false} autoComplete="off" autoCapitalize="words"
          aria-invalid={wrong !== null} aria-describedby={wrong ? `${id}-hint ${id}-wrong` : `${id}-hint`}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => type(e.target.value)} onBlur={settle}
          sx={{ display: 'block', boxSizing: 'border-box', width: '100%', p: '0.625rem 0.875rem', font: 'inherit', fontSize: '1rem', lineHeight: 1.45,
            resize: 'none', color: 'text.primary', bgcolor: 'background.paper', border: '1px solid', borderRadius: '8px',
            borderColor: wrong ? c('problem.text') : c('pine.fieldBorder') }} />
        <Box component="p" id={`${id}-hint`} sx={hint}>{NAME_HINT}</Box>
        {wrong && <Box component="p" id={`${id}-wrong`} sx={{ ...message, ...TONES[state.is === 'failed' ? 'problem' : 'notice'], mt: '0.75rem' }}>{wrong}</Box>}
        {state.is === 'failed' && <Button variant="outlined" onClick={pressTryAgain} sx={{ ...outlined, mt: '0.75rem' }}>Try again</Button>}
      </Box>
      {/* As tall as the picture will be, so the page doesn't jump while a name is changed. */}
      {name && !wrong && (
        <Box sx={{ flex: '1 1 14rem', minWidth: 0, minHeight: tag.id === 'hanging' ? '16.5rem' : '7.75rem' }}>
          {state.is === 'engraved' && <Face face={state.made.face} name={name} />}
          {(state.is === 'waiting' || state.is === 'engraving') && <Progress is={state.is} typed={text} />}
          {state.is === 'engraving' && <Box component="p" sx={hint}>{ENGRAVING}</Box>}
        </Box>
      )}
    </Box>
  );
}
