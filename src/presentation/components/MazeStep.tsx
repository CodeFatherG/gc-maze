// Step 1: the maze request. The Maker picks a sparse or dense maze, and then there are two ways to ask, and using one clears the other: by difficulty (Easy, Normal or Hard fill in
// the moves, which the Maker may change, never below the fewest any maze has), which picks a random seed that fits; or by a
// typed seed, used as it is. Whether the maze is close to that number or has at least that many is a setting of its own.
// Opened from a link, the step starts with that maze's seed. How the seed is engraved is chosen in step 2.
// On a phone, the Generate bar stays fixed at the bottom and repeats what Generate will use.
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import FormLabel from '@mui/material/FormLabel';
import OutlinedInput from '@mui/material/OutlinedInput';
import Button from '@mui/material/Button';
import Choice from './Choice.tsx';
import StepHeading from './StepHeading.tsx';
import { PHONE, BAR_HEIGHT, TONES, c, card, hint, label, message, visuallyHidden } from './styles.ts';
import {
  checkMoves, DEFAULT_KIND, DIFFICULTIES, MAZE_KIND_NAMES, MAZE_KINDS, movesTooFew, presetOf, rangeText, UNUSABLE_LINK,
  type MazeKind, type Meaning, type OpenedLink, type Preset,
} from '../../domain/maker-session/index.ts';
import type { MazeChoice } from '../../application/maker-session/index.ts';

const PRESET_NAMES: Record<Preset, string> = { easy: 'Easy', normal: 'Normal', hard: 'Hard' };
const MEANING_NAMES: Record<Meaning, string> = { close: 'Close to', 'at-least': 'At least' };

const field = {
  fontSize: '1.25rem', fontWeight: 600, borderRadius: '8px', bgcolor: 'background.paper',
  color: 'text.primary', fontVariantNumeric: 'tabular-nums',
  '& .MuiOutlinedInput-input': { height: 48, p: '0 0.875rem', boxSizing: 'border-box' },
  '& .MuiOutlinedInput-notchedOutline, &:hover .MuiOutlinedInput-notchedOutline, &.Mui-focused .MuiOutlinedInput-notchedOutline':
    { borderColor: c('pine.fieldBorder'), borderWidth: '1px' },
  '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: c('problem.text'), borderWidth: '2px' },
};

const fieldError = { m: '0.375rem 0 0', fontSize: '0.8125rem', lineHeight: 1.45, fontWeight: 600, color: c('problem.text') };

export default function MazeStep({
  link, mazeKind, onChooseKind, running, onRequest,
}: {
  link: OpenedLink; mazeKind: MazeKind; onChooseKind: (mazeKind: MazeKind) => void; running: boolean;
  onRequest: (choice: MazeChoice) => void;
}) {
  const { fewest, most, presets } = DIFFICULTIES[mazeKind];
  const linked = link.kind === 'maze' ? link : null;
  const [seed, setSeed] = useState(linked ? String(linked.seed) : '');
  const [moves, setMoves] = useState(linked ? '' : String(presets.normal));
  const [meaning, setMeaning] = useState<Meaning>('close');
  const [badLink, setBadLink] = useState(link.kind === 'unusable');
  const [movesError, setMovesError] = useState<string | null>(null);
  const [announced, setAnnounced] = useState('');
  const movesRef = useRef<HTMLInputElement>(null);

  const preset = presetOf(moves, mazeKind);
  const difficultySet = Boolean(moves.trim());
  const difficultyEcho = `${preset ? PRESET_NAMES[preset] : 'Custom'}${meaning === 'at-least' ? ', at least' : ''}`;
  const asked = seed.trim() ? `Seed ${seed.trim()}` : difficultySet ? difficultyEcho : '';
  // Only a dense maze is named: sparse is what Generate makes unless the Maker chose otherwise.
  const echo = [mazeKind === DEFAULT_KIND ? '' : MAZE_KIND_NAMES[mazeKind], asked].filter(Boolean).join(' · ');

  /**
   * Say politely what a choice changed elsewhere in the step. The text is emptied first and set a moment later,
   * so the same message is announced again the next time it happens.
   */
  const announce = (text: string) => {
    setAnnounced('');
    setTimeout(() => setAnnounced(text), 100);
  };
  /** Using the difficulty side empties the seed (announced only if it held something). */
  const leaveSeed = () => {
    if (!seed) return;
    setSeed('');
    if (seed.trim()) announce('Seed cleared.');
  };
  const choosePreset = (name: Preset) => {
    leaveSeed();
    setMoves(String(presets[name]));
    setMovesError(null);
  };
  /** Easy stays Easy, with the other kind's number. A typed number stays as it is, unless it is now too low: then say so. */
  const chooseKind = (next: MazeKind) => {
    if (next === mazeKind) return;
    onChooseKind(next);
    if (preset) {
      setMoves(String(DIFFICULTIES[next].presets[preset]));
      setMovesError(null);
    } else if (difficultySet) {
      const { error } = checkMoves(moves, next);
      const shown = movesError || error === movesTooFew(next) ? error : null;
      setMovesError(shown);
      announce(shown ?? ''); // the focus is on the kind, not on the field with the error
    }
  };
  const typeSeed = (value: string) => {
    setSeed(value);
    if (value.trim() && difficultySet) {
      setMoves('');
      setMovesError(null);
      announce('Difficulty cleared.');
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBadLink(false); // the Maker has moved on from the link, even if this press is refused
    if (seed.trim()) return onRequest({ by: 'seed', seedText: seed, mazeKind });
    if (!difficultySet) return onRequest({ by: 'nothing' });
    const check = checkMoves(moves, mazeKind);
    setMovesError(check.error);
    if (check.moves === null) return movesRef.current?.focus();
    onRequest({ by: 'difficulty', difficulty: { moves: check.moves, meaning }, mazeKind });
  };

  return (
    <Card
      component="section"
      id="step-maze"
      aria-labelledby="step-maze-title"
      sx={{ ...card, scrollMarginTop: '1rem', flex: '1 1 22rem', maxWidth: '26rem',
        [PHONE]: { ...card[PHONE], maxWidth: 'none', scrollMarginTop: '0.5rem' } }}
    >
      <StepHeading id="step-maze-title" n="1">Your maze</StepHeading>
      {badLink && (
        <Alert icon={false} data-tone="notice" sx={{ ...message, ...TONES.notice, mb: '1.25rem' }}>{UNUSABLE_LINK}</Alert>
      )}
      <Box component="form" noValidate onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div role="group" aria-labelledby="maze-kind-label" aria-describedby="maze-kind-hint">
          <Box component="span" id="maze-kind-label" sx={{ ...label, mb: '0.5rem' }}>Maze</Box>
          <Box sx={{ display: 'flex', gap: '0.5rem' }}>
            {MAZE_KINDS.map((kind) => (
              <Choice key={kind} value={kind} chosen={mazeKind === kind} onChoose={() => chooseKind(kind)}>
                {MAZE_KIND_NAMES[kind]}
              </Choice>
            ))}
          </Box>
          <Box component="p" id="maze-kind-hint" sx={hint}>
            Dense has twice the positions and is much harder. Its drawer and base only work with each other.
          </Box>
        </div>
        <Box role="group" aria-labelledby="difficulty-label" sx={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Box>
            <Box component="span" id="difficulty-label" sx={{ ...label, mb: '0.5rem' }}>Difficulty</Box>
            <Box sx={{ display: 'flex', gap: '0.5rem' }}>
              {(Object.keys(presets) as Preset[]).map((name) => (
                <Choice key={name} value={name} chosen={preset === name} onChoose={() => choosePreset(name)}>
                  {PRESET_NAMES[name]}
                </Choice>
              ))}
            </Box>
          </Box>
          <Box role="group" aria-label="What the number means" sx={{ display: 'flex', gap: '0.5rem' }}>
            {(Object.keys(MEANING_NAMES) as Meaning[]).map((name) => (
              <Choice key={name} value={name} chosen={meaning === name} onChoose={() => setMeaning(name)}>
                {MEANING_NAMES[name]}
              </Choice>
            ))}
          </Box>
          <div>
            <FormLabel htmlFor="moves" sx={label}>Moves</FormLabel>
            <OutlinedInput
              id="moves"
              name="moves"
              fullWidth
              value={moves}
              error={Boolean(movesError)}
              inputRef={movesRef}
              onChange={(e) => { leaveSeed(); setMoves(e.target.value); setMovesError(null); }}
              slotProps={{ input: { inputMode: 'numeric', autoComplete: 'off',
                'aria-describedby': `difficulty-range difficulty-hint${movesError ? ' moves-error' : ''}`,
                'aria-invalid': movesError ? 'true' : undefined } }}
              sx={field}
            />
            {movesError && <Box component="p" id="moves-error" sx={fieldError}>{movesError}</Box>}
          </div>
          <Box component="p" id="difficulty-range" data-testid="difficulty-range" aria-live="polite"
            sx={{ m: 0, fontSize: '0.9375rem', lineHeight: 1.45, fontWeight: 600 }}>
            {seed.trim() ? '' : rangeText(moves, meaning, mazeKind)}
          </Box>
          <Box component="p" id="difficulty-hint" sx={{ ...hint, m: 0 }}>
            A move is one slide, however far. {mazeKind === 'dense' ? 'Dense mazes' : 'Mazes'} have {fewest} to {most} moves. Generate picks a random seed that fits.
          </Box>
        </Box>

        <Box aria-hidden="true" sx={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'text.secondary',
          fontSize: '0.875rem', fontWeight: 600, '&::before, &::after': { content: '""', flex: 1, borderTop: '1px solid',
            borderColor: c('pine.border') } }}>
          or
        </Box>

        <div>
          <FormLabel htmlFor="seed" sx={label}>Seed</FormLabel>
          <OutlinedInput
            id="seed"
            name="seed"
            fullWidth
            value={seed}
            onChange={(e) => typeSeed(e.target.value)}
            slotProps={{ input: { inputMode: 'numeric', autoComplete: 'off', 'aria-describedby': 'seed-hint' } }}
            sx={field}
          />
          <Box component="p" id="seed-hint" sx={hint}>
            Any whole number from 0 to 65535. The same seed always gives the same sparse maze and the same dense maze, with no difficulty check.
          </Box>
        </div>

        <Box component="p" aria-live="polite" sx={{ ...visuallyHidden, m: 0 }}>{announced}</Box>

        <Box
          className="generate-bar"
          sx={(theme) => ({
            display: 'flex', alignItems: 'center', gap: '0.75rem',
            // A disabled MUI button ignores the pointer, so the bar shows the busy cursor during a run.
            cursor: running ? 'progress' : 'auto',
            [PHONE]: {
              position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 10, minHeight: BAR_HEIGHT,
              p: '0.75rem 1rem 1.25rem', bgcolor: 'background.paper', borderTop: '1px solid',
              borderColor: theme.vars.palette.pine.border, boxShadow: `0 -4px 12px ${theme.vars.palette.pine.shadow}`,
            },
          })}
        >
          <Box
            component="span"
            aria-hidden="true"
            sx={{ display: 'none', [PHONE]: { display: 'block', flex: 1, minWidth: 0, overflow: 'hidden',
              textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.875rem', fontWeight: 700 } }}
          >
            {echo}
          </Box>
          <Button
            type="submit"
            variant="contained"
            disabled={running}
            disableElevation
            fullWidth
            sx={{
              minHeight: 56, px: '1.5rem', borderRadius: '12px', fontSize: '1.0625rem', fontWeight: 700,
              lineHeight: 1.45, transition: 'none',
              '&:hover': { bgcolor: 'primary.dark' },
              '&.Mui-disabled': { bgcolor: 'primary.main', color: 'primary.contrastText', opacity: 0.6 },
              [PHONE]: { flex: 'none', width: 'auto', minHeight: 52 },
            }}
          >
            Generate maze
          </Button>
        </Box>
      </Box>
    </Card>
  );
}
