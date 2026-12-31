// Your maze: the maze request. The Maker picks a sparse or dense maze, and then there are two ways to ask, and using one clears
// the other: by level (Easy, Normal or Hard, and Expert for a dense maze), which picks a random seed of that level; or by a
// typed seed, used as it is, with its difficulty shown as soon as it is typed.
// Opened from a link, the form starts with that maze's seed. How the seed is engraved is chosen in Check your maze.
// On a phone, the Generate bar stays fixed at the bottom and repeats what Generate will use.
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import FormLabel from '@mui/material/FormLabel';
import OutlinedInput from '@mui/material/OutlinedInput';
import Button from '@mui/material/Button';
import Choice from './Choice.tsx';
import { Section } from './Fold.tsx';
import { PHONE, PHONE_SIDE, TIGHT_PHONE, BAR_HEIGHT, TONES, c, hint, label, message, visuallyHidden } from './styles.ts';
import {
  DEFAULT_KIND, EXPERT_GONE, LEVELS, MAZE_KIND_NAMES, MAZE_KINDS, UNUSABLE_LINK, levelName, seedDifficulty,
  type Level, type MazeKind, type OpenedLink,
} from '../../domain/maker-session/index.ts';
import type { MazeChoice } from '../../application/maker-session/index.ts';

const field = {
  fontSize: '1.25rem', fontWeight: 600, borderRadius: '8px', bgcolor: 'background.paper',
  color: 'text.primary', fontVariantNumeric: 'tabular-nums',
  '& .MuiOutlinedInput-input': { height: 48, p: '0 0.875rem', boxSizing: 'border-box' },
  '& .MuiOutlinedInput-notchedOutline, &:hover .MuiOutlinedInput-notchedOutline, &.Mui-focused .MuiOutlinedInput-notchedOutline':
    { borderColor: c('pine.fieldBorder'), borderWidth: '1px' },
};

export default function YourMaze({
  open, onToggle, link, mazeKind, onChooseKind, onEdit, running, onRequest,
}: {
  open: boolean; onToggle: () => void;
  link: OpenedLink; mazeKind: MazeKind; onChooseKind: (mazeKind: MazeKind) => void; running: boolean;
  /** The Maker changed what the next Generate makes. */
  onEdit: () => void;
  onRequest: (choice: MazeChoice) => void;
}) {
  const linked = link.kind === 'maze' ? link : null;
  const [seed, setSeed] = useState(linked ? String(linked.seed) : '');
  const [level, setLevel] = useState<Level | null>(linked ? null : 'normal');
  const [badLink, setBadLink] = useState(link.kind === 'unusable');
  const [expertGone, setExpertGone] = useState(false);
  const [announced, setAnnounced] = useState('');

  const asked = seed.trim() ? `Seed ${seed.trim()}` : level ? levelName(level) : '';
  // Only a dense maze is named: sparse is what Generate makes unless the Maker chose otherwise.
  const echo = [mazeKind === DEFAULT_KIND ? '' : MAZE_KIND_NAMES[mazeKind], asked].filter(Boolean).join(' · ');
  const note = [MAZE_KIND_NAMES[mazeKind], seed.trim() ? `seed ${seed.trim()}` : level && levelName(level)].filter(Boolean).join(', ');

  /**
   * Say politely what a choice changed elsewhere in the form. The text is emptied first and set a moment later,
   * so the same message is announced again the next time it happens.
   */
  const announce = (text: string) => {
    setAnnounced('');
    setTimeout(() => setAnnounced(text), 100);
  };
  const chooseLevel = (next: Level) => {
    onEdit();
    setLevel(next);
    setExpertGone(false);
    if (seed.trim()) announce('Seed cleared.');
    setSeed('');
  };
  /** The level stays, unless the other kind doesn't have it: then it is the hardest one there, and the Maker is told. */
  const chooseKind = (next: MazeKind) => {
    if (next === mazeKind) return;
    onEdit();
    onChooseKind(next);
    const gone = level !== null && !LEVELS[next].includes(level);
    if (gone) setLevel('hard');
    setExpertGone(gone);
  };
  const typeSeed = (value: string) => {
    onEdit();
    setSeed(value);
    setExpertGone(false);
    if (value.trim() && level) {
      setLevel(null);
      announce('Difficulty cleared.');
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBadLink(false); // the Maker has moved on from the link, even if this press is refused
    if (seed.trim()) return onRequest({ by: 'seed', seedText: seed, mazeKind });
    if (!level) return onRequest({ by: 'nothing' });
    onRequest({ by: 'level', level, mazeKind });
  };

  return (
    <Section id="your-maze" title="Your maze" note={note} open={open} onToggle={onToggle}>
      {badLink && (
        <Alert icon={false} data-tone="notice" sx={{ ...message, ...TONES.notice, mb: '1.25rem' }}>{UNUSABLE_LINK}</Alert>
      )}
      <Box component="form" noValidate onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)', gap: '1.5rem',
          [PHONE]: { gridTemplateColumns: 'minmax(0, 1fr)', gap: '1.25rem' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div role="group" aria-labelledby="maze-kind-label" aria-describedby="maze-kind-hint">
              <Box component="span" id="maze-kind-label" sx={{ ...label, mb: '0.5rem' }}>Maze</Box>
              <Box sx={{ display: 'flex', gap: '0.5rem', [PHONE]: { flexWrap: 'wrap' } }}>
                {MAZE_KINDS.map((kind) => (
                  <Choice key={kind} value={kind} chosen={mazeKind === kind} onChoose={() => chooseKind(kind)}>
                    {MAZE_KIND_NAMES[kind]}
                  </Choice>
                ))}
              </Box>
              <Box component="p" id="maze-kind-hint" sx={hint}>
                Dense has twice the positions and adds an Expert level. Its drawer and base only work with each other.
              </Box>
            </div>
            <div role="group" aria-labelledby="difficulty-label" aria-describedby="difficulty-hint">
              <Box component="span" id="difficulty-label" sx={{ ...label, mb: '0.5rem' }}>Difficulty</Box>
              {/* Four levels are too wide for one row on a small phone, or on any phone with larger text. */}
              <Box sx={{ display: 'flex', gap: '0.5rem', [PHONE]: { flexWrap: 'wrap' } }}>
                {LEVELS[mazeKind].map((name) => (
                  <Choice key={name} value={name} chosen={level === name} onChoose={() => chooseLevel(name)}>
                    {levelName(name)}
                  </Choice>
                ))}
              </Box>
              <Box component="p" aria-live="polite" sx={{ ...hint, fontWeight: 600, color: 'text.primary', '&:empty': { m: 0 } }}>
                {expertGone && EXPERT_GONE}
              </Box>
              <Box component="p" id="difficulty-hint" sx={hint}>Generate picks a random seed of that level.</Box>
            </div>
          </Box>

          <Box aria-hidden="true" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', color: 'text.secondary',
            fontSize: '0.875rem', fontWeight: 600, '&::before, &::after': { content: '""', flex: 1, border: '0 solid',
              borderLeftWidth: 1, borderColor: c('pine.border') },
            [PHONE]: { flexDirection: 'row', '&::before, &::after': { borderWidth: '1px 0 0' } } }}>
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
              slotProps={{ input: {
                inputMode: 'text', autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'none', spellCheck: false,
                'aria-describedby': 'seed-difficulty seed-hint',
              } }}
              sx={field}
            />
            <Box component="p" id="seed-difficulty" data-testid="seed-difficulty" aria-live="polite"
              sx={{ m: '0.375rem 0 0', minHeight: '1.45em', fontSize: '0.9375rem', lineHeight: 1.45, fontWeight: 600 }}>
              {seedDifficulty(seed, mazeKind)}
            </Box>
            <Box component="p" id="seed-hint" sx={hint}>
              A number from 0 to 65535, sixteen ones and zeros, or hex marked with an h: 11893, 0010 1110 0111 0101 or 2E75h. The
              same seed always gives the same sparse maze and the same dense maze.
            </Box>
          </div>
        </Box>

        <Box component="p" aria-live="polite" sx={{ ...visuallyHidden, m: 0 }}>{announced}</Box>

        <Box
          className="generate-bar"
          sx={(theme) => ({
            display: 'flex', alignItems: 'center', gap: '0.75rem',
            maxWidth: '24rem',
            // A disabled MUI button ignores the pointer, so the bar shows the busy cursor during a run.
            cursor: running ? 'progress' : 'auto',
            [PHONE]: {
              maxWidth: 'none', position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 10, minHeight: BAR_HEIGHT,
              p: `0.75rem ${PHONE_SIDE} 1.25rem`, bgcolor: 'background.paper', borderTop: '1px solid',
              borderColor: theme.vars.palette.pine.border, boxShadow: `0 -4px 12px ${theme.vars.palette.pine.shadow}`,
            },
          })}
        >
          <Box
            component="span"
            aria-hidden="true"
            sx={{ display: 'none', [PHONE]: { display: 'block', flex: 1, minWidth: 0, overflow: 'hidden',
              textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.875rem', fontWeight: 700 },
              [TIGHT_PHONE]: { display: 'none' } }} // no room to read it beside the button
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
              // With larger text the words may need two lines. Without padding above and below, those fit the bar's usual height.
              [PHONE]: { flex: '0 1 auto', width: 'auto', minHeight: 52, py: 0 },
              [TIGHT_PHONE]: { flex: '1 1 auto', px: '1rem' },
            }}
          >
            Generate maze
          </Button>
        </Box>
      </Box>
    </Section>
  );
}
